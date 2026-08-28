import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";

export type StaticHskEntry = {
  id: string;
  simplified: string;
  traditional: string;
  pinyin: string;
  pinyinNumbered: string;
  meaningsEn: string[];
  hskFirstLevel: number;
  sourceEntry: unknown;
  ptBrLayer: unknown;
};

export type StaticLexicalCandidate = {
  id: string;
  hskEntryId: string;
  surface: string;
  traditional: string;
  pinyin: string;
  pinyinNumbered: string;
  meaningsEn: string[];
  meaningsPtBr: string[];
  partOfSpeechPtBr: string[];
  labels: string[];
  sourceName: string;
  frequencyRank: number | null;
  hskFirstLevel: number;
  preferred: boolean;
};

export type StaticEditorialTranslation = {
  id: string;
  candidateId: string;
  meanings: string[];
  status: "draft" | "reviewed";
  sourceName: string;
  sourceDefinitionHash: string;
  model: string | null;
  confidence: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
};

type HskSourcePackage = { format: string; hskVersion: string; entries: StaticHskEntry[] };
type CandidatePackage = { format: string; hskVersion?: string; language: string; entries: StaticLexicalCandidate[] };
type EditorialPackage = { format: string; language: string; entries: StaticEditorialTranslation[] };
type LegacyManifest = { format: string; packageVersion: string; hskVersion: string; expected: { hskEntries: number; candidates: number; editorialTranslations: number }; files: Array<{ filename: string; records: number; bytes: number; sha256: string }> };
type CuratedManifest = { format: string; packageVersion: string; dictionarySystem: string; curriculumLevels: number[]; sourceProvenance: unknown; expected: { entries: number; candidates: number; editorialTranslations: number; aliases: number }; files: Array<{ filename: string; records: number; bytes: number; sha256: string }> };
type AliasesPackage = { format: string; fromPackage: string; toPackage: string; aliases: Record<string, string[]>; unmatchedLegacyCandidates: number };

export type LexicalDataPackage = {
  packageVersion: string;
  dictionarySystem: string;
  dictionaryVersion: string;
  sourceKind: "hsk2" | "curated";
  curriculumLevels: number[];
  hskEntries: StaticHskEntry[];
  candidates: StaticLexicalCandidate[];
  editorialTranslations: StaticEditorialTranslation[];
  editorialByCandidateId: Map<string, StaticEditorialTranslation>;
  legacyCandidateIdsByCandidateId: Map<string, string[]>;
  fingerprint: string;
};

const expectedLegacy = { hskEntries: 4991, candidates: 5596 };
let lexicalData: LexicalDataPackage | null = null;
let loadingLexicalData: Promise<LexicalDataPackage> | null = null;
let loadedSourceKey: string | null = null;

function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function canonicalContent(value: string) {
  return value.replace(/\r\n/g, "\n");
}

function fail(message: string): never {
  throw new Error(`[Mini Pleco] Pacote lexical inválido: ${message}`);
}

function nonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

async function readJson<T>(directory: string, filename: string): Promise<{ content: string; value: T }> {
  const filenamePath = path.join(directory, filename);
  let content: string;
  try {
    content = await readFile(filenamePath, "utf8");
  } catch {
    fail(`não foi possível ler ${filename} em ${directory}`);
  }
  try {
    return { content, value: JSON.parse(content) as T };
  } catch {
    fail(`JSON inválido em ${filename}`);
  }
}

function validateFiles(manifestFiles: Array<{ filename: string; records: number; bytes: number; sha256: string }>, expectedFiles: Array<[string, number]>, contents: Record<string, string>) {
  const files = new Map(manifestFiles.map(file => [file.filename, file]));
  for (const [filename, records] of expectedFiles) {
    const file = files.get(filename);
    const content = contents[filename] ? canonicalContent(contents[filename]) : "";
    if (!file || !content || file.records !== records || file.bytes !== Buffer.byteLength(content) || file.sha256 !== sha256(content)) fail(`integridade inválida em ${filename}`);
  }
}

