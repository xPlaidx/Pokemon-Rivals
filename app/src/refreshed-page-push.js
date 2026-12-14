import { flushSync } from "react-dom";
import { refreshedMotion, subscribeToRefreshedMotion } from "./refreshed-motion";
import { editingText } from "./surface-motion";

// Keep the real navigation/scroll handling, and animate only its snapshots.
// The helper is only used at explicit nonbattle forward entry points.
export function pushRefreshedPage(navigate) {
  const root = document.documentElement;
  if (!refreshedMotion() || !document.startViewTransition || document.hidden ||
      root.hasAttribute("data-push-transition") || root.hasAttribute("data-swipe-transition") ||
      root.hasAttribute("data-route-sweep") || root.dataset.keyboard === "up" || editingText()) {
    navigate();
    return;
  }
  root.dataset.pushTransition = "refreshed";
  let transition;
  try {
    transition = document.startViewTransition(() => flushSync(navigate));
  } catch {
    delete root.dataset.pushTransition;
    navigate();
    return;
  }
  const unsubscribe = subscribeToRefreshedMotion(() => {
    if (!refreshedMotion()) transition.skipTransition();
  });
  transition.ready.catch(() => {});
  const interrupt = () => transition.skipTransition();
  const onPageHidden = () => { if (document.hidden) interrupt(); };
  window.addEventListener("resize", interrupt);
  document.addEventListener("pointerdown", interrupt, true);
  document.addEventListener("visibilitychange", onPageHidden);
  const cleanup = () => {
    unsubscribe();
    window.removeEventListener("resize", interrupt);
    document.removeEventListener("pointerdown", interrupt, true);
    document.removeEventListener("visibilitychange", onPageHidden);
    delete root.dataset.pushTransition;
  };
  transition.finished.then(cleanup, cleanup);
}
