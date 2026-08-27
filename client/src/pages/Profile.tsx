import { LearningShell, PageHeader } from "@/components/LearningShell";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Check, EyeOff, LockKeyhole, Save, ShieldCheck, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useLocation } from "wouter";

const visibilityOptions = [
  { value: "private" as const, label: "Privado", description: "Somente você acessa este perfil.", icon: LockKeyhole },
  { value: "searchable" as const, label: "Pesquisável", description: "Seu perfil pode aparecer pelo identificador.", icon: Sparkles },
  { value: "friends" as const, label: "Amigos", description: "Visível apenas para conexões aprovadas.", icon: ShieldCheck },
];

export default function Profile() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const { data, isLoading, isError, refetch } = trpc.social.profile.me.useQuery();
  const updateProfile = trpc.social.profile.update.useMutation({
    onSuccess: async () => {
      await refetch();
      toast.success("Perfil atualizado.");
    },
    onError: error => toast.error(error.message || "Não foi possível atualizar o perfil."),
  });
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [visibility, setVisibility] = useState<"private" | "searchable" | "friends">("private");
  const [statsVisible, setStatsVisible] = useState(false);

  useEffect(() => {
    if (!data) return;
    setName(data.user.name);
    setHandle(data.user.handle ?? "");
    setVisibility(data.user.visibility);
    setStatsVisible(data.user.statsVisible);
  }, [data]);

  if (isLoading) return <LearningShell><div className="page-loading"><span className="brand-seal">生</span><p>Preparando seu perfil…</p></div></LearningShell>;
  if (isError || !data) return <LearningShell><div className="page-loading"><span className="brand-seal">生</span><p>Não foi possível carregar seu perfil.</p><button className="button-quiet" onClick={() => refetch()}>Tentar novamente</button></div></LearningShell>;

  const initial = name.trim().slice(0, 1).toUpperCase() || "生";
  const achievedCount = data.badges.filter(badge => badge.state === "achieved").length;
  const nextBadge = data.badges.find(badge => badge.state === "next");
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    updateProfile.mutate({
      name: name.trim(),
      handle: handle.trim() ? handle.trim().toLowerCase() : null,
      visibility,
      statsVisible,
    });
  };

  return <LearningShell><div className="page-wrap profile-page">
    <PageHeader eyebrow="Minha presença · 我的资料" title="Perfil de estudo" description="Um espaço para guardar seus marcos, sua constância e as escolhas de visibilidade do caderno." action={user?.role === "admin" ? <button className="button-quiet" onClick={() => navigate("/dictionary-coverage")}><ShieldCheck size={15} />Cobertura lexical</button> : undefined} />

    <section className="profile-hero" aria-labelledby="profile-name">
      <div className="profile-medallion" aria-hidden="true">{initial}</div>
      <div className="profile-hero-copy"><span className="card-kicker">PERFIL PRÓPRIO</span><h2 id="profile-name">{name || "Estudante"}</h2><p>{handle ? `@${handle}` : "Escolha um identificador para preparar sua presença social."}</p></div>
      <div className="profile-streak-mark"><span>SEQUÊNCIA ATUAL</span><strong>{data.stats.currentStreak}</strong><small>{data.stats.currentStreak === 1 ? "dia de prática" : "dias de prática"}</small></div>
    </section>

    <section className="profile-stat-grid" aria-label="Estatísticas do caderno">
      <article className="profile-stat-card"><span>TEXTOS</span><strong>{data.stats.totalTexts}</strong><small>adicionados ao caderno</small></article>
      <article className="profile-stat-card"><span>TEXTOS LIDOS</span><strong>{data.stats.textsRead}</strong><small>concluídos de verdade</small></article>
      <article className="profile-stat-card"><span>PALAVRAS</span><strong>{data.stats.totalWords}</strong><small>em movimento</small></article>
      <article className="profile-stat-card"><span>REVISÕES</span><strong>{data.stats.totalReviews}</strong><small>respostas registradas</small></article>
    </section>

    <section className="profile-panel badge-panel" aria-labelledby="badge-title">
      <div className="profile-section-heading"><div><span className="card-kicker">CONQUISTAS · 成就</span><h2 id="badge-title">Seu caminho de constância</h2></div><span className="badge-count">{achievedCount}/{data.badges.length} conquistados</span></div>
      <p className="profile-section-intro">Cada marco alcançado permanece no seu perfil. A sequência atual indica o próximo passo, mas não apaga o caminho que você já percorreu.</p>
      <div className="badge-road" aria-label="Linha de conquistas de sequência">
        {data.badges.map((badge, index) => <div key={badge.key} className={`badge-stop badge-stop--${badge.state}`}>
          <div className="badge-connector" aria-hidden="true">{index > 0 && <i />}</div>
          <div className="badge-token"><span>{badge.label}</span>{badge.state === "achieved" && <Check size={14} aria-hidden="true" />}</div>
          <strong>{badge.meaning}</strong><small>{badge.threshold} {badge.threshold === 1 ? "dia" : "dias"}</small>
          <span className="badge-state">{badge.state === "achieved" ? "Conquistado" : badge.state === "next" ? "Próximo marco" : "A caminho"}</span>
        </div>)}
      </div>
      {nextBadge && <div className="next-badge-note"><Sparkles size={16} aria-hidden="true" /><span>Próximo marco: <strong>{nextBadge.label} · {nextBadge.meaning}</strong> com {nextBadge.threshold} dias de sequência.</span></div>}
    </section>

    <form className="profile-panel profile-form" onSubmit={submit} aria-labelledby="profile-settings-title">
      <div className="profile-section-heading"><div><span className="card-kicker">AJUSTES · 设置</span><h2 id="profile-settings-title">Como você aparece</h2></div><span className="profile-private-note"><ShieldCheck size={15} /> e-mail privado</span></div>
      <div className="profile-form-grid">
        <label><span>Nome de exibição</span><input value={name} onChange={event => setName(event.target.value)} maxLength={120} required /><small>É o nome mostrado no seu próprio perfil.</small></label>
        <label><span>Identificador público</span><div className="handle-input"><b>@</b><input value={handle} onChange={event => setHandle(event.target.value.replace(/[^a-zA-Z0-9_]/g, "").slice(0, 24))} placeholder="seu_nome" /><span /></div><small>Use 3–24 letras, números ou sublinhado.</small></label>
      </div>
      <fieldset><legend>Visibilidade do perfil</legend><div className="visibility-options">{visibilityOptions.map(option => { const Icon = option.icon; return <label key={option.value} className={`visibility-option ${visibility === option.value ? "selected" : ""}`}><input type="radio" name="visibility" value={option.value} checked={visibility === option.value} onChange={() => setVisibility(option.value)} /><Icon size={17} aria-hidden="true" /><span><strong>{option.label}</strong><small>{option.description}</small></span></label>; })}</div></fieldset>
      <label className="stats-visibility-toggle"><input type="checkbox" checked={statsVisible} onChange={event => setStatsVisible(event.target.checked)} /><span className="toggle-check"><Check size={14} /></span><span><strong>Permitir que minhas estatísticas sejam públicas</strong><small>Você poderá ajustar isso antes de começar a procurar amigos.</small></span></label>
      <div className="profile-form-footer"><p><EyeOff size={15} /> O e-mail, as palavras e o conteúdo das leituras não entram no perfil social.</p><button className="button-seal" type="submit" disabled={updateProfile.isPending}><Save size={15} />{updateProfile.isPending ? "Salvando…" : "Salvar perfil"}</button></div>
    </form>
  </div></LearningShell>;
}
