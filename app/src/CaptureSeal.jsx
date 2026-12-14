import React from "react";
import "./capture-seal.css";

// The launch mark only. Route-to-battle artwork keeps its original emblem.
const blade = "M-1.8-17 0-20 1.8-17V4H5.7V7H1.8V13H3V16H-3V13H-1.8V7H-5.7V4H-1.8Z";

export default function CaptureSeal() {
  return <svg className="scene-emblem capture-seal" aria-hidden="true" focusable="false" viewBox="-82 -82 164 164">
    <defs>
      <linearGradient id="capture-shell" x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#ffbf9d"/><stop offset=".25" stopColor="#e85c61"/><stop offset="1" stopColor="#792744"/>
      </linearGradient>
      <linearGradient id="capture-ivory" x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#fff3d8"/><stop offset="1" stopColor="#a9bbcc"/>
      </linearGradient>
      <radialGradient id="capture-face" cx=".5" cy=".2" r=".8">
        <stop stopColor="#2e5972"/><stop offset="1" stopColor="#0b192b"/>
      </radialGradient>
      <linearGradient id="capture-steel" x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#f4ffff"/><stop offset=".6" stopColor="#c6fcff"/><stop offset="1" stopColor="#6eabcb"/>
      </linearGradient>
    </defs>
    <g className="seal-dial" fill="none">
      <circle r="68" stroke="#86c8dfa0" strokeWidth="1.1" strokeDasharray=".8 7.34" />
      <circle r="63" stroke="#80bac5" strokeOpacity=".24" strokeWidth="1" />
      <path d="M-60-22A64 64 0 0 1-22-60 M22-60A64 64 0 0 1 60-22 M60 22A64 64 0 0 1 22 60 M-22 60A64 64 0 0 1-60 22" stroke="#a7e5f2" strokeOpacity=".64" strokeLinecap="round" strokeWidth="1.5"/>
      <path d="M0-73v6 M73 0h-6 M0 73v-6 M-73 0h6" stroke="#c1f3fb" strokeOpacity=".68" strokeWidth="1.25"/>
    </g>
    <circle r="29" className="seal-latch-ring" fill="none" stroke="#b1f7ff" strokeWidth="1.3"/>
    <g className="seal-cover seal-cover-top">
      <path d="M-49 0a49 49 0 0 1 98 0Z" fill="url(#capture-shell)" stroke="#121d31" strokeWidth="4" strokeLinejoin="round"/>
      <path d="M-34-28Q0-55 34-28" stroke="#fff0d7" strokeOpacity=".54" strokeWidth="1.8" fill="none" strokeLinecap="round"/>
    </g>
    <g className="seal-cover seal-cover-bottom">
      <path d="M-49 0a49 49 0 0 0 98 0Z" fill="url(#capture-ivory)" stroke="#121d31" strokeWidth="4" strokeLinejoin="round"/>
      <path d="M-33 29Q0 52 33 29" fill="none" stroke="#4c6f88" strokeOpacity=".42" strokeWidth="1.6" strokeLinecap="round"/>
    </g>
    <g className="seal-core">
      <circle r="25" fill="url(#capture-face)" stroke="#111d31" strokeWidth="5"/>
      <circle r="22" fill="none" stroke="#a6dce4" strokeWidth="1.4"/>
      <circle className="seal-button" r="8" fill="#f6e9d7" stroke="#9ed5e3" strokeWidth="1"/>
      <g className="seal-swords" fill="url(#capture-steel)" stroke="#1a425a" strokeWidth=".85" strokeLinejoin="round">
        {/* A centered geometry box gives both blades the same pivot, independent of their silhouettes. */}
        <g className="seal-blade seal-blade-left">
          <rect x="-22" y="-22" width="44" height="44" fill="none" stroke="none"/>
          <path transform="rotate(-42)" d={blade}/>
        </g>
        <g className="seal-blade seal-blade-right">
          <rect x="-22" y="-22" width="44" height="44" fill="none" stroke="none"/>
          <path transform="rotate(42)" d={blade}/>
        </g>
      </g>
    </g>
    <g className="seal-sparks" fill="none" stroke="#d7fbff" strokeWidth="1.35" strokeLinecap="round">
      <path d="M-53-40v8m-4-4h8 M53-40v8m-4-4h8 M-53 32v8m-4-4h8 M53 32v8m-4-4h8"/>
    </g>
  </svg>;
}
