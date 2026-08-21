import { describe, expect, it } from "vitest";
import { closePanelForSelection, openPanelSurface, toggleCaptureSurface } from "./readerInteraction";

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
    expect(closePanelForSelection()).toBe(false);
  });
});
