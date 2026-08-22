import { describe, expect, it } from "vitest";
import { createTrpcTiming, trpcPathFromRequest } from "./clientPerformance";

describe("telemetria de chamadas tRPC", () => {
  it("remove parâmetros de consulta e conteúdo do rótulo de rota", () => {
    expect(trpcPathFromRequest("/api/trpc/learning.bootstrap?input=conteudo-nao-deve-ser-registrado")).toBe("learning.bootstrap");
    expect(trpcPathFromRequest("/api/trpc/learning.review.due?batch=1")).toBe("learning.review.due");
  });

  it("normaliza duração e usa tamanho apenas quando o cabeçalho é numérico", () => {
    expect(createTrpcTiming("learning.bootstrap", 100, 200, "512", 143)).toEqual({ kind: "trpc", path: "learning.bootstrap", durationMs: 43, status: 200, bytes: 512 });
    expect(createTrpcTiming("learning.bootstrap", 100, 0, null, 95).bytes).toBeNull();
  });
});
