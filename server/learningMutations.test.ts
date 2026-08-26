import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "./db";
import { learningRouter } from "./routers/learning";

vi.mock("./db", () => ({ getDb: vi.fn() }));

const mockedGetDb = vi.mocked(getDb);
const context = { user: { id: 17 } } as any;

function chainWithLimit(result: unknown) {
  return { from: vi.fn(() => ({ where: vi.fn(() => ({ limit: vi.fn().mockResolvedValue(result) })) })) };
}

describe("mutações de aprendizagem", () => {
  beforeEach(() => vi.clearAllMocks());

  it("serializa tags e agenda uma palavra nova para revisão imediata", async () => {
    const values = vi.fn().mockResolvedValue(undefined);
    const cleanup = vi.fn().mockResolvedValue(undefined);
    const transaction = vi.fn(async callback => callback({ insert: vi.fn(() => ({ values })), delete: vi.fn(() => ({ where: cleanup })) }));
    mockedGetDb.mockResolvedValue({ select: vi.fn(() => chainWithLimit([])), transaction } as any);
    const caller = learningRouter.createCaller(context);
    const created = await caller.word.create({ hanzi: "学习", pinyin: "xuéxí", meaning: "estudar", notes: "verbo", tags: ["hsk1", "verbos"] });
    expect(created).toMatchObject({ status: "created", word: { hanzi: "学习", tags: ["hsk1", "verbos"], box: 1 } });
    expect(values).toHaveBeenCalledWith(expect.objectContaining({ hanzi: "学习", tags: '["hsk1","verbos"]', userId: 17 }));
    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  it("trata cadastro repetido como idempotente e limpa a pendência correspondente", async () => {
    const existing = { id: "word-1", userId: 17, hanzi: "我", pinyin: "wǒ", meaning: "eu", notes: "", tags: "[]", box: 1, nextReviewAt: new Date(), lastReviewedAt: null, createdAt: new Date(), updatedAt: new Date() };
    const cleanup = vi.fn().mockResolvedValue(undefined);
    mockedGetDb.mockResolvedValue({ select: vi.fn(() => chainWithLimit([existing])), delete: vi.fn(() => ({ where: cleanup })) } as any);
    const result = await learningRouter.createCaller(context).word.create({ hanzi: "我", pinyin: "wǒ", meaning: "eu", notes: "", tags: [] });
    expect(result).toMatchObject({ status: "existing", word: { id: "word-1", hanzi: "我", tags: [] } });
    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  it("recusa pendência quando a palavra já existe ou já foi capturada", async () => {
    const existingWord = { id: "word-1", userId: 17, hanzi: "好" };
    mockedGetDb.mockResolvedValue({ select: vi.fn(() => chainWithLimit([existingWord])) } as any);
    const wordExists = await learningRouter.createCaller(context).pending.create({ hanzi: "好", pinyin: "hǎo", example: "你好", textTitle: "Texto" });
    expect(wordExists).toEqual({ status: "word-exists" });

    const existingPending = { id: "pending-1", userId: 17, hanzi: "你", pinyin: "nǐ", example: "你好", textId: null, textTitle: "Texto", createdAt: new Date() };
    mockedGetDb.mockResolvedValue({ select: vi.fn().mockReturnValueOnce(chainWithLimit([])).mockReturnValueOnce(chainWithLimit([existingPending])) } as any);
    const pendingExists = await learningRouter.createCaller(context).pending.create({ hanzi: "你", pinyin: "nǐ", example: "你好", textTitle: "Texto" });
    expect(pendingExists).toMatchObject({ status: "pending-exists", pending: { id: "pending-1", hanzi: "你" } });
  });

  it("guarda uma tradução por sentença ao criar um texto", async () => {
    const values = vi.fn().mockResolvedValue(undefined);
    mockedGetDb.mockResolvedValue({ insert: vi.fn(() => ({ values })) } as any);
    const result = await learningRouter.createCaller(context).text.create({ title: "Rotina", original: "我起床。", pinyin: "Wǒ qǐchuáng.", translation: "Eu acordo.", translationSegments: ["Eu acordo."], tags: ["hsk1"] });
    expect(result).toMatchObject({ title: "Rotina", tags: ["hsk1"] });
    expect(values).toHaveBeenCalledWith(expect.objectContaining({ translationSegments: '["Eu acordo."]', tags: '["hsk1"]', userId: 17 }));
  });

  it("divide automaticamente uma tradução integral quando a pontuação coincide com o original", async () => {
    const values = vi.fn().mockResolvedValue(undefined);
    mockedGetDb.mockResolvedValue({ insert: vi.fn(() => ({ values })) } as any);
    const result = await learningRouter.createCaller(context).text.create({ title: "Rotina", original: "我起床。你学习。", pinyin: "", translation: "Eu acordo. Você estuda.", translationSegments: [], tags: [] });
    expect(result).toMatchObject({ autoSegmented: true, translationSegments: ["Eu acordo.", "Você estuda."] });
    expect(values).toHaveBeenCalledWith(expect.objectContaining({ translationSegments: '["Eu acordo.","Você estuda."]' }));
  });

  it("preserva o fallback integral quando a tradução e o original não têm a mesma quantidade de sentenças", async () => {
    const values = vi.fn().mockResolvedValue(undefined);
    mockedGetDb.mockResolvedValue({ insert: vi.fn(() => ({ values })) } as any);
    const result = await learningRouter.createCaller(context).text.create({ title: "Rotina", original: "我起床。你学习。", pinyin: "", translation: "Eu acordo e você estuda.", translationSegments: [], tags: [] });
    expect(result).toMatchObject({ autoSegmented: false, translationSegments: [] });
    expect(values).toHaveBeenCalledWith(expect.objectContaining({ translationSegments: "[]" }));
  });

  it("refaz automaticamente os segmentos ao editar uma tradução integral", async () => {
    const where = vi.fn().mockResolvedValue(undefined);
    const set = vi.fn(() => ({ where }));
    mockedGetDb.mockResolvedValue({ update: vi.fn(() => ({ set })) } as any);
    const result = await learningRouter.createCaller(context).text.update({ id: "text-1", title: "Rotina", original: "我起床。你学习。", pinyin: "", translation: "Eu acordo. Você estuda.", translationSegments: [], tags: [] });
    expect(result).toMatchObject({ autoSegmented: true, translationSegments: ["Eu acordo.", "Você estuda."] });
    expect(set).toHaveBeenCalledWith(expect.objectContaining({ translationSegments: '["Eu acordo.","Você estuda."]' }));
  });

  it("marca e desmarca a conclusão de um texto sem apagar sua leitura", async () => {
    const where = vi.fn().mockResolvedValue(undefined);
    const set = vi.fn(() => ({ where }));
    mockedGetDb.mockResolvedValue({ update: vi.fn(() => ({ set })) } as any);
    const caller = learningRouter.createCaller(context);
    const completed = await caller.text.setCompletion({ id: "text-1", completed: true });
    const reopened = await caller.text.setCompletion({ id: "text-1", completed: false });
    expect(completed).toMatchObject({ completed: true });
    expect(reopened).toMatchObject({ completed: false, completedAt: null });
    expect(set).toHaveBeenNthCalledWith(1, expect.objectContaining({ readingStatus: "completed", completedAt: expect.any(Date) }));
    expect(set).toHaveBeenNthCalledWith(2, expect.objectContaining({ readingStatus: "in-progress", completedAt: null }));
  });

  it("atualiza caixa, data e métricas ao avaliar uma palavra", async () => {
    const dueWord = { id: "word-1", userId: 17, box: 3, lastReviewedAt: new Date("2026-08-01T00:00:00Z"), nextReviewAt: new Date("2026-08-06T00:00:00Z") };
    const account = { lastReviewDate: "", streakCount: 0, totalReviews: 4, reviewsToday: 0, reviewsThisWeek: 0 };
    const updateWhere = vi.fn().mockResolvedValue(undefined);
    const reviewValues = vi.fn().mockResolvedValue(undefined);
    const transaction = vi.fn(async callback => callback({ update: vi.fn(() => ({ set: vi.fn(() => ({ where: updateWhere })) })), insert: vi.fn(() => ({ values: reviewValues })) }));
    const badgeValues = vi.fn().mockResolvedValue(undefined);
    mockedGetDb.mockResolvedValue({ select: vi.fn().mockReturnValueOnce(chainWithLimit([dueWord])).mockReturnValueOnce(chainWithLimit([account])).mockReturnValueOnce({ from: vi.fn(() => ({ where: vi.fn().mockResolvedValue([]) })) }), insert: vi.fn(() => ({ values: badgeValues })), transaction } as any);
    const result = await learningRouter.createCaller(context).review.rate({ wordId: "word-1", rating: "easy" });
    expect(result).toMatchObject({ wordId: "word-1", box: 4, totalReviews: 5, reviewsToday: 1, reviewsThisWeek: 1, streakCount: 1 });
    expect(reviewValues).toHaveBeenCalledWith(expect.objectContaining({ wordId: "word-1", previousBox: 3, nextBox: 4, rating: "easy" }));
    expect(updateWhere).toHaveBeenCalledTimes(2);
  });
});
