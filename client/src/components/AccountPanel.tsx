import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/_core/hooks/useAuth";
import { useIsMobile } from "@/hooks/useMobile";
import { LogOut, ShieldCheck } from "lucide-react";
import React from "react";
import { useRef, useState } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";

type AccountPanelProps = {
  variant?: "app" | "reader";
  disabled?: boolean;
};

export function AccountPanel({ variant = "app", disabled = false }: AccountPanelProps) {
  const { user, logout } = useAuth();
  const [, navigate] = useLocation();
  const mobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const name = user?.name?.trim() || "Sua conta";
  const initial = (user?.name?.trim().slice(0, 1) || "生").toUpperCase();
  const triggerLabel = user?.name ? `Abrir conta de ${user.name}` : "Abrir conta";

  const openLogoutConfirmation = () => {
    setOpen(false);
    setConfirmingLogout(true);
  };

  const requestLogout = async () => {
    setLeaving(true);
    try {
      await logout();
      setConfirmingLogout(false);
      setOpen(false);
    } catch {
      setLeaving(false);
      toast.error("Não foi possível encerrar a sessão. Tente novamente.");
    }
  };

  return <Sheet open={open} onOpenChange={next => { if (!disabled) setOpen(next); }}>
    <SheetTrigger asChild>
      <button className={`account-trigger account-trigger--${variant}`} aria-label={triggerLabel} title={disabled ? "Feche a superfície atual para acessar sua conta" : triggerLabel} disabled={disabled}>
        <span aria-hidden="true">{initial}</span>
      </button>
    </SheetTrigger>
    <SheetContent side={mobile ? "bottom" : "right"} className="account-sheet" onOpenAutoFocus={event => { event.preventDefault(); titleRef.current?.focus(); }}>
      <SheetHeader className="account-sheet-header">
        <span className="account-sheet-kicker">CONTA · 会话</span>
        <div className="account-sheet-identity"><span className="account-sheet-medallion" aria-hidden="true">{initial}</span><div><SheetTitle ref={titleRef} tabIndex={-1}>{name}</SheetTitle><SheetDescription>{user?.email || "Sessão de estudo ativa"}</SheetDescription></div></div>
      </SheetHeader>
      <div className="account-sheet-context"><ShieldCheck size={17} aria-hidden="true" /><div><strong>生词本 · Caderno de estudo</strong><p>Seu caderno continua disponível enquanto esta sessão estiver ativa.</p></div></div>
      <SheetFooter className="account-sheet-footer"><button className="account-profile-button" type="button" onClick={() => { setOpen(false); navigate("/profile"); }}><ShieldCheck size={16} />Ver meu perfil</button><button className="account-logout-button" type="button" onClick={openLogoutConfirmation}><LogOut size={16} />Sair desta sessão</button></SheetFooter>
    </SheetContent>
    <AlertDialog open={confirmingLogout} onOpenChange={setConfirmingLogout}>
      <AlertDialogContent className="account-logout-dialog"><AlertDialogHeader><AlertDialogTitle>Encerrar sessão?</AlertDialogTitle><AlertDialogDescription>Você precisará entrar novamente para continuar estudando no seu caderno.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={leaving}>Cancelar</AlertDialogCancel><AlertDialogAction disabled={leaving} onClick={event => { event.preventDefault(); void requestLogout(); }}>{leaving ? "Saindo…" : "Sair desta sessão"}</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
    </AlertDialog>
  </Sheet>;
}
