import { trainedEVs } from "../shared/build-training.js";
import FamilyCandy from "./FamilyCandy";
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
import { HoldButton, QuantityValue } from "./quantity";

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
    max = Math.min(stock, Math.ceil(candyRoom(c, stat) / EVS_PER_CANDY)),
    amount = max > 0 ? Math.min(quantity, max) : 0,
    bank = trainedEVs(c),
    total = Object.values(bank).reduce((n,v)=>n+v,0),
    gain = Math.max(0, Math.min(candyRoom(c, stat), amount * EVS_PER_CANDY));
  return (
    <section className="pokemon-candy" aria-label="Candy EV training">
      <div className="candy-overview">
        <div className="candy-balance">
          <span>Family candies</span>
          <strong>
            <FamilyCandy species={c.species} size={32} />
            {stock.toLocaleString()}
          </strong>
          <small>{candyFamily(c.species)} family</small>
        </div>
        <div className="candy-ev-total">
          <span>EVs trained</span>
          <strong>
            {total}
            <small> / 1512</small>
          </strong>
          <small>
            Up to 252 per stat
          </small>
        </div>
      </div>
      <div
        className="candy-total-bar"
        role="progressbar"
        aria-label="Total EVs"
        aria-valuemin={0}
        aria-valuemax={1512}
        aria-valuenow={total}
      >
        <i style={{ width: `${(100 * total) / 1512}%` }} />
      </div>
      <p>
        Each candy trains up to {EVS_PER_CANDY} EVs in one stat. Maximum 252 per
        stat. A battle spread uses up to 510 of those EVs.
      </p>
      <div className="candy-ev-grid" role="group" aria-label="EV stat">
        {Object.entries(labels).map(([k, label]) => {
          const value = bank[k];
          return (
            <button
              type="button"
              key={k}
              className="candy-ev-stat"
              aria-pressed={stat === k}
              disabled={busy}
              onClick={() => {
                setStat(k);
                setQuantity(1);
              }}
            >
              <span>{label}</span>
              <strong>
                {value}
                <small> / 252</small>
              </strong>
              <span className="candy-ev-bar" aria-hidden="true">
                <i style={{ width: `${Math.min(100, (100 * value) / 252)}%` }} />
              </span>
              <small className="candy-stat-preview" aria-hidden={stat !== k}>
                {stat === k ? `+${gain} ${gain === 1 ? "EV" : "EVs"}` : " "}
              </small>
            </button>
          );
        })}
      </div>
      <div className="candy-allocation">
        <span className="candy-quantity-label">Candies to use</span>
        <div
          className="quantity-stepper"
          role="group"
          aria-label="Candy quantity"
        >
          <HoldButton
            value={amount}
            className="icon-button"
            aria-label="Decrease candy quantity"
            disabled={busy || amount <= 1}
            onStep={() => setQuantity(Math.max(1, Math.min(amount, max) - 1))}
          >
            −
          </HoldButton>
          <QuantityValue label="Candy quantity" prefix="×" value={amount} max={max} disabled={busy} onChange={setQuantity} />
          <HoldButton
            value={amount}
            className="icon-button"
            aria-label="Increase candy quantity"
            disabled={busy || amount >= max}
            onStep={() => setQuantity(amount + 1)}
          >
            +
          </HoldButton>
          <button
            type="button"
            className="btn secondary candy-max-button"
            disabled={busy || blocked || max < 1 || amount >= max}
            onClick={() => setQuantity(max)}
          >
            Max
          </button>
        </div>
      </div>
      <button
        className="btn primary candy-train-action"
        disabled={busy || blocked || max < 1}
        onClick={() =>
          onUse({ id: c.id, stat, quantity: Math.min(amount, max) })
        }
      >
        {max < 1 ? (
          stock < 1 ? (
            "No candies available"
          ) : (
            "EV limit reached"
          )
        ) : (
          <>
            Use {amount} {amount === 1 ? "candy" : "candies"} · +{gain}{" "}
            {gain === 1 ? "EV" : "EVs"}
          </>
        )}
      </button>
      {blocked && (
        <p className="muted">Finish this Pokémon’s activity before training.</p>
      )}
    </section>
  );
}
