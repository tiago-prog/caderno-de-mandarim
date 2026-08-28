import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { lexicalEditorialOverrides, lexicalSentenceCaches, lexicalSupplementEntries } from "../drizzle/schema";
import { getDb } from "./db";
import { invokeLLM } from "./_core/llm";
import { loadLexicalDataPackage, type StaticHskEntry, type StaticLexicalCandidate, type StaticEditorialTranslation } from "./lexicalData";

export const HSK_2_VERSION = "2.0" as const;
export const LEXICAL_RESOLVER_VERSION = "contextual-lexicon-v2";
const CJK = /[\u3400-\u9fff]/;

type Layer = { meanings_pt_br?: string[]; part_of_speech_pt_br?: string[]; translation?: { status?: string; reviewed_by_human?: boolean; confidence?: string | null; needs_review?: boolean; notes?: string | null } };
type Source = { source?: unknown; provenance?: unknown; hsk?: { cumulative_levels?: number[] }; frequency_rank?: number };

export type MiniPlecoEntry = {
  id: string; candidateId?: string; simplified: string; traditional: string; pinyin: string; pinyinNumbered: string;
  meaningsEn: string[]; meaningsPtBr: string[]; partOfSpeechPtBr: string[]; labels?: string[];
  hsk: { system: string; version: string; firstLevel: number; cumulativeLevels: number[] } | null;
  dictionaryKind: "hsk2" | "curated" | "supplementary";
  translation: { status: string; reviewedByHuman: boolean; confidence: string | null; needsReview: boolean; notes: string | null }; source: unknown;
};

export type MiniPlecoToken = {
  value: string; surface: string; start: number; end: number; dictionaryEntryId: string | null; pinyinDisplay: string; pinyinByCharacter: string[];
  senseId: string | null; confidence: "high" | "medium" | "low" | "ai"; entry: MiniPlecoEntry | null; candidateIds: string[];
};

export type ContextualCandidate = { id: string; hskEntryId: string; surface: string; traditional: string; pinyin: string; pinyinNumbered: string; meaningsEn: string[]; meaningsPtBr: string[]; partOfSpeechPtBr: string[]; labels: string[]; frequencyRank: number | null; hskFirstLevel: number; preferred: boolean };
export type DictionaryIndex = { byId: Map<string, MiniPlecoEntry>; byForm: Map<string, ContextualCandidate[]>; candidatesById: Map<string, ContextualCandidate>; resolverVersion: string; dictionarySystem: string; dictionaryVersion: string; sourceKind: "hsk2" | "curated" };
let cachedIndex: DictionaryIndex | null = null;
let loadingIndex: Promise<DictionaryIndex> | null = null;

const parse = <T,>(value: string, fallback: T): T => { try { return JSON.parse(value) as T; } catch { return fallback; } };

const numberedToTone = (value: string) => value.split(/\s+/).filter(Boolean).map(syllable => {
  const matched = syllable.match(/^(.*?)([1-5])$/);
  if (!matched) return syllable;
  const base = matched[1]!.replace("u:", "ü"); const tone = Number(matched[2]); if (tone === 5) return base;
  const position = base.includes("a") ? base.indexOf("a") : base.includes("e") ? base.indexOf("e") : base.includes("ou") ? base.indexOf("o") : Math.max(base.lastIndexOf("i"), base.lastIndexOf("o"), base.lastIndexOf("u"), base.lastIndexOf("ü"));
  const marked: Record<string, string[]> = { a: ["ā", "á", "ǎ", "à"], e: ["ē", "é", "ě", "è"], i: ["ī", "í", "ǐ", "ì"], o: ["ō", "ó", "ǒ", "ò"], u: ["ū", "ú", "ǔ", "ù"], ü: ["ǖ", "ǘ", "ǚ", "ǜ"] };
  return position < 0 || !marked[base[position]!]?.[tone - 1] ? base : `${base.slice(0, position)}${marked[base[position]!]![tone - 1]}${base.slice(position + 1)}`;
}).join(" ");

