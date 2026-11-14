import React, { useEffect, useRef } from "react";
import { Icon } from "./art";

// "Update available" (View Update / Later), or the answer to a manual Check for Updates.
export default function UpdatePrompt({ prompt, onView, onLater }) {
  const box = useRef();
  useEffect(() => {
    if (!prompt) return;
    box.current?.querySelector("button")?.focus();
    const key = (e) => e.key === "Escape" && onLater();
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [prompt]);
  if (!prompt) return null;
  const u = prompt.update;
  return (
    <div className="catch-summary-backdrop update-backdrop" onClick={onLater}>
      <div ref={box} className="panel catch-summary update-prompt" role="dialog" aria-modal="true" aria-label="Update" onClick={(e) => e.stopPropagation()}>
        {prompt.kind === "available" ? (
          <>
            <div className="catch-summary-heading">
              <span className="rewards-badge"><Icon name="backup" size={22} /></span>
              <h2>Update available</h2>
            </div>
            <p className="muted">
              {u.displayVersion} (build {u.build}) is ready to install.
            </p>
            {u.notes.length > 0 && (
              <ul className="whats-changed-items">
                {u.notes.map((n, i) => (
                  <li key={i}><Icon name="check" size={16} /><span>{n}</span></li>
                ))}
              </ul>
            )}
            <div className="update-actions">
              <button type="button" className="btn primary" onClick={onView}>View Update</button>
              <button type="button" className="btn ghost" onClick={onLater}>Later</button>
            </div>
          </>
        ) : (
          <>
            <div className="catch-summary-heading">
              <span className="rewards-badge"><Icon name={prompt.kind === "current" ? "check" : "close"} size={22} /></span>
              <h2>{prompt.kind === "current" ? "You're up to date" : "Couldn't check"}</h2>
            </div>
            <p className="muted">
              {prompt.kind === "current"
                ? "This is the newest build."
                : "The update server didn't answer. You can keep playing; try again later."}
            </p>
            <button type="button" className="btn primary" onClick={onLater}>OK</button>
          </>
        )}
      </div>
    </div>
  );
}
