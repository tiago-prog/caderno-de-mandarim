import { describe, expect, it } from "vitest";
import { candidateIdLineage, loadLexicalDataPackage } from "./lexicalData";
import { buildStaticHsk2DictionaryIndex, resolveHsk2Sentence } from "./hskDictionary";
import { matchesCandidate, toEditorialCandidate } from "./lexicalCoverage";

describe("pacote lexical JSON do Mini Pleco", () => {
  it("preserva as contagens, a versão e identificadores estáveis da Base Curada", async () => {
    const lexical = await loadLexicalDataPackage();
    expect(lexical.packageVersion).toBe("curated-v1.1.0");
    expect(lexical.dictionarySystem).toBe("Caderno de Mandarim — Base Curada");
    expect(lexical.curriculumLevels).toEqual([1, 2, 3, 4, 5]);
    expect(lexical.hskEntries).toHaveLength(1011);
    expect(lexical.candidates).toHaveLength(1011);
    expect(lexical.editorialTranslations).toHaveLength(1011);
    expect(new Set(lexical.candidates.map(candidate => candidate.id)).size).toBe(1011);
    expect(lexical.candidates.every(candidate => lexical.hskEntries.some(entry => entry.id === candidate.hskEntryId))).toBe(true);
    expect(new Set(lexical.editorialTranslations.map(entry => entry.candidateId)).size).toBe(1011);
    expect(lexical.legacyCandidateIdsByCandidateId.size).toBe(938);
  });

  it("reproduz as leituras contextuais obrigatórias diretamente do pacote JSON", async () => {
    const index = await buildStaticHsk2DictionaryIndex();
    const resolve = (sentence: string) => resolveHsk2Sentence(sentence, index).filter(token => token.entry).map(token => [token.surface, token.pinyinDisplay]);
    expect(resolve("上个周末")).toEqual([["上", "shàng"], ["个", "gè"], ["周末", "zhōu mò"]]);
    expect(resolve("听到这个消息")).toEqual([["听到", "tīng dào"], ["这个", "zhè ge"], ["消息", "xiāo xi"]]);
    expect(resolve("去了")).toEqual([["去", "qù"], ["了", "le"]]);
    expect(resolve("这个")).toEqual([["这个", "zhè ge"]]);
    expect(resolve("我喜欢学习中文")).toEqual([["我", "wǒ"], ["喜欢", "xǐ huan"], ["学习", "xué xí"], ["中文", "zhōng wén"]]);
    expect(resolve("咖啡馆")).toEqual([["咖啡馆", "kā fēi guǎn"]]);
  });

  it("fornece à central editorial os campos da candidata estática sem consultar a base lexical SQL", async () => {
    const lexical = await loadLexicalDataPackage();
    const candidate = lexical.candidates.find(item => item.surface === "咖啡馆" && item.pinyinNumbered === "ka1 fei1 guan3");
    expect(candidate).toBeDefined();
    expect(matchesCandidate(candidate!, "ka1 fei1")).toBe(true);
    expect(matchesCandidate(candidate!, "咖啡")).toBe(true);
    expect(JSON.parse(toEditorialCandidate(candidate!).meaningsEn)).toEqual(candidate!.meaningsEn);
  });

  it("preserva a linhagem de candidatas antigas quando a forma e o pinyin têm correspondência curada", async () => {
    const lexical = await loadLexicalDataPackage();
    const candidate = lexical.candidates.find(item => item.surface === "喜欢" && item.pinyinNumbered === "xi3 huan5");
    expect(candidate).toBeDefined();
    expect(candidateIdLineage(lexical, candidate!.id)).toContain(candidate!.id);
    expect(candidateIdLineage(lexical, candidate!.id).length).toBeGreaterThan(1);
  });
});
