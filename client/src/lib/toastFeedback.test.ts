// @vitest-environment jsdom

import fs from "node:fs";
import path from "node:path";
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { toast } from "sonner";

const app = fs.readFileSync(path.resolve(import.meta.dirname, "..", "App.tsx"), "utf8");
const texts = fs.readFileSync(path.resolve(import.meta.dirname, "..", "pages", "Texts.tsx"), "utf8");
const words = fs.readFileSync(path.resolve(import.meta.dirname, "..", "pages", "Words.tsx"), "utf8");
const reader = fs.readFileSync(path.resolve(import.meta.dirname, "..", "pages", "Reader.tsx"), "utf8");
const review = fs.readFileSync(path.resolve(import.meta.dirname, "..", "pages", "Review.tsx"), "utf8");
const foundation = fs.readFileSync(path.resolve(import.meta.dirname, "..", "scroll-foundation.css"), "utf8");

describe("feedback visual por toast", () => {
  beforeEach(() => {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation(query => ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  });

  afterEach(() => {
    toast.dismiss();
    cleanup();
  });

  it("mantém uma área de notificações limitada, fechável e acima das superfícies", () => {
    expect(app).toContain('<Toaster richColors closeButton position="top-right" visibleToasts={3} duration={4200} />');
    expect(foundation).toContain("z-index: var(--layer-toast) !important");
    expect(foundation).toContain('[data-sonner-toast][data-type="success"]');
    expect(foundation).toContain('[data-sonner-toast][data-type="error"]');
  });

  it("confirma êxito e informa falhas nas ações prioritárias", () => {
    expect(texts).toContain('toast.error("Não foi possível salvar o texto. Tente novamente.")');
    expect(words).toContain('toast.success("Captura descartada")');
    expect(words).toContain('toast.error("Não foi possível adicionar a palavra. Tente novamente.")');
    expect(reader).toContain('toast.success("Captura adicionada às pendências")');
    expect(reader).toContain('toast.error("Não foi possível cadastrar a palavra. Tente novamente.")');
    expect(review).toContain('toast.error("Não foi possível atualizar a agenda de revisão. Tente novamente.")');
  });

  it("renderiza mensagens de sucesso e erro e permite fechá-las", async () => {
    render(React.createElement(ThemeProvider, null, React.createElement(Toaster, { closeButton: true })));

    toast.success("Texto salvo");
    const successMessage = await screen.findByText("Texto salvo");
    const successToast = successMessage.closest("[data-sonner-toast]");
    expect(successToast?.getAttribute("data-type")).toBe("success");

    const closeButton = successToast?.querySelector("[data-close-button]") as HTMLButtonElement;
    expect(closeButton).toBeTruthy();
    fireEvent.click(closeButton);
    await waitFor(() => expect(screen.queryByText("Texto salvo")).toBeNull());

    toast.error("Não foi possível salvar o texto. Tente novamente.");
    const errorMessage = await screen.findByText("Não foi possível salvar o texto. Tente novamente.");
    expect(errorMessage.closest("[data-sonner-toast]")?.getAttribute("data-type")).toBe("error");
  });
});
