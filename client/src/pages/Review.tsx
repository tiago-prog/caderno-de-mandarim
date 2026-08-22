import { LearningShell, PageHeader } from "@/components/LearningShell";
import * as React from "react";
import { LearningWord } from "@/lib/learning";
import { trpc } from "@/lib/trpc";
import { ArrowRight, BrainCircuit, Check, CircleHelp, Headphones, RefreshCw, RotateCcw, Sparkles, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { reviewResponseCue, ReviewRating } from "@/lib/reviewFeedback";

type ReviewMode = "scheduled" | "free" | null;
type Rating = ReviewRating;

function speakHanzi(value: string) {
  if (!window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(value);
  utterance.lang = "zh-CN";
  utterance.rate = 0.82;
  window.speechSynthesis.speak(utterance);
}

function stampSound() {
  try {
    const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    const gain = context.createGain();
    gain.connect(context.destination);
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.14, context.currentTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.25);
    [132, 198].forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      oscillator.type = "triangle";
      oscillator.frequency.setValueAtTime(frequency, context.currentTime + index * 0.025);
      oscillator.connect(gain);
      oscillator.start(context.currentTime + index * 0.025);
      oscillator.stop(context.currentTime + 0.27);
    });
    window.setTimeout(() => context.close(), 360);
  } catch { /* o feedback sonoro nunca bloqueia a prática */ }
}

