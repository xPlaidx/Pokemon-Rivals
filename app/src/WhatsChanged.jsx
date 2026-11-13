import React, { useEffect, useRef, useState } from "react";
import { Icon } from "./art";
import { SwipePage } from "./ui";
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
    const fresh = changelog
      .filter(
        (e) =>
          versionNumber(e.version) > since &&
          versionNumber(e.version) <= versionNumber(current),
      )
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
    box.current?.querySelector("button")?.focus();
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
    <div className="catch-summary-backdrop" onClick={close}>
      <SwipePage
        forwardedRef={box}
        back={close}
        className="panel catch-summary whats-changed"
        role="dialog"
        aria-modal="true"
        aria-label="What's changed"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="catch-summary-heading">
          <span className="rewards-badge">
            <Icon name="check" size={22} />
          </span>
          <span className="eyebrow">WHAT'S CHANGED</span>
          <button className="icon-button" onClick={close} aria-label="Close what's changed">
            <Icon name="close" />
          </button>
        </div>
        <div className="whats-changed-list">
          {entries.map((e) => (
            <section key={e.version} className="rewards-section">
              <h3>{releaseLabel(e.version)}</h3>
              <ul className="whats-changed-items">
                {e.items.map((line, i) => (
                  <li key={i}>
                    <Icon name="check" size={16} />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <button className="btn primary" onClick={close}>
          Got it
        </button>
      </SwipePage>
    </div>
  );
}
