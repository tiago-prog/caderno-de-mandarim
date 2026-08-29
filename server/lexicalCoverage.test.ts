import { describe, expect, it } from "vitest";
import { collectCompoundCoverageCandidates, coverageSuggestion, isCoverageCandidate, supplementSnapshot } from "./lexicalCoverage";

describe("fila de cobertura lexical", () => {
  it("classifica o sufixo 们 e sugere uma glossa segura sem atribuir HSK", () => {
    expect(coverageSuggestion("们")).toMatchObject({
      category: "suffix",
      pinyin: "men",
      pinyinNumbered: "men5",
      meaningsPtBr: ["sufixo de plural para pessoas"],
    });
  });

  it("prioriza regras determinísticas para sufixos, partículas e compostos", () => {
    expect(coverageSuggestion("儿").category).toBe("suffix");
    expect(coverageSuggestion("吗").category).toBe("particle");
    expect(coverageSuggestion("午饭").category).toBe("compound");
  });

  it("captura apenas tokens chineses sem entrada e ignora itens já resolvidos ou pontuação", () => {
    expect(isCoverageCandidate({ surface: "们", entry: null })).toBe(true);
    expect(isCoverageCandidate({ surface: "学习", entry: { id: "hsk20-1-学习" } })).toBe(false);
    expect(isCoverageCandidate({ surface: "。", entry: null })).toBe(false);
  });

  it("propõe composto quando a frase foi resolvida somente por caracteres isolados", () => {
    expect(collectCompoundCoverageCandidates([
      { surface: "早", entry: { id: "hsk20-早" } },
      { surface: "饭", entry: { id: "hsk20-饭" } },
    ])).toEqual(["早饭"]);
  });

  it("inclui sufixo lexical no composto e evita construir sugestão através de pronome ou partícula", () => {
    expect(collectCompoundCoverageCandidates([
      { surface: "有", entry: { id: "hsk20-有" } },
      { surface: "点", entry: { id: "hsk20-点" } },
      { surface: "儿", entry: null },
    ])).toEqual(["有点儿"]);
    expect(collectCompoundCoverageCandidates([
      { surface: "你", entry: { id: "hsk20-你" } },
      { surface: "好", entry: { id: "hsk20-好" } },
      { surface: "吗", entry: null },
    ])).toEqual([]);
  });

  it("registra um retrato completo e estável antes e depois da edição de complemento", () => {
    const snapshot = supplementSnapshot({
      simplified: "二点",
      traditional: "二點",
      pinyin: "èr diǎn",
      pinyinNumbered: "er4 dian3",
      meaningsPtBr: '["duas horas","horário"]',
      meaningsEn: '["two o’clock"]',
      partOfSpeechPtBr: '["expressão de tempo"]',
      labels: '["supplementary","time"]',
      category: "compound",
      sourceName: "Revisão manual",
      sourceReference: "Nota editorial",
    });

    expect(JSON.parse(snapshot)).toEqual({
      simplified: "二点",
      traditional: "二點",
      pinyin: "èr diǎn",
      pinyinNumbered: "er4 dian3",
      meaningsPtBr: '["duas horas","horário"]',
      meaningsEn: '["two o’clock"]',
      partOfSpeechPtBr: '["expressão de tempo"]',
      labels: '["supplementary","time"]',
      category: "compound",
      sourceName: "Revisão manual",
      sourceReference: "Nota editorial",
    });
  });
});
