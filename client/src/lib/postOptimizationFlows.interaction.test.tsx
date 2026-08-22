// @vitest-environment jsdom

import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  invalidate: vi.fn(),
  navigate: vi.fn(),
  wordCreate: vi.fn(),
  wordUpdate: vi.fn(),
  wordRemove: vi.fn(),
  textCreate: vi.fn(),
  textUpdate: vi.fn(),
  textRemove: vi.fn(),
  pendingRemove: vi.fn(),
  rate: vi.fn(),
  rateExtra: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  toastInfo: vi.fn(),
  data: {
    words: [{ id: "word-1", hanzi: "你", pinyin: "nǐ", meaning: "você", notes: "", tags: [], box: 1, nextReviewAt: new Date(), updatedAt: new Date() }],
    texts: [],
    pending: [],
    stats: { due: 1, streakCount: 0, totalReviews: 0 },
    extra: { available: false, reason: "due-pending" as string | null, words: [] as Array<{ id: string; hanzi: string; pinyin: string; meaning: string; notes: string; tags: string[]; box: number; nextReviewAt: Date; updatedAt: Date }> },
  },
}));

vi.mock("@/components/LearningShell", () => ({
  LearningShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  PageHeader: ({ title, action }: { title: string; action?: React.ReactNode }) => <header><h1>{title}</h1>{action}</header>,
}));
vi.mock("@/components/VocabularyCard", () => ({ VocabularyCard: () => <div>Ficha de vocabulário</div> }));
vi.mock("@/components/ui/dialog", () => ({
  Dialog: ({ open, children }: { open: boolean; children: React.ReactNode }) => open ? <div role="dialog">{children}</div> : null,
  DialogContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogDescription: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
  DialogTitle: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2>,
}));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({ learning: { bootstrap: { invalidate: mocks.invalidate }, read: { words: { invalidate: mocks.invalidate }, texts: { invalidate: mocks.invalidate }, review: { invalidate: mocks.invalidate }, dashboard: { invalidate: mocks.invalidate }, reader: { invalidate: mocks.invalidate } }, review: { due: { invalidate: mocks.invalidate }, extra: { invalidate: mocks.invalidate } } } }),
    learning: {
      read: {
        words: { useQuery: () => ({ data: { words: mocks.data.words, pending: mocks.data.pending }, isLoading: false }) },
        texts: { useQuery: () => ({ data: { texts: mocks.data.texts }, isLoading: false }) },
        review: { useQuery: () => ({ data: { words: mocks.data.words, stats: mocks.data.stats }, isLoading: false }) },
      },
      word: {
        create: { useMutation: () => ({ mutate: mocks.wordCreate, isPending: false }) },
        update: { useMutation: () => ({ mutate: mocks.wordUpdate, isPending: false }) },
        remove: { useMutation: () => ({ mutate: mocks.wordRemove, isPending: false }) },
      },
      text: {
        create: { useMutation: () => ({ mutate: mocks.textCreate, isPending: false }) },
        update: { useMutation: () => ({ mutate: mocks.textUpdate, isPending: false }) },
        remove: { useMutation: () => ({ mutate: mocks.textRemove, isPending: false }) },
      },
      pending: { remove: { useMutation: () => ({ mutate: mocks.pendingRemove, isPending: false }) } },
      review: {
        due: { useQuery: () => ({ data: mocks.data.words, isLoading: false }) },
        extra: { useQuery: () => ({ data: mocks.data.extra, isLoading: false }) },
        rate: { useMutation: () => ({ mutate: mocks.rate, isPending: false }) },
        rateExtra: { useMutation: () => ({ mutate: mocks.rateExtra, isPending: false }) },
      },
    },
  },
}));
vi.mock("wouter", () => ({ useLocation: () => ["/", mocks.navigate] }));
vi.mock("pinyin-pro", () => ({ pinyin: (value: string) => `py:${value}` }));
vi.mock("sonner", () => ({ toast: { success: mocks.toastSuccess, error: mocks.toastError, info: mocks.toastInfo } }));

