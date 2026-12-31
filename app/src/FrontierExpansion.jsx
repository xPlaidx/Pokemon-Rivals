import { FrontierFormat } from "./FrontierFormat";
import FrontierFacilityCard from "./FrontierFacilityCard";
import {FrontierGuideButton} from "./FrontierGuide";
import React, { useEffect, useState } from "react";
import { Icon, Sprite } from "./art";
import { BackButton } from "./ui";
import { ItemIcon } from "./item-art";
import FrontierResultCard from "./FrontierResultCard";
import { speciesLabel } from "../shared/game-data.js";
import { BRAIN_BATTLES, BATTLES_PER_ROUND } from "../shared/battle-tower.js";
import { FACILITIES, FACILITY_NAMES, FACTORY_BRAIN_BATTLES, HALL_BRAIN_BATTLES } from "../shared/frontier-facilities.js";
import { frontierBestWins, frontierCareerWins, frontierFacilityRecord } from "../shared/frontier-records.js";
import { ARCADE_TILES, CASTLE_PRICES, CASTLE_POINTS_PER_WIN, EXPANSION_NAMES, WINS_FOR_PRINT, expansionFreeToday } from "../shared/frontier-expansion.js";
import "./frontier-expansion.css";

const PASSPORT_METALS = ["silver", "gold"];
const passportBrackets = { tower:BRAIN_BATTLES, factory:FACTORY_BRAIN_BATTLES, hall:HALL_BRAIN_BATTLES, castle:WINS_FOR_PRINT, arcade:WINS_FOR_PRINT, pyramid:{10:"silver",30:"gold"} };
const passportFacilities=(p,format)=>format==="doubles"?FACILITIES.filter(f=>f!=="hall"):[...FACILITIES,...(p.pyramidVersion===1?["pyramid"]:[])];
const passportCount = (p,format="singles") => passportFacilities(p,format).reduce((n,f)=>n+PASSPORT_METALS.filter(m=>frontierFacilityRecord(p,f,format)?.symbols?.[m]).length,0);
const metalName = m => m === "gold" ? "Gold" : "Silver";

