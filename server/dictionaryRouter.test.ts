import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "./db";

const entry = {
  id: "hsk20-1-喜欢", simplified: "喜欢", traditional: "喜歡", pinyin: "xǐ huan", pinyinNumbered: "xi3 huan", meaningsEn: ["to like"], meaningsPtBr: ["gostar"], partOfSpeechPtBr: ["verbo"],
  hsk: { system: "Caderno de Mandarim — Base Curada", version: "curated-v1.1.0", firstLevel: 1, cumulativeLevels: [1] }, dictionaryKind: "curated" as const,
  translation: { status: "machine_translated", reviewedByHuman: false, confidence: "high", needsReview: false, notes: null }, source: null,
};
const candidate = {
  id: "cc20-喜欢-xi3-huan5", hskEntryId: entry.id, surface: "喜欢", traditional: "喜歡", pinyin: "xǐ huan", pinyinNumbered: "xi3 huan5",
  meaningsEn: ["to like"], meaningsPtBr: ["gostar"], partOfSpeechPtBr: ["verbo"], labels: ["modern", "common"], frequencyRank: 1, preferred: true,
};

vi.mock("./db", () => ({ getDb: vi.fn() }));
vi.mock("./hskDictionary", () => ({ HSK_2_VERSION: "2.0", loadHsk2DictionaryIndex: vi.fn(async () => ({ byId: new Map([[entry.id, entry]]), byForm: new Map([[entry.simplified, [candidate]]]), candidatesById: new Map([[candidate.id, candidate]]) })), resolveHsk2SentenceForUser: vi.fn() }));

import { dictionaryRouter } from "./routers/dictionary";

const mockedGetDb = vi.mocked(getDb);
const context = { user: { id: 17 } } as any;
const withLimit = (value: unknown) => ({ from: vi.fn(() => ({ where: vi.fn(() => ({ limit: vi.fn().mockResolvedValue(value) })) })) });

describe("mutação de caderno do mini Pleco", () => {
  beforeEach(() => vi.clearAllMocks());

  it("salva a referência da Base Curada, o texto e a frase de origem na mesma agenda SRS", async () => {
    const values = vi.fn().mockResolvedValue(undefined);
    mockedGetDb.mockResolvedValue({ select: vi.fn().mockReturnValueOnce(withLimit([{ id: "text-1", title: "Apresentação" }])).mockReturnValueOnce(withLimit([])), insert: vi.fn(() => ({ values })) } as any);
    const result = await dictionaryRouter.createCaller(context).addToNotebook({ dictionaryEntryId: entry.id, senseId: candidate.id, surface: "喜欢", pinyinDisplay: "xǐ huan", confidence: "high", textId: "text-1", sourceSentence: "我喜欢学习中文。" });
    expect(result).toMatchObject({ status: "created", word: { hanzi: "喜欢", pinyin: "xǐ huan", dictionaryEntryId: entry.id, dictionarySenseId: candidate.id, dictionaryPinyin: "xǐ huan", dictionaryConfidence: "high", dictionaryHskVersion: "curated-v1.1.0", dictionaryHskLevel: 1, sourceTextId: "text-1", sourceTextTitle: "Apresentação", sourceSentence: "我喜欢学习中文。", box: 1 } });
    expect(values).toHaveBeenCalledWith(expect.objectContaining({ meaning: "gostar", nextReviewAt: expect.any(Date), tags: '["Caderno de Mandarim — Base Curada","Nível 1"]' }));
  });

  it("mantém o cadastro idempotente quando o hanzi já pertence ao caderno", async () => {
    const existing = { id: "word-1", userId: 17, hanzi: "喜欢" };
    mockedGetDb.mockResolvedValue({ select: vi.fn().mockReturnValueOnce(withLimit([{ id: "text-1", title: "Apresentação" }])).mockReturnValueOnce(withLimit([existing])) } as any);
    const result = await dictionaryRouter.createCaller(context).addToNotebook({ dictionaryEntryId: entry.id, senseId: candidate.id, surface: "喜欢", pinyinDisplay: "xǐ huan", confidence: "high", textId: "text-1", sourceSentence: "我喜欢学习中文。" });
    expect(result).toMatchObject({ status: "existing", word: existing });
  });
});
