import React, { useState } from "react";
import { ITEMS, idleReserved } from "../shared/items.js";
import { BackButton, SwipePage } from "./ui";
import { Icon } from "./art";
import { ItemIcon } from "./item-art";
import IdlePokemonPicker from "./IdlePokemonPicker";

// Choose the Pokémon to give an item to or use it on: the same Party / Collection picker the idle expeditions and the
// Battle Tower use. Tapping a Pokémon chooses it.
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
  const [source, setSource] = useState("party");
  const have = p.items?.[item] > 0;
  const canPick = (c) => have && !idleReserved(p, c.id) && eligible(c);
  const note = (c) =>
    idleReserved(p, c.id)
      ? "On idle expedition"
      : !eligible(c)
        ? "Can’t use"
        : use
          ? null
          : c.heldItem && ITEMS[c.heldItem]
            ? `Holding ${ITEMS[c.heldItem].name}`
            : "No held item";
  const tabs = teamOnly ? [["party", "Party"]] : [["party", "Party"], ["collection", "Collection"]];
  return (
    <SwipePage back={back} className="gift-collection">
      <header className="subpage-heading">
        <BackButton label="Back to Bag" onClick={back} />
        <h1 className="page-title">
          <Icon name="collection" size={26} />
          {use ? "Use item" : "Give item"}
        </h1>
      </header>
      <section className="panel gift-heading">
        <ItemIcon id={item} size={40} />
        <div>
          <strong>{use ? "Use" : "Give"} {ITEMS[item].name}</strong>
          <p>{use ? "Choose a Pokémon to use this item on." : "Choose a Pokémon. Its current item returns to your Bag."}</p>
        </div>
      </section>
      {!have && (
        <p className="gift-availability" role="status">
          No {ITEMS[item].name} in your Bag. Find or exchange for one before
          giving it to a Pokémon.
        </p>
      )}
      {tabs.length > 1 && (
        <div className="ix-tabs" role="tablist">
          {tabs.map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={source === id} className={source === id ? "on" : ""} onClick={() => setSource(id)}>{label}</button>
          ))}
        </div>
      )}
      <IdlePokemonPicker
        player={p}
        source={teamOnly ? "party" : source}
        selected={[]}
        busy={busy}
        max={1}
        canPick={canPick}
        note={note}
        onToggle={(id) => (blocked ? onBlocked?.() : onGive(id))}
      />
    </SwipePage>
  );
}
