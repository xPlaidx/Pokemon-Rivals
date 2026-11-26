import CollectionFilters, {
  useCollectionFilters,
  CollectionEmpty,
} from "./CollectionFilters";
import React, { useState } from "react";
import { BackButton, SwipePage } from "./ui";
import { Sprite, Icon } from "./art";
import {
  chainCountFor,
  hasShinyCharm,
  shinyChanceFor,
  charmMultiplier,
  HUNT_RESEARCH_CATCHES,
} from "../shared/trainer-actions.js";
import { ItemIcon } from "./item-art";
export default function ShinyChain({ player: p, busy, onTrack, onStop, back }) {
  const filters = useCollectionFilters();
  const [pending, setPending] = useState(null);
  const owned = [
    ...new Set(p.party.filter(filters.matches).map((c) => c.species)),
  ].sort((a, b) => a.localeCompare(b));
  return (
    <section className="shiny-chain-page">
      <header className="subpage-heading">
        <BackButton label="Back to Home" onClick={back} />
        <h1 className="page-title">
          <Icon name="shiny" size={28} />
          Shiny Chain
        </h1>
        {p.huntTarget && (
          <button
            type="button"
            className="btn danger chain-stop"
            disabled={busy}
            onClick={onStop}
          >
            Stop hunting
          </button>
        )}
      </header>
      <section className="panel chain-status">
        {p.huntTarget ? (
          <>
            <Sprite species={p.huntTarget} shiny size={72} />
            <div>
              <small>Currently hunting</small>
              <h2>{p.huntTarget}</h2>
              <strong>{chainCountFor(p)} caught in this chain</strong>
            </div>
          </>
        ) : (
          <p>Choose a Pokémon you own to start hunting.</p>
        )}
      </section>
      {hasShinyCharm(p) && (
        <section className="panel shiny-charm-status">
          <ItemIcon id="shinycharm" size={32} />
          <div>
            <strong>
              {(p.items?.shinycharm || 0) > 1
                ? `${p.items.shinycharm} Shiny Charms active`
                : "Shiny Charm active"}
            </strong>
            <small>
              Shiny odds ×{charmMultiplier(p)}
              {p.huntTarget
                ? ` · about 1 in ${Math.round(1 / shinyChanceFor(p, p.huntTarget)).toLocaleString()} for ${p.huntTarget} right now`
                : ""}
            </small>
          </div>
        </section>
      )}
      <p className="small muted">
        Tap a Pokémon to hunt it. Changing species starts a new active chain.
        Idle expeditions preserve it and share the hunted species’ boost.
      </p>
      <CollectionFilters filters={filters} />
      {!owned.length && <CollectionEmpty />}
      <div className="chain-choices">
        {owned.map((species) => (
          <button
            key={species}
            className={`panel dex-row chain-choice ${p.huntTarget === species ? "is-tracked" : ""}`}
            aria-pressed={p.huntTarget === species}
            disabled={busy || !!p.encounter}
            onClick={() => {
              if (p.huntTarget && p.huntTarget !== species) setPending(species);
              else if (!p.huntTarget) onTrack(species);
            }}
          >
            <Sprite species={species} size={48} />
            <strong>{species}</strong>
            {p.huntTarget === species && (
              <span className="tracking-badge">
                <Icon name="check" size={15} /> Hunting
              </span>
            )}
          </button>
        ))}
      </div>
      <p className="small muted">
        Only active catches build the chain. Fleeing, an active encounter
        without a catch, catching another species or changing your hunt resets
        it. Failed throws and practice battles preserve it. A chain pays
        research points for its first {HUNT_RESEARCH_CATCHES} catches only.
      </p>
      {pending && (
        <div
          className="modal-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) setPending(null);
          }}
        >
          <SwipePage
            back={() => setPending(null)}
            className="panel modal"
            role="dialog"
            aria-modal="true"
            aria-label="Change hunted Pokémon"
          >
            <h2>Hunt {pending}?</h2>
            <p>This resets your current {p.huntTarget} chain.</p>
            <div className="button-row">
              <button
                className="btn secondary"
                autoFocus
                onClick={() => setPending(null)}
              >
                Keep hunting
              </button>
              <button
                className="btn primary"
                onClick={() => {
                  onTrack(pending);
                  setPending(null);
                }}
              >
                Switch Pokémon
              </button>
            </div>
          </SwipePage>
        </div>
      )}
    </section>
  );
}
