import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const reader = fs.readFileSync(path.resolve(import.meta.dirname, "..", "pages", "Reader.tsx"), "utf8");
const router = fs.readFileSync(path.resolve(import.meta.dirname, "..", "..", "..", "server", "routers", "dictionary.ts"), "utf8");
const card = fs.readFileSync(path.resolve(import.meta.dirname, "..", "components", "reader", "MiniPlecoCard.tsx"), "utf8");

describe("fluxo de consulta do mini Pleco no leitor", () => {
  it("mantém a consulta da Base Curada separada da captura manual", () => {
    expect(reader).toContain("trpc.dictionary.segment.useQuery");
    expect(reader).toContain("lookupSelectionInDictionary");
    expect(reader).toContain("dispatch({ type: \"clear-selection\" })");
  });

  it("adiciona a palavra com o token contextual, o id do dicionário e a frase de origem", () => {
    expect(reader).toContain("senseId: token.senseId");
    expect(reader).toContain("pinyinDisplay: token.pinyinDisplay");
    expect(reader).toContain("confidence: token.confidence");
    expect(reader).toContain("sourceSentence: lines[context.line]");
    expect(router).toContain("sourceTextId: ownedText.id");
    expect(router).toContain("sourceSentence: input.sourceSentence");
    expect(router).toContain("dictionarySenseId: input.senseId");
  });

  it("expõe português, referência inglesa, Base Curada condicional e a indicação de tradução em revisão", () => {
    expect(card).toContain("PORTUGUÊS");
    expect(card).toContain("Referência original em inglês");
    expect(card).toContain("Tradução editorial em revisão.");
    expect(card).toContain('DICIONÁRIO · ${entry.hsk!.system.toLocaleUpperCase("pt-BR")}');
    expect(card).toContain("DICIONÁRIO · COMPLEMENTO");
  });
});