function entryFromStatic(entry: StaticHskEntry, lexical: Awaited<ReturnType<typeof loadLexicalDataPackage>>): MiniPlecoEntry {
  const layer = entry.ptBrLayer as Layer; const source = entry.sourceEntry as Source;
  return { id: entry.id, candidateId: `${lexical.sourceKind}-source-${entry.id}`, simplified: entry.simplified, traditional: entry.traditional, pinyin: entry.pinyin, pinyinNumbered: entry.pinyinNumbered, meaningsEn: entry.meaningsEn, meaningsPtBr: layer.meanings_pt_br ?? [], partOfSpeechPtBr: layer.part_of_speech_pt_br ?? [], labels: [], hsk: { system: lexical.dictionarySystem, version: lexical.dictionaryVersion, firstLevel: entry.hskFirstLevel, cumulativeLevels: source.hsk?.cumulative_levels ?? [entry.hskFirstLevel] }, dictionaryKind: lexical.sourceKind, translation: { status: layer.translation?.status ?? "unknown", reviewedByHuman: layer.translation?.reviewed_by_human ?? false, confidence: layer.translation?.confidence ?? null, needsReview: layer.translation?.needs_review ?? true, notes: layer.translation?.notes ?? null }, source: source.source ?? source.provenance ?? null };
}

function entryFromSupplement(row: typeof lexicalSupplementEntries.$inferSelect): MiniPlecoEntry {
  return { id: row.id, candidateId: `supplement-${row.id}`, simplified: row.simplified, traditional: row.traditional, pinyin: row.pinyin, pinyinNumbered: row.pinyinNumbered, meaningsEn: parse<string[]>(row.meaningsEn, []), meaningsPtBr: parse<string[]>(row.meaningsPtBr, []), partOfSpeechPtBr: parse<string[]>(row.partOfSpeechPtBr, []), labels: parse<string[]>(row.labels, []), hsk: null, dictionaryKind: "supplementary", translation: { status: "reviewed", reviewedByHuman: true, confidence: "high", needsReview: false, notes: `Complemento aprovado · ${row.sourceName}` }, source: { name: row.sourceName, reference: row.sourceReference, category: row.category } };
}

function sourceCandidate(entry: MiniPlecoEntry): ContextualCandidate {
  const restricted = /used in|archaic|arcaic|literary/i.test(`${entry.meaningsEn.join(" ")} ${entry.translation.notes ?? ""}`);
  return { id: entry.candidateId ?? `hsk20-source-${entry.id}`, hskEntryId: entry.id, surface: entry.simplified, traditional: entry.traditional, pinyin: entry.pinyin, pinyinNumbered: entry.pinyinNumbered, meaningsEn: entry.meaningsEn, meaningsPtBr: entry.meaningsPtBr, partOfSpeechPtBr: entry.partOfSpeechPtBr, labels: restricted ? ["archaic", "restricted"] : ["modern", "common"], frequencyRank: null, hskFirstLevel: entry.hsk?.firstLevel ?? 99, preferred: !restricted };
}

export function buildHsk2DictionaryIndex(entries: MiniPlecoEntry[], alternatives: ContextualCandidate[] = [], resolverVersion = LEXICAL_RESOLVER_VERSION, dictionary: Pick<DictionaryIndex, "dictionarySystem" | "dictionaryVersion" | "sourceKind"> = { dictionarySystem: "HSK", dictionaryVersion: HSK_2_VERSION, sourceKind: "hsk2" }): DictionaryIndex {
  const byId = new Map(entries.map(entry => [entry.id, entry]));
  const sourceCandidates = entries.filter(entry => entry.hsk).map(entry => {
    const source = sourceCandidate(entry);
    const hasEnrichedCandidate = alternatives.some(candidate => candidate.hskEntryId === entry.id && (candidate.surface === entry.simplified || candidate.traditional === entry.traditional));
    return hasEnrichedCandidate ? { ...source, labels: ["hsk-source"], preferred: false } : source;
  });
  const all = [...sourceCandidates, ...alternatives]; const byForm = new Map<string, ContextualCandidate[]>();
  all.forEach(candidate => [candidate.surface, candidate.traditional].filter(Boolean).forEach(form => byForm.set(form, [...(byForm.get(form) ?? []), candidate])));
  return { byId, byForm, candidatesById: new Map(all.map(candidate => [candidate.id, candidate])), resolverVersion, dictionarySystem: dictionary.dictionarySystem, dictionaryVersion: dictionary.dictionaryVersion, sourceKind: dictionary.sourceKind };
}

