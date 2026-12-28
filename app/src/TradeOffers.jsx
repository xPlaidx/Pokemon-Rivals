import React from "react";
import { Sprite, ShinyMark } from "./art";
import { speciesLabel } from "../shared/game-data.js";

// Open trades on the Friends page: one compact row per trade, led by the sprite of the Pokémon being offered to you.
export default function TradeOffers({ trades, onOpen }) {
  return (
    <ul className="trade-offer-list">
      {trades.map((t) => {
        const ready = !!t.mine && !!t.theirs;
        const done = t.status === "done";
        const waiting = !done && (!t.mine ? false : !ready || t.iConfirmed);
        const headline = done
          ? `Trade with ${t.with} is complete`
          : !t.mine
            ? `${t.with} wants to trade`
            : !t.theirs
              ? `Waiting for ${t.with} to choose`
              : t.iConfirmed
                ? `Waiting for ${t.with} to confirm`
                : t.theyConfirmed
                  ? `${t.with} confirmed. Your turn!`
                  : "Both Pokémon are in";
        const offered = t.theirs;
        const detail = offered
          ? `${offered.nickname || speciesLabel(offered.species)} · Lv. ${offered.level}${offered.nature ? ` · ${offered.nature}` : ""}${t.mine ? ` for your ${t.mine.nickname || speciesLabel(t.mine.species)}` : ""}`
          : t.mine
            ? `Your ${t.mine.nickname || speciesLabel(t.mine.species)} is offered`
            : "";
        const cta = done ? "Watch" : !t.mine ? "Choose" : ready && !t.iConfirmed ? "Confirm" : "Open";
        return (
          <li className="trade-offer-card" data-state={done ? "done" : waiting ? "waiting" : "action"} key={t.id}>
            <span className="trade-offer-sprite" aria-hidden={!offered}>
              {offered ? <Sprite species={offered.species} form={offered.form} gender={offered.gender} shiny={offered.shiny} size={52} /> : <span className="trade-offer-unknown">?</span>}
            </span>
            <span className="trade-offer-text">
              <strong>{headline}</strong>
              {detail && (
                <small>
                  {offered?.shiny && (
                    <>
                      <ShinyMark />{" "}
                    </>
                  )}
                  {detail}
                </small>
              )}
            </span>
            <button type="button" className={`btn ${waiting ? "secondary" : "primary"} trade-offer-open`} onClick={() => onOpen(t.with, t.id)}>
              {cta}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
