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
