import { describe, expect, it } from "vitest";
import { contextualVocabulary, openPanelSurface, selectWordSurface, selectionSheetDragOffset, shouldDismissSelectionSheet, toggleCaptureSurface } from "./readerInteraction";

describe("transições de superfície do leitor", () => {
  it("fecha o painel ao ativar a captura", () => {
    expect(toggleCaptureSurface({ capture: false, panelOpen: true })).toEqual({ capture: true, panelOpen: false });
  });

  it("não reabre o painel quando a captura é cancelada", () => {
    expect(toggleCaptureSurface({ capture: true, panelOpen: false })).toEqual({ capture: false, panelOpen: false });
  });

  it("sai da captura antes de abrir o painel de leitura", () => {
    expect(openPanelSurface()).toEqual({ capture: false, panelOpen: true });
  });

  it("fecha o painel antes de apresentar as ações de uma seleção", () => {
    expect(selectWordSurface({ capture: true, panelOpen: true })).toEqual({ capture: true, panelOpen: false });
  });

  it("limita o vocabulário ao texto ou à sentença contextual", () => {
    const words = [{ hanzi: "你好" }, { hanzi: "学生" }, { hanzi: "中国" }];
    expect(contextualVocabulary(words, "你好，我是学生。")).toEqual([{ hanzi: "你好" }, { hanzi: "学生" }]);
    expect(contextualVocabulary(words, "")).toEqual([]);
  });

  it("fecha a selection sheet por arrasto longo ou gesto rápido para baixo", () => {
    expect(selectionSheetDragOffset(200, 160)).toBe(0);
    expect(selectionSheetDragOffset(200, 268)).toBe(68);
    expect(shouldDismissSelectionSheet(87, 400)).toBe(false);
    expect(shouldDismissSelectionSheet(88, 400)).toBe(true);
    expect(shouldDismissSelectionSheet(42, 50)).toBe(true);
  });
});
