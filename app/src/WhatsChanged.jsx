import React, { useEffect, useRef, useState } from "react";
import { Icon } from "./art";
import { SwipePage } from "./ui";
import { NoteList, ReleaseHero } from "./ReleaseNotes";
import { changelog, versionNumber, releaseLabel } from "./changelog";

const KEY = "rivals.whats-changed.v1";
const MAX_ENTRIES = 4;
const read = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};
const write = (v) => {
  try {
    localStorage.setItem(KEY, v);
  } catch {}
};

// Shows the release notes newer than the version this device last showed.
export default function WhatsChanged({ ready, established, onOpenChange }) {
  const current = String(__APP_VERSION__).replace(/^(Alpha|Beta|Version)\s*/, "");
  const [entries, setEntries] = useState(null);
  const box = useRef();
  useEffect(() => {
    onOpenChange?.(!!entries);
    return () => onOpenChange?.(false);
  }, [!!entries]);
  useEffect(() => {
    if (!ready || entries) return;
    const seen = read();
    if (seen === current) return;
    // A brand-new player has nothing to compare against.
    if (seen === null && !established) {
      write(current);
      return;
    }
    const since = seen === null ? -1 : versionNumber(seen);
    const eligible = changelog
      .filter(
        (e) =>
          versionNumber(e.version) > since &&
          versionNumber(e.version) <= versionNumber(current),
      );
    const covered = eligible.find(e => e.consolidatesSince);
    const fresh = (covered ? eligible.filter(e => e === covered ||
      versionNumber(e.version) > versionNumber(covered.version) ||
      versionNumber(e.version) <= versionNumber(covered.consolidatesSince)) : eligible)
      .slice(0, seen === null ? 1 : MAX_ENTRIES);
    if (!fresh.length) write(current);
    else setEntries(fresh);
  }, [ready, established]);
  function close() {
    write(current);
    setEntries(null);
  }
  useEffect(() => {
    if (!entries) return;
    const prior = document.activeElement;
    box.current?.querySelector("button")?.focus({ preventScroll: true });
    const key = (e) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      if (prior?.isConnected) prior.focus();
    };
  }, [entries]);
  if (!entries) return null;
  return (
    <div className="catch-summary-backdrop" data-popup-standard="off" onClick={close}>
      <SwipePage
        forwardedRef={box}
        back={close}
        className="panel catch-summary whats-changed rn-panel"
        role="dialog"
        aria-modal="true"
        aria-label="What's changed"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="whats-changed-scroll">
          <header className="whats-changed-hero">
            <button type="button" className="icon-button rn-close" onClick={close} aria-label="Close what's changed">
              <Icon name="close" />
            </button>
            <ReleaseHero label={releaseLabel(entries[0].version)} line="Here's what's new since you last played." tag="WHAT'S NEW" />
          </header>
          <div className="whats-changed-list">
            {entries.map((e, n) => (
              <section key={e.version} className="rn-version">
                {n > 0 && <h3>{releaseLabel(e.version)}</h3>}
                <NoteList items={e.items} start={n * 4} />
              </section>
            ))}
          </div>
          <button type="button" className="btn primary whats-changed-done" onClick={close}>
            Got it
          </button>
        </div>
      </SwipePage>
    </div>
  );
}
