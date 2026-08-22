// @vitest-environment jsdom

import React from "react";
import { cleanup, createEvent, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  capture: vi.fn(),
  completion: vi.fn(),
  touch: vi.fn(),
  invalidate: vi.fn(),
  preferences: vi.fn(),
}));

vi.mock("@/components/LearningShell", () => ({ LearningShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>, BackToLibrary: () => <span>Textos</span> }));
vi.mock("@/components/AccountPanel", () => ({ AccountPanel: () => <span>Conta</span> }));
vi.mock("@/components/reader/ReaderContextPanel", () => ({ ReaderContextPanel: () => <aside>Painel</aside> }));
vi.mock("@/components/reader/ReaderDocument", () => ({
  ReaderDocument: ({ onCharacterSelect, onCompletionToggle, pinyinMode, revealPinyin }: { onCharacterSelect: (line: number, index: number, char: string) => void; onCompletionToggle: () => void; pinyinMode: string; revealPinyin: boolean }) => <main><output data-testid="pinyin-mode">{pinyinMode}:{String(revealPinyin)}</output><button onClick={() => onCharacterSelect(0, 0, "你")}>Selecionar hanzi</button><button onClick={onCompletionToggle}>Concluir teste</button></main>,
}));
vi.mock("@/components/reader/ReaderViewportLayers", () => ({
  ReaderViewportLayers: ({ selection }: { selection: React.ReactNode }) => <div>{selection}</div>,
}));
vi.mock("@/components/ui/dialog", () => ({
  Dialog: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogDescription: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
  DialogTitle: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2>,
}));
vi.mock("@/hooks/useMobile", () => ({ useIsMobile: () => false }));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({ learning: { bootstrap: { getData: vi.fn(), setData: vi.fn(), invalidate: mocks.invalidate }, read: { reader: { getData: vi.fn(), setData: vi.fn(), invalidate: mocks.invalidate } } } }),
    learning: {
      read: { reader: { useQuery: () => ({ isLoading: false, data: { text: { id: "text-1", title: "Teste", original: "你 好。学习。", pinyin: "nǐ hǎo. xuéxí.", translation: "Olá. Estudar.", translationSegments: ["Olá.", "Estudar."], tags: [], readingStatus: "in-progress", completedAt: null }, words: [{ id: "word-1", hanzi: "好", pinyin: "hǎo", meaning: "bom", box: 1 }, { id: "word-2", hanzi: "学习", pinyin: "xuéxí", meaning: "estudar", box: 2 }, { id: "word-3", hanzi: "文", pinyin: "wén", meaning: "texto", box: 1 }], pending: [], preferences: { pinyinVisible: true, pinyinMode: "always", hanziSize: 30, pinyinSize: 13 } } }) } },
      text: {
        touch: { useMutation: () => ({ mutate: mocks.touch }) },
        setCompletion: { useMutation: () => ({ mutate: mocks.completion, isPending: false }) },
      },
      pending: { create: { useMutation: () => ({ mutate: mocks.capture, isPending: false }) } },
      word: { create: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) } },
      preferences: { useMutation: () => ({ mutate: mocks.preferences }) },
    },
  },
}));
vi.mock("wouter", () => ({ useRoute: () => [true, { id: "text-1" }], useLocation: () => ["/reader/text-1", vi.fn()] }));
vi.mock("pinyin-pro", () => ({ pinyin: () => "nǐ" }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

describe("leitor após otimização de rotas", () => {
  afterEach(() => {
    cleanup();
    mocks.capture.mockReset();
    mocks.completion.mockReset();
    mocks.touch.mockReset();
    mocks.preferences.mockReset();
  });

  it("carrega o leitor sob demanda e mantém captura e conclusão funcionais", async () => {
    const { default: Reader } = await import("../pages/Reader");
    render(<Reader />);

    const diagnostics = (window as typeof window & { __readerDiagnostics?: Array<{ cjkCharacters: number; pinyinLookupsPerRender: number; contextualWordComparisons: number }> }).__readerDiagnostics;
    expect(diagnostics?.at(-1)).toMatchObject({ cjkCharacters: 4, pinyinLookupsPerRender: 0, contextualWordComparisons: 2 });

    fireEvent.click(screen.getByRole("button", { name: /Capturar/ }));
    fireEvent.click(screen.getByRole("button", { name: "Selecionar hanzi" }));
    fireEvent.click(screen.getByRole("button", { name: "Selecionar hanzi" }));
    fireEvent.click(screen.getByRole("button", { name: /Marcar/ }));
    expect(mocks.capture).toHaveBeenCalledWith(expect.objectContaining({ hanzi: "你", textId: "text-1" }));

    fireEvent.click(screen.getByRole("button", { name: "Concluir teste" }));
    expect(mocks.completion).toHaveBeenCalledWith({ id: "text-1", completed: true });
  });

  it("troca para pinyin sob demanda e revela temporariamente por pressão", async () => {
    const { default: Reader } = await import("../pages/Reader");
    render(<Reader />);
    const control = screen.getByRole("button", { name: /Alternar entre pinyin/ });
    expect(screen.getByTestId("pinyin-mode").textContent).toBe("always:false");
    fireEvent.click(control);
    expect(screen.getByTestId("pinyin-mode").textContent).toBe("on-demand:false");
    expect(mocks.preferences).toHaveBeenCalledWith(expect.objectContaining({ pinyinMode: "on-demand", pinyinVisible: false }));
    const revealControl = screen.getByRole("button", { name: /Mantenha pressionado/ });
    const press = createEvent.pointerDown(revealControl, { pointerId: 1 });
    fireEvent(revealControl, press);
    expect(press.defaultPrevented).toBe(true);
    expect(screen.getByTestId("pinyin-mode").textContent).toBe("on-demand:true");
    fireEvent.pointerUp(revealControl);
    expect(screen.getByTestId("pinyin-mode").textContent).toBe("on-demand:false");
    const contextMenu = createEvent.contextMenu(revealControl);
    fireEvent(revealControl, contextMenu);
    expect(contextMenu.defaultPrevented).toBe(true);
  });
});
