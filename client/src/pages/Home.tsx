/*
 * Direção visual: Margem Editorial. Esta página prioriza leitura contínua, papel marfim,
 * tinta azul, ações em coral e um painel que se adapta de margem lateral a bottom sheet.
 */
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  Check,
  ChevronDown,
  Copy,
  Feather,
  Headphones,
  Info,
  Maximize2,
  Menu,
  Minus,
  MoreHorizontal,
  PanelRight,
  Plus,
  RotateCcw,
  Search,
  Settings2,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";

const blocks = [
  { hz: "雨后的城市有一种安静的光。", py: "Yǔ hòu de chéngshì yǒu yì zhǒng ānjìng de guāng.", pt: "A cidade depois da chuva tem uma espécie de luz silenciosa." },
  { hz: "我沿着河边慢慢走，听见远处的钟声。", py: "Wǒ yánzhe hébiān mànmàn zǒu, tīngjiàn yuǎnchù de zhōngshēng.", pt: "Caminhei devagar pela margem do rio e ouvi os sinos ao longe." },
  { hz: "每一页都留下了今天值得记住的词。", py: "Měi yí yè dōu liúxiàle jīntiān zhíde jìzhù de cí.", pt: "Cada página deixou uma palavra que vale a pena lembrar hoje." },
];

const words = [
  { hz: "安静", py: "ānjìng", meaning: "silencioso; tranquilo", state: "learning" },
  { hz: "沿着", py: "yánzhe", meaning: "ao longo de", state: "mastered" },
  { hz: "值得", py: "zhíde", meaning: "valer a pena", state: "unknown" },
];