export default function Review() {
  const utils = trpc.useUtils();
  const { data: summary, isLoading: loadingStats, isError: summaryError, refetch: refetchSummary } = trpc.learning.read.review.useQuery();
  const { data: due, isLoading: loadingDue, isError: dueError, refetch: refetchDue } = trpc.learning.review.due.useQuery({ limit: 20 });
  const [mode, setMode] = useState<ReviewMode>(null);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [queue, setQueue] = useState<LearningWord[]>([]);
  const [repeatedIds, setRepeatedIds] = useState<Set<string>>(() => new Set());
  const [practiceChoiceOpen, setPracticeChoiceOpen] = useState(false);
  const [responseCue, setResponseCue] = useState<string | null>(null);

  const rate = trpc.learning.review.rate.useMutation();
  const word = queue[index];
  const sessionComplete = mode !== null && queue.length > 0 && !word;

  useEffect(() => {
    if (sessionComplete) stampSound();
  }, [sessionComplete]);

  const startScheduled = () => {
    setMode("scheduled");
    setQueue((due || []) as unknown as LearningWord[]);
    setIndex(0);
    setFlipped(false);
    setRepeatedIds(new Set());
    setResponseCue(null);
  };

  const startFree = () => {
    const shuffled = [...((summary?.words || []) as unknown as LearningWord[])].sort(() => Math.random() - 0.5).slice(0, 20);
    setMode("free");
    setQueue(shuffled);
    setIndex(0);
    setFlipped(false);
    setRepeatedIds(new Set());
    setPracticeChoiceOpen(false);
    setResponseCue(null);
  };

  const advance = (rating: Rating, persist: boolean) => {
    const current = queue[index];
    if (!current) return;
    let nextQueue = queue;
    if (rating === "forgot" && !repeatedIds.has(current.id)) {
      nextQueue = [...queue, current];
      setRepeatedIds(ids => new Set([...Array.from(ids), current.id]));
    }
    setQueue(nextQueue);
    setIndex(position => position + 1);
    setFlipped(false);
    setResponseCue(reviewResponseCue(rating, persist));
  };

  const rateScheduled = (rating: Rating) => {
    if (!word) return;
    rate.mutate({ wordId: word.id, rating }, { onSuccess: () => { advance(rating, true); utils.learning.read.review.invalidate(); utils.learning.read.dashboard.invalidate(); utils.learning.read.words.invalidate(); utils.learning.read.reader.invalidate(); utils.learning.review.due.invalidate(); }, onError: () => toast.error("Não foi possível atualizar a agenda de revisão. Tente novamente.") });
  };

  const reset = () => { setMode(null); setQueue([]); setIndex(0); setRepeatedIds(new Set()); setPracticeChoiceOpen(false); setResponseCue(null); utils.learning.review.due.invalidate(); };
  const stats = summary?.stats;
  const bootstrap = summary;
  const loading = loadingStats || loadingDue;

  return <LearningShell><div className="page-wrap review-page"><PageHeader eyebrow="复 · REVISÃO" title="Repetição espaçada" description="Escolha como quer praticar antes de virar o primeiro cartão." />
    {loading ? <div className="empty-note">Preparando seu espaço de prática…</div> : summaryError || dueError ? <div className="empty-note"><p>Não foi possível carregar a revisão.</p><button className="button-quiet" onClick={() => { refetchSummary(); refetchDue(); }}>Tentar novamente</button></div> : mode === null ? <section className="review-lobby"><div className="review-lobby-stats"><article><span className="card-kicker">PARA HOJE</span><strong>{stats?.due || 0}</strong><p>{stats?.due === 1 ? "palavra pronta" : "palavras prontas"}</p></article><article><span className="card-kicker">CONSTÂNCIA</span><strong>{stats?.streakCount || 0}</strong><p>dias de prática</p></article><article><span className="card-kicker">TOTAL</span><strong>{stats?.totalReviews || 0}</strong><p>revisões registradas</p></article></div><div className="review-choice-grid"><article className="review-choice scheduled"><span className="choice-icon"><BrainCircuit size={24} /></span><span className="card-kicker">REVISAR AGENDA</span><h2>Encontrar o que está vencido.</h2><p>Atualiza suas caixas, a próxima data de revisão, a constância e as estatísticas do caderno.</p><button className="button-seal" disabled={!stats?.due} onClick={startScheduled}>{stats?.due ? <>Começar revisão <ArrowRight size={15} /></> : "Nada vencido agora"}</button></article><article className="review-choice free"><span className="choice-icon"><Sparkles size={24} /></span><span className="card-kicker">PRÁTICA LIVRE</span><h2>Estudar sem agenda.</h2><p>Escolhe palavras aleatórias para treinar memória, sem modificar suas caixas ou estatísticas.</p><button className="button-quiet" disabled={!bootstrap?.words.length} onClick={() => setPracticeChoiceOpen(!practiceChoiceOpen)}>Praticar palavras <ArrowRight size={15} /></button>{practiceChoiceOpen && <div className="practice-note"><CircleHelp size={15} /><span>Este modo não altera o banco. Você pode repetir palavras à vontade.</span><button onClick={startFree}>Iniciar prática livre</button></div>}</article></div></section> : queue.length === 0 ? <section className="completion-card"><Sparkles size={28} /><span className="card-kicker">CADERNO VAZIO</span><h2>Primeiro, cultive uma palavra.</h2><p>Capture uma palavra enquanto lê ou cadastre uma nova no seu caderno.</p><button className="button-seal" onClick={reset}>Voltar à revisão</button></section> : sessionComplete ? <section className="review-complete"><div className="review-stamp">完</div><span className="card-kicker">{mode === "free" ? "PRÁTICA ENCERRADA" : "REVISÃO CONCLUÍDA"}</span><h2>{mode === "free" ? "Boa prática." : "Por hoje, está ótimo."}</h2><p>{mode === "free" ? "Você treinou sem alterar a agenda. Quando quiser, volte à revisão agendada." : "A agenda foi atualizada. Se quiser continuar sem impacto, use a prática livre."}</p><div><button className="button-seal" onClick={startFree}><Sparkles size={15} />Prática livre</button><button className="button-quiet" onClick={reset}>Voltar</button></div></section> : word && <section className="flashcard-wrap"><div className="review-progress"><span>{index + 1} de {queue.length}</span><i><b style={{ width: `${((index + 1) / Math.max(1, queue.length)) * 100}%` }} /></i>{mode === "free" && <small>prática livre · sem impacto</small>}{responseCue && <small className="review-response-cue" role="status">{responseCue}</small>}</div><div className="flashcard-scene"><div className={`flashcard-3d ${flipped ? "flipped" : ""}`} role="button" tabIndex={0} onClick={() => setFlipped(!flipped)} onKeyDown={event => { if (event.key === "Enter" || event.key === " ") setFlipped(!flipped); }}><section className="flashcard-face front"><span className="card-kicker">HANZI</span><strong>{word.hanzi}</strong><button aria-label="Ouvir pronúncia" onClick={event => { event.stopPropagation(); speakHanzi(word.hanzi); }}><Volume2 size={19} /></button><small>Toque para virar</small></section><section className="flashcard-face back"><span className="card-kicker">SIGNIFICADO</span><strong>{word.meaning}</strong><span>{word.pinyin}</span>{word.notes && <small>{word.notes}</small>}</section></div></div>{flipped && <div className="review-rating-row">{mode === "scheduled" ? <><button className="rating-forgot" onClick={() => rateScheduled("forgot")} disabled={rate.isPending}><span>Não lembrei</span><small>volta em 1 dia</small></button><button className="rating-hard" onClick={() => rateScheduled("hard")} disabled={rate.isPending}><span>Lembrei difícil</span><small>intervalo menor</small></button><button className="rating-easy" onClick={() => rateScheduled("easy")} disabled={rate.isPending}><span>Lembrei fácil</span><small>intervalo maior</small></button></> : <><button className="rating-forgot" onClick={() => advance("forgot", false)}><span>Repetir</span><small>volta uma vez</small></button><button className="rating-hard" onClick={() => advance("hard", false)}><span>Próxima</span><small>sem efeito</small></button><button className="rating-easy" onClick={() => advance("easy", false)}><span>Dominei hoje</span><small>sem efeito</small></button></>}</div>}<button className="review-exit" onClick={reset}><RotateCcw size={14} />Encerrar sessão</button></section>}
  </div></LearningShell>;
}
