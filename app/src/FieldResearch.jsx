// Species research (on a Pokédex entry), area mastery (on a location) and their summary on Goals.
import React from "react";
import { Icon } from "./art";
import { speciesLabel } from "../shared/game-data.js";
import {
  speciesResearch, allSpeciesResearch, completedSpeciesResearch, areaMastery, allAreaMastery, masteredAreas,
  SPECIES_POINTS, SPECIES_TOP_LEVEL, SPECIES_RANK_REWARDS, MASTERY_REWARDS, MASTERY_TIERS, MASTERY_ENCOUNTERS,
} from "../shared/field-research.js";
import "./field-research.css";

const money = (n) => `₽${n.toLocaleString("en-US")}`;
const prize = ({ money: m, candy, research }) => [money(m), candy && `${candy} Family Candy`, research && `${research} research`].filter(Boolean).join(" · ");

function Ring({ value, max, label }) {
  const r = 22,
    length = 2 * Math.PI * r;
  return (
    <svg className="field-ring" viewBox="0 0 52 52" role="img" aria-label={label}>
      <circle className="field-ring-track" cx="26" cy="26" r={r} />
      <circle className="field-ring-fill" cx="26" cy="26" r={r} strokeDasharray={`${(length * Math.min(value, max)) / max} ${length}`} transform="rotate(-90 26 26)" />
      <text x="26" y="31" textAnchor="middle">{value}</text>
    </svg>
  );
}

export function SpeciesResearchPanel({ player, species, onClaim, busy }) {
  const v = speciesResearch(player, species);
  if (!v) return null;
  const done = v.rank >= v.ranks;
  const needsLevel = !done && v.rank === v.ranks - 1 && v.points >= v.next && !v.raised;
  return (
    <section className="field-research" aria-label="Species research">
      <div className="field-head">
        <Ring value={v.rank} max={v.ranks} label={`Research rank ${v.rank} of ${v.ranks}`} />
        <div>
          <h3>{speciesLabel(v.family)} family research</h3>
          <p>
            {done ? "Research complete." : needsLevel ? `Raise one of the family to Lv. ${SPECIES_TOP_LEVEL} to finish.` : `${v.points} of ${v.next} points to rank ${v.rank + 1}.`}
          </p>
        </div>
      </div>
      {!done && <progress value={Math.min(v.points, v.next)} max={v.next} aria-label="Research points" />}
      <p className="small muted">
        Caught {v.caught} · Hatched {v.hatched} · Defeated {v.defeated}
        {v.shiny ? " · Shiny owned" : ""}
      </p>
      <p className="small muted">
        Catch or hatch {SPECIES_POINTS.caught} points, defeat {SPECIES_POINTS.defeated}, owning a shiny {SPECIES_POINTS.shiny} once. Rank {v.ranks} also needs Lv. {SPECIES_TOP_LEVEL}.
        {!done && ` Next reward: ${prize(SPECIES_RANK_REWARDS[v.rank])}.`}
      </p>
      {v.ready > 0 && onClaim && (
        <button className="btn primary" disabled={busy} onClick={() => onClaim(v.family)}>
          Claim {v.ready > 1 ? `${v.ready} rewards` : "reward"}
        </button>
      )}
    </section>
  );
}

export function AreaMasteryPanel({ player, areaId, onClaim, busy }) {
  const v = areaMastery(player, areaId);
  if (!v) return null;
  const tier = Math.min(v.claimed + v.ready, MASTERY_TIERS.length);
  return (
    <section className="panel field-research" aria-label="Area mastery">
      <div className="field-head">
        <h3>Area mastery</h3>
        <strong>{v.percent}%</strong>
      </div>
      <progress value={v.percent} max={100} aria-label="Area mastery" />
      <p className="small muted">
        Needs both. Pokémon caught {v.have}/{v.total} · Encounters {Math.min(v.encounters, MASTERY_ENCOUNTERS)}/{MASTERY_ENCOUNTERS}
        {tier < MASTERY_TIERS.length && ` · At ${MASTERY_TIERS[tier]}%: ${prize(MASTERY_REWARDS[tier])}`}
      </p>
      {v.ready > 0 && onClaim && (
        <button className="btn primary" disabled={busy} onClick={() => onClaim(v.id)}>
          Claim {v.ready > 1 ? `${v.ready} rewards` : "reward"}
        </button>
      )}
    </section>
  );
}

export function FieldResearchSummary({ player, onSpecies, onAreas, busy }) {
  const species = allSpeciesResearch(player),
    areas = allAreaMastery(player);
  const ready = (list) => list.reduce((n, v) => n + v.ready, 0);
  const row = (title, text, count, claim) => (
    <article className="panel field-summary" id={title === "Species research" ? "goal-species-research" : "goal-area-mastery"}>
      <div>
        <h3>{title}</h3>
        <p className="small muted">{text}</p>
      </div>
      {count > 0 && (
        <button className="btn primary" disabled={busy} onClick={claim}>
          Claim ({count})
        </button>
      )}
    </article>
  );
  return (
    <>
      <h2 className="goals-section">Species and areas</h2>
      {row(
        "Species research",
        `${completedSpeciesResearch(player)} families complete · ${species.filter((v) => v.points > 0).length} under study. Open a Pokédex entry to see one.`,
        ready(species),
        onSpecies,
      )}
      {row("Area mastery", `${masteredAreas(player)} of ${areas.length} areas mastered. Open a location to see its progress.`, ready(areas), onAreas)}
    </>
  );
}
