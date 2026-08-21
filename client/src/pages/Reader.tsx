import { BackToLibrary, LearningShell } from "@/components/LearningShell";
import { boxLabel, formatDate, isCjk, LearningText, LearningWord, sentenceSplit, wordStatus } from "@/lib/learning";
import { closePanelForSelection, openPanelSurface, toggleCaptureSurface } from "@/lib/readerInteraction";
import { trpc } from "@/lib/trpc";
import { pinyin } from "pinyin-pro";
import { Bookmark, Check, ChevronDown, Copy, Feather, Menu, Minus, PanelRight, Plus, RotateCcw, Search, Volume2, X } from "lucide-react";
import { CSSProperties, FormEvent, useEffect, useMemo, useState } from "react";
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
  const [query, setQuery] = useState("");
  const [registerOpen, setRegisterOpen] = useState(false);
  const [wordForm, setWordForm] = useState({ pinyin: "", meaning: "", notes: "" });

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
    if (selection) setPanelOpen(closePanelForSelection());
  }, [selection]);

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
  const visibleWords = words.filter(word => `${word.hanzi} ${word.pinyin} ${word.meaning}`.toLowerCase().includes(query.toLowerCase()));

  const closeSelection = () => {
    setAnchor(null);
    setSelection(null);
  };
  const openPanel = () => {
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
    if (!capture) {
      if (words.find(item => item.hanzi.includes(char))) {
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
      <div className="reader-shell">
        <header className="reader-topbar">
          <div className="reader-title-lockup">
            <button className="reader-brand" onClick={() => navigate("/")}><span>生</span><strong>生词本</strong></button>
            <BackToLibrary title={text.title} />
          </div>
          <div className="reader-top-actions">
            <button
              className={`reader-capture ${capture ? "active" : ""}`}
              onClick={() => {
                const next = toggleCaptureSurface({ capture, panelOpen });
                setCapture(next.capture);
                setPanelOpen(next.panelOpen);
                closeSelection();
              }}
            >
              <Feather size={16} />{capture ? "Cancelar" : "Capturar"}
            </button>
            <button className="reader-icon" aria-label="Abrir painel de leitura" onClick={panelOpen ? () => setPanelOpen(false) : openPanel}><PanelRight size={18} /></button>
          </div>
        </header>

        <div className="reader-subbar">
          <button className="pinyin-toggle" onClick={() => updatePreference({ pinyinVisible: !showPinyin })}><i className={showPinyin ? "on" : ""} />Pinyin <b>{showPinyin ? "ligado" : "desligado"}</b></button>
          <div className="coverage-line"><span>Marcador lexical</span><i><b style={{ width: `${percent}%` }} /><em className="point-mastered" style={{ left: `${Math.max(6, mastered / Math.max(1, unique.length) * 100)}%` }} /><em className="point-learning" style={{ left: `${Math.max(10, (mastered + learning) / Math.max(1, unique.length) * 100)}%` }} /></i><strong>{percent}%</strong></div>
          <button className="reader-mobile-panel" onClick={openPanel}><Menu size={16} />Painel</button>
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
                <section key={`${line}-${lineIndex}`} className={`reader-line ${hovered === lineIndex ? "hl" : ""}`} onMouseEnter={() => setHovered(lineIndex)} onMouseLeave={() => setHovered(null)}>
                  <span className="line-number">{String(lineIndex + 1).padStart(2, "0")}</span>
                  <div className="line-copy">
                    <div className="hanzi-line">{Array.from(line).map((char, index) => {
                      const marked = selection?.line === lineIndex && index >= selection.start && index <= selection.end;
                      const anchored = anchor?.line === lineIndex && anchor.index === index;
                      return isCjk(char)
                        ? <ruby key={`${char}-${index}`} className={`ruby-char ${(charBox.get(char) || 0) > 0 ? "vocab-hit" : ""} ${marked ? "selected" : ""} ${anchored ? "anchor" : ""}`} onClick={() => selectCharacter(lineIndex, index, char)}>{char}<rt>{showPinyin ? pyFor(char) : ""}</rt></ruby>
                        : <span key={`${char}-${index}`} className="reader-punct">{char}</span>;
                    })}</div>
                    {translations[lineIndex] ? <p className="line-translation">{translations[lineIndex]}</p> : <p className="line-translation translation-missing">Tradução não definida para esta sentença.</p>}
                  </div>
                  <button className="line-speak" onClick={() => speak(line)}><Volume2 size={14} /></button>
                  {selection?.line === lineIndex && <div className="selection-popup"><strong>{selection.hanzi}</strong><button onClick={() => speak(selection.hanzi)}><Volume2 size={14} /></button><button onClick={() => copy(selection.hanzi)}><Copy size={13} /></button><button onClick={mark}><Bookmark size={13} />Marcar</button><button onClick={openRegister}><Plus size={13} />Cadastrar</button><button onClick={closeSelection}><X size={13} /></button></div>}
                </section>
              ))}
              <footer className={`reader-footer ${text.readingStatus === "completed" ? "completed" : ""}`}>
                <span>{text.readingStatus === "completed" ? <><Check size={14} />Concluído em {formatDate(text.completedAt)}</> : `${words.length} palavras no seu caderno`}</span>
                <button onClick={() => setCompletion.mutate({ id: text.id, completed: text.readingStatus !== "completed" })} disabled={setCompletion.isPending}>{text.readingStatus === "completed" ? <><RotateCcw size={15} />Desconcluir</> : <><Check size={15} />Concluir leitura</>}</button>
              </footer>
            </div>
          </article>

          <aside className={`reader-panel ${panelOpen ? "open" : ""}`} aria-label="Painel de leitura" aria-hidden={!panelOpen}>
            <div className="reader-panel-handle"><span>Painel de leitura</span><i aria-hidden="true" /><button aria-label="Fechar painel" onClick={() => setPanelOpen(false)}><X size={18} /></button></div>
            <div className="reader-tabs">{(["translation", "progress", "settings"] as const).map(item => <button key={item} className={tab === item ? "active" : ""} onClick={() => setTab(item)}>{item === "translation" ? "Tradução" : item === "progress" ? "Progresso" : "Ajustes"}</button>)}</div>
            <div className="reader-panel-scroll">
              {tab === "translation" && <>
                <div className="translation-support"><span className="card-kicker">TRADUÇÃO DE APOIO</span><p>{hovered === null ? "Passe o cursor em uma sentença para consultar sua tradução sem repetir o texto inteiro." : translations[hovered] || "Esta sentença ainda não possui tradução."}</p></div>
                <div className="panel-section"><div className="section-title"><h2>Palavras deste caderno</h2><span>{visibleWords.length}</span></div><div className="search-field"><Search size={15} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar palavra" /></div>{visibleWords.map(word => <div className="reader-word-row" key={word.id}><i className={`status-dot ${wordStatus(word.box)}`} /><strong>{word.hanzi}</strong><span>{word.meaning}</span><small>{boxLabel(word.box)}</small><ChevronDown size={14} /></div>)}</div>
              </>}
              {tab === "progress" && <><div className="progress-callout"><strong>{percent}%</strong><div><span className="card-kicker">CONHECIMENTO NO TEXTO</span><p>A porcentagem considera caracteres únicos associados ao seu vocabulário.</p></div></div><div className="segmented-meter"><i className="mastered" style={{ width: `${mastered / Math.max(1, unique.length) * 100}%` }} /><i className="learning" style={{ width: `${learning / Math.max(1, unique.length) * 100}%` }} /><i className="unknown" style={{ width: `${unknown / Math.max(1, unique.length) * 100}%` }} /></div><div className="progress-numbers"><div><strong>{mastered}</strong><span>consolidadas</span></div><div><strong>{learning}</strong><span>aprendendo</span></div><div><strong>{unknown}</strong><span>desconhecidas</span></div></div></>}
              {tab === "settings" && <><span className="card-kicker">CONFORTO DE LEITURA</span><div className="settings-list"><div><span>Mostrar pinyin</span><button className={`switch ${showPinyin ? "on" : ""}`} onClick={() => updatePreference({ pinyinVisible: !showPinyin })}><i /></button></div><div><span>Tamanho do hanzi</span><span className="stepper"><button onClick={() => updatePreference({ hanziSize: Math.max(22, hzSize - 2) })}><Minus size={14} /></button><b>{hzSize}</b><button onClick={() => updatePreference({ hanziSize: Math.min(42, hzSize + 2) })}><Plus size={14} /></button></span></div><div><span>Tamanho do pinyin</span><span className="stepper"><button onClick={() => updatePreference({ pinyinSize: Math.max(10, pySize - 1) })}><Minus size={14} /></button><b>{pySize}</b><button onClick={() => updatePreference({ pinyinSize: Math.min(18, pySize + 1) })}><Plus size={14} /></button></span></div></div><button className="button-quiet reset-button" onClick={() => updatePreference({ pinyinVisible: true, hanziSize: 30, pinyinSize: 13 })}><RotateCcw size={15} />Restaurar padrões</button></>}
            </div>
          </aside>
        </div>

        {panelOpen && <button className="reader-panel-backdrop" onClick={() => setPanelOpen(false)} aria-label="Fechar painel" />}
        {selection && <><button className="reader-overlay" onClick={closeSelection} aria-label="Fechar seleção" /><section className="selection-sheet"><i /><div><strong>{selection.hanzi}</strong><button onClick={closeSelection}><X size={17} /></button></div><nav><button onClick={() => speak(selection.hanzi)}><Volume2 size={16} />Ouvir</button><button onClick={() => copy(selection.hanzi)}><Copy size={16} />Copiar</button><button onClick={mark}><Bookmark size={16} />Marcar</button><button onClick={openRegister}><Plus size={16} />Cadastrar</button></nav></section></>}
        {registerOpen && <div className="modal-backdrop"><form className="form-modal compact-form" onSubmit={register}><button className="modal-close" type="button" onClick={() => setRegisterOpen(false)}><X size={18} /></button><span className="card-kicker">NOVA PALAVRA</span><h2>Cadastrar “{selection?.hanzi}”</h2><label>Pinyin<input value={wordForm.pinyin} onChange={event => setWordForm({ ...wordForm, pinyin: event.target.value })} /></label><label>Significado<input required autoFocus value={wordForm.meaning} onChange={event => setWordForm({ ...wordForm, meaning: event.target.value })} /></label><label>Notas<textarea rows={3} value={wordForm.notes} onChange={event => setWordForm({ ...wordForm, notes: event.target.value })} /></label><div className="modal-actions"><button type="button" className="button-quiet" onClick={() => setRegisterOpen(false)}>Cancelar</button><button className="button-seal" disabled={createWord.isPending}>Salvar</button></div></form></div>}
      </div>
    </LearningShell>
  );
}
