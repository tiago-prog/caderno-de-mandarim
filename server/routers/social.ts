import { and, count, desc, eq, inArray, isNotNull, like, or } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { nanoid } from "nanoid";
import { z } from "zod";
import { socialConnections, textShares, texts, userBadges, users, words } from "../../drizzle/schema";
import { getDb } from "../db";
import { STREAK_BADGES, syncStreakBadges } from "../socialBadges";
import { canCopySharedText, canRequestConnection, canViewProfile } from "../socialPolicy";
import { protectedProcedure, router } from "../_core/trpc";

const visibilitySchema = z.enum(["private", "searchable", "friends"]);
const handleSchema = z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,24}$/, "Use 3 a 24 caracteres: letras, números ou _.");

function duplicateHandle(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: string }).code === "ER_DUP_ENTRY";
}

function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, character => `\\${character}`);
}

async function areConnected(db: Awaited<ReturnType<typeof getDb>>, firstId: number, secondId: number) {
  if (!db) return false;
  const rows = await db.select({ id: socialConnections.id }).from(socialConnections).where(and(or(and(eq(socialConnections.requesterId, firstId), eq(socialConnections.recipientId, secondId)), and(eq(socialConnections.requesterId, secondId), eq(socialConnections.recipientId, firstId))), eq(socialConnections.status, "accepted"))).limit(1);
  return rows.length > 0;
}

