/*
 * Direção visual: Margem Editorial. Esta prévia espelha os contratos do leitor original:
 * texto por id, palavras com box SRS, ruby por caractere, captura por range, tradução
 * sentença a sentença e ações preparadas para futura conexão ao ApiService real.
 */
import { useMemo, useState } from "react";
import {
  ArrowLeft, Bookmark, BookOpen, Check, ChevronDown, Copy, Feather, Maximize2,
  Menu, Minus, MoreHorizontal, PanelRight, Plus, RotateCcw, Search, Sparkles,
  Volume2, X,
} from "lucide-react";

type WordStatus = "mastered" | "learning" | "unknown";
type Word = { id: string; hanzi: string; pinyin: string; meaning: string; example: string; box: number; status: WordStatus };
type Line = { original: string; pinyin: string; pinyinChars: string[]; translation: string };

const textModel = {
  id: "demo-rain-city",
  title: "雨后的城市",
  tags: ["HSK 3", "crônica"],
  createdAt: "Hoje",
  original: "雨后的城市有一种安静的光。\n我沿着河边慢慢走，听见远处的钟声。\n每一页都留下了今天值得记住的词。",
  translation: "A cidade depois da chuva tem uma espécie de luz silenciosa.\nCaminhei devagar pela margem do rio e ouvi os sinos ao longe.\nCada página deixou uma palavra que vale a pena lembrar hoje.",
};

const lines: Line[] = [
  { original: "雨后的城市有一种安静的光。", pinyin: "Yǔ hòu de chéngshì yǒu yì zhǒng ānjìng de guāng.", pinyinChars: ["yǔ", "hòu", "de", "chéng", "shì", "yǒu", "yì", "zhǒng", "ān", "jìng", "de", "guāng", ""], translation: "A cidade depois da chuva tem uma espécie de luz silenciosa." },
  { original: "我沿着河边慢慢走，听见远处的钟声。", pinyin: "Wǒ yánzhe hébiān mànmàn zǒu, tīngjiàn yuǎnchù de zhōngshēng.", pinyinChars: ["wǒ", "yán", "zhe", "hé", "biān", "màn", "màn", "zǒu", "", "tīng", "jiàn", "yuǎn", "chù", "de", "zhōng", "shēng", ""], translation: "Caminhei devagar pela margem do rio e ouvi os sinos ao longe." },
  { original: "每一页都留下了今天值得记住的词。", pinyin: "Měi yí yè dōu liúxiàle jīntiān zhíde jìzhù de cí.", pinyinChars: ["měi", "yí", "yè", "dōu", "liú", "xià", "le", "jīn", "tiān", "zhí", "de", "jì", "zhù", "de", "cí", ""], translation: "Cada página deixou uma palavra que vale a pena lembrar hoje." },
];

const initialWords: Word[] = [
  { id: "w1", hanzi: "安静", pinyin: "ānjìng", meaning: "silencioso; tranquilo", example: lines[0].original, box: 2, status: "learning" },
  { id: "w2", hanzi: "沿着", pinyin: "yánzhe", meaning: "ao longo de", example: lines[1].original, box: 4, status: "mastered" },
  { id: "w3", hanzi: "值得", pinyin: "zhíde", meaning: "valer a pena", example: lines[2].original, box: 1, status: "unknown" },
];

const cjk = (char: string) => /[\u3400-\u9fff]/.test(char);
const pinyinTokens = (line: Line) => line.pinyinChars;

