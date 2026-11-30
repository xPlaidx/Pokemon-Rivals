import React, { useState } from "react";
import { createPortal } from "react-dom";
import { Icon, Sprite, TrainerPic } from "./art";
import IdlePokemonPicker from "./IdlePokemonPicker";
import { speciesLabel } from "../shared/game-data.js";
import {
  FACILITY_NAMES, FRONTIER_TICKETS, FACTORY_TEAM_SIZE, FACTORY_BATTLES_PER_ROUND, HALL_BATTLES_PER_ROUND, HALL_TYPES, HALL_MAX_RANK,
  factoryOf, hallOf, frontierFreeToday, facilityEntryProblem, frontierMonView, hallBrain, hallRankOf, hallOpponentLevel,
} from "../shared/frontier-facilities.js";

export const facilityOf = (battle) => battle?.tower?.facility || "tower";
export const facilityName = (battle) => FACILITY_NAMES[facilityOf(battle)];

// The Battle Factory: a lit production hall with a conveyor belt of rental Poké Balls.
export function FactoryArt() {
  return (
    <svg className="frontier-art" viewBox="0 0 360 220" preserveAspectRatio="xMaxYMax slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="ff-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#14202a" /><stop offset="1" stopColor="#3d3a2a" /></linearGradient>
        <linearGradient id="ff-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4a5a66" /><stop offset="1" stopColor="#1b242b" /></linearGradient>
      </defs>
      <rect width="360" height="220" fill="url(#ff-sky)" />
      <g fill="#ffd86b" opacity=".55">{[[26, 30], [74, 52], [330, 40], [300, 80]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.5" />)}</g>
      <path d="M230 200V96l30-22v-34h16v34l30-14v-14h16v14l20 8V200z" fill="url(#ff-wall)" stroke="#9fb4c2" strokeOpacity=".35" strokeWidth="1.5" />
      <path className="ff-smoke" d="M268 36c-6-10 8-14 2-26M284 36c-6-10 8-14 2-26" fill="none" stroke="#cfd8de" strokeOpacity=".4" strokeWidth="4" strokeLinecap="round" />
      <g fill="#ffd86b">{[[246, 130], [270, 130], [294, 130], [318, 130], [246, 156], [270, 156], [294, 156], [318, 156]].map(([x, y], i) => <rect key={i} className="ft-window" x={x} y={y} width="12" height="14" rx="2" style={{ animationDelay: `${(i * 0.6) % 4}s` }} />)}</g>
      <g transform="translate(190 160)">
        <g className="ff-gear" fill="#8fa4b2" stroke="#2b3640" strokeWidth="2">
          <circle r="22" /><circle r="8" fill="#2b3640" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <rect key={a} x="-4" y="-30" width="8" height="12" rx="2" transform={`rotate(${a})`} />)}
        </g>
      </g>
      <rect x="0" y="196" width="360" height="24" fill="#10171c" />
      <g>{[24, 74, 124].map((x, i) => (
        <g key={x}><circle cx={x} cy="186" r="9" fill="#e5484d" /><path d={`M${x - 9} 186h18`} stroke="#10171c" strokeWidth="2.5" /><circle cx={x} cy="186" r="3.4" fill="#f4f6f8" stroke="#10171c" strokeWidth="1.5" /></g>
      ))}</g>
      <path d="M0 198H190" stroke="#4d5b66" strokeWidth="3" strokeDasharray="8 6" />
    </svg>
  );
}
// The Battle Hall: a grand arena hall with a doorway and a ring of type orbs.
export function HallArt() {
  const orbs = ["#f08030", "#6890f0", "#f8d030", "#78c850", "#98d8d8", "#c03028", "#a040a0", "#e0c068"];
  return (
    <svg className="frontier-art" viewBox="0 0 360 220" preserveAspectRatio="xMaxYMax slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="fh-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1a1030" /><stop offset="1" stopColor="#4a2a58" /></linearGradient>
        <linearGradient id="fh-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5a4a7a" /><stop offset="1" stopColor="#1c1634" /></linearGradient>
        <radialGradient id="fh-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#ffd86b" stopOpacity=".7" /><stop offset="1" stopColor="#ffd86b" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="360" height="220" fill="url(#fh-sky)" />
      <circle cx="286" cy="120" r="80" fill="url(#fh-glow)" />
      <path d="M200 206V108l86-52 86 52v98z" fill="url(#fh-wall)" stroke="#b9a6e0" strokeOpacity=".35" strokeWidth="1.5" />
      <path d="M262 206v-54a24 24 0 0 1 48 0v54z" fill="#120d24" stroke="#ffd86b" strokeOpacity=".6" strokeWidth="2" />
      <g>{orbs.map((c, i) => {
        const a = (Math.PI * (i + 0.5)) / orbs.length;
        return <circle key={c} className="ft-window" cx={286 - Math.cos(a) * 64} cy={106 - Math.sin(a) * 30} r="6" fill={c} style={{ animationDelay: `${(i * 0.5) % 4}s` }} />;
      })}</g>
      <path d="M0 200 L40 178 L90 192 L140 172 L200 196 V220 H0Z" fill="#0f0a22" opacity=".9" />
      <rect x="0" y="204" width="360" height="16" fill="#0a0716" />
    </svg>
  );
}

