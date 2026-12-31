import React from "react";
import { Icon } from "./art";

// A whole-card route on the Battles hub. Invite badges remain visible when needed.
export default function BattleVenue({ kind, title, glyph, artwork, onOpen, label=title, disabled=false, invites=0 }) {
  return <button type="button" className={`panel battle-venue-card battle-venue-${kind}${kind==="frontier"?" frontier-card":""}`} aria-label={label} aria-description={invites>0?`${invites} tournament invitation${invites===1?"":"s"}`:undefined} disabled={disabled} onClick={onOpen}>
    <span className="battle-venue-art" aria-hidden="true">{artwork}</span>
    <span className="battle-venue-glyph" aria-hidden="true"><Icon name={glyph} size={25}/></span>
    <span className="battle-venue-title">{title}</span>
    {invites>0&&<span className="battle-venue-invites" aria-hidden="true">{invites>99?"99+":invites}</span>}
  </button>;
}
