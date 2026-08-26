// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type QueryState = { data?: unknown; isLoading: boolean; isError: boolean; refetch: ReturnType<typeof vi.fn> };
const loading = (): QueryState => ({ isLoading: true, isError: false, refetch: vi.fn() });
const failed = (): QueryState => ({ isLoading: false, isError: true, refetch: vi.fn() });

const mocks = vi.hoisted(() => ({
  dashboard: null as unknown as QueryState,
  texts: null as unknown as QueryState,
  words: null as unknown as QueryState,
  review: null as unknown as QueryState,
  due: null as unknown as QueryState,
  extra: null as unknown as QueryState,
  reader: null as unknown as QueryState,
  mutate: vi.fn(),
  invalidate: vi.fn(),
}));

vi.mock("@/components/LearningShell", () => ({
  LearningShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  PageHeader: ({ title, action }: { title: string; action?: React.ReactNode }) => <header><h1>{title}</h1>{action}</header>,
  BackToLibrary: () => <span>Textos</span>,
}));
vi.mock("@/components/VocabularyCard", () => ({ VocabularyCard: () => <div>Ficha</div> }));
vi.mock("@/components/AccountPanel", () => ({ AccountPanel: () => <span>Conta</span> }));
vi.mock("@/components/reader/ReaderContextPanel", () => ({ ReaderContextPanel: () => <aside>Painel</aside> }));
vi.mock("@/components/reader/ReaderDocument", () => ({ ReaderDocument: () => <main>Documento</main> }));
vi.mock("@/components/reader/ReaderViewportLayers", () => ({ ReaderViewportLayers: () => null }));
vi.mock("@/components/ui/dialog", () => ({ Dialog: ({ children }: { children: React.ReactNode }) => <div>{children}</div>, DialogContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>, DialogDescription: ({ children }: { children: React.ReactNode }) => <span>{children}</span>, DialogTitle: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2> }));
vi.mock("@/hooks/useMobile", () => ({ useIsMobile: () => false }));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({ learning: { read: { dashboard: { invalidate: mocks.invalidate }, texts: { invalidate: mocks.invalidate }, words: { invalidate: mocks.invalidate }, review: { invalidate: mocks.invalidate }, reader: { invalidate: mocks.invalidate, getData: vi.fn(), setData: vi.fn() } }, review: { due: { invalidate: mocks.invalidate }, extra: { invalidate: mocks.invalidate } } } }),
    learning: {
      read: {
        dashboard: { useQuery: () => mocks.dashboard },
        texts: { useQuery: () => mocks.texts },
        words: { useQuery: () => mocks.words },
        review: { useQuery: () => mocks.review },
        reader: { useQuery: () => mocks.reader },
      },
      review: { due: { useQuery: () => mocks.due }, extra: { useQuery: () => mocks.extra }, rate: { useMutation: () => ({ mutate: mocks.mutate, isPending: false }) }, rateExtra: { useMutation: () => ({ mutate: mocks.mutate, isPending: false }) } },
      word: { create: { useMutation: () => ({ mutate: mocks.mutate, isPending: false }) }, update: { useMutation: () => ({ mutate: mocks.mutate, isPending: false }) }, remove: { useMutation: () => ({ mutate: mocks.mutate, isPending: false }) } },
      text: { create: { useMutation: () => ({ mutate: mocks.mutate, isPending: false }) }, update: { useMutation: () => ({ mutate: mocks.mutate, isPending: false }) }, remove: { useMutation: () => ({ mutate: mocks.mutate, isPending: false }) }, touch: { useMutation: () => ({ mutate: mocks.mutate }) }, setCompletion: { useMutation: () => ({ mutate: mocks.mutate, isPending: false }) } },
      pending: { remove: { useMutation: () => ({ mutate: mocks.mutate, isPending: false }) }, create: { useMutation: () => ({ mutate: mocks.mutate, isPending: false }) } },
      preferences: { useMutation: () => ({ mutate: mocks.mutate }) },
    },
    dictionary: { segment: { useQuery: () => ({ data: undefined, isFetching: false }) }, lookup: { useQuery: () => ({ refetch: vi.fn(), isFetching: false }) }, addToNotebook: { useMutation: () => ({ mutate: mocks.mutate, isPending: false }) } },
  },
}));
vi.mock("wouter", () => ({ useLocation: () => ["/", vi.fn()], useRoute: () => [true, { id: "text-1" }] }));
vi.mock("pinyin-pro", () => ({ pinyin: () => "nǐ" }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

describe("estados comportamentais dos modelos de leitura", () => {
  beforeEach(() => {
    mocks.dashboard = loading(); mocks.texts = loading(); mocks.words = loading(); mocks.review = loading(); mocks.due = loading(); mocks.extra = loading(); mocks.reader = loading();
    mocks.mutate.mockReset(); mocks.invalidate.mockReset();
  });
  afterEach(() => cleanup());

  it("renderiza carregamento e erro recuperável no dashboard", async () => {
    const { default: Home } = await import("../pages/Home");
    const view = render(<Home />);
    expect(screen.getByText("Preparando o seu caderno…")).toBeTruthy();
    view.unmount(); mocks.dashboard = failed(); render(<Home />);
    expect(screen.getByText("Não foi possível carregar o seu caderno.")).toBeTruthy(); fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" })); expect(mocks.dashboard.refetch).toHaveBeenCalledTimes(1);
  });

  it("renderiza erro recuperável em Textos e Palavras", async () => {
    const { default: Texts } = await import("../pages/Texts");
    const { default: Words } = await import("../pages/Words");
    mocks.texts = failed(); const textView = render(<Texts />);
    expect(screen.getByText("Não foi possível carregar seus textos.")).toBeTruthy(); fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" })); expect(mocks.texts.refetch).toHaveBeenCalledTimes(1);
    textView.unmount(); mocks.words = failed(); render(<Words />);
    expect(screen.getByText("Não foi possível carregar seu vocabulário.")).toBeTruthy(); fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" })); expect(mocks.words.refetch).toHaveBeenCalledTimes(1);
  });

  it("renderiza erro recuperável em Revisão e Leitor", async () => {
    const { default: Review } = await import("../pages/Review");
    const { default: Reader } = await import("../pages/Reader");
    mocks.review = failed(); mocks.due = failed(); mocks.extra = failed(); const reviewView = render(<Review />);
    expect(screen.getByText("Não foi possível carregar a revisão.")).toBeTruthy(); fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" })); expect(mocks.review.refetch).toHaveBeenCalledTimes(1); expect(mocks.due.refetch).toHaveBeenCalledTimes(1); expect(mocks.extra.refetch).toHaveBeenCalledTimes(1);
    reviewView.unmount(); mocks.reader = failed(); render(<Reader />);
    expect(screen.getByText("Não foi possível abrir o leitor.")).toBeTruthy(); fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" })); expect(mocks.reader.refetch).toHaveBeenCalledTimes(1);
  });
});
