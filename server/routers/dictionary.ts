import { and, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { z } from "zod";
import { hskDictionaryEntries, texts, words } from "../../drizzle/schema";
import { getDb } from "../db";
import { HSK_2_VERSION, loadHsk2DictionaryIndex, segmentHsk2Line } from "../hskDictionary";
import { protectedProcedure, router } from "../_core/trpc";

const termSchema = z.string().trim().min(1).max(64);

export const dictionaryRouter = router({
  segment: protectedProcedure.input(z.object({ lines: z.array(z.string().max(6000)).max(100) })).query(async ({ input }) => {
    const index = await loadHsk2DictionaryIndex();
    return { system: "HSK", version: HSK_2_VERSION, lines: input.lines.map(line => segmentHsk2Line(line, index)) };
  }),
  lookup: protectedProcedure.input(z.object({ term: termSchema })).query(async ({ input }) => {
    const index = await loadHsk2DictionaryIndex();
    return { system: "HSK", version: HSK_2_VERSION, entries: index.byForm.get(input.term) ?? [] };
  }),
  addToNotebook: protectedProcedure.input(z.object({ dictionaryEntryId: z.string().trim().min(1).max(64), textId: z.string().trim().min(1).max(64), sourceSentence: z.string().trim().min(1).max(6000) })).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new Error("Banco indisponível");
    const index = await loadHsk2DictionaryIndex();
    const entry = index.byId.get(input.dictionaryEntryId);
    if (!entry || entry.hsk.version !== HSK_2_VERSION) throw new Error("Entrada HSK 2.0 indisponível.");
    const [[ownedText], [existing]] = await Promise.all([
      db.select({ id: texts.id, title: texts.title }).from(texts).where(and(eq(texts.id, input.textId), eq(texts.userId, ctx.user.id))).limit(1),
      db.select().from(words).where(and(eq(words.userId, ctx.user.id), eq(words.hanzi, entry.simplified))).limit(1),
    ]);
    if (!ownedText) throw new Error("Texto de origem indisponível.");
    if (existing) return { status: "existing" as const, word: existing };
    const now = new Date();
    const record = {
      id: nanoid(), userId: ctx.user.id, hanzi: entry.simplified, pinyin: entry.pinyin,
      meaning: entry.meaningsPtBr.join(" · ") || entry.meaningsEn.join(" · "),
      notes: `Dicionário HSK 2.0 · Frase: ${input.sourceSentence}`,
      tags: JSON.stringify(["HSK 2.0", `HSK ${entry.hsk.firstLevel}`]),
      dictionaryEntryId: entry.id, dictionaryHskVersion: HSK_2_VERSION, dictionaryHskLevel: entry.hsk.firstLevel,
      sourceTextId: ownedText.id, sourceTextTitle: ownedText.title, sourceSentence: input.sourceSentence,
      box: 1, nextReviewAt: now, createdAt: now, updatedAt: now,
    };
    try {
      await db.insert(words).values(record);
      return { status: "created" as const, word: record };
    } catch (error) {
      const [winner] = await db.select().from(words).where(and(eq(words.userId, ctx.user.id), eq(words.hanzi, entry.simplified))).limit(1);
      if (winner) return { status: "existing" as const, word: winner };
      throw error;
    }
  }),
});
