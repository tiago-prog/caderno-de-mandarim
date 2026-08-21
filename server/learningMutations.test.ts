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
    mockedGetDb.mockResolvedValue({ insert: vi.fn(() => ({ values })) } as any);
    const caller = learningRouter.createCaller(context);
    const created = await caller.word.create({ hanzi: "学习", pinyin: "xuéxí", meaning: "estudar", notes: "verbo", tags: ["hsk1", "verbos"] });
    expect(created).toMatchObject({ hanzi: "学习", tags: ["hsk1", "verbos"], box: 1 });
    expect(values).toHaveBeenCalledWith(expect.objectContaining({ hanzi: "学习", tags: '["hsk1","verbos"]', userId: 17 }));
  });

  it("guarda uma tradução por sentença ao criar um texto", async () => {
    const values = vi.fn().mockResolvedValue(undefined);
    mockedGetDb.mockResolvedValue({ insert: vi.fn(() => ({ values })) } as any);
    const result = await learningRouter.createCaller(context).text.create({ title: "Rotina", original: "我起床。", pinyin: "Wǒ qǐchuáng.", translation: "Eu acordo.", translationSegments: ["Eu acordo."], tags: ["hsk1"] });
    expect(result).toMatchObject({ title: "Rotina", tags: ["hsk1"] });
    expect(values).toHaveBeenCalledWith(expect.objectContaining({ translationSegments: '["Eu acordo."]', tags: '["hsk1"]', userId: 17 }));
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
    mockedGetDb.mockResolvedValue({ select: vi.fn().mockReturnValueOnce(chainWithLimit([dueWord])).mockReturnValueOnce(chainWithLimit([account])), transaction } as any);
    const result = await learningRouter.createCaller(context).review.rate({ wordId: "word-1", rating: "easy" });
    expect(result).toMatchObject({ wordId: "word-1", box: 4, totalReviews: 5, reviewsToday: 1, reviewsThisWeek: 1, streakCount: 1 });
    expect(reviewValues).toHaveBeenCalledWith(expect.objectContaining({ wordId: "word-1", previousBox: 3, nextBox: 4, rating: "easy" }));
    expect(updateWhere).toHaveBeenCalledTimes(2);
  });
});
