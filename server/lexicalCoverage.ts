import { createHash } from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";
import { nanoid } from "nanoid";
import { z } from "zod";
import {
  lexicalCoverageObservations,
  lexicalCoverageQueue,
  lexicalSupplementEntries,
} from "../drizzle/schema";
import { getDb } from "./db";
import { invalidateHsk2ResolutionCaches } from "./hskDictionary";
import { adminProcedure, router } from "./_core/trpc";

export const coverageCategories = ["suffix", "particle", "proper-noun", "compound", "measure-word", "other"] as const;
export type CoverageCategory = typeof coverageCategories[number];

const cjkSurface = /^[\u3400-\u9fff]{1,6}$/;
const suffixes = new Set(["们", "儿"]);
const particles = new Set(["的", "了", "吗", "呢", "吧", "啊", "呀", "着", "过"]);
const measureWords = new Set(["个", "位", "本", "张", "只", "条", "件", "杯", "口", "辆", "台", "把"]);

export type CoverageSuggestion = {
  category: CoverageCategory;
  contextHint: string;
  pinyin?: string;
  pinyinNumbered?: string;
  meaningsPtBr?: string[];
  meaningsEn?: string[];
  partOfSpeechPtBr?: string[];
};

export function coverageSuggestion(surface: string): CoverageSuggestion {
  if (surface === "们") {
    return {
      category: "suffix",
      contextHint: "Sufixo de plural após pronomes ou pessoas.",
      pinyin: "men",
      pinyinNumbered: "men5",
      meaningsPtBr: ["sufixo de plural para pessoas"],
      meaningsEn: ["plural suffix used after pronouns and nouns denoting people"],
      partOfSpeechPtBr: ["sufixo"],
    };
  }
  if (surface === "儿") {
    return {
      category: "suffix",
      contextHint: "Sufixo ligado a certas palavras e pronúncias do norte da China.",
      pinyin: "er",
      pinyinNumbered: "er2",
      meaningsPtBr: ["sufixo -r; forma ligada em certas palavras"],
      meaningsEn: ["suffix -r; rhotacization marker"],
      partOfSpeechPtBr: ["sufixo"],
    };
  }
  if (suffixes.has(surface)) return { category: "suffix", contextHint: "Sufixo frequente em palavras chinesas." };
  if (particles.has(surface)) return { category: "particle", contextHint: "Partícula gramatical frequente." };
  if (measureWords.has(surface)) return { category: "measure-word", contextHint: "Classificador ou palavra de medida comum." };
  if (Array.from(surface).length > 1) return { category: "compound", contextHint: "Composto frequente ausente do índice atual." };
  return { category: "other", contextHint: "Hanzi sem correspondência no índice atual." };
}

export function isCoverageCandidate(token: { surface: string; entry: unknown }): boolean {
  return !token.entry && cjkSurface.test(token.surface);
}

function duplicate(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: string }).code === "ER_DUP_ENTRY";
}

async function getOrCreateQueue(surface: string) {
  const db = await getDb();
  if (!db) return null;
  const [existing] = await db.select().from(lexicalCoverageQueue).where(eq(lexicalCoverageQueue.surface, surface)).limit(1);
  if (existing) return existing;
  const suggestion = coverageSuggestion(surface);
  const record = {
    id: nanoid(),
    surface,
    category: suggestion.category,
    contextHint: suggestion.contextHint,
    occurrenceCount: 0,
    observationCount: 0,
    status: "detected" as const,
    firstSeenAt: new Date(),
    lastSeenAt: new Date(),
  };
  try {
    await db.insert(lexicalCoverageQueue).values(record);
    return record;
  } catch (error) {
    if (!duplicate(error)) throw error;
    const [winner] = await db.select().from(lexicalCoverageQueue).where(eq(lexicalCoverageQueue.surface, surface)).limit(1);
    return winner ?? null;
  }
}

/**
 * Persiste somente uma observação por usuário, texto, sentença e token.
 * Não armazena frase bruta: o contexto visível para revisão é uma dica gramatical.
 */
