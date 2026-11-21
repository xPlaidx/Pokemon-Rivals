import React, { useState } from "react";
import { Sprite, Icon } from "./art";
import OakResearchPicker from "./OakResearchPicker";
import {
  candyFamily,
  candyCount,
  candyRoom,
  researchCandyRewards,
  researchReleaseRate,
  EVS_PER_CANDY,
} from "../shared/oak-research.js";
import { AppSelect } from "./ui";

export function OakResearch({ player: p, busy, onRelease }) {
  const rate = researchReleaseRate(p);
  const [selected, setSelected] = useState([]);
  const [picking, setPicking] = useState(false);
  let rewards = {},
    invalid = "";
  if (selected.length) {
    try {
      rewards = researchCandyRewards(p, selected, rate);
    } catch (error) {
      invalid = error.message;
    }
  }
  const total = Object.values(rewards).reduce((n, value) => n + value, 0);
  return (
    <section
      className="panel oak-pokemon-research"
      aria-label="Oak Pokémon Research"
    >
      <h2>Oak Pokémon Research</h2>
      <p>
        Each boxed Pokémon gives {rate} {rate === 1 ? "candy" : "candies"} for
        its evolution family. Use candies beside Stats on a Pokémon’s detail
        screen.
      </p>
      <button
        type="button"
        className="btn secondary oak-research-choose"
        disabled={busy}
        onClick={() => setPicking(true)}
      >
        <Icon name="collection" size={22} />
        <span>
          {selected.length
            ? `${selected.length} Pokémon selected`
            : "Choose Pokémon"}
        </span>
        <Icon name="chevron" size={18} />
      </button>
      {selected.length > 0 && !invalid && (
        <div className="oak-candy-preview" role="status">
          <strong>
            {selected.length} Pokémon → {total}{" "}
            {total === 1 ? "candy" : "candies"}
          </strong>
          <ul>
            {Object.entries(rewards).map(([family, n]) => (
              <li key={family}>
                <Sprite species={family} size={32} />
                <span>{family} family</span>
                <strong>+{n}</strong>
              </li>
            ))}
          </ul>
        </div>
      )}
      {invalid && (
        <p role="status" className="muted">
          Review your selection: {invalid}
        </p>
      )}
      <button
        type="button"
        className="btn secondary"
        disabled={busy || !selected.length || !!invalid}
        onClick={() => onRelease(selected, () => setSelected([]))}
      >
        Release for candies
      </button>
      {picking && (
        <OakResearchPicker
          player={p}
          selected={selected}
          busy={busy}
          onClose={() => setPicking(false)}
          onChoose={(ids) => {
            setSelected(ids);
            setPicking(false);
          }}
        />
      )}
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
