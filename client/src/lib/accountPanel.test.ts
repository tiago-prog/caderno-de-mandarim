import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const accountSource = fs.readFileSync(path.resolve(import.meta.dirname, "..", "components", "AccountPanel.tsx"), "utf8");
const shellSource = fs.readFileSync(path.resolve(import.meta.dirname, "..", "components", "LearningShell.tsx"), "utf8");
const readerSource = fs.readFileSync(path.resolve(import.meta.dirname, "..", "pages", "Reader.tsx"), "utf8");

describe("painel de conta", () => {
  it("usa drawer responsivo e uma confirmação explícita antes de encerrar a sessão", () => {
    expect(accountSource).toContain("<Sheet open={open}");
    expect(accountSource).toContain('side={mobile ? "bottom" : "right"}');
    expect(accountSource).toContain("<AlertDialog open={confirmingLogout}");
    expect(accountSource).toContain("const openLogoutConfirmation = () => {");
    expect(accountSource).toContain("setOpen(false);");
    expect(accountSource).toContain("onClick={openLogoutConfirmation}");
    expect(accountSource).toContain("await logout()");
    expect(accountSource).toContain("onOpenAutoFocus={event => { event.preventDefault(); titleRef.current?.focus(); }}");
  });

  it("expõe um acionador circular com nome acessível e fallback cultural", () => {
    expect(accountSource).toContain('const initial = (user?.name?.trim().slice(0, 1) || "生").toUpperCase()');
    expect(accountSource).toContain("aria-label={triggerLabel}");
    expect(accountSource).toContain("account-trigger");
  });

  it("integra o acesso à conta nas páginas principais e no leitor sem disputar surfaces abertas", () => {
    expect(shellSource).toContain("{!compact && <AccountPanel />}");
    expect(readerSource).toContain('<AccountPanel variant="reader" disabled={machine.surface.kind !== "none"} />');
  });
});