// A facility card on the Frontier page: same look as the Tower's.
function FacilityCard({ facility, art, title, cost, stats, busy, onClick, note }) {
  return (
    <button type="button" className="panel expedition-region frontier-facility" disabled={busy} onClick={onClick}>
      {art}
      <span className="region-card-shade" />
      <span className="frontier-facility-content">
        <span className="frontier-facility-heading">
          <span className="frontier-facility-title">{title}</span>
          <span className="frontier-facility-cost">{cost}</span>
          <Icon name="chevron" size={20} className="frontier-facility-chevron" />
        </span>
        {note && <span className="frontier-facility-subtitle">{note}</span>}
        <span className="frontier-facility-stats">
          {stats.map(([label, value]) => <span key={label}><small>{label}</small><strong>{value}</strong></span>)}
        </span>
      </span>
    </button>
  );
}
const costLabel = (p, facility) => (p.simulated || frontierFreeToday(p, facility) ? "Free run" : `${FRONTIER_TICKETS} ticket`);

export function FactoryFacility({ player: p, busy, onStart, onPick, onNext, onLeave }) {
  const f = factoryOf({ ...p, tower: p.tower });
  const run = f.run;
  const [dialog, setDialog] = useState(null); // "pick" | "swap"
  const [error, setError] = useState("");
  const click = async () => {
    setError("");
    if (!run) {
      const problem = facilityEntryProblem(p, "factory", null);
      if (problem) return setError(problem);
      await onStart();
      setDialog("pick");
    } else if (run.phase === "pick") setDialog("pick");
    else if (run.phase === "swap") setDialog("swap");
    else onNext(null);
  };
  const note = !run ? null : run.phase === "pick" ? "Choose your rentals" : run.phase === "swap" ? `${run.wins} win${run.wins === 1 ? "" : "s"} · swap a Pokémon or fight on` : `Streak: ${run.wins} win${run.wins === 1 ? "" : "s"} · next battle`;
  return (
    <>
      <FacilityCard
        facility="factory" art={<FactoryArt />} title="Battle Factory" cost={run ? "Streak going" : costLabel(p, "factory")} busy={busy} onClick={click} note={note}
        stats={[["Current streak", run?.wins || 0], ["Best streak", f.best || 0], ["Swaps", f.trades || 0]]}
      />
      {error && <p className="small frontier-problem" role="status">{error}</p>}
      {run && <button type="button" className="btn secondary frontier-retire" disabled={busy} onClick={onLeave}>Retire from Factory</button>}
      {dialog === "pick" && run?.phase === "pick" && <RentalPicker run={run} busy={busy} onClose={() => setDialog(null)} onConfirm={(indexes) => { setDialog(null); onPick(indexes); }} />}
      {dialog === "swap" && run?.phase === "swap" && (
        <FrontierDialog label="Swap a Pokémon" eyebrow="BATTLE FACTORY" onClose={() => setDialog(null)}>
          <FactorySwap run={run} busy={busy} onNext={(swap) => { setDialog(null); onNext(swap); }} />
        </FrontierDialog>
      )}
    </>
  );
}

