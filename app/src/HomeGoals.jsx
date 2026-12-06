import React, { useLayoutEffect, useMemo, useRef } from "react";
import { allSpeciesResearch, allAreaMastery, MASTERY_TIERS, SPECIES_RANK_POINTS } from "../shared/field-research.js";
import { speciesLabel } from "../shared/game-data.js";
import { chainViews } from "../shared/research-quests.js";
import { areaQuestList } from "./AreaQuests";
import { Icon } from "./art";
import QuestArt from "./QuestArt";
import { advanceHomeGoals } from "./home-goal-selection.js";
import { draftOf } from "./view-cache.js";

// Remember just the last Home visit for this trainer, across navigating to battles or other tabs.
let lastHomeGoals;
export default function HomeGoals({ player, onOpen }) {
  const owner = player.trainerId ?? player.name ?? player;
  const candidates = useMemo(() => {
    const p = draftOf(player);
    return [
      ...chainViews(p),
      ...areaQuestList(p, undefined, { skipTickets: true }).quests,
      ...allSpeciesResearch(p).filter(v => v.ready > 0 || v.rank < v.ranks).map(v => ({
        id: "species-research", rowKey: `species:${v.family}`,
        title: `${speciesLabel(v.family)} research`,
        text: v.ready ? "Claim your research rewards" : `Reach ${v.next} research points`,
        value: v.points, target: v.ready ? SPECIES_RANK_POINTS[v.claimed] : v.next, ready: v.ready > 0,
      })),
      ...allAreaMastery(p).filter(v => v.ready > 0 || v.tier < MASTERY_TIERS.length).map(v => ({
        id: "area-mastery", rowKey: `mastery:${v.id}`, title: `${v.name} mastery`,
        text: v.ready ? "Claim your mastery rewards" : "Explore and catch Pokémon",
        value: v.percent, target: MASTERY_TIERS[v.ready ? v.claimed : v.tier], ready: v.ready > 0,
      })),
    ];
  }, [player]);
  const visit = useRef(null);
  const selection = useMemo(() => {
    const previous = lastHomeGoals?.owner === owner ? lastHomeGoals.selection : null;
    return advanceHomeGoals(previous, candidates, { visit: visit.current !== owner });
  }, [candidates, owner]);
  useLayoutEffect(() => {
    visit.current = owner;
    lastHomeGoals = { owner, selection };
  }, [owner, selection]);
  const { rows, readyCount } = selection;
  return (
    <section className="panel home-party-card home-activity-card home-goals" aria-label="Goals">
      <button type="button" className="home-card-label" aria-label="Open goals" onClick={() => onOpen()}>
        <Icon name="check" size={20} />
        Goals
        <span className="home-goals-trailing">
          {readyCount > 0 && (
            <span className="journal-ready" role="status" aria-label={`${readyCount} ready`}>
              <span className="card-new-dot" aria-hidden="true" />
            </span>
          )}
          <Icon className="home-disclosure" name="chevron" size={16} />
        </span>
      </button>
      <span className="home-goals-list">
        {rows.map((c) => (
          <button type="button" className="home-goal-row" key={c.rowKey || c.id} data-ready={c.ready} onClick={() => onOpen(c.id)} aria-label={`${c.title}: ${c.text}`}>
            <span className="home-goal-art">
              <QuestArt id={c.id} seed={c.rowKey} size={48} pad={7} />
            </span>
            <span className="home-goal-text">
              <strong>{c.title}</strong>
              <small>{c.text}</small>
              <span className="home-goal-bar">
                <i style={{ width: `${Math.min(100, Math.round((100 * Math.min(c.value, c.target)) / c.target))}%` }} />
              </span>
            </span>
            <b className="home-goal-count">
              {c.ready ? "Ready" : `${Math.min(c.value, c.target)}/${c.target}`}
            </b>
          </button>
        ))}
        {!rows.length && <span className="home-goals-empty">You’re caught up</span>}
      </span>
    </section>
  );
}
