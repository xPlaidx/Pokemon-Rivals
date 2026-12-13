import BattleItems, { battleChoices } from "./BattleItems";
import React, { useState } from "react";
import { createPortal } from "react-dom";
import { Icon, Sprite, TrainerPic } from "./art";
import { BackButton } from "./ui";
import { ItemIcon } from "./item-art";
import { ITEMS } from "../shared/items.js";
import FrontierGoals from "./FrontierGoals";
import FrontierResultCard from "./FrontierResultCard";
import { SourceTabs, CompetitivePicker } from "./Builds";
import TeamPicker from "./TeamPicker";
import { FactoryFacility, HallFacility } from "./FactoryHall";
import { speciesLabel } from "../shared/game-data.js";
import {
  towerOf, towerOpen, towerFreeToday, towerFloorProgress, towerEntryProblem, towerNext, towerRound, bpLeftToday, TOWER_SHOP, TOWER_TICKETS, CAPPED_MONEY_PER_WIN, CAPPED_MONEY_PER_ROUND,
  TOWER_TEAM_SIZE, BATTLES_PER_ROUND, BRAIN_BATTLES,
} from "../shared/battle-tower.js";

const SYMBOLS = [["silver", "Silver Symbol", 35], ["gold", "Gold Symbol", 70]];

