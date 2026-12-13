import React, { useId, useState } from "react";
import { frontierGoals } from "../shared/frontier-goals.js";
import { Icon } from "./art";
import "./frontier-goals.css";

export default function FrontierGoals({ player, busy, onClaim }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState("next");
  const [notice, setNotice] = useState("");
  const goals = frontierGoals(player);
  const ready = goals.filter(goal => goal.ready);
  const completed = goals.filter(goal => goal.claimed);
  const pending = goals.filter(goal => !goal.claimed);
  const visible = stage === "next" ? pending : stage === "all" ? pending : pending.filter(goal => goal.stage === stage);
  const sections = [...new Set(visible.map(goal => goal.section))];
  const rows = section => {
    const list = visible.filter(goal => goal.section === section);
    if (stage !== "next") return list;
    return list.sort((a,b) => Number(b.ready) - Number(a.ready) ||
      (a.ready && b.ready ? a.target - b.target :
        Number(a.progress === 0) - Number(b.progress === 0) ||
        b.progress / b.target - a.progress / a.target || a.target - b.target)).slice(0,2);
  };
  const bp = ready.reduce((total, goal) => total + goal.bp, 0);
  const claim = async () => {
    if (!ready.length || busy || !onClaim) return;
    const result = await onClaim(ready.map(goal => goal.id));
    if (result?.ok) setNotice(result.bp ? `Claimed ${result.bp} BP.` : "Already claimed.");
  };
  return (
    <section className="panel frontier-goals" aria-label="Frontier goals">
      <button type="button" className="btn ghost frontier-goals-toggle" aria-expanded={open}
        aria-controls={id} onClick={() => setOpen(value => !value)}>
        <Icon name="star" size={17} />
        <strong>Goals &amp; Achievements</strong>
        <span className={bp ? "frontier-goals-ready" : ""}>{bp ? `${bp} BP ready` : `${completed.length}/${goals.length}`}</span>
        <Icon name={open ? "down" : "chevron"} size={14} />
      </button>
      <div id={id} hidden={!open} className="frontier-goals-body">
        <p>One-time BP rewards. They don’t count toward your daily battle BP limit.</p>
        {bp > 0 && <button type="button" className="btn primary frontier-goals-claim" disabled={busy} onClick={claim}>Claim {bp} BP</button>}
        {notice && <p className="frontier-goals-notice" role="status">{notice}</p>}
        <label className="frontier-goals-filter">
          <span>Show</span>
          <select aria-label="Goal time horizon" value={stage} onChange={event => setStage(event.target.value)}>
            <option value="next">Next up</option>
            <option value="quick">Quick wins</option>
            <option value="progress">Mid-term</option>
            <option value="long">Long haul</option>
            <option value="all">All goals</option>
          </select>
        </label>
        {!sections.length && <p>No unclaimed goals in this view.</p>}
        {sections.map(section => (
          <section aria-label={section} key={section}>
            <h4>{section}</h4>
            <ul>{rows(section).map(goal => (
              <li key={goal.id} className="frontier-goal-row" data-ready={goal.ready}>
                <div><strong>{goal.title}</strong><small>{goal.detail}</small></div>
                <div className="frontier-goal-reward"><strong>+{goal.bp} BP</strong><small>{goal.ready ? "Ready" : `${goal.progress}/${goal.target}`}</small></div>
                {!goal.ready && <progress value={goal.progress} max={goal.target} aria-label={`${section}: ${goal.title} progress`} />}
              </li>
            ))}</ul>
          </section>
        ))}
        {completed.length > 0 && <details className="frontier-goals-completed">
          <summary>Claimed · {completed.length}</summary>
          <ul>{completed.map(goal => <li className="frontier-goal-row" key={goal.id}>
            <div><strong>{goal.title}</strong><small>{goal.section}</small></div>
            <span className="frontier-goal-reward"><Icon name="check" size={14} /> {goal.bp} BP</span>
          </li>)}</ul>
        </details>}
      </div>
    </section>
  );
}
