import React from "react";
import "./context-empty.css";

// The live region announces new results without moving focus while the player types.
export default function ContextEmpty({ title, hint, actions }) {
  return (
    <div className="panel context-empty">
      <div role="status" className="context-empty-copy">
        <strong>{title}</strong>
        <p className="muted small">{hint}</p>
      </div>
      {actions && <div className="context-empty-actions">{actions}</div>}
    </div>
  );
}
