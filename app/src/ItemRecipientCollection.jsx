import React, { useLayoutEffect, useRef, useState } from "react";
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
  teach = false,
  embedded = false,
  eligible = () => true,
  detail = null,
  immediate = false,
  targetNote = () => null,
}) {
  const [source, setSource] = useState("party");
  const backButton = useRef(null);
  useLayoutEffect(() => {
    if (embedded) backButton.current?.focus({ preventScroll: true });
  }, [embedded]);
  const Frame = embedded ? "section" : SwipePage;
  const verb = teach ? "Teach" : use ? "Use" : "Give";
  const have = p.items?.[item] > 0;
  const canPick = (c) => have && !idleReserved(p, c.id) && eligible(c);
  const note = (c) =>
    idleReserved(p, c.id)
      ? "On idle expedition"
      : !eligible(c)
        ? "Can’t use"
        : use
          ? targetNote(c)
          : c.heldItem && ITEMS[c.heldItem]
            ? `Holding ${ITEMS[c.heldItem].name}`
            : "No held item";
  const tabs = teamOnly ? [["party", "Party"]] : [["party", "Party"], ["collection", "Collection"]];
  return (
    <Frame {...(embedded ? { "aria-label": "Choose an item recipient" } : { back })} className="gift-collection">
      <header className="subpage-heading">
        <BackButton ref={backButton} label={detail ? "Back to Pokémon" : "Back to Bag"} onClick={back} disabled={embedded && busy} />
        <h1 className="page-title">
          <Icon name="collection" size={26} />
          {embedded ? "Find Pokémon" : `${verb} item`}
        </h1>
      </header>
      <section className="panel gift-heading">
        <ItemIcon id={item} size={40} />
        <div>
          <strong>{verb} {ITEMS[item].name}</strong>
          <p>{teach ? "Choose a Pokémon to teach this move to." : use ? detail ? "Choose a move to use one item." : immediate ? "Choose a Pokémon to use one item." : "Choose a Pokémon to use this item on." : "Choose a Pokémon. Its current item returns to your Bag."}</p>
        </div>
      </section>
      {!have && (
        <p className="gift-availability" role="status">
          No {ITEMS[item].name} in your Bag. Find or exchange for one before
          giving it to a Pokémon.
        </p>
      )}
      {!detail && tabs.length > 1 && (
        <div className="ix-tabs" role="tablist" aria-label="Pokémon source">
          {tabs.map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={source === id} className={source === id ? "on" : ""} onClick={() => setSource(id)}>{label}</button>
          ))}
        </div>
      )}
      {detail || <IdlePokemonPicker
        fitArt={embedded}
        player={p}
        source={teamOnly ? "party" : source}
        selected={[]}
        busy={busy}
        max={1}
        canPick={canPick}
        note={note}
        onToggle={(id) => (blocked ? onBlocked?.() : onGive(id))}
      />}
    </Frame>
  );
}
