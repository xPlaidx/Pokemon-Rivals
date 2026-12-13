import React from "react";
import { catalog } from "../shared/game-data.js";
import { ownedMoves } from "../shared/pokemon-growth.js";

export default function DayCareMoves({ mon }) {
  const moves = ownedMoves(mon).filter(Boolean);
  return (
    <div className="daycare-equipped-moves">
      <small>Current moves</small>
      {moves.length ? (
        <ul aria-label="Current moves" role="list">
          {moves.map((id, i) => <li key={`${id}-${i}`}>{catalog.moves[id]?.name || id}</li>)}
        </ul>
      ) : <small>No moves equipped</small>}
    </div>
  );
}
