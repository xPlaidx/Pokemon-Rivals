import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Icon, Sprite, TrainerPic } from "./art";
import { ItemIcon } from "./item-art";
import { ITEMS } from "../shared/items.js";
import { speciesLabel } from "../shared/game-data.js";
import {
  towerOf, towerOpen, towerFreeToday, towerEntryProblem, towerNext, towerRound, shopLeft, bpLeftToday, TOWER_SHOP, TOWER_TICKETS,
  TOWER_TEAM_SIZE, BATTLES_PER_ROUND, BRAIN_BATTLES,
} from "../shared/battle-tower.js";

const SYMBOLS = [["silver", "Silver Symbol", 35], ["gold", "Gold Symbol", 70]];

// The Battle Frontier card on the Battle tab: the Tower streak, Battle Points and the BP shop.
export default function BattleFrontier({ player: p, busy, onStart, onNext, onLeave, onBuy }) {
  const [picking, setPicking] = useState(false);
  const [shop, setShop] = useState(false);
  if (!p || !towerOpen(p)) return null;
  const t = towerOf({ ...p, tower: p.tower });
  const run = t.run;
  const next = run ? towerNext(run) : null;
  const free = towerFreeToday(p);
  return (
    <section className="panel frontier-card" aria-label="Battle Frontier">
      <div className="panel-heading">
        <h3>Battle Frontier</h3>
        <span className="status-chip frontier-bp" title="Battle Points">{t.bp || 0} BP</span>
      </div>
      <div className="frontier-body">
        <div className="frontier-stats">
          <span><small>Best streak</small><strong>{t.best || 0}</strong></span>
          <span><small>Today</small><strong>{p.simulated || free ? "Free run" : `${TOWER_TICKETS} tickets`}</strong></span>
          <span className="frontier-symbols">
            {SYMBOLS.map(([id, name]) => (
              <i key={id} className={`frontier-symbol ${id}${t.symbols?.[id] ? " earned" : ""}`} title={t.symbols?.[id] ? name : `${name}: beat Anabel`} aria-label={`${name}${t.symbols?.[id] ? " earned" : " not earned"}`} />
            ))}
          </span>
        </div>
        {run ? (
          <div className="frontier-run">
            <p>
              <strong>Battle Tower streak: {run.wins} win{run.wins === 1 ? "" : "s"}</strong>
              <small>Round {next.round}, battle {next.inRound} of {BATTLES_PER_ROUND}{BRAIN_BATTLES[next.battle] ? " · Frontier Brain" : ""}</small>
            </p>
            <ul className="frontier-team" aria-label="Your Tower team">
              {run.team.map((m) => {
                const c = p.party.find((x) => x.id === m.id);
                const hp = m.state ? Math.max(0, Math.round((m.state.hp / Math.max(1, m.state.maxhp || 1)) * 100)) : 100;
                return c ? (
                  <li key={m.id} className={m.state && m.state.hp <= 0 ? "down" : ""}>
                    <Sprite species={c.species} shiny={c.shiny} size={40} />
                    <span className="frontier-hp" aria-hidden="true"><i style={{ width: m.state ? (m.state.hp <= 0 ? "0%" : `${Math.min(100, hp)}%`) : "100%" }} /></span>
                  </li>
                ) : null;
              })}
            </ul>
            <div className="frontier-actions">
              <button type="button" className="btn primary" disabled={busy || run.team.every((m) => m.state && m.state.hp <= 0)} onClick={onNext}>Next battle</button>
              <button type="button" className="btn secondary" disabled={busy} onClick={onLeave}>Retire</button>
            </div>
          </div>
        ) : (
          <>
            <p className="muted small">Win 7 battles in a row at Lv. 50 with three of your Pokémon. Your team keeps its HP and PP between battles until a round is done. Earn Battle Points for the shop.</p>
            <div className="frontier-actions">
              <button type="button" className="btn primary" disabled={busy} onClick={() => setPicking(true)}>Enter the Tower</button>
              <button type="button" className="btn secondary" onClick={() => setShop(true)}><Icon name="bag" size={16} /> BP shop</button>
            </div>
          </>
        )}
        {run && (
          <div className="frontier-actions frontier-shop-row">
            <button type="button" className="btn ghost" onClick={() => setShop(true)}><Icon name="bag" size={16} /> BP shop</button>
          </div>
        )}
      </div>
      {picking && <TowerSetup player={p} busy={busy} onClose={() => setPicking(false)} onConfirm={(ids) => { setPicking(false); onStart(ids); }} />}
      {shop && <TowerShop player={p} busy={busy} onClose={() => setShop(false)} onBuy={onBuy} />}
    </section>
  );
}

