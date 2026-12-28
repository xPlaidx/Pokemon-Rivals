import React, { useEffect, useRef, useState } from "react";
import { deviceMotionPreference } from "./motion";
import "./release-tour.css";

import { getReleaseTour, getNewReleaseTour } from "./release-tour-data.js";
export { getReleaseTour, getNewReleaseTour };

function Demo({ step }) {
  const { id, image: src, alt, label, highlight } = step;
  const [left, top, right, bottom] = highlight?.rect || [];
  // Frame the capture around the highlighted feature, keeping its outline and
  // the screenshot in the same original pixel coordinates.
  const cropHeight = highlight?.crop ? highlight.crop[1] - highlight.crop[0]
    : highlight ? Math.min(highlight.height, Math.max(Math.round(highlight.width * 1.05), bottom - top + 48)) : 353;
  const cropTop = highlight?.crop?.[0] ?? (highlight ? Math.max(0, Math.min(highlight.height - cropHeight, Math.round((top + bottom - cropHeight) / 2))) : 0);
  const ratio = (highlight?.width ?? 278) / cropHeight;
  return <figure style={{ "--tour-image-ratio": ratio }} className="release-tour-stage" data-demo={id} data-anchored={highlight ? "true" : undefined} role="img" aria-label={alt}>
    {id === "expedition" ? <>
      <div className="release-tour-region release-tour-demo-header" aria-hidden="true"><img src={src} alt="" /></div>
      <div className="release-tour-region release-tour-demo-scroll" aria-hidden="true"><img src={src} alt="" /></div>
      <div className="release-tour-region release-tour-demo-footer" aria-hidden="true"><img src={src} alt="" /></div>
    </> : highlight ? <span className="release-tour-coordinate-frame" style={{ aspectRatio: ratio, "--tour-crop-top": `${-100 * cropTop / cropHeight}%` }}>
      <img src={src} width={highlight.width} height={highlight.height} alt="" aria-hidden="true" />
      <svg viewBox={`0 ${cropTop} ${highlight.width} ${cropHeight}`} className="release-tour-anchored-overlay" aria-hidden="true">
        <rect className="release-tour-anchored-ring" x={left} y={top} width={right-left} height={bottom-top} rx="13" />
      </svg>
    </span> : <>
      <img className="release-tour-capture" src={src} alt="" aria-hidden="true" />
      <span className="release-tour-spotlight" aria-hidden="true" />
    </>}
    <span className="release-tour-label" aria-hidden="true">{label}</span>
  </figure>;
}

export function ReleaseTourButton({ onClick, buttonRef, version }) {
  return <button ref={buttonRef} className="btn primary release-tour-start" type="button" onClick={onClick} aria-label={version ? `See what changed in ${version}` : undefined}>
    <span className="release-tour-play" aria-hidden="true">▷</span> See what changed
  </button>;
}

export default function ReleaseTour({ steps, version, onNotes, onDone }) {
  const [index, setIndex] = useState(0);
  const heading = useRef(null);
  const body = useRef(null);
  const [reduceMotion, setReduceMotion] = useState(() => Boolean(deviceMotionPreference()?.matches));
  const step = steps[index];
  const last = index === steps.length - 1;
  useEffect(() => {
    if (body.current) body.current.scrollTop = 0;
    heading.current?.focus({ preventScroll: true });
  }, [index]);
  useEffect(() => {
    const preference = deviceMotionPreference();
    const sync = () => setReduceMotion(Boolean(preference?.matches));
    sync();
    preference?.addEventListener?.("change", sync);
    return () => preference?.removeEventListener?.("change", sync);
  }, []);
  return <section className="release-tour" data-reduce-motion={reduceMotion} aria-labelledby="release-tour-heading">
    <div className="release-tour-body" ref={body}>
      <div className="rn-tag">WHAT’S NEW · {version}</div>
      <div className="release-tour-progress" aria-label={`Step ${index + 1} of ${steps.length}`}>
        {steps.map((s,i) => <span key={s.id} className={i === index ? "active" : ""} aria-hidden="true" />)}
      </div>
      <h2 id="release-tour-heading" tabIndex={-1} ref={heading}>{step.title}</h2>
      <p className="release-tour-copy">{step.copy}</p>
      <Demo key={step.id} step={step} />
    </div>
    <footer className="release-tour-footer">
      <div className="release-tour-controls">
        <button className="btn secondary" type="button" disabled={index === 0} onClick={() => setIndex(i => Math.max(0, i - 1))}>‹ Previous</button>
        <button className="btn primary" type="button" onClick={() => last ? onDone() : setIndex(i => i+1)}>{last ? "Done" : "Next ›"}</button>
      </div>
      <button className="btn secondary release-tour-notes" type="button" onClick={onNotes}>Back to patch notes</button>
    </footer>
  </section>;
}
