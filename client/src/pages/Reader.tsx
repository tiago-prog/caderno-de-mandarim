import { BackToLibrary, LearningShell } from "@/components/LearningShell";
import { boxLabel, formatDate, isCjk, LearningText, LearningWord, sentenceSplit, wordStatus } from "@/lib/learning";
import { contextualVocabulary, openPanelSurface, selectWordSurface, selectionSheetDragOffset, shouldDismissSelectionSheet, toggleCaptureSurface } from "@/lib/readerInteraction";
import { trpc } from "@/lib/trpc";
import { pinyin } from "pinyin-pro";
import { Bookmark, Check, ChevronDown, Copy, Feather, Menu, Minus, PanelRight, Plus, RotateCcw, Search, Volume2, X } from "lucide-react";
import { CSSProperties, FormEvent, PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useLocation, useRoute } from "wouter";

type Selection = { line: number; start: number; end: number; hanzi: string };

const pyFor = (character: string) => isCjk(character) ? pinyin(character, { toneType: "symbol" }) : "";

export default function Reader() {
  const [, params] = useRoute("/reader/:id");
  const [, navigate] = useLocation();
  const id = params?.id || "";
  const { data, isLoading } = trpc.learning.bootstrap.useQuery();
  const utils = trpc.useUtils();
  const [showPinyin, setShowPinyin] = useState(true);
  const [hzSize, setHzSize] = useState(30);
  const [pySize, setPySize] = useState(13);
  const [panelOpen, setPanelOpen] = useState(false);
  const [tab, setTab] = useState<"translation" | "progress" | "settings">("translation");
  const [capture, setCapture] = useState(false);
  const [anchor, setAnchor] = useState<{ line: number; index: number } | null>(null);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const [activeLine, setActiveLine] = useState<number | null>(null);
  const [activeWordId, setActiveWordId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [registerOpen, setRegisterOpen] = useState(false);
  const [selectionSheetDrag, setSelectionSheetDrag] = useState(0);
  const [selectionSheetDragging, setSelectionSheetDragging] = useState(false);
  const [wordForm, setWordForm] = useState({ pinyin: "", meaning: "", notes: "" });
  const panelCloseRef = useRef<HTMLButtonElement>(null);
  const panelTriggerRef = useRef<HTMLElement | null>(null);
  const selectionDragStartRef = useRef<{ y: number; time: number } | null>(null);

  const text = (data?.texts.find(item => item.id === id) ?? null) as LearningText | null;
  const words = (data?.words || []) as LearningWord[];
  const touch = trpc.learning.text.touch.useMutation();
  const setCompletion = trpc.learning.text.setCompletion.useMutation({
    onSuccess: result => {
      utils.learning.bootstrap.invalidate();
      toast.success(result.completed ? "Texto marcado como concluído" : "Leitura reaberta");
    },
  });
  const createPending = trpc.learning.pending.create.useMutation({
    onSuccess: () => {
      utils.learning.bootstrap.invalidate();
      toast.success("Captura guardada nas pendências");
      closeSelection();
    },
  });
  const createWord = trpc.learning.word.create.useMutation({
    onSuccess: () => {
      utils.learning.bootstrap.invalidate();
      toast.success("Palavra cadastrada");
      setRegisterOpen(false);
      closeSelection();
    },
  });
  const savePreferences = trpc.learning.preferences.useMutation();
  const closePanel = () => {
    setPanelOpen(false);
    window.setTimeout(() => panelTriggerRef.current?.focus(), 0);
  };

  useEffect(() => {
    if (!data?.preferences) return;
    setShowPinyin(data.preferences.pinyinVisible);
    setHzSize(data.preferences.hanziSize);
    setPySize(data.preferences.pinyinSize);
  }, [data?.preferences]);

  useEffect(() => {
    if (text?.id) touch.mutate({ id: text.id, status: text.readingStatus === "not-started" ? "in-progress" : undefined });
  }, [text?.id]);

  useEffect(() => {
    if (panelOpen) panelCloseRef.current?.focus();
  }, [panelOpen]);

  useEffect(() => {
    if (!panelOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closePanel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [panelOpen]);

  const lines = useMemo(() => text ? sentenceSplit(text.original) : [], [text]);
  const translations = useMemo(() => text && text.translationSegments.length === lines.length ? text.translationSegments : [], [text, lines.length]);
  const charBox = useMemo(() => {
    const map = new Map<string, number>();
    words.forEach(word => Array.from(word.hanzi).filter(isCjk).forEach(char => map.set(char, Math.max(map.get(char) || 0, word.box))));
    return map;
  }, [words]);
  const unique = useMemo(() => Array.from(new Set(Array.from(text?.original || "").filter(isCjk))), [text?.original]);
  const mastered = unique.filter(char => (charBox.get(char) || 0) >= 4).length;
  const learning = unique.filter(char => {
    const box = charBox.get(char) || 0;
    return box > 0 && box < 4;
  }).length;
  const unknown = unique.length - mastered - learning;
  const percent = Math.round(((mastered + learning) / Math.max(1, unique.length)) * 100);
  const translationLine = activeLine ?? hovered;
  const textWords = useMemo(() => contextualVocabulary(words, text?.original), [text?.original, words]);
  const contextualWords = useMemo(() => activeLine === null ? textWords : contextualVocabulary(textWords, lines[activeLine]), [activeLine, lines, textWords]);
  const visibleWords = useMemo(() => contextualWords.filter(word => `${word.hanzi} ${word.pinyin} ${word.meaning}`.toLowerCase().includes(query.toLowerCase())), [contextualWords, query]);
  const vocabHeading = activeLine === null ? "Palavras deste texto" : `Palavras da sentença ${String(activeLine + 1).padStart(2, "0")}`;

  const closeSelection = () => {
    setAnchor(null);
    setSelection(null);
    setSelectionSheetDrag(0);
    setSelectionSheetDragging(false);
  };
  const startSelectionSheetDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    selectionDragStartRef.current = { y: event.clientY, time: Date.now() };
    setSelectionSheetDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const moveSelectionSheetDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!selectionDragStartRef.current) return;
    setSelectionSheetDrag(selectionSheetDragOffset(selectionDragStartRef.current.y, event.clientY));
  };
  const resetSelectionSheetDrag = () => {
    selectionDragStartRef.current = null;
    setSelectionSheetDragging(false);
    setSelectionSheetDrag(0);
  };
  const endSelectionSheetDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = selectionDragStartRef.current;
    if (!start) return;
    const offset = selectionSheetDragOffset(start.y, event.clientY);
    const shouldClose = shouldDismissSelectionSheet(offset, Date.now() - start.time);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    if (shouldClose) closeSelection();
    else resetSelectionSheetDrag();
  };
  const openPanel = (trigger?: HTMLElement) => {
    panelTriggerRef.current = trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    const next = openPanelSurface();
    setCapture(next.capture);
    setPanelOpen(next.panelOpen);
    closeSelection();
  };
  const speak = (value: string) => {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(value);
    utterance.lang = "zh-CN";
    utterance.rate = 0.85;
    window.speechSynthesis.speak(utterance);
  };
  const copy = async (value: string) => {
    await navigator.clipboard?.writeText(value);
    toast.success("Hanzi copiado");
  };
  const selectCharacter = (line: number, index: number, char: string) => {
    setActiveLine(line);
    if (!capture) {
      const knownWord = words.find(item => item.hanzi.includes(char));
      if (knownWord) {
        setActiveWordId(knownWord.id);
        openPanel();
        setTab("translation");
      }
      return;
    }
    if (!anchor || anchor.line !== line) {
      setAnchor({ line, index });
      return;
    }
    const start = Math.min(anchor.index, index);
    const end = Math.max(anchor.index, index);
    const nextSurface = selectWordSurface({ capture, panelOpen });
    setCapture(nextSurface.capture);
    setPanelOpen(nextSurface.panelOpen);
    setSelection({ line, start, end, hanzi: Array.from(lines[line]).slice(start, end + 1).join("") });
    setAnchor(null);
  };
  const mark = () => {
    if (!selection || !text) return;
    createPending.mutate({
      hanzi: selection.hanzi,
      pinyin: Array.from(selection.hanzi).filter(isCjk).map(pyFor).join(" "),
      example: lines[selection.line],
      textId: text.id,
      textTitle: text.title,
    });
  };
  const openRegister = () => {
    if (!selection) return;
    setWordForm({
      pinyin: Array.from(selection.hanzi).filter(isCjk).map(pyFor).join(" "),
      meaning: "",
      notes: `Frase: ${lines[selection.line]}`,
    });
    setRegisterOpen(true);
  };
  const register = (event: FormEvent) => {
    event.preventDefault();
    if (!selection) return;
    createWord.mutate({ hanzi: selection.hanzi, pinyin: wordForm.pinyin, meaning: wordForm.meaning, notes: wordForm.notes, tags: [] });
  };
  const updatePreference = (changes: Partial<{ pinyinVisible: boolean; hanziSize: number; pinyinSize: number }>) => {
    const next = {
      pinyinVisible: changes.pinyinVisible ?? showPinyin,
      hanziSize: changes.hanziSize ?? hzSize,
      pinyinSize: changes.pinyinSize ?? pySize,
    };
    setShowPinyin(next.pinyinVisible);
    setHzSize(next.hanziSize);
    setPySize(next.pinyinSize);
    savePreferences.mutate(next);
  };

  if (isLoading || !data) return <LearningShell compact><div className="reader-loading">Abrindo o leitor…</div></LearningShell>;
  if (!text) return <LearningShell compact><div className="reader-loading"><p>Este texto não foi encontrado.</p><button className="button-seal" onClick={() => navigate("/texts")}>Voltar aos textos</button></div></LearningShell>;

  return (
    <LearningShell compact>
      <div className={`reader-shell ${capture ? "capture-active" : ""}`}>
        <header className="reader-topbar">
          <div className="reader-title-lockup">
            <button className="reader-brand" onClick={() => navigate("/")}><span>生</span><strong>生词本</strong></button>
            <BackToLibrary title={text.title} />
          </div>
          <div className="reader-top-actions">
            <button
              className={`reader-capture ${capture ? "active" : ""}`}
              aria-pressed={capture}
              onClick={() => {
                const next = toggleCaptureSurface({ capture, panelOpen });
                setCapture(next.capture);
                setPanelOpen(next.panelOpen);
                closeSelection();
              }}
            >
              <Feather size={16} />{capture ? "Cancelar" : "Capturar"}
            </button>
            <button className="reader-icon" aria-label="Abrir painel de leitura" aria-controls="reader-panel" aria-expanded={panelOpen} onClick={panelOpen ? closePanel : event => openPanel(event.currentTarget)}><PanelRight size={18} /></button>
          </div>
        </header>

        <div className="reader-subbar">
          <button className="pinyin-toggle" aria-pressed={showPinyin} onClick={() => updatePreference({ pinyinVisible: !showPinyin })}><i className={showPinyin ? "on" : ""} />Pinyin <b>{showPinyin ? "ligado" : "desligado"}</b></button>
          <div className="coverage-line"><span>Marcador lexical</span><i><b style={{ width: `${percent}%` }} /><em className="point-mastered" style={{ left: `${Math.max(6, mastered / Math.max(1, unique.length) * 100)}%` }} /><em className="point-learning" style={{ left: `${Math.max(10, (mastered + learning) / Math.max(1, unique.length) * 100)}%` }} /></i><strong>{percent}%</strong></div>
          <button className="reader-mobile-panel" aria-controls="reader-panel" aria-expanded={panelOpen} onClick={event => openPanel(event.currentTarget)}><Menu size={16} />Painel</button>
        </div>
        <div className="reader-vocab-strip"><span><i className="status-dot mastered" />{mastered} consolidadas</span><span><i className="status-dot learning" />{learning} aprendendo</span><span><i className="status-dot unknown" />{unknown} desconhecidas</span></div>
        {capture && <div className="capture-hint"><Feather size={15} />{anchor ? "Selecione outro caractere para confirmar o intervalo." : "Selecione um hanzi; toque em outro para marcar um intervalo."}<button onClick={() => { setCapture(false); closeSelection(); }}><X size={14} /></button></div>}

        <div className="reader-columns">
          <article className="reader-scroll">
            <div className="reader-content" style={{ "--hanzi-size": `${hzSize}px`, "--pinyin-size": `${pySize}px` } as CSSProperties}>
              <div className="reading-kicker"><span>01</span><i /><span>LEITURA</span></div>
              <h1>{text.title}</h1>
              <div className="reading-rule" />
              {lines.map((line, lineIndex) => (
                <section key={`${line}-${lineIndex}`} className={`reader-line ${translationLine === lineIndex ? "hl" : ""}`} onMouseEnter={() => { setHovered(lineIndex); setActiveLine(lineIndex); setActiveWordId(null); }} onMouseLeave={() => setHovered(null)} onTouchStart={() => { setActiveLine(lineIndex); setActiveWordId(null); }}>
                  <span className="line-number">{String(lineIndex + 1).padStart(2, "0")}</span>
                  <div className="line-copy">
                    <div className="hanzi-line">{Array.from(line).map((char, index) => {
                      const marked = selection?.line === lineIndex && index >= selection.start && index <= selection.end;
                      const anchored = anchor?.line === lineIndex && anchor.index === index;
                      const interactive = capture || (charBox.get(char) || 0) > 0;
                      return isCjk(char)
                        ? <ruby key={`${char}-${index}`} className={`ruby-char ${(charBox.get(char) || 0) > 0 ? "vocab-hit" : ""} ${marked ? "selected" : ""} ${anchored ? "anchor" : ""}`} role={interactive ? "button" : undefined} tabIndex={interactive ? 0 : undefined} aria-label={interactive ? `${capture ? "Selecionar" : "Consultar"} ${char}` : undefined} onClick={() => selectCharacter(lineIndex, index, char)} onKeyDown={event => { if (interactive && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); selectCharacter(lineIndex, index, char); } }}>{char}<rt>{showPinyin ? pyFor(char) : ""}</rt></ruby>
                        : <span key={`${char}-${index}`} className="reader-punct">{char}</span>;
                    })}</div>
                    {translations[lineIndex] ? <p className="line-translation">{translations[lineIndex]}</p> : <p className="line-translation translation-missing">Tradução não definida para esta sentença.</p>}
                  </div>
                  <button className="line-speak" aria-label={`Ouvir sentença ${lineIndex + 1}`} onClick={() => speak(line)}><Volume2 size={14} /></button>
                  {selection?.line === lineIndex && <div className="selection-popup"><strong>{selection.hanzi}</strong><button onClick={() => speak(selection.hanzi)}><Volume2 size={14} /></button><button onClick={() => copy(selection.hanzi)}><Copy size={13} /></button><button onClick={mark}><Bookmark size={13} />Marcar</button><button onClick={openRegister}><Plus size={13} />Cadastrar</button><button onClick={closeSelection}><X size={13} /></button></div>}
                </section>
              ))}
              <footer className={`reader-footer ${text.readingStatus === "completed" ? "completed" : ""}`}>
                <span>{text.readingStatus === "completed" ? <><Check size={14} />Concluído em {formatDate(text.completedAt)}</> : `${words.length} palavras no seu caderno`}</span>
                <button onClick={() => setCompletion.mutate({ id: text.id, completed: text.readingStatus !== "completed" })} disabled={setCompletion.isPending}>{text.readingStatus === "completed" ? <><RotateCcw size={15} />Desconcluir</> : <><Check size={15} />Concluir leitura</>}</button>
              </footer>
            </div>
          </article>

          <aside id="reader-panel" className={`reader-panel ${panelOpen ? "open" : ""}`} role={panelOpen ? "dialog" : "region"} aria-modal={panelOpen || undefined} aria-label="Painel de leitura" onKeyDown={event => { if (!panelOpen || event.key !== "Tab") return; const focusable = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled])")); const first = focusable[0]; const last = focusable.at(-1); if (!first || !last) return; if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); } else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); } }}>
            <div className="reader-panel-handle"><span>Painel de leitura</span><i aria-hidden="true" /><button ref={panelCloseRef} aria-label="Fechar painel" onClick={closePanel}><X size={18} /></button></div>
            <div className="reader-tabs" role="tablist" aria-label="Seções do painel">{(["translation", "progress", "settings"] as const).map(item => <button key={item} id={`reader-tab-${item}`} role="tab" aria-selected={tab === item} aria-controls={`reader-panel-${item}`} className={tab === item ? "active" : ""} onClick={() => setTab(item)}>{item === "translation" ? "Tradução" : item === "progress" ? "Progresso" : "Ajustes"}</button>)}</div>
            <div className="reader-panel-scroll" id={`reader-panel-${tab}`} role="tabpanel" aria-labelledby={`reader-tab-${tab}`}>
              {tab === "translation" && <>
                <div className="translation-support"><span className="card-kicker">TRADUÇÃO DE APOIO</span>{translationLine !== null && <small>Sentença {String(translationLine + 1).padStart(2, "0")}</small>}<p>{translationLine === null ? "Toque em uma sentença para trazer sua tradução para este painel." : translations[translationLine] || "Esta sentença ainda não possui tradução."}</p></div>
                <div className="panel-section"><div className="section-title"><h2>{vocabHeading}</h2><span>{visibleWords.length}</span></div><div className="search-field"><label className="sr-only" htmlFor="reader-word-search">Buscar no vocabulário do texto</label><Search size={15} /><input id="reader-word-search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar palavra" /></div>{visibleWords.map(word => <button type="button" className={`reader-word-row ${activeWordId === word.id ? "active" : ""}`} aria-pressed={activeWordId === word.id} key={word.id} onClick={() => setActiveWordId(word.id)}><i className={`status-dot ${wordStatus(word.box)}`} /><strong>{word.hanzi}</strong><span>{word.meaning}</span><small>{boxLabel(word.box)}</small><ChevronDown size={14} /></button>)}</div>
              </>}
              {tab === "progress" && <><div className="progress-callout"><strong>{percent}%</strong><div><span className="card-kicker">CONHECIMENTO NO TEXTO</span><p>A porcentagem considera caracteres únicos associados ao seu vocabulário.</p></div></div><div className="segmented-meter"><i className="mastered" style={{ width: `${mastered / Math.max(1, unique.length) * 100}%` }} /><i className="learning" style={{ width: `${learning / Math.max(1, unique.length) * 100}%` }} /><i className="unknown" style={{ width: `${unknown / Math.max(1, unique.length) * 100}%` }} /></div><div className="progress-numbers"><div><strong>{mastered}</strong><span>consolidadas</span></div><div><strong>{learning}</strong><span>aprendendo</span></div><div><strong>{unknown}</strong><span>desconhecidas</span></div></div></>}
              {tab === "settings" && <><span className="card-kicker">CONFORTO DE LEITURA</span><div className="settings-list"><div><span>Mostrar pinyin</span><button className={`switch ${showPinyin ? "on" : ""}`} aria-pressed={showPinyin} onClick={() => updatePreference({ pinyinVisible: !showPinyin })}><i /></button></div><div><span>Tamanho do hanzi</span><span className="stepper"><button aria-label="Diminuir tamanho do hanzi" onClick={() => updatePreference({ hanziSize: Math.max(22, hzSize - 2) })}><Minus size={14} /></button><b>{hzSize}</b><button aria-label="Aumentar tamanho do hanzi" onClick={() => updatePreference({ hanziSize: Math.min(42, hzSize + 2) })}><Plus size={14} /></button></span></div><div><span>Tamanho do pinyin</span><span className="stepper"><button aria-label="Diminuir tamanho do pinyin" onClick={() => updatePreference({ pinyinSize: Math.max(10, pySize - 1) })}><Minus size={14} /></button><b>{pySize}</b><button aria-label="Aumentar tamanho do pinyin" onClick={() => updatePreference({ pinyinSize: Math.min(18, pySize + 1) })}><Plus size={14} /></button></span></div></div><button className="button-quiet reset-button" onClick={() => updatePreference({ pinyinVisible: true, hanziSize: 30, pinyinSize: 13 })}><RotateCcw size={15} />Restaurar padrões</button></>}
            </div>
          </aside>
        </div>

        {panelOpen && <button className="reader-panel-backdrop" onClick={closePanel} aria-label="Fechar painel" />}
        {selection && <><button className="reader-overlay" onClick={closeSelection} aria-label="Fechar seleção" /><section className={`selection-sheet ${selectionSheetDragging ? "dragging" : ""}`} style={{ "--selection-sheet-drag": `${selectionSheetDrag}px` } as CSSProperties} role="dialog" aria-modal="true" aria-label="Ações da seleção"><div className="selection-sheet-grab" aria-hidden="true" onPointerDown={startSelectionSheetDrag} onPointerMove={moveSelectionSheetDrag} onPointerUp={endSelectionSheetDrag} onPointerCancel={resetSelectionSheetDrag}><i /></div><div><strong>{selection.hanzi}</strong><button onClick={closeSelection} aria-label="Fechar ações"><X size={17} /></button></div><nav><button onClick={() => speak(selection.hanzi)}><Volume2 size={16} />Ouvir</button><button onClick={() => copy(selection.hanzi)}><Copy size={16} />Copiar</button><button onClick={mark}><Bookmark size={16} />Marcar</button><button onClick={openRegister}><Plus size={16} />Cadastrar</button></nav></section></>}
        {registerOpen && <div className="modal-backdrop"><form className="form-modal compact-form" role="dialog" aria-modal="true" aria-label="Cadastrar nova palavra" onSubmit={register}><button className="modal-close" type="button" aria-label="Fechar cadastro" onClick={() => setRegisterOpen(false)}><X size={18} /></button><span className="card-kicker">NOVA PALAVRA</span><h2>Cadastrar “{selection?.hanzi}”</h2><label>Pinyin<input value={wordForm.pinyin} onChange={event => setWordForm({ ...wordForm, pinyin: event.target.value })} /></label><label>Significado<input required autoFocus value={wordForm.meaning} onChange={event => setWordForm({ ...wordForm, meaning: event.target.value })} /></label><label>Notas<textarea rows={3} value={wordForm.notes} onChange={event => setWordForm({ ...wordForm, notes: event.target.value })} /></label><div className="modal-actions"><button type="button" className="button-quiet" onClick={() => setRegisterOpen(false)}>Cancelar</button><button className="button-seal" disabled={createWord.isPending}>Salvar</button></div></form></div>}
      </div>
    </LearningShell>
  );
}
