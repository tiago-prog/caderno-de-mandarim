import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const readerSource = fs.readFileSync(path.resolve(import.meta.dirname, "..", "pages", "Reader.tsx"), "utf8");
const reviewSource = fs.readFileSync(path.resolve(import.meta.dirname, "..", "pages", "Review.tsx"), "utf8");
const textsSource = fs.readFileSync(path.resolve(import.meta.dirname, "..", "pages", "Texts.tsx"), "utf8");
const wordsSource = fs.readFileSync(path.resolve(import.meta.dirname, "..", "pages", "Words.tsx"), "utf8");

describe("regressão dos fluxos após otimização de rotas", () => {
  it("carrega todos os módulos que agora são entregues sob demanda", async () => {
    const modules = await Promise.all([
      import("../pages/Reader"),
      import("../pages/Review"),
      import("../pages/Texts"),
      import("../pages/Words"),
    ]);

    modules.forEach(module => expect(typeof module.default).toBe("function"));
  });

  it("preserva os gatilhos críticos de leitura, captura, cadastro e revisão", () => {
    expect(readerSource).toContain("createPending.mutate");
    expect(readerSource).toContain("createWord.mutate");
    expect(readerSource).toContain("setCompletion.mutate");
    expect(reviewSource).toContain("rate.mutate");
    expect(textsSource).toContain("create.mutate(input)");
    expect(wordsSource).toContain("create.mutate(input)");
  });
});
