import { and, asc, desc, eq, lte, ne, sql } from "drizzle-orm";
import { nanoid } from "nanoid";
import { z } from "zod";
import { pendingCaptures, reviews, texts, users, words } from "../../drizzle/schema";
import { getDb } from "../db";
import { protectedProcedure, router } from "../_core/trpc";
import { nextSchedule } from "../learningEngine";

const tagsSchema = z.array(z.string().trim().min(1).max(48)).max(20).default([]);
const wordInput = z.object({ hanzi: z.string().trim().min(1).max(256), pinyin: z.string().trim().max(512).default(""), meaning: z.string().trim().min(1).max(3000), notes: z.string().max(6000).default(""), tags: tagsSchema, box: z.number().int().min(1).max(5).optional() });
const textInput = z.object({ title: z.string().trim().min(1).max(256), original: z.string().trim().min(1).max(30000), pinyin: z.string().max(50000).default(""), translation: z.string().max(30000).default(""), translationSegments: z.array(z.string().max(6000)).max(100).default([]), tags: tagsSchema });

const seedTexts = [
  { title: "Apresentação Pessoal (自我介绍)", original: "大家好！我叫大卫。我是巴西人。我今年二十五岁。我是一个学生，我在大学学习汉语。认识你们很高兴！", pinyin: "Dàjiā hǎo! Wǒ jiào Dàwèi. Wǒ shì Bāxī rén. Wǒ jīnnián èrshíwǔ suì. Wǒ shì yígè xuéshēng, wǒ zài dàxué xuéxí Hànyǔ. Rènshi nǐmen hěn gāoxìng!", translation: "Olá a todos! Meu nome é Davi. Eu sou brasileiro. Tenho 25 anos. Sou estudante e estudo chinês na universidade. É um prazer conhecer vocês!", translationSegments: ["Olá a todos!", "Meu nome é Davi.", "Eu sou brasileiro.", "Tenho 25 anos.", "Sou estudante e estudo chinês na universidade.", "É um prazer conhecer vocês!"], tags: ["HSK 1", "Apresentação", "Básico"] },
  { title: "Minha Família (我的家人)", original: "我家有四口人：爸爸、妈妈、哥哥和我。我爸爸是医生，妈妈是老师。我哥哥也是学生。我们都喜欢吃中国菜。周末我们经常一起看电影。", pinyin: "Wǒ jiā yǒu sì kǒu rén: bàba, māma, gēge hé wǒ. Wǒ bàba shì yīshēng, māma shì lǎoshī. Wǒ gēge yě shì xuéshēng. Wǒmen dōu xǐhuan chī Zhōngguó cài. Zhōumò wǒmen jīngcháng yìqǐ kàn diànyǐng.", translation: "Minha família tem quatro pessoas: pai, mãe, irmão mais velho e eu. Meu pai é médico e minha mãe é professora. Meu irmão também é estudante. Nós gostamos de comida chinesa e, nos fins de semana, assistimos filmes juntos.", translationSegments: ["Minha família tem quatro pessoas: pai, mãe, irmão mais velho e eu.", "Meu pai é médico e minha mãe é professora.", "Meu irmão também é estudante.", "Nós gostamos de comida chinesa.", "Nos fins de semana, assistimos filmes juntos."], tags: ["HSK 1", "Família", "Cotidiano"] },
  { title: "Minha Rotina (我的日常)", original: "我每天早上七点起床，七点半吃早饭。八点我去学校。我上午有四节课。中午十二点我在学校吃午饭。下午三点我回家。晚上我做作业，十一点睡觉。", pinyin: "Wǒ měitiān zǎoshang qī diǎn qǐchuáng, qī diǎn bàn chī zǎofàn. Bā diǎn wǒ qù xuéxiào. Wǒ shàngwǔ yǒu sì jié kè. Zhōngwǔ shí'èr diǎn wǒ zài xuéxiào chī wǔfàn. Xiàwǔ sān diǎn wǒ huí jiā. Wǎnshang wǒ zuò zuòyè, shíyī diǎn shuìjiào.", translation: "Eu acordo às sete, tomo café às sete e meia e vou à escola às oito. Tenho quatro aulas pela manhã. Almoço ao meio-dia, volto para casa às três e faço as tarefas à noite antes de dormir às onze.", translationSegments: ["Eu acordo às sete e tomo café às sete e meia.", "Às oito, vou à escola.", "Tenho quatro aulas pela manhã.", "Ao meio-dia, almoço na escola.", "Às três, volto para casa.", "À noite faço as tarefas e durmo às onze."], tags: ["HSK 2", "Rotina", "Tempo"] },
] as const;

