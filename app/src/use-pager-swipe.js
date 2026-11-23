import { useEffect } from "react";
// A row of full-width pages that scrolls sideways one page at a time. Inside a scrolling card the browser sometimes gives a
// sideways drag to the card instead of the row, so a mostly-sideways drag is handled here: the row follows the finger and
// settles on the nearest page (a quick flick moves one page). A mostly-vertical drag is left alone so the card can scroll.
export function usePagerSwipe(ref, deps = []) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let sx = 0, sy = 0, sl = 0, axis = null, t0 = 0;
    const page = () => el.clientWidth || 1;
    const snap = (target) => el.scrollTo({ left: Math.max(0, Math.min(el.scrollWidth - page(), target * page())), behavior: "smooth" });
    const down = (e) => {
      const t = e.touches[0];
      sx = t.clientX;
      sy = t.clientY;
      sl = el.scrollLeft;
      axis = null;
      t0 = e.timeStamp;
    };
    const move = (e) => {
      const t = e.touches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (!axis) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        axis = Math.abs(dx) >= Math.abs(dy) * 0.8 ? "x" : "y";
      }
      if (axis !== "x") return;
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
      el.style.scrollSnapType = "none";
      el.scrollLeft = sl - dx;
    };
    const up = (e) => {
      if (axis !== "x") return;
      const dx = (e.changedTouches?.[0]?.clientX ?? sx) - sx, quick = e.timeStamp - t0 < 280 && Math.abs(dx) > 28;
      const here = sl / page();
      let target = Math.round(el.scrollLeft / page());
      if (quick) target = dx < 0 ? Math.ceil(here + 0.01) : Math.floor(here - 0.01);
      el.style.scrollSnapType = "";
      snap(target);
    };
    el.addEventListener("touchstart", down, { passive: true });
    el.addEventListener("touchmove", move, { passive: false });
    el.addEventListener("touchend", up);
    el.addEventListener("touchcancel", up);
    return () => {
      el.removeEventListener("touchstart", down);
      el.removeEventListener("touchmove", move);
      el.removeEventListener("touchend", up);
      el.removeEventListener("touchcancel", up);
    };
  }, deps);
}