// The Tower at night: sky, stars, sweeping searchlights and a lit tower, drawn behind the card.
const WINDOWS = [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2], [0, 3], [1, 3], [0, 4], [1, 4]];
function TowerArt() {
  return (
    <svg className="frontier-art" viewBox="0 0 360 220" preserveAspectRatio="xMaxYMax slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="ft-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0a1030" /><stop offset=".6" stopColor="#1d2a5a" /><stop offset="1" stopColor="#5a3a7a" /></linearGradient>
        <linearGradient id="ft-tower" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3a4a7a" /><stop offset="1" stopColor="#141a36" /></linearGradient>
        <linearGradient id="ft-beam" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#fff3b0" stopOpacity=".55" /><stop offset="1" stopColor="#fff3b0" stopOpacity="0" /></linearGradient>
        <radialGradient id="ft-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#ffd86b" stopOpacity=".85" /><stop offset="1" stopColor="#ffd86b" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="360" height="220" fill="url(#ft-sky)" />
      <g className="ft-stars" fill="#fff">
        {[[20, 24, 1.4], [58, 52, 1], [96, 18, 1.2], [140, 44, 1], [186, 20, 1.5], [232, 56, 1], [268, 16, 1.2], [310, 40, 1.4], [340, 70, 1], [40, 90, 1], [120, 84, 1.1], [210, 92, 1]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} style={{ animationDelay: `${(i % 6) * 0.45}s` }} />)}
      </g>
      <circle cx="296" cy="64" r="60" fill="url(#ft-glow)" />
      <g className="ft-beams">
        <path className="ft-beam a" d="M286 82 L226 -20 L262 -24Z" fill="url(#ft-beam)" />
        <path className="ft-beam b" d="M300 82 L350 -20 L388 -10Z" fill="url(#ft-beam)" />
      </g>
      <path d="M0 200 L40 170 L74 188 L120 160 L168 186 L214 168 L260 190 L360 172 V220 H0Z" fill="#0d1230" opacity=".9" />
      <path d="M268 210V120l-14-8V92l14-8V64l28-24 28 24v20l14 8v20l-14 8v90z" fill="url(#ft-tower)" stroke="#8fa4ff" strokeOpacity=".35" strokeWidth="1.5" />
      <path d="M296 40V16" stroke="#cfd8ff" strokeWidth="2" strokeLinecap="round" />
      <circle className="ft-beacon" cx="296" cy="14" r="4" fill="#ff5a5a" />
      <g fill="#ffd86b">
        {WINDOWS.map(([c, r], i) => <rect key={i} className="ft-window" x={282 + c * 22} y={92 + r * 22} width="9" height="12" rx="2" style={{ animationDelay: `${(i * 0.7) % 4}s` }} />)}
      </g>
      <path d="M0 206H360V220H0Z" fill="#070a1c" />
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
export default function BattleFrontier({ player: p, busy, onStart, onNext, onLeave, onBuy, onClaimGoals, overview = false, onOpen }) {
  const [picking, setPicking] = useState(false);
  const [shop, setShop] = useState(false);
  if (!p || !towerOpen(p)) return null;
  const t = towerOf({ ...p, tower: p.tower });
  const run = t.run;
  const next = run ? towerNext(run) : null;
  const free = towerFreeToday(p);
  return (
    <section className={`panel frontier-card${overview ? " frontier-overview" : ""}`} aria-label={overview ? "Battle Frontier" : "Battle Tower"} onClick={overview ? (event) => { if (event.currentTarget.contains(event.target) && !event.target.closest("button, .frontier-goals")) onOpen?.(); } : undefined}>
      <TowerArt />
      <header className="frontier-head">
        {!overview && <span className="eyebrow">BATTLE FRONTIER</span>}
        <h3>{overview ? "Battle Frontier" : "Battle Tower"}</h3>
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
        {!overview && <div className="frontier-stats">
          <span><small><Icon name="star" size={12} /> Best streak</small><strong>{t.best || 0}</strong></span>
          <span><small><Icon name="battle" size={12} /> Today</small><strong>{p.simulated || free ? "Free run" : `${TOWER_TICKETS} ticket`}</strong></span>
        </div>}
        {overview ? (
          <>
            <div className="frontier-actions">
              <button type="button" className="btn primary" onClick={onOpen}>Explore the Frontier</button>
              <button type="button" className="btn secondary" onClick={() => setShop(true)}><Icon name="bag" size={16} /> BP shop</button>
            </div>
            <FrontierGoals player={p} busy={busy} onClaim={onClaimGoals} />
          </>
        ) : run ? (
          <div className="frontier-run">
            <div className="frontier-streak" aria-hidden="true"><b>{run.wins}</b><span>win streak</span></div>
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
                    <Sprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={40} />
                    <span className="frontier-hp" aria-hidden="true"><i style={{ width: m.state ? (m.state.hp <= 0 ? "0%" : `${Math.min(100, hp)}%`) : "100%" }} /></span>
                  </li>
                ) : null;
              })}
            </ul>
            <div className="frontier-actions">
              <button type="button" className="btn primary" disabled={busy} onClick={onNext}>Next battle</button>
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
        {run && !overview && (
          <div className="frontier-actions frontier-shop-row">
            <button type="button" className="btn ghost" onClick={() => setShop(true)}><Icon name="bag" size={16} /> BP shop</button>
          </div>
        )}
      </div>
      {picking && <TowerSetup player={p} busy={busy} onClose={() => setPicking(false)} onConfirm={(ids, builds) => { setPicking(false); onStart(ids, builds); }} />}
      {shop && <TowerShop player={p} busy={busy} onClose={() => setShop(false)} onBuy={onBuy} />}
    </section>
  );
}

