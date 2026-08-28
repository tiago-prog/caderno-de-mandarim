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
type CandidatePackage = { format: string; hskVersion: string; entries: StaticLexicalCandidate[] };
type EditorialPackage = { format: string; language: string; entries: StaticEditorialTranslation[] };
type LexicalManifest = {
  format: string;
  packageVersion: string;
  hskVersion: string;
  expected: { hskEntries: number; candidates: number; editorialTranslations: number };
  files: Array<{ filename: string; records: number; bytes: number; sha256: string }>;
};

export type LexicalDataPackage = {
  packageVersion: string;
  hskEntries: StaticHskEntry[];
  candidates: StaticLexicalCandidate[];
  editorialTranslations: StaticEditorialTranslation[];
  editorialByCandidateId: Map<string, StaticEditorialTranslation>;
  fingerprint: string;
};

const expected = { hskEntries: 4991, candidates: 5596 };
const dataDirectory = process.env.LEXICAL_DATA_DIR || path.resolve(process.cwd(), "server", "dictionary-data");
let lexicalData: LexicalDataPackage | null = null;
let loadingLexicalData: Promise<LexicalDataPackage> | null = null;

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

async function readJson<T>(filename: string): Promise<{ content: string; value: T }> {
  const filenamePath = path.join(dataDirectory, filename);
  let content: string;
  try {
    content = await readFile(filenamePath, "utf8");
  } catch {
    fail(`não foi possível ler ${filename} em ${dataDirectory}`);
  }
  try {
    return { content, value: JSON.parse(content) as T };
  } catch {
    fail(`JSON inválido em ${filename}`);
  }
}

function validate(hskSourcePackage: HskSourcePackage, candidatesPackage: CandidatePackage, editorialPackage: EditorialPackage, manifest: LexicalManifest, contents: Record<string, string>) {
  if (manifest.format !== "caderno-mandarim.lexical-manifest.v1") fail("formato de manifesto não reconhecido");
  if (manifest.hskVersion !== "2.0") fail("a base não declara HSK 2.0");
  if (!nonEmptyString(manifest.packageVersion)) fail("versão do pacote ausente");
  if (manifest.expected.hskEntries !== expected.hskEntries || manifest.expected.candidates !== expected.candidates || manifest.expected.editorialTranslations !== expected.candidates) fail("a cobertura editorial declarada não corresponde a todas as candidatas HSK 2.0");
  if (hskSourcePackage.format !== "caderno-mandarim.hsk-2.0-source.v1" || hskSourcePackage.hskVersion !== "2.0") fail("fonte HSK 2.0 incompatível");
  if (candidatesPackage.format !== "caderno-mandarim.lexical-candidates.v1" || candidatesPackage.hskVersion !== "2.0") fail("pacote de candidatas incompatível");
  if (editorialPackage.format !== "caderno-mandarim.editorial-pt-br.v1" || editorialPackage.language !== "pt-BR") fail("camada editorial PT-BR incompatível");
  if (hskSourcePackage.entries.length !== expected.hskEntries || candidatesPackage.entries.length !== expected.candidates || editorialPackage.entries.length !== candidatesPackage.entries.length) fail("as contagens reais não correspondem à cobertura editorial completa");

  const files = new Map(manifest.files.map(file => [file.filename, file]));
  for (const [filename, records] of [["hsk-2.0-source.json", expected.hskEntries], ["lexical-candidates.json", expected.candidates], ["editorial-pt-br.json", expected.candidates]] as const) {
    const file = files.get(filename); const content = contents[filename] ? canonicalContent(contents[filename]) : "";
    if (!file || !content || file.records !== records || file.bytes !== Buffer.byteLength(content) || file.sha256 !== sha256(content)) fail(`integridade inválida em ${filename}`);
  }

  const entryIds = new Set(hskSourcePackage.entries.map(entry => entry.id));
  const candidateIds = new Set(candidatesPackage.entries.map(candidate => candidate.id));
  if (entryIds.size !== expected.hskEntries || candidateIds.size !== expected.candidates) fail("identificadores estáticos duplicados");
  if (candidatesPackage.entries.some(candidate => !entryIds.has(candidate.hskEntryId))) fail("candidata sem entrada HSK de referência");
  const editorialCandidateIds = new Set(editorialPackage.entries.map(entry => entry.candidateId));
  if (editorialCandidateIds.size !== editorialPackage.entries.length) fail("há traduções editoriais duplicadas por candidata");
  if (editorialPackage.entries.some(entry => !candidateIds.has(entry.candidateId)) || editorialCandidateIds.size !== candidateIds.size) fail("a cobertura editorial não corresponde exatamente às candidatas HSK 2.0");
}

/** Carrega arquivos privados do servidor somente quando o Mini Pleco ou a central editorial os requerem. */
export async function loadLexicalDataPackage(): Promise<LexicalDataPackage> {
  if (lexicalData) return lexicalData;
  if (!loadingLexicalData) loadingLexicalData = (async () => {
    const [hsk, candidates, editorial, manifest] = await Promise.all([
      readJson<HskSourcePackage>("hsk-2.0-source.json"),
      readJson<CandidatePackage>("lexical-candidates.json"),
      readJson<EditorialPackage>("editorial-pt-br.json"),
      readJson<LexicalManifest>("manifest.json"),
    ]);
    validate(hsk.value, candidates.value, editorial.value, manifest.value, {
      "hsk-2.0-source.json": hsk.content,
      "lexical-candidates.json": candidates.content,
      "editorial-pt-br.json": editorial.content,
    });
    lexicalData = {
      packageVersion: manifest.value.packageVersion,
      hskEntries: hsk.value.entries,
      candidates: candidates.value.entries,
      editorialTranslations: editorial.value.entries,
      editorialByCandidateId: new Map(editorial.value.entries.map(entry => [entry.candidateId, entry])),
      fingerprint: sha256(`${canonicalContent(hsk.content)}${canonicalContent(candidates.content)}${canonicalContent(editorial.content)}`).slice(0, 16),
    };
    return lexicalData;
  })().finally(() => { loadingLexicalData = null; });
  return loadingLexicalData;
}
