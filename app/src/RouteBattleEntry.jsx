import React, { useLayoutEffect, useRef } from "react";
import { flushSync } from "react-dom";
import { refreshedMotion, subscribeToRefreshedMotion } from "./refreshed-motion";
import { sound, hapticPattern } from "./polish";

export function RouteWait() {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog className="scene-wait" ref={ref} aria-label="Preparing battle"
      onCancel={event => event.preventDefault()}>
      <span className="sr-only" role="status">Loading encounter</span>
    </dialog>
  );
}

// Keep the route (not a closed shutter) on screen until the encounter and
// its artwork are ready. Only the old page gets clipped; the live destination
// needs no duplicate React tree, canvas capture, or changes to battle timing.
export async function revealRouteBattle(work, apply, setShutter) {
  const root = document.documentElement;
  setShutter("route");
  try {
    const result = await work;
    if (!refreshedMotion()) return apply(result);
    sound("swoosh");
    hapticPattern("swoosh");
    if (!document.startViewTransition || document.hidden) return apply(result);
    root.dataset.routeSweep = "trainer";
    let transition;
    try {
      transition = document.startViewTransition(() => flushSync(() => apply(result)));
    } catch {
      // A failed snapshot must not lose a successfully opened encounter.
      return apply(result);
    }
    const unsubscribe = subscribeToRefreshedMotion(() => {
      if (!refreshedMotion()) transition.skipTransition();
    });
    try {
      // Skipping, rotating or backgrounding rejects ready, not the update.
      transition.ready.catch(() => {});
      await transition.finished;
    } finally {
      unsubscribe();
    }
  } finally {
    delete root.dataset.routeSweep;
    setShutter("idle");
  }
}
