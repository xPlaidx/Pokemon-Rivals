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
let holdTimer = 0,
  holdFired = false;
export function holdTip(show, ms = 550) {
  const stop = () => clearTimeout(holdTimer);
  return {
    onPointerDown: () => {
      holdFired = false;
      stop();
      holdTimer = setTimeout(() => {
        holdFired = true;
        show();
      }, ms);
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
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
export function TipPopup({ tip, title, points, icon = "info" }) {
  if (!tip.open) return null;
  return createPortal(
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && tip.close()}>
      <div className="panel modal tip-popup" role="dialog" aria-modal="true" aria-label={title}>
        <span className="tip-badge">
          <Icon name={icon} size={26} />
        </span>
        <h2>{title}</h2>
        <ul>
          {points.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        <button className="btn primary" autoFocus onClick={tip.close}>
          Got it
        </button>
      </div>
    </div>,
    document.body,
  );
}
