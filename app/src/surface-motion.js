import { useLayoutEffect } from "react";
import { refreshedMotion, subscribeToRefreshedMotion } from "./refreshed-motion";

const triggerSelector = "button,[role='button'],[role='option'],a[href]";
const editorSelector = "textarea,input:not([type]),input[type='search'],input[type='text'],input[type='password'],input[type='email'],input[type='url'],input[type='tel'],input[type='number'],[contenteditable]:not([contenteditable='false'])";
let lastTrigger;

// Capture before React replaces a picker trigger. A tapped button on iOS is
// not guaranteed to become document.activeElement.
export function watchMotionTriggers() {
  const record = event => {
    const element = event.target.closest?.(triggerSelector);
    lastTrigger = element ? { element, at: performance.now() } : undefined;
  };
  document.addEventListener("click", record, true);
  return () => {
    document.removeEventListener("click", record, true);
    lastTrigger = undefined;
  };
}

export function sourceForPanel(panel) {
  const trigger = lastTrigger;
  lastTrigger = undefined;
  if (trigger?.element.isConnected && !panel.contains(trigger.element) &&
      performance.now() - trigger.at < 420) return trigger.element;
  const active = document.activeElement;
  return active?.matches?.(triggerSelector) && !panel.contains(active) ? active : null;
}

export const keyboardIsUp = () => document.documentElement.dataset.keyboard === "up";
export const editingText = () => document.activeElement?.matches?.(editorSelector) || document.activeElement?.isContentEditable;
export const battleSurface = () => !!document.querySelector(".app.page-battle,.app.has-battle");

export function panelArrival(panel, anchor = null) {
  if (!panel?.animate || !refreshedMotion() || battleSurface() || document.hidden) return () => {};
  const stationary = keyboardIsUp() || editingText();
  const to = panel.getBoundingClientRect(), from = anchor?.getBoundingClientRect();
  const anchored = from?.width && to.width && to.height;
  const clamp = n => Math.round(Math.max(-25, Math.min(25, n)));
  const offsetX = stationary || !anchored ? 0 : clamp((from.left + from.width/2 - to.left - to.width/2) * .18);
  const offsetY = stationary ? 0 : anchored ? clamp((from.top + from.height/2 - to.top - to.height/2) * .18) : 6;
  const fade = stationary || (!offsetX && !offsetY);
  const animation = panel.animate([
    fade ? { opacity: .78 } : { opacity: .76, translate: `${offsetX}px ${offsetY}px`, scale: anchored ? .975 : 1 },
    fade ? { opacity: 1 } : { opacity: 1, translate: "0 0", scale: 1 },
  ], { duration: fade ? 105 : 185, easing: "cubic-bezier(.2,.77,.27,1)" });
  panel.dataset.motionArrival = fade ? "fade" : anchored ? "anchor" : "soft";
  const abortForKeyboard = () => { if (!fade && (editingText() || keyboardIsUp())) animation.cancel(); };
  const abortForPreference = () => { if (!refreshedMotion()) animation.cancel(); };
  const cleanup = () => {
    window.removeEventListener("resize", interrupt);
    document.removeEventListener("visibilitychange", onVisibility);
    document.removeEventListener("focusin", abortForKeyboard);
    window.visualViewport?.removeEventListener("resize", abortForKeyboard);
    unsubscribe();
    delete panel.dataset.motionArrival;
  };
  const interrupt = () => animation.cancel();
  const onVisibility = () => { if (document.hidden) interrupt(); };
  const unsubscribe = subscribeToRefreshedMotion(abortForPreference);
  window.addEventListener("resize", interrupt);
  document.addEventListener("visibilitychange", onVisibility);
  document.addEventListener("focusin", abortForKeyboard);
  window.visualViewport?.addEventListener("resize", abortForKeyboard);
  animation.finished.then(cleanup, cleanup);
  return interrupt;
}

// Focus the close control without opening the keyboard, and restore the
// actual trigger only when no new modal (or explicit focus) has taken over.
export function useAnchoredPicker(panelRef, closeRef, enabled = true) {
  useLayoutEffect(() => {
    if (!enabled || !panelRef.current) return;
    const panel = panelRef.current;
    const anchor = sourceForPanel(panel);
    const cancel = panelArrival(panel, anchor);
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      cancel();
      if (!anchor) return;
      requestAnimationFrame(() => {
        const focused = document.activeElement;
        if (!anchor.isConnected || anchor.closest("[inert]") || anchor.disabled ||
            (focused && focused !== document.body && focused !== document.documentElement && !panel.contains(focused))) return;
        const dialogs = [...document.querySelectorAll('dialog[open],[role="dialog"][aria-modal="true"]')];
        const top = dialogs.at(-1);
        if (top && !top.contains(anchor)) return;
        anchor.focus({ preventScroll: true });
      });
    };
  }, [enabled, panelRef, closeRef]);
}
