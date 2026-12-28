// A section of Oak's Lab that can be tapped shut. What you close stays closed on this device.
import React, { useState } from "react";
import { Icon } from "./art";

const KEY = "rivals.labFolds";
function readFolds() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}
function saveFold(id, open) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...readFolds(), [id]: open }));
  } catch {}
}

export default function LabFold({ id, title, count, isNew, closed = false, forceOpen = false, className = "", label, children }) {
  const [open, setOpen] = useState(() => forceOpen || (readFolds()[id] ?? !closed));
  return (
    <section className={`lab-fold ${className}`.trim()} aria-label={label || title}>
      <h3 className="lab-fold-head">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => {
            saveFold(id, !open);
            setOpen(!open);
          }}
        >
          <Icon name="chevron" size={16} />
          <span>{title}</span>
          {isNew && !open && <span className="new-quest-badge">New</span>}
          {count && <small>{count}</small>}
        </button>
      </h3>
      {open && children}
    </section>
  );
}
