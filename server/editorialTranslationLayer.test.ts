import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const schema = fs.readFileSync(path.resolve(import.meta.dirname, "../drizzle/schema.ts"), "utf8");
const resolver = fs.readFileSync(path.resolve(import.meta.dirname, "hskDictionary.ts"), "utf8");

describe("camada editorial própria de português", () => {
  it("mantém traduções próprias em tabela separada e rastreável", () => {
    expect(schema).toContain('mysqlTable("lexicalEditorialTranslations"');
    expect(schema).toContain('sourceDefinitionHash');
    expect(schema).toContain('sourceName');
    expect(schema).toContain('status: mysqlEnum("status", ["draft", "reviewed"])');
  });

  it("prioriza PT-BR editorial no carregamento sem substituir a definição original", () => {
    expect(resolver).toContain("db.select().from(lexicalEditorialTranslations)");
    expect(resolver).toContain("const editorialMeanings = editorial ? parse<string[]>(editorial.meanings, []) : []");
    expect(resolver).toContain("meaningsEn: parse<string[]>(row.meaningsEn, [])");
    expect(resolver).toContain("meaningsPtBr: editorialMeanings.length ? editorialMeanings : parse<string[]>(row.meaningsPtBr, [])");
  });
});
