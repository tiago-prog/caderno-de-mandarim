import { describe, expect, it } from "vitest";
import { createAdaptivePinyinSupport, isPinyinVisible } from "./pinyinMode";

const word = (id: string, hanzi: string, box: number) => ({ id, hanzi, pinyin: "", meaning: "", notes: "", tags: [], box, nextReviewAt: new Date(), lastReviewedAt: null, createdAt: new Date(), updatedAt: new Date() });

describe("modo de pinyin adaptativo", () => {
  it("mantém apoio para caracteres novos e para toda palavra composta em aprendizagem", () => {
    const support = createAdaptivePinyinSupport([word("word-1", "你好", 2), word("word-2", "学", 4)]);
    expect(isPinyinVisible("adaptive", "你", support)).toBe(true);
    expect(isPinyinVisible("adaptive", "好", support)).toBe(true);
    expect(isPinyinVisible("adaptive", "学", support)).toBe(false);
    expect(isPinyinVisible("adaptive", "中", support)).toBe(true);
  });

  it("preserva sempre e sob demanda como escolhas explícitas do estudante", () => {
    const support = createAdaptivePinyinSupport([word("word-1", "学", 4)]);
    expect(isPinyinVisible("always", "学", support)).toBe(true);
    expect(isPinyinVisible("on-demand", "学", support)).toBe(false);
    expect(isPinyinVisible("on-demand", "学", support, new Set(["学"]))).toBe(true);
  });
});
