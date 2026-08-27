import { describe, expect, it } from "vitest";
import { buildHsk2DictionaryIndex, HSK_2_VERSION, resolveHsk2Sentence, segmentHsk2Line } from "./hskDictionary";
import type { ContextualCandidate, MiniPlecoEntry } from "./hskDictionary";

function entry(id: string, simplified: string, traditional: string, level: number): MiniPlecoEntry {
  return {
    id, simplified, traditional, pinyin: "xué xí", pinyinNumbered: "xue2 xi2", meaningsEn: ["to study"], meaningsPtBr: ["estudar"], partOfSpeechPtBr: ["verbo"],
    hsk: { system: "HSK", version: HSK_2_VERSION, firstLevel: level, cumulativeLevels: [level] }, dictionaryKind: "hsk2",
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

  it("preserva formas concorrentes e resolve as sentenças obrigatórias com leitura moderna", () => {
    const entries = ["听", "这", "个", "上", "周末", "去", "了", "我", "喜欢", "学习", "中文", "咖啡"].map((surface, index) => entry(`hsk20-${index + 1}-${surface}`, surface, surface, Math.min(6, index + 1)));
    const baseBySurface = new Map(entries.map(item => [item.simplified, item]));
    const candidate = (surface: string, pinyinNumbered: string, anchor = surface, labels = ["modern", "common"]): ContextualCandidate => ({ id: `candidate-${surface}-${pinyinNumbered}-${labels.join("-")}`, hskEntryId: baseBySurface.get(anchor)!.id, surface, traditional: surface, pinyin: pinyinNumbered, pinyinNumbered, meaningsEn: [surface], meaningsPtBr: [surface], partOfSpeechPtBr: [], labels, frequencyRank: 1, preferred: labels.includes("modern") });
    const alternatives = [
      candidate("听", "yin3", "听", ["archaic", "restricted"]), candidate("听", "ting1"), candidate("听到", "ting1 dao4", "听"),
      candidate("这", "zhe4"), candidate("这个", "zhe4 ge5", "这"), candidate("个", "ge3", "个", ["archaic", "restricted"]), candidate("个", "ge4"),
      candidate("上", "shang3", "上", ["archaic", "restricted"]), candidate("上", "shang4"), candidate("上个", "shang4 ge5", "上"), candidate("周末", "zhou1 mo4"),
      candidate("去", "qu4"), candidate("了", "le5"), candidate("了", "liao3", "了", ["literary", "restricted"]), candidate("我", "wo3"), candidate("喜欢", "xi3 huan5"), candidate("学习", "xue2 xi2"), candidate("中文", "Zhong1 wen2"), candidate("咖啡馆", "ka1 fei1 guan3", "咖啡"),
    ];
    const dictionary = buildHsk2DictionaryIndex(entries, alternatives);
    const resolve = (sentence: string) => resolveHsk2Sentence(sentence, dictionary).filter(token => token.entry);
    expect(resolve("上个周末").map(token => [token.surface, token.pinyinDisplay])).toEqual([["上个", "shàng ge"], ["周末", "zhōu mò"]]);
    expect(resolve("听到这个消息").map(token => [token.surface, token.pinyinDisplay])).toEqual([["听到", "tīng dào"], ["这个", "zhè ge"]]);
    expect(resolve("去了").map(token => [token.surface, token.pinyinDisplay])).toEqual([["去", "qù"], ["了", "le"]]);
    expect(resolve("这个").map(token => token.pinyinDisplay)).toEqual(["zhè ge"]);
    expect(resolve("我喜欢学习中文").map(token => [token.surface, token.pinyinDisplay])).toEqual([["我", "wǒ"], ["喜欢", "xǐ huan"], ["学习", "xué xí"], ["中文", "Zhōng wén"]]);
    expect(resolve("咖啡馆").map(token => [token.surface, token.pinyinDisplay])).toEqual([["咖啡馆", "kā fēi guǎn"]]);
  });
});