function candidateFromStatic(candidate: StaticLexicalCandidate, staticEditorial: StaticEditorialTranslation | undefined, override: typeof lexicalEditorialOverrides.$inferSelect | undefined): ContextualCandidate {
  const editorialMeanings = override ? parse<string[]>(override.meanings, []) : staticEditorial?.meanings ?? [];
  return { id: candidate.id, hskEntryId: candidate.hskEntryId, surface: candidate.surface, traditional: candidate.traditional, pinyin: candidate.pinyin, pinyinNumbered: candidate.pinyinNumbered, meaningsEn: candidate.meaningsEn, meaningsPtBr: editorialMeanings.length ? editorialMeanings : candidate.meaningsPtBr, partOfSpeechPtBr: candidate.partOfSpeechPtBr, labels: candidate.labels, frequencyRank: candidate.frequencyRank, hskFirstLevel: candidate.hskFirstLevel, preferred: candidate.preferred };
}

export async function buildStaticHsk2DictionaryIndex(): Promise<DictionaryIndex> {
  const lexicalData = await loadLexicalDataPackage();
  return buildHsk2DictionaryIndex(lexicalData.hskEntries.map(entry => entryFromStatic(entry, lexicalData)), lexicalData.candidates.map(candidate => candidateFromStatic(candidate, lexicalData.editorialByCandidateId.get(candidate.id), undefined)), `${lexicalData.sourceKind}-json-${lexicalData.fingerprint}`, { dictionarySystem: lexicalData.dictionarySystem, dictionaryVersion: lexicalData.dictionaryVersion, sourceKind: lexicalData.sourceKind });
}

export async function loadHsk2DictionaryIndex() {
  if (cachedIndex) return cachedIndex;
  if (!loadingIndex) loadingIndex = (async () => {
    const db = await getDb();
    const [editorialRows, supplementRows] = db ? await Promise.all([
      db.select().from(lexicalEditorialOverrides).where(eq(lexicalEditorialOverrides.language, "pt-BR")),
      db.select().from(lexicalSupplementEntries),
    ]) : [[], []] as const;
    const lexicalData = await loadLexicalDataPackage();
    const editorialOverrides = new Map(editorialRows.map(row => [row.candidateId, row]));
    const overrideFor = (candidateId: string) => editorialOverrides.get(candidateId) ?? lexicalData.legacyCandidateIdsByCandidateId.get(candidateId)?.map(legacyId => editorialOverrides.get(legacyId)).find(Boolean);
    cachedIndex = buildHsk2DictionaryIndex(lexicalData.hskEntries.map(entry => entryFromStatic(entry, lexicalData)), lexicalData.candidates.map(candidate => candidateFromStatic(candidate, lexicalData.editorialByCandidateId.get(candidate.id), overrideFor(candidate.id))), `${lexicalData.sourceKind}-json-${lexicalData.fingerprint}`, { dictionarySystem: lexicalData.dictionarySystem, dictionaryVersion: lexicalData.dictionaryVersion, sourceKind: lexicalData.sourceKind });
    supplementRows.map(entryFromSupplement).forEach(entry => {
      const candidate: ContextualCandidate = { id: entry.candidateId!, hskEntryId: entry.id, surface: entry.simplified, traditional: entry.traditional, pinyin: entry.pinyin, pinyinNumbered: entry.pinyinNumbered, meaningsEn: entry.meaningsEn, meaningsPtBr: entry.meaningsPtBr, partOfSpeechPtBr: entry.partOfSpeechPtBr, labels: entry.labels ?? ["supplementary"], frequencyRank: null, hskFirstLevel: 99, preferred: true };
      cachedIndex!.byId.set(entry.id, entry);
      cachedIndex!.candidatesById.set(candidate.id, candidate);
      [candidate.surface, candidate.traditional].filter(Boolean).forEach(form => cachedIndex!.byForm.set(form, [...(cachedIndex!.byForm.get(form) ?? []), candidate]));
    });
    return cachedIndex;
  })().finally(() => { loadingIndex = null; });
  return loadingIndex;
}
export const clearHsk2DictionaryCache = () => { cachedIndex = null; };

export async function invalidateHsk2ResolutionCaches() {
  clearHsk2DictionaryCache();
  const lexical = await loadLexicalDataPackage();
  const db = await getDb();
  if (db) await db.delete(lexicalSentenceCaches).where(eq(lexicalSentenceCaches.hskVersion, lexical.dictionaryVersion));
}

