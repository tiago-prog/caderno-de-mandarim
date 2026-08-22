import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function source(page: string) {
  return fs.readFileSync(path.resolve(import.meta.dirname, "..", "pages", `${page}.tsx`), "utf8");
}

describe("estados dos modelos de leitura", () => {
  it("mantém carregamento, erro e recuperação em todas as telas migradas", () => {
    ["Home", "Texts", "Words", "Review", "Reader"].forEach(page => {
      const pageSource = source(page);
      expect(pageSource).toContain("isError");
      expect(pageSource).toContain("Tentar novamente");
      expect(pageSource).toContain("refetch");
    });
  });

  it("liga cada tela ao seu contrato de leitura específico", () => {
    expect(source("Home")).toContain("learning.read.dashboard.useQuery");
    expect(source("Texts")).toContain("learning.read.texts.useQuery");
    expect(source("Words")).toContain("learning.read.words.useQuery");
    expect(source("Review")).toContain("learning.read.review.useQuery");
    expect(source("Reader")).toContain("learning.read.reader.useQuery");
  });
});
