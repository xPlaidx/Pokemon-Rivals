import RosterOrder from "./RosterOrder";
import { FrontierFormat } from "./FrontierFormat";
import { formatOf,formatTeamSize } from "../shared/frontier-formats.js";
import FrontierFacilityCard from "./FrontierFacilityCard";
import {FrontierGuideButton} from "./FrontierGuide";
import { FacilityMarks } from "./FrontierExpansion";
import React, { useState } from "react";
import { frontierReservationReason } from "../shared/idle-sessions.js";
import { createPortal } from "react-dom";
import { Icon, Sprite, TrainerPic } from "./art";
import FrontierResultCard from "./FrontierResultCard";
import { SourceTabs, CompetitivePicker } from "./Builds";
import TeamPicker from "./TeamPicker";
import { speciesLabel } from "../shared/game-data.js";
import {
  FACILITY_NAMES, FRONTIER_TICKETS, FACTORY_TEAM_SIZE, FACTORY_BATTLES_PER_ROUND, HALL_BATTLES_PER_ROUND, HALL_TYPES, HALL_MAX_RANK,
  factoryOf, hallOf, frontierFreeToday, facilityEntryProblem, frontierMonView, hallBrain, hallRankOf, hallOpponentLevel,
} from "../shared/frontier-facilities.js";

export const facilityOf = (battle) => battle?.tower?.facility || "tower";
export const facilityName = (battle) => facilityOf(battle)==="pyramid"?"Battle Pyramid":FACILITY_NAMES[facilityOf(battle)];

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
function FacilityCard({ facility, art, title, cost, stats, busy, onClick, symbols, retire, error, onDismissError, activeHelp, format }) {
  return (
    <FrontierFacilityCard facility={facility} name={title} art={art} busy={busy} onOpen={onClick} retire={retire} error={error} onDismissError={onDismissError} activeHelp={activeHelp} format={format}>
      <span className="frontier-facility-content">
        <span className="frontier-facility-heading">
          <span className="frontier-facility-title">{title.replace(/ · Doubles$/,"")}{format==="doubles"&&<span className="frontier-hidden-format"> · Doubles</span>}</span>
          <span className="frontier-facility-cost">{cost}</span>
          <Icon name="chevron" size={20} className="frontier-facility-chevron" />
        </span>
        <span className="frontier-facility-stats">
          {stats.map(([label, value]) => <span key={label} data-primary={label==="Best streak"?"true":undefined}><small>{label}</small><strong>{value}</strong></span>)}
        </span>
        <FacilityMarks symbols={symbols} facility={facility}/>
      </span>
    </FrontierFacilityCard>
  );
}
const costLabel = (p, facility) => (p.simulated || frontierFreeToday(p, facility) ? "Free" : `${FRONTIER_TICKETS} Ticket`);

