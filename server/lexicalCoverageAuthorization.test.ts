import { describe, expect, it } from "vitest";
import { lexicalCoverageRouter } from "./lexicalCoverage";

describe("autorização da fila de cobertura lexical", () => {
  it("bloqueia a consulta de sugestões por um usuário sem papel administrativo", async () => {
    const caller = lexicalCoverageRouter.createCaller({ user: { id: 9, role: "user" } } as any);
    await expect(caller.list({ status: "detected", limit: 10 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.search({ query: "们" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.saveEditorial({ candidateId: "cc20-exemplo", meaningsPtBr: ["exemplo"], sourceName: "teste" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.createSupplement({ simplified: "们", traditional: "們", pinyin: "men", pinyinNumbered: "men5", meaningsPtBr: ["sufixo plural"], meaningsEn: ["plural suffix"], partOfSpeechPtBr: ["sufixo"], category: "suffix", sourceName: "teste" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.supplementDetail({ supplementId: "supplement-id" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.updateSupplement({ supplementId: "supplement-id", traditional: "們", pinyin: "men", pinyinNumbered: "men5", meaningsPtBr: ["sufixo plural"], meaningsEn: ["plural suffix"], partOfSpeechPtBr: ["sufixo"], category: "suffix", sourceName: "teste" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
