import React, { useId } from "react";
import { Icon } from "./art";

// The Tower at night: sky, stars, sweeping searchlights and a lit tower, drawn behind the card.
const WINDOWS = [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2], [0, 3], [1, 3], [0, 4], [1, 4]];
export function TowerArt() {
  const prefix = useId();
  const paint = id => `url(#${prefix}-${id})`;
  return (
    <svg className="frontier-art" viewBox="0 0 360 220" preserveAspectRatio="xMaxYMax slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${prefix}-sky`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0a1030" /><stop offset=".6" stopColor="#1d2a5a" /><stop offset="1" stopColor="#5a3a7a" /></linearGradient>
        <linearGradient id={`${prefix}-tower`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3a4a7a" /><stop offset="1" stopColor="#141a36" /></linearGradient>
        <linearGradient id={`${prefix}-beam`} x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#fff3b0" stopOpacity=".55" /><stop offset="1" stopColor="#fff3b0" stopOpacity="0" /></linearGradient>
        <radialGradient id={`${prefix}-glow`} cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#ffd86b" stopOpacity=".85" /><stop offset="1" stopColor="#ffd86b" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="360" height="220" fill={paint("sky")} />
      <g className="ft-stars" fill="#fff">
        {[[20, 24, 1.4], [58, 52, 1], [96, 18, 1.2], [140, 44, 1], [186, 20, 1.5], [232, 56, 1], [268, 16, 1.2], [310, 40, 1.4], [340, 70, 1], [40, 90, 1], [120, 84, 1.1], [210, 92, 1]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} style={{ animationDelay: `${(i % 6) * 0.45}s` }} />)}
      </g>
      <circle cx="296" cy="64" r="60" fill={paint("glow")} />
      <g className="ft-beams">
        <path className="ft-beam a" d="M286 82 L226 -20 L262 -24Z" fill={paint("beam")} />
        <path className="ft-beam b" d="M300 82 L350 -20 L388 -10Z" fill={paint("beam")} />
      </g>
      <path d="M0 200 L40 170 L74 188 L120 160 L168 186 L214 168 L260 190 L360 172 V220 H0Z" fill="#0d1230" opacity=".9" />
      <path d="M268 210V120l-14-8V92l14-8V64l28-24 28 24v20l14 8v20l-14 8v90z" fill={paint("tower")} stroke="#8fa4ff" strokeOpacity=".35" strokeWidth="1.5" />
      <path d="M296 40V16" stroke="#cfd8ff" strokeWidth="2" strokeLinecap="round" />
      <circle className="ft-beacon" cx="296" cy="14" r="4" fill="#ff5a5a" />
      <g fill="#ffd86b">
        {WINDOWS.map(([c, r], i) => <rect key={i} className="ft-window" x={282 + c * 22} y={92 + r * 22} width="9" height="12" rx="2" style={{ animationDelay: `${(i * 0.7) % 4}s` }} />)}
      </g>
      <path d="M0 206H360V220H0Z" fill="#070a1c" />
    </svg>
  );
}
// The compact feature card used on the Battles screen and in its destinations.
export default function FrontierBanner({ title, utilities, action, onAction, disabled, className = "", children }) {
  return (
    <section className={`panel frontier-card frontier-overview ${className}`} aria-label={title}>
      <TowerArt />
      <header className="frontier-head">
        <h3>{title}</h3>
        {utilities && <div className="frontier-overview-utilities">{utilities}</div>}
      </header>
      <button type="button" className="btn primary frontier-overview-open" disabled={disabled} onClick={onAction}>
        {action} <Icon name="chevron" size={16} />
      </button>
      {children}
    </section>
  );
}