function TowerSetup({ player: p, busy, onClose, onConfirm }) {
  const [picked, setPicked] = useState([]);
  const [q, setQ] = useState("");
  const list = useMemo(
    () =>
      [...(p.party || [])]
        .filter((c) => !q || `${c.nickname || ""} ${speciesLabel(c.species)}`.toLowerCase().includes(q.toLowerCase()))
        .sort((a, b) => (picked.includes(b.id) ? 1 : 0) - (picked.includes(a.id) ? 1 : 0) || b.level - a.level),
    [p.party, q, picked],
  );
  const toggle = (id) => setPicked((now) => (now.includes(id) ? now.filter((x) => x !== id) : now.length < TOWER_TEAM_SIZE ? [...now, id] : now));
  const problem = picked.length === TOWER_TEAM_SIZE ? towerEntryProblem(p, picked) : `Choose ${TOWER_TEAM_SIZE} Pokémon (${picked.length} chosen).`;
  return createPortal(
    <div className="catch-summary-backdrop" onClick={onClose}>
      <div className="panel catch-summary battle-setup" role="dialog" aria-modal="true" aria-label="Enter the Battle Tower" onClick={(e) => e.stopPropagation()}>
        <div className="catch-summary-heading">
          <span className="eyebrow">BATTLE TOWER</span>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        <h2>Pick your team</h2>
        <p className="muted small">Three Pokémon, all at Lv. 50. No two of the same species or holding the same item. No Bag items. Each Pokémon keeps its HP and PP from battle to battle.</p>
        <input className="frontier-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your Pokémon" aria-label="Search your Pokémon" />
        <ul className="battle-setup-list" role="group" aria-label="Your Pokémon">
          {list.slice(0, 60).map((c) => {
            const at = picked.indexOf(c.id);
            return (
              <li key={c.id}>
                <button type="button" className={`battle-setup-pick${at >= 0 ? " picked" : ""}`} aria-pressed={at >= 0} disabled={at < 0 && picked.length >= TOWER_TEAM_SIZE} onClick={() => toggle(c.id)}>
                  <span className="battle-setup-order" aria-hidden="true">{at >= 0 ? at + 1 : ""}</span>
                  <Sprite species={c.species} shiny={c.shiny} size={44} />
                  <span className="battle-setup-name">
                    <strong>{c.nickname || speciesLabel(c.species)}</strong>
                    <small>Lv. {c.level} → 50{c.heldItem ? ` · ${ITEMS[c.heldItem]?.name || c.heldItem}` : ""}</small>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {problem && <p className="small frontier-problem" role="status">{problem}</p>}
        <button type="button" className="btn primary" disabled={busy || !!problem} onClick={() => onConfirm(picked)}>
          Start {towerFreeToday(p) || p.simulated ? "(free run)" : `(${TOWER_TICKETS} tickets)`}
        </button>
      </div>
    </div>,
    document.body,
  );
}

function TowerShop({ player: p, busy, onClose, onBuy }) {
  const t = towerOf({ ...p, tower: p.tower });
  const left = bpLeftToday(p);
  return createPortal(
    <div className="catch-summary-backdrop" onClick={onClose}>
      <div className="panel catch-summary battle-setup frontier-shop" role="dialog" aria-modal="true" aria-label="Battle Points shop" onClick={(e) => e.stopPropagation()}>
        <div className="catch-summary-heading">
          <span className="eyebrow">BP SHOP</span>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        <h2>{t.bp || 0} Battle Points</h2>
        <p className="muted small">Win Battle Tower battles to earn Battle Points: 1 for each win, 4 for finishing a round and 10 for beating the Frontier Brain. You can earn {left} more today.</p>
        <ul className="frontier-shop-list">
          {Object.entries(TOWER_SHOP).map(([id, e]) => {
            const remaining = shopLeft(p, id);
            const short = (t.bp || 0) < e.bp;
            return (
              <li key={id}>
                <ItemIcon id={id} size={32} />
                <span>
                  <strong>{ITEMS[id]?.name || id}</strong>
                  <small>{p.items?.[id] ? `You have ${p.items[id]}` : "None yet"}{Number.isFinite(remaining) ? ` · ${remaining} left this week` : ""}</small>
                </span>
                <button type="button" className="btn secondary" disabled={busy || short || remaining < 1} onClick={() => onBuy(id)}>{e.bp} BP</button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>,
    document.body,
  );
}

// Shown after each Tower battle instead of the usual rewards card.
export function TowerResult({ result, trainer, busy, onNext, onDone }) {
  if (!result) return null;
  return (
    <section className="panel battle-rewards-card frontier-result" aria-label="Battle Tower result">
      <header className="rewards-hero">
        {trainer?.pic ? <TrainerPic pic={trainer.pic} size={56} className="rewards-trainer-pic" /> : <span className="rewards-badge"><Icon name="check" size={22} /></span>}
        <div>
          <h3>{result.lost ? "Streak over" : result.roundDone ? `Round ${towerRound(result.wins - 1)} complete!` : `Battle ${result.battle} won!`}</h3>
          <small>
            {result.lost
              ? `You won ${result.wins} in a row. Best streak: ${result.best}.`
              : result.symbol
                ? `You beat the Frontier Brain and earned the ${result.symbol === "gold" ? "Gold" : "Silver"} Symbol!`
                : `${result.wins} win${result.wins === 1 ? "" : "s"} in a row.`}
          </small>
        </div>
      </header>
      {!result.lost && (
        <ul className="rewards-chips">
          <li><span className="reward-chip-text">+{result.bp} Battle Point{result.bp === 1 ? "" : "s"}</span></li>
          {result.roundDone && <li><span className="reward-chip-text">Team fully restored</span></li>}
        </ul>
      )}
      <div className="frontier-actions">
        {!result.lost && <button type="button" className="btn primary" disabled={busy} onClick={onNext}>Next battle</button>}
        <button type="button" className={`btn ${result.lost ? "primary" : "secondary"}`} disabled={busy} onClick={onDone}>{result.lost ? "Back to the Frontier" : "Rest for now"}</button>
      </div>
    </section>
  );
}