function validateCommon(hskEntries: StaticHskEntry[], candidates: StaticLexicalCandidate[], editorial: StaticEditorialTranslation[]) {
  const entryIds = new Set(hskEntries.map(entry => entry.id));
  const candidateIds = new Set(candidates.map(candidate => candidate.id));
  const editorialCandidateIds = new Set(editorial.map(entry => entry.candidateId));
  if (entryIds.size !== hskEntries.length || candidateIds.size !== candidates.length) fail("identificadores estáticos duplicados");
  if (candidates.some(candidate => !entryIds.has(candidate.hskEntryId))) fail("candidata sem entrada léxica de referência");
  if (editorialCandidateIds.size !== editorial.length) fail("há traduções editoriais duplicadas por candidata");
  if (editorial.some(entry => !candidateIds.has(entry.candidateId)) || editorialCandidateIds.size !== candidateIds.size) fail("a cobertura editorial não corresponde exatamente às candidatas");
}

async function loadLegacyHsk2Package(): Promise<LexicalDataPackage> {
  const directory = process.env.LEXICAL_DATA_DIR || path.resolve(process.cwd(), "server", "dictionary-data");
  const [hsk, candidates, editorial, manifest] = await Promise.all([
    readJson<HskSourcePackage>(directory, "hsk-2.0-source.json"),
    readJson<CandidatePackage>(directory, "lexical-candidates.json"),
    readJson<EditorialPackage>(directory, "editorial-pt-br.json"),
    readJson<LegacyManifest>(directory, "manifest.json"),
  ]);
  if (manifest.value.format !== "caderno-mandarim.lexical-manifest.v1" || manifest.value.hskVersion !== "2.0" || !nonEmptyString(manifest.value.packageVersion)) fail("manifesto HSK 2.0 incompatível");
  if (manifest.value.expected.hskEntries !== expectedLegacy.hskEntries || manifest.value.expected.candidates !== expectedLegacy.candidates || manifest.value.expected.editorialTranslations !== expectedLegacy.candidates) fail("a cobertura editorial HSK 2.0 declarada não corresponde a todas as candidatas");
  if (hsk.value.format !== "caderno-mandarim.hsk-2.0-source.v1" || hsk.value.hskVersion !== "2.0") fail("fonte HSK 2.0 incompatível");
  if (candidates.value.format !== "caderno-mandarim.lexical-candidates.v1" || candidates.value.hskVersion !== "2.0") fail("pacote de candidatas HSK 2.0 incompatível");
  if (editorial.value.format !== "caderno-mandarim.editorial-pt-br.v1" || editorial.value.language !== "pt-BR") fail("camada editorial HSK 2.0 incompatível");
  if (hsk.value.entries.length !== expectedLegacy.hskEntries || candidates.value.entries.length !== expectedLegacy.candidates || editorial.value.entries.length !== candidates.value.entries.length) fail("as contagens HSK 2.0 não correspondem à cobertura editorial completa");
  validateFiles(manifest.value.files, [["hsk-2.0-source.json", expectedLegacy.hskEntries], ["lexical-candidates.json", expectedLegacy.candidates], ["editorial-pt-br.json", expectedLegacy.candidates]], { "hsk-2.0-source.json": hsk.content, "lexical-candidates.json": candidates.content, "editorial-pt-br.json": editorial.content });
  validateCommon(hsk.value.entries, candidates.value.entries, editorial.value.entries);
  return {
    packageVersion: manifest.value.packageVersion, dictionarySystem: "HSK", dictionaryVersion: "2.0", sourceKind: "hsk2", curriculumLevels: [1, 2, 3, 4, 5, 6],
    hskEntries: hsk.value.entries, candidates: candidates.value.entries, editorialTranslations: editorial.value.entries,
    editorialByCandidateId: new Map(editorial.value.entries.map(entry => [entry.candidateId, entry])), legacyCandidateIdsByCandidateId: new Map(),
    fingerprint: sha256(`${canonicalContent(hsk.content)}${canonicalContent(candidates.content)}${canonicalContent(editorial.content)}`).slice(0, 16),
  };
}

