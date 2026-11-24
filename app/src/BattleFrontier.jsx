import React, { useState } from "react";
import { createPortal } from "react-dom";
import { Icon, Sprite, TrainerPic } from "./art";
import { ItemIcon } from "./item-art";
import { ITEMS } from "../shared/items.js";
import IdlePokemonPicker from "./IdlePokemonPicker";
import { speciesLabel } from "../shared/game-data.js";
import {
  towerOf, towerOpen, towerFreeToday, towerEntryProblem, towerNext, towerRound, shopLeft, bpLeftToday, TOWER_SHOP, TOWER_TICKETS,
  TOWER_TEAM_SIZE, BATTLES_PER_ROUND, BRAIN_BATTLES,
} from "../shared/battle-tower.js";

const SYMBOLS = [["silver", "Silver Symbol", 35], ["gold", "Gold Symbol", 70]];

// A tower silhouette behind the card, in the accent color.
function TowerArt() {
  return (
    <svg className="frontier-art" viewBox="0 0 120 160" aria-hidden="true" focusable="false">
      <path d="M44 150V70l-10-6V46l10-6V22l16-14 16 14v18l10 6v18l-10 6v80z" fill="currentColor" opacity=".9" />
      <path d="M60 8v20M52 52h16M52 76h16M52 100h16M52 124h16" stroke="var(--frontier-bg, #0b1218)" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M20 150h80" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
function Medal({ kind }) {
  return (
    <svg className="frontier-medal-art" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <path d="M20 3l14 7v13c0 8-6 12-14 15C12 35 6 31 6 23V10z" fill="currentColor" opacity={kind === "gold" ? 1 : 0.95} />
      <path d="m20 11 2.6 5.4 6 .8-4.3 4.2 1 5.9L20 24.4l-5.3 2.9 1-5.9-4.3-4.2 6-.8z" fill="var(--frontier-bg, #0b1218)" opacity=".55" />
    </svg>
  );
}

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
      <TowerArt />
      <header className="frontier-head">
        <span className="eyebrow">BATTLE FRONTIER</span>
        <h3>Battle Tower</h3>
        <span className="frontier-head-right">
          <span className="frontier-symbols" role="group" aria-label="Frontier Symbols, earned by beating Frontier Brain Anabel">
            {SYMBOLS.map(([id, name, wins]) => (
              <span key={id} className={`frontier-symbol ${id}${t.symbols?.[id] ? " earned" : ""}`} title={t.symbols?.[id] ? `${name}: earned` : `${name}: beat Anabel at ${wins} wins`} aria-label={`${name}, ${t.symbols?.[id] ? "earned" : `beat Anabel at ${wins} wins`}`}>
                <Medal kind={id} />
              </span>
            ))}
          </span>
          <span className="status-chip frontier-bp" title="Battle Points"><b>{t.bp || 0}</b> BP</span>
        </span>
      </header>
      <div className="frontier-body">
        <div className="frontier-stats">
          <span><small>Best streak</small><strong>{t.best || 0}</strong></span>
          <span><small>Today</small><strong>{p.simulated || free ? "Free run" : `${TOWER_TICKETS} tickets`}</strong></span>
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
            <p className="muted small">Win 7 battles in a row at Lv. 50 with three of your Pokémon. Your team is fully restored between battles. Earn Battle Points for the shop.</p>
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
  const [source, setSource] = useState("party");
  const toggle = (id) => setPicked((now) => (now.includes(id) ? now.filter((x) => x !== id) : now.length >= TOWER_TEAM_SIZE ? now : [...now, id]));
  const problem = picked.length === TOWER_TEAM_SIZE ? towerEntryProblem(p, picked) : `Choose ${TOWER_TEAM_SIZE} Pokémon (${picked.length} chosen).`;
  return createPortal(
    <div className="catch-summary-backdrop" onClick={onClose}>
      <div className="panel catch-summary battle-setup tower-setup" role="dialog" aria-modal="true" aria-label="Enter the Battle Tower" onClick={(e) => e.stopPropagation()}>
        <div className="catch-summary-heading">
          <span className="eyebrow">BATTLE TOWER</span>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        <h2>Pick your team</h2>
        <p className="muted small">Three Pokémon, all at Lv. 50, no two of the same species or holding the same item. No Bag items; your team is fully restored between battles.</p>
        <div className="ix-tabs" role="tablist">
          {[["party", "Party"], ["collection", "Collection"]].map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={source === id} className={source === id ? "on" : ""} onClick={() => setSource(id)}>{label}</button>
          ))}
        </div>
        <div className="ix-strip tower-strip" aria-label="Your Tower team">
          {Array.from({ length: TOWER_TEAM_SIZE }, (_, i) => {
            const c = p.party.find((x) => x.id === picked[i]);
            return c ? (
              <button key={c.id} type="button" className="ix-slot on" aria-label={`Remove ${c.nickname || speciesLabel(c.species)}`} onClick={() => toggle(c.id)}>
                <Sprite species={c.species} shiny={c.shiny} size={40} />
              </button>
            ) : (
              <span key={i} className="ix-slot" aria-hidden="true">+</span>
            );
          })}
        </div>
        <div className="tower-setup-scroll">
          <IdlePokemonPicker player={p} source={source} selected={picked} busy={busy} max={TOWER_TEAM_SIZE} onToggle={toggle} />
        </div>
        <div className="tower-setup-footer">
          {problem && <p className="small frontier-problem" role="status">{problem}</p>}
          <button type="button" className="btn primary" disabled={busy || !!problem} onClick={() => onConfirm(picked)}>
            Start {towerFreeToday(p) || p.simulated ? "(free run)" : `(${TOWER_TICKETS} tickets)`}
          </button>
        </div>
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
        {[...new Set(Object.values(TOWER_SHOP).map((e) => e.group))].map((group) => (
          <section key={group} className="frontier-shop-group" aria-label={group}>
            <h3>{group}</h3>
            <ul className="frontier-shop-list">
              {Object.entries(TOWER_SHOP).filter(([, e]) => e.group === group).map(([id, e]) => {
                const remaining = shopLeft(p, id);
                const afford = (n) => (t.bp || 0) >= e.bp * n && remaining >= n;
                return (
                  <li key={id}>
                    <ItemIcon id={id} size={32} />
                    <span>
                      <strong>{ITEMS[id]?.name || id}</strong>
                      <small>{p.items?.[id] ? `You have ${p.items[id]}` : "None yet"}{Number.isFinite(remaining) ? ` · ${remaining} left this week` : ""}</small>
                    </span>
                    <span className="frontier-buy">
                      <button type="button" className="btn secondary" disabled={busy || !afford(1)} onClick={() => onBuy(id, 1)}>{e.bp} BP</button>
                      {e.bp <= 5 && <button type="button" className="btn ghost" disabled={busy || !afford(5)} onClick={() => onBuy(id, 5)} aria-label={`Buy 5 ${ITEMS[id]?.name || id} for ${e.bp * 5} BP`}>×5</button>}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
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
          <li><span className="reward-chip-text">Team fully restored</span></li>
        </ul>
      )}
      <div className="frontier-actions">
        {!result.lost && <button type="button" className="btn primary" disabled={busy} onClick={onNext}>Next battle</button>}
        <button type="button" className={`btn ${result.lost ? "primary" : "secondary"}`} disabled={busy} onClick={onDone}>{result.lost ? "Back to the Frontier" : "Rest for now"}</button>
      </div>
    </section>
  );
}
