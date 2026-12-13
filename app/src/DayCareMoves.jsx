import React from "react";
import { catalog } from "../shared/game-data.js";
import { baseSpeciesOf, eggMovesOf } from "../shared/eggs.js";
import { ownedMoves } from "../shared/pokemon-growth.js";

export default function DayCareMoves({ mon }) {
  const moves = ownedMoves(mon).filter(Boolean);
  const eggMoves = new Set([
    ...eggMovesOf(mon.species), ...eggMovesOf(baseSpeciesOf(mon.species)),
    ...(mon.eggMoveIds || []), ...(mon.daycareMoveIds || []),
  ]);
  return (
    <div className="daycare-equipped-moves">
      <small>Current moves</small>
      {moves.length ? (
        <ul aria-label="Current moves" role="list">
          {moves.map((id, i) => <li key={`${id}-${i}`}>
            <span>{catalog.moves[id]?.name || id}</span>
            {eggMoves.has(id) && <small>Egg move</small>}
          </li>)}
        </ul>
      ) : <small>No moves equipped</small>}
    </div>
  );
}
