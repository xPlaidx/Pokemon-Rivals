import React from "react";
import { ITEMS } from "../shared/items.js";
import { Icon } from "./art";
import { ItemIcon } from "./item-art";
import { EggArt, IncubatorArt } from "./Eggs";
import "./reward-chip-alignment.css";

// A reward as a row of small chips: a picture and an amount each, so it reads at a glance.
export function rewardParts(r = {}) {
  const parts = [];
  const add = (kind, label, amount, icon) => parts.push({ kind, label, amount, icon });
  if (r.money) add("money", "Pokédollars", r.money.toLocaleString("en-US"), <span className="money-glyph" aria-hidden="true">₽</span>);
  if (r.balls) add("ball", "Poké Balls", `×${r.balls}`, <ItemIcon id="basic" size={22} fitted />);
  if (r.great) add("ball", "Great Balls", `×${r.great}`, <ItemIcon id="great" size={22} fitted />);
  if (r.ultra) add("ball", "Ultra Balls", `×${r.ultra}`, <ItemIcon id="ultra" size={22} fitted />);
  if (r.master) add("ball", "Master Ball", `×${r.master}`, <ItemIcon id="master" size={22} fitted />);
  if (r.tickets) add("ticket", r.tickets > 1 ? "Tickets" : "Ticket", `×${r.tickets}`, <ItemIcon id="ticket" size={22} fitted />);
  for (const [id, n] of Object.entries(r.items || {}))
    add("item", ITEMS[id]?.name || id, n > 1 ? `×${n}` : "", <ItemIcon id={id} size={22} fitted />);
  if (r.egg) add("egg", `${r.egg[0].toUpperCase() + r.egg.slice(1)} egg`, "", <EggArt tier={r.egg} size={22} />);
  if (r.shinyEggs) add("egg", `Shiny ${r.shinyEggs.tier} egg${r.shinyEggs.n > 1 ? "s" : ""}`, r.shinyEggs.n > 1 ? `×${r.shinyEggs.n}` : "", <span className="shiny-egg-chip"><EggArt tier={r.shinyEggs.tier} size={22} /><Icon name="shiny" size={12} /></span>);
  if (r.shinyIncubator) add("perk", "Shiny Incubator", "", <IncubatorArt size={24} shiny />);
  if (r.eggLuck) add("perk", `Better egg odds`, "", <EggArt tier="rare" size={22} />);
  if (r.incubator)
    add("perk", r.incubator === 1 ? "Magma Armor incubators" : "Flame Body incubators", "", <IncubatorArt size={24} grade={r.incubator} />);
  if (r.research) add("research", "research points", r.research.toLocaleString("en-US"), <Icon name="research" size={18} />);
  return parts;
}
export default function RewardChips({ reward }) {
  const parts = rewardParts(reward);
  if (!parts.length) return null;
  return (
    <ul className="reward-chips">
      {parts.map((c, i) => (
        <li key={i} className="reward-chip" data-kind={c.kind} aria-label={`${c.amount} ${c.label}`.trim()} title={c.label}>
          {c.icon && <span className="reward-chip-icon">{c.icon}</span>}
          {c.amount && <b>{c.amount}</b>}
          {/* Items and eggs are shown by their picture alone (the name is the tooltip and the screen-reader label); only perks, which have no obvious picture, keep a name. */}
          {c.kind === "perk" && <span className="reward-chip-name">{c.label}</span>}
        </li>
      ))}
    </ul>
  );
}
