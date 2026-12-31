import React, { useEffect, useRef } from "react";
import { Icon } from "./art";
import { NoteList, ReleaseHero } from "./ReleaseNotes";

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
  const branch = prompt.channel === "beta" ? "Beta" : "Main";
  return (
    <div className="catch-summary-backdrop update-backdrop" onClick={onLater}>
      <div ref={box} className="panel catch-summary update-prompt rn-panel" role="dialog" aria-modal="true" aria-label="Update" onClick={(e) => e.stopPropagation()}>
        {prompt.kind === "available" ? (
          <>
            <ReleaseHero label={u.displayVersion} line={`A new ${branch} version is ready to install.`} tag={prompt.channel === "beta" ? "BETA UPDATE" : "UPDATE"} />
            {u.notes.length > 0 && (
              <div className="rn-scroll">
                <NoteList items={u.notes} version={u.version} />
              </div>
            )}
            <div className="update-actions">
              <button type="button" className="btn primary" onClick={onView}>View Update</button>
              <button type="button" className="btn ghost" onClick={onLater}>Later</button>
            </div>
          </>
        ) : (
          <>
            <div className="catch-summary-heading">
              <span className="rewards-badge"><Icon name={prompt.kind === "current" || prompt.kind === "empty" ? "check" : "close"} size={22} /></span>
              <h2>{prompt.kind === "access" ? "Beta access expired" : prompt.kind === "empty" ? `No ${branch} updates yet` : prompt.kind === "current" ? "You're up to date" : "Couldn't check"}</h2>
            </div>
            <p className="muted">
              {prompt.kind === "access"
                ? "Return to Settings and enter your beta access code again. Main updates are now selected."
                : prompt.kind === "empty"
                ? `No build has been published to ${branch} yet.`
                : prompt.kind === "current"
                ? `No newer build is available on ${branch}.`
                : "The update server didn't answer. You can keep playing; try again later."}
            </p>
            <button type="button" className="btn primary" onClick={onLater}>OK</button>
          </>
        )}
      </div>
    </div>
  );
}
