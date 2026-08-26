import { eq } from "drizzle-orm";
import { hskDictionaryEntries } from "../drizzle/schema";
import { getDb } from "./db";

export const HSK_2_VERSION = "2.0" as const;
const CJK = /[\u3400-\u9fff]/;

type ParsedLayer = {
  meanings_pt_br?: string[];
  part_of_speech_pt_br?: string[];
  translation?: { status?: string; reviewed_by_human?: boolean; confidence?: string | null; needs_review?: boolean; notes?: string | null };
};

type SourceData = {
  source?: unknown;
  hsk?: { system?: string; version?: string; first_level?: number; cumulative_levels?: number[] };
};

export type MiniPlecoEntry = {
  id: string;
  simplified: string;
  traditional: string;
  pinyin: string;
  pinyinNumbered: string;
  meaningsEn: string[];
  meaningsPtBr: string[];
  partOfSpeechPtBr: string[];
  hsk: { system: "HSK"; version: "2.0"; firstLevel: number; cumulativeLevels: number[] };
  translation: { status: string; reviewedByHuman: boolean; confidence: string | null; needsReview: boolean; notes: string | null };
  source: unknown;
};

type DictionaryIndex = { byId: Map<string, MiniPlecoEntry>; byForm: Map<string, MiniPlecoEntry[]> };
let cachedIndex: DictionaryIndex | null = null;
let cachePromise: Promise<DictionaryIndex> | null = null;

function parseJson<T>(value: string, fallback: T): T { try { return JSON.parse(value) as T; } catch { return fallback; } }

function publicEntry(row: typeof hskDictionaryEntries.$inferSelect): MiniPlecoEntry {
  const layer = parseJson<ParsedLayer>(row.ptBrLayer, {});
  const source = parseJson<SourceData>(row.sourceEntry, {});
  return {
    id: row.id,
    simplified: row.simplified,
    traditional: row.traditional,
    pinyin: row.pinyin,
    pinyinNumbered: row.pinyinNumbered,
    meaningsEn: parseJson<string[]>(row.meaningsEn, []),
    meaningsPtBr: layer.meanings_pt_br ?? [],
    partOfSpeechPtBr: layer.part_of_speech_pt_br ?? [],
    hsk: { system: "HSK", version: HSK_2_VERSION, firstLevel: row.hskFirstLevel, cumulativeLevels: source.hsk?.cumulative_levels ?? [row.hskFirstLevel] },
    translation: { status: layer.translation?.status ?? "unknown", reviewedByHuman: layer.translation?.reviewed_by_human ?? false, confidence: layer.translation?.confidence ?? null, needsReview: layer.translation?.needs_review ?? true, notes: layer.translation?.notes ?? null },
    source: source.source ?? null,
  };
}

export function buildHsk2DictionaryIndex(entries: MiniPlecoEntry[]): DictionaryIndex {
  const byId = new Map(entries.map(entry => [entry.id, entry]));
  const byForm = new Map<string, MiniPlecoEntry[]>();
  entries.forEach(entry => [entry.simplified, entry.traditional].filter(Boolean).forEach(form => byForm.set(form, [...(byForm.get(form) ?? []), entry])));
  return { byId, byForm };
}

export async function loadHsk2DictionaryIndex() {
  if (cachedIndex) return cachedIndex;
  if (!cachePromise) cachePromise = (async () => {
    const db = await getDb();
    if (!db) throw new Error("Banco indisponível");
    const rows = await db.select().from(hskDictionaryEntries).where(eq(hskDictionaryEntries.hskVersion, HSK_2_VERSION));
    cachedIndex = buildHsk2DictionaryIndex(rows.map(publicEntry));
    return cachedIndex;
  })().finally(() => { cachePromise = null; });
  return cachePromise;
}

export function clearHsk2DictionaryCache() { cachedIndex = null; }

export function segmentHsk2Line(line: string, index: DictionaryIndex) {
  const characters = Array.from(line);
  const tokens: Array<{ value: string; entry: MiniPlecoEntry | null }> = [];
  for (let cursor = 0; cursor < characters.length;) {
    if (!CJK.test(characters[cursor] ?? "")) { tokens.push({ value: characters[cursor] ?? "", entry: null }); cursor += 1; continue; }
    let match: { value: string; entry: MiniPlecoEntry } | null = null;
    for (let size = Math.min(6, characters.length - cursor); size >= 1; size -= 1) {
      const value = characters.slice(cursor, cursor + size).join("");
      if (!Array.from(value).every(character => CJK.test(character))) continue;
      const entry = index.byForm.get(value)?.[0];
      if (entry) { match = { value, entry }; break; }
    }
    if (match) { tokens.push(match); cursor += Array.from(match.value).length; }
    else { tokens.push({ value: characters[cursor] ?? "", entry: null }); cursor += 1; }
  }
  return tokens;
}
