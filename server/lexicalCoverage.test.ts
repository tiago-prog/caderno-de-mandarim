import { describe, expect, it } from "vitest";
import { coverageSuggestion, isCoverageCandidate } from "./lexicalCoverage";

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
});