function dateKey(date: Date) { return date.toISOString().slice(0, 10); }
function isoWeekKey(date: Date) { const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())); const day = d.getUTCDay() || 7; d.setUTCDate(d.getUTCDate() + 4 - day); const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1)); const week = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7); return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`; }
function decodeTags(value: string) { try { const parsed = JSON.parse(value); return Array.isArray(parsed) ? parsed.filter((tag): tag is string => typeof tag === "string") : []; } catch { return []; } }
function splitSentences(value: string) { return value.match(/[^。！？!?\n]+[。！？!?]?/g)?.map(item => item.trim()).filter(Boolean) ?? []; }
function decodeSegments(value: string, original: string, translation: string) { try { const parsed = JSON.parse(value); if (Array.isArray(parsed)) return parsed.filter((segment): segment is string => typeof segment === "string"); } catch { /* dados legados sem segmentos */ } const seeded = seedTexts.find(seed => seed.original === original)?.translationSegments; if (seeded) return seeded; const originalSegments = splitSentences(original); const translatedSegments = splitSentences(translation); if (originalSegments.length === 1 && translation.trim()) return [translation.trim()]; if (originalSegments.length === translatedSegments.length) return translatedSegments; return []; }
function publicWord(word: typeof words.$inferSelect) { return { ...word, tags: decodeTags(word.tags) }; }
function isDuplicateEntry(error: unknown) { return typeof error === "object" && error !== null && "code" in error && (error as { code?: string }).code === "ER_DUP_ENTRY"; }
function pinyinMode(value: string | null | undefined, legacyVisible: number | null | undefined) { return value === "adaptive" || value === "on-demand" || value === "always" ? value : (legacyVisible ?? 1) === 1 ? "always" : "on-demand"; }

async function seedIfEmpty(userId: number) { const db = await getDb(); if (!db) throw new Error("Banco indisponível"); const [account] = await db.select().from(users).where(eq(users.id, userId)).limit(1); if (account?.firstRunDone) return; const [{ value }] = await db.select({ value: sql<number>`count(*)` }).from(texts).where(eq(texts.userId, userId)); if (Number(value) === 0) await db.insert(texts).values(seedTexts.map(item => ({ id: nanoid(), userId, ...item, tags: JSON.stringify(item.tags), translationSegments: JSON.stringify(item.translationSegments) }))); await db.update(users).set({ firstRunDone: 1 }).where(eq(users.id, userId)); }

export const learningRouter = router({
  bootstrap: protectedProcedure.query(async ({ ctx }) => { await seedIfEmpty(ctx.user.id); const db = await getDb(); if (!db) throw new Error("Banco indisponível"); const [wordRows, textRows, pendingRows, userRows] = await Promise.all([db.select().from(words).where(eq(words.userId, ctx.user.id)).orderBy(desc(words.updatedAt)), db.select().from(texts).where(eq(texts.userId, ctx.user.id)).orderBy(desc(texts.updatedAt)), db.select().from(pendingCaptures).where(eq(pendingCaptures.userId, ctx.user.id)).orderBy(desc(pendingCaptures.createdAt)), db.select().from(users).where(eq(users.id, ctx.user.id)).limit(1)]); const normalizedTexts = await Promise.all(textRows.map(async text => { const translationSegments = decodeSegments(text.translationSegments, text.original, text.translation); if (!text.translationSegments && translationSegments.length) await db.update(texts).set({ translationSegments: JSON.stringify(translationSegments) }).where(eq(texts.id, text.id)); return { ...text, tags: decodeTags(text.tags), translationSegments }; })); const now = new Date(); const due = wordRows.filter(word => word.nextReviewAt <= now); const distribution = [1, 2, 3, 4, 5].map(box => wordRows.filter(word => word.box === box).length); return { words: wordRows.map(word => ({ ...word, tags: decodeTags(word.tags) })), texts: normalizedTexts, pending: pendingRows, stats: { due: due.length, totalWords: wordRows.length, totalTexts: textRows.length, distribution, totalReviews: userRows[0]?.totalReviews ?? 0, reviewsToday: userRows[0]?.reviewsToday ?? 0, reviewsThisWeek: userRows[0]?.reviewsThisWeek ?? 0, streakCount: userRows[0]?.streakCount ?? 0 }, preferences: { pinyinVisible: (userRows[0]?.pinyinVisible ?? 1) === 1, pinyinMode: pinyinMode(userRows[0]?.pinyinMode, userRows[0]?.pinyinVisible), hanziSize: userRows[0]?.hanziSize ?? 30, pinyinSize: userRows[0]?.pinyinSize ?? 13 } }; }),
  read: router({
    dashboard: protectedProcedure.query(async ({ ctx }) => {
      await seedIfEmpty(ctx.user.id);
      const db = await getDb();
      if (!db) throw new Error("Banco indisponível");
      const now = new Date();
      const [recentRows, activeRows, fallbackRows, accountRows, dueRows, wordCountRows, textCountRows, distributionRows] = await Promise.all([
        db.select().from(words).where(eq(words.userId, ctx.user.id)).orderBy(desc(words.updatedAt)).limit(4),
        db.select().from(texts).where(and(eq(texts.userId, ctx.user.id), eq(texts.readingStatus, "in-progress"))).orderBy(desc(texts.lastOpenedAt), desc(texts.updatedAt)).limit(1),
        db.select().from(texts).where(eq(texts.userId, ctx.user.id)).orderBy(desc(texts.updatedAt)).limit(1),
        db.select().from(users).where(eq(users.id, ctx.user.id)).limit(1),
        db.select({ value: sql<number>`count(*)` }).from(words).where(and(eq(words.userId, ctx.user.id), lte(words.nextReviewAt, now))),
        db.select({ value: sql<number>`count(*)` }).from(words).where(eq(words.userId, ctx.user.id)),
        db.select({ value: sql<number>`count(*)` }).from(texts).where(eq(texts.userId, ctx.user.id)),
        db.select({ box: words.box, value: sql<number>`count(*)` }).from(words).where(eq(words.userId, ctx.user.id)).groupBy(words.box),
      ]);
      const current = activeRows[0] ?? fallbackRows[0] ?? null;
      const distribution = [1, 2, 3, 4, 5].map(box => Number(distributionRows.find(item => item.box === box)?.value ?? 0));
      return {
        recent: recentRows.map(publicWord),
        currentText: current ? { ...current, tags: decodeTags(current.tags), translationSegments: decodeSegments(current.translationSegments, current.original, current.translation) } : null,
        stats: { due: Number(dueRows[0]?.value ?? 0), totalWords: Number(wordCountRows[0]?.value ?? 0), totalTexts: Number(textCountRows[0]?.value ?? 0), distribution, totalReviews: accountRows[0]?.totalReviews ?? 0, reviewsToday: accountRows[0]?.reviewsToday ?? 0, reviewsThisWeek: accountRows[0]?.reviewsThisWeek ?? 0, streakCount: accountRows[0]?.streakCount ?? 0 },
      };
    }),
    texts: protectedProcedure.query(async ({ ctx }) => {
      await seedIfEmpty(ctx.user.id);
      const db = await getDb();
      if (!db) throw new Error("Banco indisponível");
      const rows = await db.select().from(texts).where(eq(texts.userId, ctx.user.id)).orderBy(desc(texts.updatedAt));
      return { texts: rows.map(text => ({ ...text, tags: decodeTags(text.tags), translationSegments: decodeSegments(text.translationSegments, text.original, text.translation) })) };
    }),
    words: protectedProcedure.query(async ({ ctx }) => {
      await seedIfEmpty(ctx.user.id);
      const db = await getDb();
      if (!db) throw new Error("Banco indisponível");
      const [wordRows, pendingRows] = await Promise.all([
        db.select().from(words).where(eq(words.userId, ctx.user.id)).orderBy(desc(words.updatedAt)),
        db.select().from(pendingCaptures).where(eq(pendingCaptures.userId, ctx.user.id)).orderBy(desc(pendingCaptures.createdAt)),
      ]);
      return { words: wordRows.map(publicWord), pending: pendingRows };
    }),
    reader: protectedProcedure.input(z.object({ id: z.string().min(1) })).query(async ({ ctx, input }) => {
      await seedIfEmpty(ctx.user.id);
      const db = await getDb();
      if (!db) throw new Error("Banco indisponível");
      const [textRows, wordRows, pendingRows, accountRows] = await Promise.all([
        db.select().from(texts).where(and(eq(texts.id, input.id), eq(texts.userId, ctx.user.id))).limit(1),
        db.select().from(words).where(eq(words.userId, ctx.user.id)),
        db.select().from(pendingCaptures).where(eq(pendingCaptures.userId, ctx.user.id)).orderBy(desc(pendingCaptures.createdAt)),
        db.select().from(users).where(eq(users.id, ctx.user.id)).limit(1),
      ]);
      const current = textRows[0] ?? null;
      const text = current ? { ...current, tags: decodeTags(current.tags), translationSegments: decodeSegments(current.translationSegments, current.original, current.translation) } : null;
      const contextualWords = text ? wordRows.filter(word => text.original.includes(word.hanzi)).map(publicWord) : [];
      return { text, words: contextualWords, pending: pendingRows, preferences: { pinyinVisible: (accountRows[0]?.pinyinVisible ?? 1) === 1, pinyinMode: pinyinMode(accountRows[0]?.pinyinMode, accountRows[0]?.pinyinVisible), hanziSize: accountRows[0]?.hanziSize ?? 30, pinyinSize: accountRows[0]?.pinyinSize ?? 13 } };
    }),
    review: protectedProcedure.query(async ({ ctx }) => {
      await seedIfEmpty(ctx.user.id);
      const db = await getDb();
      if (!db) throw new Error("Banco indisponível");
      const now = new Date();
      const [wordRows, accountRows, dueRows] = await Promise.all([
        db.select().from(words).where(eq(words.userId, ctx.user.id)).orderBy(desc(words.updatedAt)),
        db.select().from(users).where(eq(users.id, ctx.user.id)).limit(1),
        db.select({ value: sql<number>`count(*)` }).from(words).where(and(eq(words.userId, ctx.user.id), lte(words.nextReviewAt, now))),
      ]);
      return { words: wordRows.map(publicWord), stats: { due: Number(dueRows[0]?.value ?? 0), streakCount: accountRows[0]?.streakCount ?? 0, totalReviews: accountRows[0]?.totalReviews ?? 0 } };
    }),
  }),
  word: router({
    create: protectedProcedure.input(wordInput).mutation(async ({ ctx, input }) => { const db = await getDb(); if (!db) throw new Error("Banco indisponível"); const [existing] = await db.select().from(words).where(and(eq(words.userId, ctx.user.id), eq(words.hanzi, input.hanzi))).limit(1); if (existing) { await db.delete(pendingCaptures).where(and(eq(pendingCaptures.userId, ctx.user.id), eq(pendingCaptures.hanzi, input.hanzi))); return { status: "existing" as const, word: publicWord(existing) }; } const now = new Date(); const record = { id: nanoid(), userId: ctx.user.id, ...input, tags: JSON.stringify(input.tags), box: input.box ?? 1, nextReviewAt: now, createdAt: now, updatedAt: now }; try { await db.transaction(async tx => { await tx.insert(words).values(record); await tx.delete(pendingCaptures).where(and(eq(pendingCaptures.userId, ctx.user.id), eq(pendingCaptures.hanzi, input.hanzi))); }); return { status: "created" as const, word: { ...record, tags: input.tags } }; } catch (error) { if (!isDuplicateEntry(error)) throw error; const [winner] = await db.select().from(words).where(and(eq(words.userId, ctx.user.id), eq(words.hanzi, input.hanzi))).limit(1); if (!winner) throw error; await db.delete(pendingCaptures).where(and(eq(pendingCaptures.userId, ctx.user.id), eq(pendingCaptures.hanzi, input.hanzi))); return { status: "existing" as const, word: publicWord(winner) }; } }),
    update: protectedProcedure.input(wordInput.extend({ id: z.string().min(1) })).mutation(async ({ ctx, input }) => { const db = await getDb(); if (!db) throw new Error("Banco indisponível"); const { id, tags, ...changes } = input; const [existing] = await db.select().from(words).where(and(eq(words.userId, ctx.user.id), eq(words.hanzi, changes.hanzi), ne(words.id, id))).limit(1); if (existing) return { status: "existing" as const, word: publicWord(existing) }; await db.transaction(async tx => { await tx.update(words).set({ ...changes, tags: JSON.stringify(tags) }).where(and(eq(words.id, id), eq(words.userId, ctx.user.id))); await tx.delete(pendingCaptures).where(and(eq(pendingCaptures.userId, ctx.user.id), eq(pendingCaptures.hanzi, changes.hanzi))); }); return { status: "updated" as const, word: { id, ...changes, tags } }; }),
    remove: protectedProcedure.input(z.object({ id: z.string().min(1) })).mutation(async ({ ctx, input }) => { const db = await getDb(); if (!db) throw new Error("Banco indisponível"); await db.delete(words).where(and(eq(words.id, input.id), eq(words.userId, ctx.user.id))); return { success: true }; }),
  }),
  text: router({
    create: protectedProcedure.input(textInput).mutation(async ({ ctx, input }) => { const db = await getDb(); if (!db) throw new Error("Banco indisponível"); const record = { id: nanoid(), userId: ctx.user.id, ...input, tags: JSON.stringify(input.tags), translationSegments: JSON.stringify(input.translationSegments) }; await db.insert(texts).values(record); return { ...record, tags: input.tags }; }),
    update: protectedProcedure.input(textInput.extend({ id: z.string().min(1) })).mutation(async ({ ctx, input }) => { const db = await getDb(); if (!db) throw new Error("Banco indisponível"); const { id, tags, translationSegments, ...changes } = input; await db.update(texts).set({ ...changes, tags: JSON.stringify(tags), translationSegments: JSON.stringify(translationSegments) }).where(and(eq(texts.id, id), eq(texts.userId, ctx.user.id))); return { id, ...changes, tags, translationSegments }; }),
    remove: protectedProcedure.input(z.object({ id: z.string().min(1) })).mutation(async ({ ctx, input }) => { const db = await getDb(); if (!db) throw new Error("Banco indisponível"); await db.delete(texts).where(and(eq(texts.id, input.id), eq(texts.userId, ctx.user.id))); return { success: true }; }),
    touch: protectedProcedure.input(z.object({ id: z.string().min(1), status: z.enum(["not-started", "in-progress", "completed"]).optional() })).mutation(async ({ ctx, input }) => { const db = await getDb(); if (!db) throw new Error("Banco indisponível"); const now = new Date(); const updates: Partial<typeof texts.$inferInsert> = { lastOpenedAt: now }; if (input.status) { updates.readingStatus = input.status; if (input.status === "in-progress") updates.startedAt = now; if (input.status === "completed") updates.completedAt = now; } await db.update(texts).set(updates).where(and(eq(texts.id, input.id), eq(texts.userId, ctx.user.id))); return { success: true }; }),
    setCompletion: protectedProcedure.input(z.object({ id: z.string().min(1), completed: z.boolean() })).mutation(async ({ ctx, input }) => { const db = await getDb(); if (!db) throw new Error("Banco indisponível"); const now = new Date(); await db.update(texts).set({ readingStatus: input.completed ? "completed" : "in-progress", completedAt: input.completed ? now : null, lastOpenedAt: now, startedAt: now }).where(and(eq(texts.id, input.id), eq(texts.userId, ctx.user.id))); return { completed: input.completed, completedAt: input.completed ? now : null }; }),
  }),
  pending: router({
    create: protectedProcedure.input(z.object({ hanzi: z.string().trim().min(1), pinyin: z.string().default(""), example: z.string().default(""), textId: z.string().optional(), textTitle: z.string().default("") })).mutation(async ({ ctx, input }) => { const db = await getDb(); if (!db) throw new Error("Banco indisponível"); const [existingWord] = await db.select().from(words).where(and(eq(words.userId, ctx.user.id), eq(words.hanzi, input.hanzi))).limit(1); if (existingWord) return { status: "word-exists" as const }; const [existingPending] = await db.select().from(pendingCaptures).where(and(eq(pendingCaptures.userId, ctx.user.id), eq(pendingCaptures.hanzi, input.hanzi))).limit(1); if (existingPending) return { status: "pending-exists" as const, pending: existingPending }; const now = new Date(); const record = { id: nanoid(), userId: ctx.user.id, ...input, textId: input.textId ?? null, createdAt: now }; try { await db.insert(pendingCaptures).values(record); return { status: "created" as const, pending: record }; } catch (error) { if (!isDuplicateEntry(error)) throw error; const [wordAfterRace] = await db.select().from(words).where(and(eq(words.userId, ctx.user.id), eq(words.hanzi, input.hanzi))).limit(1); if (wordAfterRace) return { status: "word-exists" as const }; const [pendingAfterRace] = await db.select().from(pendingCaptures).where(and(eq(pendingCaptures.userId, ctx.user.id), eq(pendingCaptures.hanzi, input.hanzi))).limit(1); if (pendingAfterRace) return { status: "pending-exists" as const, pending: pendingAfterRace }; throw error; } }),
    remove: protectedProcedure.input(z.object({ id: z.string().min(1) })).mutation(async ({ ctx, input }) => { const db = await getDb(); if (!db) throw new Error("Banco indisponível"); await db.delete(pendingCaptures).where(and(eq(pendingCaptures.id, input.id), eq(pendingCaptures.userId, ctx.user.id))); return { success: true }; }),
  }),
  review: router({
    due: protectedProcedure.input(z.object({ limit: z.number().int().min(1).max(50).default(20) }).default({ limit: 20 })).query(async ({ ctx, input }) => { const db = await getDb(); if (!db) throw new Error("Banco indisponível"); return db.select().from(words).where(and(eq(words.userId, ctx.user.id), lte(words.nextReviewAt, new Date()))).orderBy(asc(words.nextReviewAt)).limit(input.limit); }),
    rate: protectedProcedure.input(z.object({ wordId: z.string().min(1), rating: z.enum(["forgot", "hard", "easy"]) })).mutation(async ({ ctx, input }) => { const db = await getDb(); if (!db) throw new Error("Banco indisponível"); const [word] = await db.select().from(words).where(and(eq(words.id, input.wordId), eq(words.userId, ctx.user.id))).limit(1); if (!word) throw new Error("Palavra não encontrada"); const schedule = nextSchedule(word, input.rating); const now = new Date(); const today = dateKey(now); const [account] = await db.select().from(users).where(eq(users.id, ctx.user.id)).limit(1); const previousDate = account?.lastReviewDate ?? ""; const nextToday = previousDate === today ? (account?.reviewsToday ?? 0) + 1 : 1; const nextWeek = previousDate && isoWeekKey(new Date(`${previousDate}T00:00:00Z`)) === isoWeekKey(now) ? (account?.reviewsThisWeek ?? 0) + 1 : 1; const yesterday = new Date(now.getTime() - 86400000); const streak = previousDate === today ? (account?.streakCount ?? 0) : previousDate === dateKey(yesterday) ? (account?.streakCount ?? 0) + 1 : 1; await db.transaction(async tx => { await tx.update(words).set({ box: schedule.box, nextReviewAt: schedule.nextReviewAt, lastReviewedAt: now }).where(eq(words.id, word.id)); await tx.insert(reviews).values({ id: nanoid(), userId: ctx.user.id, wordId: word.id, rating: input.rating, previousBox: word.box, nextBox: schedule.box }); await tx.update(users).set({ lastReviewDate: today, streakCount: streak, totalReviews: (account?.totalReviews ?? 0) + 1, reviewsToday: nextToday, reviewsThisWeek: nextWeek }).where(eq(users.id, ctx.user.id)); }); return { wordId: word.id, box: schedule.box, nextReviewAt: schedule.nextReviewAt, totalReviews: (account?.totalReviews ?? 0) + 1, reviewsToday: nextToday, reviewsThisWeek: nextWeek, streakCount: streak }; }),
  }),
  preferences: protectedProcedure.input(z.object({ pinyinVisible: z.boolean(), pinyinMode: z.enum(["always", "adaptive", "on-demand"]), hanziSize: z.number().int().min(22).max(42), pinyinSize: z.number().int().min(10).max(18) })).mutation(async ({ ctx, input }) => { const db = await getDb(); if (!db) throw new Error("Banco indisponível"); await db.update(users).set({ pinyinVisible: input.pinyinMode === "always" ? 1 : 0, pinyinMode: input.pinyinMode, hanziSize: input.hanziSize, pinyinSize: input.pinyinSize }).where(eq(users.id, ctx.user.id)); return input; }),
});
