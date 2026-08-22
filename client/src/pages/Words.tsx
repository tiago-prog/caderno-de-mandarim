import * as React from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { LearningShell, PageHeader } from "@/components/LearningShell";
import { VocabularyCard } from "@/components/VocabularyCard";
import { LearningWord, parseTags } from "@/lib/learning";
import { trpc } from "@/lib/trpc";
import { Check, Plus, Search, X } from "lucide-react";
import { FormEvent, useMemo, useState } from "react";
import { toast } from "sonner";
import { pinyin } from "pinyin-pro";

const blank = { hanzi: "", pinyin: "", meaning: "", notes: "", tags: "" };

export default function Words() {
  const { data, isLoading, isError, refetch } = trpc.learning.read.words.useQuery();
  const utils = trpc.useUtils();
  const [query, setQuery] = useState("");
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState<LearningWord | null>(null);
  const [showForm, setShowForm] = useState(false);
  const refreshWords = () => { utils.learning.read.words.invalidate(); utils.learning.read.dashboard.invalidate(); utils.learning.read.review.invalidate(); utils.learning.read.reader.invalidate(); };

  const create = trpc.learning.word.create.useMutation({
    onSuccess: result => {
      refreshWords();
      toast[result.status === "created" ? "success" : "info"](result.status === "created" ? "Palavra adicionada ao caderno" : "A palavra já estava no caderno; pendências correspondentes foram resolvidas.");
      setShowForm(false);
      setForm(blank);
    },
    onError: () => toast.error("Não foi possível adicionar a palavra. Tente novamente."),
  });
  const update = trpc.learning.word.update.useMutation({
    onSuccess: result => {
      refreshWords();
      if (result.status === "existing") {
        toast.info("Já existe outra palavra com este hanzi.");
        return;
      }
      toast.success("Palavra atualizada");
      setEditing(null);
      setShowForm(false);
      setForm(blank);
    },
    onError: () => toast.error("Não foi possível atualizar a palavra. Tente novamente."),
  });
  const remove = trpc.learning.word.remove.useMutation({
    onSuccess: () => {
      refreshWords();
      toast.success("Palavra removida");
    },
    onError: () => toast.error("Não foi possível remover a palavra. Tente novamente."),
  });
  const acceptPending = trpc.learning.pending.remove.useMutation({
    onSuccess: () => {
      refreshWords();
      toast.success("Captura descartada");
    },
    onError: () => toast.error("Não foi possível descartar a captura. Tente novamente."),
  });

  const words = (data?.words || []) as LearningWord[];
  const pending = data?.pending || [];
  const visible = useMemo(() => words.filter(word => `${word.hanzi} ${word.pinyin} ${word.meaning} ${word.tags.join(" ")}`.toLowerCase().includes(query.toLowerCase())), [words, query]);
  const openNew = () => {
    setEditing(null);
    setForm(blank);
    setShowForm(true);
  };
  const openEdit = (word: LearningWord) => {
    setEditing(word);
    setForm({ hanzi: word.hanzi, pinyin: word.pinyin, meaning: word.meaning, notes: word.notes, tags: word.tags.join(", ") });
    setShowForm(true);
  };
  const requestRemoval = (word: LearningWord) => {
    if (confirm(`Remover “${word.hanzi}” do caderno?`)) remove.mutate({ id: word.id });
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const input = { hanzi: form.hanzi, pinyin: form.pinyin, meaning: form.meaning, notes: form.notes, tags: parseTags(form.tags) };
    if (editing) update.mutate({ id: editing.id, ...input, box: editing.box });
    else create.mutate(input);
  };
  const convertPending = (capture: typeof pending[number]) => {
    setEditing(null);
    setForm({ hanzi: capture.hanzi, pinyin: capture.pinyin, meaning: "", notes: capture.example ? `Frase: ${capture.example}` : "", tags: "" });
    setShowForm(true);
  };

  return <LearningShell><div className="page-wrap"><PageHeader eyebrow="词 · VOCABULÁRIO" title="Palavras" description="Cada item carrega significado, contexto e seu próximo encontro na revisão." action={<button className="button-seal" onClick={openNew}><Plus size={16} />Nova palavra</button>} />
    <div className="toolbar"><div className="search-field"><Search size={17} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar hanzi, pinyin, significado ou tag…" /></div><span className="toolbar-count">{visible.length} de {words.length}</span></div>
    <section className="vocab-card-grid" aria-label="Palavras do caderno">{isLoading ? <div className="empty-note">Carregando vocabulário…</div> : isError ? <div className="empty-note"><p>Não foi possível carregar seu vocabulário.</p><button className="button-quiet" onClick={() => refetch()}>Tentar novamente</button></div> : visible.length ? visible.map(word => <VocabularyCard key={word.id} word={word} onEdit={openEdit} onRemove={requestRemoval} />) : <div className="empty-note">Nenhuma palavra corresponde à busca.</div>}</section>
    {pending.length > 0 && <section className="pending-section"><div className="section-title"><div><span className="card-kicker">CAPTURAS</span><h2>Pendentes de cadastro</h2></div><span className="count-chip">{pending.length}</span></div>{pending.map(capture => <article className="pending-row" key={capture.id}><div><strong className="hanzi-word">{capture.hanzi}</strong><span className="pinyin-word">{capture.pinyin || "pinyin a confirmar"}</span><p>{capture.example || "Sem frase de contexto"}</p></div><div className="row-actions"><button className="button-quiet" onClick={() => convertPending(capture)}><Check size={15} />Cadastrar</button><button aria-label="Descartar" onClick={() => acceptPending.mutate({ id: capture.id })}><X size={17} /></button></div></article>)}</section>}
    <Dialog open={showForm} onOpenChange={open => { if (!open) setShowForm(false); }}><DialogContent className="word-form-dialog" showCloseButton={false}><header className="word-form-dialog-header"><button className="word-form-dialog-close" type="button" aria-label="Fechar formulário" onClick={() => setShowForm(false)}><X size={18} /></button><span className="card-kicker">{editing ? "EDITAR PALAVRA" : "NOVA PALAVRA"}</span><DialogTitle>{editing ? "Ajustar registro" : "Adicionar ao caderno"}</DialogTitle><DialogDescription className="sr-only">Formulário para registrar uma palavra com hanzi, pinyin, significado, notas e tags.</DialogDescription></header><form className="word-form-dialog-form" onSubmit={submit}><div className="word-form-dialog-scroll"><div className="two-fields"><label>Hanzi<input required value={form.hanzi} onChange={event => setForm({ ...form, hanzi: event.target.value })} /></label><label>Pinyin<div className="input-with-action"><input value={form.pinyin} onChange={event => setForm({ ...form, pinyin: event.target.value })} /><button type="button" onClick={() => setForm({ ...form, pinyin: form.hanzi ? pinyin(form.hanzi, { toneType: "symbol" }) : "" })}>Gerar</button></div></label></div><label>Significado<input required value={form.meaning} onChange={event => setForm({ ...form, meaning: event.target.value })} /></label><label>Tags<input value={form.tags} onChange={event => setForm({ ...form, tags: event.target.value })} placeholder="hsk1, verbos" /></label><label>Notas<textarea value={form.notes} onChange={event => setForm({ ...form, notes: event.target.value })} rows={4} /></label></div><footer className="word-form-dialog-footer"><button type="button" className="button-quiet" onClick={() => setShowForm(false)}>Cancelar</button><button className="button-seal" disabled={create.isPending || update.isPending}>{editing ? "Salvar" : "Adicionar"}</button></footer></form></DialogContent></Dialog>
  </div></LearningShell>;
}
