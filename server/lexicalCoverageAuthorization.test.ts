import { describe, expect, it } from "vitest";
import { lexicalCoverageRouter } from "./lexicalCoverage";

describe("autorização da fila de cobertura lexical", () => {
  it("bloqueia a consulta de sugestões por um usuário sem papel administrativo", async () => {
    const caller = lexicalCoverageRouter.createCaller({ user: { id: 9, role: "user" } } as any);
    await expect(caller.list({ status: "detected", limit: 10 })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
