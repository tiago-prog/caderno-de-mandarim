import { BackToLibrary, LearningShell } from "@/components/LearningShell";
import "@/reader-next.css";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { ReaderContextPanel } from "@/components/reader/ReaderContextPanel";
import { ReaderDocument } from "@/components/reader/ReaderDocument";
import { ReaderViewportLayers } from "@/components/reader/ReaderViewportLayers";
import "@/components/reader/readerDesktopViewport.css";
import { AccountPanel } from "@/components/AccountPanel";
import * as React from "react";
import { initialReaderMachineState, isSelectionSurface, readerMachineReducer, ReaderTab, SelectionRange } from "@/components/reader/readerMachine";
import { useIsMobile } from "@/hooks/useMobile";
import { boxLabel, isCjk, LearningText, LearningWord, PendingCapture, sentenceSplit } from "@/lib/learning";
import { contextualVocabularyFromIndex, createReaderRuntimeDiagnostic, createVocabularyIndex, recordReaderRuntimeDiagnostic, tokenizeReaderLines } from "@/lib/readerPerformance";
import { createAdaptivePinyinSupport, PinyinMode } from "@/lib/pinyinMode";
import { MiniPlecoEntry, MiniPlecoToken } from "@/lib/miniPleco";
import { MiniPlecoCard } from "@/components/reader/MiniPlecoCard";
import "@/components/reader/readerTranslationControls.css";
import { trpc } from "@/lib/trpc";
import { Bookmark, Copy, Feather, Menu, PanelRight, Plus, Search, Volume2, X } from "lucide-react";
import { FormEvent, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { pinyin } from "pinyin-pro";
import { toast } from "sonner";
import { useLocation, useRoute } from "wouter";

const pinyinFor = (character: string) => isCjk(character) ? pinyin(character, { toneType: "symbol" }) : "";

export default function Reader() {
  const [, params] = useRoute("/reader/:id");
  const [, navigate] = useLocation();
  const id = params?.id || "";
  const mobile = useIsMobile();
  const { data, isLoading, isError, refetch } = trpc.learning.read.reader.useQuery({ id }, { enabled: Boolean(id) });
  const utils = trpc.useUtils();
  const [machine, dispatch] = useReducer(readerMachineReducer, initialReaderMachineState);
  const [panelTab, setPanelTab] = useState<ReaderTab>("translation");
  const [pinyinMode, setPinyinMode] = useState<PinyinMode>("always");
  const [inlineTranslationVisible, setInlineTranslationVisible] = useState(true);
  const [hanziSize, setHanziSize] = useState(30);
  const [pinyinSize, setPinyinSize] = useState(13);
  const [query, setQuery] = useState("");
  const [activeWordId, setActiveWordId] = useState<string | null>(null);
  const [wordForm, setWordForm] = useState({ pinyin: "", meaning: "", notes: "" });
  const [dictionaryContext, setDictionaryContext] = useState<{ token: MiniPlecoToken; line: number } | null>(null);
  const [dictionaryDialogOpen, setDictionaryDialogOpen] = useState(false);
  const [dictionaryPopoverOpen, setDictionaryPopoverOpen] = useState(false);
  const [dictionaryAnchor, setDictionaryAnchor] = useState<DOMRect | null>(null);
  const [selectionAnchor, setSelectionAnchor] = useState<DOMRect | null>(null);
  const lastCaptureRef = useRef<SelectionRange | null>(null);
  const renderCountRef = useRef(0);

  const text = (data?.text ?? null) as LearningText | null;
  const words = (data?.words || []) as LearningWord[];
  const touch = trpc.learning.text.touch.useMutation();
  const savePreferences = trpc.learning.preferences.useMutation();
  const setCompletion = trpc.learning.text.setCompletion.useMutation({ onSuccess: result => { utils.learning.read.reader.invalidate({ id }); utils.learning.read.texts.invalidate(); utils.learning.read.dashboard.invalidate(); toast.success(result.completed ? "Texto marcado como concluído" : "Leitura reaberta"); }, onError: () => toast.error("Não foi possível atualizar o estado da leitura. Tente novamente.") });
  const createPending = trpc.learning.pending.create.useMutation({ onMutate: input => { const snapshot = utils.learning.read.reader.getData({ id }); const optimisticPending: PendingCapture = { id: `optimistic-${crypto.randomUUID()}`, userId: -1, hanzi: input.hanzi, pinyin: input.pinyin ?? "", example: input.example ?? "", textId: input.textId ?? null, textTitle: input.textTitle ?? "", createdAt: new Date() }; utils.learning.read.reader.setData({ id }, current => current ? { ...current, pending: [optimisticPending, ...current.pending] } : current); dispatch({ type: "clear-selection" }); toast.success("Captura adicionada às pendências"); return { snapshot }; }, onError: (_error, _input, context) => { utils.learning.read.reader.setData({ id }, context?.snapshot); const range = lastCaptureRef.current; if (range) dispatch({ type: "restore-selection", range }); toast.error("Não foi possível guardar a captura. Tente novamente."); }, onSuccess: result => { if (result.status === "word-exists") toast.info("Essa palavra já está no seu caderno."); if (result.status === "pending-exists") toast.info("Essa captura já está nas pendências."); }, onSettled: () => { lastCaptureRef.current = null; utils.learning.read.reader.invalidate({ id }); utils.learning.read.words.invalidate(); } });
  const createWord = trpc.learning.word.create.useMutation({ onSuccess: result => { utils.learning.read.reader.invalidate({ id }); utils.learning.read.words.invalidate(); utils.learning.read.dashboard.invalidate(); utils.learning.read.review.invalidate(); dispatch({ type: "clear-selection" }); toast[result.status === "created" ? "success" : "info"](result.status === "created" ? "Palavra cadastrada" : "Essa palavra já estava no caderno; a pendência foi resolvida."); }, onError: () => toast.error("Não foi possível cadastrar a palavra. Tente novamente.") });
  const addDictionaryWord = trpc.dictionary.addToNotebook.useMutation({ onSuccess: result => { void utils.learning.read.reader.invalidate({ id }); void utils.learning.read.words.invalidate(); void utils.learning.read.dashboard.invalidate(); void utils.learning.read.review.invalidate(); toast[result.status === "created" ? "success" : "info"](result.status === "created" ? "Palavra adicionada ao caderno e à revisão." : "Essa palavra já está no seu caderno."); }, onError: () => toast.error("Não foi possível adicionar esta palavra ao caderno.") });

  useEffect(() => { if (data?.preferences) { setPinyinMode((data.preferences.pinyinMode ?? (data.preferences.pinyinVisible ? "always" : "off")) as PinyinMode); setInlineTranslationVisible(data.preferences.inlineTranslationVisible ?? true); setHanziSize(data.preferences.hanziSize); setPinyinSize(data.preferences.pinyinSize); } }, [data?.preferences?.pinyinMode, data?.preferences?.pinyinVisible, data?.preferences?.inlineTranslationVisible, data?.preferences?.hanziSize, data?.preferences?.pinyinSize]);
  useEffect(() => { if (text?.id) touch.mutate({ id: text.id, status: text.readingStatus === "not-started" ? "in-progress" : undefined }); }, [text?.id]);

  const textOriginal = text?.original ?? "";
  const lines = useMemo(() => textOriginal ? sentenceSplit(textOriginal) : [], [textOriginal]);
  const lineTokens = useMemo(() => tokenizeReaderLines(lines), [lines]);
  const dictionarySegmentInput = useMemo(() => ({ lines, sourceTextId: text?.id }), [lines, text?.id]);
  const dictionarySegments = trpc.dictionary.segment.useQuery(dictionarySegmentInput, { enabled: lines.length > 0, staleTime: Infinity });
  const dictionaryLines = dictionarySegments.data?.lines as MiniPlecoToken[][] | undefined;
  const translations = useMemo(() => text && text.translationSegments.length === lines.length && text.translationSegments.every(segment => segment.trim()) ? text.translationSegments : [], [text, lines.length]);
  const fullTranslation = text?.translation.trim() ?? "";
  const charBoxes = useMemo(() => { const map = new Map<string, number>(); words.forEach(word => Array.from(word.hanzi).filter(isCjk).forEach(character => map.set(character, Math.max(map.get(character) || 0, word.box)))); return map; }, [words]);
  const adaptivePinyinSupport = useMemo(() => createAdaptivePinyinSupport(words), [words]);
  const uniqueCharacters = useMemo(() => Array.from(new Set(Array.from(text?.original || "").filter(isCjk))), [text?.original]);
  const mastered = uniqueCharacters.filter(character => (charBoxes.get(character) || 0) >= 4).length;
  const learning = uniqueCharacters.filter(character => { const box = charBoxes.get(character) || 0; return box > 0 && box < 4; }).length;
  const unknown = uniqueCharacters.length - mastered - learning;
  const percent = Math.round(((mastered + learning) / Math.max(1, uniqueCharacters.length)) * 100);
  const activeLine = machine.activeLine;
  const selectedRange = isSelectionSurface(machine.surface) ? machine.surface.range : null;
  const manualDictionaryInput = useMemo(() => ({ term: selectedRange?.hanzi ?? "—" }), [selectedRange?.hanzi]);
  const manualDictionaryLookup = trpc.dictionary.lookup.useQuery(manualDictionaryInput, { enabled: false });
  const vocabularyIndex = useMemo(() => createVocabularyIndex(words), [words]);
  const textLookup = useMemo(() => contextualVocabularyFromIndex(vocabularyIndex, text?.original), [vocabularyIndex, text?.original]);
  const lineLookup = useMemo(() => activeLine === null ? textLookup : contextualVocabularyFromIndex(vocabularyIndex, lines[activeLine]), [activeLine, lines, textLookup, vocabularyIndex]);
  const contextualWords = lineLookup.words;
  const visibleWords = useMemo(() => contextualWords.filter(word => `${word.hanzi} ${word.pinyin} ${word.meaning}`.toLowerCase().includes(query.toLowerCase())), [contextualWords, query]);
  const contextualWordComparisons = activeLine === null ? textLookup.candidateCount : lineLookup.candidateCount;
  useEffect(() => {
    renderCountRef.current += 1;
    recordReaderRuntimeDiagnostic(createReaderRuntimeDiagnostic(lines, 0, contextualWordComparisons, renderCountRef.current));
  }, [contextualWordComparisons, lines]);

  const speak = (value: string) => { if (!window.speechSynthesis) return; window.speechSynthesis.cancel(); const utterance = new SpeechSynthesisUtterance(value); utterance.lang = "zh-CN"; utterance.rate = 0.85; window.speechSynthesis.speak(utterance); };
  const speakDictionary = (value: string) => { if (!window.speechSynthesis) { toast.info("Áudio não é suportado neste navegador."); return; } const voice = window.speechSynthesis.getVoices().find(item => item.lang.toLowerCase().startsWith("zh-cn") || item.lang.toLowerCase().startsWith("zh")); if (!voice) { toast.info("Nenhuma voz chinesa está disponível neste dispositivo."); return; } window.speechSynthesis.cancel(); const utterance = new SpeechSynthesisUtterance(value); utterance.lang = "zh-CN"; utterance.voice = voice; utterance.rate = 0.85; window.speechSynthesis.speak(utterance); };
  const copy = async (value: string) => { if (!navigator.clipboard?.writeText) { toast.error("A cópia não está disponível neste navegador."); return; } try { await navigator.clipboard.writeText(value); toast.success("Hanzi copiado"); } catch { toast.error("Não foi possível copiar o hanzi. Tente novamente."); } };
  const updatePreferences = (changes: Partial<{ pinyinMode: PinyinMode; inlineTranslationVisible: boolean; hanziSize: number; pinyinSize: number }>) => { const next = { pinyinMode: changes.pinyinMode ?? pinyinMode, inlineTranslationVisible: changes.inlineTranslationVisible ?? inlineTranslationVisible, hanziSize: changes.hanziSize ?? hanziSize, pinyinSize: changes.pinyinSize ?? pinyinSize }; setPinyinMode(next.pinyinMode); setInlineTranslationVisible(next.inlineTranslationVisible); setHanziSize(next.hanziSize); setPinyinSize(next.pinyinSize); savePreferences.mutate({ ...next, pinyinVisible: next.pinyinMode === "always" }); };
  const openPanel = (tab: ReaderTab = panelTab) => { setPanelTab(tab); dispatch({ type: "open-panel", tab }); };
  const changeTab = (tab: ReaderTab) => { setPanelTab(tab); if (mobile) dispatch({ type: "open-panel", tab }); };
  const selectCharacter = (line: number, index: number, character: string, anchor?: HTMLElement) => { if (machine.capture && anchor) setSelectionAnchor(anchor.getBoundingClientRect()); dispatch({ type: "select-character", line, index, source: lines[line] }); if (!machine.capture) { const known = words.find(word => word.hanzi.includes(character)); if (known) { setActiveWordId(known.id); if (mobile) openPanel("translation"); } } };
  const pinyinForSelection = (range: SelectionRange) => { const tokens = dictionaryLines?.[range.line] ?? []; return Array.from(range.hanzi).filter(isCjk).map((character, offset) => { const position = range.start + offset; const token = tokens.find(candidate => position >= candidate.start && position < candidate.end); return token?.pinyinByCharacter[position - token.start] || pinyinFor(character); }).filter(Boolean).join(" "); };
  const markSelection = () => { if (!selectedRange || !text) return; if (words.some(word => word.hanzi === selectedRange.hanzi)) { dispatch({ type: "clear-selection" }); toast.info("Essa palavra já está no seu caderno."); return; } if ((data?.pending || []).some(capture => capture.hanzi === selectedRange.hanzi)) { dispatch({ type: "clear-selection" }); toast.info("Essa captura já está nas pendências."); return; } lastCaptureRef.current = selectedRange; createPending.mutate({ hanzi: selectedRange.hanzi, pinyin: pinyinForSelection(selectedRange), example: lines[selectedRange.line], textId: text.id, textTitle: text.title }); };
  const openRegister = () => { if (!selectedRange) return; setWordForm({ pinyin: pinyinForSelection(selectedRange), meaning: "", notes: `Frase: ${lines[selectedRange.line]}` }); dispatch({ type: "open-register" }); };
  const openDictionary = (token: MiniPlecoToken, line: number, anchor?: HTMLElement) => { setDictionaryContext({ token, line }); if (mobile) { setDictionaryPopoverOpen(false); setDictionaryAnchor(null); setDictionaryDialogOpen(true); return; } const rect = anchor?.getBoundingClientRect(); if (!rect) { openPanel("dictionary"); return; } setDictionaryAnchor(rect); setDictionaryPopoverOpen(true); };
  const lookupSelectionInDictionary = async () => { if (!selectedRange) return; const result = await manualDictionaryLookup.refetch(); const token = result.data?.tokens.find(candidate => candidate.entry); if (!token) { toast.info("Nenhuma entrada da Base Curada foi encontrada para esta seleção."); return; } dispatch({ type: "clear-selection" }); openDictionary(token, selectedRange.line); };
  const addSelectedDictionaryWord = () => { const context = dictionaryContext; const token = context?.token; if (!context || !token?.entry || !token.dictionaryEntryId || !token.senseId || !text) return; addDictionaryWord.mutate({ dictionaryEntryId: token.dictionaryEntryId, senseId: token.senseId, surface: token.surface, pinyinDisplay: token.pinyinDisplay || token.entry.pinyin, confidence: token.confidence, textId: text.id, sourceSentence: lines[context.line] || text.original }); };
  const register = (event: FormEvent) => { event.preventDefault(); if (!selectedRange) return; createWord.mutate({ hanzi: selectedRange.hanzi, pinyin: wordForm.pinyin, meaning: wordForm.meaning, notes: wordForm.notes, tags: [] }); };

  if (isLoading) return <LearningShell compact><div className="reader-loading">Abrindo o leitor…</div></LearningShell>;
  if (isError || !data) return <LearningShell compact><div className="reader-loading"><p>Não foi possível abrir o leitor.</p><button className="button-quiet" onClick={() => refetch()}>Tentar novamente</button></div></LearningShell>;
  if (!text) return <LearningShell compact><div className="reader-loading"><p>Este texto não foi encontrado.</p><button className="button-seal" onClick={() => navigate("/texts")}>Voltar aos textos</button></div></LearningShell>;

  const translationScope = translations.length === lines.length && activeLine !== null ? "sentence" as const : fullTranslation ? "text" as const : "none" as const;
  const contextPanel = (idPrefix: string) => <ReaderContextPanel idPrefix={idPrefix} tab={panelTab} onTabChange={changeTab} activeLine={activeLine} translation={translationScope === "sentence" ? translations[activeLine!] : fullTranslation || undefined} translationScope={translationScope} words={visibleWords} query={query} onQueryChange={setQuery} activeWordId={activeWordId} onActiveWordChange={setActiveWordId} percent={percent} mastered={mastered} learning={learning} unknown={unknown} pinyinMode={pinyinMode} inlineTranslationVisible={inlineTranslationVisible} hanziSize={hanziSize} pinyinSize={pinyinSize} onPreferenceChange={updatePreferences} dictionaryToken={dictionaryContext?.token ?? null} dictionarySourceSentence={dictionaryContext ? lines[dictionaryContext.line] : undefined} dictionarySourceTextTitle={text.title} onDictionarySpeak={speakDictionary} onDictionaryAdd={addSelectedDictionaryWord} dictionaryAdding={addDictionaryWord.isPending} />;
  const selectionActions = selectedRange ? <div className="reader-next-selection-actions"><div><strong>{selectedRange.hanzi}</strong><button aria-label="Fechar ações" onClick={() => dispatch({ type: "clear-selection" })}><X size={18} /></button></div><nav><button onClick={lookupSelectionInDictionary} disabled={manualDictionaryLookup.isFetching}><Search size={16} />Consultar</button><button onClick={() => speak(selectedRange.hanzi)}><Volume2 size={16} />Ouvir</button><button onClick={() => copy(selectedRange.hanzi)}><Copy size={16} />Copiar</button><button onClick={markSelection} disabled={createPending.isPending}><Bookmark size={16} />Marcar</button><button onClick={openRegister}><Plus size={16} />Cadastrar</button></nav></div> : null;

  return <LearningShell compact>
    <div className={`reader-next-shell ${machine.capture ? "capture-active" : ""}`}>
      <header className="reader-next-topbar">
        <div className="reader-next-title-lockup"><button className="reader-next-brand" onClick={() => navigate("/")}><span>生</span><strong>生词本</strong></button><BackToLibrary title={text.title} /></div>
        <div className="reader-next-top-actions"><button className={`reader-next-capture ${machine.capture ? "active" : ""}`} aria-pressed={machine.capture} onClick={() => dispatch({ type: "toggle-capture" })}><Feather size={16} />{machine.capture ? "Cancelar" : "Capturar"}</button><button className="reader-next-panel-button" aria-label="Abrir painel de leitura" onClick={() => openPanel()}><PanelRight size={18} /></button><AccountPanel variant="reader" disabled={machine.surface.kind !== "none"} /></div>
      </header>
      <div className="reader-next-subbar"><div className="reader-next-reader-toggles"><button className="reader-next-pinyin-toggle" aria-pressed={pinyinMode !== "off"} aria-label={pinyinMode === "off" ? "Mostrar pinyin em toda a leitura" : "Ocultar pinyin durante toda a leitura"} onClick={() => updatePreferences({ pinyinMode: pinyinMode === "off" ? "always" : "off" })}><i className={pinyinMode !== "off" ? "on" : ""} />Pinyin <b>{pinyinMode === "always" ? "sempre" : pinyinMode === "adaptive" ? "adaptativo" : "desligado"}</b></button><button className={`reader-next-translation-toggle ${inlineTranslationVisible ? "on" : ""}`} aria-pressed={inlineTranslationVisible} aria-label={inlineTranslationVisible ? "Ocultar tradução abaixo das sentenças" : "Mostrar tradução abaixo das sentenças"} onClick={() => updatePreferences({ inlineTranslationVisible: !inlineTranslationVisible })}><i /><span>Tradução</span><b>{inlineTranslationVisible ? "visível" : "oculta"}</b></button></div><div className="reader-next-coverage"><span>Marcador lexical</span><i><b style={{ width: `${percent}%` }} /></i><strong>{percent}%</strong></div><button className="reader-next-mobile-panel" onClick={() => openPanel()}><Menu size={16} />Painel</button></div>
      <div className="reader-next-vocab-strip"><span><i className="status-dot mastered" />{mastered} consolidadas</span><span><i className="status-dot learning" />{learning} aprendendo</span><span><i className="status-dot unknown" />{unknown} desconhecidas</span></div>
      {machine.capture && <div className="reader-next-capture-hint" role="status" aria-live="polite"><Feather size={15} />{machine.anchor ? "Selecione outro caractere para confirmar o intervalo." : "Selecione um hanzi; toque em outro para marcar um intervalo."}</div>}
      <main className="reader-next-workspace">
        <ReaderDocument text={text} lines={lines} lineTokens={lineTokens} dictionaryLines={dictionaryLines} translations={translations} fullTranslation={translations.length === lines.length ? undefined : fullTranslation || undefined} charBoxes={charBoxes} capture={machine.capture} anchor={machine.anchor} selection={selectedRange} activeLine={activeLine} pinyinMode={pinyinMode} inlineTranslationVisible={inlineTranslationVisible} adaptivePinyinSupport={adaptivePinyinSupport} hanziSize={hanziSize} pinyinSize={pinyinSize} onLineActive={line => { dispatch({ type: "set-active-line", line }); setActiveWordId(null); }} onCharacterSelect={selectCharacter} onDictionarySelect={openDictionary} onSpeak={speak} onCompletionToggle={() => setCompletion.mutate({ id: text.id, completed: text.readingStatus !== "completed" })} completionPending={setCompletion.isPending} />
        <aside className="reader-next-desktop-panel">{contextPanel("reader-next-desktop")}</aside>
      </main>
      <ReaderViewportLayers panelOpen={mobile && machine.surface.kind === "panel"} selectionOpen={mobile && machine.surface.kind === "selection"} onPanelOpenChange={open => { if (!open) dispatch({ type: "close-surface" }); }} onSelectionOpenChange={open => { if (!open) { setSelectionAnchor(null); dispatch({ type: "clear-selection" }); } }} panel={contextPanel("reader-next-mobile")} selection={selectionActions} />
      {!mobile && <Popover open={machine.surface.kind === "selection" && Boolean(selectionAnchor)} onOpenChange={open => { if (!open) { setSelectionAnchor(null); dispatch({ type: "clear-selection" }); } }}><PopoverAnchor aria-hidden="true" className="reader-next-selection-anchor" style={selectionAnchor ? { left: selectionAnchor.left, top: selectionAnchor.top, width: selectionAnchor.width, height: selectionAnchor.height } : { left: -9999, top: -9999 }} /><PopoverContent className="reader-next-selection-popover" side="top" align="center" sideOffset={14} collisionPadding={16}><span className="sr-only">Ações para a seleção atual</span>{selectionActions}</PopoverContent></Popover>}
      {mobile && <Dialog open={dictionaryDialogOpen} onOpenChange={setDictionaryDialogOpen}><DialogContent className="reader-next-dictionary-dialog"><DialogTitle className="sr-only">Consulta na Base Curada</DialogTitle><DialogDescription className="sr-only">Dados da palavra selecionada e ações de áudio e cadastro.</DialogDescription><MiniPlecoCard token={dictionaryContext?.token ?? null} sourceSentence={dictionaryContext ? lines[dictionaryContext.line] : undefined} sourceTextTitle={text.title} onSpeak={speakDictionary} onAdd={addSelectedDictionaryWord} adding={addDictionaryWord.isPending} /></DialogContent></Dialog>}
      {!mobile && <Popover open={dictionaryPopoverOpen} onOpenChange={open => { setDictionaryPopoverOpen(open); if (!open) setDictionaryAnchor(null); }}><PopoverAnchor aria-hidden="true" className="reader-next-dictionary-anchor" style={dictionaryAnchor ? { left: dictionaryAnchor.left, top: dictionaryAnchor.top, width: dictionaryAnchor.width, height: dictionaryAnchor.height } : { left: -9999, top: -9999 }} /><PopoverContent className="reader-next-dictionary-popover" side="right" align="start" sideOffset={12} collisionPadding={16}><MiniPlecoCard token={dictionaryContext?.token ?? null} sourceSentence={dictionaryContext ? lines[dictionaryContext.line] : undefined} sourceTextTitle={text.title} onSpeak={speakDictionary} onAdd={addSelectedDictionaryWord} adding={addDictionaryWord.isPending} /></PopoverContent></Popover>}
      <Dialog open={machine.surface.kind === "register"} onOpenChange={open => { if (!open) dispatch({ type: "cancel-register" }); }}><DialogContent className="reader-next-register-dialog" showCloseButton={false}><DialogTitle>NOVA PALAVRA</DialogTitle><DialogDescription>Cadastre o trecho “{selectedRange?.hanzi}” no seu caderno.</DialogDescription><form onSubmit={register}><button type="button" className="reader-next-dialog-close" aria-label="Voltar às ações da seleção" onClick={() => dispatch({ type: "cancel-register" })}><X size={18} /></button><label>Pinyin<input value={wordForm.pinyin} onChange={event => setWordForm({ ...wordForm, pinyin: event.target.value })} /></label><label>Significado<input required autoFocus value={wordForm.meaning} onChange={event => setWordForm({ ...wordForm, meaning: event.target.value })} /></label><label>Notas<textarea rows={3} value={wordForm.notes} onChange={event => setWordForm({ ...wordForm, notes: event.target.value })} /></label><footer><button type="button" className="button-quiet" onClick={() => dispatch({ type: "cancel-register" })}>Voltar</button><button className="button-seal" disabled={createWord.isPending}>Salvar</button></footer></form></DialogContent></Dialog>
    </div>
  </LearningShell>;
}
