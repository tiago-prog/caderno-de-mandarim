import { ChevronDown, Minus, Plus, RotateCcw, Search } from "lucide-react";
import { MiniPlecoCard } from "./MiniPlecoCard";
import { MiniPlecoEntry, MiniPlecoToken } from "@/lib/miniPleco";
import * as React from "react";
import { boxLabel, LearningWord, wordStatus } from "@/lib/learning";
import { PinyinMode } from "@/lib/pinyinMode";
import "./readerPinyinModes.css";
import { ReaderTab } from "./readerMachine";

type ReaderContextPanelProps = {
  idPrefix: string;
  tab: ReaderTab;
  onTabChange: (tab: ReaderTab) => void;
  activeLine: number | null;
  translation?: string;
  translationScope?: "sentence" | "text" | "none";
  words: LearningWord[];
  query: string;
  onQueryChange: (value: string) => void;
  activeWordId: string | null;
  onActiveWordChange: (id: string) => void;
  percent: number;
  mastered: number;
  learning: number;
  unknown: number;
  pinyinMode: PinyinMode;
  inlineTranslationVisible: boolean;
  hanziSize: number;
  pinyinSize: number;
  onPreferenceChange: (changes: Partial<{ pinyinMode: PinyinMode; inlineTranslationVisible: boolean; hanziSize: number; pinyinSize: number }>) => void;
  dictionaryToken?: MiniPlecoToken | null;
  dictionaryEntry?: MiniPlecoEntry | null;
  dictionarySourceSentence?: string;
  dictionarySourceTextTitle?: string;
  onDictionarySpeak?: (value: string) => void;
  onDictionaryAdd?: () => void;
  dictionaryAdding?: boolean;
};

const tabs: Array<{ id: ReaderTab; label: string }> = [{ id: "translation", label: "Tradução" }, { id: "dictionary", label: "Dicionário" }, { id: "progress", label: "Progresso" }, { id: "settings", label: "Ajustes" }];

