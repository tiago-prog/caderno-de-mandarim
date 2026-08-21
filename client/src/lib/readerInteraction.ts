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

export function closePanelForSelection(): false {
  return false;
}
