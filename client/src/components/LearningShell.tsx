import { BookOpenText, ChevronRight, FileText, Flame, Home, LogOut, PanelLeft, Sparkles, Tags } from "lucide-react";
import { ReactNode, useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";

const menu = [
  { href: "/", label: "Início", icon: Home, glyph: "今" },
  { href: "/words", label: "Palavras", icon: Tags, glyph: "词" },
  { href: "/texts", label: "Textos", icon: FileText, glyph: "文" },
  { href: "/review", label: "Revisão", icon: Sparkles, glyph: "复" },
];

export function LearningShell({ children, compact = false }: { children: ReactNode; compact?: boolean }) {
  const [location, navigate] = useLocation();
  const { user, logout, loading } = useAuth();
  const [leavingLogin, setLeavingLogin] = useState(false);
  const enterCaderno = () => { setLeavingLogin(true); window.setTimeout(() => startLogin(), 170); };
  if (loading) return <div className="auth-page"><div className="auth-content"><span className="auth-seal">词</span><p>Verificando sua sessão de estudo…</p></div></div>;
  if (!user) return <div className={`auth-page ${leavingLogin ? "leaving" : ""}`}><span className="auth-watermark" aria-hidden="true">词</span><span className="auth-dot" aria-hidden="true" /><span className="auth-corner" aria-hidden="true">生词本</span><div className="auth-content"><span className="auth-seal">词</span><h1>生词本</h1><div className="auth-rule"><i /><b>◇</b><i /></div><p>Caderno de Vocabulário em Mandarim</p><button className="auth-login-button" onClick={enterCaderno}><span>生</span>Entrar no caderno</button></div><footer><strong>学而时习之，不亦说乎</strong><span>Aprender e praticar constantemente — não é isso uma alegria?</span></footer></div>;
  return <div className={`learning-app ${compact ? "reader-app" : ""}`}>
    {!compact && <aside className="learning-sidebar">
      <button className="brand-wordmark" onClick={() => navigate("/")}><span className="brand-seal">生</span><span><strong>生词本</strong><small>SHĒNGCÍBĚN · CADERNO</small></span></button>
      <nav aria-label="Navegação principal">{menu.map(item => { const active = item.href === "/" ? location === "/" : location.startsWith(item.href); const Icon = item.icon; return <button key={item.href} className={`side-nav-item ${active ? "active" : ""}`} onClick={() => navigate(item.href)}><span className="nav-glyph">{item.glyph}</span><span>{item.label}</span><Icon size={15} /></button>; })}</nav>
      <div className="sidebar-note"><Flame size={15} /><span>Estude pouco, mas estude sempre.</span></div>
      <div className="profile-card"><span className="profile-initial">{user?.name?.slice(0, 1).toUpperCase() || "生"}</span><div><strong>{user?.name || "Sua conta"}</strong><small>{user?.email || "Sessão de estudo"}</small></div><button aria-label="Sair" onClick={() => logout()}><LogOut size={15} /></button></div>
    </aside>}
    <main className="learning-main" key={location}>{children}</main>
    {!compact && <nav className="mobile-nav" aria-label="Navegação móvel">{menu.map(item => { const active = item.href === "/" ? location === "/" : location.startsWith(item.href); const Icon = item.icon; return <button key={item.href} className={active ? "active" : ""} onClick={() => navigate(item.href)}><Icon size={18} /><span>{item.label}</span></button>; })}</nav>}
  </div>;
}

export function PageHeader({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  return <header className="page-header"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p>{description}</p></div>{action && <div className="page-action">{action}</div>}</header>;
}

export function BackToLibrary({ title }: { title: string }) { const [, navigate] = useLocation(); return <button className="reader-back" onClick={() => navigate("/texts")}><PanelLeft size={17} /><span>Textos</span><ChevronRight size={14} /><strong>{title}</strong></button>; }
