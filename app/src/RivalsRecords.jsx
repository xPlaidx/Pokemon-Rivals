import React, { useState } from "react";
import { Icon } from "./art";
import { FriendBattleBreakdown } from "./BattleBreakdown";
import { BATTLE_ROOM_FORMATS } from "../shared/battle-rooms";
import "./rivals-records.css";

const COUNT = { wins: 0, losses: 0, draws: 0 };
const sum = records => Object.values(records || {}).reduce((a, row) => ({
  wins: a.wins + (row?.wins || 0),
  losses: a.losses + (row?.losses || 0),
  draws: a.draws + (row?.draws || 0),
}), COUNT);
const count = (records, format) => format ? records?.[format] || COUNT : sum(records);
const summary = ({ wins, losses, draws }) => `${wins} W · ${losses} L${draws ? ` · ${draws} D` : ""}`;
const fullSummary = ({wins, losses, draws}) => `${wins} ${wins === 1 ? "win" : "wins"}, ${losses} ${losses === 1 ? "loss" : "losses"}, ${draws} ${draws === 1 ? "draw" : "draws"}`;
const kindLabel = id => BATTLE_ROOM_FORMATS[id]?.label || "Friend battle";
const outcomeLabel = {win:"Win",loss:"Loss",draw:"Draw"};

export function SeriesScore({ series, player, between = false, completedResult = false }) {
  if (!series) return null;
  const opponent = Object.keys(series.wins).find(name => name !== player);
  const yourWins = series.wins[player] || 0, theirWins = series.wins[opponent] || 0;
  const result = series.complete && completedResult;
  const outcome = series.winner === player ? "You won the series" : series.winner ? `${series.winner} won the series` : "No series winner";
  return <div className={`rivals-series${result ? " rivals-series-final" : ""}`} aria-label="Best-of-three score">
    <div className="rivals-series-label">{result
      ? <><small>Series complete</small><strong>{outcome}</strong></>
      : <><strong>{series.complete ? "Series complete" : between ? "Best of three" : `Game ${series.game} · Best of three`}</strong><small>{series.complete ? outcome : "First to 2 wins"}</small></>}</div>
    <div className="rivals-series-score" aria-label={`You ${yourWins}, ${opponent || "opponent"} ${theirWins}`}><small aria-hidden="true">You</small><b aria-hidden="true">{yourWins}{result ? " – " : " : "}{theirWins}</b><small aria-hidden="true">{opponent || "Opponent"}</small></div>
  </div>;
}

export function RematchActions({ room, player, busy, onRespond, onContinue, onDone }) {
  if (!room?.rematch && !room?.series) return null;
  const offer = room.rematch;
  const accepted = offer?.accepted?.includes(player);
  const playingSeries = room.series && !room.series.complete;
  return <section className={`rivals-rematch${room.series?.complete ? " rivals-rematch-final" : ""}`} aria-label="Friend battle result">
    <SeriesScore series={room.series} player={player} between completedResult />
    {offer && <>
      {playingSeries && <p className="muted small">Bring the same preview roster. You can change your private lineup and leads.</p>}
      {offer.closed && <p className="muted small" role="status">{offer.played ? "Find the next game in Your battles." : "The rematch room closed."}</p>}
      {!offer.closed && !offer.nextRoomId && offer.accepted?.length > 0 && <p className="muted small" role="status">
        {accepted ? "Waiting for the other trainers…" : "Your friend wants to play again."}
      </p>}
    </>}
    <div className="rivals-actions">
      {offer && !offer.closed && (offer.nextRoomId
        ? <button type="button" className="btn primary" disabled={busy} onClick={() => onContinue(room)}>{playingSeries ? "Open next game" : "Open rematch"}</button>
        : <button type="button" className={`btn ${accepted ? "secondary" : "primary"}`} disabled={busy} onClick={() => onRespond(room, !accepted)}>
          {accepted ? "Withdraw" : playingSeries ? "Next game" : room.series ? "Rematch series" : "Rematch"}
        </button>)}
      <button type="button" className="btn secondary" disabled={busy} onClick={onDone}>Back to Battles</button>
    </div>
    <FriendBattleBreakdown room={room} player={player} />
  </section>;
}

