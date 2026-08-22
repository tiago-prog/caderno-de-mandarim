import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "./db";
import { learningRouter } from "./routers/learning";

vi.mock("./db", () => ({ getDb: vi.fn() }));

const mockedGetDb = vi.mocked(getDb);
const context = { user: { id: 17 } } as any;
const now = new Date("2026-08-22T00:00:00.000Z");
const account = { id: 17, firstRunDone: 1, pinyinVisible: 1, pinyinMode: "always", hanziSize: 30, pinyinSize: 13, totalReviews: 8, reviewsToday: 2, reviewsThisWeek: 5, streakCount: 3 };
const word = { id: "word-1", userId: 17, hanzi: "你", pinyin: "nǐ", meaning: "você", notes: "", tags: '["hsk1"]', box: 2, nextReviewAt: new Date("2026-08-21T00:00:00.000Z"), lastReviewedAt: null, createdAt: now, updatedAt: now };
const text = { id: "text-1", userId: 17, title: "Teste", original: "你 好。", pinyin: "nǐ hǎo", translation: "Olá.", translationSegments: '["Olá."]', tags: '["hsk1"]', readingStatus: "in-progress", lastPosition: 0, startedAt: now, lastOpenedAt: now, completedAt: null, createdAt: now, updatedAt: now };
const pending = { id: "pending-1", userId: 17, hanzi: "好", pinyin: "hǎo", example: "你好", textId: "text-1", textTitle: "Teste", createdAt: now };

function selectChain(result: unknown) {
  const promise = Promise.resolve(result);
  const chain: Record<string, unknown> = {};
  ["from", "where", "orderBy", "limit", "groupBy"].forEach(method => {
    chain[method] = vi.fn(() => chain);
  });
  chain.then = promise.then.bind(promise);
  return chain;
}

function queueDatabase(results: unknown[]) {
  const remaining = [...results];
  const select = vi.fn(() => selectChain(remaining.shift() ?? []));
  mockedGetDb.mockResolvedValue({ select } as any);
}

describe("modelos de leitura de aprendizagem", () => {
  beforeEach(() => vi.clearAllMocks());

  it("entrega ao dashboard somente a projeção necessária de resumo, recentes e leitura em foco", async () => {
    queueDatabase([[account], [word], [text], [text], [account], [{ value: 1 }], [{ value: 4 }], [{ value: 2 }], [{ box: 1, value: 1 }, { box: 2, value: 2 }, { box: 4, value: 1 }]]);
    const result = await learningRouter.createCaller(context).read.dashboard();
    expect(result).toMatchObject({ recent: [{ id: "word-1", tags: ["hsk1"] }], currentText: { id: "text-1", translationSegments: ["Olá."] }, stats: { due: 1, totalWords: 4, totalTexts: 2, distribution: [1, 2, 0, 1, 0], totalReviews: 8 } });
  });

  it("entrega ao leitor o texto solicitado e somente vocabulário contextual", async () => {
    const unrelated = { ...word, id: "word-2", hanzi: "学" };
    queueDatabase([[account], [text], [word, unrelated], [pending], [account]]);
    const result = await learningRouter.createCaller(context).read.reader({ id: "text-1" });
    expect(result).toMatchObject({ text: { id: "text-1" }, words: [{ id: "word-1" }], pending: [{ id: "pending-1" }], preferences: { pinyinVisible: true, pinyinMode: "always", hanziSize: 30 } });
    expect(result.words).toHaveLength(1);
  });

  it("deriva segmentos a partir da tradução integral quando a lista persistida está vazia", async () => {
    const textWithoutSegments = { ...text, original: "你 好。", translation: "Olá.", translationSegments: "[]" };
    queueDatabase([[account], [textWithoutSegments], [word], [pending], [account]]);
    const result = await learningRouter.createCaller(context).read.reader({ id: "text-1" });
    expect(result.text?.translationSegments).toEqual(["Olá."]);
  });

  it("mantém contratos isolados para listas de palavras e resumo de revisão", async () => {
    queueDatabase([[account], [word], [pending]]);
    const wordsResult = await learningRouter.createCaller(context).read.words();
    expect(wordsResult).toMatchObject({ words: [{ id: "word-1", tags: ["hsk1"] }], pending: [{ id: "pending-1" }] });

    queueDatabase([[account], [word], [account], [{ value: 1 }]]);
    const reviewResult = await learningRouter.createCaller(context).read.review();
    expect(reviewResult).toMatchObject({ words: [{ id: "word-1" }], stats: { due: 1, streakCount: 3, totalReviews: 8 } });
  });
});