export default function Home() {
  const [activeTab, setActiveTab] = useState("translation");
  const [showPinyin, setShowPinyin] = useState(true);
  const [panelOpen, setPanelOpen] = useState(true);
  const [selected, setSelected] = useState("安静");
  const [capture, setCapture] = useState(false);
  const [saved, setSaved] = useState(false);
  const [hzSize, setHzSize] = useState(30);
  const [pySize, setPySize] = useState(13);
  const [query, setQuery] = useState("");
  const [translationDirection, setTranslationDirection] = useState<"zh-pt" | "pt-zh">("zh-pt");
  const [toast, setToast] = useState("");
  const [modalOpen, setModalOpen] = useState(false);

  const selectedWord = useMemo(() => words.find((word) => word.hz === selected) ?? words[0], [selected]);
  const visibleWords = words.filter((word) => `${word.hz}${word.py}${word.meaning}`.toLowerCase().includes(query.toLowerCase()));
  const knownCount = words.filter((word) => word.state === "mastered").length;
  const knownPercent = 68;

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2200);
  };

  const copyWord = async () => {
    try { await navigator.clipboard.writeText(selectedWord.hz); } catch { /* clipboard may be unavailable in preview */ }
    notify(`${selectedWord.hz} copiado`);
  };

  return (
    <main className="reader-shell">
      <header className="rp-topbar">
        <a className="rp-back" href="#top" aria-label="Voltar"><ArrowLeft size={18} /></a>
        <div className="brand-lockup"><span className="brand-mark"><BookOpen size={18} /></span><span>Leitor</span></div>
        <div className="rp-title-wrap">
          <span className="rp-title hanzi" id="reader-title">雨后的城市</span>
          <div className="rp-meta" id="reader-meta"><span className="status-pill">HSK 3</span><span className="meta-muted">Estudo de vocabulário</span></div>
        </div>
        <div className="rp-topbar-actions">
          <button id="reader-capture-btn" className={`icon-action capture-action ${capture ? "is-active" : ""}`} onClick={() => { setCapture(!capture); notify(capture ? "Captura encerrada" : "Modo captura ativado"); }} title="Capturar palavras"><Feather size={17} /><span className="desktop-only">Capturar</span></button>
          <button id="reader-edit-btn" className="icon-action desktop-only" onClick={() => notify("Editor disponível em breve")}><Maximize2 size={17} /> Editar texto</button>
          <button className="icon-action" onClick={() => setPanelOpen(!panelOpen)} title="Abrir painel"><PanelRight size={17} /></button>
          <button className="icon-action desktop-only" onClick={() => notify("Mais ações em breve")}><MoreHorizontal size={18} /></button>
        </div>
      </header>

      <div className="rp-secondary-bar">
        <button className="pinyin-control" onClick={() => setShowPinyin(!showPinyin)} aria-pressed={showPinyin}><span className={`toggle-dot ${showPinyin ? "on" : ""}`} /> Pinyin <strong>{showPinyin ? "ligado" : "desligado"}</strong></button>
        <div className="reading-progress knowledge-progress" aria-label={`${knownPercent}% das palavras conhecidas`}><span className="progress-label">Palavras conhecidas</span><div className="progress-track"><span style={{ width: `${knownPercent}%` }} /><i className="progress-dot" style={{ left: "34%" }} /><i className="progress-dot" style={{ left: "68%" }} /><i className="progress-dot" style={{ left: "86%" }} /></div><span className="progress-value">{knownPercent}%</span></div>
        <button className="mobile-only panel-open-button" onClick={() => setPanelOpen(true)}><Menu size={16} /> Painel</button>
      </div>

      <div className="rp-vocab-bar" id="rp-vocab-bar">
        <div className="vocab-summary"><span className="eyebrow">VOCABULÁRIO</span><strong>{knownPercent}% conhecidas · {knownCount} dominada{knownCount === 1 ? "" : "s"}</strong></div>
        <div className="vocab-stats"><span><i className="dot mastered" /> 1 dominada</span><span><i className="dot learning" /> 1 aprendendo</span><span><i className="dot unknown" /> 1 nova</span></div>
      </div>

      {capture && <div className="rp-capture-bar" id="rp-capture-bar"><Sparkles size={15} /><span>Modo captura ativo — selecione uma palavra para adicioná-la à margem.</span><button onClick={() => setCapture(false)}><X size={14} /></button></div>}

      <div className="rp-body" id="top">
        <article className="rp-text-col">
          <div className="reading-kicker"><span>01</span><span className="line" /><span>CHUVA &amp; MEMÓRIA</span></div>
          <h1>雨后的城市</h1>
          <p className="lead">Uma pequena crônica sobre caminhar, escutar e guardar palavras depois da chuva.</p>
          <div className="reading-rule" />
          <div className="reading-content" style={{ "--hz-size": `${hzSize}px`, "--py-size": `${pySize}px` } as React.CSSProperties}>
            {blocks.map((block, index) => <section className={`reading-block ${index === 1 ? "is-highlighted" : ""}`} key={block.hz}>
              <div className="paragraph-index">{String(index + 1).padStart(2, "0")}</div>
              <div className="paragraph-copy">
                <button className="hanzi-line" onClick={() => { setSelected(index === 0 ? "安静" : index === 1 ? "沿着" : "值得"); setPanelOpen(true); }}>{block.hz}</button>
                {showPinyin && <div className="pinyin-line">{block.py}</div>}
                <p className="translation-line">{block.pt}</p>
              </div>
            </section>)}
          </div>
          <div className="reading-footer"><span><Bookmark size={15} /> 3 palavras marcadas</span><span>Atualizado hoje</span></div>
        </article>

        <aside id="reader-panel" className={`rp-panel ${panelOpen ? "is-open" : ""}`} aria-label="Painel do leitor">
          <div className="panel-mobile-head"><span className="sheet-handle" /><button onClick={() => setPanelOpen(false)} aria-label="Fechar painel"><X size={18} /></button></div>
          <div className="rp-tabs" role="tablist">{[["translation", "Tradução"], ["progress", "Progresso"], ["settings", "Ajustes"]].map(([key, label]) => <button key={key} className={`rp-tab ${activeTab === key ? "active" : ""}`} onClick={() => setActiveTab(key)} role="tab" aria-selected={activeTab === key}>{label}</button>)}</div>
          <div className="rp-panel-scroll-body">
            {activeTab === "translation" && <div className="panel-content">
              <div className="panel-label"><span>PALAVRA SELECIONADA</span><span className="panel-count">{selectedWord.state === "mastered" ? "dominada" : selectedWord.state === "learning" ? "aprendendo" : "não dominada"}</span></div>
              <button className="translation-direction" onClick={() => setTranslationDirection(translationDirection === "zh-pt" ? "pt-zh" : "zh-pt")}><span>{translationDirection === "zh-pt" ? "Chinês" : "Português"}</span><span className="direction-arrow">↔</span><span>{translationDirection === "zh-pt" ? "Português" : "Chinês"}</span></button>
              <div className="word-card"><div className="word-top"><span className="selected-hanzi">{selectedWord.hz}</span><button className="round-button" onClick={() => notify("Pronúncia reproduzida")}><Volume2 size={17} /></button></div><div className="word-pinyin">{selectedWord.py}</div><div className="word-meaning"><span className="meaning-label">{translationDirection === "zh-pt" ? "significado" : "resultado"}</span>{translationDirection === "zh-pt" ? selectedWord.meaning : selectedWord.hz}</div><div className="word-actions"><button onClick={copyWord}><Copy size={15} /> Copiar</button><button className={saved ? "is-saved" : ""} onClick={() => { setSaved(!saved); notify(saved ? "Marca removida" : "Palavra marcada"); }}><Bookmark size={15} /> {saved ? "Marcada" : "Marcar"}</button></div></div>
              <div className="panel-section"><div className="section-heading"><span>Palavras da leitura</span><span className="small-muted">{visibleWords.length}/3</span></div><div className="search-box"><Search size={15} /><input placeholder={translationDirection === "zh-pt" ? "Buscar hanzi ou pinyin" : "Buscar em português"} value={query} onChange={(event) => setQuery(event.target.value)} /></div><div className="word-list">{visibleWords.map((word) => <button key={word.hz} className={`word-row ${selected === word.hz ? "selected" : ""}`} onClick={() => setSelected(word.hz)}><span className={`dot ${word.state}`} /><span className="row-hanzi">{word.hz}</span><span className="row-meaning">{word.meaning}</span><ChevronDown size={14} /></button>)}</div></div>
              <button className="primary-button" onClick={() => setModalOpen(true)}><Plus size={16} /> Cadastrar palavra</button>
            </div>}
            {activeTab === "progress" && <div className="panel-content"><div className="panel-label"><span>CONHECIMENTO DAS PALAVRAS</span></div><div className="knowledge-card"><div className="knowledge-number"><strong>{knownPercent}</strong><span>%</span></div><div><strong>Vocabulário conhecido</strong><p>Percentual estimado a partir das palavras dominadas no seu vocabulário.</p></div></div><div className="metric-list"><div><span>Palavras dominadas</span><strong>{knownCount}</strong></div><div><span>Aprendendo</span><strong>{words.filter((word) => word.state === "learning").length}</strong></div><div><span>Não dominadas</span><strong>{words.filter((word) => word.state === "unknown").length}</strong></div></div><div className="knowledge-note"><Bookmark size={15} /><span>Marque palavras no texto para atualizar seu conhecimento lexical.</span></div></div>}
            {activeTab === "settings" && <div className="panel-content"><div className="panel-label"><span>CONFORTO DE LEITURA</span></div><div className="settings-card"><div className="setting-row"><div><strong>Mostrar pinyin</strong><small>Exibe a pronúncia abaixo do hanzi</small></div><button className={`switch ${showPinyin ? "on" : ""}`} onClick={() => setShowPinyin(!showPinyin)} aria-label="Alternar pinyin"><span /></button></div><div className="setting-row"><div><strong>Tamanho do hanzi</strong><small>{hzSize}px</small></div><div className="size-control"><button onClick={() => setHzSize(Math.max(22, hzSize - 2))}><Minus size={14} /></button><button onClick={() => setHzSize(Math.min(42, hzSize + 2))}><Plus size={14} /></button></div></div><div className="setting-row"><div><strong>Tamanho do pinyin</strong><small>{pySize}px</small></div><div className="size-control"><button onClick={() => setPySize(Math.max(10, pySize - 1))}><Minus size={14} /></button><button onClick={() => setPySize(Math.min(18, pySize + 1))}><Plus size={14} /></button></div></div></div><button className="secondary-button" onClick={() => { setHzSize(30); setPySize(13); setShowPinyin(true); notify("Ajustes restaurados"); }}><RotateCcw size={15} /> Restaurar padrões</button></div>}
          </div>
        </aside>
      </div>

      <div className="mobile-panel-tab" onClick={() => setPanelOpen(true)}><Settings2 size={15} /> Tradução · Progresso · Ajustes</div>

      {modalOpen && <div className="modal-backdrop" onClick={() => setModalOpen(false)}><div className="quick-modal" onClick={(event) => event.stopPropagation()}><div className="modal-heading"><div><span className="eyebrow">NOVA ANOTAÇÃO</span><h2>Cadastrar palavra</h2></div><button onClick={() => setModalOpen(false)}><X size={18} /></button></div><label>Hanzi<input value={selectedWord.hz} readOnly /></label><label>Pinyin<input defaultValue={selectedWord.py} /></label><label>Significado <span>*</span><input placeholder="tradução em português" autoFocus /></label><label>Frase de exemplo<textarea rows={3} placeholder="Uma frase curta para lembrar o contexto…" /></label><div className="modal-actions"><button className="secondary-button" onClick={() => setModalOpen(false)}>Cancelar</button><button className="primary-button" onClick={() => { setModalOpen(false); notify("Palavra cadastrada"); }}><Check size={16} /> Salvar palavra</button></div></div></div>}
      {toast && <div className="toast"><Info size={15} /> {toast}</div>}
    </main>
  );
}
