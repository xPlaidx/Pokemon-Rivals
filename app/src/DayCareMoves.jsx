import React from "react";
import { catalog } from "../shared/game-data.js";
import { baseSpeciesOf, eggMovesOf } from "../shared/eggs.js";
import { ownedMoves } from "../shared/pokemon-growth.js";

export function DayCareEggSprite({ size = 15 }) {
  return <img className="daycare-egg-sprite" width={size} height={size}
    src={`${import.meta.env.BASE_URL}emerald/eggs/tall-egg.png`} alt="Egg move" title="Egg move" draggable={false} />;
}

const recordedEggMoves = mon => [
  ...(mon.eggMoveIds || (mon.hatched ? (mon.learnedMoveIds || []).filter(id => eggMovesOf(baseSpeciesOf(mon.species)).includes(id)) : [])),
  ...(mon.daycareMoveIds || []),
];
const eggMovePool = mon => new Set([
  ...eggMovesOf(mon.species), ...eggMovesOf(baseSpeciesOf(mon.species)), ...recordedEggMoves(mon),
]);

export default function DayCareMoves({ mon }) {
  const moves = ownedMoves(mon).filter(Boolean);
  const eggMoves = eggMovePool(mon);
  return (
    <div className="daycare-equipped-moves">
      <small>Current moves</small>
      {moves.length ? (
        <ul aria-label="Current moves" role="list">
          {moves.map((id, i) => <li key={`${id}-${i}`}>
            <span>{catalog.moves[id]?.name || id}</span>
            {eggMoves.has(id) && <DayCareEggSprite />}
          </li>)}
        </ul>
      ) : <small>No moves equipped</small>}
    </div>
  );
}
