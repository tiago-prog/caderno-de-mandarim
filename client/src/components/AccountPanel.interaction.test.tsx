/** @vitest-environment jsdom */
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AccountPanel } from "./AccountPanel";

const mocks = vi.hoisted(() => ({ logout: vi.fn(), mobile: false }));

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({ user: { name: "Davi", email: "davi@example.com" }, logout: mocks.logout }),
}));
vi.mock("@/hooks/useMobile", () => ({ useIsMobile: () => mocks.mobile }));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

describe("AccountPanel", () => {
  afterEach(() => cleanup());

  beforeEach(() => {
    mocks.mobile = false;
    mocks.logout.mockReset().mockResolvedValue(undefined);
  });

  it("abre o drawer e move o foco para a identidade da conta", async () => {
    render(<AccountPanel />);
    const trigger = screen.getByRole("button", { name: "Abrir conta de Davi" });
    fireEvent.click(trigger);
    const title = await screen.findByRole("heading", { name: "Davi" });
    await waitFor(() => expect(document.activeElement).toBe(title));
    expect(screen.getByText("Sair desta sessão")).toBeTruthy();
  });

  it("pede confirmação antes de chamar logout", async () => {
    render(<AccountPanel />);
    fireEvent.click(screen.getByRole("button", { name: "Abrir conta de Davi" }));
    fireEvent.click(await screen.findByRole("button", { name: "Sair desta sessão" }));
    const confirmation = await screen.findByRole("alertdialog");
    expect(mocks.logout).not.toHaveBeenCalled();
    fireEvent.click(within(confirmation).getByRole("button", { name: "Sair desta sessão" }));
    await waitFor(() => expect(mocks.logout).toHaveBeenCalledTimes(1));
  });

  it("fecha o drawer antes de apresentar a confirmação de logout", async () => {
    mocks.mobile = true;
    render(<AccountPanel />);
    fireEvent.click(screen.getByRole("button", { name: "Abrir conta de Davi" }));
    expect(await screen.findByRole("dialog")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Sair desta sessão" }));
    expect(await screen.findByRole("alertdialog")).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("fecha também o drawer lateral antes da confirmação no desktop", async () => {
    render(<AccountPanel />);
    fireEvent.click(screen.getByRole("button", { name: "Abrir conta de Davi" }));
    expect(await screen.findByRole("dialog")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Sair desta sessão" }));
    expect(await screen.findByRole("alertdialog")).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("abre como drawer inferior na variante móvel", async () => {
    mocks.mobile = true;
    render(<AccountPanel />);
    fireEvent.click(screen.getByRole("button", { name: "Abrir conta de Davi" }));
    const drawer = await screen.findByRole("dialog");
    expect(drawer.className).toContain("bottom-0");
  });

  it("não abre o drawer quando a variante do leitor está bloqueada por uma surface concorrente", () => {
    render(<AccountPanel variant="reader" disabled />);
    const trigger = screen.getByRole("button", { name: "Abrir conta de Davi" }) as HTMLButtonElement;
    expect(trigger.disabled).toBe(true);
    fireEvent.click(trigger);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
