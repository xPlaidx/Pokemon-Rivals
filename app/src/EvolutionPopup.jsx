import React from "react";
import { Sprite } from "./art";
import { SwipePage } from "./ui";
import { Celebrate } from "./premium";

export default function EvolutionPopup({ event, onClose }) {
  return (
    <div
      className="modal-backdrop"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <SwipePage
        back={onClose}
        className="panel modal evolution-popup"
        role="dialog"
        aria-modal="true"
        aria-labelledby="evolution-title"
      >
        <Celebrate kind="evolve" />
        <div className="evolution-stage" aria-hidden="true">
          <span className="evolution-before">
            <Sprite species={event.from} shiny={event.shiny} size={112} />
          </span>
          <span className="evolution-after">
            <Sprite species={event.to} shiny={event.shiny} size={112} />
          </span>
        </div>
        <h2 id="evolution-title">
          {event.appeared ? (
            "A Shedinja appeared in your party!"
          ) : (
            <>
              Congrats, your {event.from} evolved into {event.to}!
            </>
          )}
        </h2>
        <button
          type="button"
          className="btn primary"
          onClick={onClose}
          autoFocus
        >
          Continue
        </button>
      </SwipePage>
    </div>
  );
}
