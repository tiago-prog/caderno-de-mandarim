import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const source = fs.readFileSync(path.resolve(import.meta.dirname, "..", "pages", "Words.tsx"), "utf8");
const styles = fs.readFileSync(path.resolve(import.meta.dirname, "..", "scroll-foundation.css"), "utf8");

describe("diálogo de Palavra", () => {
  it("portaliza o formulário e separa cabeçalho, rolagem e rodapé", () => {
    expect(source).toContain('import { Dialog, DialogContent, DialogDescription, DialogTitle }');
    expect(source).not.toContain("useDocumentScrollLock");
    expect(source).toContain('className="word-form-dialog"');
    expect(source).toContain('className="word-form-dialog-scroll"');
    expect(source).toContain('className="word-form-dialog-footer"');
  });

  it("limita a superfície pela viewport dinâmica e mantém somente a área interna rolável", () => {
    expect(styles).toContain("height: min(calc(100dvh - 24px), 660px)");
    expect(styles).toContain(".word-form-dialog-scroll {");
    expect(styles).toContain("overscroll-behavior: contain");
    expect(styles).toContain("height: calc(100dvh - 16px)");
  });
});