function score(candidate: ContextualCandidate, line: string, start: number, end: number) {
  const labels = new Set(candidate.labels); let result = candidate.preferred ? 60 : 0;
  if (labels.has("modern")) result += 200; if (labels.has("common")) result += 60; if (labels.has("archaic") || labels.has("restricted") || labels.has("literary")) result -= 900; if (labels.has("rare")) result -= 500; if (labels.has("variant")) result -= 250;
  result += Math.max(0, 18 - candidate.hskFirstLevel * 2);
  result += candidate.frequencyRank ? Math.max(0, 20 - candidate.frequencyRank / 1000) : 0;
  const previous = Array.from(line).slice(Math.max(0, start - 1), start).join(""); const next = Array.from(line).slice(end, end + 2).join(""); const pinyin = candidate.pinyinNumbered.toLowerCase();
  if (labels.has("classifier") && /[这那哪几每一两]/.test(previous)) result += 300;
  if (labels.has("particle") && candidate.surface === "了") result += 300;
  if (candidate.surface === "个" && /[这那哪几每一两]/.test(previous) && pinyin.startsWith("ge4")) result += 1200;
  if (candidate.surface === "了" && pinyin.startsWith("le5")) result += 1200;
  if (candidate.surface === "上" && (next.startsWith("个") || /^[周月年次课]/.test(next)) && pinyin.startsWith("shang4")) result += 1200;
  if (candidate.surface === "听" && /^[到见说写读懂话]/.test(next) && pinyin.startsWith("ting1")) result += 1200;
  return result;
}

function displayPinyin(candidate: ContextualCandidate, line: string, start: number) {
  const previous = Array.from(line).slice(Math.max(0, start - 1), start).join(""); const pinyin = candidate.pinyinNumbered.toLowerCase();
  if (candidate.surface === "个" && /[这那哪几每一两]/.test(previous) && pinyin.startsWith("ge4")) return "ge";
  if (candidate.surface === "了" && pinyin.startsWith("le5")) return "le";
  return numberedToTone(candidate.pinyinNumbered);
}

function candidateEntry(candidate: ContextualCandidate, base: MiniPlecoEntry) { return { ...base, candidateId: candidate.id, simplified: candidate.surface, traditional: candidate.traditional, pinyin: candidate.pinyin, pinyinNumbered: candidate.pinyinNumbered, meaningsEn: candidate.meaningsEn, meaningsPtBr: candidate.meaningsPtBr, partOfSpeechPtBr: candidate.partOfSpeechPtBr, labels: candidate.labels }; }

export function resolveHsk2Sentence(line: string, index: DictionaryIndex): MiniPlecoToken[] {
  const characters = Array.from(line); const tokens: MiniPlecoToken[] = [];
  for (let cursor = 0; cursor < characters.length;) {
    if (!CJK.test(characters[cursor] ?? "")) { const value = characters[cursor] ?? ""; tokens.push({ value, surface: value, start: cursor, end: cursor + 1, dictionaryEntryId: null, pinyinDisplay: "", pinyinByCharacter: [], senseId: null, confidence: "high", entry: null, candidateIds: [] }); cursor += 1; continue; }
    let surface = characters[cursor]!; let candidates: ContextualCandidate[] = [];
    for (let size = Math.min(6, characters.length - cursor); size >= 1; size -= 1) { const candidateSurface = characters.slice(cursor, cursor + size).join(""); const found = index.byForm.get(candidateSurface) ?? []; if (found.length) { surface = candidateSurface; candidates = found; break; } }
    if (!candidates.length) { tokens.push({ value: surface, surface, start: cursor, end: cursor + 1, dictionaryEntryId: null, pinyinDisplay: "", pinyinByCharacter: [], senseId: null, confidence: "low", entry: null, candidateIds: [] }); cursor += 1; continue; }
    const end = cursor + Array.from(surface).length; const ordered = [...candidates].sort((left, right) => score(right, line, cursor, end) - score(left, line, cursor, end) || left.id.localeCompare(right.id)); const selected = ordered[0]!; const display = displayPinyin(selected, line, cursor); const syllables = display.split(/\s+/).filter(Boolean); const base = index.byId.get(selected.hskEntryId)!;
    const scoreDifference = ordered.length === 1 ? Number.POSITIVE_INFINITY : score(ordered[0]!, line, cursor, end) - score(ordered[1]!, line, cursor, end);
    const confidence = scoreDifference > 150 ? "high" as const : scoreDifference > 40 ? "medium" as const : "low" as const;
    tokens.push({ value: surface, surface, start: cursor, end, dictionaryEntryId: selected.hskEntryId, pinyinDisplay: display, pinyinByCharacter: syllables.length === Array.from(surface).length ? syllables : Array.from(surface).map((_, position) => syllables[position] ?? ""), senseId: selected.id, confidence, entry: candidateEntry(selected, base), candidateIds: candidates.map(candidate => candidate.id) }); cursor = end;
  }
  return tokens;
}
export const segmentHsk2Line = resolveHsk2Sentence;

