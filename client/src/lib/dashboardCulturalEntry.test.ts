import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const homeSource = fs.readFileSync(path.resolve(import.meta.dirname, "..", "pages", "Home.tsx"), "utf8");
const styles = fs.readFileSync(path.resolve(import.meta.dirname, "..", "index.css"), "utf8");

describe("entrada cultural do dashboard", () => {
  it("substitui a saudação genérica por um pórtico de identidade do caderno", () => {
    expect(homeSource).toContain("温故而知新");
    expect(homeSource).toContain("Rever o que já se sabe abre caminho para o novo.");
    expect(homeSource).toContain('className="dashboard-crest"');
    expect(homeSource).not.toContain('title="Bom estudo."');
  });

  it("mantém uma ação diária baseada no estado real de revisão e leitura", () => {
    expect(homeSource).toContain("const dailyTitle = due ?");
    expect(homeSource).toContain('navigate(due ? "/review" : currentText ? `/reader/${currentText.id}` : "/texts")');
  });

  it("mantém a assinatura cultural visível na composição móvel", () => {
    expect(styles).toContain(".dashboard-preamble");
    expect(styles).toContain("@media(max-width:720px){.dashboard-page");
    expect(styles).toContain(".dashboard-preamble{grid-template-columns:1fr");
    expect(styles).toContain("@media(min-width:721px) and (max-width:960px){.dashboard-preamble{grid-template-columns:1fr");
  });
});
