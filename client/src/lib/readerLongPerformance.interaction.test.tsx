// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const characters = ["你", "好", "学", "习", "中", "文"];
const longLines = Array.from({ length: 180 }, (_, index) => characters[index % characters.length].repeat(6));
const longText = `${longLines.join("。 ")}。`;
const words = Array.from({ length: 40 }, (_, index) => ({ id: `word-${index}`, hanzi: characters[index % characters.length], pinyin: "nǐ", meaning: "você", box: 1 }));
const mocks = vi.hoisted(() => ({ mutate: vi.fn(), invalidate: vi.fn() }));

vi.mock("@/components/LearningShell", () => ({ LearningShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>, BackToLibrary: () => <span>Textos</span> }));
vi.mock("@/components/AccountPanel", () => ({ AccountPanel: () => <span>Conta</span> }));
vi.mock("@/components/reader/ReaderContextPanel", () => ({ ReaderContextPanel: () => <aside>Painel</aside> }));
vi.mock("@/components/reader/ReaderViewportLayers", () => ({ ReaderViewportLayers: () => null }));
vi.mock("@/components/ui/dialog", () => ({ Dialog: ({ children }: { children: React.ReactNode }) => <div>{children}</div>, DialogContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>, DialogDescription: ({ children }: { children: React.ReactNode }) => <span>{children}</span>, DialogTitle: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2> }));
vi.mock("@/hooks/useMobile", () => ({ useIsMobile: () => false }));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({ learning: { read: { reader: { invalidate: mocks.invalidate, getData: vi.fn(), setData: vi.fn() }, texts: { invalidate: mocks.invalidate }, dashboard: { invalidate: mocks.invalidate }, words: { invalidate: mocks.invalidate }, review: { invalidate: mocks.invalidate } }, review: { due: { invalidate: mocks.invalidate } } } }),
    learning: {
      read: { reader: { useQuery: () => ({ isLoading: false, data: { text: { id: "long-text", title: "Linha longa", original: longText, pinyin: "", translation: "", translationSegments: longLines.map(() => ""), tags: [], readingStatus: "in-progress", completedAt: null }, words, pending: [], preferences: { pinyinVisible: true, hanziSize: 30, pinyinSize: 13 } } }) } },
      text: { touch: { useMutation: () => ({ mutate: mocks.mutate }) }, setCompletion: { useMutation: () => ({ mutate: mocks.mutate, isPending: false }) } },
      pending: { create: { useMutation: () => ({ mutate: mocks.mutate, isPending: false }) } },
      word: { create: { useMutation: () => ({ mutate: mocks.mutate, isPending: false }) } },
      preferences: { useMutation: () => ({ mutate: mocks.mutate }) },
    },
    dictionary: { segment: { useQuery: () => ({ data: undefined, isFetching: false }) }, lookup: { useQuery: () => ({ refetch: vi.fn(), isFetching: false }) }, addToNotebook: { useMutation: () => ({ mutate: mocks.mutate, isPending: false }) } },
  },
}));
vi.mock("wouter", () => ({ useRoute: () => [true, { id: "long-text" }], useLocation: () => ["/reader/long-text", vi.fn()] }));
vi.mock("pinyin-pro", () => ({ pinyin: (value: string) => `py:${value}` }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

describe("linha de base longa no Reader completo", () => {
  beforeEach(() => {
    delete (window as typeof window & { __readerDiagnostics?: unknown }).__readerDiagnostics;
    delete (window as typeof window & { __readerDocumentDiagnostics?: unknown }).__readerDocumentDiagnostics;
  });

  afterEach(() => {
    cleanup();
    delete (window as typeof window & { __readerDiagnostics?: unknown }).__readerDiagnostics;
    delete (window as typeof window & { __readerDocumentDiagnostics?: unknown }).__readerDocumentDiagnostics;
  });

  it("elimina buscas de pinyin por render e reduz candidatos ao ativar uma linha", async () => {
    const { default: Reader } = await import("../pages/Reader");
    const view = render(<Reader />);
    const scope = window as typeof window & {
      __readerDiagnostics?: Array<{ cjkCharacters: number; contextualWordComparisons: number }>;
      __readerDocumentDiagnostics?: Array<{ cjkCharacters: number; pinyinLookupsPerRender: number }>;
    };
    expect(scope.__readerDiagnostics?.at(-1)).toMatchObject({ cjkCharacters: 1080, contextualWordComparisons: 40 });
    expect(scope.__readerDocumentDiagnostics?.at(-1)).toMatchObject({ cjkCharacters: 1080, pinyinLookupsPerRender: 0 });
    fireEvent.mouseEnter(view.container.querySelector(".reader-next-line")!);
    await waitFor(() => expect(scope.__readerDiagnostics?.at(-1)).toMatchObject({ contextualWordComparisons: 7, pinyinLookupsPerRender: 0 }));
    expect(scope.__readerDocumentDiagnostics).toHaveLength(1);
  });
});
