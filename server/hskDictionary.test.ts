import { describe, expect, it } from "vitest";
import { buildHsk2DictionaryIndex, HSK_2_VERSION, segmentHsk2Line } from "./hskDictionary";
import type { MiniPlecoEntry } from "./hskDictionary";

function entry(id: string, simplified: string, traditional: string, level: number): MiniPlecoEntry {
  return {
    id, simplified, traditional, pinyin: "xué xí", pinyinNumbered: "xue2 xi2", meaningsEn: ["to study"], meaningsPtBr: ["estudar"], partOfSpeechPtBr: ["verbo"],
    hsk: { system: "HSK", version: HSK_2_VERSION, firstLevel: level, cumulativeLevels: [level] },
    translation: { status: "machine_translated", reviewedByHuman: false, confidence: "high", needsReview: false, notes: null }, source: null,
  };
}

describe("índice do mini Pleco HSK 2.0", () => {
  it("prioriza a correspondência mais longa e aceita as formas simplificada e tradicional", () => {
    const dictionary = buildHsk2DictionaryIndex([entry("hsk20-1-学", "学", "學", 1), entry("hsk20-1-学习", "学习", "學習", 1)]);
    expect(segmentHsk2Line("我学习中文。", dictionary).map(token => token.value)).toEqual(["我", "学习", "中", "文", "。"]);
    expect(segmentHsk2Line("我學習中文。", dictionary)[1]?.entry?.id).toBe("hsk20-1-学习");
  });

  it("mantém caracteres e termos ausentes consultáveis manualmente sem inventar uma entrada", () => {
    const dictionary = buildHsk2DictionaryIndex([entry("hsk20-1-学", "学", "學", 1)]);
    expect(segmentHsk2Line("不存在。", dictionary).every(token => token.entry === null)).toBe(true);
  });
});
