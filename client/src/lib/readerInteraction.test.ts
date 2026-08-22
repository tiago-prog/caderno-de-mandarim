import { describe, expect, it } from "vitest";
import { contextualVocabulary, openPanelSurface, selectWordSurface, toggleCaptureSurface } from "./readerInteraction";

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
});
