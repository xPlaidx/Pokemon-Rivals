import React, { useState } from "react";
import AskBuildAI from "./AskBuildAI";
import { readAIProvider } from "./ai-build";
import { rotomNative } from "./personal-chatgpt";
import { catalog, speciesLabel } from "../shared/game-data.js";
import { ITEMS } from "../shared/items.js";
import { BUILD_MOVES, MAX_BUILDS, buildItemOk } from "../shared/builds.js";
import { ownedMoves } from "../shared/pokemon-growth.js";
import { buildAdvice, moveName, STAT_LABEL, SETS_CREDIT } from "../shared/build-advice.js";
import { Icon } from "./art";
import { ItemIcon } from "./item-art";

const evText = (evs) =>
  Object.entries(evs || {})
    .filter(([, v]) => v >= 4)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `${v} ${STAT_LABEL[k]}`)
    .join(" · ");

// Whether the player has opened Sinnoh, which decides the evolutions and items a build may name (set by the app).
let sinnohOpen = false;
export const setBuildSinnoh = (open) => {
  sinnohOpen = !!open;
};

function SaveCurrentBuild({ pokemon, player, busy, onSave }) {
  const moves = [...new Set(ownedMoves(pokemon))];
  const item = pokemon.heldItem || null;
  const builds = (player.builds || []).filter(b => b.pokemonId === pokemon.id);
  const saved = builds.find(b => (b.item || null) === item
    && b.moves.length === moves.length && moves.every((move, index) => b.moves[index] === move));
  const unavailable = !moves.length || moves.length > BUILD_MOVES || moves.some(move => !catalog.moves[move])
    ? "This setup needs one to four valid moves."
    : item && !buildItemOk(player, item)
      ? "Remove or replace the current held item to save this setup."
      : (player.builds?.length || 0) >= MAX_BUILDS
        ? `You've reached the ${MAX_BUILDS}-build limit.`
        : "";
  const names = new Set(builds.map(b => b.name.toLowerCase()));
  let name = "Current setup";
  for (let n = 2; names.has(name.toLowerCase()); n++) name = `Current setup ${n}`;
  return (
    <div className="build-save-current">
      <button type="button" className="btn secondary" disabled={busy || !!saved || !!unavailable}
        onClick={() => onSave({ pokemonId: pokemon.id, name, moves, item })}>
        {saved ? "Current setup saved" : "Save current setup"}
      </button>
      <p className="muted small" aria-live="polite">
        {saved ? `“${saved.name}” is in Competitive Teams → Builds.`
          : unavailable || "Copy these moves and held item into Competitive Teams → Builds. Your Pokémon stays unchanged."}
      </p>
    </div>
  );
}

// "Builds" on the Pokémon details page: up to three ways to build it (for its final form), and how well this Pokémon fits each.
export default function BuildAdvice({ pokemon, buildPlayer, busy, onSaveCurrentBuild, aiBuildEnabled, onAskGemini }) {
  const [aiPokemon, setAIPokemon] = useState(null);
  const usesBattlePlanner = rotomNative() && readAIProvider() === "chatgpt";
  let advice = { builds: [] };
  try {
    advice = buildAdvice(pokemon, { sinnoh: sinnohOpen });
  } catch {
    if (!buildPlayer || !onSaveCurrentBuild) return null;
  }
  const best = advice.builds.length ? [...advice.builds].sort((a, b) => b.fit.score - a.fit.score)[0] : null;
  return (
    <details className="build-advice species-learnset">
      <summary>
        Builds{advice.builds.length ? ` · ${advice.builds.length}` : ""}
        {best && <em className={`build-grade grade-${best.fit.grade.split(" ")[0].toLowerCase()}`}>{best.fit.grade}</em>}
      </summary>
      {buildPlayer && onSaveCurrentBuild && (
        <SaveCurrentBuild pokemon={pokemon} player={buildPlayer} busy={busy} onSave={onSaveCurrentBuild} />
      )}
      {aiBuildEnabled && !usesBattlePlanner && buildPlayer && onSaveCurrentBuild && (
        <div className="build-save-current">
          <button type="button" className="btn secondary" disabled={busy} onClick={() => setAIPokemon(pokemon.id)}>
            <Icon name="spark" size={16} /> Rotom AI
          </button>
          {aiPokemon === pokemon.id && <AskBuildAI key={pokemon.id} pokemon={pokemon} player={buildPlayer}
            busy={busy} onClose={() => setAIPokemon(null)} onSave={onSaveCurrentBuild} onAskGemini={onAskGemini} />}
        </div>
      )}
      {!advice.builds.length ? (
        <p className="muted small build-empty">There is no standard build for {speciesLabel(pokemon.species)}: its moves do not add up to an attacker or a wall.</p>
      ) : (
        <div className="build-list">
          {advice.note && <p className="muted small build-note">{advice.note}</p>}
          {advice.builds.map((b) => (
            <section key={b.id} className="build-card" aria-label={b.name}>
              <header>
                <div>
                  <strong>{b.name}</strong>
                  <small>
                    {b.source}
                    {b.form !== speciesLabel(pokemon.species) && advice.builds.some((x) => x.form !== b.form) && ` · ${b.form}`}
                  </small>
                </div>
                <span className={`build-grade grade-${b.fit.grade.split(" ")[0].toLowerCase()}`} title={`${b.fit.score} / 100`}>{b.fit.grade}</span>
              </header>
              {b.note && <p className="build-blurb">{b.note}</p>}
              <dl className="build-facts">
                <div><dt>Nature</dt><dd>{b.natures.join(" or ") || "Any"}</dd></div>
                <div><dt>EVs</dt><dd>{evText(b.evs)}</dd></div>
                <div><dt>Ability</dt><dd>{b.ability || "Any"}</dd></div>
                <div><dt>Held item</dt><dd className="build-item">{b.item && <ItemIcon id={b.item} size={18} />} {ITEMS[b.item]?.name || "None"}</dd></div>
              </dl>
              <ul className="build-moves" aria-label="Suggested moves">
                {b.moves.map((id) => {
                  const m = catalog.moves[id];
                  const known = (pokemon.moves || []).some((x) => (typeof x === "string" ? x : x.id) === id);
                  return (
                    <li key={id} className={`type ${m.type.toLowerCase()}${known ? " known" : ""}`} title={known ? "Already known" : m.category}>
                      {known && <Icon name="check" size={12} />} {b.labels?.[id] || m.name}
                    </li>
                  );
                })}
              </ul>
              {!!b.alternatives?.length && <p className="build-alternatives">Also good: {b.alternatives.map((id) => b.labels?.[id] || moveName(id)).join(", ")}</p>}
              <ul className="build-reasons" aria-label="How your Pokémon fits">
                {b.fit.reasons.map((r, i) => (
                  <li key={i} className={r.ok ? "ok" : "no"}>
                    <Icon name={r.ok ? "check" : "close"} size={13} /> {r.text}
                  </li>
                ))}
                {b.fit.extras.map((t, i) => (
                  <li key={`x${i}`} className="tip"><Icon name="info" size={13} /> {t}</li>
                ))}
              </ul>
            </section>
          ))}
          {advice.builds.some((b) => b.source !== "Suggested") && <p className="muted small build-note">{SETS_CREDIT}'s Gen 4 sets, shown with the moves and items this game has.</p>}
        </div>
      )}
    </details>
  );
}
