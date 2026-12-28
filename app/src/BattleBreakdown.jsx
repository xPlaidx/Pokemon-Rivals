import React, { useId, useState } from "react";
import { FitSprite, Icon } from "./art";
import { ItemIcon } from "./item-art";
import { ITEMS } from "../shared/items.js";
import { speciesLabel } from "../shared/game-data.js";
import "./battle-breakdown.css";

const STAT_ROWS = [
  ["damageDealt", "Damage dealt", true], ["damageTaken", "Damage taken", true],
  ["knockouts", "Knockouts"], ["hpRestored", "HP restored", true],
  ["criticalHits", "Critical hits"],
];
const formatNumber = new Intl.NumberFormat();
const displayStat = (value, percent = false) =>
  Number.isFinite(value) && value >= 0 ? `${formatNumber.format(value)}${percent ? "%" : ""}` : "—";
const pokemonName = mon => mon.name || speciesLabel(mon.species);
const hpIsPercent = breakdown => breakdown.hpUnit === "percent";
const hasTeams = breakdown => Array.isArray(breakdown?.teams) && breakdown.teams.length > 0;
const teamPokemon = team => Array.isArray(team?.pokemon) ? team.pokemon.filter(mon => mon?.species) : [];
const monStats = mon => [...STAT_ROWS, ["fieldTurns", "Field turns"]].map(([key, title, hp]) => [title, mon?.stats?.[key], hp]);

function ChartIcon() {
  return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 4v16h16M9 15v-4m4 4V7m4 8V9" /></svg>;
}

function BreakdownCard({ title, subtitle, children, onToggle }) {
  const [open, setOpen] = useState(false);
  const bodyId = useId();
  return <section className="panel breakdown-card" aria-label={title}>
    <button type="button" className="breakdown-trigger" aria-expanded={open} aria-controls={bodyId} onClick={() => {
      if (!open) onToggle?.();
      setOpen(!open);
    }}>
      <span className="breakdown-icon"><ChartIcon /></span>
      <span className="breakdown-trigger-copy"><strong>{title}</strong><small>{subtitle}</small></span>
      <span className="breakdown-caret"><Icon name="chevron" size={17} aria-hidden="true" /></span>
    </button>
    <div id={bodyId} hidden={!open} className="breakdown-body">
      {open && children}
    </div>
  </section>;
}

function PokemonArt({ mon, size = 32 }) {
  return <span aria-hidden="true"><FitSprite species={mon.species} form={mon.form} gender={mon.gender} shiny={mon.shiny} size={size} pad={2} /></span>;
}

function StatsGrid({ metrics, percent }) {
  return <dl className="breakdown-stats">{metrics.map(([label, value, hp]) =>
    <div key={label}><dt>{label}</dt><dd>{displayStat(value, hp && percent)}</dd></div>
  )}</dl>;
}

function MoveRows({ moves, percent }) {
  const list = Array.isArray(moves) ? moves.filter(move => move?.name && move.uses > 0) : [];
  if (!list.length) return null;
  return <ul className="breakdown-moves" aria-label="Moves used">{list.map(move => {
    const outcomes = [
      [move.superEffective, "super effective"], [move.resisted, "resisted"], [move.immune, "immune"],
    ].filter(([count]) => count > 0).map(([count, label]) => `${count} ${label}`);
    const hits = Number.isFinite(move.hits) ? `${displayStat(move.hits)} hit${move.hits === 1 ? "" : "s"} / ` : "";
    const uses = `${displayStat(move.uses)} use${move.uses === 1 ? "" : "s"}`;
    return <li key={move.id || move.name}>
      <div><strong>{move.name}</strong><small>{move.support ? uses : hits + uses}{move.damage > 0 && ` · ${displayStat(move.damage, percent)} damage`}</small></div>
      {outcomes.length ? <span>{outcomes.join(" · ")}</span> : move.support ? <span>Support</span> : null}
    </li>;
  })}</ul>;
}

function PokemonDetail({ mon, percent }) {
  return <section className="breakdown-detail" aria-label={`${pokemonName(mon)} breakdown`}>
    <strong>{pokemonName(mon)}</strong>
    <StatsGrid metrics={monStats(mon)} percent={percent} />
    <MoveRows moves={mon.moves} percent={percent} />
  </section>;
}

function MVP({ team, mons }) {
  const mon = mons.find(m => m.id === team.mvp);
  if (!mon) return null;
  const reason = [
    mon.stats?.knockouts > 0 && `${displayStat(mon.stats.knockouts)} knockout${mon.stats.knockouts === 1 ? "" : "s"}`,
    mon.stats?.damageDealt > 0 && mons.every(other => (other.stats?.damageDealt || 0) <= mon.stats.damageDealt) && "Most damage",
    mon.stats?.hpRestored > 0 && mons.every(other => (other.stats?.hpRestored || 0) <= mon.stats.hpRestored) && "Most HP restored",
  ].filter(Boolean).slice(0, 2).join(" · ");
  return <div className="breakdown-mvp">
    <PokemonArt mon={mon} size={42} />
    <div><strong>{pokemonName(mon)}</strong>{reason && <small>{reason}</small>}</div>
    <span className="breakdown-mvp-badge">MVP</span>
  </div>;
}

