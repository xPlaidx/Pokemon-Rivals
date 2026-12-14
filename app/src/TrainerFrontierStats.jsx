import React from "react";
import { BP_DAILY_CAP, towerOpen } from "../shared/battle-tower.js";
import { frontierGoals } from "../shared/frontier-goals.js";
import { frontierBestWins, frontierCareerWins, frontierFacilityRecord } from "../shared/frontier-records.js";
import { gameDay } from "../shared/reset-clock.js";
import { Icon } from "./art";
import "./trainer-frontier-stats.css";

const facilities = [
  ["tower", "Battle Tower"],
  ["factory", "Battle Factory"],
  ["hall", "Battle Hall"],
];
const fmt = n => (n || 0).toLocaleString();

export default function TrainerFrontierStats({ player, now = Date.now() }) {
  if (!towerOpen(player)) return null;
  const t = player.tower;
  const goals = frontierGoals(player);
  const claimed = goals.filter(goal => goal.claimed).length;
  const today = t?.daily?.day === gameDay(now) ? t.daily.bp : 0;
  const records = facilities.map(([key, name]) => ({
    key, name, best: frontierBestWins(frontierFacilityRecord(player,key)), wins: frontierCareerWins(player,key),
    symbols: frontierFacilityRecord(player,key)?.symbols,
  }));
  const symbolsEarned = records.reduce((n, row) => n + Number(Boolean(row.symbols?.silver || row.symbols?.gold)) + Number(Boolean(row.symbols?.gold)), 0);
  return (
    <details className="trainer-collapsible trainer-frontier-stats">
      <summary><span><Icon name="battle" size={16} /> Battle Frontier</span><small>{symbolsEarned}/6 Symbols</small></summary>
      <section className="trainer-frontier-body" aria-label="Battle Frontier stats">
        <dl className="trainer-frontier-overview">
          <div><dt>BP balance</dt><dd>{fmt(t?.bp)} BP</dd></div>
          <div><dt>Battle BP today</dt><dd>{player.simulated ? "No daily cap" : `${fmt(today)} / ${BP_DAILY_CAP}`}</dd></div>
          <div><dt>Recorded wins</dt><dd>{fmt(records.reduce((n, row) => n + row.wins, 0))}</dd></div>
          <div><dt>Goals claimed</dt><dd>{claimed} / {goals.length}</dd></div>
        </dl>
        <ul className="trainer-frontier-facilities" aria-label="Facility records">
          {records.map(({key,name,best,wins,symbols}) => {
            const silver = !!(symbols?.silver || symbols?.gold), gold = !!symbols?.gold;
            return <li key={key} aria-label={name}>
              <header><strong>{name}</strong><span className="trainer-frontier-symbols" aria-label="Earned Symbols">
                {silver && <span className="trainer-frontier-symbol silver"><Icon name="star" size={12} /> Silver</span>}
                {gold && <span className="trainer-frontier-symbol gold"><Icon name="star" size={12} /> Gold</span>}
                {!silver && <small>No Symbols yet</small>}
              </span></header>
              <dl>
                <div><dt>Best streak</dt><dd>{fmt(best)}</dd></div>
                <div><dt>Recorded wins</dt><dd>{fmt(wins)}</dd></div>
              </dl>
            </li>;
          })}
        </ul>
      </section>
    </details>
  );
}
