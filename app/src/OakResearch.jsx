import React, { useState } from "react";
import { Sprite } from "./art";
import {
  candyFamily,
  candyCount,
  candyRoom,
  researchBlock,
  CANDIES_PER_RELEASE,
  EVS_PER_CANDY,
} from "../shared/oak-research.js";
import { AppSelect } from "./ui";
export function OakResearch({ player: p, busy, onRelease }) {
  const [selected, setSelected] = useState("");
  const c = p.party.find((x) => x.id === selected);
  return (
    <section
      className="panel oak-pokemon-research"
      aria-label="Oak Pokémon Research"
    >
      <h2>Oak Pokémon Research</h2>
      <p>
        Release a boxed Pokémon to help Oak’s field studies and receive{" "}
        {CANDIES_PER_RELEASE} candies for its evolution family. Use candies
        beside Stats on a Pokémon’s detail screen.
      </p>
      <AppSelect
        label="Pokémon for research"
        value={selected}
        onChange={(e) => setSelected(e.target.value)}
      >
        <option value="">Choose a Pokémon</option>
        {p.party.map((c) => (
          <option key={c.id} value={c.id} disabled={!!researchBlock(p, c)}>
            {c.nickname || c.species}
            {researchBlock(p, c) ? ` · ${researchBlock(p, c)}` : ""}
          </option>
        ))}
      </AppSelect>
      {c && (
        <p>
          <Sprite species={c.species} shiny={c.shiny} size={40} />{" "}
          {candyFamily(c.species)} family · +{CANDIES_PER_RELEASE} candies
        </p>
      )}
      <button
        className="btn secondary"
        disabled={busy || !c || !!researchBlock(p, c)}
        onClick={() => onRelease([c.id])}
      >
        Release for candies
      </button>
    </section>
  );
}
export function PokemonCandy({ player: p, pokemon: c, busy, blocked, onUse }) {
  const [stat, setStat] = useState("hp"),
    [quantity, setQuantity] = useState(1);
  const labels = {
    hp: "HP",
    atk: "Attack",
    def: "Defense",
    spa: "Sp. Attack",
    spd: "Sp. Defense",
    spe: "Speed",
  };
  const stock = candyCount(p, c.species),
    max = Math.min(stock, Math.ceil(candyRoom(c, stat) / EVS_PER_CANDY));
  return (
    <section className="panel pokemon-candy" aria-label="Candy EV training">
      <h3>
        {candyFamily(c.species)} candy <span>{stock.toLocaleString()}</span>
      </h3>
      <p>
        Each candy adds up to {EVS_PER_CANDY} EVs in one stat. Maximum 255 per
        stat, 510 total. Shared by this evolution family.
      </p>
      <AppSelect
        label="EV stat"
        value={stat}
        onChange={(e) => {
          setStat(e.target.value);
          setQuantity(1);
        }}
      >
        {Object.entries(labels).map(([k, v]) => (
          <option key={k} value={k} disabled={!candyRoom(c, k)}>
            {v} · {c.evs?.[k] || 0}/255
          </option>
        ))}
      </AppSelect>
      <label>
        Candies
        <input
          type="number"
          min="1"
          max={max || 1}
          value={quantity}
          onChange={(e) => setQuantity(Number(e.target.value))}
        />
      </label>
      <button
        className="btn secondary"
        disabled={
          busy ||
          blocked ||
          !Number.isSafeInteger(quantity) ||
          quantity < 1 ||
          quantity > max
        }
        onClick={() => onUse({ id: c.id, stat, quantity })}
      >
        Use {quantity} {quantity === 1 ? "candy" : "candies"} · +
        {Math.max(0, Math.min(candyRoom(c, stat), quantity * EVS_PER_CANDY))}{" "}
        EVs
      </button>
      {blocked && (
        <p className="muted">Finish this Pokémon’s activity before training.</p>
      )}
    </section>
  );
}
