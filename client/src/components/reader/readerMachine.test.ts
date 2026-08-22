import { describe, expect, it } from "vitest";
import { initialReaderMachineState, readerMachineReducer } from "./readerMachine";

describe("readerMachineReducer", () => {
  it("mantém painel e captura mutuamente exclusivos", () => {
    const capturing = readerMachineReducer(initialReaderMachineState, { type: "toggle-capture" });
    expect(capturing.capture).toBe(true);
    const panel = readerMachineReducer(capturing, { type: "open-panel" });
    expect(panel.capture).toBe(false);
    expect(panel.surface).toEqual({ kind: "panel", tab: "translation" });
  });

  it("constrói uma seleção apenas após o segundo caractere da mesma sentença", () => {
    const capturing = readerMachineReducer(initialReaderMachineState, { type: "toggle-capture" });
    const anchored = readerMachineReducer(capturing, { type: "select-character", line: 0, index: 1, source: "大家好" });
    expect(anchored.anchor).toEqual({ line: 0, index: 1 });
    const selected = readerMachineReducer(anchored, { type: "select-character", line: 0, index: 2, source: "大家好" });
    expect(selected.surface).toEqual({ kind: "selection", range: { line: 0, start: 1, end: 2, hanzi: "家好" } });
  });

  it("preserva o intervalo ao abrir e cancelar o cadastro", () => {
    const selected = { ...initialReaderMachineState, surface: { kind: "selection" as const, range: { line: 0, start: 0, end: 0, hanzi: "我" } } };
    const registering = readerMachineReducer(selected, { type: "open-register" });
    expect(registering.surface.kind).toBe("register");
    expect(readerMachineReducer(registering, { type: "cancel-register" }).surface.kind).toBe("selection");
  });

  it("fecha a sheet de ações sem deixar captura ou âncora residuais", () => {
    const capturing = readerMachineReducer(initialReaderMachineState, { type: "toggle-capture" });
    const anchored = readerMachineReducer(capturing, { type: "select-character", line: 0, index: 0, source: "大家好" });
    const selected = readerMachineReducer(anchored, { type: "select-character", line: 0, index: 1, source: "大家好" });
    expect(selected.surface.kind).toBe("selection");
    const closed = readerMachineReducer(selected, { type: "clear-selection" });
    expect(closed.surface).toEqual({ kind: "none" });
    expect(closed.anchor).toBeNull();
    expect(closed.capture).toBe(true);
  });

  it("restaura a seleção quando a persistência otimista falha", () => {
    const restored = readerMachineReducer(initialReaderMachineState, { type: "restore-selection", range: { line: 2, start: 1, end: 2, hanzi: "学习" } });
    expect(restored.activeLine).toBe(2);
    expect(restored.surface).toEqual({ kind: "selection", range: { line: 2, start: 1, end: 2, hanzi: "学习" } });
  });
});
