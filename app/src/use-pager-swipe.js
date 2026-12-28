import { useEffect } from "react";
// A row of full-width pages that scrolls sideways one page at a time. A mostly-sideways drag is handled here so the card around it
// does not steal it: the row follows the finger, then settles on a page with the scroll-snap switched off for the whole settle, so
// the snap and the animation never fight. Past a quarter of a page, or a quick flick, goes to the next page; otherwise it
// springs back. A mostly-vertical drag is left alone so the card can scroll.
export function usePagerSwipe(ref, deps = []) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let sx = 0, sy = 0, sl = 0, axis = null, lastX = 0, lastT = 0, speed = 0, settle = 0;
    const page = () => el.clientWidth || 1;
    const pages = () => Math.max(1, Math.round(el.scrollWidth / page()));
    const settleTo = (index) => {
      const target = Math.max(0, Math.min(pages() - 1, index));
      el.style.scrollSnapType = "none";
      el.scrollTo({ left: target * page(), behavior: "smooth" });
      clearTimeout(settle);
      // Give the smooth scroll time to finish before the snap comes back on.
      settle = setTimeout(() => { el.style.scrollSnapType = ""; }, 420);
    };
    const down = (e) => {
      const t = e.touches[0];
      sx = lastX = t.clientX;
      sy = t.clientY;
      lastT = e.timeStamp;
      speed = 0;
      axis = null;
      // A touch during a settle picks the row up where it is.
      clearTimeout(settle);
      el.style.scrollSnapType = "none";
      el.scrollTo({ left: el.scrollLeft });
      sl = el.scrollLeft;
    };
    const move = (e) => {
      const t = e.touches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (!axis) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        axis = Math.abs(dx) > Math.abs(dy) * 1.15 ? "x" : "y";
      }
      if (axis !== "x") return;
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
      const dt = Math.max(1, e.timeStamp - lastT);
      speed = 0.7 * speed + 0.3 * ((t.clientX - lastX) / dt);
      lastX = t.clientX;
      lastT = e.timeStamp;
      el.scrollLeft = sl - dx;
    };
    const up = (e) => {
      if (axis !== "x") {
        el.style.scrollSnapType = "";
        return;
      }
      const start = Math.round(sl / page());
      const moved = (el.scrollLeft - start * page()) / page(); // fraction of a page dragged (positive = toward the next)
      let index = start;
      if (Math.abs(speed) > 0.45 && Math.abs(moved) > 0.04) index = start + (speed < 0 ? 1 : -1);
      else if (Math.abs(moved) > 0.25) index = start + (moved > 0 ? 1 : -1);
      settleTo(index);
    };
    el.addEventListener("touchstart", down, { passive: true });
    el.addEventListener("touchmove", move, { passive: false });
    el.addEventListener("touchend", up);
    el.addEventListener("touchcancel", up);
    return () => {
      clearTimeout(settle);
      el.style.scrollSnapType = "";
      el.removeEventListener("touchstart", down);
      el.removeEventListener("touchmove", move);
      el.removeEventListener("touchend", up);
      el.removeEventListener("touchcancel", up);
    };
  }, deps);
}
