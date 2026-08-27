import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import mysql from "mysql2/promise";

const outputDirectory = path.resolve(process.env.LEXICAL_DATA_OUTPUT_DIR || "server/dictionary-data");
const expected = { hskEntries: 4991, candidates: 5596, editorialTranslations: 5583 };

function parseJson(value, label) {
  try {
    return JSON.parse(value);
  } catch {
    throw new Error(`JSON inválido em ${label}. A exportação foi interrompida.`);
  }
}

function sha256(content) {
  return createHash("sha256").update(content).digest("hex");
}

function encode(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

async function writeDataset(filename, payload, records) {
  const content = encode(payload);
  await writeFile(path.join(outputDirectory, filename), content, "utf8");
  return { filename, records, bytes: Buffer.byteLength(content), sha256: sha256(content) };
}

const connection = await mysql.createConnection(process.env.DATABASE_URL);

try {
  const [hskRows, candidateRows, editorialRows] = await Promise.all([
    connection.query("SELECT id, simplified, traditional, pinyin, pinyinNumbered, meaningsEn, hskVersion, hskFirstLevel, sourceEntry, ptBrLayer FROM hskDictionaryEntries WHERE hskVersion = '2.0' ORDER BY id"),
    connection.query("SELECT id, hskEntryId, surface, traditional, pinyin, pinyinNumbered, meaningsEn, meaningsPtBr, partOfSpeechPtBr, labels, sourceName, frequencyRank, hskFirstLevel, preferred FROM hskLexicalCandidates ORDER BY id"),
    connection.query("SELECT id, candidateId, language, meanings, status, sourceName, sourceDefinitionHash, model, confidence, notes, createdAt, updatedAt FROM lexicalEditorialTranslations WHERE language = 'pt-BR' ORDER BY candidateId"),
  ]);

  const sourceRows = hskRows[0];
  const candidates = candidateRows[0];
  const editorial = editorialRows[0];
  if (sourceRows.length !== expected.hskEntries) throw new Error(`Esperadas ${expected.hskEntries} entradas HSK 2.0; encontradas ${sourceRows.length}.`);
  if (candidates.length !== expected.candidates) throw new Error(`Esperadas ${expected.candidates} candidatas lexicais; encontradas ${candidates.length}.`);
  if (editorial.length !== expected.editorialTranslations) throw new Error(`Esperadas ${expected.editorialTranslations} traduções PT-BR; encontradas ${editorial.length}.`);

  const sourceIds = new Set(sourceRows.map(row => row.id));
  const candidateIds = new Set(candidates.map(row => row.id));
  if (sourceIds.size !== sourceRows.length) throw new Error("Há IDs duplicados na fonte HSK 2.0.");
  if (candidateIds.size !== candidates.length) throw new Error("Há IDs duplicados nas candidatas lexicais.");
  if (candidates.some(row => !sourceIds.has(row.hskEntryId))) throw new Error("Uma candidata aponta para uma entrada HSK 2.0 inexistente.");
  if (editorial.some(row => !candidateIds.has(row.candidateId))) throw new Error("Uma tradução editorial aponta para uma candidata inexistente.");

  const hskSource = {
    format: "caderno-mandarim.hsk-2.0-source.v1",
    hskVersion: "2.0",
    entries: sourceRows.map(row => ({
      id: row.id,
      simplified: row.simplified,
      traditional: row.traditional,
      pinyin: row.pinyin,
      pinyinNumbered: row.pinyinNumbered,
      meaningsEn: parseJson(row.meaningsEn, `hskDictionaryEntries:${row.id}:meaningsEn`),
      hskFirstLevel: row.hskFirstLevel,
      sourceEntry: parseJson(row.sourceEntry, `hskDictionaryEntries:${row.id}:sourceEntry`),
      ptBrLayer: parseJson(row.ptBrLayer, `hskDictionaryEntries:${row.id}:ptBrLayer`),
    })),
  };

  const lexicalCandidates = {
    format: "caderno-mandarim.lexical-candidates.v1",
    hskVersion: "2.0",
    entries: candidates.map(row => ({
      id: row.id,
      hskEntryId: row.hskEntryId,
      surface: row.surface,
      traditional: row.traditional,
      pinyin: row.pinyin,
      pinyinNumbered: row.pinyinNumbered,
      meaningsEn: parseJson(row.meaningsEn, `hskLexicalCandidates:${row.id}:meaningsEn`),
      meaningsPtBr: parseJson(row.meaningsPtBr, `hskLexicalCandidates:${row.id}:meaningsPtBr`),
      partOfSpeechPtBr: parseJson(row.partOfSpeechPtBr, `hskLexicalCandidates:${row.id}:partOfSpeechPtBr`),
      labels: parseJson(row.labels, `hskLexicalCandidates:${row.id}:labels`),
      sourceName: row.sourceName,
      frequencyRank: row.frequencyRank,
      hskFirstLevel: row.hskFirstLevel,
      preferred: row.preferred === 1,
    })),
  };

  const editorialPtBr = {
    format: "caderno-mandarim.editorial-pt-br.v1",
    language: "pt-BR",
    entries: editorial.map(row => ({
      id: row.id,
      candidateId: row.candidateId,
      meanings: parseJson(row.meanings, `lexicalEditorialTranslations:${row.candidateId}:meanings`),
      status: row.status,
      sourceName: row.sourceName,
      sourceDefinitionHash: row.sourceDefinitionHash,
      model: row.model,
      confidence: row.confidence,
      notes: row.notes,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    })),
  };

  await mkdir(outputDirectory, { recursive: true });
  const files = await Promise.all([
    writeDataset("hsk-2.0-source.json", hskSource, hskSource.entries.length),
    writeDataset("lexical-candidates.json", lexicalCandidates, lexicalCandidates.entries.length),
    writeDataset("editorial-pt-br.json", editorialPtBr, editorialPtBr.entries.length),
  ]);
  const manifest = {
    format: "caderno-mandarim.lexical-manifest.v1",
    packageVersion: "2026-08-27",
    hskVersion: "2.0",
    resolverCompatibility: "contextual-hsk20-v1",
    expected,
    files,
  };
  const manifestContent = encode(manifest);
  await writeFile(path.join(outputDirectory, "manifest.json"), manifestContent, "utf8");
  console.log(JSON.stringify({ outputDirectory, ...expected, manifestSha256: sha256(manifestContent), files }, null, 2));
} finally {
  await connection.end();
}

process.exit(0);
