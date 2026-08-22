import { pinyin } from "pinyin-pro";
import { isCjk } from "./learning";

export type ReaderCharacterToken = { character: string; pinyin: string };

export function tokenizeReaderLines(lines: string[]): ReaderCharacterToken[][] {
  return lines.map(line => Array.from(line).map(character => ({
    character,
    pinyin: isCjk(character) ? pinyin(character, { toneType: "symbol" }) : "",
  })));
}

export type ContextualVocabularyLookup<T> = { words: T[]; candidateCount: number };
export type VocabularyIndex<T> = { byCharacter: Map<string, T[]>; words: T[] };

export function createVocabularyIndex<T extends { id: string | number; hanzi: string }>(words: T[]): VocabularyIndex<T> {
  const byCharacter = new Map<string, T[]>();
  words.forEach(word => {
    Array.from(new Set(Array.from(word.hanzi).filter(isCjk))).forEach(character => {
      byCharacter.set(character, [...(byCharacter.get(character) || []), word]);
    });
  });
  return { byCharacter, words };
}

/** Limita candidatos por caractere, preservando a confirmação semântica final da sequência completa. */
export function contextualVocabularyFromIndex<T extends { id: string | number; hanzi: string }>(index: VocabularyIndex<T>, source?: string): ContextualVocabularyLookup<T> {
  if (!source) return { words: [], candidateCount: 0 };
  const candidates = new Map<string | number, T>();
  Array.from(new Set(Array.from(source).filter(isCjk))).forEach(character => (index.byCharacter.get(character) || []).forEach(word => candidates.set(word.id, word)));
  const emitted = new Set<string | number>();
  const words = index.words.filter(word => candidates.has(word.id) && source.includes(word.hanzi) && !emitted.has(word.id) && (emitted.add(word.id), true));
  return { words, candidateCount: candidates.size };
}

export type ReaderDerivationProfile = {
  cjkCharacters: number;
  pinyinLookupsPerRender: number;
  contextualWordComparisons: number;
};

export type ReaderRuntimeDiagnostic = ReaderDerivationProfile & {
  kind: "reader-derivation";
  render: number;
};

export type ReaderDocumentDiagnostic = {
  kind: "reader-document-derivation";
  render: number;
  cjkCharacters: number;
  pinyinLookupsPerRender: number;
};

/**
 * Estima somente trabalho derivado do texto já carregado: não retém nem envia conteúdo.
 * O leitor anterior recalculava pinyin por caractere e percorria a lista de palavras para
 * o texto completo e novamente a cada troca de sentença ativa.
 */
export function profileReaderDerivations(lines: string[], wordCount: number): ReaderDerivationProfile {
  const cjkCharacters = lines.reduce((total, line) => total + Array.from(line).filter(isCjk).length, 0);
  return {
    cjkCharacters,
    pinyinLookupsPerRender: cjkCharacters,
    contextualWordComparisons: wordCount * (lines.length + 1),
  };
}

export function createReaderRuntimeDiagnostic(lines: string[], pinyinLookupsPerRender: number, contextualWordComparisons: number, render: number): ReaderRuntimeDiagnostic {
  const cjkCharacters = lines.reduce((total, line) => total + Array.from(line).filter(isCjk).length, 0);
  return {
    kind: "reader-derivation",
    render,
    cjkCharacters,
    pinyinLookupsPerRender,
    contextualWordComparisons,
  };
}

/** Guarda somente contadores locais em desenvolvimento; não envia texto, palavras ou traduções. */
export function recordReaderRuntimeDiagnostic(diagnostic: ReaderRuntimeDiagnostic) {
  if (!import.meta.env.DEV || typeof window === "undefined") return;
  const scope = window as typeof window & { __readerDiagnostics?: ReaderRuntimeDiagnostic[] };
  scope.__readerDiagnostics = [...(scope.__readerDiagnostics || []), diagnostic].slice(-40);
  console.debug("[Reader performance]", diagnostic);
}

export function createReaderDocumentDiagnostic(lines: string[], pinyinLookupsPerRender: number, render: number): ReaderDocumentDiagnostic {
  const cjkCharacters = lines.reduce((total, line) => total + Array.from(line).filter(isCjk).length, 0);
  return { kind: "reader-document-derivation", render, cjkCharacters, pinyinLookupsPerRender };
}

/** Guarda apenas contadores derivados do documento em desenvolvimento. */
export function recordReaderDocumentDiagnostic(diagnostic: ReaderDocumentDiagnostic) {
  if (!import.meta.env.DEV || typeof window === "undefined") return;
  const scope = window as typeof window & { __readerDocumentDiagnostics?: ReaderDocumentDiagnostic[] };
  scope.__readerDocumentDiagnostics = [...(scope.__readerDocumentDiagnostics || []), diagnostic].slice(-40);
  console.debug("[Reader document performance]", diagnostic);
}