describe("fluxos críticos pós-otimização", () => {
  beforeEach(() => {
    Object.values(mocks).filter(value => typeof value === "function").forEach(fn => (fn as ReturnType<typeof vi.fn>).mockReset());
    mocks.data.stats.due = 1;
    mocks.data.extra = { available: false, reason: "due-pending", words: [] };
  });

  afterEach(() => cleanup());

  it("abre a rota de Palavras sob demanda e envia um novo cadastro", async () => {
    const { default: Words } = await import("../pages/Words");
    render(<Words />);
    fireEvent.click(screen.getByRole("button", { name: "Nova palavra" }));
    fireEvent.change(screen.getByLabelText("Hanzi"), { target: { value: "学" } });
    fireEvent.change(screen.getByLabelText("Significado"), { target: { value: "estudar" } });
    fireEvent.click(screen.getByRole("button", { name: "Adicionar" }));
    expect(mocks.wordCreate).toHaveBeenCalledWith(expect.objectContaining({ hanzi: "学", meaning: "estudar" }));
  });

  it("abre a rota de Textos sob demanda e envia uma nova leitura", async () => {
    const { default: Texts } = await import("../pages/Texts");
    render(<Texts />);
    fireEvent.click(screen.getByRole("button", { name: "Novo texto" }));
    fireEvent.change(screen.getByLabelText("Título"), { target: { value: "Teste" } });
    fireEvent.change(screen.getByLabelText("Original em chinês"), { target: { value: "你好。" } });
    fireEvent.click(screen.getByRole("button", { name: "Criar texto" }));
    expect(mocks.textCreate).toHaveBeenCalledWith(expect.objectContaining({ title: "Teste", original: "你好。" }));
  });

  it("abre a rota de Revisão sob demanda e registra uma avaliação agendada", async () => {
    const { default: Review } = await import("../pages/Review");
    render(<Review />);
    fireEvent.click(screen.getByRole("button", { name: /Começar revisão/ }));
    fireEvent.click(screen.getByText("你"));
    fireEvent.click(screen.getByRole("button", { name: /Lembrei fácil/ }));
    expect(mocks.rate).toHaveBeenCalledWith({ wordId: "word-1", rating: "easy" }, expect.any(Object));
  });

  it("mantém a prática livre silenciosa e indica repetição junto ao progresso", async () => {
    const { default: Review } = await import("../pages/Review");
    render(<Review />);
    fireEvent.click(screen.getByRole("button", { name: /Praticar palavras/ }));
    fireEvent.click(screen.getByRole("button", { name: "Iniciar prática livre" }));
    fireEvent.click(screen.getByText("你"));
    fireEvent.click(screen.getByRole("button", { name: /Repetir/ }));
    expect(screen.getByText("A palavra volta uma vez nesta sessão.")).toBeTruthy();
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
  });

  it("inicia prática agendada adicional e registra reforço quando não há agenda vencida", async () => {
    mocks.data.stats.due = 0;
    mocks.data.extra = { available: true, reason: null, words: mocks.data.words };
    const { default: Review } = await import("../pages/Review");
    render(<Review />);
    fireEvent.click(screen.getByRole("button", { name: /Prática agendada adicional/ }));
    fireEvent.click(screen.getByText("你"));
    const easy = screen.getByRole("button", { name: /Lembrei fácil/ });
    fireEvent.click(easy);
    fireEvent.click(easy);
    expect(mocks.rateExtra).toHaveBeenCalledTimes(1);
    expect(mocks.rateExtra).toHaveBeenCalledWith({ wordId: "word-1", rating: "easy" }, expect.any(Object));
  });

  it("mantém o erro de persistência adicional seguro para o estudante", async () => {
    mocks.data.stats.due = 0;
    mocks.data.extra = { available: true, reason: null, words: mocks.data.words };
    mocks.rateExtra.mockImplementation((_input, callbacks) => callbacks.onError?.({ message: "Failed query: insert into reviews (...)" }));
    const { default: Review } = await import("../pages/Review");
    render(<Review />);
    fireEvent.click(screen.getByRole("button", { name: /Prática agendada adicional/ }));
    fireEvent.click(screen.getByText("你"));
    fireEvent.click(screen.getByRole("button", { name: /Lembrei fácil/ }));
    expect(mocks.toastError).toHaveBeenCalledWith("Não foi possível registrar este reforço. Tente novamente.");
    expect(mocks.toastError).not.toHaveBeenCalledWith(expect.stringContaining("Failed query"));
  });
});