function OpponentRecap({ data }) {
  return <div className="recap-opponent">
    <h4>{data.trainer}</h4>
    <ul className="recap-lineup" aria-label="Opponent Pokémon">
      {teamPokemon(data).map(mon => <li key={mon.id} className="recap-mon">
        <div className="recap-mon-head"><PokemonArt mon={mon} size={34}/><strong>{pokemonName(mon)}</strong>
          <div className="recap-item">
            <small>Starting held item</small>
            <span>{ITEMS[mon.item?.id] && <ItemIcon id={mon.item.id} size={17}/>}{mon.item?.name || "No held item"}</span>
          </div>
        </div>
        {mon.moves.length ? <ul className="recap-move-pills" aria-label="Moves used">
          {mon.moves.map(name => <li key={name}>{name}</li>)}
        </ul> : <p className="recap-no-moves">No moves used</p>}
      </li>)}
    </ul>
  </div>;
}

export function SoloBattleBreakdown({ breakdown, opponentRecap, player }) {
  const [pick, setPick] = useState(null);
  const [tab, setTab] = useState("your-team");
  const team = hasTeams(breakdown) && (breakdown.teams.find(row => row.trainer === player) || breakdown.teams[0]);
  const mons = teamPokemon(team), selected = mons.find(mon => mon.id === pick);
  const hasYourTeam = !!team && mons.length > 0;
  const hasOpponent = teamPokemon(opponentRecap).length > 0;
  if (!hasYourTeam && !hasOpponent) return null;
  const percent = breakdown?.hpUnit === "percent";
  const showOpponent = hasOpponent && (tab === "opponent" || !hasYourTeam);
  return <BreakdownCard title="Battle Breakdown" subtitle={hasOpponent ? "Your team and opponent loadout" : "How your team did"}
    onToggle={() => { setPick(null);setTab("your-team"); }}>
    {hasYourTeam && hasOpponent && <div className="breakdown-tabs" role="group" aria-label="Battle Breakdown view">
      <button type="button" aria-pressed={!showOpponent} onClick={()=>setTab("your-team")}>Your team</button>
      <button type="button" aria-pressed={showOpponent} onClick={()=>setTab("opponent")}>Opponent</button>
    </div>}
    {showOpponent ? <OpponentRecap data={opponentRecap}/> : <>
      <MVP team={team} mons={mons} />
      <StatsGrid metrics={[
        ...STAT_ROWS.map(([key, label, hp]) => [label, team.stats?.[key], hp]), ["Battle turns", breakdown.turns],
      ]} percent={percent} />
      <div>
        <h4 className="breakdown-subhead">Your Pokémon</h4>
        <div className="breakdown-team" role="group" aria-label="Pokémon that appeared">
          {mons.map(mon => <button key={mon.id} type="button" aria-pressed={mon.id === pick}
            onClick={() => setPick(mon.id === pick ? null : mon.id)}>
            <PokemonArt mon={mon} /><span>{pokemonName(mon)}</span>
          </button>)}
        </div>
      </div>
      {selected && <PokemonDetail mon={selected} percent={percent} />}
    </>}
  </BreakdownCard>;
}

const roomGames = room => {
  const history = Array.isArray(room.breakdowns) ? room.breakdowns : [];
  const rows = history.flatMap((data, index) =>
    Number.isInteger(data?.game) && data.game > 0 && hasTeams(data.breakdown)
      ? [{ game: data.game, id: data.id || `history-${index}`, breakdown: data.breakdown }]
      : []);
  const game = room.series?.game || 1;
  if (room.battle?.ended && hasTeams(room.battle.breakdown) &&
      !rows.some(row => row.id === room.id || (history.every(data => !data?.id) && row.game === game))) {
    rows.push({ game, id: room.id || "current", breakdown: room.battle.breakdown });
  }
  rows.sort((a, b) => a.game - b.game);
  const counts = new Map(), attempts = new Map();
  for (const row of rows) counts.set(row.game, (counts.get(row.game) || 0) + 1);
  return rows.map(row => {
    const attempt = (attempts.get(row.game) || 0) + 1;
    attempts.set(row.game, attempt);
    return { ...row, label: `Game ${row.game}${counts.get(row.game) > 1 ? ` · Try ${attempt}` : ""}` };
  });
};

function TrainerHeader({ me, other }) {
  return <div className="breakdown-trainers">
    <div><strong>You</strong><small>{me.trainer}</small></div>
    <div><strong>{other.trainer}</strong><small>Opponent</small></div>
  </div>;
}