export function FacilityMarks({ symbols, facility }) {
  if (!PASSPORT_METALS.some(m=>symbols?.[m])) return null;
  return <span className="frontier-passport-marks facility-earned-marks">{PASSPORT_METALS.filter(m=>symbols[m]).map(m=>
    <span key={m} data-metal={m}>{metalName(m)} {facility === "tower" ? "Symbol" : "Print"}</span>)}</span>;
}
const passportMotifs = {
  tower:"M5 20V8h3V4h3v4h2V4h3v4h3v12ZM10 20v-5h4v5",
  factory:"M3 20V11l5 3V9l5 4V8l4 3V4h3l1 16ZM6 17h1m4 0h1m4 0h1",
  hall:"M3 19h18M5 16l3-9 4 5 4-5 3 9ZM12 4v3",
  castle:"M3 20V8h4v3h3V5h4v6h3V8h4v12ZM10 20v-4h4v4",
  arcade:"M4 6h16v12H4ZM8 9v6m-3-3h6m4 2h.01M18 10h.01",
  pyramid:"M2 20 12 4l10 16H2Zm3-5h14M8 10h8M10 20v-4h4v4",
};
function PassportSeal({ facility, size = 30 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={passportMotifs[facility]}/></svg>;
}
export function FrontierPassport({ player, onOpen }) {
  return <button type="button" className="panel frontier-shortcut frontier-passport-tile" onClick={onOpen}>
    <strong>Frontier<br/>Passport</strong>
    <span className="frontier-shortcut-tag">{player.frontierDoubles===1?passportCount(player)+passportCount(player,"doubles"):passportCount(player)}/{passportFacilities(player,"singles").length*2+(player.frontierDoubles===1?passportFacilities(player,"doubles").length*2:0)} marks</span>
  </button>;
}
export function FrontierPassportPage({ player, onBack }) {
  const [format,setFormat]=useState("singles");
  const facilities=passportFacilities(player,format),total=facilities.length*2,count=passportCount(player,format);
  return <section className="region-browser passport-page passport-folio">
    <header className="subpage-heading"><BackButton label="Back to Battle Frontier" onClick={onBack}/><h1 className="page-title">Frontier Passport</h1></header>
    {player.frontierDoubles===1&&<FrontierFormat value={format} onChange={setFormat}/>}
    <section className="panel passport-cover" aria-label="Passport progress">
      <span className="passport-cover-art" aria-hidden="true"><PassportSeal facility="tower" size={56}/></span>
      <span className="eyebrow">BATTLE FRONTIER</span>
      <h2>Frontier Collection</h2>
      <p><strong>{count}</strong> / {total} marks collected</p>
      <div className="passport-progress" aria-hidden="true">{Array.from({length:total},(_,i)=><i key={i} data-earned={i<count}/>)}</div>
    </section>
    <div className="passport-sheets" aria-label="Passport records">
      {facilities.map(facility=>{
        const record = frontierFacilityRecord(player,facility,format);
        const best = frontierBestWins(record), wins = frontierCareerWins(player,facility,format);
        const minimum = wins > 0 && record?.totalWins == null && !(format==="singles"&&facility === "tower" && player.quests?.extra?.life?.towerWins >= best);
        return <section className="panel passport-sheet" key={facility} data-facility={facility} aria-label={facility==="pyramid"?"Battle Pyramid":FACILITY_NAMES[facility]}>
          <div className="passport-sheet-heading"><span className="passport-index"><PassportSeal facility={facility} size={19}/></span><div><h3>{facility==="pyramid"?"Battle Pyramid":FACILITY_NAMES[facility]}</h3><small>{facility==="pyramid"?("Best floor: "+(record?.best||"—")+" · Champions "+(record?.champions||[]).length+"/3"):<>Best streak: {best || "—"} · {minimum ? "At least " : ""}{wins} {wins===1 ? "win" : "wins"}</>}</small></div></div>
          <div className="passport-stamps">{PASSPORT_METALS.map(m=>{
            const earned=!!record?.symbols?.[m], threshold=Object.keys(passportBrackets[facility]).find(w=>passportBrackets[facility][w]===m);
            return <div className="passport-stamp" key={m} data-metal={m} data-earned={earned}><span className="passport-stamp-art"><PassportSeal facility={facility} size={20}/></span><span><strong>{metalName(m)} {facility==="tower"?"Symbol":"Print"}</strong><small>{earned ? "Earned" : facility==="pyramid"?"Defeat Act "+(m==="silver"?"I":"III")+" Champion · floor "+threshold:`Win battle ${threshold}`}</small></span></div>;
          })}</div>
        </section>;
      })}
    </div>
  </section>;
}

function ExpansionArt({ facility }) {
  const castle = facility === "castle";
  return (
    <svg className="frontier-art" viewBox="0 0 360 170" preserveAspectRatio="xMaxYMid slice" aria-hidden="true" focusable="false">
      {castle ? <>
        <rect width="360" height="170" fill="#34324b" />
        <circle cx="303" cy="45" r="34" fill="#f7d38a" opacity=".62" />
        <path d="M192 170v-75h14V58h11v13h11V58h11v36h15V36h11v12h12V36h11v12h12V36h11v59h17V61h10v12h11V61h11v109z" fill="#17152b" stroke="#bda271" strokeWidth="2" />
        <path d="M265 170v-25q0-26 18-26t18 26v25zM267 71h10v18h-10zm23 0h10v18h-10zM215 102h10v16h-10zm125 0h10v16h-10z" fill="#ebc37a" />
        <path d="M172 170l90-49m48 49l49-42m-112 42l38-30" stroke="#7b6f83" opacity=".7" />
      </> : <>
        <rect width="360" height="170" fill="#25284b" />
        <path d="M179 168 292 50h83v118" fill="#333469" stroke="#927ce1" strokeWidth="3" />
        <g fill="#98e7f0" opacity=".82">
          {[0, 1, 2, 3, 4, 5].map(i => <path key={i} d="M0 0h24l-12 13H-12z" transform={`translate(${292 - (i % 3) * 24 + (i >= 3 ? 26 : 0)} ${70 + (i % 3) * 24 + (i >= 3 ? 10 : 0)})`} fill={i === 3 ? "#fde397" : undefined} />)}
        </g>
        <path d="m300 54 15-24m12 23 14-16m2 34 22-6m-114 40-41 41" stroke="#bdacff" strokeWidth="3" strokeLinecap="round" />
        <path d="M189 153h170 M230 126h130 M258 99h101" stroke="#a6d2ff" opacity=".28" />
      </>}
    </svg>
  );
}

function useReduceMotion() {
  const query = "(prefers-reduced-motion: reduce)";
  const [reduced, setReduced] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const change = event => setReduced(event.matches);
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  return reduced;
}
function ArcadeBoard({ run, busy, onStop }) {
  const reduced = useReduceMotion();
  const [paused, setPaused] = useState(false);
  const [cursor, setCursor] = useState(0);
  const [stopping, setStopping] = useState(false);
  const locked = run.tile != null;
  const moving = !paused && !reduced && !locked && !stopping && !busy;
  useEffect(() => {
    if (!moving) return;
    const timer = setInterval(() => setCursor(value => (value + 1) % ARCADE_TILES.length), 285);
    return () => clearInterval(timer);
  }, [moving]);
  const stop = async tile => {
    setStopping(true);
    try { await onStop(tile, run.wins + 1, run.id); } finally { setStopping(false); }
  };
  return (
    <div className="arcade-board">
      <p className="muted small">{locked ? "Both sides play under the same conditions." : "Stop the board to set the opening weather before choosing your lead."}</p>
      <div className="arcade-tiles" aria-label="Arcade weather board">
        {ARCADE_TILES.map(({ label, weather }, i) => {
          const active = locked ? run.tile === i : moving || stopping ? cursor === i : false;
          const badge = <><span aria-hidden="true" className={`arcade-tile-mark weather-${weather || "none"}`}>{({ raindance: "☂", sunnyday: "☀", sandstorm: "≋", hail: "❄" })[weather] || "◇"}</span><strong>{label}</strong></>;
          return <div key={i} className={`arcade-tile${active ? " active" : ""}`}>{badge}</div>;
        })}
      </div>
      {locked ? <div className="arcade-outcome" role="status"><strong>{ARCADE_TILES[run.tile].label}</strong><span>{ARCADE_TILES[run.tile].hint}</span></div> : <div className="frontier-actions">
        <button type="button" className="btn primary" disabled={busy || stopping} onClick={() => stop(reduced || paused ? null : cursor)}>Stop the board</button>
        {!reduced && !paused && <button type="button" className="btn secondary" disabled={busy || stopping} onClick={() => setPaused(true)}>Use still board</button>}
      </div>}
    </div>
  );
}

function ExpansionTeam({ player, run, lead, onLead, busy, castle }) {
  return <div className="frontier-expansion-team" role="group" aria-label="Choose your lead Pokémon">
    {run.team.map(({ id, state }) => {
      const mon = player.party.find(m => m.id === id);
      const name = mon ? mon.nickname || speciesLabel(mon.species) : "Unavailable";
      const condition = castle ? ` ${state ? `${state.hp}/${state.maxhp} HP` : "Full HP"}${run.loan?.id === id ? " · Loan" : ""}` : "";
      return <button key={id} type="button" aria-label={name + condition} aria-pressed={Array.isArray(lead)?lead.includes(id):id === lead} disabled={busy || !mon || state?.hp <= 0} className="frontier-expansion-mon" onClick={() => onLead(id)}>
        {mon && <Sprite species={mon.species} shiny={mon.shiny} form={mon.form} gender={mon.gender} size={38} />}
        <strong>{name}</strong>
        {castle && <small>{condition.trim()}</small>}
      </button>;
    })}
  </div>;
}

function CastleDesk({ run, player, busy, onService }) {
  const [target, setTarget] = useState("");
  const id = run.team.some(m => m.id === target) ? target : run.team[0].id;
  const mon = run.team.find(m => m.id === id);
  return <section className="castle-desk" aria-label="Castle service desk">
    <header><strong>Service desk</strong><span className="status-chip frontier-bp">{run.cp} CP</span></header>
    <p className="muted small">HP and PP carry over. Earn {CASTLE_POINTS_PER_WIN} CP each win and spend them during this run.</p>
    <label className="castle-target"><span>Pokémon</span><select value={id} onChange={e => setTarget(e.target.value)}>
      {run.team.map(({ id }) => {
        const m = player.party.find(c => c.id === id);
        return <option key={id} value={id}>{m ? m.nickname || speciesLabel(m.species) : "Unavailable"}</option>;
      })}
    </select></label>
    <div className="castle-services">
      {[
        ["heal", "Restore HP", !mon?.state || (mon.state.hp === mon.state.maxhp && !mon.state.status)],
        ["pp", "Restore PP", !Object.keys(mon?.state?.pp || {}).length],
        ["scout", "Scout the next team", !!run.scouted],
        ["borrow", "Borrow Sitrus Berry", !!run.loan],
      ].map(([action, label, blocked]) => <button key={action} type="button" className="btn secondary" disabled={busy || blocked || run.cp < CASTLE_PRICES[action]} onClick={() => onService(action, id, run.wins + 1, run.id)}><span>{label}</span><b>{CASTLE_PRICES[action]} CP</b></button>)}
    </div>
    {run.scouted && <div className="castle-scout" aria-label="Scouted opposing team">{run.scouted.map(species => <span key={species}><Sprite species={species} size={31} />{speciesLabel(species)}</span>)}</div>}
    {run.loan && <div className="castle-loan"><ItemIcon id={run.loan.item} size={24} /> Loan lasts one battle; Bag items are unaffected.</div>}
  </section>;
}

export function ExpansionFacility({ facility, player, busy, onRequestTeam, onNext, onLeave, onStop, onService }) {
  const [wantedLead, setWantedLead] = useState(null);
  const castle = facility === "castle";
  const record = player.tower?.[facility];
  const run = record?.run;
  const [expanded, setExpanded] = useState(!!run);
  useEffect(() => { setExpanded(!!run); setWantedLead(null); }, [run?.id]);
  const name = EXPANSION_NAMES[facility];
  const doubles=run?.format==="doubles";
  const validLeads=Array.isArray(wantedLead)?wantedLead.filter(id=>run?.team.some(m=>m.id===id&&(!m.state||m.state.hp>0))):[];
  const lead = doubles?(run?.phase==="battle"?run.leads:validLeads):run?.phase === "battle" ? run.lead : run?.team.find(m => m.id === wantedLead && (!m.state || m.state.hp > 0))?.id ?? null;
  const chooseLead=id=>doubles?setWantedLead(validLeads.includes(id)?validLeads.filter(x=>x!==id):[...validLeads.slice(-1),id]):setWantedLead(id);
  return (
    <FrontierFacilityCard facility={facility} name={name} art={<ExpansionArt facility={facility} />} busy={busy}
      expanded={run ? expanded : undefined} onOpen={() => run ? setExpanded(!expanded) : onRequestTeam(facility)}
      retire={run ? () => onLeave(facility) : null} format={run?.format} activeHelp={run&&<FrontierGuideButton facility={facility} account={player} busy={busy}/>}
      details={run && expanded ? <div className="frontier-expansion-prep" key={`${run.id}-${run.wins}`}>
        <h3>Round {Math.floor(run.wins / BATTLES_PER_ROUND) + 1} · Battle {(run.wins % BATTLES_PER_ROUND) + 1} of {BATTLES_PER_ROUND}</h3>
        {castle && run.phase === "ready" && <CastleDesk run={run} player={player} busy={busy} onService={onService} />}
        {!castle && <ArcadeBoard run={run} busy={busy} onStop={onStop} />}
        {(castle || run.tile != null) && <>
          {run.phase !== "battle" && <><p className="muted small">{doubles?"Choose two lead Pokémon.":"Choose who goes out first."}</p><ExpansionTeam player={player} run={run} lead={lead} onLead={chooseLead} busy={busy} castle={castle} /></>}
          <button type="button" className="btn primary" disabled={busy || (doubles?lead?.length!==2:!lead)} onClick={() => onNext(facility, lead)}>{run.phase === "battle" ? "Resume battle" : "Start battle"}</button>
        </>}
      </div> : null}>
        <span className="frontier-facility-content">
          <span className="frontier-facility-heading">
            <span className="frontier-facility-title">{name}{doubles&&<span className="frontier-hidden-format"> · Doubles</span>}</span>
            <span className="frontier-facility-cost">{run ? "Resume" : expansionFreeToday(player, facility) ? "Free" : "1 Ticket"}</span>
            <Icon name="chevron" size={18} className="frontier-facility-chevron" />
          </span>
          <span className="frontier-facility-stats">
            <span><small>Current streak</small><strong>{run?.wins || 0}</strong></span>
            <span data-primary="true"><small>Best streak</small><strong>{(doubles?record?.doubles?.best:record?.best) || 0}</strong></span>
            <span><small>Per win</small><strong>+1 BP</strong></span>
          </span>
          <FacilityMarks symbols={doubles?record?.doubles?.symbols:record?.symbols} facility={facility}/>
        </span>
    </FrontierFacilityCard>
  );
}

export function ExpansionResult({ result, trainer, player, busy, error, onDone, onRest }) {
  const round = Math.floor(Math.max(0, result.wins - 1) / BATTLES_PER_ROUND) + 1;
  const position = ((Math.max(1, result.wins) - 1) % BATTLES_PER_ROUND) + 1;
  const name = EXPANSION_NAMES[result.facility];
  return <FrontierResultCard
    label={`${name} result`} lost={result.lost} trainer={trainer}
    title={result.lost ? "Streak over" : result.roundDone ? `Round ${round} complete!` : `Battle ${result.battle} won!`}
    subtitle={result.lost ? `You won ${result.wins} in a row. Best streak: ${result.best}.` : `Defeated ${trainer?.name || "the challenger"}.`}
    total={player.tower?.bp} bp={result.bp} moneyNote={result.money > 0 ? { amount: `₽${result.money.toLocaleString()}` } : null}
    progress={{ done: position, total: BATTLES_PER_ROUND, text: `Round ${round} · ${position} of ${BATTLES_PER_ROUND} battles` }}
    streak={result.wins} best={result.best} newBest={!result.lost && result.best === result.wins && result.wins > 1}
    notes={[result.cp && `+${result.cp} Castle Points`, result.symbol && `${result.symbol === "gold" ? "Gold" : "Silver"} Print recorded in your Passport`].filter(Boolean)}
    busy={busy} error={error} onDone={result.lost ? onDone : onRest} onNext={onDone} nextLabel={result.facility === "castle" ? "Open Castle service desk" : "Set the next Arcade board"}
  />;
}
