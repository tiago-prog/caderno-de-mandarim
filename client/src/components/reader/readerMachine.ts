export type ReaderTab = "translation" | "dictionary" | "progress" | "settings";

export type SelectionRange = {
  line: number;
  start: number;
  end: number;
  hanzi: string;
};

export type ReaderSurface =
  | { kind: "none" }
  | { kind: "panel"; tab: ReaderTab }
  | { kind: "selection"; range: SelectionRange }
  | { kind: "register"; range: SelectionRange };

export type ReaderMachineState = {
  capture: boolean;
  anchor: { line: number; index: number } | null;
  activeLine: number | null;
  surface: ReaderSurface;
};

export const initialReaderMachineState: ReaderMachineState = {
  capture: false,
  anchor: null,
  activeLine: null,
  surface: { kind: "none" },
};

export type ReaderMachineAction =
  | { type: "open-panel"; tab?: ReaderTab }
  | { type: "close-surface" }
  | { type: "toggle-capture" }
  | { type: "select-character"; line: number; index: number; source: string }
  | { type: "open-register" }
  | { type: "cancel-register" }
  | { type: "clear-selection" }
  | { type: "restore-selection"; range: SelectionRange }
  | { type: "set-active-line"; line: number | null };

function rangeFrom(anchor: { line: number; index: number }, index: number, source: string): SelectionRange {
  const start = Math.min(anchor.index, index);
  const end = Math.max(anchor.index, index);
  return { line: anchor.line, start, end, hanzi: Array.from(source).slice(start, end + 1).join("") };
}

export function readerMachineReducer(state: ReaderMachineState, action: ReaderMachineAction): ReaderMachineState {
  switch (action.type) {
    case "open-panel":
      return { ...state, capture: false, anchor: null, surface: { kind: "panel", tab: action.tab ?? "translation" } };
    case "close-surface":
      return { ...state, surface: { kind: "none" } };
    case "toggle-capture": {
      const capture = !state.capture;
      return { ...state, capture, anchor: null, surface: { kind: "none" } };
    }
    case "select-character": {
      if (!state.capture) return { ...state, activeLine: action.line };
      if (!state.anchor || state.anchor.line !== action.line) return { ...state, activeLine: action.line, anchor: { line: action.line, index: action.index }, surface: { kind: "none" } };
      const range = rangeFrom(state.anchor, action.index, action.source);
      return { ...state, anchor: null, activeLine: action.line, surface: { kind: "selection", range } };
    }
    case "open-register":
      return state.surface.kind === "selection" ? { ...state, surface: { kind: "register", range: state.surface.range } } : state;
    case "cancel-register":
      return state.surface.kind === "register" ? { ...state, surface: { kind: "selection", range: state.surface.range } } : state;
    case "clear-selection":
      return { ...state, anchor: null, surface: { kind: "none" } };
    case "restore-selection":
      return { ...state, anchor: null, activeLine: action.range.line, surface: { kind: "selection", range: action.range } };
    case "set-active-line":
      return { ...state, activeLine: action.line };
  }
}

export function isSelectionSurface(surface: ReaderSurface): surface is Extract<ReaderSurface, { kind: "selection" | "register" }> {
  return surface.kind === "selection" || surface.kind === "register";
}
