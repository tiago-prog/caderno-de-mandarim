import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const stylesheet = fs.readFileSync(path.resolve(import.meta.dirname, "..", "index.css"), "utf8");

describe("contrato do painel lateral móvel", () => {
  it("posiciona a bottom sheet acima do backdrop e limita sua altura", () => {
    expect(stylesheet).toContain("--z-reader-panel:81");
    expect(stylesheet).toContain(".reader-shell .reader-panel{z-index:var(--z-reader-panel);top:auto;right:0;bottom:0;left:0;width:100%;height:min(74dvh,640px)");
  });

  it("usa deslocamento vertical e rolagem independente para o conteúdo", () => {
    expect(stylesheet).toContain("transform:translateY(104%)");
    expect(stylesheet).toContain(".reader-panel-scroll{height:calc(100% - 104px)");
    expect(stylesheet).toContain("overscroll-behavior:contain");
  });

  it("mantém backdrop abaixo do painel e da barra de leitura", () => {
    expect(stylesheet).toContain("--z-reader-backdrop:80");
    expect(stylesheet).toContain(".reader-panel-backdrop{position:fixed;z-index:var(--z-reader-backdrop);top:58px;right:0;bottom:0;left:0");
  });

  it("mantém um puxador de toque e transição de deslocamento na selection sheet", () => {
    expect(stylesheet).toContain(".selection-sheet{transform:translate3d(0,var(--selection-sheet-drag,0px),0)");
    expect(stylesheet).toContain(".selection-sheet-grab{display:grid;place-items:center;height:28px");
    expect(stylesheet).toContain("touch-action:none");
  });

  it("aplica uma linguagem de rolagem consistente à leitura e ao painel", () => {
    expect(stylesheet).toContain(".reader-scroll,.reader-panel-scroll{overscroll-behavior:contain;scrollbar-color:rgba(200,101,74,.62) transparent;scrollbar-width:thin}");
    expect(stylesheet).toContain(".reader-scroll::-webkit-scrollbar,.reader-panel-scroll::-webkit-scrollbar{width:12px;height:12px}");
    expect(stylesheet).toContain("@media(hover:none) and (pointer:coarse)");
    expect(stylesheet).toContain(".reader-panel-scroll{overflow-x:hidden;overflow-y:auto}");
    expect(stylesheet).toContain(".selection-sheet{max-height:calc(100dvh - 12px);overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain");
  });
});
