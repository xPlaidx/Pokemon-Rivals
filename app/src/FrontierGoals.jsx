import React, { useState } from "react";
import { frontierGoals } from "../shared/frontier-goals.js";
import { Icon } from "./art";
import { AppSelect, BackButton } from "./ui";
import "./frontier-goals.css";

const totalBP = goals => goals.reduce((total, goal) => total + goal.bp, 0);

export default function FrontierGoals({ player, onOpen }) {
  const goals = frontierGoals(player);
  const ready = goals.filter(goal => goal.ready);
  const claimed = goals.filter(goal => goal.claimed).length;
  return (
    <button type="button" className="panel frontier-goals" onClick={onOpen}>
      <Icon name="star" size={22} />
      <span className="frontier-goals-copy">
        <strong>Goals &amp; Achievements</strong>
        <small>View Frontier rewards</small>
      </span>
      <span className={ready.length ? "frontier-goals-ready" : "frontier-goals-count"}>
        {ready.length ? `${totalBP(ready)} BP ready` : `${claimed}/${goals.length} claimed`}
      </span>
      <Icon name="chevron" size={16} />
    </button>
  );
}

export function FrontierRewardsPage({ player, busy, onBack, onClaim }) {
  const goals = frontierGoals(player);
  const ready = goals.filter(goal => goal.ready);
  const claimed = goals.filter(goal => goal.claimed);
  const bp = totalBP(ready);
  const balance = player.tower?.bp || 0;
  const [filter, setFilter] = useState(() => ready.length ? "ready" : "next");
  const [notice, setNotice] = useState("");
  const visible = goals.filter(goal =>
    filter === "claimed" ? goal.claimed :
    filter === "ready" ? goal.ready :
    filter === "next" ? !goal.ready && !goal.claimed :
    !goal.claimed && (filter === "all" || goal.stage === filter)
  );
  const sections = [...new Set(visible.map(goal => goal.section))];
  const rows = section => {
    const list = visible.filter(goal => goal.section === section);
    if (filter !== "next") return list;
    return list.sort((a, b) => b.progress / b.target - a.progress / a.target || a.target - b.target).slice(0, 2);
  };
  const claim = async () => {
    if (!ready.length || busy) return;
    const result = await onClaim(ready.map(goal => goal.id));
    if (result?.ok) setNotice(result.bp ? `Claimed ${result.bp} BP.` : "Already claimed.");
  };
  return (
    <section className="frontier-rewards" aria-labelledby="frontier-rewards-title">
      <header className="subpage-heading">
        <BackButton label="Back to Battle Frontier" onClick={onBack} />
        <h1 className="page-title" id="frontier-rewards-title">Frontier Rewards</h1>
        <span className="status-chip frontier-facility-bp" aria-label={`${balance} Battle Points`}>{balance} BP</span>
      </header>
      <div className="panel frontier-rewards-summary">
        <div className="frontier-rewards-balance">
          <Icon name="star" size={24} />
          <div><strong>{bp} BP ready</strong><small>{ready.length} to claim · {claimed.length}/{goals.length} claimed</small></div>
        </div>
        {bp > 0 && <button type="button" className="btn primary frontier-goals-claim" disabled={busy} onClick={claim}>Claim {bp} BP</button>}
        {notice && <p className="frontier-goals-notice" role="status">{notice}</p>}
        <p>Achievement rewards don’t count toward your daily battle BP limit.</p>
      </div>
      <div className="frontier-goals-filter">
        <h2>Achievements</h2>
        <AppSelect label="Show achievements" hideLabel fitContent value={filter} onChange={event => setFilter(event.target.value)}>
          <option value="ready">Ready to claim</option>
          <option value="next">Next up</option>
          <option value="quick">Quick wins</option>
          <option value="progress">Mid-term</option>
          <option value="long">Long haul</option>
          <option value="all">All unclaimed</option>
          <option value="claimed">Claimed</option>
        </AppSelect>
      </div>
      {!sections.length && <p className="muted frontier-rewards-empty">
        {filter === "ready" ? "No rewards ready to claim. Choose Next up to see goals in progress." :
          filter === "claimed" ? "You haven’t claimed any achievements yet." : "No unclaimed goals in this view."}
      </p>}
      {sections.map(section => (
        <section className="panel frontier-rewards-list" aria-label={section} key={section}>
          <h3>{section}</h3>
          <ul>{rows(section).map(goal => (
            <li key={goal.id} className="frontier-goal-row" data-ready={goal.ready}>
              <div><strong>{goal.title}</strong><small>{goal.detail}</small></div>
              <div className="frontier-goal-reward">
                <strong>{goal.claimed ? "" : "+"}{goal.bp} BP</strong>
                <small>{goal.claimed ? "Claimed" : goal.ready ? "Ready" : `${goal.progress}/${goal.target}`}</small>
              </div>
              {!goal.ready && !goal.claimed && <progress value={goal.progress} max={goal.target} aria-label={`${section}: ${goal.title} progress`} />}
            </li>
          ))}</ul>
        </section>
      ))}
    </section>
  );
}
