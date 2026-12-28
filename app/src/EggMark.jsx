import React from "react";
export function EggGlyph({ size = 20, solid = false }) {
  return <svg className="egg-glyph" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill={solid ? "currentColor" : "none"} stroke={solid ? "none" : "currentColor"} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    {solid ? <path fillRule="evenodd" d="M12 2C8 2 4 10 4 15a8 8 0 0 0 16 0C20 10 16 2 12 2Zm-3 8a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm6 4a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm-6 4a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z" /> : <><path d="M12 2C8 2 4 10 4 15a8 8 0 0 0 16 0C20 10 16 2 12 2Z" /><circle cx="9" cy="9" r="1" /><circle cx="15" cy="13" r="1" /><circle cx="9" cy="17" r="1" /></>}
  </svg>;
}
export default function EggMark({ label = "Hatched from an egg" }) {
  return <span className="egg-provenance" role="img" aria-label={label} title={label}><EggGlyph size={14} solid /></span>;
}
