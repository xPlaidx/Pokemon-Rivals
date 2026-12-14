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

export function DayCareKnownEggMoves({ mon }) {
  const pool = eggMovePool(mon);
  const active = ownedMoves(mon);
  const activeSet = new Set(active);
  const moves = [...new Set([...active.filter(id => pool.has(id)), ...recordedEggMoves(mon)])]
    .filter(id => Object.hasOwn(catalog.moves,id));
  if (!moves.length) return <small className="daycare-no-egg-moves">No known egg moves</small>;
  return <section className="daycare-known-egg-moves" aria-label="Known egg moves">
    <small>Known egg moves</small>
    <ul>
      {moves.map(id => <li key={id}><DayCareEggSprite size={13} /><span>{catalog.moves[id].name}
        {!activeSet.has(id) && <small className="daycare-tutor-tag">Tutor</small>}</span></li>)}
    </ul>
  </section>;
}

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
