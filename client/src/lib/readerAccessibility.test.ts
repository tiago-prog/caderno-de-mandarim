import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const readerSource = fs.readFileSync(path.resolve(import.meta.dirname, "..", "pages", "Reader.tsx"), "utf8");
const contextPanelSource = fs.readFileSync(path.resolve(import.meta.dirname, "..", "components", "reader", "ReaderContextPanel.tsx"), "utf8");
const viewportLayersSource = fs.readFileSync(path.resolve(import.meta.dirname, "..", "components", "reader", "ReaderViewportLayers.tsx"), "utf8");

describe("contratos de contexto e acessibilidade do leitor", () => {
  it("mantém uma palavra ativa vinculada ao painel contextual", () => {
    expect(readerSource).toContain("const [activeWordId, setActiveWordId]");
    expect(readerSource).toContain("setActiveWordId(known.id)");
    expect(contextPanelSource).toContain("reader-next-word ${activeWordId === word.id ? \"active\" : \"\"}");
  });

  it("renderiza superfícies móveis em sheets portalizadas", () => {
    expect(readerSource).toContain("ReaderViewportLayers");
    expect(readerSource).toContain("<Dialog open={machine.surface.kind === \"register\"}");
    expect(readerSource).toContain('role="status" aria-live="polite"');
    expect(viewportLayersSource).toContain("<Sheet open={panelOpen}");
    expect(viewportLayersSource).toContain("<SheetContent side=\"bottom\"");
    expect(viewportLayersSource).toContain("onSelectionOpenChange(false)");
  });

  it("usa popover ancorado para consulta lexical no desktop e mantém o diálogo apenas no mobile", () => {
    expect(readerSource).toContain('import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover"');
    expect(readerSource).toContain("const [dictionaryPopoverOpen, setDictionaryPopoverOpen]");
    expect(readerSource).toContain("anchor?.getBoundingClientRect()");
    expect(readerSource).toContain("{mobile && <Dialog open={dictionaryDialogOpen}");
    expect(readerSource).toContain("{!mobile && <Popover open={dictionaryPopoverOpen}");
    expect(readerSource).toContain('className="reader-next-dictionary-popover"');
  });

  it("substitui o sheet de ações da captura por popover ancorado somente no desktop", () => {
    expect(readerSource).toContain('selectionOpen={mobile && machine.surface.kind === "selection"}');
    expect(readerSource).toContain('className="reader-next-selection-popover"');
    expect(readerSource).toContain('const [selectionAnchor, setSelectionAnchor]');
    expect(readerSource).toContain('machine.capture && anchor) setSelectionAnchor(anchor.getBoundingClientRect())');
  });

  it("mantém uma única saída visual na faixa de captura", () => {
    expect(readerSource).toContain('className="reader-next-capture-hint" role="status"');
    expect(readerSource).not.toContain('aria-label="Cancelar captura"');
  });
});
