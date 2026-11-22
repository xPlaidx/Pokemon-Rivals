import CollectionFilters, {
  useCollectionFilters,
  CollectionEmpty,
} from "./CollectionFilters";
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
  teamOnly = false,
  onBlocked,
  back,
  onGive,
  use = false,
  eligible = () => true,
}) {
  const filters = useCollectionFilters();
  const matches = p.party.filter(c => (!teamOnly || (p.teamIds || []).includes(c.id)) && filters.matches(c));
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
          <strong>{use ? "Use" : "Give"} {ITEMS[item].name}</strong>
          <p>{use ? "Choose a Pokémon to use this item on." : "Choose a Pokémon. Its current item returns to your Bag."}</p>
        </div>
      </section>
      {!(p.items?.[item] > 0) && (
        <p className="gift-availability" role="status">
          No {ITEMS[item].name} in your Bag. Find or exchange for one before
          giving it to a Pokémon.
        </p>
      )}
      <CollectionFilters filters={filters} />
      {!matches.length && <CollectionEmpty />}
      <div className="gift-pokemon-list item-recipient-grid">
        {matches.map((c) => (
          <button
            className="panel gift-recipient"
            key={c.id}
            disabled={busy || !(p.items?.[item] > 0) || idleReserved(p, c.id) || !eligible(c)}
            aria-label={`${use ? "Use" : "Give"} ${ITEMS[item].name} ${use ? "on" : "to"} ${c.nickname || c.species}`}
            onClick={() => (blocked ? onBlocked?.() : onGive(c.id))}
          >
            <Sprite species={c.species} shiny={c.shiny} size={68} />
            <span>
              <strong>{c.nickname || c.species}</strong>
              <small>
                Lv. {c.level} ·{" "}
                {p.teamIds.includes(c.id) ? "Party" : "Collection"}
              </small>
              <small>
                {idleReserved(p, c.id)
                  ? "On idle expedition"
                  : !eligible(c) ? "Can’t use" : use ? (c.condition ? `${c.condition.hp}/${c.condition.maxhp} HP` : "Ready") : ITEMS[c.heldItem]?.name || "No held item"}
              </small>
            </span>
            <Icon name="chevron" />
          </button>
        ))}
      </div>
    </SwipePage>
  );
}
