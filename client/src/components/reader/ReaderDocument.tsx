import { Check, RotateCcw, Volume2 } from "lucide-react";
import * as React from "react";
import { CSSProperties, useEffect, useRef } from "react";
import { formatDate, isCjk, LearningText } from "@/lib/learning";
import { createReaderDocumentDiagnostic, recordReaderDocumentDiagnostic } from "@/lib/readerPerformance";
import { isPinyinVisible, PinyinMode } from "@/lib/pinyinMode";
import { SelectionRange } from "./readerMachine";
import { MiniPlecoEntry, MiniPlecoToken } from "@/lib/miniPleco";
import "./readerFullTranslation.css";

type ReaderDocumentProps = {
  text: LearningText;
  lines: string[];
  lineTokens: { character: string; pinyin: string }[][];
  translations: string[];
  fullTranslation?: string;
  charBoxes: Map<string, number>;
  capture: boolean;
  anchor: { line: number; index: number } | null;
  selection: SelectionRange | null;
  activeLine: number | null;
  pinyinMode: PinyinMode;
  inlineTranslationVisible: boolean;
  adaptivePinyinSupport: Map<string, boolean>;
  hanziSize: number;
  pinyinSize: number;
  onLineActive: (line: number) => void;
  onCharacterSelect: (line: number, index: number, character: string) => void;
  onSpeak: (value: string) => void;
  onCompletionToggle: () => void;
  completionPending: boolean;
  dictionaryLines?: MiniPlecoToken[][];
  onDictionarySelect?: (entry: MiniPlecoEntry, line: number) => void;
};

export function ReaderDocument({ text, lines, lineTokens, translations, fullTranslation, charBoxes, capture, anchor, selection, activeLine, pinyinMode, inlineTranslationVisible, adaptivePinyinSupport, hanziSize, pinyinSize, onLineActive, onCharacterSelect, onSpeak, onCompletionToggle, completionPending, dictionaryLines, onDictionarySelect }: ReaderDocumentProps) {
  const renderCountRef = useRef(0);
  const [hoveredCharacter, setHoveredCharacter] = React.useState<string | null>(null);
  useEffect(() => {
    renderCountRef.current += 1;
    recordReaderDocumentDiagnostic(createReaderDocumentDiagnostic(lines, 0, renderCountRef.current));
  }, [lines]);

  return <article className="reader-next-document-scroll">
    <div className="reader-next-document" style={{ "--hanzi-size": `${hanziSize}px`, "--pinyin-size": `${pinyinSize}px` } as CSSProperties}>
      <div className="reader-next-kicker"><span>01</span><i /><span>LEITURA</span></div>
      <h1>{text.title}</h1>
      <div className="reader-next-rule" />
      <div className="reader-next-lines" aria-label="Texto de estudo">
        {lines.map((line, lineIndex) => <section key={`${line}-${lineIndex}`} className={`reader-next-line ${activeLine === lineIndex ? "active" : ""}`} onMouseEnter={() => onLineActive(lineIndex)} onFocus={() => onLineActive(lineIndex)} onTouchStart={() => onLineActive(lineIndex)}>
          <span className="reader-next-line-number">{String(lineIndex + 1).padStart(2, "0")}</span>
          <div className="reader-next-line-copy">
            <div className="reader-next-hanzi-line">
              {(capture || !dictionaryLines || !onDictionarySelect) ? (lineTokens[lineIndex] || []).map(({ character, pinyin: characterPinyin }, index) => {
                const selected = selection?.line === lineIndex && index >= selection.start && index <= selection.end;
                const anchored = anchor?.line === lineIndex && anchor.index === index;
                const interactive = capture || (charBoxes.get(character) || 0) > 0;
                if (!isCjk(character)) return <span key={`${character}-${index}`} className="reader-next-punctuation">{character}</span>;
                const pinyinVisible = isPinyinVisible(pinyinMode, character, adaptivePinyinSupport, hoveredCharacter === character ? new Set([character]) : new Set());
                return <ruby key={`${character}-${index}`} className={`reader-next-ruby ${(charBoxes.get(character) || 0) > 0 ? "known" : ""} ${selected ? "selected" : ""} ${anchored ? "anchored" : ""}`} role={interactive ? "button" : undefined} tabIndex={interactive ? 0 : undefined} aria-label={interactive ? `${capture ? "Selecionar" : "Consultar"} ${character}` : undefined} onMouseEnter={() => !capture && setHoveredCharacter(character)} onMouseLeave={() => setHoveredCharacter(null)} onFocus={() => !capture && setHoveredCharacter(character)} onBlur={() => setHoveredCharacter(null)} onClick={() => onCharacterSelect(lineIndex, index, character)} onKeyDown={event => { if (interactive && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); onCharacterSelect(lineIndex, index, character); } }}>{character}<rt>{pinyinVisible ? characterPinyin : ""}</rt></ruby>;
              }) : (dictionaryLines[lineIndex] || []).map(({ value, entry }, index) => {
                if (!entry) return <span key={`${value}-${index}`} className={isCjk(value) ? "reader-next-ruby reader-next-ruby--unmatched" : "reader-next-punctuation"}>{value}</span>;
                const pinyinVisible = pinyinMode === "always" || (pinyinMode === "adaptive" && Array.from(value).some(character => isPinyinVisible(pinyinMode, character, adaptivePinyinSupport, new Set())));
                return <button type="button" key={`${entry.id}-${index}`} className="reader-next-dictionary-token" aria-label={`Consultar ${entry.simplified} no dicionário HSK 2.0`} onClick={() => onDictionarySelect(entry, lineIndex)}><ruby><span>{value}</span><rt>{pinyinVisible ? entry.pinyin : ""}</rt></ruby></button>;
              })}
            </div>
            {inlineTranslationVisible && translations.length === lines.length && <p className={`reader-next-translation ${translations[lineIndex] ? "" : "missing"}`}>{translations[lineIndex] || "Tradução não definida para esta sentença."}</p>}
          </div>
          <button className="reader-next-line-speak" aria-label={`Ouvir sentença ${lineIndex + 1}`} onClick={() => onSpeak(line)}><Volume2 size={15} /></button>
        </section>)}
      </div>
      {inlineTranslationVisible && fullTranslation && <section className="reader-next-full-translation" aria-label="Tradução do texto"><span>TRADUÇÃO DO TEXTO</span><p>{fullTranslation}</p></section>}
      <footer className={`reader-next-footer ${text.readingStatus === "completed" ? "completed" : ""}`}>
        <span>{text.readingStatus === "completed" ? <><Check size={14} />Concluído em {formatDate(text.completedAt)}</> : "Leitura em andamento"}</span>
        <button onClick={onCompletionToggle} disabled={completionPending}>{text.readingStatus === "completed" ? <><RotateCcw size={15} />Desconcluir</> : <><Check size={15} />Concluir leitura</>}</button>
      </footer>
    </div>
  </article>;
}
