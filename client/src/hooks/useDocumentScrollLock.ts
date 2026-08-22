import { useEffect } from "react";

type ScrollLockSnapshot = {
  scrollX: number;
  scrollY: number;
  bodyPosition: string;
  bodyTop: string;
  bodyLeft: string;
  bodyRight: string;
  bodyWidth: string;
  bodyOverflow: string;
  bodyPaddingRight: string;
  rootOverflow: string;
  rootOverscrollBehavior: string;
  overlayHeight: string;
  overlayTop: string;
};

let lockCount = 0;
let snapshot: ScrollLockSnapshot | null = null;
let stopVisualViewportSync: (() => void) | null = null;

function syncVisualViewport(root: HTMLElement) {
  const viewport = window.visualViewport;
  const height = Math.round(viewport?.height || window.innerHeight);
  const top = Math.round(viewport?.offsetTop || 0);
  root.style.setProperty("--manual-overlay-height", `${height}px`);
  root.style.setProperty("--manual-overlay-top", `${top}px`);
}

function observeVisualViewport(root: HTMLElement) {
  const viewport = window.visualViewport;
  const update = () => syncVisualViewport(root);
  update();

  if (viewport) {
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }

  window.addEventListener("resize", update);
  return () => window.removeEventListener("resize", update);
}

function acquireDocumentScrollLock() {
  if (typeof document === "undefined" || typeof window === "undefined") return;

  const root = document.documentElement;
  const body = document.body;

  if (lockCount === 0) {
    const scrollbarWidth = Math.max(0, window.innerWidth - root.clientWidth);
    snapshot = {
      scrollX: window.scrollX,
      scrollY: window.scrollY,
      bodyPosition: body.style.position,
      bodyTop: body.style.top,
      bodyLeft: body.style.left,
      bodyRight: body.style.right,
      bodyWidth: body.style.width,
      bodyOverflow: body.style.overflow,
      bodyPaddingRight: body.style.paddingRight,
      rootOverflow: root.style.overflow,
      rootOverscrollBehavior: root.style.overscrollBehavior,
      overlayHeight: root.style.getPropertyValue("--manual-overlay-height"),
      overlayTop: root.style.getPropertyValue("--manual-overlay-top"),
    };

    root.dataset.manualScrollLock = "true";
    root.style.overflow = "hidden";
    root.style.overscrollBehavior = "none";
    body.style.position = "fixed";
    body.style.top = `-${snapshot.scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.overflow = "hidden";
    if (scrollbarWidth) body.style.paddingRight = `${scrollbarWidth}px`;
    stopVisualViewportSync = observeVisualViewport(root);
  }

  lockCount += 1;
}

function releaseDocumentScrollLock() {
  if (typeof document === "undefined" || typeof window === "undefined" || lockCount === 0) return;

  lockCount -= 1;
  if (lockCount !== 0 || !snapshot) return;

  const root = document.documentElement;
  const body = document.body;
  const previous = snapshot;

  body.style.position = previous.bodyPosition;
  body.style.top = previous.bodyTop;
  body.style.left = previous.bodyLeft;
  body.style.right = previous.bodyRight;
  body.style.width = previous.bodyWidth;
  body.style.overflow = previous.bodyOverflow;
  body.style.paddingRight = previous.bodyPaddingRight;
  root.style.overflow = previous.rootOverflow;
  root.style.overscrollBehavior = previous.rootOverscrollBehavior;
  if (previous.overlayHeight) root.style.setProperty("--manual-overlay-height", previous.overlayHeight);
  else root.style.removeProperty("--manual-overlay-height");
  if (previous.overlayTop) root.style.setProperty("--manual-overlay-top", previous.overlayTop);
  else root.style.removeProperty("--manual-overlay-top");
  delete root.dataset.manualScrollLock;
  stopVisualViewportSync?.();
  stopVisualViewportSync = null;
  snapshot = null;
  window.scrollTo(previous.scrollX, previous.scrollY);
}

/**
 * Locks only legacy/manual overlays. Radix sheets and dialogs retain their own
 * modal lifecycle, so they must not opt into this hook.
 */
export function useDocumentScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    acquireDocumentScrollLock();
    return releaseDocumentScrollLock;
  }, [locked]);
}