export function HallFacility({ player: p, busy, onStart, onNext, onLeave }) {
  const h = hallOf({ ...p, tower: p.tower });
  const run = h.run;
  const [dialog, setDialog] = useState(null); // "setup" | "type"
  const click = () => {
    if (!run) setDialog("setup");
    else if (run.phase === "battle" && run.cur) onNext(run.cur.type);
    else setDialog("type");
  };
  const beaten = run ? HALL_TYPES.filter((t) => hallRankOf(run, t) > 0).length : 0;
  const c = run && p.party.find((x) => x.id === run.team[0].id);
  const note = run ? `${c ? speciesLabel(c.species) : "Your Pokémon"} · ${run.wins} win${run.wins === 1 ? "" : "s"} · pick a type` : null;
  return (
    <>
      <FacilityCard
        facility="hall" art={<HallArt />} title="Battle Hall" cost={run ? "Streak going" : costLabel(p, "hall")} busy={busy} onClick={click} note={note}
        stats={[["Current streak", run?.wins || 0], ["Best streak", h.best || 0], ["Types beaten", run ? `${beaten}/${HALL_TYPES.length}` : "—"]]}
      />
      {run && <button type="button" className="btn secondary frontier-retire" disabled={busy} onClick={onLeave}>Retire from Hall</button>}
      {dialog === "setup" && <HallSetup player={p} busy={busy} onClose={() => setDialog(null)} onConfirm={async (id) => { setDialog(null); await onStart([id]); setDialog("type"); }} />}
      {dialog === "type" && run && (
        <FrontierDialog label="Choose a type" eyebrow="BATTLE HALL" onClose={() => setDialog(null)}>
          <HallTypeChoice player={p} run={run} busy={busy} onPick={(type) => { setDialog(null); onNext(type); }} />
        </FrontierDialog>
      )}
    </>
  );
}

function FrontierDialog({ label, eyebrow, onClose, children }) {
  return createPortal(
    <div className="catch-summary-backdrop" onClick={onClose}>
      <div className="panel catch-summary battle-setup frontier-dialog" role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()}>
        <div className="catch-summary-heading">
          <span className="eyebrow">{eyebrow}</span>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        <h2>{label}</h2>
        {children}
      </div>
    </div>,
    document.body,
  );
}

function MonDetails({ facility, mon }) {
  const v = frontierMonView(facility, mon);
  return (
    <>
      <strong>{speciesLabel(v.species)}</strong>
      <small>{v.item || "No item"} · {v.nature}</small>
      <span className="frontier-mon-moves">{v.moves.map((m) => <span key={m.id} className={`type ${String(m.type || "").toLowerCase()}`}>{m.name}</span>)}</span>
    </>
  );
}

// Pick 3 of the 6 rental Pokémon (all Lv. 50).
function RentalPicker({ run, busy, onClose, onConfirm }) {
  const [picked, setPicked] = useState([]);
  const toggle = (i) => setPicked((now) => (now.includes(i) ? now.filter((x) => x !== i) : now.length >= FACTORY_TEAM_SIZE ? now : [...now, i]));
  return (
    <FrontierDialog label="Choose your rentals" eyebrow="BATTLE FACTORY" onClose={onClose}>
      <p className="muted small">Pick {FACTORY_TEAM_SIZE} of these 6 rental Pokémon. They are Lv. 50 and yours for this run only. After each win you may swap one for a Pokémon the beaten trainer used.</p>
      <ul className="frontier-rentals" aria-label="Rental Pokémon">
        {run.rentals.map((mon, i) => {
          const v = frontierMonView("factory", mon);
          const on = picked.includes(i);
          return (
            <li key={i}>
              <button type="button" className={`frontier-rental${on ? " on" : ""}`} aria-pressed={on} disabled={busy} onClick={() => toggle(i)}>
                <Sprite species={v.species} size={48} />
                <span className="frontier-rental-text"><MonDetails facility="factory" mon={mon} /></span>
                {on && <span className="ix-check" aria-hidden="true"><Icon name="check" size={14} /></span>}
              </button>
            </li>
          );
        })}
      </ul>
      <button type="button" className="btn primary" disabled={busy || picked.length !== FACTORY_TEAM_SIZE} onClick={() => onConfirm(picked)}>
        {picked.length === FACTORY_TEAM_SIZE ? "Start the first battle" : `Choose ${FACTORY_TEAM_SIZE} (${picked.length} chosen)`}
      </button>
    </FrontierDialog>
  );
}

