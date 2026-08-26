// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ReaderDocument } from "./ReaderDocument";
import { tokenizeReaderLines } from "@/lib/readerPerformance";

vi.mock("pinyin-pro", () => ({ pinyin: (value: string) => `py:${value}` }));

const text = { id: "text-1", title: "Linha de base", original: "", pinyin: "", translation: "", translationSegments: [], tags: [], readingStatus: "in-progress", completedAt: null } as any;
const defaults = {
  text,
  translations: [],
  lineTokens: [],
  charBoxes: new Map<string, number>(),
  capture: false,
  anchor: null,
  selection: null,
  activeLine: null,
  pinyinMode: "always" as const,
  inlineTranslationVisible: true,
  adaptivePinyinSupport: new Map<string, boolean>(),
  revealPinyin: false,
  hanziSize: 30,
  pinyinSize: 13,
  onLineActive: vi.fn(),
  onCharacterSelect: vi.fn(),
  onSpeak: vi.fn(),
  onCompletionToggle: vi.fn(),
  completionPending: false,
};

describe("instrumentação do documento do leitor", () => {
  afterEach(() => cleanup());

  it("observa a linha de base longa no documento realmente renderizado", () => {
    const lines = Array.from({ length: 180 }, () => "你好学习中文。");
    const lineTokens = tokenizeReaderLines(lines);
    const view = render(<ReaderDocument {...defaults} lines={lines} lineTokens={lineTokens} />);
    const diagnostics = (window as typeof window & { __readerDocumentDiagnostics?: Array<{ cjkCharacters: number; pinyinLookupsPerRender: number }> }).__readerDocumentDiagnostics;
    expect(diagnostics?.at(-1)).toMatchObject({ cjkCharacters: 1080, pinyinLookupsPerRender: 0 });
    expect(screen.getAllByText("py:你").length).toBeGreaterThan(0);
    view.rerender(<ReaderDocument {...defaults} lines={lines} lineTokens={lineTokens} pinyinMode="off" />);
    expect(screen.queryByText("py:你")).toBeNull();
    view.rerender(<ReaderDocument {...defaults} lines={lines} lineTokens={lineTokens} pinyinMode="always" />);
    expect(screen.getAllByText("py:你").length).toBeGreaterThan(0);
  });

  it("preserva a tradução alinhada e a seleção acessível por teclado", () => {
    const lines = ["你好。"];
    const onCharacterSelect = vi.fn();
    render(<ReaderDocument {...defaults} lines={lines} lineTokens={tokenizeReaderLines(lines)} translations={["Olá."]} capture onCharacterSelect={onCharacterSelect} />);
    expect(screen.getByText("Olá.").className).toContain("reader-next-translation");
    const character = screen.getByRole("button", { name: "Selecionar 你" });
    fireEvent.keyDown(character, { key: "Enter" });
    fireEvent.keyDown(character, { key: " " });
    expect(onCharacterSelect).toHaveBeenNthCalledWith(1, 0, 0, "你");
    expect(onCharacterSelect).toHaveBeenNthCalledWith(2, 0, 0, "你");
  });

  it("oculta somente a tradução inline sem afetar os caracteres interativos", () => {
    const lines = ["你好。"];
    const onCharacterSelect = vi.fn();
    render(<ReaderDocument {...defaults} lines={lines} lineTokens={tokenizeReaderLines(lines)} translations={["Olá."]} inlineTranslationVisible={false} capture onCharacterSelect={onCharacterSelect} />);
    expect(screen.queryByText("Olá.")).toBeNull();
    const character = screen.getByRole("button", { name: "Selecionar 你" });
    fireEvent.keyDown(character, { key: "Enter" });
    expect(onCharacterSelect).toHaveBeenCalledWith(0, 0, "你");
  });

  it("mostra a tradução integral uma única vez quando não há segmentos alinhados", () => {
    const lines = ["你好。", "学习。"];
    const view = render(<ReaderDocument {...defaults} lines={lines} lineTokens={tokenizeReaderLines(lines)} translations={[]} fullTranslation="Olá. Estudar." />);
    expect(screen.getByText("Olá. Estudar.").closest("section")?.className).toContain("reader-next-full-translation");
    view.rerender(<ReaderDocument {...defaults} lines={lines} lineTokens={tokenizeReaderLines(lines)} translations={[]} fullTranslation="Olá. Estudar." inlineTranslationVisible={false} />);
    expect(screen.queryByText("Olá. Estudar.")).toBeNull();
  });

  it("mostra pinyin somente no caractere em aprendizagem no modo Adaptativo", () => {
    const lines = ["你学。"];
    render(<ReaderDocument {...defaults} lines={lines} lineTokens={tokenizeReaderLines(lines)} pinyinMode="adaptive" adaptivePinyinSupport={new Map([["你", true], ["学", false]])} />);
    expect(screen.getByText("py:你")).toBeTruthy();
    expect(screen.queryByText("py:学")).toBeNull();
  });

  it("abre a consulta ao tocar em uma unidade HSK segmentada fora do modo de captura", () => {
    const lines = ["我学习中文。"];
    const onDictionarySelect = vi.fn();
    const entry = { id: "hsk20-1-学习", simplified: "学习", traditional: "學習", pinyin: "xué xí", pinyinNumbered: "xue2 xi2", meaningsEn: ["to study"], meaningsPtBr: ["estudar"], partOfSpeechPtBr: ["verbo"], hsk: { system: "HSK" as const, version: "2.0" as const, firstLevel: 1, cumulativeLevels: [1] }, translation: { status: "machine_translated", reviewedByHuman: false, confidence: "high", needsReview: false, notes: null }, source: null };
    render(<ReaderDocument {...defaults} lines={lines} lineTokens={tokenizeReaderLines(lines)} dictionaryLines={[[{ value: "我", entry: null }, { value: "学习", entry }, { value: "中文", entry: null }, { value: "。", entry: null }]]} onDictionarySelect={onDictionarySelect} />);
    fireEvent.click(screen.getAllByRole("button", { name: "Consultar 学习 no dicionário HSK 2.0" })[0]!);
    expect(onDictionarySelect).toHaveBeenCalledWith(entry, 0);
  });

  it("mantém um ruby por hanzi ao exibir uma palavra HSK de vários caracteres", () => {
    const lines = ["我学习。"];
    const entry = { id: "hsk20-1-学习", simplified: "学习", traditional: "學習", pinyin: "xué xí", pinyinNumbered: "xue2 xi2", meaningsEn: ["to study"], meaningsPtBr: ["estudar"], partOfSpeechPtBr: ["verbo"], hsk: { system: "HSK" as const, version: "2.0" as const, firstLevel: 1, cumulativeLevels: [1] }, translation: { status: "machine_translated", reviewedByHuman: false, confidence: "high", needsReview: false, notes: null }, source: null };
    render(<ReaderDocument {...defaults} lines={lines} lineTokens={tokenizeReaderLines(lines)} dictionaryLines={[[{ value: "我", entry: null }, { value: "学习", entry }, { value: "。", entry: null }]]} onDictionarySelect={vi.fn()} />);
    const dictionaryRubies = screen.getAllByRole("button", { name: "Consultar 学习 no dicionário HSK 2.0" });
    expect(dictionaryRubies).toHaveLength(2);
    expect(dictionaryRubies.map(ruby => ruby.firstChild?.textContent)).toEqual(["学", "习"]);
    expect(dictionaryRubies[0]?.textContent).toContain("xué");
    expect(dictionaryRubies[1]?.textContent).toContain("xí");
  });
});
