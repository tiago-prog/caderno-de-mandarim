export type ReaderSurfaceState = {
  capture: boolean;
  panelOpen: boolean;
};

export function toggleCaptureSurface(state: ReaderSurfaceState): ReaderSurfaceState {
  const capture = !state.capture;
  return { capture, panelOpen: capture ? false : state.panelOpen };
}

export function openPanelSurface(): ReaderSurfaceState {
  return { capture: false, panelOpen: true };
}

export function selectWordSurface(state: ReaderSurfaceState): ReaderSurfaceState {
  return { capture: state.capture, panelOpen: false };
}

export function contextualVocabulary<T extends { hanzi: string }>(words: T[], source?: string): T[] {
  if (!source) return [];
  return words.filter(word => source.includes(word.hanzi));
}

export const SELECTION_SHEET_CLOSE_DISTANCE = 88;
export const SELECTION_SHEET_FLING_DISTANCE = 34;
export const SELECTION_SHEET_FLING_VELOCITY = 0.6;

export function selectionSheetDragOffset(startY: number, currentY: number): number {
  return Math.max(0, currentY - startY);
}

export function shouldDismissSelectionSheet(offset: number, elapsedMs: number): boolean {
  const velocity = offset / Math.max(1, elapsedMs);
  return offset >= SELECTION_SHEET_CLOSE_DISTANCE || (offset >= SELECTION_SHEET_FLING_DISTANCE && velocity >= SELECTION_SHEET_FLING_VELOCITY);
}
