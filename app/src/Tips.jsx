import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./art";
// First-time explainers: a short popup the first time a feature is met, then a small (i) button to read it again.
const KEY = "rivals.tipsSeen.v1";
const read = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || [];
  } catch {
    return [];
  }
};
export const tipSeen = (id) => read().includes(id);
export const markTips = (...ids) => {
  try {
    localStorage.setItem(KEY, JSON.stringify([...new Set([...read(), ...ids])]));
  } catch {}
};
// open: the popup is showing. The first time `ready` is true and the tip is new, it opens by itself.
export function useTip(id, { ready = true, covers = [] } = {}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (ready && !tipSeen(id)) setOpen(true);
  }, [id, ready]);
  return {
    open,
    show: () => setOpen(true),
    close: () => {
      markTips(id, ...covers);
      setOpen(false);
    },
  };
}
// Forget which explainers were seen, so each pops up again the next time its screen opens.
export const resetTips = () => {
  try {
    localStorage.removeItem(KEY);
  } catch {}
};
// Press and hold (about half a second) any button that has a one-time explainer to read it again: spread the result onto
// the button. Only one press is ever held at a time, so the timer lives here. The hold swallows the click after it.
// It only counts as a deliberate hold when the finger stays put: any movement of more than a few pixels, a touch move,
// a pointer cancel (the browser taking the gesture for a scroll) or any scroll in the page cancels it.
let holdTimer = 0,
  holdFired = false,
  holdOrigin = null;
const HOLD_SLOP = 8;
const stopHold = () => {
  clearTimeout(holdTimer);
  holdTimer = 0;
  holdOrigin = null;
  document.removeEventListener("scroll", stopHold, true);
};
export function holdTip(show, ms = 550) {
  const drift = (e) => {
    if (holdOrigin && Math.hypot(e.clientX - holdOrigin.x, e.clientY - holdOrigin.y) > HOLD_SLOP) stopHold();
  };
  return {
    onPointerDown: (e) => {
      holdFired = false;
      stopHold();
      holdOrigin = { x: e.clientX, y: e.clientY };
      document.addEventListener("scroll", stopHold, true);
      holdTimer = setTimeout(() => {
        holdFired = true;
        stopHold();
        show();
      }, ms);
    },
    onPointerMove: drift,
    onTouchMove: stopHold,
    onPointerUp: stopHold,
    onPointerLeave: stopHold,
    onPointerCancel: stopHold,
    onContextMenu: (e) => holdFired && e.preventDefault(),
    onClickCapture: (e) => {
      if (holdFired) {
        holdFired = false;
        e.preventDefault();
        e.stopPropagation();
      }
    },
  };
}
export const useHoldTip = (show, ms) => holdTip(show, ms);
export function InfoButton({ onClick, label = "How this works" }) {
  return (
    <button type="button" className="info-button" aria-label={label} onClick={onClick}>
      <Icon name="info" size={16} />
    </button>
  );
}
export function TipPopup({ tip, title, points, icon = "info", className = "", children }) {
  if (!tip.open) return null;
  return createPortal(
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && tip.close()}>
      <div className={`panel modal tip-popup${className ? " " + className : ""}`} role="dialog" aria-modal="true" aria-label={title}>
        <span className="tip-badge">
          <Icon name={icon} size={26} />
        </span>
        <h2>{title}</h2>
        {children ?? <ul>
          {points.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>}
        <button className="btn primary" autoFocus onClick={tip.close}>
          Got it
        </button>
      </div>
    </div>,
    document.body,
  );
}
