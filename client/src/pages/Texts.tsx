import { LearningShell, PageHeader } from "@/components/LearningShell";
import * as React from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { formatDate, LearningText, parseTags, sentenceSplit, textPreview } from "@/lib/learning";
import { trpc } from "@/lib/trpc";
import { BookOpenText, CheckCircle2, ChevronDown, Pencil, Plus, Search, Share2, Trash2, X } from "lucide-react";
import { FormEvent, useMemo, useState } from "react";
import { toast } from "sonner";
import { useLocation } from "wouter";
import { pinyin } from "pinyin-pro";

const emptyText = { title: "", original: "", pinyin: "", translation: "", translationSegments: [] as string[], tags: "", detailTranslations: false };

export default function Texts() {
  const [, navigate] = useLocation();
  const { data, isLoading, isError, refetch } = trpc.learning.read.texts.useQuery();
  const utils = trpc.useUtils();
  const [query, setQuery] = useState("");
  const [form, setForm] = useState(emptyText);
  const [editing, setEditing] = useState<LearningText | null>(null);
  const [showForm, setShowForm] = useState(false);
  const refreshTexts = () => { utils.learning.read.texts.invalidate(); utils.learning.read.dashboard.invalidate(); utils.learning.read.reader.invalidate(); };
  const create = trpc.learning.text.create.useMutation({ onSuccess: record => { refreshTexts(); toast.success(record.autoSegmented ? `Texto salvo e tradução dividida em ${record.translationSegments.length} sentenças.` : "Texto salvo"); setShowForm(false); setForm(emptyText); navigate(`/reader/${record.id}`); }, onError: () => toast.error("Não foi possível salvar o texto. Tente novamente.") });
  const update = trpc.learning.text.update.useMutation({ onSuccess: record => { refreshTexts(); toast.success(record.autoSegmented ? `Texto atualizado e tradução dividida em ${record.translationSegments.length} sentenças.` : "Texto atualizado"); setShowForm(false); setEditing(null); }, onError: () => toast.error("Não foi possível atualizar o texto. Tente novamente.") });
  const remove = trpc.learning.text.remove.useMutation({ onSuccess: () => { refreshTexts(); toast.success("Texto removido"); }, onError: () => toast.error("Não foi possível remover o texto. Tente novamente.") });
  const texts = (data?.texts || []) as LearningText[];
  const visible = useMemo(() => texts.filter(text => `${text.title} ${text.original} ${text.tags.join(" ")}`.toLowerCase().includes(query.toLowerCase())), [texts, query]);
  const sentences = useMemo(() => sentenceSplit(form.original), [form.original]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const translation = form.translation.trim() || form.translationSegments.filter(Boolean).join(" ");
    const input = { title: form.title, original: form.original, pinyin: form.pinyin, translation, translationSegments: form.translationSegments, tags: parseTags(form.tags) };
    if (editing) update.mutate({ id: editing.id, ...input }); else create.mutate(input);
  };
  const openEdit = (text: LearningText) => {
    setEditing(text);
    setForm({ title: text.title, original: text.original, pinyin: text.pinyin, translation: text.translation, translationSegments: text.translationSegments, tags: text.tags.join(", "), detailTranslations: text.translationSegments.length > 0 });
    setShowForm(true);
  };
  const prepareSegments = () => setForm(current => ({ ...current, detailTranslations: true, translationSegments: sentences.map((_, index) => current.translationSegments[index] || "") }));
  const updateSegment = (index: number, value: string) => setForm(current => ({ ...current, translationSegments: current.translationSegments.map((item, position) => position === index ? value : item) }));

  return <LearningShell><div className="page-wrap"><PageHeader eyebrow="文 · TEXTOS" title="Textos" description="Guarde leituras com o original, pinyin, tradução e contexto de estudo." action={<button className="button-seal" onClick={() => { setEditing(null); setForm(emptyText); setShowForm(true); }}><Plus size={16} />Novo texto</button>} />
    <div className="toolbar"><div className="search-field"><Search size={17} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar por título, conteúdo ou tag…" /></div><span className="toolbar-count">{visible.length} textos</span></div><section className="texts-grid">{isLoading ? <div className="empty-note">Carregando leituras…</div> : isError ? <div className="empty-note"><p>Não foi possível carregar seus textos.</p><button className="button-quiet" onClick={() => refetch()}>Tentar novamente</button></div> : visible.map(text => <article className="text-card" key={text.id}><div className="text-card-top"><div className={`reading-state ${text.readingStatus}`}>{text.readingStatus === "completed" ? <CheckCircle2 size={14} /> : <BookOpenText size={14} />}{text.readingStatus === "completed" ? "Concluído" : text.readingStatus === "in-progress" ? "Em leitura" : "Não iniciado"}</div><div className="row-actions"><button aria-label={`Editar ${text.title}`} onClick={() => openEdit(text)}><Pencil size={15} /></button><button aria-label={`Compartilhar ${text.title}`} onClick={() => navigate(`/social?share=${text.id}`)}><Share2 size={15} /></button><button aria-label={`Remover ${text.title}`} onClick={() => { if (confirm(`Remover “${text.title}”?`)) remove.mutate({ id: text.id }); }}><Trash2 size={15} /></button></div></div><h2>{text.title}</h2><p className="hanzi-preview">{textPreview(text.original, 60)}</p><p className="muted-copy">{textPreview(text.translation || "Sem tradução adicionada.", 88)}</p><div className="tag-list">{text.tags.slice(0, 2).map(tag => <span key={tag}>{tag}</span>)}</div><footer><span>{formatDate(text.updatedAt)}</span><button className="text-link" onClick={() => navigate(`/reader/${text.id}`)}>Abrir leitor</button></footer></article>)}</section>
    <Dialog open={showForm} onOpenChange={open => { if (!open) setShowForm(false); }}><DialogContent className="text-form-dialog" showCloseButton={false}><header className="text-form-dialog-header"><button className="text-form-dialog-close" type="button" aria-label="Fechar formulário" onClick={() => setShowForm(false)}><X size={18} /></button><span className="card-kicker">{editing ? "EDITAR TEXTO" : "NOVO TEXTO"}</span><DialogTitle>{editing ? "Ajustar leitura" : "Guardar uma nova leitura"}</DialogTitle><DialogDescription className="sr-only">Formulário para registrar uma leitura com original, pinyin, tradução e tags.</DialogDescription></header><form className="text-form-dialog-form" onSubmit={submit}><div className="text-form-dialog-scroll"><label>Título<input required value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} /></label><label>Original em chinês<textarea required className="hanzi-input" value={form.original} onChange={event => setForm({ ...form, original: event.target.value })} rows={5} /></label><label>Pinyin<span className="label-action"><span>Pronúncia do texto</span><button type="button" onClick={() => setForm({ ...form, pinyin: form.original ? pinyin(form.original, { toneType: "symbol" }) : "" })}>Gerar pinyin</button></span><textarea value={form.pinyin} onChange={event => setForm({ ...form, pinyin: event.target.value })} rows={3} /></label><label>Tradução do texto<span className="label-action"><span>O sistema divide automaticamente quando as sentenças coincidem.</span></span><textarea value={form.translation} onChange={event => setForm({ ...form, translation: event.target.value })} rows={4} placeholder="Tradução completa em português" /></label><div className="segment-header"><label>Detalhar tradução por sentença <small>(opcional)</small></label><button type="button" className="button-quiet" aria-expanded={form.detailTranslations} onClick={() => setForm(current => ({ ...current, detailTranslations: !current.detailTranslations }))}>{form.detailTranslations ? "Ocultar detalhes" : "Detalhar sentenças"}<ChevronDown size={15} /></button></div><p className="segment-help">Use apenas se quiser revisar ou substituir o alinhamento automático por sentença.</p>{form.detailTranslations && <div className="translation-segments"><div className="segment-header"><span>{sentences.length ? `${sentences.length} sentenças identificadas` : "Adicione o original para preparar sentenças"}</span><button type="button" className="button-quiet" disabled={!sentences.length} onClick={prepareSegments}>Preparar sentenças</button></div>{form.translationSegments.map((segment, index) => <label className="translation-segment" key={index}><span><b>{String(index + 1).padStart(2, "0")}</b>{sentences[index]}</span><textarea value={segment} onChange={event => updateSegment(index, event.target.value)} rows={2} placeholder="Tradução desta sentença" /></label>)}{form.original && !form.translationSegments.length && <div className="segment-empty">Ao salvar, o alinhamento é preparado automaticamente quando as sentenças coincidem.</div>}</div>}<label>Tags<input value={form.tags} onChange={event => setForm({ ...form, tags: event.target.value })} placeholder="hsk2, cotidiano" /></label></div><footer className="text-form-dialog-footer"><button type="button" className="button-quiet" onClick={() => setShowForm(false)}>Cancelar</button><button className="button-seal" disabled={create.isPending || update.isPending}>{editing ? "Salvar" : "Criar texto"}</button></footer></form></DialogContent></Dialog>
  </div></LearningShell>;
}