export default function Home() {
  const [words, setWords] = useState(initialWords);
  const [showPinyin, setShowPinyin] = useState(true);
  const [captureMode, setCaptureMode] = useState(false);
  const [panelOpen, setPanelOpen] = useState(() => typeof window === "undefined" ? true : window.innerWidth > 680);
  const [activeTab, setActiveTab] = useState("translation");
  const [query, setQuery] = useState("");
  const [selectedWord, setSelectedWord] = useState("安静");
  const [hoveredLine, setHoveredLine] = useState<number | null>(null);
  const [anchor, setAnchor] = useState<{ line: number; char: number } | null>(null);
  const [selection, setSelection] = useState<{ hanzi: string; line: number; start: number; end: number } | null>(null);
  const [hzSize, setHzSize] = useState(30);
  const [pySize, setPySize] = useState(13);
  const [modalOpen, setModalOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [saved, setSaved] = useState(false);

  const charState = useMemo(() => {
    const map = new Map<string, number>();
    words.forEach((word) => Array.from(word.hanzi).filter(cjk).forEach((char) => map.set(char, Math.max(map.get(char) ?? 0, word.box))));
    return map;
  }, [words]);
  const uniqueChars = useMemo(() => Array.from(new Set(Array.from(textModel.original).filter(cjk))), []);
  const mastered = uniqueChars.filter((char) => (charState.get(char) ?? 0) >= 4).length;
  const learning = uniqueChars.filter((char) => { const box = charState.get(char) ?? 0; return box > 0 && box < 4; }).length;
  const unknown = uniqueChars.length - mastered - learning;
  const knownPercent = Math.round(((mastered + learning) / Math.max(1, uniqueChars.length)) * 100);
  const currentWord = words.find((word) => word.hanzi === selectedWord) ?? words[0];
  const visibleWords = words.filter((word) => `${word.hanzi}${word.pinyin}${word.meaning}`.toLowerCase().includes(query.toLowerCase()));

  const notify = (message: string) => { setToast(message); window.setTimeout(() => setToast(""), 2200); };
  const speak = (text: string) => { if (window.speechSynthesis) { window.speechSynthesis.cancel(); const utterance = new SpeechSynthesisUtterance(text); utterance.lang = "zh-CN"; utterance.rate = .85; window.speechSynthesis.speak(utterance); } notify("Áudio reproduzido"); };
  const copy = async (text: string) => { try { await navigator.clipboard.writeText(text); } catch { /* preview fallback */ } notify(`“${text}” copiado`); };
  const wordForChar = (char: string) => words.find((word) => word.hanzi.includes(char));

  const handleRubyClick = (lineIndex: number, charIndex: number, char: string) => {
    if (!captureMode) { const word = wordForChar(char); if (word) { setSelectedWord(word.hanzi); setPanelOpen(true); setActiveTab("translation"); } return; }
    if (!anchor) { setAnchor({ line: lineIndex, char: charIndex }); setSelection(null); return; }
    if (anchor.line !== lineIndex) { setAnchor({ line: lineIndex, char: charIndex }); return; }
    const start = Math.min(anchor.char, charIndex); const end = Math.max(anchor.char, charIndex);
    const hanzi = Array.from(lines[lineIndex].original).slice(start, end + 1).join("");
    setSelection({ hanzi, line: lineIndex, start, end }); setAnchor(null);
  };
  const closeSelection = () => { setAnchor(null); setSelection(null); };
  const markSelection = () => { if (!selection) return; const existing = words.find((word) => word.hanzi === selection.hanzi); if (existing) { setWords(words.map((word) => word.id === existing.id ? { ...word, status: "learning", box: Math.max(2, word.box) } : word)); } else { setWords([...words, { id: `pending-${Date.now()}`, hanzi: selection.hanzi, pinyin: "", meaning: "Pendente de cadastro", example: lines[selection.line].original, box: 1, status: "unknown" }]); } notify(`“${selection.hanzi}” marcado para estudo`); closeSelection(); };
  const registerSelection = () => { if (!selection) return; setSelectedWord(selection.hanzi); setModalOpen(true); closeSelection(); };
  const saveWord = () => { if (!selection && !currentWord) return; const hanzi = selection?.hanzi ?? currentWord.hanzi; if (!words.some((word) => word.hanzi === hanzi)) setWords([...words, { id: `word-${Date.now()}`, hanzi, pinyin: "", meaning: "Novo significado", example: lines[0].original, box: 1, status: "unknown" }]); setModalOpen(false); notify(`“${hanzi}” cadastrado na prévia`); };

  return <main className="reader-shell" id="reader-page">
    <header className="rp-topbar">
      <a className="rp-back" href="#top" aria-label="Voltar"><ArrowLeft size={18} /></a>
      <div className="brand-lockup"><span className="brand-mark"><BookOpen size={18} /></span><span>Leitor</span></div>
      <div className="rp-title-wrap"><span className="rp-title hanzi" id="reader-title">{textModel.title}</span><div className="rp-meta" id="reader-meta"><span className="status-pill">HSK 3</span><span className="meta-muted">{textModel.tags[1]} · {textModel.createdAt}</span></div></div>
      <div className="rp-topbar-actions"><button id="reader-capture-btn" className={`icon-action capture-action ${captureMode ? "is-active" : ""}`} onClick={() => { setCaptureMode(!captureMode); closeSelection(); notify(captureMode ? "Captura encerrada" : "Modo captura ativo"); }} title="Capturar palavras"><Feather size={17} /><span className="desktop-only">{captureMode ? "Sair da captura" : "Capturar"}</span></button><button id="reader-edit-btn" className="icon-action desktop-only" onClick={() => notify("Editor conectado na versão do aplicativo")}><Maximize2 size={17} /> Editar texto</button><button className="icon-action" onClick={() => setPanelOpen(!panelOpen)} title="Abrir painel"><PanelRight size={17} /></button><button id="rp-overflow-btn" className="icon-action desktop-only" onClick={() => notify("Ações originais preservadas no aplicativo")}><MoreHorizontal size={18} /></button></div>
    </header>

    <div className="rp-secondary-bar"><button id="reader-pinyin-toggle" className="pinyin-control" onClick={() => setShowPinyin(!showPinyin)} aria-pressed={showPinyin}><span className={`toggle-dot ${showPinyin ? "on" : ""}`} /> Pinyin <strong>{showPinyin ? "ligado" : "desligado"}</strong></button><div className="reading-progress knowledge-progress" aria-label={`${knownPercent}% de cobertura lexical`}><span className="progress-label">Cobertura lexical</span><div className="progress-track"><span style={{ width: `${knownPercent}%` }} />{[mastered, learning, unknown].map((_, index) => <i key={index} className="progress-dot" style={{ left: `${[Math.max(8, mastered / Math.max(1, uniqueChars.length) * 100), Math.max(12, (mastered + learning / 2) / Math.max(1, uniqueChars.length) * 100), 94][index]}%` }} />)}</div><span className="progress-value">{knownPercent}%</span></div><button className="mobile-only panel-open-button" onClick={() => setPanelOpen(true)}><Menu size={16} /> Painel</button></div>

    <div className="rp-vocab-bar" id="rp-vocab-bar"><div className="vocab-summary"><span className="eyebrow">VOCABULÁRIO</span><strong>{knownPercent}% cobertas no texto</strong></div><div className="vocab-stats"><span><i className="dot mastered" /> {mastered} consolidadas</span><span><i className="dot learning" /> {learning} aprendendo</span><span><i className="dot unknown" /> {unknown} desconhecidas</span></div></div>
    {captureMode && <div className="rp-capture-bar" id="rp-capture-bar"><Sparkles size={15} /><span>{anchor ? "Selecione outro caractere para confirmar o intervalo — ou toque no mesmo." : "Selecione um hanzi — toque em outro para marcar um intervalo."}</span><button onClick={() => { setCaptureMode(false); closeSelection(); }}><X size={14} /></button></div>}

    <div className="rp-body" id="top"><article className="rp-text-col" id="reader-body"><div className="reading-kicker"><span>01</span><span className="line" /><span>CHUVA &amp; MEMÓRIA</span></div><h1>{textModel.title}</h1><p className="lead">Uma pequena crônica sobre caminhar, escutar e guardar palavras depois da chuva.</p><div className="reading-rule" />
      <div className="reading-content" style={{ "--hz-size": `${hzSize}px`, "--py-size": `${pySize}px` } as React.CSSProperties}>{lines.map((line, lineIndex) => <section key={line.original} className={`reading-block reader-line ${hoveredLine === lineIndex ? "hl" : ""}`} data-idx={lineIndex} onMouseEnter={() => setHoveredLine(lineIndex)} onMouseLeave={() => setHoveredLine(null)}><div className="paragraph-index">{String(lineIndex + 1).padStart(2, "0")}</div><div className="paragraph-copy"><div className="hanzi-line" aria-label={`Linha ${lineIndex + 1}`}>{Array.from(line.original).map((char, charIndex) => { const active = selection?.line === lineIndex && charIndex >= selection.start && charIndex <= selection.end; const isAnchor = anchor?.line === lineIndex && anchor.char === charIndex; const word = wordForChar(char); return cjk(char) ? <ruby key={`${char}-${charIndex}`} className={`ruby-char ${active ? "selected" : ""} ${isAnchor ? "anchor" : ""} ${word ? "vocab-hit" : ""}`} data-ch={char} data-line-idx={lineIndex} data-char-idx={charIndex} onClick={() => handleRubyClick(lineIndex, charIndex, char)}>{char}<rt>{showPinyin ? pinyinTokens(line)[charIndex] : ""}</rt></ruby> : <span key={`${char}-${charIndex}`} className="punct">{char}</span>; })}</div><p className="translation-line">{line.translation}</p></div>{selection?.line === lineIndex && <div className="sel-anchor-popup"><span className="sel-anchor-hanzi">{selection.hanzi}</span><button className="sel-anchor-btn sel-anchor-btn--secondary" onClick={() => speak(selection.hanzi)}><Volume2 size={14} /></button><button className="sel-anchor-btn sel-anchor-btn--secondary" onClick={() => copy(selection.hanzi)}><Copy size={13} /> Copiar</button><button className="sel-anchor-btn sel-anchor-btn--mark" onClick={markSelection}><Bookmark size={13} /> Marcar</button><button className="sel-anchor-btn sel-anchor-btn--register" onClick={registerSelection}><Plus size={13} /> Cadastrar</button><button className="sel-anchor-btn sel-anchor-btn--close" onClick={closeSelection}><X size={13} /></button></div>}</section>)}</div><div className="reading-footer"><span><Bookmark size={15} /> {words.length} palavras no vocabulário</span><span>Texto {textModel.id}</span></div></article>

      <aside id="reader-panel" className={`rp-panel ${panelOpen ? "is-open" : ""}`} aria-label="Painel do leitor"><div className="panel-mobile-head"><span className="sheet-handle" /><button onClick={() => setPanelOpen(false)} aria-label="Fechar painel"><X size={18} /></button></div><div className="rp-tabs" role="tablist">{[["translation", "Tradução"], ["progress", "Progresso"], ["settings", "Ajustes"]].map(([key, label]) => <button key={key} className={`rp-tab ${activeTab === key ? "active" : ""}`} onClick={() => setActiveTab(key)} role="tab" aria-selected={activeTab === key}>{label}</button>)}</div><div className="rp-panel-scroll-body">
        {activeTab === "translation" && <div className="panel-content" id="rp-tab-translation"><div className="panel-label"><span>TRADUÇÃO SINCRONIZADA</span><span className="panel-count">{hoveredLine === null ? "passe o cursor" : `linha ${hoveredLine + 1}`}</span></div><div className="translation-support">{hoveredLine !== null ? <><span className="support-kicker">LINHA {hoveredLine + 1} EM FOCO</span><p>{lines[hoveredLine].translation}</p></> : <><span className="support-kicker">TRADUÇÃO DE APOIO</span><p>Passe o cursor sobre uma linha para destacar apenas a sentença correspondente.</p></>}</div><div className="panel-section"><div className="section-heading"><span>Palavras deste texto</span><span className="small-muted">{visibleWords.length}/{words.length}</span></div><div className="search-box"><Search size={15} /><input placeholder="Buscar palavra, pinyin ou significado" value={query} onChange={(event) => setQuery(event.target.value)} /></div><div className="word-list">{visibleWords.map((word) => <button key={word.id} className={`word-row ${selectedWord === word.hanzi ? "selected" : ""}`} onClick={() => setSelectedWord(word.hanzi)}><span className={`dot ${word.status}`} /><span className="row-hanzi">{word.hanzi}</span><span className="row-meaning">{word.meaning}</span><ChevronDown size={14} /></button>)}</div></div><button className="primary-button" onClick={() => setModalOpen(true)}><Plus size={16} /> Cadastrar palavra</button></div>}
        {activeTab === "progress" && <div className="panel-content" id="rp-tab-progress"><div className="panel-label"><span>COBERTURA DE VOCABULÁRIO</span></div><div className="knowledge-card"><div className="knowledge-number"><strong>{knownPercent}</strong><span>%</span></div><div><strong>Conhecimento no texto</strong><p>{mastered} caracteres consolidados, {learning} em aprendizagem e {unknown} ainda desconhecidos.</p></div></div><div className="segmented-progress"><span className="seg-mastered" style={{ width: `${mastered / Math.max(1, uniqueChars.length) * 100}%` }} /><span className="seg-learning" style={{ width: `${learning / Math.max(1, uniqueChars.length) * 100}%` }} /><span className="seg-unknown" style={{ width: `${unknown / Math.max(1, uniqueChars.length) * 100}%` }} /></div><div className="metric-list"><div><span>Consolidadas</span><strong>{mastered}</strong></div><div><span>Aprendendo</span><strong>{learning}</strong></div><div><span>Desconhecidas</span><strong>{unknown}</strong></div></div><div className="knowledge-note"><Bookmark size={15} /><span>O cálculo considera caracteres únicos do texto e o maior box SRS das palavras que os cobrem.</span></div></div>}
        {activeTab === "settings" && <div className="panel-content" id="rp-tab-settings"><div className="panel-label"><span>CONFORTO DE LEITURA</span></div><div className="settings-card"><div className="setting-row"><div><strong>Mostrar pinyin</strong><small>Preferência equivalente a reader-pref-pinyin</small></div><button id="settings-pinyin-toggle" className={`switch ${showPinyin ? "on" : ""}`} onClick={() => setShowPinyin(!showPinyin)} aria-label="Alternar pinyin"><span /></button></div><div className="setting-row"><div><strong>Tamanho do hanzi</strong><small id="rfs-hz-label">{hzSize}px</small></div><div className="size-control"><button id="rfs-hz-down" onClick={() => setHzSize(Math.max(22, hzSize - 2))}><Minus size={14} /></button><button id="rfs-hz-up" onClick={() => setHzSize(Math.min(42, hzSize + 2))}><Plus size={14} /></button></div></div><div className="setting-row"><div><strong>Tamanho do pinyin</strong><small id="rfs-py-label">{pySize}px</small></div><div className="size-control"><button id="rfs-py-down" onClick={() => setPySize(Math.max(10, pySize - 1))}><Minus size={14} /></button><button id="rfs-py-up" onClick={() => setPySize(Math.min(18, pySize + 1))}><Plus size={14} /></button></div></div></div><button id="rfs-restore" className="secondary-button" onClick={() => { setHzSize(30); setPySize(13); setShowPinyin(true); notify("Preferências restauradas"); }}><RotateCcw size={15} /> Restaurar padrões</button></div>}
      </div></aside>
    </div>

    <div className="mobile-panel-tab" onClick={() => setPanelOpen(true)}><PanelRight size={15} /> Abrir painel</div>
    {selection && <><div id="sel-sheet-overlay" className="mobile-selection-overlay" onClick={closeSelection} /><div id="sel-sheet" className="mobile-selection-sheet" role="dialog" aria-label="Ações para seleção"><span className="sheet-handle" /><div className="selection-sheet-title"><span className="selected-hanzi">{selection.hanzi}</span><button onClick={closeSelection}><X size={17} /></button></div><div className="selection-sheet-actions"><button onClick={() => speak(selection.hanzi)}><Volume2 size={17} /> Ouvir</button><button onClick={() => copy(selection.hanzi)}><Copy size={17} /> Copiar</button><button onClick={markSelection}><Bookmark size={17} /> Marcar</button><button onClick={registerSelection}><Plus size={17} /> Cadastrar</button></div></div></>}
    {modalOpen && <div className="modal-backdrop" onClick={() => setModalOpen(false)}><div id="quick-add-overlay" className="quick-modal" onClick={(event) => event.stopPropagation()}><div className="modal-heading"><div><span className="eyebrow">NOVA PALAVRA</span><h2>Cadastrar palavra</h2></div><button id="qa-close" onClick={() => setModalOpen(false)}><X size={18} /></button></div><label>Hanzi<input id="qa-hanzi" value={selection?.hanzi ?? currentWord.hanzi} readOnly /></label><label>Pinyin<input id="qa-pinyin" defaultValue={selection ? "" : currentWord.pinyin} /></label><label>Significado <span>*</span><input id="qa-meaning" placeholder="tradução em português" autoFocus /></label><label>Frase de exemplo<textarea id="qa-example" rows={3} defaultValue={selection ? lines[selection.line].original : currentWord.example} /></label><div className="modal-actions"><button id="qa-cancel" className="secondary-button" onClick={() => setModalOpen(false)}>Cancelar</button><button id="qa-save" className="primary-button" onClick={saveWord}><Check size={16} /> Salvar</button></div></div></div>}
    {toast && <div id="toast" className="toast">{toast}</div>}
  </main>;
}
