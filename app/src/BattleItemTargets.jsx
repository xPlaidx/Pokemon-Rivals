// Choosing who a Bag item goes on during a battle (single and double). A Revive offers the fainted Pokémon on the bench, an
// Ether asks for the move as well, and everything else offers the Pokémon still standing.
import React, { useState } from "react";
import { ITEMS, BATTLE_RESTORE } from "../shared/items.js";
import { Sprite } from "./art";
import { speciesLabel } from "../shared/game-data.js";

export default function BattleItemTargets({ item, party = [], activeCount = 1, disabled, taken, onPick, onBack }) {
  const rule = BATTLE_RESTORE[item];
  const battleItem = ITEMS[item];
  const name = (mon) => mon.name || speciesLabel(mon.species);
  const healsHPOnly = (battleItem?.heal && !battleItem.cure) || ["oranberry", "sitrusberry", "fiwapaberry"].includes(item);
  const [chosen, setChosen] = useState(null); // the Pokémon whose move is being picked
  const low = (c) => (c.moves || []).some((m) => m.pp < m.maxpp);
  const blocked = (c, i) => {
    if (!c.id) return true;
    if (rule?.revive) return !c.fainted || i < activeCount || !!taken?.has(c.id);
    if (c.fainted || c.hp <= 0 || (rule?.pp && !low(c))) return true;
    if (battleItem?.boost && !(c.active ?? i < activeCount)) return true;
    return !!healsHPOnly && c.hp >= c.maxhp;
  };
  if (chosen)
    return (
      <div className="move-grid battle-item-recipients">
        <p role="status">Restore which of {name(chosen)}’s moves?</p>
        {(chosen.moves || []).map((m) => (
          <button key={m.id} type="button" className="btn secondary" disabled={disabled || m.pp >= m.maxpp} onClick={() => onPick(chosen.id, m.id)}>
            <span>
              {m.name}
              <small>
                PP {m.pp}/{m.maxpp}
              </small>
            </span>
          </button>
        ))}
        <button type="button" className="btn ghost" onClick={() => setChosen(null)}>
          Back
        </button>
      </div>
    );
  return (
    <div className="move-grid battle-item-recipients">
      <p role="status">
        Use {ITEMS[item]?.name} on which Pokémon?
        {rule?.revive && !party.some((c, i) => !blocked(c, i)) ? " None of your benched Pokémon has fainted." : ""}
        {rule?.pp && !party.some((c, i) => !blocked(c, i)) ? " Every move is already full." : ""}
        {healsHPOnly && !party.some((c, i) => !blocked(c, i)) ? " No conscious party Pokémon needs HP." : ""}
      </p>
      {party.map((c, i) => (
        <button key={c.id || c.species} type="button" className="btn secondary" disabled={disabled || blocked(c, i)} onClick={() => (rule?.one ? setChosen(c) : onPick(c.id))}>
          <Sprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={32} />
          <span>
            {name(c)}
            <small>{c.fainted ? "Fainted" : `${c.hp}/${c.maxhp} HP`}</small>
          </span>
        </button>
      ))}
      <button type="button" className="btn ghost" onClick={onBack}>
        Back to Bag
      </button>
    </div>
  );
}