export function FactoryFacility({ player: p, busy, onStart, onPick, onNext, onLeave, autoOpen=false, onAutoOpen, requestGuide }) {
  const f = factoryOf({ ...p, tower: p.tower });
  const run = f.run;
  const [dialog, setDialog] = useState(null); // "pick" | "swap"
  const [format,setFormat]=useState("singles");
  const [error, setError] = useState("");
  const click = async () => {
    setError("");
    if (!run) {
      const problem = facilityEntryProblem(p, "factory", null);
      if (problem) return setError(problem);
      setFormat("singles");setDialog("format");return;
    } else if (run.phase === "pick") setDialog("pick");
    else if (run.phase === "swap") setDialog("swap");
    else onNext(null);
  };
  React.useEffect(()=>{if(autoOpen&&run){if(run.phase==="pick")setDialog("pick");else if(run.phase==="swap")setDialog("swap");else onNext(null);onAutoOpen?.();}},[autoOpen,run?.id]);
  return (
    <>
      <FacilityCard
        facility="factory" retire={run ? onLeave : null} error={error} onDismissError={()=>setError("")} format={run?.format} symbols={p.frontierExpansion === 1 ? (run?.format==="doubles"?f.doubles?.symbols:f.symbols) : undefined} art={<FactoryArt />} title={`Battle Factory${run?.format==="doubles"?" · Doubles":""}`} cost={run ? "Resume" : costLabel(p, "factory")} busy={busy} onClick={()=>requestGuide?requestGuide("factory",!!run,click):click()} activeHelp={run&&<FrontierGuideButton facility="factory" account={p} busy={busy}/> }
        stats={[["Current streak", run?.wins || 0], ["Best streak", (run?.format==="doubles"?f.doubles?.best:f.best)||0], ["Swaps", (run?.format==="doubles"?f.doubles?.trades:f.trades)||0]]}
      />
      {dialog==="format" && !run && <FrontierDialog label="Choose your rental format" eyebrow="BATTLE FACTORY" facility="factory" account={p} onClose={()=>setDialog(null)}>
       {p.frontierDoubles===1&&<FrontierFormat value={format} onChange={setFormat} disabled={busy}/>}
       <p className="muted small">{format==="doubles"?"Four":"Three"} rentals at Lv. 50. {format==="doubles"?"First two lead. ":""}One swap after every victory.</p>
       <small className="frontier-format-summary">Best streak: {(format==="doubles"?f.doubles?.best:f.best)||0}</small>
       <button className="btn primary" disabled={busy} onClick={async()=>{const response=await onStart(format);if(response?.ok)setDialog("pick")}}>Choose rentals</button>
      </FrontierDialog>}
      {dialog === "pick" && run?.phase === "pick" && <RentalPicker account={p} run={run} busy={busy} onClose={() => setDialog(null)} onConfirm={(indexes) => { setDialog(null); onPick(indexes); }} />}
      {dialog === "swap" && run?.phase === "swap" && (
        <FrontierDialog label="Swap a Pokémon" eyebrow="BATTLE FACTORY" facility="factory" account={p} onClose={() => setDialog(null)}>
          <FactorySwap run={run} busy={busy} onNext={(swap) => { setDialog(null); onNext(swap); }} />
        </FrontierDialog>
      )}
    </>
  );
}

export function HallFacility({ player: p, busy, onStart, onNext, onLeave, autoOpen=false, onAutoOpen, requestGuide }) {
  const h = hallOf({ ...p, tower: p.tower });
  const run = h.run;
  const [dialog, setDialog] = useState(null); // "setup" | "type"
  const click = () => {
    if (!run) setDialog("setup");
    else if (run.phase === "battle" && run.cur) onNext(run.cur.type);
    else setDialog("type");
  };
  React.useEffect(()=>{if(autoOpen&&run){if(run.phase==="battle"&&run.cur)onNext(run.cur.type);else setDialog("type");onAutoOpen?.();}},[autoOpen,run?.id]);
  // This is a career count (one or more wins against a selected type), not
  // just the currently active streak. Preserve saved records and accept rank
  // progress from older normal runs that predate bestTypeRanks.
  const beaten = HALL_TYPES.filter(t =>
    Math.max(h.bestTypeRanks?.[t] || 0, run && !run.season?.ranked ? hallRankOf(run,t) : 0) > 0
  ).length;
  return (
    <>
      <FacilityCard
        facility="hall" retire={run ? onLeave : null} symbols={p.frontierExpansion === 1 ? h.symbols : undefined} art={<HallArt />} title="Battle Hall" cost={run ? "Resume" : costLabel(p, "hall")} busy={busy} onClick={()=>requestGuide?requestGuide("hall",!!run,click):click()} activeHelp={run&&<FrontierGuideButton facility="hall" account={p} busy={busy}/> }
        stats={[["Current streak", run?.wins || 0], ["Best streak", h.best || 0], ["Types beaten", `${beaten}/${HALL_TYPES.length}`]]}
      />
      {dialog === "setup" && <HallSetup player={p} busy={busy} onClose={() => setDialog(null)} onConfirm={async (id, builds) => { setDialog(null); await onStart([id], builds); setDialog("type"); }} />}
      {dialog === "type" && run && (
        <FrontierDialog label="Choose a type" eyebrow="BATTLE HALL" facility="hall" account={p} onClose={() => setDialog(null)}>
          <HallTypeChoice player={p} run={run} busy={busy} onPick={(type) => { setDialog(null); onNext(type); }} />
        </FrontierDialog>
      )}
    </>
  );
}

