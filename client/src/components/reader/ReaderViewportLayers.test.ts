import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const source = fs.readFileSync(path.resolve(import.meta.dirname, "ReaderViewportLayers.tsx"), "utf8");
const readerSource = fs.readFileSync(path.resolve(import.meta.dirname, "..", "..", "pages", "Reader.tsx"), "utf8");

describe("ReaderViewportLayers", () => {
  it("usa sheets portalizadas distintas para painel e seleção", () => {
    expect(source).toContain("<Sheet open={panelOpen}");
    expect(source).toContain("<Sheet open={selectionOpen}");
    expect(source).toContain('className="reader-next-panel-sheet"');
    expect(source).toContain('className="reader-next-selection-sheet"');
  });

  it("mantém a superfície de seleção fora da árvore rolável do documento", () => {
    expect(readerSource).toContain("<ReaderViewportLayers");
    expect(readerSource).toContain('selectionOpen={mobile && machine.surface.kind === "selection"}');
    expect(readerSource).toContain('className="reader-next-selection-popover"');
    expect(readerSource).not.toContain("selection-popup");
  });

  it("preserva o gesto de arrastar no frame portalizado", () => {
    expect(source).toContain("shouldDismissSelectionSheet");
    expect(source).toContain("reader-next-selection-grab");
    expect(source).toContain("onPointerUp={endSelectionDrag}");
  });
});
