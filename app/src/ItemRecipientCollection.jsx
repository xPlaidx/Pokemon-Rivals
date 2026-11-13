import React, { useState } from "react";
import { ITEMS, idleReserved } from "../shared/items.js";
import { BackButton, SwipePage } from "./ui";
import { Sprite, Icon } from "./art";
import { ItemIcon } from "./item-art";
export default function ItemRecipientCollection({
  player: p,
  item,
  busy,
  blocked,
  onBlocked,
  back,
  onGive,
}) {
  const [query, setQuery] = useState("");
  return (
    <SwipePage back={back} className="gift-collection">
      <header className="subpage-heading">
        <BackButton label="Back to Bag" onClick={back} />
        <h1 className="page-title">
          <Icon name="collection" size={26} />
          Collection
        </h1>
      </header>
      <section className="panel gift-heading">
        <ItemIcon id={item} size={40} />
        <div>
          <strong>Give {ITEMS[item].name}</strong>
          <p>Choose a Pokémon. Its current item returns to your Bag.</p>
        </div>
      </section>
      {!(p.items?.[item] > 0) && (
        <p className="gift-availability" role="status">
          No {ITEMS[item].name} in your Bag. Find or exchange for one before
          giving it to a Pokémon.
        </p>
      )}
      <label className="gift-search">
        Find a Pokémon
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Name"
        />
      </label>
      <div className="gift-pokemon-list">
        {p.party
          .filter((c) => c.species.toLowerCase().includes(query.toLowerCase()))
          .map((c) => (
            <button
              className="panel gift-recipient"
              key={c.id}
              disabled={
                busy ||
                !(p.items?.[item] > 0) ||
                idleReserved(p, c.id)
              }
              aria-label={`Give ${ITEMS[item].name} to ${c.species}`}
              onClick={() => (blocked ? onBlocked?.() : onGive(c.id))}
            >
              <Sprite species={c.species} shiny={c.shiny} size={68} />
              <span>
                <strong>{c.species}</strong>
                <small>
                  Lv. {c.level} ·{" "}
                  {p.teamIds.includes(c.id) ? "Party" : "Collection"}
                </small>
                <small>
                  {idleReserved(p, c.id)
                    ? "On idle expedition"
                    : ITEMS[c.heldItem]?.name || "No held item"}
                </small>
              </span>
              <Icon name="chevron" />
            </button>
          ))}
      </div>
    </SwipePage>
  );
}
