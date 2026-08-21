import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const stylesheet = fs.readFileSync(path.resolve(import.meta.dirname, "..", "index.css"), "utf8");

describe("contrato do painel lateral móvel", () => {
  it("posiciona o painel abaixo da barra de leitura e limita sua largura", () => {
    expect(stylesheet).toContain(".reader-panel{z-index:86;top:58px;bottom:0;left:auto;width:min(84vw,336px);height:calc(100dvh - 58px)");
  });

  it("usa deslocamento horizontal e rolagem independente para o conteúdo", () => {
    expect(stylesheet).toContain("transform:translateX(104%)");
    expect(stylesheet).toContain(".reader-panel-scroll{height:calc(100dvh - 170px)");
    expect(stylesheet).toContain("overscroll-behavior:contain");
  });

  it("mantém backdrop abaixo do painel e da barra de leitura", () => {
    expect(stylesheet).toContain(".reader-panel-backdrop{position:fixed;z-index:85;top:58px;right:0;bottom:0;left:0");
  });
});
