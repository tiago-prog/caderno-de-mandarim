import { and, count, desc, eq, isNotNull } from "drizzle-orm";
import { z } from "zod";
import { texts, userBadges, users, words } from "../../drizzle/schema";
import { getDb } from "../db";
import { STREAK_BADGES, syncStreakBadges } from "../socialBadges";
import { protectedProcedure, router } from "../_core/trpc";
import { TRPCError } from "@trpc/server";

const visibilitySchema = z.enum(["private", "searchable", "friends"]);
const handleSchema = z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,24}$/, "Use 3 a 24 caracteres: letras, números ou _.");

function duplicateHandle(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: string }).code === "ER_DUP_ENTRY";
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
        user: {
          id: account.id,
          name: account.name?.trim() || "Estudante",
          handle: account.profileHandle,
          visibility: account.profileVisibility,
          statsVisible: account.profileStatsVisible === 1,
        },
        stats: {
          totalTexts: Number(textCountRows[0]?.value ?? 0),
          textsRead: Number(completedRows[0]?.value ?? 0),
          totalWords: Number(wordCountRows[0]?.value ?? 0),
          currentStreak: account.streakCount ?? 0,
          totalReviews: account.totalReviews ?? 0,
        },
        badges: STREAK_BADGES.map(badge => {
          const earned = earnedByKey.get(badge.key);
          return {
            ...badge,
            state: earned ? "achieved" as const : badge.key === nextBadgeKey ? "next" as const : "locked" as const,
            achievedAt: earned?.achievedAt ?? null,
          };
        }),
      };
    }),
    update: protectedProcedure.input(z.object({
      name: z.string().trim().min(1).max(120),
      handle: handleSchema.nullable(),
      visibility: visibilitySchema,
      statsVisible: z.boolean(),
    })).mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error("Banco indisponível");
      try {
        await db.update(users).set({
          name: input.name,
          profileHandle: input.handle,
          profileVisibility: input.visibility,
          profileStatsVisible: input.statsVisible ? 1 : 0,
        }).where(eq(users.id, ctx.user.id));
      } catch (error) {
        if (duplicateHandle(error)) throw new TRPCError({ code: "CONFLICT", message: "Este identificador já está em uso." });
        throw error;
      }
      return { success: true as const };
    }),
  }),
});