function PartyColumn({ team, selected, choose, percent, owner }) {
  const mons = teamPokemon(team);
  return <ul className="breakdown-contributors" aria-label={`${owner ? "Your" : team.trainer + "’s"} Pokémon`}>
    {mons.map(mon => <li key={mon.id}>
      <button type="button" aria-pressed={mon.id === selected} onClick={() => choose(mon.id === selected ? null : mon.id)}>
        <PokemonArt mon={mon} size={29} /><span><strong>{pokemonName(mon)}</strong>
          <small>{displayStat(mon.stats?.damageDealt, percent)} damage · {displayStat(mon.stats?.knockouts)} KO</small></span>
      </button>
    </li>)}
    {!mons.length && <li className="breakdown-muted">No Pokémon appeared.</li>}
  </ul>;
}

function CompareValue({ value, percent, leading }) {
  return <td>{leading
    ? <span className="breakdown-leading-value">{displayStat(value, percent)}<span className="sr-only"> (better result)</span></span>
    : displayStat(value, percent)}</td>;
}

function CompareGame({ breakdown, player }) {
  const [view, setView] = useState("totals");
  const [opponent, setOpponent] = useState(null);
  const [pick, setPick] = useState(null);
  const me = breakdown.teams.find(team => team.trainer === player);
  const others = breakdown.teams.filter(team => team.trainer !== player);
  const other = others.find(team => team.trainer === opponent) || others[0];
  if (!me || !other) return null;
  const percent = hpIsPercent(breakdown), team = pick?.mine ? me : other;
  const mon = teamPokemon(team).find(item => item.id === pick?.id);
  return <>
    <div className="breakdown-tabs" role="group" aria-label="Comparison view">
      <button type="button" aria-pressed={view === "totals"} onClick={() => setView("totals")}>Team totals</button>
      <button type="button" aria-pressed={view === "pokemon"} onClick={() => setView("pokemon")}>Pokémon</button>
    </div>
    {others.length > 1 && <label className="breakdown-opponent">
      Compare with<select value={other.trainer} onChange={e => { setPick(null); setOpponent(e.target.value); }}>
        {others.map(team => <option key={team.trainer} value={team.trainer}>{team.trainer}</option>)}
      </select>
    </label>}
    <TrainerHeader me={me} other={other} />
    {view === "totals" ?
      <table className="breakdown-compare" aria-label="Trainer totals">
        <colgroup><col/><col/><col/></colgroup>
        <thead><tr><th scope="col"><span className="sr-only">{me.trainer}</span></th><th scope="col"><span className="sr-only">Metric</span></th><th scope="col"><span className="sr-only">{other.trainer}</span></th></tr></thead>
        <tbody>{STAT_ROWS.map(([key, heading, hp]) => {
          const left = me.stats?.[key], right = other.stats?.[key];
          const units = percent && hp;
          const comparable = Number.isFinite(left) && left >= 0 && Number.isFinite(right) && right >= 0
            && displayStat(left, units) !== displayStat(right, units);
          const lowerWins = key === "damageTaken";
          return <tr key={key}>
            <CompareValue value={left} percent={units} leading={comparable && (lowerWins ? left < right : left > right)} />
            <th scope="row">{heading}</th>
            <CompareValue value={right} percent={units} leading={comparable && (lowerWins ? right < left : right > left)} />
          </tr>;
        })}</tbody>
      </table> : <>
      <div className="breakdown-lineups">
        <PartyColumn team={me} selected={pick?.mine ? pick.id : null} choose={id => setPick(id ? { id, mine: true } : null)} percent={percent} owner />
        <PartyColumn team={other} selected={pick && !pick.mine ? pick.id : null} choose={id => setPick(id ? { id, mine: false } : null)} percent={percent} />
      </div>
      {mon && <PokemonDetail mon={mon} percent={percent} />}
      <p className="breakdown-note">Only Pokémon that appeared. Unrevealed moves and items stay private.</p>
    </>}
    {percent && <p className="breakdown-note">HP values are summed percentages of individual HP bars, not exact HP.</p>}
  </>;
}

export function FriendBattleBreakdown({ room, player }) {
  const [activeGame, setActiveGame] = useState(null);
  if (!room?.battle?.ended) return null;
  const games = roomGames(room).filter(({ breakdown }) => breakdown.teams.some(team => team.trainer === player) && breakdown.teams.length > 1);
  const current = games.find(({ id }) => id === activeGame) || games[games.length - 1];
  if (!current) return null;
  return <BreakdownCard title="Compare Battlers" subtitle={room.series ? "Game-by-game breakdown" : "How both teams did"} onToggle={() => setActiveGame(null)}>
    {room.series && <div className="breakdown-games" role="group" aria-label="Game to compare">
      <span>Best of three</span>
      {games.map(({ id, label }) => <button key={id} type="button" aria-pressed={current.id === id} onClick={() => setActiveGame(id)}>{label}</button>)}
    </div>}
    <CompareGame key={current.id} breakdown={current.breakdown} player={player} />
  </BreakdownCard>;
}
