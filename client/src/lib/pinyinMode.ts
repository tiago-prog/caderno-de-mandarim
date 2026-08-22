import { isCjk, LearningWord } from "./learning";

export const pinyinModes = ["always", "adaptive", "on-demand"] as const;
export type PinyinMode = (typeof pinyinModes)[number];

/** Em modo adaptativo, qualquer ocorrência ainda nova preserva o apoio de leitura do caractere. */
export function createAdaptivePinyinSupport(words: LearningWord[]): Map<string, boolean> {
  const knownCharacters = new Set<string>();
  const needsSupport = new Set<string>();
  words.forEach(word => Array.from(word.hanzi).filter(isCjk).forEach(character => {
    knownCharacters.add(character);
    if (word.box < 4) needsSupport.add(character);
  }));
  return new Map(Array.from(knownCharacters).map(character => [character, needsSupport.has(character)]));
}

export function isPinyinVisible(mode: PinyinMode, character: string, adaptiveSupport: Map<string, boolean>, revealedCharacters: ReadonlySet<string> = new Set()): boolean {
  if (!isCjk(character)) return false;
  if (mode === "always") return true;
  if (revealedCharacters.has(character)) return true;
  if (mode === "on-demand") return false;
  return adaptiveSupport.get(character) ?? true;
}