export async function recordCoverageGaps({ userId, textId, line, tokens }: {
  userId: number;
  textId: string;
  line: string;
  tokens: Array<{ surface: string; entry: unknown }>;
}) {
  const db = await getDb();
  if (!db) return;
  const counts = new Map<string, number>();
  tokens.filter(isCoverageCandidate).forEach(token => counts.set(token.surface, (counts.get(token.surface) ?? 0) + 1));
  if (!counts.size) return;
  const sentenceHash = createHash("sha256").update(line).digest("hex");
  await Promise.all(Array.from(counts.entries()).map(async ([surface, occurrences]) => {
    const queue = await getOrCreateQueue(surface);
    if (!queue || queue.status !== "detected") return;
    const [alreadyRecorded] = await db.select({ id: lexicalCoverageObservations.id })
      .from(lexicalCoverageObservations)
      .where(and(
        eq(lexicalCoverageObservations.queueId, queue.id),
        eq(lexicalCoverageObservations.userId, userId),
        eq(lexicalCoverageObservations.textId, textId),
        eq(lexicalCoverageObservations.sentenceHash, sentenceHash),
      ))
      .limit(1);
    if (alreadyRecorded) return;
    try {
      await db.transaction(async tx => {
        await tx.insert(lexicalCoverageObservations).values({
          id: nanoid(), queueId: queue.id, userId, textId, sentenceHash, occurrences,
        });
        await tx.update(lexicalCoverageQueue).set({
          occurrenceCount: sql`${lexicalCoverageQueue.occurrenceCount} + ${occurrences}`,
          observationCount: sql`${lexicalCoverageQueue.observationCount} + 1`,
          lastSeenAt: new Date(),
        }).where(eq(lexicalCoverageQueue.id, queue.id));
      });
    } catch (error) {
      if (!duplicate(error)) throw error;
    }
  }));
}

const categorySchema = z.enum(coverageCategories);
const meaningsSchema = z.array(z.string().trim().min(1).max(300)).min(1).max(5);

export const lexicalCoverageRouter = router({
  list: adminProcedure.input(z.object({ status: z.enum(["detected", "approved", "dismissed"]).default("detected"), limit: z.number().int().min(1).max(100).default(50) }).default(() => ({ status: "detected" as const, limit: 50 }))).query(async ({ input }) => {
    const db = await getDb();
    if (!db) throw new Error("Banco indisponível");
    const rows = await db.select().from(lexicalCoverageQueue)
      .where(eq(lexicalCoverageQueue.status, input.status))
      .orderBy(desc(lexicalCoverageQueue.occurrenceCount), desc(lexicalCoverageQueue.lastSeenAt))
      .limit(input.limit);
    return {
      items: rows.map(row => ({ ...row, priority: row.occurrenceCount * 10 + row.observationCount * 4, suggestion: coverageSuggestion(row.surface) })),
    };
  }),
  approve: adminProcedure.input(z.object({
    queueId: z.string().min(1).max(64),
    traditional: z.string().trim().min(1).max(64),
    pinyin: z.string().trim().min(1).max(256),
    pinyinNumbered: z.string().trim().min(1).max(256),
    meaningsPtBr: meaningsSchema,
    meaningsEn: meaningsSchema,
    partOfSpeechPtBr: meaningsSchema,
    labels: z.array(z.string().trim().min(1).max(48)).max(12).default(["supplementary"]),
    category: categorySchema,
    sourceName: z.string().trim().min(2).max(96),
    sourceReference: z.string().trim().max(2000).default(""),
  })).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new Error("Banco indisponível");
    const [queue] = await db.select().from(lexicalCoverageQueue).where(eq(lexicalCoverageQueue.id, input.queueId)).limit(1);
    if (!queue || queue.status !== "detected") throw new Error("Sugestão indisponível para aprovação.");
    const [existing] = await db.select().from(lexicalSupplementEntries).where(eq(lexicalSupplementEntries.simplified, queue.surface)).limit(1);
    if (existing) throw new Error("Já existe um complemento aprovado para esta forma.");
    const supplement = {
      id: nanoid(), simplified: queue.surface, traditional: input.traditional, pinyin: input.pinyin,
      pinyinNumbered: input.pinyinNumbered, meaningsEn: JSON.stringify(input.meaningsEn), meaningsPtBr: JSON.stringify(input.meaningsPtBr),
      partOfSpeechPtBr: JSON.stringify(input.partOfSpeechPtBr), labels: JSON.stringify(Array.from(new Set(["supplementary", ...input.labels]))),
      category: input.category, sourceName: input.sourceName, sourceReference: input.sourceReference,
      createdByUserId: ctx.user.id, approvedAt: new Date(),
    };
    await db.transaction(async tx => {
      await tx.insert(lexicalSupplementEntries).values(supplement);
      await tx.update(lexicalCoverageQueue).set({ status: "approved", category: input.category, approvedSupplementId: supplement.id, lastSeenAt: new Date() }).where(eq(lexicalCoverageQueue.id, queue.id));
    });
    await invalidateHsk2ResolutionCaches();
    return { status: "approved" as const, supplement };
  }),
  dismiss: adminProcedure.input(z.object({ queueId: z.string().min(1).max(64) })).mutation(async ({ input }) => {
    const db = await getDb();
    if (!db) throw new Error("Banco indisponível");
    await db.update(lexicalCoverageQueue).set({ status: "dismissed", lastSeenAt: new Date() }).where(and(eq(lexicalCoverageQueue.id, input.queueId), eq(lexicalCoverageQueue.status, "detected")));
    return { success: true } as const;
  }),
});
