import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { selectionSheetDragOffset, shouldDismissSelectionSheet } from "@/lib/readerInteraction";
import { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode, useRef, useState } from "react";

type ViewportLayerProps = {
  panelOpen: boolean;
  selectionOpen: boolean;
  onPanelOpenChange: (open: boolean) => void;
  onSelectionOpenChange: (open: boolean) => void;
  panel: ReactNode;
  selection: ReactNode;
};

/**
 * Todas as superfícies móveis passam por SheetPortal, fora de qualquer ancestral
 * animado ou rolável do leitor. A migração do conteúdo ocorre em etapas posteriores.
 */
export function ReaderViewportLayers({ panelOpen, selectionOpen, onPanelOpenChange, onSelectionOpenChange, panel, selection }: ViewportLayerProps) {
  const [selectionDrag, setSelectionDrag] = useState(0);
  const [selectionDragging, setSelectionDragging] = useState(false);
  const dragStart = useRef<{ y: number; time: number } | null>(null);
  const resetSelectionDrag = () => { dragStart.current = null; setSelectionDragging(false); setSelectionDrag(0); };
  const beginSelectionDrag = (event: ReactPointerEvent<HTMLDivElement>) => { dragStart.current = { y: event.clientY, time: Date.now() }; setSelectionDragging(true); event.currentTarget.setPointerCapture(event.pointerId); };
  const moveSelectionDrag = (event: ReactPointerEvent<HTMLDivElement>) => { if (dragStart.current) setSelectionDrag(selectionSheetDragOffset(dragStart.current.y, event.clientY)); };
  const endSelectionDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = dragStart.current;
    if (!start) return;
    const offset = selectionSheetDragOffset(start.y, event.clientY);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    if (shouldDismissSelectionSheet(offset, Date.now() - start.time)) { resetSelectionDrag(); onSelectionOpenChange(false); }
    else resetSelectionDrag();
  };
  return <>
    <Sheet open={panelOpen} onOpenChange={onPanelOpenChange}>
      <SheetContent side="bottom" className="reader-next-panel-sheet" aria-describedby="reader-next-panel-description">
        <SheetTitle className="sr-only">Painel de leitura</SheetTitle>
        <SheetDescription id="reader-next-panel-description" className="sr-only">Tradução, progresso e ajustes de leitura.</SheetDescription>
        {panel}
      </SheetContent>
    </Sheet>
    <Sheet open={selectionOpen} onOpenChange={onSelectionOpenChange}>
      <SheetContent side="bottom" className="reader-next-selection-sheet" aria-describedby="reader-next-selection-description">
        <SheetTitle className="sr-only">Ações da seleção</SheetTitle>
        <SheetDescription id="reader-next-selection-description" className="sr-only">Ações disponíveis para o trecho chinês selecionado.</SheetDescription>
        <div className={`reader-next-selection-frame ${selectionDragging ? "dragging" : ""}`} style={{ "--reader-next-selection-drag": `${selectionDrag}px` } as CSSProperties}>
          <div className="reader-next-selection-grab" aria-hidden="true" onPointerDown={beginSelectionDrag} onPointerMove={moveSelectionDrag} onPointerUp={endSelectionDrag} onPointerCancel={resetSelectionDrag}><i /></div>
          {selection}
        </div>
      </SheetContent>
    </Sheet>
  </>;
}
