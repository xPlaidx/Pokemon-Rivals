import React from "react";
import MoveCategory, { MoveStats } from "./MoveCategory";

// Shared summary for move management and the Pokémon's current moves.
export default function MoveCardContent({ move, badge = null }) {
  return (
    <>
      <span className="move-card-copy">
        <strong className="move-card-heading">
          <span className="move-card-title">{move.name}{badge}</span>
          <MoveCategory category={move.category} size={18} />
        </strong>
        <MoveStats move={move} />
      </span>
      <span className={`type move-card-type ${move.type.toLowerCase()}`}>{move.type}</span>
    </>
  );
}
