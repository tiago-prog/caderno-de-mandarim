import { LearningShell, PageHeader } from "@/components/LearningShell";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { trpc } from "@/lib/trpc";
import { ArrowLeft, Check, LockKeyhole, Send, ShieldAlert, Sparkles, UserPlus, UsersRound } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useLocation, useRoute } from "wouter";

const HANDLE_PATTERN = /^[a-z0-9_]{3,24}$/;

function connectionSummary(connection: { status: "pending" | "accepted" | "blocked"; direction: "incoming" | "outgoing" } | undefined) {
  if (!connection) return { label: "Ainda não conectados", detail: "Envie um convite para estudar em conjunto.", tone: "new" };
  if (connection.status === "accepted") return { label: "Conexão aprovada", detail: "Este estudante já faz parte da sua rede.", tone: "accepted" };
  if (connection.status === "blocked") return { label: "Conexão indisponível", detail: "Este perfil não aceita novas conexões no momento.", tone: "blocked" };
  return connection.direction === "incoming"
    ? { label: "Pedido recebido", detail: "Há um convite esperando sua decisão em Pessoas.", tone: "pending" }
    : { label: "Convite enviado", detail: "Aguardando a resposta deste estudante.", tone: "pending" };
}

export default function PublicProfile() {
  const [, navigate] = useLocation();
  const [, params] = useRoute("/people/:handle");
  const [connectionDialogOpen, setConnectionDialogOpen] = useState(false);
  const normalizedHandle = (params?.handle || "").toLowerCase();
  const validHandle = HANDLE_PATTERN.test(normalizedHandle);
  const profileInput = useMemo(() => ({ handle: validHandle ? normalizedHandle : "___" }), [normalizedHandle, validHandle]);
  const profile = trpc.social.profile.public.useQuery(profileInput, { enabled: validHandle });
  const connections = trpc.social.connection.list.useQuery();
  const relationship = connections.data?.find(connection => connection.user.handle === normalizedHandle);
  const relationshipCopy = connectionSummary(relationship);
  const request = trpc.social.connection.request.useMutation({
    onSuccess: result => {
      setConnectionDialogOpen(false);
      toast.success(result.alreadyExists ? "Este convite já está em andamento." : "Pedido de conexão enviado.");
      void connections.refetch();
    },
    onError: error => toast.error(error.message || "Não foi possível enviar o convite."),
  });

  if (!validHandle) return <LearningShell><div className="page-wrap public-profile-page"><section className="public-profile-state"><ShieldAlert size={24} /><h1>Perfil indisponível</h1><p>Este endereço de perfil não é válido.</p><button className="button-quiet" onClick={() => navigate("/social")}><ArrowLeft size={15} />Voltar para Pessoas</button></section></div></LearningShell>;
  if (profile.isLoading) return <LearningShell><div className="page-loading"><span className="brand-seal">友</span><p>Preparando o perfil de estudo…</p></div></LearningShell>;
  if (profile.isError || !profile.data) return <LearningShell><div className="page-wrap public-profile-page"><section className="public-profile-state"><LockKeyhole size={24} /><h1>Perfil indisponível</h1><p>Este perfil está privado ou não pode ser acessado por sua conta.</p><button className="button-quiet" onClick={() => navigate("/social")}><ArrowLeft size={15} />Voltar para Pessoas</button></section></div></LearningShell>;

  const publicData = profile.data;
  const initial = publicData.user.name.slice(0, 1).toUpperCase() || "友";
  const achievedCount = publicData.badges.filter(badge => badge.state === "achieved").length;
  const nextBadge = publicData.badges.find(badge => badge.state !== "achieved");
  const canRequest = !relationship;

  return <LearningShell><div className="page-wrap profile-page public-profile-page">
    <PageHeader eyebrow="友 · PESSOAS" title="Perfil de estudo" description="Conheça os marcos que este estudante escolheu tornar visíveis." action={<button className="button-quiet public-profile-back" onClick={() => navigate("/social")}><ArrowLeft size={15} />Pessoas</button>} />
    <section className="profile-hero public-profile-hero" aria-labelledby="public-profile-name">
      <div className="profile-medallion" aria-hidden="true">{initial}</div>
      <div className="profile-hero-copy"><span className="card-kicker">PERFIL DE ESTUDO · 学友</span><h2 id="public-profile-name">{publicData.user.name}</h2><p>@{publicData.user.handle}</p></div>
      <div className={`public-profile-connection public-profile-connection--${relationshipCopy.tone}`}><span>CONEXÃO</span><strong>{relationshipCopy.label}</strong><small>{relationshipCopy.detail}</small>{canRequest && <button className="button-seal" onClick={() => setConnectionDialogOpen(true)}><UserPlus size={15} />Pedir conexão</button>}{relationship?.status === "pending" && relationship.direction === "incoming" && <button className="button-quiet" onClick={() => navigate("/social")}><UsersRound size={15} />Ver pedido</button>}</div>
    </section>

    {publicData.stats ? <>
      <section className="profile-stat-grid public-profile-stat-grid" aria-label="Estatísticas públicas de estudo">
        <article className="profile-stat-card"><span>SEQUÊNCIA</span><strong>{publicData.stats.currentStreak}</strong><small>{publicData.stats.currentStreak === 1 ? "dia de prática" : "dias de prática"}</small></article>
        <article className="profile-stat-card"><span>TEXTOS LIDOS</span><strong>{publicData.stats.textsRead}</strong><small>concluídos de verdade</small></article>
        <article className="profile-stat-card"><span>TEXTOS</span><strong>{publicData.stats.totalTexts}</strong><small>no caderno</small></article>
        <article className="profile-stat-card"><span>PALAVRAS</span><strong>{publicData.stats.totalWords}</strong><small>em movimento</small></article>
      </section>
      <section className="profile-panel badge-panel" aria-labelledby="public-badge-title"><div className="profile-section-heading"><div><span className="card-kicker">CONQUISTAS · 成就</span><h2 id="public-badge-title">Caminho de constância</h2></div><span className="badge-count">{achievedCount}/{publicData.badges.length} conquistados</span></div><p className="profile-section-intro">Os marcos públicos mostram apenas a constância de estudo. Palavras, leituras e atividades detalhadas permanecem privadas.</p><div className="badge-road" aria-label="Linha pública de conquistas de sequência">{publicData.badges.map((badge, index) => <div key={badge.key} className={`badge-stop badge-stop--${badge.state}`}><div className="badge-connector" aria-hidden="true">{index > 0 && <i />}</div><div className="badge-token"><span>{badge.label}</span>{badge.state === "achieved" && <Check size={14} aria-hidden="true" />}</div><strong>{badge.meaning}</strong><small>{badge.threshold} {badge.threshold === 1 ? "dia" : "dias"}</small><span className="badge-state">{badge.state === "achieved" ? "Conquistado" : "A caminho"}</span></div>)}</div>{nextBadge && <div className="next-badge-note"><Sparkles size={16} aria-hidden="true" /><span>Próximo marco público: <strong>{nextBadge.label} · {nextBadge.meaning}</strong>.</span></div>}</section>
    </> : <section className="profile-panel public-profile-private-panel"><LockKeyhole size={20} /><div><span className="card-kicker">ESTATÍSTICAS PRIVADAS</span><h2>Este estudante optou por não compartilhar seus números.</h2><p>O perfil continua visível conforme a configuração escolhida, mas a atividade de estudo permanece reservada.</p></div></section>}

    <Dialog open={connectionDialogOpen} onOpenChange={setConnectionDialogOpen}><DialogContent className="connection-request-dialog"><DialogHeader><span className="card-kicker">CONEXÃO · 关系</span><DialogTitle>Convidar {publicData.user.name}?</DialogTitle><DialogDescription>O convite só cria uma conexão depois que esta pessoa aceitar. Nenhum texto, palavra ou estatística privada será compartilhado.</DialogDescription></DialogHeader><div className="connection-request-person"><span className="person-avatar">{initial}</span><div><strong>{publicData.user.name}</strong><small>@{publicData.user.handle}</small></div></div><DialogFooter><button className="button-quiet" type="button" onClick={() => setConnectionDialogOpen(false)}>Cancelar</button><button className="button-seal" type="button" disabled={request.isPending} onClick={() => request.mutate({ handle: publicData.user.handle! })}><Send size={15} />{request.isPending ? "Enviando…" : "Enviar convite"}</button></DialogFooter></DialogContent></Dialog>
  </div></LearningShell>;
}
