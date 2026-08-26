import { createHash } from "node:crypto";
import fs from "node:fs";
import mysql from "mysql2/promise";

const cedictFile = process.env.CEDICT_SOURCE_FILE || "/home/ubuntu/cc-cedict-reference/data/all.js";
const sourceName = "CC-CEDICT-2026-08-25";
const raw = fs.readFileSync(cedictFile, "utf8");
const cedict = JSON.parse(raw.replace(/^export default\s+/, "").replace(/;\s*$/, "")).all;
const manualPortuguese = {
  "听|ting1": ["ouvir", "escutar"],
  "听到|ting1 dao4": ["ouvir", "tomar conhecimento de"],
  "上|shang4": ["em cima; acima", "anterior", "subir"],
  "上个|shang4 ge5": ["último; anterior"],
  "个|ge4": ["classificador geral", "indivíduo"],
  "这个|zhe4 ge5": ["este; esta", "isto"],
  "了|le5": ["marcador de ação concluída", "partícula modal"],
  "去|qu4": ["ir"],
  "喜欢|xi3 huan5": ["gostar", "apreciar"],
  "学习|xue2 xi2": ["aprender", "estudar"],
  "中文|Zhong1 wen2": ["língua chinesa"],
  "咖啡馆|ka1 fei1 guan3": ["café", "cafeteria"],
};
const seedAnchors = new Map([["听到", "听"], ["上个", "上"], ["这个", "这"], ["咖啡馆", "咖啡"]]);
const candidatesBySurface = new Map();
for (const [traditional, simplified, pinyin, english, classifiers, variants] of cedict) {
  const list = candidatesBySurface.get(simplified) ?? [];
  list.push({ traditional, simplified, pinyin, english: Array.isArray(english) ? english : [english], classifiers, variants });
  candidatesBySurface.set(simplified, list);
}
const labelsFor = entry => {
  const definition = entry.english.join(" ").toLowerCase();
  const labels = [];
  if (/^smile \(archaic\)$|^used in |^\(literary\)/.test(definition)) labels.push("archaic", "restricted");
  if (/variant of|unofficial variant/.test(definition)) labels.push("variant");
  if (/classifier/.test(definition)) labels.push("classifier");
  if (/completed action marker|modal particle/.test(definition)) labels.push("particle");
  if (/^to /.test(definition)) labels.push("verb");
  if (/\(pronoun\)|\(adjective\)/.test(definition)) labels.push("pronoun");
  if (!labels.length) labels.push("modern", "common");
  return labels;
};
const candidateId = (anchor, item) => `cc20-${createHash("sha1").update(JSON.stringify([anchor, item.traditional, item.simplified, item.pinyin, item.english])).digest("hex").slice(0, 24)}`;
const connection = await mysql.createConnection(process.env.DATABASE_URL);
try {
  const [baseRows] = await connection.query("SELECT id, simplified, traditional, hskFirstLevel, sourceEntry FROM hskDictionaryEntries WHERE hskVersion = '2.0'");
  const baseBySurface = new Map(baseRows.map(row => [row.simplified, row]));
  const rows = [];
  for (const base of baseRows) {
    for (const item of candidatesBySurface.get(base.simplified) ?? []) {
      const labels = labelsFor(item);
      const key = `${item.simplified}|${item.pinyin}`;
      rows.push([candidateId(base.id, item), base.id, item.simplified, item.traditional, item.pinyin.replace(/\s+/g, " "), item.pinyin, JSON.stringify(item.english), JSON.stringify(manualPortuguese[key] ?? []), JSON.stringify([]), JSON.stringify(labels), sourceName, JSON.parse(base.sourceEntry).frequency_rank ?? null, base.hskFirstLevel, labels.includes("modern") ? 1 : 0]);
    }
  }
  for (const [surface, anchorSurface] of seedAnchors) {
    const base = baseBySurface.get(anchorSurface);
    if (!base) throw new Error(`Âncora HSK ausente para ${surface}`);
    for (const item of candidatesBySurface.get(surface) ?? []) {
      const labels = labelsFor(item);
      const key = `${item.simplified}|${item.pinyin}`;
      rows.push([candidateId(base.id, item), base.id, item.simplified, item.traditional, item.pinyin.replace(/\s+/g, " "), item.pinyin, JSON.stringify(item.english), JSON.stringify(manualPortuguese[key] ?? []), JSON.stringify([]), JSON.stringify([...labels, "contextual-seed"]), sourceName, JSON.parse(base.sourceEntry).frequency_rank ?? null, base.hskFirstLevel, labels.includes("modern") ? 1 : 0]);
    }
  }
  for (let offset = 0; offset < rows.length; offset += 200) {
    const batch = rows.slice(offset, offset + 200);
    await connection.query("INSERT INTO hskLexicalCandidates (id, hskEntryId, surface, traditional, pinyin, pinyinNumbered, meaningsEn, meaningsPtBr, partOfSpeechPtBr, labels, sourceName, frequencyRank, hskFirstLevel, preferred) VALUES ? ON DUPLICATE KEY UPDATE pinyin=VALUES(pinyin), meaningsEn=VALUES(meaningsEn), meaningsPtBr=VALUES(meaningsPtBr), labels=VALUES(labels), frequencyRank=VALUES(frequencyRank), preferred=VALUES(preferred)", [batch]);
  }
  console.log(JSON.stringify({ sourceName, candidatesImported: rows.length, contextualSeeds: [...seedAnchors.keys()] }));
} finally {
  await connection.end();
}