export function ReaderContextPanel({ idPrefix, tab, onTabChange, activeLine, translation, translationScope = translation ? "sentence" : "none", words, query, onQueryChange, activeWordId, onActiveWordChange, percent, mastered, learning, unknown, pinyinMode, inlineTranslationVisible, hanziSize, pinyinSize, onPreferenceChange, dictionaryToken = null, dictionaryEntry = null, dictionarySourceSentence, dictionarySourceTextTitle, onDictionarySpeak = () => undefined, onDictionaryAdd = () => undefined, dictionaryAdding = false }: ReaderContextPanelProps) {
  const pinyinModeHelp = pinyinMode === "always" ? "O pinyin permanece visível durante toda a leitura." : pinyinMode === "adaptive" ? "O pinyin aparece em palavras novas ou ainda em aprendizagem." : "O pinyin permanece oculto durante toda a leitura.";
  return <section className="reader-next-context" aria-label="Contexto da leitura">
    <div className="reader-next-tabs" role="tablist" aria-label="Seções do painel">{tabs.map(item => <button key={item.id} id={`${idPrefix}-tab-${item.id}`} role="tab" aria-selected={tab === item.id} className={tab === item.id ? "active" : ""} onClick={() => onTabChange(item.id)}>{item.label}</button>)}</div>
    <div className="reader-next-context-scroll" role="tabpanel" aria-labelledby={`${idPrefix}-tab-${tab}`}>
      {tab === "translation" && <>
        <div className="reader-next-translation-support"><span>{translationScope === "text" ? "TRADUÇÃO DO TEXTO" : "TRADUÇÃO DE APOIO"}</span>{translationScope === "sentence" && activeLine !== null && <small>Sentença {String(activeLine + 1).padStart(2, "0")}</small>}<p>{translationScope === "none" ? "Este texto ainda não possui tradução." : translation || "Este texto ainda não possui tradução."}</p></div>
        <div className="reader-next-context-section"><div className="reader-next-section-title"><h2>{activeLine === null ? "Palavras deste texto" : `Palavras da sentença ${String(activeLine + 1).padStart(2, "0")}`}</h2><span>{words.length}</span></div><div className="reader-next-search"><label className="sr-only" htmlFor={`${idPrefix}-word-search`}>Buscar no vocabulário do contexto</label><Search size={15} /><input id={`${idPrefix}-word-search`} value={query} onChange={event => onQueryChange(event.target.value)} placeholder="Buscar palavra" /></div>{words.map(word => <button type="button" className={`reader-next-word ${activeWordId === word.id ? "active" : ""}`} aria-pressed={activeWordId === word.id} key={word.id} onClick={() => onActiveWordChange(word.id)}><i className={`status-dot ${wordStatus(word.box)}`} /><strong>{word.hanzi}</strong><span>{word.meaning}</span><small>{boxLabel(word.box)}</small><ChevronDown size={14} /></button>)}</div>
      </>}
      {tab === "dictionary" && <MiniPlecoCard token={dictionaryToken} entry={dictionaryEntry} sourceSentence={dictionarySourceSentence} sourceTextTitle={dictionarySourceTextTitle} onSpeak={onDictionarySpeak} onAdd={onDictionaryAdd} adding={dictionaryAdding} />}
      {tab === "progress" && <div className="reader-next-progress"><div className="reader-next-progress-hero"><strong>{percent}%</strong><div><span>CONHECIMENTO NO TEXTO</span><p>O percentual considera caracteres únicos associados ao seu vocabulário.</p></div></div><div className="reader-next-progress-grid"><div><strong>{mastered}</strong><span>consolidadas</span></div><div><strong>{learning}</strong><span>aprendendo</span></div><div><strong>{unknown}</strong><span>desconhecidas</span></div></div></div>}
      {tab === "settings" && <div className="reader-next-settings"><span>CONFORTO DE LEITURA</span><div><label>Modo de pinyin</label><span className="reader-next-pinyin-modes" role="group" aria-label="Modo de pinyin"><button className={pinyinMode === "always" ? "active" : ""} aria-pressed={pinyinMode === "always"} onClick={() => onPreferenceChange({ pinyinMode: "always" })}>Sempre</button><button className={pinyinMode === "adaptive" ? "active" : ""} aria-pressed={pinyinMode === "adaptive"} onClick={() => onPreferenceChange({ pinyinMode: "adaptive" })}>Adaptativo</button><button className={pinyinMode === "off" ? "active" : ""} aria-pressed={pinyinMode === "off"} onClick={() => onPreferenceChange({ pinyinMode: "off" })}>Desligado</button></span><p className="reader-next-pinyin-mode-help">{pinyinModeHelp}</p></div><div><label>Tradução abaixo das sentenças</label><span className="reader-next-pinyin-modes" role="group" aria-label="Visibilidade da tradução abaixo das sentenças"><button className={inlineTranslationVisible ? "active" : ""} aria-pressed={inlineTranslationVisible} onClick={() => onPreferenceChange({ inlineTranslationVisible: true })}>Mostrar</button><button className={!inlineTranslationVisible ? "active" : ""} aria-pressed={!inlineTranslationVisible} onClick={() => onPreferenceChange({ inlineTranslationVisible: false })}>Ocultar</button></span><p className="reader-next-pinyin-mode-help">Mesmo oculta no texto, a tradução continua disponível na aba Tradução.</p></div><div><label>Tamanho do hanzi</label><span className="reader-next-stepper"><button aria-label="Diminuir tamanho do hanzi" onClick={() => onPreferenceChange({ hanziSize: Math.max(22, hanziSize - 2) })}><Minus size={14} /></button><b>{hanziSize}</b><button aria-label="Aumentar tamanho do hanzi" onClick={() => onPreferenceChange({ hanziSize: Math.min(42, hanziSize + 2) })}><Plus size={14} /></button></span></div><div><label>Tamanho do pinyin</label><span className="reader-next-stepper"><button aria-label="Diminuir tamanho do pinyin" onClick={() => onPreferenceChange({ pinyinSize: Math.max(10, pinyinSize - 1) })}><Minus size={14} /></button><b>{pinyinSize}</b><button aria-label="Aumentar tamanho do pinyin" onClick={() => onPreferenceChange({ pinyinSize: Math.min(18, pinyinSize + 1) })}><Plus size={14} /></button></span></div><button className="reader-next-reset" onClick={() => onPreferenceChange({ pinyinMode: "always", inlineTranslationVisible: true, hanziSize: 30, pinyinSize: 13 })}><RotateCcw size={15} />Restaurar padrões</button></div>}
    </div>
  </section>;
}
