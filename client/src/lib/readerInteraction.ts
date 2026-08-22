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
