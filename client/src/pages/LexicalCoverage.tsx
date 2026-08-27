import { LearningShell, PageHeader } from "@/components/LearningShell";
import { trpc } from "@/lib/trpc";
import { Check, CircleAlert, Loader2, RefreshCw, ShieldCheck, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

type QueueItem = {
  id: string;
  surface: string;
  category: "suffix" | "particle" | "proper-noun" | "compound" | "measure-word" | "other";
  contextHint: string;
  occurrenceCount: number;
  observationCount: number;
  priority: number;
  suggestion: {
    category: "suffix" | "particle" | "proper-noun" | "compound" | "measure-word" | "other";
    contextHint: string;
    pinyin?: string;
    pinyinNumbered?: string;
    meaningsPtBr?: string[];
    meaningsEn?: string[];
    partOfSpeechPtBr?: string[];
  };
};

const categoryLabel = {
  suffix: "Sufixo",
  particle: "Partícula",
  "proper-noun": "Nome próprio",
  compound: "Composto",
  "measure-word": "Classificador",
  other: "A verificar",
} as const;

const splitValues = (value: string) => value.split(";").map(item => item.trim()).filter(Boolean);

export default function LexicalCoverage() {
  const utils = trpc.useUtils();
  const { data, isLoading, isError, error, refetch } = trpc.lexicalCoverage.list.useQuery({ status: "detected", limit: 100 });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = useMemo(() => (data?.items ?? []).find(item => item.id === selectedId) as QueueItem | undefined, [data?.items, selectedId]);
  const [form, setForm] = useState({ traditional: "", pinyin: "", pinyinNumbered: "", meaningsPtBr: "", meaningsEn: "", partOfSpeechPtBr: "", labels: "supplementary", category: "other" as QueueItem["category"], sourceName: "revisão editorial manual", sourceReference: "" });

  useEffect(() => {
    const first = data?.items?.[0] as QueueItem | undefined;
    if (!selectedId && first) setSelectedId(first.id);
  }, [data?.items, selectedId]);

  useEffect(() => {
    if (!selected) return;
    const suggestion = selected.suggestion;
    setForm({
      traditional: selected.surface,
      pinyin: suggestion.pinyin ?? "",
      pinyinNumbered: suggestion.pinyinNumbered ?? "",
      meaningsPtBr: (suggestion.meaningsPtBr ?? []).join("; "),
      meaningsEn: (suggestion.meaningsEn ?? []).join("; "),
      partOfSpeechPtBr: (suggestion.partOfSpeechPtBr ?? []).join("; "),
      labels: "supplementary",
      category: suggestion.category,
      sourceName: "revisão editorial manual",
      sourceReference: "",
    });
  }, [selected?.id]);

  const approve = trpc.lexicalCoverage.approve.useMutation({
    onSuccess: async () => {
      toast.success("Complemento aprovado e incluído no índice lexical.");
      setSelectedId(null);
      await utils.lexicalCoverage.list.invalidate();
    },
    onError: issue => toast.error(issue.message || "Não foi possível aprovar a sugestão."),
  });
  const dismiss = trpc.lexicalCoverage.dismiss.useMutation({
    onSuccess: async () => {
      toast.info("Sugestão dispensada. Nenhuma entrada do dicionário foi alterada.");
      setSelectedId(null);
      await utils.lexicalCoverage.list.invalidate();
    },
    onError: issue => toast.error(issue.message || "Não foi possível dispensar a sugestão."),
  });

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected) return;
    const meaningsPtBr = splitValues(form.meaningsPtBr);
    const meaningsEn = splitValues(form.meaningsEn);
    const partOfSpeechPtBr = splitValues(form.partOfSpeechPtBr);
    if (!meaningsPtBr.length || !meaningsEn.length || !partOfSpeechPtBr.length) {
      toast.error("Informe ao menos uma glossa em português, uma referência em inglês e a classe gramatical.");
      return;
    }
    approve.mutate({
      queueId: selected.id,
      traditional: form.traditional.trim(),
      pinyin: form.pinyin.trim(),
      pinyinNumbered: form.pinyinNumbered.trim(),
      meaningsPtBr,
      meaningsEn,
      partOfSpeechPtBr,
      labels: splitValues(form.labels),
      category: form.category,
      sourceName: form.sourceName.trim(),
      sourceReference: form.sourceReference.trim(),
    });
  };

  if (isLoading) return <LearningShell><div className="page-loading"><Loader2 className="animate-spin" /><p>Preparando a fila lexical…</p></div></LearningShell>;
  if (isError) return <LearningShell><div className="page-loading"><ShieldCheck /><p>{error.message || "Acesso restrito à cobertura lexical."}</p><button className="button-quiet" onClick={() => refetch()}>Tentar novamente</button></div></LearningShell>;

  const items = (data?.items ?? []) as QueueItem[];
  return <LearningShell><div className="page-wrap lexical-coverage-page">
    <PageHeader eyebrow="Gestão editorial · 词汇覆盖" title="Cobertura lexical" description="Palavras ausentes detectadas nas leituras reais. A aprovação cria um complemento rastreável, sem alterar a fonte HSK 2.0." action={<button className="button-quiet" onClick={() => refetch()}><RefreshCw size={15} />Atualizar</button>} />
    <section className="lexical-coverage-notice"><CircleAlert size={18} /><p>Esta fila não salva frases nem adiciona nada automaticamente. Revise cada sugestão e informe uma fonte antes de aprovar.</p></section>
    {!items.length ? <section className="lexical-coverage-empty"><Check size={18} /><h2>Não há lacunas aguardando revisão.</h2><p>Quando uma leitura tiver um token chinês sem entrada, ele aparecerá aqui de forma agregada.</p></section> : <div className="lexical-coverage-grid">
      <section className="lexical-coverage-list" aria-label="Sugestões detectadas">
        <div className="lexical-coverage-list-heading"><span className="card-kicker">DETECTADOS</span><strong>{items.length}</strong></div>
        {items.map(item => <button key={item.id} type="button" className={`lexical-coverage-row ${selected?.id === item.id ? "selected" : ""}`} onClick={() => setSelectedId(item.id)}><span className="lexical-coverage-hanzi">{item.surface}</span><span><strong>{categoryLabel[item.category]}</strong><small>{item.contextHint}</small></span><span className="lexical-coverage-count">{item.occurrenceCount}×</span></button>)}
      </section>
      {selected && <form className="lexical-coverage-editor" onSubmit={submit}>
        <header><div><span className="card-kicker">REVISÃO MANUAL</span><h2>{selected.surface}</h2><p>{selected.contextHint}</p></div><span className="lexical-coverage-priority">Prioridade {selected.priority}</span></header>
        <div className="lexical-coverage-meta"><span>{selected.occurrenceCount} ocorrências</span><span>{selected.observationCount} contextos únicos</span><span>{categoryLabel[selected.category]}</span></div>
        <div className="lexical-coverage-form-grid">
          <label><span>Tradicional</span><input required value={form.traditional} onChange={event => setForm({ ...form, traditional: event.target.value })} /></label>
          <label><span>Categoria</span><select value={form.category} onChange={event => setForm({ ...form, category: event.target.value as QueueItem["category"] })}>{Object.entries(categoryLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label><span>Pinyin com tons</span><input required placeholder="men" value={form.pinyin} onChange={event => setForm({ ...form, pinyin: event.target.value })} /></label>
          <label><span>Pinyin numerado</span><input required placeholder="men5" value={form.pinyinNumbered} onChange={event => setForm({ ...form, pinyinNumbered: event.target.value })} /></label>
          <label><span>Português do Brasil</span><input required placeholder="separe sentidos com ;" value={form.meaningsPtBr} onChange={event => setForm({ ...form, meaningsPtBr: event.target.value })} /></label>
          <label><span>Referência em inglês</span><input required placeholder="separe sentidos com ;" value={form.meaningsEn} onChange={event => setForm({ ...form, meaningsEn: event.target.value })} /></label>
          <label><span>Classe gramatical</span><input required placeholder="sufixo" value={form.partOfSpeechPtBr} onChange={event => setForm({ ...form, partOfSpeechPtBr: event.target.value })} /></label>
          <label><span>Etiquetas</span><input value={form.labels} onChange={event => setForm({ ...form, labels: event.target.value })} /></label>
        </div>
        <label className="lexical-coverage-source"><span>Fonte ou procedência</span><input required value={form.sourceName} onChange={event => setForm({ ...form, sourceName: event.target.value })} /><textarea value={form.sourceReference} onChange={event => setForm({ ...form, sourceReference: event.target.value })} placeholder="URL, edição, nota de revisão ou referência bibliográfica." rows={3} /></label>
        <footer><button className="button-quiet danger" type="button" disabled={dismiss.isPending} onClick={() => { if (window.confirm(`Dispensar ${selected.surface}? A sugestão continuará registrada, mas não será adicionada ao dicionário.`)) dismiss.mutate({ queueId: selected.id }); }}><X size={15} />Dispensar</button><button className="button-seal" type="submit" disabled={approve.isPending}>{approve.isPending ? <Loader2 className="animate-spin" size={15} /> : <Check size={15} />}{approve.isPending ? "Aprovando…" : "Aprovar complemento"}</button></footer>
      </form>}
    </div>}
  </div></LearningShell>;
}
