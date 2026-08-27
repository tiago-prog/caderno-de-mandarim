// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MiniPlecoCard } from "./MiniPlecoCard";

const baseEntry = { id: "candidate-1", simplified: "打交道", traditional: "打交道", pinyin: "dǎ jiāodào", pinyinNumbered: "da3 jiao1 dao4", meaningsEn: ["to have dealings"], meaningsPtBr: ["ter contato; lidar com"], partOfSpeechPtBr: ["verbo"], labels: [], hsk: { system: "HSK" as const, version: "2.0" as const, firstLevel: 4, cumulativeLevels: [1, 2, 3, 4] }, dictionaryKind: "hsk2" as const, translation: { status: "editorial_draft", reviewedByHuman: false, confidence: "medium", needsReview: true, notes: null }, source: null };

describe("MiniPlecoCard", () => {
  afterEach(() => cleanup());

  it("prioriza a camada editorial PT-BR e preserva a referência inglesa separada", () => {
    render(<MiniPlecoCard entry={baseEntry} onSpeak={vi.fn()} onAdd={vi.fn()} adding={false} />);
    expect(screen.getByText("PORTUGUÊS")).toBeTruthy();
    expect(screen.getByText("ter contato; lidar com")).toBeTruthy();
    expect(screen.getByText("Referência original em inglês")).toBeTruthy();
  });

  it("identifica o inglês quando uma tradução editorial ainda não existe", () => {
    render(<MiniPlecoCard entry={{ ...baseEntry, meaningsPtBr: [] }} onSpeak={vi.fn()} onAdd={vi.fn()} adding={false} />);
    expect(screen.getByText("REFERÊNCIA EM INGLÊS")).toBeTruthy();
    expect(screen.queryByText("Referência original em inglês")).toBeNull();
  });

  it("identifica complementos aprovados sem atribuir-lhes um nível HSK", () => {
    render(<MiniPlecoCard entry={{ ...baseEntry, id: "supplement-men", simplified: "们", traditional: "們", pinyin: "men", pinyinNumbered: "men5", meaningsPtBr: ["sufixo de plural para pessoas"], hsk: null, dictionaryKind: "supplementary", translation: { status: "reviewed", reviewedByHuman: true, confidence: "high", needsReview: false, notes: "Complemento aprovado" } }} onSpeak={vi.fn()} onAdd={vi.fn()} adding={false} />);
    expect(screen.getByText("DICIONÁRIO · COMPLEMENTO")).toBeTruthy();
    expect(screen.queryByText(/HSK 4/)).toBeNull();
  });
});
