import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const readerSource = fs.readFileSync(path.resolve(import.meta.dirname, "..", "pages", "Reader.tsx"), "utf8");

describe("contratos de contexto e acessibilidade do leitor", () => {
  it("mantém uma palavra ativa vinculada ao painel contextual", () => {
    expect(readerSource).toContain("const [activeWordId, setActiveWordId]");
    expect(readerSource).toContain("setActiveWordId(knownWord.id)");
    expect(readerSource).toContain("reader-word-row ${activeWordId === word.id ? \"active\" : \"\"}");
  });

  it("expõe o painel móvel como diálogo e preserva foco no ciclo modal", () => {
    expect(readerSource).toContain('role={panelOpen ? "dialog" : "region"}');
    expect(readerSource).toContain("aria-modal={panelOpen || undefined}");
    expect(readerSource).toContain('event.key !== "Tab"');
    expect(readerSource).toContain('event.key === "Escape"');
  });
});
