import React, { useEffect, useRef, useState } from "react";
import { swipeIntent, swipeOutcome } from "./world-event-swipe";

const ACTION_WIDTH = 78, ACTION_GAP = 8;
const REVEAL_DISTANCE = ACTION_WIDTH + ACTION_GAP;
export function WorldEventSwipeRow({ children, title, exposed, onExpose, onDismiss }) {
  const [drag, setDrag] = useState(null);
  const handle = useRef(null), blockClick = useRef(false), timer = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);
  const endDrag = (e, cancelled = false) => {
    const g = handle.current;
    if (!g || e.pointerId !== g.id) return;
    handle.current = null;
    if (!g.captured) return;
    setDrag(null);
    // Capture is only taken after a deliberate horizontal movement. A browser
    // may still synthesize click on release: never let that follow the route.
    blockClick.current = true;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { blockClick.current = false; }, 380);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    if (cancelled) return;
    const action = swipeOutcome(g.offset, e.currentTarget.clientWidth);
    if (action === "dismiss") onDismiss(false);
    else onExpose(action === "reveal");
  };
  return <div className="world-event-swipe" data-dragging={drag !== null ? "true" : undefined} data-exposed={exposed ? "true" : undefined}
    style={{"--event-swipe-action-width":`${ACTION_WIDTH}px`}}
    onPointerDown={e => {
      if (!e.isPrimary || e.button !== 0) return;
      blockClick.current = false;
      clearTimeout(timer.current);
      if (e.clientX <= 20 || e.target.closest(".world-event-dismiss")) return;
      const offset = exposed ? REVEAL_DISTANCE : 0;
      handle.current = { id:e.pointerId, x:e.clientX, y:e.clientY, from:offset, offset, captured:false };
    }}
    onPointerMove={e => {
      const g = handle.current;
      if (!g || e.pointerId !== g.id) return;
      const dx = e.clientX-g.x, dy = e.clientY-g.y;
      if (!g.captured) {
        const intent = swipeIntent(g.from && dx > 0 ? -dx : dx, dy);
        if (intent === "pending") return;
        if (intent !== "swipe") { handle.current = null; return; }
        g.captured = true;
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      g.offset = Math.max(0, Math.min(e.currentTarget.clientWidth * .7, g.from - dx));
      setDrag(g.offset);
    }}
    onPointerUp={endDrag}
    onPointerCancel={e => endDrag(e, true)}
    onLostPointerCapture={e => { if (e.target === e.currentTarget) endDrag(e, true); }}
    onClickCapture={e => {
      if (!blockClick.current || e.detail === 0) return;
      blockClick.current = false;
      e.preventDefault();
      e.stopPropagation();
    }}
    onKeyDown={e => {
      if (e.key === "Escape" && exposed) { e.stopPropagation(); onExpose(false); }
      if (e.key === "Delete") { e.preventDefault(); onDismiss(true); }
    }}>
    <button type="button" className="world-event-dismiss" aria-description={title}
      onClick={e => onDismiss(e.detail === 0)}>Hide</button>
    <div className="world-event-swipe-slide" style={{"--event-swipe-offset":`${-(drag ?? (exposed ? REVEAL_DISTANCE : 0))}px`}}>
      {children}
    </div>
  </div>;
}