// Frontier destinations use the same wide, scenic cards as region selection.
export function FrontierFacilities({ player: p, onBack, onStart, onNext, onLeave, busy, onFactoryStart, onFactoryPick, onFactoryNext, onFactoryLeave, onHallStart, onHallNext, onHallLeave }) {
  const [picking, setPicking] = useState(false);
  const t = towerOf({ ...p, tower: p.tower });
  const highest = towerFloorProgress(t);
  return (
    <section className="region-browser frontier-facilities">
      <header className="subpage-heading">
        <BackButton label="Back to Battles" onClick={onBack} />
        <h1 className="page-title"><Icon name="battle" size={26} /> Battle Frontier</h1>
        <span className="status-chip frontier-facility-bp" aria-label={`${t.bp || 0} Battle Points`}>{t.bp || 0} BP</span>
      </header>
      <button type="button" className="panel expedition-region frontier-facility" disabled={busy} onClick={() => t.run ? onNext() : setPicking(true)}>
        <TowerArt />
        <span className="region-card-shade" />
        <span className="frontier-facility-content">
          <span className="frontier-facility-heading">
            <span className="frontier-facility-title">Battle Tower</span>
            <span className="frontier-facility-cost">{p.simulated || towerFreeToday(p) ? "Free run" : `${TOWER_TICKETS} ticket${TOWER_TICKETS === 1 ? "" : "s"}`}</span>
            <Icon name="chevron" size={20} className="frontier-facility-chevron" />
          </span>
          <span className="frontier-facility-stats">
            <span><small>Current streak</small><strong>{t.run?.wins || 0}</strong></span>
            <span><small>Best streak</small><strong>{t.best || 0}</strong></span>
            <span><small>Highest floor</small><strong aria-label={highest.floor ? `${highest.minimum ? "At least " : ""}${highest.floor}` : "None yet"}>{highest.floor ? `${highest.minimum ? "≥" : ""}${highest.floor}` : "—"}</strong></span>
          </span>
        </span>
      </button>
      {t.run && <button type="button" className="btn secondary frontier-retire" disabled={busy} onClick={onLeave}>Retire from Tower</button>}
      {onFactoryStart && <FactoryFacility player={p} busy={busy} onStart={onFactoryStart} onPick={onFactoryPick} onNext={onFactoryNext} onLeave={onFactoryLeave} />}
      {onHallStart && <HallFacility player={p} busy={busy} onStart={onHallStart} onNext={onHallNext} onLeave={onHallLeave} />}
      {picking && <TowerSetup player={p} busy={busy} onClose={() => setPicking(false)} onConfirm={(ids, builds) => { setPicking(false); onStart(ids, builds); }} />}
    </section>
  );
}