// After a win: your team and the Pokémon the beaten trainer used. Choose one of each to swap, or fight on.
export function FactorySwap({ run, busy, onNext }) {
  const [give, setGive] = useState(null);
  const [take, setTake] = useState(null);
  const row = (mons, chosen, set, label) => (
    <ul className="frontier-rentals" aria-label={label}>
      {mons.map((mon, i) => {
        const v = frontierMonView("factory", mon);
        return (
          <li key={i}>
            <button type="button" className={`frontier-rental${chosen === i ? " on" : ""}`} aria-pressed={chosen === i} disabled={busy} onClick={() => set(chosen === i ? null : i)}>
              <Sprite species={v.species} size={40} />
              <span className="frontier-rental-text"><MonDetails facility="factory" mon={mon} /></span>
            </button>
          </li>
        );
      })}
    </ul>
  );
  const swapping = give != null && take != null;
  return (
    <div className="frontier-swap">
      <h3>Your team</h3>
      {row(run.team, give, setGive, "Your team")}
      <h3>The trainer’s Pokémon</h3>
      {row(run.prev || [], take, setTake, "The trainer’s Pokémon")}
      <p className="muted small">{swapping ? "Swap the two Pokémon you picked, then fight the next trainer." : "Pick one of yours and one of theirs to swap, or fight on with your team."}</p>
      <button type="button" className="btn primary" disabled={busy || (give != null) !== (take != null)} onClick={() => onNext(swapping ? { give, take } : null)}>
        {swapping ? "Swap and fight the next battle" : "Next battle"}
      </button>
    </div>
  );
}

// Pick your Battle Hall Pokémon: one, at its own level.
function HallSetup({ player: p, busy, onClose, onConfirm }) {
  const [picked, setPicked] = useState([]);
  const [source, setSource] = useState("party");
  const toggle = (id) => setPicked((now) => (now.includes(id) ? [] : [id]));
  const problem = picked.length === 1 ? facilityEntryProblem(p, "hall", picked) : "Choose 1 Pokémon.";
  return createPortal(
    <div className="catch-summary-backdrop" onClick={onClose}>
      <div className="panel catch-summary battle-setup tower-setup" role="dialog" aria-modal="true" aria-label="Enter the Battle Hall" onClick={(e) => e.stopPropagation()}>
        <div className="catch-summary-heading">
          <span className="eyebrow">BATTLE HALL</span>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        <h2>Pick your Pokémon</h2>
        <p className="muted small">One Pokémon, at its own level. Before each battle you pick a type to face. Win to raise that type’s rank, and its challengers get stronger. No Bag items.</p>
        <div className="ix-tabs" role="tablist">
          {[["party", "Party"], ["collection", "Collection"]].map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={source === id} className={source === id ? "on" : ""} onClick={() => setSource(id)}>{label}</button>
          ))}
        </div>
        <div className="tower-setup-scroll">
          <IdlePokemonPicker player={p} source={source} selected={picked} busy={busy} max={1} onToggle={toggle} />
        </div>
        <div className="tower-setup-footer">
          {problem && <p className="small frontier-problem" role="status">{problem}</p>}
          <button type="button" className="btn primary" disabled={busy || !!problem} onClick={() => onConfirm(picked[0])}>
            Start {p.simulated || frontierFreeToday(p, "hall") ? "(free run)" : `(${FRONTIER_TICKETS} ticket)`}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

