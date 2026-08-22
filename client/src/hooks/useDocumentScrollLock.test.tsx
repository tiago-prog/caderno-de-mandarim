/** @vitest-environment jsdom */
import React from "react";
import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useDocumentScrollLock } from "./useDocumentScrollLock";

function LockHarness({ locked }: { locked: boolean }) {
  useDocumentScrollLock(locked);
  return null;
}

describe("useDocumentScrollLock", () => {
  const scrollTo = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("scrollTo", scrollTo);
    Object.defineProperty(window, "scrollX", { configurable: true, value: 0 });
    Object.defineProperty(window, "scrollY", { configurable: true, value: 180 });
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 1024 });
    Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 1008 });
    scrollTo.mockReset();
  });

  afterEach(() => {
    document.body.removeAttribute("style");
    document.documentElement.removeAttribute("style");
    delete document.documentElement.dataset.manualScrollLock;
  });

  it("fixa o documento na posição atual e o restaura ao fechar o overlay manual", () => {
    const view = render(<LockHarness locked />);
    expect(document.body.style.position).toBe("fixed");
    expect(document.body.style.top).toBe("-180px");
    expect(document.documentElement.dataset.manualScrollLock).toBe("true");
    expect(document.documentElement.style.overflow).toBe("hidden");

    view.unmount();

    expect(document.body.style.position).toBe("");
    expect(document.documentElement.dataset.manualScrollLock).toBeUndefined();
    expect(scrollTo).toHaveBeenCalledWith(0, 180);
  });

  it("mantém o fundo travado até que a última surface manual seja desmontada", () => {
    const view = render(<><LockHarness locked /><LockHarness locked /></>);
    expect(document.body.style.position).toBe("fixed");

    view.rerender(<LockHarness locked />);
    expect(document.body.style.position).toBe("fixed");

    view.unmount();
    expect(document.body.style.position).toBe("");
    expect(scrollTo).toHaveBeenCalledWith(0, 180);
  });
});
