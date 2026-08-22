// @vitest-environment jsdom
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ReaderContextPanel } from "./ReaderContextPanel";

describe("orientação de pinyin no painel do leitor", () => {
  it("explica que Sob demanda mantém o pinyin oculto e como revelá-lo", () => {
    const onPreferenceChange = vi.fn();
    render(<ReaderContextPanel idPrefix="test" tab="settings" onTabChange={vi.fn()} activeLine={null} words={[]} query="" onQueryChange={vi.fn()} activeWordId={null} onActiveWordChange={vi.fn()} percent={0} mastered={0} learning={0} unknown={0} pinyinMode="on-demand" inlineTranslationVisible={true} hanziSize={30} pinyinSize={13} onPreferenceChange={onPreferenceChange} />);
    expect(screen.getByText(/O pinyin fica oculto/)).toBeTruthy();
    expect(screen.getByText(/passe o cursor ou use foco/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sempre" }));
    expect(onPreferenceChange).toHaveBeenCalledWith({ pinyinMode: "always" });
    fireEvent.click(screen.getByRole("button", { name: "Ocultar" }));
    expect(onPreferenceChange).toHaveBeenCalledWith({ inlineTranslationVisible: false });
  });
});