async function loadCuratedPackage(): Promise<LexicalDataPackage> {
  const directory = path.resolve(process.cwd(), "server", "dictionary-data", "curated-v1");
  const [source, candidates, editorial, aliases, manifest] = await Promise.all([
    readJson<{ format: string; dictionarySystem: string; packageVersion: string; curriculumLevels: number[]; entries: StaticHskEntry[] }>(directory, "curated-source.json"),
    readJson<CandidatePackage>(directory, "curated-candidates.json"),
    readJson<EditorialPackage>(directory, "curated-editorial-pt-br.json"),
    readJson<AliasesPackage>(directory, "legacy-candidate-aliases.json"),
    readJson<CuratedManifest>(directory, "manifest.json"),
  ]);
  if (manifest.value.format !== "caderno-mandarim.curated-lexicon-manifest.v1" || !nonEmptyString(manifest.value.packageVersion) || !nonEmptyString(manifest.value.dictionarySystem)) fail("manifesto da Base Curada incompatível");
  if (!Array.isArray(manifest.value.curriculumLevels) || manifest.value.curriculumLevels.join(",") !== "1,2,3,4,5") fail("o escopo curricular da Base Curada é inválido");
  if (manifest.value.expected.entries < 1 || manifest.value.expected.entries !== manifest.value.expected.candidates || manifest.value.expected.entries !== manifest.value.expected.editorialTranslations) fail("as contagens declaradas da Base Curada não têm cobertura editorial integral");
  if (source.value.format !== "caderno-mandarim.curated-source.v1" || candidates.value.format !== "caderno-mandarim.curated-candidates.v1" || editorial.value.format !== "caderno-mandarim.curated-editorial-pt-br.v1" || editorial.value.language !== "pt-BR" || aliases.value.format !== "caderno-mandarim.curated-legacy-aliases.v1") fail("arquivos da Base Curada incompatíveis");
  if (source.value.entries.length !== manifest.value.expected.entries || candidates.value.entries.length !== manifest.value.expected.candidates || editorial.value.entries.length !== manifest.value.expected.editorialTranslations || Object.keys(aliases.value.aliases).length !== manifest.value.expected.aliases) fail("as contagens reais da Base Curada não correspondem ao manifesto");
  validateFiles(manifest.value.files, [["curated-source.json", source.value.entries.length], ["curated-candidates.json", candidates.value.entries.length], ["curated-editorial-pt-br.json", editorial.value.entries.length], ["legacy-candidate-aliases.json", Object.keys(aliases.value.aliases).length]], { "curated-source.json": source.content, "curated-candidates.json": candidates.content, "curated-editorial-pt-br.json": editorial.content, "legacy-candidate-aliases.json": aliases.content });
  validateCommon(source.value.entries, candidates.value.entries, editorial.value.entries);
  const candidateIds = new Set(candidates.value.entries.map(candidate => candidate.id));
  if (Object.entries(aliases.value.aliases).some(([candidateId, legacyIds]) => !candidateIds.has(candidateId) || !Array.isArray(legacyIds) || legacyIds.some(id => !nonEmptyString(id)))) fail("mapa de compatibilidade legado inválido");
  return {
    packageVersion: manifest.value.packageVersion, dictionarySystem: manifest.value.dictionarySystem, dictionaryVersion: manifest.value.packageVersion, sourceKind: "curated", curriculumLevels: manifest.value.curriculumLevels,
    hskEntries: source.value.entries, candidates: candidates.value.entries, editorialTranslations: editorial.value.entries,
    editorialByCandidateId: new Map(editorial.value.entries.map(entry => [entry.candidateId, entry])), legacyCandidateIdsByCandidateId: new Map(Object.entries(aliases.value.aliases)),
    fingerprint: sha256(`${canonicalContent(source.content)}${canonicalContent(candidates.content)}${canonicalContent(editorial.content)}${canonicalContent(aliases.content)}`).slice(0, 16),
  };
}

function activeSourceKey() {
  return process.env.LEXICAL_PACKAGE === "legacy-hsk20" || Boolean(process.env.LEXICAL_DATA_DIR) ? `legacy:${process.env.LEXICAL_DATA_DIR ?? "default"}` : "curated-v1";
}

/** Carrega em demanda a Base Curada ativa; use LEXICAL_PACKAGE=legacy-hsk20 somente para rollback temporário. */
export async function loadLexicalDataPackage(): Promise<LexicalDataPackage> {
  const sourceKey = activeSourceKey();
  if (lexicalData && loadedSourceKey === sourceKey) return lexicalData;
  if (!loadingLexicalData) loadingLexicalData = (sourceKey === "curated-v1" ? loadCuratedPackage() : loadLegacyHsk2Package()).then(data => {
    lexicalData = data;
    loadedSourceKey = sourceKey;
    return data;
  }).finally(() => { loadingLexicalData = null; });
  return loadingLexicalData;
}

export function clearLexicalDataPackageCache() {
  lexicalData = null;
  loadedSourceKey = null;
}

/** Retorna o ID ativo e, quando existir, os IDs da base anterior que o representam. */
export function candidateIdLineage(lexical: LexicalDataPackage, candidateId: string) {
  return [candidateId, ...(lexical.legacyCandidateIdsByCandidateId.get(candidateId) ?? [])];
}
