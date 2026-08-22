import { LearningShell, PageHeader } from "@/components/LearningShell";
import * as React from "react";
import { boxLabel, formatDate, LearningText, LearningWord, textPreview, wordStatus } from "@/lib/learning";
import { trpc } from "@/lib/trpc";
import { ArrowRight, BookOpenText, Flame, Layers3, Sparkles, Tags } from "lucide-react";
import { useLocation } from "wouter";

export default function Home() {
  const [, navigate] = useLocation();
  const { data, isLoading, isError, refetch } = trpc.learning.read.dashboard.useQuery();

  if (isLoading) {
    return <LearningShell><div className="page-loading"><span className="brand-seal">生</span><p>Preparando o seu caderno…</p></div></LearningShell>;
  }

  if (isError || !data) {
    return <LearningShell><div className="page-loading"><span className="brand-seal">生</span><p>Não foi possível carregar o seu caderno.</p><button className="button-quiet" onClick={() => refetch()}>Tentar novamente</button></div></LearningShell>;
  }

  const recent = data.recent as LearningWord[];
  const currentText = data.currentText as LearningText | null;
  const due = data.stats.due;
  const dailyTitle = due ? `${due} ${due === 1 ? "palavra pede revisão" : "palavras pedem revisão"}` : currentText ? "A leitura continua aberta" : "O caderno aguarda o primeiro texto";
  const dailyCopy = due ? "Uma sessão breve mantém as palavras em movimento." : currentText ? "Retome o texto em foco e registre o próximo encontro." : "Comece por uma leitura em chinês e deixe o caderno crescer.";
  const categories = [
    { label: "Desconhecido", count: data.stats.distribution[0], detail: "acabou de entrar" },
    { label: "Aprendendo", count: data.stats.distribution[1], detail: "encontros frequentes" },
    { label: "Em progresso", count: data.stats.distribution[2], detail: "começa a se firmar" },
    { label: "Dominado", count: data.stats.distribution[3] + data.stats.distribution[4], detail: "intervalos maiores" },
  ];

  return <LearningShell><div className="page-wrap dashboard-page">
    <header className="dashboard-preamble" aria-labelledby="dashboard-motto">
      <div className="dashboard-identity">
        <div className="dashboard-crest" aria-hidden="true"><span>生</span><span>词</span></div>
        <div className="dashboard-identity-copy">
          <p className="dashboard-catalogue">生词本 <i /> 词语札记</p>
          <h1 id="dashboard-motto">温故而知新</h1>
          <p className="dashboard-translation">Rever o que já se sabe abre caminho para o novo.</p>
        </div>
      </div>
      <aside className="dashboard-daily-brief" aria-label="Ritual de estudo de hoje">
        <span>今日功课 · HOJE</span>
        <strong>{dailyTitle}</strong>
        <p>{dailyCopy}</p>
        <button className="button-seal" onClick={() => navigate(due ? "/review" : currentText ? `/reader/${currentText.id}` : "/texts")}><Sparkles size={16} />{due ? "Revisar agora" : currentText ? "Retomar leitura" : "Abrir textos"}</button>
      </aside>
      <div className="dashboard-grid-mark" aria-hidden="true"><i /><i /><i /><i /></div>
    </header>

    <section className="dashboard-grid hero-grid dashboard-overview" aria-label="Panorama do caderno">
      <article className="editorial-card review-card"><span className="card-kicker">REVISÃO DE HOJE</span><strong>{due}</strong><p>{due === 1 ? "palavra espera uma revisão" : "palavras esperam uma revisão"}</p><button className="text-link" onClick={() => navigate("/review")}>Começar sessão <ArrowRight size={14} /></button></article>
      <article className="editorial-card streak-card"><Flame size={22} /><div><span className="card-kicker">CONSTÂNCIA</span><strong>{data.stats.streakCount} dias</strong><p>A sua sequência cresce com uma revisão por dia.</p></div></article>
      <article className="editorial-card small-stat"><Tags size={19} /><span className="card-kicker">VOCABULÁRIO</span><strong>{data.stats.totalWords}</strong><small>palavras ativas</small></article>
    </section>

    <section className="dashboard-grid lower-grid"><article className="editorial-card reading-card reading-card-compact"><div className="section-title"><div><span className="card-kicker">LEITURA EM FOCO</span><h2>{currentText?.title || "Seu próximo texto"}</h2></div><BookOpenText size={22} /></div><p className="hanzi-preview">{currentText ? textPreview(currentText.original, 46) : "Adicione um texto para começar."}</p><p className="muted-copy">{currentText ? textPreview(currentText.translationSegments[0] || currentText.translation || "", 108) : "O leitor une pinyin, tradução e seu vocabulário."}</p><button className="button-quiet" onClick={() => currentText ? navigate(`/reader/${currentText.id}`) : navigate("/texts")}>{currentText ? "Continuar leitura" : "Criar texto"}<ArrowRight size={15} /></button></article><article className="editorial-card distribution-card"><div className="section-title"><div><span className="card-kicker">VOCABULÁRIO</span><h2>Conhecimento em movimento</h2></div><Layers3 size={20} /></div><div className="knowledge-states">{categories.map((state, index) => <div key={state.label} className={`knowledge-state state-${index + 1}`}><i /><div><strong>{state.count}</strong><span>{state.label}</span><small>{state.detail}</small></div></div>)}</div><p className="muted-copy">Os estados mostram o estágio de cada palavra, não o tamanho do texto lido.</p></article></section>

    <section className="content-section"><div className="section-title"><div><span className="card-kicker">ADIÇÕES RECENTES</span><h2>Palavras que você está cultivando</h2></div><button className="text-link" onClick={() => navigate("/words")}>Ver caderno <ArrowRight size={14} /></button></div><div className="vocab-card-grid vocab-card-grid-recent">{recent.length ? recent.map(word => <article key={word.id} className="vocab-card"><span className={`status-dot vocab-status ${wordStatus(word.box)}`} /><div className="vocab-card-box"><span className="vocab-pinyin">{word.pinyin || "pinyin pendente"}</span><strong className="vocab-hanzi">{word.hanzi}</strong><small className="vocab-box-mark">B{word.box}</small></div><div className="vocab-card-meta"><p className="vocab-card-meaning">{word.meaning}</p><div className="vocab-card-footer"><small>{boxLabel(word.box)}</small><small>{formatDate(word.updatedAt)}</small></div></div></article>) : <div className="empty-note">Seu caderno está vazio. Capture uma palavra enquanto lê.</div>}</div></section>
  </div></LearningShell>;
}