async function applyAiFallback(line: string, tokens: MiniPlecoToken[], index: DictionaryIndex) {
  const uncertain = tokens.map((token, tokenIndex) => ({ token, tokenIndex })).filter(({ token }) => token.confidence === "low" && token.candidateIds.length > 1); if (!uncertain.length) return { tokens, usedAiFallback: false };
  try {
    const response = await invokeLLM({
      model: "gpt-5-mini",
      maxTokens: 400,
      messages: [
        { role: "system", content: "Escolha somente IDs candidatos para a sentença chinesa. Priorize leitura moderna e comum. Responda JSON." },
        { role: "user", content: JSON.stringify({ sentence: line, uncertain: uncertain.map(({ token, tokenIndex }) => ({ tokenIndex, candidates: token.candidateIds })) }) },
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "choices",
          strict: true,
          schema: {
            type: "object",
            properties: {
              choices: {
                type: "array",
                items: {
                  type: "object",
                  properties: { tokenIndex: { type: "integer" }, candidateId: { type: "string" } },
                  required: ["tokenIndex", "candidateId"],
                  additionalProperties: false,
                },
              },
            },
            required: ["choices"],
            additionalProperties: false,
          },
        },
      },
    });
    const content = response.choices[0]?.message.content; const choices = typeof content === "string" ? new Map((JSON.parse(content) as { choices: Array<{ tokenIndex: number; candidateId: string }> }).choices.map(choice => [choice.tokenIndex, choice.candidateId])) : new Map<number, string>();
    return { usedAiFallback: true, tokens: tokens.map((token, tokenIndex) => { const candidate = index.candidatesById.get(choices.get(tokenIndex) ?? ""); if (!candidate || !token.candidateIds.includes(candidate.id)) return token; const display = displayPinyin(candidate, line, token.start); const base = index.byId.get(candidate.hskEntryId)!; return { ...token, dictionaryEntryId: candidate.hskEntryId, senseId: candidate.id, pinyinDisplay: display, pinyinByCharacter: display.split(/\s+/).filter(Boolean), confidence: "ai" as const, entry: candidateEntry(candidate, base) }; }) };
  } catch { return { tokens, usedAiFallback: false }; }
}

export async function resolveHsk2SentenceForUser(userId: number, line: string, index: DictionaryIndex) {
  const db = await getDb(); const sentenceHash = createHash("sha256").update(line).digest("hex");
  if (db) { const [cached] = await db.select().from(lexicalSentenceCaches).where(and(eq(lexicalSentenceCaches.userId, userId), eq(lexicalSentenceCaches.hskVersion, index.dictionaryVersion), eq(lexicalSentenceCaches.resolverVersion, index.resolverVersion), eq(lexicalSentenceCaches.sentenceHash, sentenceHash))).limit(1); if (cached) return { tokens: parse<MiniPlecoToken[]>(cached.tokensJson, []), usedAiFallback: cached.usedAiFallback === 1 }; }
  const result = await applyAiFallback(line, resolveHsk2Sentence(line, index), index);
  if (db) await db.insert(lexicalSentenceCaches).values({ id: nanoid(), userId, hskVersion: index.dictionaryVersion, resolverVersion: index.resolverVersion, sentenceHash, tokensJson: JSON.stringify(result.tokens), usedAiFallback: result.usedAiFallback ? 1 : 0 }).onDuplicateKeyUpdate({ set: { tokensJson: JSON.stringify(result.tokens), usedAiFallback: result.usedAiFallback ? 1 : 0 } });
  return result;
}
