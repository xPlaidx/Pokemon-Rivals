import React, { useRef, useState } from "react";
import { frontierGoals } from "../shared/frontier-goals.js";
import { Icon } from "./art";
import { TowerArt } from "./FrontierBanner";
import { FactoryArt, HallArt } from "./FactoryHall";
import { AppSelect, BackButton } from "./ui";
import { FrontierBalance, ReceiptTransfer, receiptOrigin, useConfirmedReceipt } from "./ConfirmedFeedback";
import "./frontier-goals.css";

const facilityArt = { "Battle Tower": TowerArt, "Battle Factory": FactoryArt, "Battle Hall": HallArt };
const totalBP = goals => goals.reduce((total, goal) => total + goal.bp, 0);

export default function FrontierGoals({ player, onOpen, compact = false }) {
  const goals = frontierGoals(player);
  const ready = goals.filter(goal => goal.ready);
  const claimed = goals.filter(goal => goal.claimed).length;
  if (compact) return <button type="button" className="panel frontier-shortcut frontier-goals-tile" onClick={onOpen}>
    <strong>Goals &amp;<br/>Achievements</strong>
    <span className="frontier-shortcut-tag">{ready.length ? `${totalBP(ready)} BP ready` : `${claimed}/${goals.length} claimed`}</span>
  </button>;
  return (
    <button type="button" className="panel expedition-region frontier-facility frontier-goals" onClick={onOpen}>
      <TowerArt />
      <span className="region-card-shade" />
      <span className="frontier-facility-content">
        <span className="frontier-facility-heading">
          <Icon name="star" size={20} className="frontier-goals-mark" />
          <span className="frontier-facility-title">Goals &amp; Achievements</span>
          <Icon name="chevron" size={20} className="frontier-facility-chevron" />
        </span>
        <span className="frontier-goals-meta">
          {ready.length > 0 && <span className="frontier-facility-cost">{totalBP(ready)} BP ready</span>}
          <span>{claimed}/{goals.length} claimed</span>
        </span>
      </span>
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
  const [claiming, setClaiming] = useState(false);
  const claimingRef = useRef(false);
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
  const [receipt, confirm] = useConfirmedReceipt();
  const claim = async event => {
    if (!ready.length || busy || claimingRef.current) return;
    claimingRef.current = true;
    setClaiming(true);
    const from = receiptOrigin(event.currentTarget);
    try {
      const result = await onClaim(ready.map(goal => goal.id));
      if (result?.ok && result.bp > 0) confirm({ bp: result.bp, from, balance: result.balance });
      if (result?.ok) setNotice(result.bp ? `Claimed ${result.bp} BP.` : "Already claimed.");
    } finally {
      claimingRef.current = false;
      setClaiming(false);
    }
  };
  return (
    <section className="frontier-rewards" aria-labelledby="frontier-rewards-title">
      <header className="subpage-heading">
        <BackButton label="Back to Battle Frontier" onClick={onBack} />
        <h1 className="page-title" id="frontier-rewards-title"><Icon name="star" size={23} /> Frontier Rewards</h1>
        <span className={`status-chip frontier-facility-bp${receipt ? " receipt-anchor" : ""}`} aria-label={`${balance} Battle Points`}>
          <FrontierBalance balance={balance} receipt={receipt} />
          {receipt && <ReceiptTransfer key={receipt.key} from={receipt.from} variant="frontier">+{receipt.bp} BP</ReceiptTransfer>}
        </span>
      </header>
      <div className="panel frontier-card frontier-rewards-summary">
        <TowerArt />
        <div className="frontier-rewards-balance">
          <span className="frontier-rewards-emblem"><Icon name="shield" size={22} /></span>
          <div><strong>{bp ? `${bp} BP ready` : notice ? "Rewards collected" : "No BP ready"}</strong>
            <small>{ready.length ? `${ready.length} rewards to claim` : `${claimed.length} of ${goals.length} achievements claimed`}</small></div>
        </div>
        {bp > 0 && <button type="button" className="btn primary frontier-goals-claim" disabled={busy || claiming} aria-busy={claiming || undefined} onClick={claim}>{claiming ? "Claiming…" : `Claim ${bp} BP`}</button>}
        {notice && <p className="frontier-goals-notice" role="status"><Icon name="check" size={16} />{notice}</p>}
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
      {sections.map(section => {
        const Art = facilityArt[section] || TowerArt;
        return (
          <section className="panel frontier-rewards-list" aria-label={section} key={section}>
            <header className="frontier-card frontier-rewards-list-heading">
              <Art />
              <h3>{section}</h3>
            </header>
            <ul>{rows(section).map(goal => (
              <li key={goal.id} className="frontier-goal-row" data-ready={goal.ready}>
                <div><strong>{goal.title}</strong><small>{goal.detail}</small></div>
                <div className="frontier-goal-reward">
                  <strong>{goal.claimed ? "" : "+"}{goal.bp} BP</strong>
                  <small>{goal.claimed && <Icon name="check" size={13} />}{goal.claimed ? "Claimed" : goal.ready ? "Ready" : `${goal.progress}/${goal.target}`}</small>
                </div>
                {!goal.ready && !goal.claimed && <progress value={goal.progress} max={goal.target} aria-label={`${section}: ${goal.title} progress`} />}
              </li>
            ))}</ul>
          </section>
        );
      })}
    </section>
  );
}
