import { and, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { z } from "zod";
import { texts, words } from "../../drizzle/schema";
import { getDb } from "../db";
import { loadHsk2DictionaryIndex, resolveHsk2SentenceForUser } from "../hskDictionary";
import { recordCoverageGaps } from "../lexicalCoverage";
import { protectedProcedure, router } from "../_core/trpc";

const termSchema = z.string().trim().min(1).max(64);

export const dictionaryRouter = router({
  segment: protectedProcedure.input(z.object({ lines: z.array(z.string().max(6000)).max(100), sourceTextId: z.string().trim().min(1).max(64).optional() })).query(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new Error("Banco indisponível");
    if (input.sourceTextId) {
      const [ownedText] = await db.select({ id: texts.id }).from(texts).where(and(eq(texts.id, input.sourceTextId), eq(texts.userId, ctx.user.id))).limit(1);
      if (!ownedText) throw new Error("Texto de origem indisponível.");
    }
    const index = await loadHsk2DictionaryIndex();
    const resolved = await Promise.all(input.lines.map(async line => {
      const result = await resolveHsk2SentenceForUser(ctx.user.id, line, index);
      if (input.sourceTextId) await recordCoverageGaps({ userId: ctx.user.id, textId: input.sourceTextId, line, tokens: result.tokens });
      return result;
    }));
    return { system: index.dictionarySystem, version: index.dictionaryVersion, lines: resolved.map(result => result.tokens), usedAiFallback: resolved.some(result => result.usedAiFallback) };
  }),
  lookup: protectedProcedure.input(z.object({ term: termSchema })).query(async ({ ctx, input }) => {
    const index = await loadHsk2DictionaryIndex();
    const result = await resolveHsk2SentenceForUser(ctx.user.id, input.term, index);
    return { system: index.dictionarySystem, version: index.dictionaryVersion, tokens: result.tokens, usedAiFallback: result.usedAiFallback };
  }),
  addToNotebook: protectedProcedure.input(z.object({ dictionaryEntryId: z.string().trim().min(1).max(64), senseId: z.string().trim().min(1).max(128), surface: termSchema, pinyinDisplay: z.string().trim().min(1).max(512), confidence: z.enum(["high", "medium", "low", "ai"]), textId: z.string().trim().min(1).max(64), sourceSentence: z.string().trim().min(1).max(6000) })).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new Error("Banco indisponível");
    const index = await loadHsk2DictionaryIndex();
    const entry = index.byId.get(input.dictionaryEntryId);
    const candidate = index.candidatesById.get(input.senseId);
    if (!entry || !candidate || candidate.hskEntryId !== entry.id) throw new Error("Entrada do dicionário indisponível.");
    const [[ownedText], [existing]] = await Promise.all([
      db.select({ id: texts.id, title: texts.title }).from(texts).where(and(eq(texts.id, input.textId), eq(texts.userId, ctx.user.id))).limit(1),
      db.select().from(words).where(and(eq(words.userId, ctx.user.id), eq(words.hanzi, input.surface))).limit(1),
    ]);
    if (!ownedText) throw new Error("Texto de origem indisponível.");
    if (existing) return { status: "existing" as const, word: existing };
    const now = new Date();
    const record = {
      id: nanoid(), userId: ctx.user.id, hanzi: input.surface, pinyin: input.pinyinDisplay,
      meaning: candidate.meaningsPtBr.join(" · ") || candidate.meaningsEn.join(" · "),
      notes: `${entry.hsk ? entry.hsk.system : "Complemento lexical aprovado"} · Sentido ${input.senseId} · Frase: ${input.sourceSentence}`,
      tags: JSON.stringify(entry.hsk ? [entry.hsk.system, `Nível ${entry.hsk.firstLevel}`] : ["Complemento lexical"]),
      dictionaryEntryId: entry.id, dictionaryHskVersion: entry.hsk?.version ?? null, dictionaryHskLevel: entry.hsk?.firstLevel ?? null, dictionarySenseId: input.senseId, dictionaryPinyin: input.pinyinDisplay, dictionaryConfidence: input.confidence,
      sourceTextId: ownedText.id, sourceTextTitle: ownedText.title, sourceSentence: input.sourceSentence,
      box: 1, nextReviewAt: now, createdAt: now, updatedAt: now,
    };
    try {
      await db.insert(words).values(record);
      return { status: "created" as const, word: record };
    } catch (error) {
      const [winner] = await db.select().from(words).where(and(eq(words.userId, ctx.user.id), eq(words.hanzi, input.surface))).limit(1);
      if (winner) return { status: "existing" as const, word: winner };
      throw error;
    }
  }),
});
