import { describe, expect, it } from "vitest";
import { contextualVocabulary } from "./readerInteraction";
import { contextualVocabularyFromIndex, createReaderDocumentDiagnostic, createReaderRuntimeDiagnostic, createVocabularyIndex, profileReaderDerivations, tokenizeReaderLines } from "./readerPerformance";

describe("linha de base de derivações do leitor", () => {
  it("conta apenas trabalho derivado, sem expor conteúdo", () => {
    expect(profileReaderDerivations(["你好。", "学习中文。"], 12)).toEqual({
      cjkCharacters: 6,
      pinyinLookupsPerRender: 6,
      contextualWordComparisons: 36,
    });
  });

  it("cresce comparações contextuais conforme linhas e vocabulário aumentam", () => {
    expect(profileReaderDerivations(["你", "好", "学"], 40).contextualWordComparisons).toBe(160);
  });

  it("transforma o trabalho observado por renderização em contadores sem conteúdo", () => {
    expect(createReaderRuntimeDiagnostic(["你好。"], 0, 9, 4)).toEqual({
      kind: "reader-derivation",
      render: 4,
      cjkCharacters: 2,
      pinyinLookupsPerRender: 0,
      contextualWordComparisons: 9,
    });
  });

  it("mantém uma linha de base longa reproduzível para decidir a tokenização", () => {
    const longLines = Array.from({ length: 180 }, () => "你好学习中文。");
    expect(profileReaderDerivations(longLines, 40)).toMatchObject({
      cjkCharacters: 1080,
      pinyinLookupsPerRender: 1080,
      contextualWordComparisons: 7240,
    });
  });

  it("representa o custo direto do documento sem pinyin quando a preferência está desligada", () => {
    expect(createReaderDocumentDiagnostic(["你好。"], 0, 2)).toEqual({ kind: "reader-document-derivation", render: 2, cjkCharacters: 2, pinyinLookupsPerRender: 0 });
  });

  it("tokeniza pinyin uma vez e reduz candidatos antes do filtro semântico", () => {
    expect(tokenizeReaderLines(["你好。"])[0].map(token => token.character)).toEqual(["你", "好", "。"]);
    const index = createVocabularyIndex([{ hanzi: "你好", id: 1 }, { hanzi: "学习", id: 2 }, { hanzi: "你", id: 3 }, { hanzi: "你好", id: 1 }]);
    expect(contextualVocabularyFromIndex(index, "你好。")).toMatchObject({ candidateCount: 2, words: [{ id: 1 }, { id: 3 }] });
  });

  it("preserva o resultado contextual anterior para palavras simples e compostas", () => {
    const words = [{ id: 1, hanzi: "好" }, { id: 2, hanzi: "你好" }, { id: 3, hanzi: "学习" }, { id: 4, hanzi: "天气" }];
    const source = "你好，学习中文。";
    expect(contextualVocabularyFromIndex(createVocabularyIndex(words), source).words).toEqual(contextualVocabulary(words, source));
  });
});
