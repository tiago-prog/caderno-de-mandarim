import fs from "node:fs";
import mysql from "mysql2/promise";

const sourceRoot = process.env.HSK20_SOURCE_DIR || "/home/ubuntu/mini-pleco-import/mini-pleco-data";
const original = JSON.parse(fs.readFileSync(`${sourceRoot}/hsk-2.0.json`, "utf8"));
const translated = JSON.parse(fs.readFileSync(`${sourceRoot}/hsk-2.0-pt-br.json`, "utf8"));
if (original.meta?.hsk_version !== "2.0" || translated.meta?.hsk_version !== "2.0") throw new Error("A importação aceita exclusivamente HSK 2.0.");
if (!Array.isArray(original.entries) || !Array.isArray(translated.entries) || original.entries.length !== 4991 || translated.entries.length !== 4991) throw new Error("A base HSK 2.0 não passou na validação de contagem.");
const translatedById = new Map(translated.entries.map(entry => [entry.id, entry]));
const rows = original.entries.map(entry => {
  const pt = translatedById.get(entry.id);
  if (!pt || pt.hsk?.version !== "2.0" || entry.hsk?.version !== "2.0") throw new Error(`Entrada incompatível: ${entry.id}`);
  return [entry.id, entry.simplified, entry.traditional, entry.pinyin, entry.pinyin_numbered, JSON.stringify(entry.meanings_en), "2.0", entry.hsk.first_level, JSON.stringify(entry), JSON.stringify({ meanings_pt_br: pt.meanings_pt_br, part_of_speech_pt_br: pt.part_of_speech_pt_br, translation: pt.translation })];
});
const connection = await mysql.createConnection(process.env.DATABASE_URL);
try {
  for (let offset = 0; offset < rows.length; offset += 250) {
    const batch = rows.slice(offset, offset + 250);
    await connection.query(`INSERT INTO hskDictionaryEntries (id, simplified, traditional, pinyin, pinyinNumbered, meaningsEn, hskVersion, hskFirstLevel, sourceEntry, ptBrLayer) VALUES ? ON DUPLICATE KEY UPDATE simplified=VALUES(simplified), traditional=VALUES(traditional), pinyin=VALUES(pinyin), pinyinNumbered=VALUES(pinyinNumbered), meaningsEn=VALUES(meaningsEn), hskVersion=VALUES(hskVersion), hskFirstLevel=VALUES(hskFirstLevel), sourceEntry=VALUES(sourceEntry), ptBrLayer=VALUES(ptBrLayer)`, [batch]);
  }
  console.log(JSON.stringify({ imported: rows.length, hskVersion: "2.0" }));
} finally {
  await connection.end();
}
