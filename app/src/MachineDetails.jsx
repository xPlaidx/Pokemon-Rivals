import React from "react";
import MoveCategory from "./MoveCategory";
import descriptions from "./move-descriptions.json";

// Machine details use the same category and type language as the move screens.
export default function MachineDetails({ move, reusable = false }) {
  if (!move) return null;
  const accuracy = move.accuracy === true || move.accuracy == null ? "—" : `${move.accuracy}%`;
  return (
    <section className="machine-details" aria-label={`${move.name} move details`}>
      <div className="machine-detail-tags">
        <span className={`type ${move.type.toLowerCase()}`}>{move.type}</span>
        <span className="move-info-cat"><MoveCategory category={move.category} size={18} />{move.category}</span>
      </div>
      <dl className="move-info-stats machine-detail-stats">
        <div><dt>Power</dt><dd>{move.power || "—"}</dd></div>
        <div><dt>Accuracy</dt><dd>{accuracy}</dd></div>
        <div><dt>PP</dt><dd>{move.pp ?? "—"}</dd></div>
      </dl>
      {descriptions[move.id] && <p className="machine-detail-description">{descriptions[move.id]}</p>}
      <p className="machine-detail-use">{reusable ? "This HM can be used again." : "Unlock once to make this move available for all compatible Pokémon."}</p>
    </section>
  );
}
