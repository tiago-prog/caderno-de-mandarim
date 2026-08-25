import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const source = fs.readFileSync(path.resolve(import.meta.dirname, "..", "pages", "Texts.tsx"), "utf8");
const styles = fs.readFileSync(path.resolve(import.meta.dirname, "..", "scroll-foundation.css"), "utf8");

describe("diálogo de Texto", () => {
  it("portaliza o formulário e mantém o cabeçalho, a rolagem e o rodapé em regiões distintas", () => {
    expect(source).toContain('import { Dialog, DialogContent, DialogDescription, DialogTitle }');
    expect(source).toContain('className="text-form-dialog"');
    expect(source).toContain('className="text-form-dialog-scroll"');
    expect(source).toContain('className="text-form-dialog-footer"');
  });

  it("usa altura dinâmica e rolagem interna para o teclado mobile", () => {
    expect(styles).toContain("height: min(calc(100dvh - 24px), 820px)");
    expect(styles).toContain("height: calc(100dvh - 16px)");
    expect(styles).toContain("overflow-y: auto");
    expect(styles).toContain("overscroll-behavior: contain");
  });

  it("prioriza a tradução integral e mantém o detalhamento por sentença como opção", () => {
    expect(source).toContain("Tradução do texto");
    expect(source).toContain("O sistema divide automaticamente quando as sentenças coincidem.");
    expect(source).toContain("Detalhar tradução por sentença");
    expect(source).toContain("Preparar sentenças");
    expect(source).toContain("tradução dividida em");
  });
});
