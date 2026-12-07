import React, { useEffect, useState } from "react";
import { retrainFor, EV_STAT_MAX } from "../shared/split-update.js";
import { NATURE_NAMES, natureEffect } from "../shared/natures.js";
import { STAT_KEYS } from "../shared/individuals.js";
import { AppSelect } from "./ui";
import { HoldButton, QuantityValue } from "./quantity";

const LABELS = { hp: "HP", atk: "Attack", def: "Defense", spa: "Sp. Atk", spd: "Sp. Def", spe: "Speed" };
const left = (ms) => {
  const m = Math.max(0, Math.ceil(ms / 60000));
  return m >= 1440 ? `${Math.floor(m / 1440)} d ${Math.floor((m % 1440) / 60)} h` : m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;
};

// The free retrain after the Gen 4 move split update: one EV redistribution and one Nature change per Pokémon, for two days.
export default function RetrainPanel({ player, pokemon, busy, onRetrain }) {
  const [now, setNow] = useState(Date.now());
  const [mode, setMode] = useState(null); // "evs" | "nature"
  const [evs, setEvs] = useState({});
  const [nature, setNature] = useState("");
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    setMode(null);
    setEvs({ ...(pokemon?.evs || {}) });
    setNature("");
  }, [pokemon?.id, pokemon?.retrain?.evs, pokemon?.retrain?.nature]);
  const free = retrainFor(player, pokemon, now);
  if (!free) return null;
  const total = STAT_KEYS.reduce((n, k) => n + (pokemon.evs?.[k] || 0), 0);
  const spent = STAT_KEYS.reduce((n, k) => n + (Number(evs[k]) || 0), 0);
  const remaining = total - spent;
  const valid = remaining === 0 && STAT_KEYS.every((k) => Number.isInteger(Number(evs[k])) && evs[k] >= 0 && evs[k] <= EV_STAT_MAX);
  return (
    <section className="panel retrain-panel" aria-label="Free retrain">
      <header>
        <h3>Free retrain</h3>
        <small>Ends in {left(free.until - now)}</small>
      </header>
      <p className="muted small">The move split changed how some moves work. Re-spread this Pokémon’s EVs or pick a new Nature, once each, free.</p>
      {mode === null && (
        <div className="button-row">
          <button type="button" className="btn secondary" disabled={busy || !free.evs || total === 0} onClick={() => setMode("evs")}>
            {free.evs ? (total === 0 ? "No EVs to move" : "Move EVs") : "EVs retrained"}
          </button>
          <button type="button" className="btn secondary" disabled={busy || !free.nature} onClick={() => setMode("nature")}>
            {free.nature ? "Change Nature" : "Nature changed"}
          </button>
        </div>
      )}
      {mode === "evs" && (
        <div className="retrain-evs">
          <div className="retrain-pool" role="status" aria-live="polite" data-state={remaining === 0 ? "done" : remaining > 0 ? "free" : "over"}>
            <span><small>Total</small><strong>{total}</strong></span>
            <span><small>Left to assign</small><strong>{remaining}</strong></span>
            <button type="button" className="btn ghost" disabled={busy} onClick={() => setEvs({ ...(pokemon.evs || {}) })}>Reset</button>
          </div>
          <p className="muted small">Take EVs from one stat, then give them to another. Drag a bar, or use − and +.</p>
          <ul className="retrain-rows">
            {STAT_KEYS.map((k) => {
              const value = Number(evs[k]) || 0;
              const was = pokemon.evs?.[k] || 0;
              const room = Math.min(EV_STAT_MAX, value + Math.max(0, remaining));
              const set = (n) => setEvs((cur) => ({ ...cur, [k]: Math.max(0, Math.min(room, Math.round(n))) }));
              return (
                <li key={k} className={value !== was ? "changed" : ""}>
                  <span className="retrain-label">
                    <strong>{LABELS[k]}</strong>
                    {value !== was && <small>was {was}</small>}
                  </span>
                  <input type="range" min="0" max={EV_STAT_MAX} step="1" value={value} aria-label={`${LABELS[k]} EVs`} onChange={(e) => set(Number(e.target.value))} style={{ "--fill": `${(value / EV_STAT_MAX) * 100}%` }} />
                  <span className="retrain-stepper">
                    <HoldButton value={value} aria-label={`Lower ${LABELS[k]}`} disabled={busy || value <= 0} onStep={() => set(value - 4)}>−</HoldButton>
                    <QuantityValue label={`${LABELS[k]} EV amount`} value={value} min={0} max={room} disabled={busy} onChange={set} />
                    <HoldButton value={value} aria-label={`Raise ${LABELS[k]}`} disabled={busy || value >= room} onStep={() => set(value + 4)}>+</HoldButton>
                  </span>
                </li>
              );
            })}
          </ul>
          <div className="button-row">
            <button type="button" className="btn ghost" disabled={busy} onClick={() => setMode(null)}>Cancel</button>
            <button type="button" className="btn primary" disabled={busy || !valid} onClick={() => onRetrain({ kind: "evs", id: pokemon.id, evs: Object.fromEntries(STAT_KEYS.map((k) => [k, Number(evs[k]) || 0])) })}>Save EVs</button>
          </div>
        </div>
      )}
      {mode === "nature" && (
        <div className="retrain-nature">
          <AppSelect label="New Nature" value={nature} onChange={(e) => setNature(e.target.value)}>
            <option value="" disabled>Choose a Nature</option>
            {[...NATURE_NAMES].sort().map((n) => {
              const { plus, minus } = natureEffect(n);
              return (
                <option key={n} value={n} disabled={(pokemon.nature || "Serious") === n}>
                  {n} · {plus ? `+${LABELS[plus]} −${LABELS[minus]}` : "neutral"}
                </option>
              );
            })}
          </AppSelect>
          <div className="button-row">
            <button type="button" className="btn ghost" disabled={busy} onClick={() => setMode(null)}>Cancel</button>
            <button type="button" className="btn primary" disabled={busy || !nature} onClick={() => onRetrain({ kind: "nature", id: pokemon.id, nature })}>Change Nature</button>
          </div>
        </div>
      )}
    </section>
  );
}
