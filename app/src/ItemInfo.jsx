import { ticketCapacity, ticketDaily } from "../shared/ticket-capacity.js";
import { markItemSeen } from "./item-newness";
import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ITEMS } from "../shared/items.js";
import { TM_MOVES } from "../shared/mart.js";
import { catalog } from "../shared/game-data.js";
import MachineDetails from "./MachineDetails";
import { SwipePage } from "./ui";
import { ItemIcon } from "./item-art";
import { Icon } from "./art";
import { isFavorite, toggleFavorite } from "./bag-favorites";
// The Bag puts its Use / Give action in this popup: while the Bag is open it registers a function that
// returns { label, run } for an item (or null).
let actionFor = null;
export function useItemActions(provider) {
  useEffect(() => {
    actionFor = provider;
    return () => {
      if (actionFor === provider) actionFor = null;
    };
  });
}
// Tapping any item picture (Supply Exchange, rewards, finds...) opens this
// description. Pictures inside buttons keep doing what their button does.
const COUNTERS = {
  basic: {
    name: "Poké Ball",
    kind: "Catch ball",
    text: "Used to catch wild Pokémon at the standard catch rate.",
    count: (p) => p.balls,
  },
  great: {
    name: "Great Ball",
    kind: "Catch ball",
    text: "A better ball than the Poké Ball: it catches wild Pokémon more easily.",
    count: (p) => p.great,
  },
  master: {
    name: "Master Ball",
    kind: "Catch ball",
    text: "The best ball there is. It never fails to catch a wild Pokémon. Only the rarest rewards give one, and it cannot be used on idle expeditions.",
    count: (p) => p.master,
  },
  ultra: {
    name: "Ultra Ball",
    kind: "Catch ball",
    text: "A high-performance ball with a much better catch rate than a Great Ball.",
    count: (p) => p.ultra,
  },
  ticket: {
    name: "Expedition Ticket",
    kind: "Ticket",
    text: "Pays for idle expeditions and trainer rematches. You earn tickets every day at midnight Central. Oak’s Field Research expands your ticket capacity.",
    count: (p) => p.tickets,
  },
};
const KINDS = { battle: "Battle item", held: "Held item", growth: "Growth item" };
export function itemInfo(id, p) {
  if (COUNTERS[id]) {
    const c = COUNTERS[id];
    return { name: c.name, kind: c.kind, text: id === "ticket" ? `Pays for idle expeditions and trainer rematches. You earn ${ticketDaily(p)} tickets every day at midnight Central and can hold up to ${ticketCapacity(p)}. Increase both through Oak’s Field Research.${p?.martOrderPolicy === 1 ? " Spend tickets on Fossil Revival and, after unlocking the permit, Special Orders." : ""}` : c.text, count: c.count(p) };
  }
  const key = id === "candy" ? "rarecandy" : id;
  const i = ITEMS[key];
  if (!i) return null;
  return {
    name: i.name,
    kind: i.kind === "tm" ? "Technical Machine" : i.kind === "hm" ? "Hidden Machine" : KINDS[i.kind] || "Item",
    text: i.text,
    count: p?.items?.[key] ?? 0,
    consumable: i.consumable,
  };
}
export default function ItemInfoHost({ player: p }) {
  const [id, setId] = useState(null);
  const [, redraw] = useState(0);
  useEffect(() => {
    const open = (e) => {
      const node = e.target.closest?.("[data-item-id]");
      if (!node) return;
      // Compact Bag and Pokémart rows already describe the item inline.
      if (e.target.closest(".compact-item-entry")) return;
      // Anything the player tapped that is itself a control (a button, the
      // quantity stepper...) keeps doing its own job.
      if (e.target.closest("button, a, [role=button], input, select, label")) return;
      if (!itemInfo(node.dataset.itemId, p || {})) return;
      markItemSeen(p, node.dataset.itemId);
      setId(node.dataset.itemId);
    };
    document.addEventListener("click", open);
    return () => document.removeEventListener("click", open);
  }, [p]);
  const info = id && p ? itemInfo(id, p) : null;
  if (!info) return null;
  const moveId = TM_MOVES[id];
  const move = moveId && catalog.moves[moveId];
  const action = actionFor?.(id) || null;
  const starred = isFavorite(p, id);
  return createPortal(
    <div
      className="modal-backdrop item-info-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) setId(null);
      }}
    >
      <SwipePage
        back={() => setId(null)}
        className="panel modal item-info"
        role="dialog"
        aria-modal="true"
        aria-labelledby="item-info-title"
      >
        <span className="eyebrow">{info.kind.toUpperCase()}</span>
        {id !== "ticket" && (
          <button
            type="button"
            className={`item-favorite${starred ? " is-on" : ""}`}
            aria-pressed={starred}
            aria-label={starred ? `Remove ${info.name} from favorites` : `Pin ${info.name} to favorites`}
            onClick={() => {
              toggleFavorite(p, id);
              redraw((n) => n + 1);
            }}
          >
            <Icon name="star" size={20} />
          </button>
        )}
        <div className="item-info-head">
          <ItemIcon id={id} size={56} />
          <div>
            <h2 id="item-info-title">{info.name}</h2>
            <p className="muted">
              {ITEMS[id]?.kind === "tm" ? (info.count > 0 ? "Unlocked" : "Not unlocked") : p.simulated ? "Unlimited in simulated accounts" : `You have ×${info.count || 0}`}
            </p>
          </div>
        </div>
        {move ? <MachineDetails move={move} reusable={ITEMS[id]?.kind === "hm"} /> : <p>{info.text}</p>}
        {!move && info.consumable && (
          <p className="muted">Used up when it triggers.</p>
        )}
        <div className="button-row">
          {action ? (
            <>
              <button className="btn secondary" onClick={() => setId(null)}>
                Close
              </button>
              <button
                className="btn primary"
                autoFocus
                disabled={action.disabled}
                onClick={() => {
                  setId(null);
                  action.run();
                }}
              >
                {action.label}
              </button>
            </>
          ) : (
            <button className="btn primary" autoFocus onClick={() => setId(null)}>
              Done
            </button>
          )}
        </div>
      </SwipePage>
    </div>,
    document.body,
  );
}
