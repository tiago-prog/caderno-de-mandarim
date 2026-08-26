import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const foundation = fs.readFileSync(path.resolve(import.meta.dirname, "..", "scroll-foundation.css"), "utf8");
const words = fs.readFileSync(path.resolve(import.meta.dirname, "..", "pages", "Words.tsx"), "utf8");
const texts = fs.readFileSync(path.resolve(import.meta.dirname, "..", "pages", "Texts.tsx"), "utf8");
const accountStyles = fs.readFileSync(path.resolve(import.meta.dirname, "..", "index.css"), "utf8");
const readerDesktopViewport = fs.readFileSync(path.resolve(import.meta.dirname, "..", "components", "reader", "readerDesktopViewport.css"), "utf8");

describe("fundação de camadas e scroll", () => {
  it("define uma escala semântica única acima da navegação para as superfícies modais", () => {
    expect(foundation).toContain("--layer-navigation: 30");
    expect(foundation).toContain("--layer-overlay: 100");
    expect(foundation).toContain("--layer-sheet: 110");
    expect(foundation).toContain("--layer-dialog: 120");
    expect(foundation).toContain("--layer-toast: 130");
    expect(foundation).toContain("[data-slot=\"sheet-overlay\"]");
    expect(foundation).toContain("z-index: var(--layer-overlay) !important");
    expect(foundation).toContain("[data-slot=\"sheet-content\"]");
    expect(foundation).toContain("z-index: var(--layer-sheet) !important");
    expect(foundation).toContain("z-index: var(--layer-dialog) !important");
    expect(foundation).toContain("--manual-overlay-height");
    expect(foundation).toContain("touch-action: pan-y");
    expect(accountStyles).not.toContain(".account-logout-dialog{z-index:70!important");
    expect(accountStyles).not.toContain(".account-logout-dialog [data-slot=\"alert-dialog-overlay\"]{z-index:70!important}");
  });

  it("mantém os dois formulários no contrato portalizado, sem lock manual concorrente", () => {
    expect(words).not.toContain("useDocumentScrollLock(showForm)");
    expect(texts).not.toContain("useDocumentScrollLock(showForm)");
    expect(words).toContain("<Dialog open={showForm}");
    expect(words).toContain("word-form-dialog-scroll");
    expect(texts).toContain("<Dialog open={showForm}");
    expect(texts).toContain("text-form-dialog-scroll");
  });

  it("mantém o chrome e o painel do leitor no viewport desktop enquanto somente as superfícies internas rolam", () => {
    expect(readerDesktopViewport).toContain("@media (min-width: 768px)");
    expect(readerDesktopViewport).toContain(".reader-next-shell");
    expect(readerDesktopViewport).toContain("height: 100dvh");
    expect(readerDesktopViewport).toContain("overflow: hidden");
    expect(readerDesktopViewport).toContain(".reader-next-document-scroll,");
    expect(readerDesktopViewport).toContain(".reader-next-context-scroll");
    expect(readerDesktopViewport).toContain("height: 100%");
  });
});
