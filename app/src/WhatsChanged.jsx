import React, { useEffect, useRef, useState } from "react";
import { Icon } from "./art";
import { SwipePage } from "./ui";
import { NoteList, ReleaseHero } from "./ReleaseNotes";
import ReleaseTour, { getNewReleaseTour, ReleaseTourButton } from "./ReleaseTour";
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
export default function WhatsChanged({ ready, established, onOpenChange, onTourDone }) {
  const current = String(__APP_VERSION__).replace(/^(Alpha|Beta|Version)\s*/, "");
  const [entries, setEntries] = useState(null);
  const [tourEntries, setTourEntries] = useState([]);
  const [inTour, setInTour] = useState(false);
  const box = useRef();
  const tourButton = useRef(null);
  const scroller = useRef(null);
  const previousScroll = useRef(null);
  const steps = getNewReleaseTour(tourEntries);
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
          versionNumber(e.version) <= versionNumber(current) &&
          !(e.version === "3.7.9" && versionNumber(current) >= versionNumber("3.7.10")), // the wild sweep was replaced by black bars
      );
    const summaries = [];
    const fresh = eligible.filter(entry => {
      const version = versionNumber(entry.version);
      if (summaries.some(summary => version > versionNumber(summary.consolidatesSince))) return false;
      if (entry.consolidatesSince) summaries.push(entry);
      return true;
    });
    if (!fresh.length) write(current);
    else {
      const displayed = fresh.slice(0, seen === null ? 1 : MAX_ENTRIES);
      // Keep the bundled Main summary visible after several skipped Beta patches.
      if (seen !== null) for (const summary of summaries)
        if (!displayed.includes(summary)) displayed.push(summary);
      setEntries(displayed);
      // The popup caps its text sections, but that cap must not discard illustrations.
      setTourEntries(seen === null ? fresh.slice(0, 1) : fresh);
    }
  }, [ready, established]);
  function close() {
    write(current);
    previousScroll.current = null;
    setInTour(false);
    setTourEntries([]);
    setEntries(null);
  }
  function finishTour() {
    close();
    onTourDone();
  }
  function openTour() {
    previousScroll.current = scroller.current?.scrollTop ?? 0;
    setInTour(true);
  }
  function showNotes() { setInTour(false); }
  const back = inTour ? showNotes : close;
  useEffect(() => {
    if (!inTour && previousScroll.current !== null) {
      if (scroller.current) scroller.current.scrollTop = previousScroll.current;
      tourButton.current?.focus({ preventScroll: true });
      previousScroll.current = null;

    }
  }, [inTour]);
  useEffect(() => {
    if (!entries) return;
    const prior = document.activeElement;
    box.current?.querySelector("button")?.focus({ preventScroll: true });
    return () => { if (prior?.isConnected) prior.focus(); };
  }, [entries]);
  useEffect(() => {
    if (!entries) return;
    const key = (e) => {
      if (e.key === "Escape" && !e.defaultPrevented) {
        e.preventDefault();
        back();
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [entries, inTour]);
  if (!entries) return null;
  return (
    <div className="catch-summary-backdrop" data-popup-standard="off" onClick={close}>
      <SwipePage
        forwardedRef={box}
        back={back}
        className="panel catch-summary whats-changed rn-panel"
        role="dialog"
        aria-modal="true"
        aria-label="What's changed"
        onClick={(e) => e.stopPropagation()}
      >
        {inTour && steps.length ? <ReleaseTour steps={steps} version={entries[0].version} onNotes={showNotes} onDone={finishTour} /> : (
          <div className="whats-changed-scroll" ref={scroller}>
            <header className="whats-changed-hero">
              <button type="button" className="icon-button rn-close" onClick={close} aria-label="Close what's changed">
                <Icon name="close" />
              </button>
              <ReleaseHero label={releaseLabel(entries[0].version)} line="Here's what's new since you last played." tag="WHAT'S NEW" />
            </header>
            {steps.length > 0 && <ReleaseTourButton buttonRef={tourButton} onClick={openTour} />}
            <div className="whats-changed-list">
              {entries.map((e, n) => (
                <section key={e.version} className="rn-version">
                  {n > 0 && <h3>{releaseLabel(e.version)}</h3>}
                  <NoteList items={e.items} version={e.version} start={n * 4} />
                </section>
              ))}
            </div>
            <button type="button" className="btn primary whats-changed-done" onClick={close}>
              Got it
            </button>
          </div>
        )}
      </SwipePage>
    </div>
  );
}
