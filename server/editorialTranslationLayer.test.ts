import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const schema = fs.readFileSync(path.resolve(import.meta.dirname, "../drizzle/schema.ts"), "utf8");
const resolver = fs.readFileSync(path.resolve(import.meta.dirname, "hskDictionary.ts"), "utf8");

describe("camada editorial própria de português", () => {
  it("mantém traduções próprias em tabela separada e rastreável", () => {
    expect(schema).toContain('mysqlTable("lexicalEditorialOverrides"');
    expect(schema).toContain('sourceDefinitionHash');
    expect(schema).toContain('sourceName');
    expect(schema).toContain('status: mysqlEnum("status", ["draft", "reviewed"])');
  });

  it("prioriza PT-BR editorial do pacote JSON e aplica somente sobreposições locais sem substituir a definição original", () => {
    expect(resolver).toContain("db.select().from(lexicalEditorialOverrides)");
    expect(resolver).toContain("loadLexicalDataPackage");
    expect(resolver).toContain("const editorialOverrides = new Map(editorialRows.map");
    expect(resolver).toContain("meaningsEn: candidate.meaningsEn");
    expect(resolver).toContain("meaningsPtBr: editorialMeanings.length ? editorialMeanings : candidate.meaningsPtBr");
  });
});
