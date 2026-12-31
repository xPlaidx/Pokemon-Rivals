import React from "react";
import { normalizeHudStatus, statusColors, statusTextColor } from "./battle-hud.js";
import { Sprite } from "./art";
import { ItemIcon } from "./item-art";
import { ITEMS } from "../shared/items.js";

// One Pokémon in the "choose a partner" list, the same row for single and double battles: sprite, name and level, an HP bar,
// its status and the item it holds. `c` is a Pokémon from the battle request (ident, details, condition, item), `mate` the
// matching party entry from the battle snapshot.
export default function SwitchRow({ c, mate, disabled, onClick }) {
  const fainted = /\bfnt\b/.test(String(c.condition || ""));
  const [hpText, code] = String(c.condition || "0/1").trim().split(/\s+/);
  const status = normalizeHudStatus(code);
  const held = c.item || mate?.item;
  const [cur, max] = hpText.split("/").map(Number);
  const level = mate?.level || c.details?.match(/L(\d+)/)?.[1];
  const fill = Math.max(1, Math.floor((48 * cur) / (max || 1)));
  return (
    <button type="button" className="btn secondary switch-row" disabled={disabled || fainted || c.active} onClick={onClick}>
      <Sprite species={mate?.species || c.details?.split(",")[0]} form={mate?.form} gender={mate?.gender} shiny={mate?.shiny} size={64} />
      <span className="switch-info">
        <b>
          {c.ident.split(": ")[1]}
          {level && <span className="switch-level"> Lv. {level}</span>}
        </b>
        {!fainted && (
          <span className="switch-hp-bar" role="img" aria-label={`${hpText} HP`}>
            <i style={{ width: `${Math.max(2, Math.min(100, (100 * cur) / (max || 1)))}%` }} data-tone={fill > 24 ? "green" : fill > 9 ? "yellow" : "red"} />
          </span>
        )}
        <small>
          {c.active ? "Active · " : ""}
          {fainted ? "Fainted" : `${hpText} HP`}
          {status && !fainted && cur > 0 && (
            <span data-status-pill={status} style={{ background: statusColors[status], color: statusTextColor,
              borderRadius: "1em", marginInlineStart: ".4em", padding: ".05em .45em", fontWeight: 700 }}>
              {status.toUpperCase()}
            </span>
          )}
        </small>
      </span>
      {held && (
        <span className="switch-held">
          <ItemIcon id={held} size={28} />
          <small>{ITEMS[held]?.name || held}</small>
        </span>
      )}
    </button>
  );
}
