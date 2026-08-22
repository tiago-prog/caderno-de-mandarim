import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function page(name: string) {
  return fs.readFileSync(path.resolve(import.meta.dirname, "..", "pages", `${name}.tsx`), "utf8");
}

describe("atualizações de cache dirigidas", () => {
  it("mantém mutações de Textos, Palavras e Revisão fora do bootstrap global", () => {
    ["Texts", "Words", "Review"].forEach(name => expect(page(name)).not.toContain("utils.learning.bootstrap.invalidate()"));
    expect(page("Texts")).toContain("utils.learning.read.texts.invalidate()");
    expect(page("Words")).toContain("utils.learning.read.words.invalidate()");
    expect(page("Review")).toContain("utils.learning.read.review.invalidate()");
  });

  it("atualiza a captura otimista no leitor atual e limita o refetch ao contexto afetado", () => {
    const reader = page("Reader");
    expect(reader).toContain("utils.learning.read.reader.setData({ id }");
    expect(reader).toContain("utils.learning.read.reader.invalidate({ id })");
    expect(reader).not.toContain("utils.learning.bootstrap.invalidate()");
  });
});