function TowerSetup({ player: p, busy, onClose, onConfirm }) {
  const [picked, setPicked] = useState([]);
  const [items, setItems] = useState({});
  const [builds, setBuilds] = useState({}); // { pokemonId: buildId }: only worn in the Tower, never saved on the Pokémon
  const [tab, setTab] = useState("collection");
  const toggle = (id) => {
    setItems((now) => { const { [id]: _, ...rest } = now; return rest; });
    setBuilds((now) => { const { [id]: _, ...rest } = now; return rest; });
    setPicked((now) => (now.includes(id) ? now.filter((x) => x !== id) : now.length >= TOWER_TEAM_SIZE ? now : [...now, id]));
  };
  const worn = battleChoices(picked, builds, items);
  const problem = picked.length === TOWER_TEAM_SIZE ? towerEntryProblem(p, picked, Date.now(), worn) : `Choose ${TOWER_TEAM_SIZE} Pokémon (${picked.length} chosen).`;
  return createPortal(
    <div className="catch-summary-backdrop" onClick={onClose}>
      <div className="panel catch-summary battle-setup tower-setup frontier-team-picker" role="dialog" aria-modal="true" aria-label="Enter the Battle Tower" onClick={(e) => e.stopPropagation()}>
        <div className="catch-summary-heading">
          <span className="eyebrow">BATTLE TOWER</span>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        <div className="tower-setup-scroll">
          <h2>Pick your team</h2>
          <p className="muted small">Three Pokémon, all at Lv. 50, no two of the same species or holding the same item. No Bag items; your team is fully restored between battles.</p>
          <div className="ix-strip tower-strip" aria-label="Your Tower team">
            {Array.from({ length: TOWER_TEAM_SIZE }, (_, i) => {
              const c = p.party.find((x) => x.id === picked[i]);
              return c ? (
                <button key={c.id} type="button" className="ix-slot on" aria-label={`Remove ${c.nickname || speciesLabel(c.species)}`} onClick={() => toggle(c.id)}>
                  <Sprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={40} />
                </button>
              ) : (
                <span key={i} className="ix-slot" aria-hidden="true">+</span>
              );
            })}
          </div>
          <SourceTabs value={tab} onChange={setTab} />
          <BattleItems player={p} picked={picked} builds={builds} items={items} onChange={setItems} searchable />
          {tab === "collection" ? (
            <TeamPicker player={p} selected={picked} max={TOWER_TEAM_SIZE} busy={busy} onToggle={toggle} />
          ) : (
            <CompetitivePicker player={p} max={TOWER_TEAM_SIZE} picked={picked} builds={builds} busy={busy} onChange={(ids, b) => { setPicked(ids); setBuilds(b); setItems(current => Object.fromEntries(Object.entries(current).filter(([id]) => ids.includes(id)))); }} />
          )}
        </div>
        <div className="tower-setup-footer">
          {problem && <p className="small frontier-problem" role="status">{problem}</p>}
          <button type="button" className="btn primary" disabled={busy || !!problem} onClick={() => onConfirm(picked, worn)}>
            Start {towerFreeToday(p) || p.simulated ? "(free run)" : `(${TOWER_TICKETS} ticket)`}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

const SHOP_COLLAPSED_KEY = "rivals.bpShop.collapsed.v1";
const readCollapsedGroups = () => { try { const v = JSON.parse(localStorage.getItem(SHOP_COLLAPSED_KEY) || "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch { return []; } };

function TowerShop({ player: p, busy, onClose, onBuy }) {
  const [expanded, setExpanded] = useState(null);
  const [pending, setPending] = useState(null);
  const [collapsed, setCollapsed] = useState(readCollapsedGroups);
  const toggleGroup = (group) => setCollapsed((now) => {
    const next = now.includes(group) ? now.filter((g) => g !== group) : [...now, group];
    try { localStorage.setItem(SHOP_COLLAPSED_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
    return next;
  });
  const t = towerOf({ ...p, tower: p.tower });
  const left = bpLeftToday(p);
  return createPortal(
    <>
    <div className="catch-summary-backdrop" onClick={onClose}>
      <div className="panel catch-summary battle-setup frontier-shop" role="dialog" aria-modal="true" aria-label="Battle Points shop" onClick={(e) => e.stopPropagation()}>
        <div className="catch-summary-heading">
          <span className="eyebrow">BP SHOP</span>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        <h2>{t.bp || 0} Battle Points</h2>
        <p className="muted small">Earn Battle Points in the Battle Frontier. The Tower pays 1 for each win, 4 for finishing a round and 10 for beating the Frontier Brain; the Factory and the Hall pay when you finish a round (20 for their Brains). You can earn {left} more today. After that, Tower wins pay ₽{CAPPED_MONEY_PER_WIN} each, plus ₽{CAPPED_MONEY_PER_ROUND.toLocaleString()} every 7th win, and Factory and Hall rounds pay Pokédollars too.</p>
        {[...new Set(Object.values(TOWER_SHOP).map((e) => e.group))].map((group) => {
          const open = !collapsed.includes(group);
          return (
          <section key={group} className="frontier-shop-group" aria-label={group}>
            <h3>
              <button type="button" className="frontier-shop-group-toggle" aria-expanded={open} onClick={() => toggleGroup(group)}>
                <span>{group}</span>
                <Icon name="chevron" size={16} className={open ? "frontier-shop-chevron open" : "frontier-shop-chevron"} />
              </button>
            </h3>
            {open && <ul className="frontier-shop-list">
              {Object.entries(TOWER_SHOP).filter(([, e]) => e.group === group).map(([id, e]) => {
                const afford = (n) => (t.bp || 0) >= e.bp * n;
                return (
                  <li key={id}>
                    <button type="button" className="frontier-shop-item" aria-expanded={expanded === id} onClick={() => setExpanded(expanded === id ? null : id)}>
                      <ItemIcon id={id} size={32} />
                    <span>
                      <strong>{ITEMS[id]?.name || id}</strong>
                      <small>{p.items?.[id] ? `You have ${p.items[id]}` : "None yet"}</small>
                    </span>
                    </button>
                    <span className="frontier-buy">
                      <button type="button" className="btn secondary" disabled={busy || !afford(1)} onClick={() => setPending({ id, quantity: 1, cost: e.bp })}>{e.bp} BP</button>
                    </span>
                    {expanded === id && <p className="frontier-shop-description">{ITEMS[id]?.text || "No description available."}</p>}
                  </li>
                );
              })}
            </ul>}
          </section>
          );
        })}
      </div>
    </div>
      {pending && (
        <div className="modal-backdrop bp-confirm-backdrop" onClick={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) setPending(null); }}>
          <div className="panel modal buy-confirm bp-confirm" role="dialog" aria-modal="true" aria-labelledby="bp-confirm-title" onClick={(e) => e.stopPropagation()}>
            <div className="buy-confirm-item">
              <ItemIcon id={pending.id} size={48} />
              <div>
                <h2 id="bp-confirm-title">Buy {ITEMS[pending.id]?.name || pending.id}?</h2>
                <p className="muted">{ITEMS[pending.id]?.text || ""}</p>
              </div>
            </div>
            <dl className="buy-confirm-balance">
              <div><dt>Cost</dt><dd>{(pending.cost * pending.quantity).toLocaleString()} BP</dd></div>
              <div><dt>Your Battle Points</dt><dd>{(t.bp || 0).toLocaleString()} BP</dd></div>
              <div><dt>After this</dt><dd>{((t.bp || 0) - pending.cost * pending.quantity).toLocaleString()} BP</dd></div>
            </dl>
            <div className="button-row">
              <button type="button" className="btn secondary" onClick={() => setPending(null)}>Cancel</button>
              <button type="button" className="btn primary" autoFocus disabled={busy || (t.bp || 0) < pending.cost * pending.quantity} onClick={() => { const b = pending; setPending(null); onBuy(b.id, b.quantity); }}>Confirm</button>
            </div>
          </div>
        </div>
      )}
    </>,
    document.body,
  );
}

// Shown after each Tower battle instead of the usual rewards card.
export function TowerResult({ result, trainer, totalBp, busy, onNext, onDone }) {
  if (!result) return null;
  const inRound = ((result.wins - 1) % BATTLES_PER_ROUND) + 1;
  const round = towerRound(result.wins - 1);
  const newBest = !result.lost && result.best === result.wins && result.wins > 1;
  return (
    <FrontierResultCard
      label="Battle Tower result"
      lost={result.lost}
      trainer={trainer}
      title={result.lost ? "Streak over" : result.roundDone ? `Round ${round} complete!` : `Battle ${result.battle} won!`}
      subtitle={result.lost
        ? `You won ${result.wins} in a row. Best streak: ${result.best}.`
        : result.symbol
          ? `You beat the Frontier Brain and earned the ${result.symbol === "gold" ? "Gold" : "Silver"} Symbol!`
          : `${trainer?.name ? `Defeated ${trainer.name}.` : ""}`.trim() || `${result.wins} in a row.`}
      bp={result.bp}
      total={totalBp}
      moneyNote={result.money > 0 ? { amount: `₽${result.money.toLocaleString()}` } : null}
      progress={{ done: result.roundDone ? BATTLES_PER_ROUND : inRound, total: BATTLES_PER_ROUND, text: result.roundDone ? `Round ${round} cleared` : `Round ${round} · ${inRound} of ${BATTLES_PER_ROUND} battles` }}
      streak={result.wins}
      best={result.best}
      newBest={newBest}
      busy={busy}
      onNext={onNext}
      onDone={onDone}
    />
  );
}
