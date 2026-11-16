// When the tab bar shrinks (Instagram-style): after 24px of scrolling down it goes compact, after 24px
// back up it grows again, and it is always full size near the top. Settling back from the rubber-band
// overscroll past the end of a page (iOS reports positions beyond the end) doesn't count as scrolling up.
export const TAB_SCROLL_TRAVEL = 24;
export const TAB_SCROLL_TOP = 24;
export function tabScrollStep(state, y, end) {
  y = Math.max(0, y);
  const step = y - state.last;
  const next = { ...state, last: y };
  if (y < TAB_SCROLL_TOP) return { ...next, travel: 0, compact: false };
  if (state.last > end && step < 0) return next; // settling back from an overscroll past the end
  next.travel = Math.sign(step) !== Math.sign(state.travel) ? step : state.travel + step;
  if (next.travel > TAB_SCROLL_TRAVEL) next.compact = true;
  else if (next.travel < -TAB_SCROLL_TRAVEL) next.compact = false;
  return next;
}
