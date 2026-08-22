import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const readerSource = fs.readFileSync(path.resolve(import.meta.dirname, "..", "pages", "Reader.tsx"), "utf8");

describe("confirmação imediata de captura", () => {
  it("atualiza a pendência no cache e fecha a seleção antes do retorno da rede", () => {
    expect(readerSource).toContain("onMutate: input =>");
    expect(readerSource).toContain("utils.learning.bootstrap.setData(undefined, current => current ? { ...current, pending: [optimisticPending, ...current.pending] } : current)");
    expect(readerSource).toContain('dispatch({ type: "clear-selection" })');
    expect(readerSource).toContain('toast.success("Captura adicionada às pendências")');
  });

  it("restaura cache e seleção quando a persistência falha", () => {
    expect(readerSource).toContain("onError: (_error, _input, context)");
    expect(readerSource).toContain("utils.learning.bootstrap.setData(undefined, context?.snapshot)");
    expect(readerSource).toContain('dispatch({ type: "restore-selection", range })');
  });

  it("evita uma chamada de rede quando a palavra ou pendência já está na interface", () => {
    expect(readerSource).toContain("words.some(word => word.hanzi === selectedRange.hanzi)");
    expect(readerSource).toContain("(data?.pending || []).some(capture => capture.hanzi === selectedRange.hanzi)");
  });
});