export function BattleStatsCard({ data, onOpen }) {
  const total = count(data?.totals?.games);
  return <section className="panel rivals-stats-card" aria-label="Battle Stats">
    <button type="button" className="rivals-stats-open" onClick={onOpen}>
      <Icon name="battle" size={22} /><span><strong>Battle Stats</strong><small>{data ? summary(total) : "Friend-battle records"}</small></span><Icon name="chevron" size={18} />
    </button>
  </section>;
}

function Recent({ games, series, friend, canOpen, onOpen }) {
  const [kind, setKind] = useState("games");
  const rows = (kind === "games" ? games : series).slice(0, 12);
  return <section className="panel rivals-recent" aria-label="Recent results">
    <header><h2>Recent results</h2>
      <div className="segmented rivals-segment" role="group" aria-label="Recent result type">
        {[["games","Games"],["series","Series"]].map(([id,name]) => <button key={id} type="button" className={kind === id ? "active" : ""} aria-pressed={kind === id} onClick={() => setKind(id)}>{name}</button>)}
      </div>
    </header>
    {!rows.length ? <p className="muted small">No {kind === "games" ? "games" : "completed series"} to show yet.</p> : <ul>{rows.map(row =>
      <li key={row.id}><div className="rivals-result-info">
        <strong>{kindLabel(row.format)}</strong>
        <small>{new Date(row.at).toLocaleDateString(undefined, {month:"short",day:"numeric",year:"numeric"})}</small>
        <div className="rivals-opponents">{row.opponents.map((name,i) => <React.Fragment key={name}>
          {i > 0 && <span aria-hidden="true">, </span>}{canOpen?.(name) ? <button type="button" onClick={() => onOpen(name)} aria-label={`Head-to-head with ${name}`}>{name}</button> : <span>{name}</span>}
        </React.Fragment>)}</div>
      </div><span className="rivals-outcome" data-outcome={row.versus?.[friend] || row.outcome}>{outcomeLabel[row.versus?.[friend] || row.outcome]}</span></li>
    )}</ul>}
  </section>;
}

export function RivalsRecords({ data, error, retry, friend, canOpen, onOpen, onChallenge, challengeDisabled }) {
  const [format, setFormat] = useState("");
  const matching = row => (!friend || row.opponents.includes(friend)) && (!format || row.format === format);
  const totals = friend ? data?.totals?.opponents?.[friend] : data?.totals;
  const legacy = friend ? data?.legacy?.[friend] : sum(data?.legacy);
  const games = count(totals?.games, format), series = count(totals?.series, format);
  return <div className="rivals-records">
    {friend && <section className="panel rivals-opponent"><div><span className="eyebrow">HEAD-TO-HEAD</span><h2>{friend}</h2></div>
      <button type="button" className="btn primary" disabled={challengeDisabled} onClick={() => onChallenge(friend)}>Challenge</button>
    </section>}
    {!data && <section className="panel rivals-record-panel"><p role="status">{error ? "Couldn’t load your battle stats." : "Loading battle stats…"}</p>{error && <button type="button" className="btn secondary" onClick={retry}>Retry</button>}</section>}
    {data && <>
      <section className="panel rivals-record-panel" aria-label={friend ? "Head-to-head record" : "Friend battle record"}>
        <label className="rivals-filter"><strong>Battle format</strong><select value={format} onChange={e => setFormat(e.target.value)}>
          <option value="">All formats</option>{Object.entries(BATTLE_ROOM_FORMATS).map(([id, {label}]) => <option key={id} value={id}>{label}</option>)}
        </select></label>
        <dl className="rivals-totals">
          <div><dt>Games</dt><dd aria-label={fullSummary(games)}>{summary(games)}</dd></div>
          <div><dt>Best-of-three series</dt><dd aria-label={fullSummary(series)}>{summary(series)}</dd></div>
        </dl>
        {!format && Boolean(legacy?.wins || legacy?.losses) && <p className="muted small">Earlier records: {summary(legacy)}. Formats weren’t recorded and these aren’t included above.</p>}
      </section>
      <Recent games={(data.games || []).filter(matching)} series={(data.series || []).filter(matching)} friend={friend} canOpen={friend ? null : canOpen} onOpen={onOpen} />
    </>}
  </div>;
}
