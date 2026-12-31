import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { changelog, releaseLabel } from "./changelog";
import { NoteList } from "./ReleaseNotes";
import ReleaseTour, { getReleaseTour, ReleaseTourButton } from "./ReleaseTour";

// Settings → What's New keeps the illustrated releases playable after dismissal
// of the update popup. Replay doesn't change which notes the player has seen.
export default function WhatsNewPage({ onTourDone }) {
  const [selected, setSelected] = useState(null);
  const origin = useRef(null);
  const list = useRef(null);
  const steps = selected ? getReleaseTour(selected) : null;
  const close = () => setSelected(null);
  useLayoutEffect(() => {
    if (selected) {
      window.scrollTo(0, 0);
    } else if (origin.current) {
      window.scrollTo(0, origin.current.scroll);
      list.current?.querySelector(`[data-tour-version="${origin.current.version}"] button`)?.focus({ preventScroll: true });
      origin.current = null;
    }
  }, [selected]);
  useEffect(() => {
    if (!selected) return undefined;
    const onKey = (e) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      e.preventDefault();
      close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [selected]);
  if (steps?.length) return (
    <div className="panel settings-release-tour">
      <ReleaseTour key={selected} steps={steps} version={selected} onNotes={close} onDone={onTourDone} />
    </div>
  );
  // Keep every illustrated release accessible even when it rolls off the eight
  // recent entries. A release with no examples doesn't show a dead button.
  const recent = changelog.slice(0, 8);
  const archived = changelog.slice(8).filter(entry => getReleaseTour(entry.version));
  return (
    <div className="whats-new-list" ref={list}>
      {[...recent, ...archived].map((entry, i) => (
        <section className="panel whats-new-entry" key={entry.version} data-tour-version={entry.version}>
          <h2>
            {releaseLabel(entry.version)}
            {i === 0 && <span className="new-pill">Latest</span>}
          </h2>
          {getReleaseTour(entry.version) && <ReleaseTourButton version={entry.version} onClick={() => {
            origin.current = { version: entry.version, scroll: window.scrollY };
            setSelected(entry.version);
          }} />}
          <NoteList items={entry.items} version={entry.version} />
        </section>
      ))}
    </div>
  );
}
