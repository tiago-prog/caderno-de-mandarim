import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const componentSource = fs.readFileSync(path.resolve(import.meta.dirname, "VocabularyCard.tsx"), "utf8");
const wordsSource = fs.readFileSync(path.resolve(import.meta.dirname, "..", "pages", "Words.tsx"), "utf8");
const stylesSource = fs.readFileSync(path.resolve(import.meta.dirname, "..", "index.css"), "utf8");

describe("contrato da ficha de vocabulário", () => {
  it("mantém status e ações em uma faixa de controle exclusiva", () => {
    expect(componentSource).toContain('className="vocab-card-controls"');
    expect(componentSource).toContain('aria-label={`Status de estudo: ${statusLabel}`}');
    expect(componentSource).toContain('aria-label={`Ações para ${word.hanzi}`}');
  });

  it("preserva ações explícitas de edição e exclusão sem tornar o artigo clicável", () => {
    expect(componentSource).toContain('type="button" aria-label={`Editar ${word.hanzi}`}');
    expect(componentSource).toContain('type="button" aria-label={`Excluir ${word.hanzi}`}');
    expect(componentSource).not.toContain("<article className=\"vocab-card vocab-card--managed\" onClick");
  });

  it("isola camadas internas do card e preserva a integração com as mutações da página", () => {
    expect(stylesSource).toContain(".vocab-card--managed{position:relative;z-index:0;isolation:isolate;");
    expect(stylesSource).toContain(".vocab-card--managed .vocab-card-actions{position:static;");
    expect(wordsSource).toContain("<VocabularyCard key={word.id} word={word} onEdit={openEdit} onRemove={requestRemoval} />");
  });
});