// The 17 types with your rank in each; choose one to face next. The Hall Matron's battles ignore the choice.
export function HallTypeChoice({ player: p, run, busy, onPick }) {
  const [type, setType] = useState(null);
  const brain = hallBrain(run.wins);
  const c = p.party.find((x) => x.id === run.team[0].id);
  const level = c ? Math.min(100, c.level) : 50;
  const levelFor = (t) => hallOpponentLevel(level, hallRankOf(run, t), run.ranks, t);
  return (
    <div className="frontier-hall-types">
      {brain ? (
        <p className="small">Hall Matron Argenta steps forward. She ignores your choice of type.</p>
      ) : (
        <p className="muted small">Battle {run.wins + 1}, round {Math.floor(run.wins / HALL_BATTLES_PER_ROUND) + 1}. Each win raises that type’s rank (up to {HALL_MAX_RANK}) and makes its challengers stronger.</p>
      )}
      {!brain && (
        <ul className="frontier-type-grid" aria-label="Types">
          {HALL_TYPES.map((t) => (
            <li key={t}>
              <button type="button" className={`frontier-type${type === t ? " on" : ""}`} aria-pressed={type === t} disabled={busy} onClick={() => setType(type === t ? null : t)} aria-label={`${t}, rank ${hallRankOf(run, t)}, challenger about Lv. ${levelFor(t)}`}>
                <span className={`type ${t.toLowerCase()}`}>{t}</span>
                <small>Rank {hallRankOf(run, t)} · Lv. {levelFor(t)}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="btn primary" disabled={busy || (!brain && !type)} onClick={() => onPick(brain ? "" : type)}>
        {brain ? "Face the Hall Matron" : type ? `Face a ${type}-type` : "Choose a type"}
      </button>
    </div>
  );
}

// Shown after each Factory or Hall battle instead of the usual rewards card.
export function FrontierResult({ result, trainer, player: p, totalBp, busy, onNext, onDone }) {
  if (!result) return null;
  const facility = result.facility;
  const f = facility === "factory" ? factoryOf({ ...p, tower: p.tower }) : hallOf({ ...p, tower: p.tower });
  const run = f.run;
  const perRound = facility === "factory" ? FACTORY_BATTLES_PER_ROUND : HALL_BATTLES_PER_ROUND;
  const round = Math.floor((result.wins - 1) / perRound) + 1;
  const inRound = ((result.wins - 1) % perRound) + 1;
  const name = FACILITY_NAMES[facility];
  const print = result.symbol && `${result.symbol === "gold" ? "Gold" : "Silver"} Print`;
  return (
    <section className="panel battle-rewards-card frontier-result" aria-label={`${name} result`}>
      <header className="rewards-hero">
        {trainer?.pic ? <TrainerPic pic={trainer.pic} size={56} className="rewards-trainer-pic" /> : <span className="rewards-badge"><Icon name="check" size={22} /></span>}
        <div>
          <h3>{result.lost ? "Streak over" : result.roundDone ? `Round ${round} complete!` : `Battle ${result.battle} won!`}</h3>
          <small>
            {result.lost
              ? `You won ${result.wins} in a row. Best streak: ${result.best}.`
              : print
                ? `You beat ${facility === "factory" ? "Factory Head Thorton" : "Hall Matron Argenta"} and earned the ${print}!`
                : `${trainer?.name ? `Defeated ${trainer.name}. ` : ""}${result.wins} win${result.wins === 1 ? "" : "s"} in a row.`}
          </small>
        </div>
      </header>
      {!result.lost && (
        <ul className="rewards-chips">
          {result.roundDone && result.bp > 0 && <li><span className="reward-chip-text">+{result.bp} Battle Point{result.bp === 1 ? "" : "s"}</span></li>}
          {result.money > 0 && <li><span className="reward-chip-text">+₽{result.money.toLocaleString()} (daily BP limit reached)</span></li>}
          {result.roundDone && Number.isFinite(totalBp) && <li><span className="reward-chip-text">Total: {totalBp.toLocaleString()} Battle Points</span></li>}
          {result.type && <li><span className="reward-chip-text">{result.type} rank {result.rank}{result.rank >= HALL_MAX_RANK ? " (top rank)" : ""}</span></li>}
          <li><span className="reward-chip-text">{result.roundDone ? `Round ${round} cleared` : `Round ${round} · ${inRound} of ${perRound} battles`}</span></li>
          <li><span className="reward-chip-text">Best streak: {result.best}</span></li>
          {!result.roundDone && <li><span className="reward-chip-text">Battle Points come at the end of the round</span></li>}
        </ul>
      )}
      {!result.lost && facility === "factory" && run?.phase === "swap" && <FactorySwap run={run} busy={busy} onNext={onNext} />}
      {!result.lost && facility === "hall" && run && <HallTypeChoice player={p} run={run} busy={busy} onPick={onNext} />}
      <div className="frontier-actions">
        <button type="button" className={`btn ${result.lost ? "primary" : "secondary"}`} disabled={busy} onClick={onDone}>{result.lost ? "Back to the Frontier" : "Rest for now"}</button>
      </div>
    </section>
  );
}
