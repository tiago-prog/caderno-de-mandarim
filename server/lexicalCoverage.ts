import { createHash } from "node:crypto";
import { and, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { nanoid } from "nanoid";
import { z } from "zod";
import {
  lexicalCoverageObservations,
  lexicalCoverageQueue,
  lexicalEditorialRevisionLogs,
  lexicalEditorialOverrides,
  lexicalSupplementEntries,
  lexicalSupplementRevisionLogs,
} from "../drizzle/schema";
import { getDb } from "./db";
import { invalidateHsk2ResolutionCaches } from "./hskDictionary";
import { candidateIdLineage, loadLexicalDataPackage, type StaticLexicalCandidate } from "./lexicalData";
import { adminProcedure, router } from "./_core/trpc";

export const coverageCategories = ["suffix", "particle", "proper-noun", "compound", "measure-word", "other"] as const;
export type CoverageCategory = typeof coverageCategories[number];

const cjkSurface = /^[\u3400-\u9fff]{1,6}$/;
const suffixes = new Set(["们", "儿"]);
const particles = new Set(["的", "了", "吗", "呢", "吧", "啊", "呀", "着", "过"]);
const measureWords = new Set(["个", "位", "本", "张", "只", "条", "件", "杯", "口", "辆", "台", "把"]);
const compoundStartBlockers = new Set(["我", "你", "他", "她", "它", "咱", "您"]);
const compoundEndBlockers = new Set(["的", "了", "吗", "呢", "吧", "啊", "呀", "着", "过"]);

export type CoverageSuggestion = {
  category: CoverageCategory;
  contextHint: string;
  pinyin?: string;
  pinyinNumbered?: string;
  meaningsPtBr?: string[];
  meaningsEn?: string[];
  partOfSpeechPtBr?: string[];
};

type CoverageToken = { surface: string; entry: unknown };

export function coverageSuggestion(surface: string): CoverageSuggestion {
  if (surface === "们") {
    return { category: "suffix", contextHint: "Sufixo de plural após pronomes ou pessoas.", pinyin: "men", pinyinNumbered: "men5", meaningsPtBr: ["sufixo de plural para pessoas"], meaningsEn: ["plural suffix used after pronouns and nouns denoting people"], partOfSpeechPtBr: ["sufixo"] };
  }
  if (surface === "儿") {
    return { category: "suffix", contextHint: "Sufixo ligado a certas palavras e pronúncias do norte da China.", pinyin: "er", pinyinNumbered: "er2", meaningsPtBr: ["sufixo -r; forma ligada em certas palavras"], meaningsEn: ["suffix -r; rhotacization marker"], partOfSpeechPtBr: ["sufixo"] };
  }
  if (suffixes.has(surface)) return { category: "suffix", contextHint: "Sufixo frequente em palavras chinesas." };
  if (particles.has(surface)) return { category: "particle", contextHint: "Partícula gramatical frequente." };
  if (measureWords.has(surface)) return { category: "measure-word", contextHint: "Classificador ou palavra de medida comum." };
  if (Array.from(surface).length > 1) return { category: "compound", contextHint: "Possível composto formado por caracteres reconhecidos isoladamente, mas ausente do índice atual." };
  return { category: "other", contextHint: "Hanzi sem correspondência no índice atual." };
}

export function isCoverageCandidate(token: CoverageToken): boolean {
  return !token.entry && cjkSurface.test(token.surface);
}

/**
 * Encontra compostos curtos quando o resolvedor só conseguiu reconhecer os
 * caracteres isoladamente. O resultado é apenas uma sugestão editorial: nunca
 * é incorporado ao índice sem aprovação explícita de administrador.
 */
export function collectCompoundCoverageCandidates(tokens: CoverageToken[]): string[] {
  const compounds = new Set<string>();
  for (let index = 0; index < tokens.length - 1; index += 1) {
    const first = tokens[index];
    const second = tokens[index + 1];
    if (!first || !second) continue;
    const firstIsKnownUnit = Boolean(first.entry) || suffixes.has(first.surface);
    const secondIsKnownUnit = Boolean(second.entry) || suffixes.has(second.surface);
    if (!firstIsKnownUnit || !secondIsKnownUnit || !/^[\u3400-\u9fff]$/.test(first.surface) || !/^[\u3400-\u9fff]$/.test(second.surface)) continue;
    if (compoundStartBlockers.has(first.surface) || compoundEndBlockers.has(second.surface)) continue;
    if (suffixes.has(second.surface) && index > 0 && Boolean(tokens[index - 1]?.entry)) continue;

    const third = tokens[index + 2];
    const thirdIsSuffix = Boolean(third && suffixes.has(third.surface) && /^[\u3400-\u9fff]$/.test(third.surface));
    if (thirdIsSuffix) {
      compounds.add(`${first.surface}${second.surface}${third!.surface}`);
    } else {
      compounds.add(`${first.surface}${second.surface}`);
    }
  }
  return Array.from(compounds);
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
  const record = { id: nanoid(), surface, category: suggestion.category, contextHint: suggestion.contextHint, occurrenceCount: 0, observationCount: 0, status: "detected" as const, firstSeenAt: new Date(), lastSeenAt: new Date() };
  try {
    await db.insert(lexicalCoverageQueue).values(record);
    return record;
  } catch (error) {
    if (!duplicate(error)) throw error;
    const [winner] = await db.select().from(lexicalCoverageQueue).where(eq(lexicalCoverageQueue.surface, surface)).limit(1);
    return winner ?? null;
  }
}

/** Persiste somente uma observação por usuário, texto, sentença e token. Não armazena frase bruta. */
export async function recordCoverageGaps({ userId, textId, line, tokens }: { userId: number; textId: string; line: string; tokens: CoverageToken[] }) {
  const db = await getDb();
  if (!db) return;
  const counts = new Map<string, number>();
  tokens.filter(isCoverageCandidate).forEach(token => counts.set(token.surface, (counts.get(token.surface) ?? 0) + 1));
  collectCompoundCoverageCandidates(tokens).forEach(surface => counts.set(surface, (counts.get(surface) ?? 0) + 1));
  if (!counts.size) return;
  const sentenceHash = createHash("sha256").update(line).digest("hex");
  await Promise.all(Array.from(counts.entries()).map(async ([surface, occurrences]) => {
    const queue = await getOrCreateQueue(surface);
    if (!queue || queue.status !== "detected") return;
    const [alreadyRecorded] = await db.select({ id: lexicalCoverageObservations.id }).from(lexicalCoverageObservations).where(and(eq(lexicalCoverageObservations.queueId, queue.id), eq(lexicalCoverageObservations.userId, userId), eq(lexicalCoverageObservations.textId, textId), eq(lexicalCoverageObservations.sentenceHash, sentenceHash))).limit(1);
    if (alreadyRecorded) return;
    try {
      await db.transaction(async tx => {
        await tx.insert(lexicalCoverageObservations).values({ id: nanoid(), queueId: queue.id, userId, textId, sentenceHash, occurrences });
        await tx.update(lexicalCoverageQueue).set({ occurrenceCount: sql`${lexicalCoverageQueue.occurrenceCount} + ${occurrences}`, observationCount: sql`${lexicalCoverageQueue.observationCount} + 1`, lastSeenAt: new Date() }).where(eq(lexicalCoverageQueue.id, queue.id));
      });
    } catch (error) {
      if (!duplicate(error)) throw error;
    }
  }));
}

const categorySchema = z.enum(coverageCategories);
const confidenceSchema = z.enum(["low", "medium", "high"]);
const translationStatusSchema = z.enum(["draft", "reviewed"]);
const meaningsSchema = z.array(z.string().trim().min(1).max(300)).min(1).max(16);
const baseSupplementSchema = z.object({
  simplified: z.string().trim().regex(cjkSurface, "Use de um a seis caracteres chineses."),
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
});

const escapeLike = (value: string) => value.replace(/[\\%_]/g, "\\$&");
const editorialHash = (meaningsEn: string) => createHash("sha256").update(meaningsEn).digest("hex");

type SupplementSnapshotSource = Pick<typeof lexicalSupplementEntries.$inferSelect,
  "simplified" | "traditional" | "pinyin" | "pinyinNumbered" | "meaningsEn" | "meaningsPtBr" | "partOfSpeechPtBr" | "labels" | "category" | "sourceName" | "sourceReference">;

/** Forma canônica para auditoria de complementos; preserva valores JSON sem reinterpretá-los. */
export function supplementSnapshot(supplement: SupplementSnapshotSource) {
  return JSON.stringify({
    simplified: supplement.simplified,
    traditional: supplement.traditional,
    pinyin: supplement.pinyin,
    pinyinNumbered: supplement.pinyinNumbered,
    meaningsPtBr: supplement.meaningsPtBr,
    meaningsEn: supplement.meaningsEn,
    partOfSpeechPtBr: supplement.partOfSpeechPtBr,
    labels: supplement.labels,
    category: supplement.category,
    sourceName: supplement.sourceName,
    sourceReference: supplement.sourceReference,
  });
}

export function toEditorialCandidate(candidate: StaticLexicalCandidate) {
  return {
    id: candidate.id,
    hskEntryId: candidate.hskEntryId,
    surface: candidate.surface,
    traditional: candidate.traditional,
    pinyin: candidate.pinyin,
    pinyinNumbered: candidate.pinyinNumbered,
    meaningsEn: JSON.stringify(candidate.meaningsEn),
    meaningsPtBr: JSON.stringify(candidate.meaningsPtBr),
    partOfSpeechPtBr: JSON.stringify(candidate.partOfSpeechPtBr),
    labels: JSON.stringify(candidate.labels),
    sourceName: candidate.sourceName,
    frequencyRank: candidate.frequencyRank,
    hskFirstLevel: candidate.hskFirstLevel,
    preferred: candidate.preferred ? 1 : 0,
  };
}

export function matchesCandidate(candidate: StaticLexicalCandidate, query: string) {
  return [candidate.surface, candidate.traditional, candidate.pinyin, candidate.pinyinNumbered].some(value => value.toLocaleLowerCase().includes(query));
}

async function writeEditorialRevisionLog(args: {
  candidateId: string; action: "created" | "updated"; previous?: typeof lexicalEditorialOverrides.$inferSelect; nextMeanings: string; nextStatus: "draft" | "reviewed"; nextConfidence: "low" | "medium" | "high"; nextSourceName: string; nextNotes: string; changedByUserId: number;
}) {
  const db = await getDb();
  if (!db) throw new Error("Banco indisponível");
  await db.insert(lexicalEditorialRevisionLogs).values({
    id: nanoid(), candidateId: args.candidateId, language: "pt-BR", action: args.action,
    previousMeanings: args.previous?.meanings ?? "", nextMeanings: args.nextMeanings,
    previousStatus: args.previous?.status ?? "", nextStatus: args.nextStatus,
    previousConfidence: args.previous?.confidence ?? "", nextConfidence: args.nextConfidence,
    previousSourceName: args.previous?.sourceName ?? "", nextSourceName: args.nextSourceName,
    previousNotes: args.previous?.notes ?? "", nextNotes: args.nextNotes,
    changedByUserId: args.changedByUserId,
  });
}

export const lexicalCoverageRouter = router({
  list: adminProcedure.input(z.object({ status: z.enum(["detected", "approved", "dismissed"]).default("detected"), limit: z.number().int().min(1).max(100).default(50) }).default(() => ({ status: "detected" as const, limit: 50 }))).query(async ({ input }) => {
    const db = await getDb();
    if (!db) throw new Error("Banco indisponível");
    const rows = await db.select().from(lexicalCoverageQueue).where(eq(lexicalCoverageQueue.status, input.status)).orderBy(desc(lexicalCoverageQueue.occurrenceCount), desc(lexicalCoverageQueue.lastSeenAt)).limit(input.limit);
    return { items: rows.map(row => ({ ...row, priority: row.occurrenceCount * 10 + row.observationCount * 4, suggestion: coverageSuggestion(row.surface) })) };
  }),
  search: adminProcedure.input(z.object({ query: z.string().trim().min(1).max(64), limit: z.number().int().min(1).max(50).default(20) })).query(async ({ input }) => {
    const db = await getDb();
    if (!db) throw new Error("Banco indisponível");
    const pattern = `%${escapeLike(input.query)}%`;
    const [editorialRows, supplementRows] = await Promise.all([
      db.select().from(lexicalEditorialOverrides).where(eq(lexicalEditorialOverrides.language, "pt-BR")),
      db.select().from(lexicalSupplementEntries).where(or(like(lexicalSupplementEntries.simplified, pattern), like(lexicalSupplementEntries.traditional, pattern), like(lexicalSupplementEntries.pinyin, pattern), like(lexicalSupplementEntries.pinyinNumbered, pattern))).limit(input.limit),
    ]);
    const lexical = await loadLexicalDataPackage();
    const staticEditorial = lexical.editorialByCandidateId;
    const editorialByCandidate = new Map(editorialRows.map(row => [row.candidateId, row]));
    const candidateRows = lexical.candidates.filter(candidate => matchesCandidate(candidate, input.query.toLocaleLowerCase())).slice(0, input.limit).map(candidate => {
      const editorial = candidateIdLineage(lexical, candidate.id).map(candidateId => editorialByCandidate.get(candidateId)).find(Boolean) ?? staticEditorial.get(candidate.id);
      return {
        kind: "candidate" as const,
        ...toEditorialCandidate(candidate),
        editorialMeanings: JSON.stringify(editorial?.meanings ?? candidate.meaningsPtBr),
        editorialStatus: editorial?.status ?? "draft",
        editorialConfidence: editorial?.confidence ?? "medium",
        editorialSourceName: editorial?.sourceName ?? "",
        editorialNotes: editorial?.notes ?? "",
      };
    });
    return { items: [...candidateRows, ...supplementRows.map(row => ({ kind: "supplement" as const, id: row.id, surface: row.simplified, traditional: row.traditional, pinyin: row.pinyin, pinyinNumbered: row.pinyinNumbered, meaningsEn: row.meaningsEn, meaningsPtBr: row.meaningsPtBr, category: row.category, sourceName: row.sourceName, sourceReference: row.sourceReference }))].slice(0, input.limit) };
  }),
  editorialDetail: adminProcedure.input(z.object({ candidateId: z.string().trim().min(1).max(128) })).query(async ({ input }) => {
    const db = await getDb();
    if (!db) throw new Error("Banco indisponível");
    const lexical = await loadLexicalDataPackage();
    const staticCandidate = lexical.candidates.find(candidate => candidate.id === input.candidateId);
    const candidate = staticCandidate ? toEditorialCandidate(staticCandidate) : null;
    if (!candidate) throw new Error("Candidata lexical indisponível.");
    const lineage = candidateIdLineage(lexical, input.candidateId);
    const [editorialRows, revisions] = await Promise.all([
      db.select().from(lexicalEditorialOverrides).where(and(inArray(lexicalEditorialOverrides.candidateId, lineage), eq(lexicalEditorialOverrides.language, "pt-BR"))).limit(1),
      db.select().from(lexicalEditorialRevisionLogs).where(and(inArray(lexicalEditorialRevisionLogs.candidateId, lineage), eq(lexicalEditorialRevisionLogs.language, "pt-BR"))).orderBy(desc(lexicalEditorialRevisionLogs.createdAt)).limit(20),
    ]);
    return { candidate, editorial: editorialRows[0] ?? lexical.editorialByCandidateId.get(input.candidateId) ?? null, revisions };
  }),
  supplementDetail: adminProcedure.input(z.object({ supplementId: z.string().trim().min(1).max(64) })).query(async ({ input }) => {
    const db = await getDb();
    if (!db) throw new Error("Banco indisponível");
    const [supplement] = await db.select().from(lexicalSupplementEntries).where(eq(lexicalSupplementEntries.id, input.supplementId)).limit(1);
    if (!supplement) throw new Error("Complemento indisponível.");
    const revisions = await db.select().from(lexicalSupplementRevisionLogs).where(eq(lexicalSupplementRevisionLogs.supplementId, supplement.id)).orderBy(desc(lexicalSupplementRevisionLogs.createdAt)).limit(20);
    return { supplement, revisions };
  }),
  saveEditorial: adminProcedure.input(z.object({ candidateId: z.string().trim().min(1).max(128), meaningsPtBr: meaningsSchema, status: translationStatusSchema.default("draft"), confidence: confidenceSchema.default("medium"), sourceName: z.string().trim().min(2).max(64), notes: z.string().trim().max(4000).default("") })).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new Error("Banco indisponível");
    const lexical = await loadLexicalDataPackage();
    const candidate = lexical.candidates.find(item => item.id === input.candidateId);
    if (!candidate) throw new Error("Candidata lexical indisponível.");
    const staticEditorial = lexical.editorialByCandidateId.get(input.candidateId);
    const lineage = candidateIdLineage(lexical, input.candidateId);
    const [existing] = await db.select().from(lexicalEditorialOverrides).where(and(inArray(lexicalEditorialOverrides.candidateId, lineage), eq(lexicalEditorialOverrides.language, "pt-BR"))).limit(1);
    const previous = existing ?? staticEditorial;
    const meanings = JSON.stringify(input.meaningsPtBr);
    const next = { meanings, status: input.status, confidence: input.confidence, sourceName: input.sourceName, notes: input.notes };
    await db.transaction(async tx => {
      if (existing) {
        await tx.update(lexicalEditorialOverrides).set(next).where(eq(lexicalEditorialOverrides.id, existing.id));
      } else {
        await tx.insert(lexicalEditorialOverrides).values({ id: nanoid(), candidateId: input.candidateId, language: "pt-BR", sourceDefinitionHash: staticEditorial?.sourceDefinitionHash ?? editorialHash(JSON.stringify(candidate.meaningsEn)), model: null, ...next });
      }
      await tx.insert(lexicalEditorialRevisionLogs).values({ id: nanoid(), candidateId: existing?.candidateId ?? input.candidateId, language: "pt-BR", action: previous ? "updated" : "created", previousMeanings: previous ? JSON.stringify(previous.meanings) : "", nextMeanings: meanings, previousStatus: previous?.status ?? "", nextStatus: input.status, previousConfidence: previous?.confidence ?? "", nextConfidence: input.confidence, previousSourceName: previous?.sourceName ?? "", nextSourceName: input.sourceName, previousNotes: previous?.notes ?? "", nextNotes: input.notes, changedByUserId: ctx.user.id });
    });
    await invalidateHsk2ResolutionCaches();
    return { status: existing ? "updated" as const : "created" as const };
  }),
  approve: adminProcedure.input(baseSupplementSchema.extend({ queueId: z.string().min(1).max(64) })).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new Error("Banco indisponível");
    const [queue] = await db.select().from(lexicalCoverageQueue).where(eq(lexicalCoverageQueue.id, input.queueId)).limit(1);
    if (!queue || queue.status !== "detected") throw new Error("Sugestão indisponível para aprovação.");
    if (queue.surface !== input.simplified) throw new Error("A forma da sugestão não pode ser alterada durante a aprovação.");
    const [existing] = await db.select().from(lexicalSupplementEntries).where(eq(lexicalSupplementEntries.simplified, queue.surface)).limit(1);
    if (existing) throw new Error("Já existe um complemento aprovado para esta forma.");
    const supplement = { id: nanoid(), simplified: queue.surface, traditional: input.traditional, pinyin: input.pinyin, pinyinNumbered: input.pinyinNumbered, meaningsEn: JSON.stringify(input.meaningsEn), meaningsPtBr: JSON.stringify(input.meaningsPtBr), partOfSpeechPtBr: JSON.stringify(input.partOfSpeechPtBr), labels: JSON.stringify(Array.from(new Set(["supplementary", ...input.labels]))), category: input.category, sourceName: input.sourceName, sourceReference: input.sourceReference, createdByUserId: ctx.user.id, approvedAt: new Date() };
    await db.transaction(async tx => {
      await tx.insert(lexicalSupplementEntries).values(supplement);
      await tx.update(lexicalCoverageQueue).set({ status: "approved", category: input.category, approvedSupplementId: supplement.id, lastSeenAt: new Date() }).where(eq(lexicalCoverageQueue.id, queue.id));
      await tx.insert(lexicalEditorialRevisionLogs).values({ id: nanoid(), candidateId: `supplement-${supplement.id}`, language: "pt-BR", action: "created", previousMeanings: "", nextMeanings: supplement.meaningsPtBr, previousStatus: "", nextStatus: "reviewed", previousConfidence: "", nextConfidence: "high", previousSourceName: "", nextSourceName: input.sourceName, previousNotes: "", nextNotes: input.sourceReference, changedByUserId: ctx.user.id });
      await tx.insert(lexicalSupplementRevisionLogs).values({ id: nanoid(), supplementId: supplement.id, action: "created", previousSnapshot: "", nextSnapshot: supplementSnapshot(supplement), changedByUserId: ctx.user.id });
    });
    await invalidateHsk2ResolutionCaches();
    return { status: "approved" as const, supplement };
  }),
  createSupplement: adminProcedure.input(baseSupplementSchema).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) throw new Error("Banco indisponível");
    const [existing] = await db.select({ id: lexicalSupplementEntries.id }).from(lexicalSupplementEntries).where(eq(lexicalSupplementEntries.simplified, input.simplified)).limit(1);
    if (existing) throw new Error("Já existe um complemento para esta forma.");
    const supplement = { id: nanoid(), simplified: input.simplified, traditional: input.traditional, pinyin: input.pinyin, pinyinNumbered: input.pinyinNumbered, meaningsEn: JSON.stringify(input.meaningsEn), meaningsPtBr: JSON.stringify(input.meaningsPtBr), partOfSpeechPtBr: JSON.stringify(input.partOfSpeechPtBr), labels: JSON.stringify(Array.from(new Set(["supplementary", ...input.labels]))), category: input.category, sourceName: input.sourceName, sourceReference: input.sourceReference, createdByUserId: ctx.user.id, approvedAt: new Date() };
    await db.transaction(async tx => {
      await tx.insert(lexicalSupplementEntries).values(supplement);
      await tx.insert(lexicalEditorialRevisionLogs).values({ id: nanoid(), candidateId: `supplement-${supplement.id}`, language: "pt-BR", action: "created", previousMeanings: "", nextMeanings: supplement.meaningsPtBr, previousStatus: "", nextStatus: "reviewed", previousConfidence: "", nextConfidence: "high", previousSourceName: "", nextSourceName: input.sourceName, previousNotes: "", nextNotes: input.sourceReference, changedByUserId: ctx.user.id });
      await tx.insert(lexicalSupplementRevisionLogs).values({ id: nanoid(), supplementId: supplement.id, action: "created", previousSnapshot: "", nextSnapshot: supplementSnapshot(supplement), changedByUserId: ctx.user.id });
    });
    await invalidateHsk2ResolutionCaches();
    return { supplement };
  }),
  updateSupplement: adminProcedure.input(z.object({
    supplementId: z.string().trim().min(1).max(64),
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
    const [existing] = await db.select().from(lexicalSupplementEntries).where(eq(lexicalSupplementEntries.id, input.supplementId)).limit(1);
    if (!existing) throw new Error("Complemento indisponível.");
    const next = {
      traditional: input.traditional,
      pinyin: input.pinyin,
      pinyinNumbered: input.pinyinNumbered,
      meaningsPtBr: JSON.stringify(input.meaningsPtBr),
      meaningsEn: JSON.stringify(input.meaningsEn),
      partOfSpeechPtBr: JSON.stringify(input.partOfSpeechPtBr),
      labels: JSON.stringify(Array.from(new Set(["supplementary", ...input.labels]))),
      category: input.category,
      sourceName: input.sourceName,
      sourceReference: input.sourceReference,
    };
    const updated = { ...existing, ...next };
    await db.transaction(async tx => {
      await tx.update(lexicalSupplementEntries).set(next).where(eq(lexicalSupplementEntries.id, existing.id));
      await tx.insert(lexicalSupplementRevisionLogs).values({ id: nanoid(), supplementId: existing.id, action: "updated", previousSnapshot: supplementSnapshot(existing), nextSnapshot: supplementSnapshot(updated), changedByUserId: ctx.user.id });
      await tx.insert(lexicalEditorialRevisionLogs).values({ id: nanoid(), candidateId: `supplement-${existing.id}`, language: "pt-BR", action: "updated", previousMeanings: existing.meaningsPtBr, nextMeanings: next.meaningsPtBr, previousStatus: "reviewed", nextStatus: "reviewed", previousConfidence: "high", nextConfidence: "high", previousSourceName: existing.sourceName, nextSourceName: next.sourceName, previousNotes: existing.sourceReference, nextNotes: next.sourceReference, changedByUserId: ctx.user.id });
    });
    await invalidateHsk2ResolutionCaches();
    return { status: "updated" as const, supplement: updated };
  }),
  dismiss: adminProcedure.input(z.object({ queueId: z.string().min(1).max(64) })).mutation(async ({ input }) => {
    const db = await getDb();
    if (!db) throw new Error("Banco indisponível");
    await db.update(lexicalCoverageQueue).set({ status: "dismissed", lastSeenAt: new Date() }).where(and(eq(lexicalCoverageQueue.id, input.queueId), eq(lexicalCoverageQueue.status, "detected")));
    return { success: true } as const;
  }),
});
