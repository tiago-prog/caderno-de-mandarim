import { createHash } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const inputDirectory = process.argv[2] || "/tmp/mini-pleco-completo-audit";
const outputDirectory = process.argv[3] || "/tmp/caderno-mandarim-curated-v1";
const currentCandidatesPath = "/home/ubuntu/leitor-renovado/server/dictionary-data/lexical-candidates.json";
const sourceFiles = [
  "mini-pleco-hsk1-core.json",
  "mini-pleco-hsk2-core.json",
  "mini-pleco-hsk3-core.json",
  "mini-pleco-hsk4-core.json",
  "mini-pleco-hsk5-core.json",
  "mini-pleco-classifiers.json",
];
const posPtBr = {
  adjective: "adjetivo", adverb: "advérbio", conjunction: "conjunção", demonstrative: "demonstrativo", interjection: "interjeição", localizer: "localizador", "measure word": "classificador", noun: "substantivo", numeral: "numeral", particle: "partícula", preposition: "preposição", pronoun: "pronome", surname: "sobrenome", verb: "verbo",
};
const statusRank = { core: 3, supplement: 2, optional: 1 };
const sha256 = value => createHash("sha256").update(value).digest("hex");
const pinyinSpaced = value => String(value).match(/[^0-9\s]+[1-5]/g)?.join(" ") || String(value);
const pinyinKey = value => String(value).replace(/[\s'’-]/g, "").replace(/u:/gi, "v").replace(/ü/g, "v").toLowerCase();
const stableJson = value => JSON.stringify(value, null, 2) + "\n";
const distinct = values => [...new Set(values.filter(Boolean))];
let suppliedManifest = null;
try {
  suppliedManifest = JSON.parse(await readFile(path.join(inputDirectory, "manifest.json"), "utf8"));
} catch {
  // Pacotes em preparação podem ainda não conter manifesto; a pendência será registrada no pacote derivado.
}
const packageVersion = `curated-v${suppliedManifest?.version ?? "1.0.0"}`;
const provenance = {
  kind: "user-curated",
  name: suppliedManifest?.provenance ?? "Base Curada do Caderno de Mandarim",
  license: suppliedManifest?.license ?? "pending",
  sourceCitationStatus: suppliedManifest ? "package-manifest" : "pending",
};

const rawPackages = await Promise.all(sourceFiles.map(async filename => {
  const raw = JSON.parse(await readFile(path.join(inputDirectory, filename), "utf8"));
  if (raw.format !== "caderno-mandarim.mini-pleco.v1" || raw.language !== "pt-BR" || raw.hskVersion !== "2.0" || !Array.isArray(raw.entries)) {
    throw new Error(`Pacote-fonte incompatível: ${filename}`);
  }
  return { filename, raw };
}));

const grouped = new Map();
for (const { filename, raw } of rawPackages) {
  for (const entry of raw.entries) {
    const key = `${entry.form}\u0000${pinyinKey(entry.pinyin)}`;
    grouped.set(key, [...(grouped.get(key) ?? []), { ...entry, filename }]);
  }
}

const normalized = [...grouped.values()].map(group => {
  const ranked = [...group].sort((left, right) => {
    const leftCore = left.filename.includes("-core.json") ? 0 : 1;
    const rightCore = right.filename.includes("-core.json") ? 0 : 1;
    return leftCore - rightCore || left.curatedLevel - right.curatedLevel || left.id.localeCompare(right.id);
  });
  const canonical = ranked[0];
  const meanings = [];
  const meaningKeys = new Set();
  for (const item of ranked) for (const meaning of item.meanings) {
    const key = meaning.gloss.trim().toLocaleLowerCase("pt-BR");
    if (!meaningKeys.has(key)) { meaningKeys.add(key); meanings.push({ gloss: meaning.gloss.trim(), notes: meaning.notes?.trim() || "" }); }
  }
  const examples = distinct(ranked.flatMap(item => item.examples ?? []));
  const tags = distinct(ranked.flatMap(item => item.tags ?? []));
  const pos = distinct(ranked.flatMap(item => item.pos ?? []));
  const hskOfficialLevels = distinct(ranked.map(item => item.hskOfficial)).sort((left, right) => left - right);
  const curatedLevels = distinct(ranked.map(item => item.curatedLevel)).sort((left, right) => left - right);
  const sourceIds = ranked.map(item => item.id);
  const status = ranked.map(item => item.status).sort((left, right) => (statusRank[right] ?? 0) - (statusRank[left] ?? 0))[0] ?? "core";
  const id = `curated-${canonical.id}`;
  return {
    id,
    simplified: canonical.form,
    traditional: canonical.traditional,
    pinyin: pinyinSpaced(canonical.pinyin),
    pinyinNumbered: pinyinSpaced(canonical.pinyin),
    meaningsEn: [],
    hskFirstLevel: Math.min(...hskOfficialLevels),
    sourceEntry: {
      system: "Caderno de Mandarim — Base Curada",
      package: packageVersion,
      sourceFiles: distinct(ranked.map(item => item.filename)),
      sourceEntryIds: sourceIds,
      hskOfficialLevels,
      curatedLevels,
      status,
      tags,
      examples,
      provenance,
    },
    ptBrLayer: {
      meanings_pt_br: meanings.map(item => item.gloss),
      part_of_speech_pt_br: pos.map(item => posPtBr[item] ?? item),
      examples,
      translation: {
        status: "draft",
        reviewed_by_human: false,
        confidence: "medium",
        needs_review: true,
        notes: `Base Curada fornecida pelo projeto. ${meanings.map(item => item.notes).filter(Boolean).join(" ")}`.trim(),
      },
    },
    labels: distinct([...tags, ...pos.map(item => posPtBr[item] ?? item), `status:${status}`, "curated"]),
    sourceIds,
  };
}).sort((left, right) => left.id.localeCompare(right.id));

const candidates = normalized.map(entry => ({
  id: `curated-candidate-${entry.id.replace(/^curated-/, "")}`,
  hskEntryId: entry.id,
  surface: entry.simplified,
  traditional: entry.traditional,
  pinyin: entry.pinyin,
  pinyinNumbered: entry.pinyinNumbered,
  meaningsEn: [],
  meaningsPtBr: entry.ptBrLayer.meanings_pt_br,
  partOfSpeechPtBr: entry.ptBrLayer.part_of_speech_pt_br,
  labels: entry.labels,
  sourceName: packageVersion,
  frequencyRank: null,
  hskFirstLevel: entry.hskFirstLevel,
  preferred: !entry.labels.includes("status:optional"),
}));
const now = "2026-08-28T00:00:00.000Z";
const editorial = candidates.map(candidate => ({
  id: `curated-editorial-${sha256(candidate.id).slice(0, 24)}`,
  candidateId: candidate.id,
  meanings: candidate.meaningsPtBr,
  status: "draft",
  sourceName: packageVersion,
  sourceDefinitionHash: sha256(JSON.stringify(candidate)),
  model: null,
  confidence: "medium",
  notes: `Base Curada fornecida pelo projeto; proveniência: ${provenance.name}.`,
  createdAt: now,
  updatedAt: now,
}));

const currentCandidates = JSON.parse(await readFile(currentCandidatesPath, "utf8")).entries;
const newByKey = new Map(candidates.map(candidate => [`${candidate.surface}\u0000${pinyinKey(candidate.pinyinNumbered)}`, candidate.id]));
const aliases = {};
for (const oldCandidate of currentCandidates) {
  const target = newByKey.get(`${oldCandidate.surface}\u0000${pinyinKey(oldCandidate.pinyinNumbered)}`);
  if (target) aliases[target] = [...(aliases[target] ?? []), oldCandidate.id];
}

const sourcePackage = {
  format: "caderno-mandarim.curated-source.v1",
  dictionarySystem: "Caderno de Mandarim — Base Curada",
  packageVersion,
  curriculumLevels: [1, 2, 3, 4, 5],
  entries: normalized.map(({ labels, sourceIds, ...entry }) => entry),
};
const candidatePackage = { format: "caderno-mandarim.curated-candidates.v1", language: "pt-BR", packageVersion, entries: candidates };
const editorialPackage = { format: "caderno-mandarim.curated-editorial-pt-br.v1", language: "pt-BR", packageVersion, entries: editorial };
const aliasesPackage = { format: "caderno-mandarim.curated-legacy-aliases.v1", fromPackage: "contextual-hsk20-v1", toPackage: packageVersion, aliases, unmatchedLegacyCandidates: currentCandidates.length - Object.values(aliases).flat().length };

await rm(outputDirectory, { recursive: true, force: true });
await mkdir(outputDirectory, { recursive: true });
const files = {
  "curated-source.json": sourcePackage,
  "curated-candidates.json": candidatePackage,
  "curated-editorial-pt-br.json": editorialPackage,
  "legacy-candidate-aliases.json": aliasesPackage,
};
const recordsFor = { "curated-source.json": normalized.length, "curated-candidates.json": candidates.length, "curated-editorial-pt-br.json": editorial.length, "legacy-candidate-aliases.json": Object.keys(aliases).length };
for (const [filename, value] of Object.entries(files)) await writeFile(path.join(outputDirectory, filename), stableJson(value));
const manifestFiles = await Promise.all(Object.keys(files).map(async filename => {
  const content = await readFile(path.join(outputDirectory, filename), "utf8");
  return { filename, records: recordsFor[filename], bytes: Buffer.byteLength(content), sha256: sha256(content) };
}));
const manifest = {
  format: "caderno-mandarim.curated-lexicon-manifest.v1",
  packageVersion,
  dictionarySystem: "Caderno de Mandarim — Base Curada",
  curriculumLevels: [1, 2, 3, 4, 5],
  sourceProvenance: provenance,
  expected: { entries: normalized.length, candidates: candidates.length, editorialTranslations: editorial.length, aliases: Object.keys(aliases).length },
  files: manifestFiles,
};
await writeFile(path.join(outputDirectory, "manifest.json"), stableJson(manifest));
console.log(JSON.stringify({ outputDirectory, entries: normalized.length, candidates: candidates.length, editorial: editorial.length, aliasTargets: Object.keys(aliases).length, mappedLegacyCandidates: Object.values(aliases).flat().length, unmatchedLegacyCandidates: aliasesPackage.unmatchedLegacyCandidates, mergedSourceRecords: 1054 - normalized.length }, null, 2));