function FrontierDialog({ label, eyebrow, facility, account, onClose, children }) {
  return createPortal(
    <div className="catch-summary-backdrop" data-frontier-entry-surface="true" data-gesture-lock onClick={onClose}>
      <div className="panel catch-summary battle-setup frontier-dialog" data-refreshed-arrival="local" role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()}>
        <div className="catch-summary-heading">
          <span className="eyebrow">{eyebrow}</span>
          <div className="frontier-guide-controls">{facility&&<FrontierGuideButton facility={facility} account={account}/>}<button type="button" className="icon-button" onClick={onClose} aria-label="Close"><Icon name="close" /></button></div>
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
function RentalPicker({ run, account, busy, onClose, onConfirm }) {
  const [picked, setPicked] = useState([]);
  const size=formatTeamSize(formatOf(run));
  const toggle = (i) => setPicked((now) => (now.includes(i) ? now.filter((x) => x !== i) : now.length >= size ? now : [...now, i]));
  return (
    <FrontierDialog label="Choose your rentals" eyebrow="BATTLE FACTORY" facility="factory" account={account} onClose={onClose}>
      <p className="muted small">Pick {size} of these 6 rental Pokémon. {formatOf(run)==="doubles"?"First two selected lead. ":""}They are Lv. 50 and yours for this run only. After each win you may swap one for a Pokémon the beaten trainer used.</p>
      {picked.length>=2&&<div className="roster-order-action"><small>{picked.length}/{size} selected</small><RosterOrder ids={picked} getMon={i=>{const v=frontierMonView("factory",run.rentals[i]);return {...v,label:speciesLabel(v.species),subtitle:v.item};}} onOrder={setPicked} busy={busy} leadCount={formatOf(run)==="doubles"?2:1}/></div>}
      <ul className="frontier-rentals" aria-label="Rental Pokémon">
        {run.rentals.map((mon, i) => {
          const v = frontierMonView("factory", mon);
          const on = picked.includes(i);
          return (
            <li key={i}>
              <button type="button" className={`frontier-rental${on ? " on" : ""}`} aria-pressed={on} disabled={busy} onClick={() => toggle(i)}>
                <Sprite species={v.species} size={48} />
                <span className="frontier-rental-text"><MonDetails facility="factory" mon={mon} />{on && formatOf(run)==="doubles"&&<small>{picked.indexOf(i)<2?"Lead":"Reserve"}</small>}</span>
                {on && <span className="ix-check" aria-hidden="true"><Icon name="check" size={14} /></span>}
              </button>
            </li>
          );
        })}
      </ul>
      <button type="button" className="btn primary" disabled={busy || picked.length !== size} onClick={() => onConfirm(picked)}>
        {picked.length === size ? "Start the first battle" : `Choose ${size} (${picked.length} chosen)`}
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
export function HallSetup({ player: p, busy, onClose, onConfirm, ranked=false }) {
  const [picked, setPicked] = useState([]);
  const [tab, setTab] = useState("collection");
  const [builds, setBuilds] = useState({}); // worn in the Hall only, never saved on the Pokémon
  const build = picked[0] ? builds[picked[0]] || null : null;
  const toggle = (id) => { setBuilds({}); setPicked((now) => (now.includes(id) ? [] : [id])); };
  const problem = picked.length === 1 ? facilityEntryProblem(p, "hall", picked,Date.now(),ranked) : "Choose 1 Pokémon.";
  return createPortal(
    <div className="catch-summary-backdrop" data-frontier-entry-surface="true" data-gesture-lock onClick={onClose}>
      <div className="panel catch-summary battle-setup tower-setup frontier-team-picker" data-popup-layout="framed" data-refreshed-arrival="local" role="dialog" aria-modal="true" aria-label="Enter the Battle Hall" onClick={(e) => e.stopPropagation()}>
        <div className="catch-summary-heading">
          <span className="eyebrow">BATTLE HALL</span>
          <div className="frontier-guide-controls"><FrontierGuideButton facility="hall" account={p} busy={busy}/><button type="button" className="icon-button" onClick={onClose} aria-label="Close"><Icon name="close" /></button></div>
        </div>
        <div className="tower-setup-scroll">
          <h2>Pick your Pokémon</h2>
          <p className="muted small">One Pokémon, at its own level. Before each battle you pick a type to face. Win to raise that type’s rank, and its challengers get stronger. No Bag items.</p>
          <SourceTabs value={tab} onChange={setTab} />
          {tab === "collection" ? (
            <TeamPicker player={p} selected={picked} max={1} busy={busy} onToggle={toggle} canPick={c=>!frontierReservationReason(p,c.id,"hall")} note={c=>frontierReservationReason(p,c.id,"hall")}/>
          ) : (
            <CompetitivePicker player={p} max={1} picked={picked} builds={builds} busy={busy} canPick={c=>!frontierReservationReason(p,c.id,"hall")} note={c=>frontierReservationReason(p,c.id,"hall")} onChange={(ids, b) => { setPicked(ids); setBuilds(b); }} />
          )}
        </div>
        <div className="tower-setup-footer">
          {problem && <p className="small frontier-problem" role="status">{problem}</p>}
          <button type="button" className="btn primary" disabled={busy || !!problem} onClick={() => onConfirm(picked[0], build ? { [picked[0]]: build } : {})}>
            Start {ranked || p.simulated || frontierFreeToday(p, "hall") ? "(free run)" : `(${FRONTIER_TICKETS} ticket)`}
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
export function FrontierResult({ result, trainer, player: p, totalBp, busy, error, onNext, onDone }) {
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
    <FrontierResultCard
      label={`${name} result`}
      lost={result.lost}
      trainer={trainer}
      title={result.lost ? "Streak over" : result.roundDone ? `Round ${round} complete!` : `Battle ${result.battle} won!`}
      subtitle={result.lost
        ? `You won ${result.wins} in a row. Best streak: ${result.best}.`
        : print
          ? `You beat ${facility === "factory" ? "Factory Head Thorton" : "Hall Matron Argenta"} and earned the ${print}!`
          : trainer?.name ? `Defeated ${trainer.name}.` : `${result.wins} in a row.`}
      bp={result.roundDone ? result.bp : 0}
      total={totalBp}
      moneyNote={result.money > 0 ? { amount: `₽${result.money.toLocaleString()}` } : null}
      progress={{ done: result.roundDone ? perRound : inRound, total: perRound, text: result.roundDone ? `Round ${round} cleared` : `Round ${round} · ${inRound} of ${perRound} battles` }}
      streak={result.wins}
      best={result.best}
      newBest={!result.lost && result.best === result.wins && result.wins > 1}
      notes={[result.type && `${result.type} rank ${result.rank}${result.rank >= HALL_MAX_RANK ? " (top rank)" : ""}`].filter(Boolean)}
      footnote={!result.roundDone ? "Battle Points come at the end of the round" : undefined}
      busy={busy}
      error={error}
      onDone={onDone}
    >
      {!result.lost && facility === "factory" && run?.phase === "swap" && <FactorySwap run={run} busy={busy} onNext={onNext} />}
      {!result.lost && facility === "hall" && run && <HallTypeChoice player={p} run={run} busy={busy} onPick={onNext} />}
    </FrontierResultCard>
  );
}