export const socialRouter = router({
  profile: router({
    me: protectedProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) throw new Error("Banco indisponível");
      const [accountRows, textCountRows, completedRows, wordCountRows] = await Promise.all([
        db.select().from(users).where(eq(users.id, ctx.user.id)).limit(1),
        db.select({ value: count() }).from(texts).where(eq(texts.userId, ctx.user.id)),
        db.select({ value: count() }).from(texts).where(and(eq(texts.userId, ctx.user.id), isNotNull(texts.completedAt))),
        db.select({ value: count() }).from(words).where(eq(words.userId, ctx.user.id)),
      ]);
      const account = accountRows[0];
      if (!account) throw new TRPCError({ code: "UNAUTHORIZED", message: "Sessão inválida." });
      await syncStreakBadges(ctx.user.id, account.streakCount ?? 0);
      const earnedRows = await db.select().from(userBadges).where(eq(userBadges.userId, ctx.user.id)).orderBy(desc(userBadges.threshold));
      const earnedByKey = new Map(earnedRows.map(item => [item.badgeKey, item]));
      const nextBadgeKey = STREAK_BADGES.find(item => !earnedByKey.has(item.key))?.key ?? null;
      return {
        user: { id: account.id, name: account.name?.trim() || "Estudante", handle: account.profileHandle, visibility: account.profileVisibility, statsVisible: account.profileStatsVisible === 1 },
        stats: { totalTexts: Number(textCountRows[0]?.value ?? 0), textsRead: Number(completedRows[0]?.value ?? 0), totalWords: Number(wordCountRows[0]?.value ?? 0), currentStreak: account.streakCount ?? 0, totalReviews: account.totalReviews ?? 0 },
        badges: STREAK_BADGES.map(badge => { const earned = earnedByKey.get(badge.key); return { ...badge, state: earned ? "achieved" as const : badge.key === nextBadgeKey ? "next" as const : "locked" as const, achievedAt: earned?.achievedAt ?? null }; }),
      };
    }),
    public: protectedProcedure.input(z.object({ handle: handleSchema })).query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error("Banco indisponível");
      const [account] = await db.select().from(users).where(eq(users.profileHandle, input.handle)).limit(1);
      if (!account) throw new TRPCError({ code: "NOT_FOUND", message: "Perfil não encontrado." });
      const visibleToViewer = canViewProfile({ viewerId: ctx.user.id, ownerId: account.id, visibility: account.profileVisibility, connected: await areConnected(db, ctx.user.id, account.id) });
      if (!visibleToViewer) throw new TRPCError({ code: "FORBIDDEN", message: "Este perfil não está disponível para você." });
      const statsVisible = account.id === ctx.user.id || account.profileStatsVisible === 1;
      const badges = statsVisible ? await db.select().from(userBadges).where(eq(userBadges.userId, account.id)).orderBy(desc(userBadges.threshold)) : [];
      const [textCountRows, completedRows, wordCountRows] = statsVisible ? await Promise.all([
        db.select({ value: count() }).from(texts).where(eq(texts.userId, account.id)),
        db.select({ value: count() }).from(texts).where(and(eq(texts.userId, account.id), isNotNull(texts.completedAt))),
        db.select({ value: count() }).from(words).where(eq(words.userId, account.id)),
      ]) : [[], [], []];
      return {
        user: { id: account.id, name: account.name?.trim() || "Estudante", handle: account.profileHandle },
        stats: statsVisible ? { totalTexts: Number(textCountRows[0]?.value ?? 0), textsRead: Number(completedRows[0]?.value ?? 0), totalWords: Number(wordCountRows[0]?.value ?? 0), currentStreak: account.streakCount ?? 0, totalReviews: account.totalReviews ?? 0 } : null,
        badges: statsVisible ? STREAK_BADGES.map(definition => ({ ...definition, state: badges.some(item => item.badgeKey === definition.key) ? "achieved" as const : "locked" as const })) : [],
      };
    }),
    update: protectedProcedure.input(z.object({ name: z.string().trim().min(1).max(120), handle: handleSchema.nullable(), visibility: visibilitySchema, statsVisible: z.boolean() })).mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error("Banco indisponível");
      try {
        await db.update(users).set({ name: input.name, profileHandle: input.handle, profileVisibility: input.visibility, profileStatsVisible: input.statsVisible ? 1 : 0 }).where(eq(users.id, ctx.user.id));
      } catch (error) {
        if (duplicateHandle(error)) throw new TRPCError({ code: "CONFLICT", message: "Este identificador já está em uso." });
        throw error;
      }
      return { success: true as const };
    }),
  }),
  search: protectedProcedure.input(z.object({ query: z.string().trim().min(2).max(24) })).query(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new Error("Banco indisponível");
    const pattern = `%${escapeLike(input.query.toLowerCase())}%`;
    const rows = await db.select({ id: users.id, name: users.name, handle: users.profileHandle, visibility: users.profileVisibility }).from(users).where(and(like(users.profileHandle, pattern), eq(users.profileVisibility, "searchable"))).limit(20);
    return rows.filter(row => row.id !== ctx.user.id).map(row => ({ id: row.id, name: row.name?.trim() || "Estudante", handle: row.handle, visibility: row.visibility }));
  }),
  connection: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) throw new Error("Banco indisponível");
      const rows = await db.select().from(socialConnections).where(or(eq(socialConnections.requesterId, ctx.user.id), eq(socialConnections.recipientId, ctx.user.id))).orderBy(desc(socialConnections.createdAt));
      const otherIds = Array.from(new Set(rows.map(row => row.requesterId === ctx.user.id ? row.recipientId : row.requesterId)));
      const otherUsers = otherIds.length ? await db.select({ id: users.id, name: users.name, handle: users.profileHandle }).from(users).where(inArray(users.id, otherIds)) : [];
      const byId = new Map(otherUsers.map(user => [user.id, user]));
      return rows.map(row => { const other = byId.get(row.requesterId === ctx.user.id ? row.recipientId : row.requesterId); return { id: row.id, status: row.status, direction: row.requesterId === ctx.user.id ? "outgoing" as const : "incoming" as const, user: { id: other?.id ?? 0, name: other?.name?.trim() || "Estudante", handle: other?.handle } }; });
    }),
    request: protectedProcedure.input(z.object({ handle: handleSchema })).mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error("Banco indisponível");
      const [recipient] = await db.select().from(users).where(eq(users.profileHandle, input.handle)).limit(1);
      if (!recipient) throw new TRPCError({ code: "BAD_REQUEST", message: "Usuário indisponível para conexão." });
      const blocked = (await db.select({ id: socialConnections.id }).from(socialConnections).where(and(or(and(eq(socialConnections.requesterId, ctx.user.id), eq(socialConnections.recipientId, recipient.id)), and(eq(socialConnections.requesterId, recipient.id), eq(socialConnections.recipientId, ctx.user.id))), eq(socialConnections.status, "blocked"))).limit(1)).length > 0;
      if (!canRequestConnection({ viewerId: ctx.user.id, recipientId: recipient.id, visibility: recipient.profileVisibility, blocked })) throw new TRPCError({ code: "FORBIDDEN", message: "Este perfil não aceita conexões no momento." });
      const existing = await db.select().from(socialConnections).where(or(and(eq(socialConnections.requesterId, ctx.user.id), eq(socialConnections.recipientId, recipient.id)), and(eq(socialConnections.requesterId, recipient.id), eq(socialConnections.recipientId, ctx.user.id)))).limit(1);
      if (existing[0]?.status === "blocked") throw new TRPCError({ code: "FORBIDDEN", message: "Não foi possível enviar esta conexão." });
      if (existing[0]) return { status: existing[0].status, alreadyExists: true as const };
      await db.insert(socialConnections).values({ id: nanoid(), requesterId: ctx.user.id, recipientId: recipient.id, status: "pending" });
      return { status: "pending" as const, alreadyExists: false as const };
    }),
    respond: protectedProcedure.input(z.object({ id: z.string().min(1), action: z.enum(["accept", "reject", "block"]) })).mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error("Banco indisponível");
      const [connection] = await db.select().from(socialConnections).where(eq(socialConnections.id, input.id)).limit(1);
      if (!connection || (connection.requesterId !== ctx.user.id && connection.recipientId !== ctx.user.id)) throw new TRPCError({ code: "NOT_FOUND", message: "Conexão não encontrada." });
      if (input.action === "reject") await db.delete(socialConnections).where(eq(socialConnections.id, input.id));
      else await db.update(socialConnections).set({ status: input.action === "accept" ? "accepted" : "blocked" }).where(eq(socialConnections.id, input.id));
      return { success: true as const };
    }),
  }),
  share: router({
    create: protectedProcedure.input(z.object({ textId: z.string().min(1), recipientHandle: handleSchema, allowCopy: z.boolean() })).mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error("Banco indisponível");
      const [text, recipient] = await Promise.all([
        db.select().from(texts).where(and(eq(texts.id, input.textId), eq(texts.userId, ctx.user.id))).limit(1).then(rows => rows[0]),
        db.select().from(users).where(eq(users.profileHandle, input.recipientHandle)).limit(1).then(rows => rows[0]),
      ]);
      if (!text || !recipient || recipient.id === ctx.user.id) throw new TRPCError({ code: "BAD_REQUEST", message: "Texto ou destinatário indisponível." });
      const permitted = canRequestConnection({ viewerId: ctx.user.id, recipientId: recipient.id, visibility: recipient.profileVisibility, blocked: false }) || await areConnected(db, ctx.user.id, recipient.id);
      if (!permitted) throw new TRPCError({ code: "FORBIDDEN", message: "O destinatário precisa permitir conexões ou ser seu amigo." });
      const existing = await db.select().from(textShares).where(and(eq(textShares.textId, input.textId), eq(textShares.recipientId, recipient.id))).limit(1);
      if (existing[0]) {
        await db.update(textShares).set({ ownerId: ctx.user.id, status: "pending", allowCopy: input.allowCopy ? 1 : 0, acceptedAt: null }).where(eq(textShares.id, existing[0].id));
      } else {
        await db.insert(textShares).values({ id: nanoid(), textId: input.textId, ownerId: ctx.user.id, recipientId: recipient.id, status: "pending", allowCopy: input.allowCopy ? 1 : 0 });
      }
      return { success: true as const };
    }),
    inbox: protectedProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) throw new Error("Banco indisponível");
      const shares = await db.select().from(textShares).where(and(eq(textShares.recipientId, ctx.user.id), or(eq(textShares.status, "pending"), eq(textShares.status, "accepted")))).orderBy(desc(textShares.createdAt));
      if (!shares.length) return [];
      const ownerIds = Array.from(new Set(shares.map(share => share.ownerId)));
      const textIds = Array.from(new Set(shares.map(share => share.textId)));
      const [owners, sharedTexts] = await Promise.all([
        db.select({ id: users.id, name: users.name, handle: users.profileHandle }).from(users).where(inArray(users.id, ownerIds)),
        db.select({ id: texts.id, title: texts.title, original: texts.original, pinyin: texts.pinyin, translation: texts.translation, translationSegments: texts.translationSegments, tags: texts.tags }).from(texts).where(inArray(texts.id, textIds)),
      ]);
      const ownerById = new Map(owners.map(owner => [owner.id, owner]));
      const textById = new Map(sharedTexts.map(text => [text.id, text]));
      return shares.flatMap(share => { const text = textById.get(share.textId); if (!text) return []; const owner = ownerById.get(share.ownerId); const safeText = share.status === "accepted" ? text : { id: text.id, title: text.title, original: "", pinyin: "", translation: "", translationSegments: [], tags: [] }; return [{ id: share.id, status: share.status, allowCopy: share.allowCopy === 1, createdAt: share.createdAt, owner: { id: owner?.id ?? 0, name: owner?.name?.trim() || "Estudante", handle: owner?.handle }, text: safeText }]; });
    }),
    outbox: protectedProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) throw new Error("Banco indisponível");
      const shares = await db.select().from(textShares).where(and(eq(textShares.ownerId, ctx.user.id), or(eq(textShares.status, "pending"), eq(textShares.status, "accepted")))).orderBy(desc(textShares.createdAt));
      if (!shares.length) return [];
      const recipientIds = Array.from(new Set(shares.map(share => share.recipientId)));
      const textIds = Array.from(new Set(shares.map(share => share.textId)));
      const [recipients, sharedTexts] = await Promise.all([
        db.select({ id: users.id, name: users.name, handle: users.profileHandle }).from(users).where(inArray(users.id, recipientIds)),
        db.select({ id: texts.id, title: texts.title }).from(texts).where(inArray(texts.id, textIds)),
      ]);
      const recipientById = new Map(recipients.map(recipient => [recipient.id, recipient]));
      const textById = new Map(sharedTexts.map(text => [text.id, text]));
      return shares.flatMap(share => { const recipient = recipientById.get(share.recipientId); const text = textById.get(share.textId); if (!recipient || !text) return []; return [{ id: share.id, status: share.status, allowCopy: share.allowCopy === 1, recipient: { name: recipient.name?.trim() || "Estudante", handle: recipient.handle }, text }]; });
    }),
    respond: protectedProcedure.input(z.object({ id: z.string().min(1), action: z.enum(["accept", "reject"]) })).mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error("Banco indisponível");
      const [share] = await db.select().from(textShares).where(and(eq(textShares.id, input.id), eq(textShares.recipientId, ctx.user.id))).limit(1);
      if (!share) throw new TRPCError({ code: "NOT_FOUND", message: "Compartilhamento não encontrado." });
      if (input.action === "reject") await db.update(textShares).set({ status: "revoked" }).where(eq(textShares.id, input.id));
      else await db.update(textShares).set({ status: "accepted", acceptedAt: new Date() }).where(eq(textShares.id, input.id));
      return { success: true as const };
    }),
    revoke: protectedProcedure.input(z.object({ id: z.string().min(1) })).mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error("Banco indisponível");
      const result = await db.update(textShares).set({ status: "revoked" }).where(and(eq(textShares.id, input.id), eq(textShares.ownerId, ctx.user.id)));
      return { success: true as const, changed: result };
    }),
    copy: protectedProcedure.input(z.object({ id: z.string().min(1) })).mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error("Banco indisponível");
      const [share] = await db.select().from(textShares).where(and(eq(textShares.id, input.id), eq(textShares.recipientId, ctx.user.id), eq(textShares.status, "accepted"))).limit(1);
      if (!share || !canCopySharedText({ viewerId: ctx.user.id, recipientId: share.recipientId, status: share.status, allowCopy: share.allowCopy === 1 })) throw new TRPCError({ code: "FORBIDDEN", message: "O remetente não autorizou a cópia deste texto." });
      const [source] = await db.select().from(texts).where(eq(texts.id, share.textId)).limit(1);
      if (!source) throw new TRPCError({ code: "NOT_FOUND", message: "Texto compartilhado não encontrado." });
      const copiedId = nanoid();
      await db.insert(texts).values({ id: copiedId, userId: ctx.user.id, title: `${source.title} · compartilhado`, original: source.original, pinyin: source.pinyin, translation: source.translation, translationSegments: source.translationSegments, tags: source.tags, readingStatus: "not-started", lastPosition: 0 });
      return { success: true as const, textId: copiedId };
    }),
  }),
});
