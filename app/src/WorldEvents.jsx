import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { activeEvents, eventRunsOn, SPECIAL_EVENTS, WEEKDAY_VISITORS } from "../shared/area-events.js";
import { areaFor, METHOD_NAMES } from "../shared/expeditions.js";
import { HOLIDAY_VISITORS, FIRST_CATCH_ID } from "../shared/holiday-calendar.js";
import { SPECIAL_BALLS } from "../shared/balls.js";
import { livingWorldEvents } from "../shared/living-world.js";
import { regionOpen } from "../shared/region-content.js";
import { SWARM_CHANCE, swarmAt, swarmDay, swarmFor } from "../shared/swarms.js";
import { localDateFor } from "../shared/time-of-day.js";
import { areaUnlocked } from "../shared/trainer-progress.js";
import { speciesLabel } from "../shared/game-data.js";
import { Sprite, Icon } from "./art";
import { ItemIcon } from "./item-art";
import { WorldEventSwipeRow } from "./WorldEventSwipeRow";
import { eventRowKey, readHiddenWorldEvents } from "./world-event-swipe";
import "./world-events.css";

const regionName = (id = "kanto") => id.charAt(0).toUpperCase() + id.slice(1);
const dateLabel = ([month, day]) =>
  new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(2000, month - 1, day)));
const swarmLabel = (species) => `${speciesLabel(species)} swarm`;
const visitorLabel = (species) => `Today’s visitor: ${speciesLabel(species)}`;
const methodText = (methods = []) => methods.map((method) => method === "land" ? "land" : (METHOD_NAMES[method] || method).toLowerCase()).join(" or ");
export const eventRewardLabel = (e) => {
  if (typeof e.reward === "string") return e.reward;
  const r = e.reward;
  const labels = [[r?.ultra, "Ultra Ball"], [r?.master, "Master Ball"],
    ...Object.entries(r?.items || {}).map(([id, n]) => [n, SPECIAL_BALLS[id]?.name || id])]
    .filter(([n]) => n).map(([n, name]) => `${n} ${name}${n === 1 ? "" : "s"}`);
  if (r?.money) labels.push(`₽${r.money.toLocaleString()}`);
  return labels.join(" + ") || null;
};

function holidayRows(player, clock, holidays) {
  if (!holidays) return [];
  const region = player.currentRegion || "kanto";
  const templates = [...SPECIAL_EVENTS, ...HOLIDAY_VISITORS];
  return livingWorldEvents(player, clock).map((e) => {
    const area = e.areaId ? areaFor(e.areaId) : null;
    const snow = e.id === "snowpoint-lights", first = e.id === FIRST_CATCH_ID;
    const rule = templates.find(x => x.id === e.id);
    const names = rule?.species[region]?.map(n => speciesLabel(n)).join(", ");
    const method = rule?.methods?.includes("old-rod") ? "Fish on an unlocked route" : "Search the grass on an unlocked route";
    return {
      ...e,
      holiday: true,
      eligible: !e.areaId || (!!area && areaUnlocked(player, area)),
      region: area?.region,
      where: area ? `${regionName(area.region)} · ${area.name}` : first ? "Any unlocked wild route" : `Eligible ${regionName(region)} routes`,
      species: snow ? e.featuredSpecies : rule?.species[region]?.[0],
      icon: snow ? "star" : "ball",
      image: snow ? "emerald/scenes/sinnoh-route-217.png" : null,
      starts: e.startLabel,
      until: e.endLabel,
      detail: snow ? "One winter visitor rotates in at local midnight. Look in the grass on Route 217."
        : first ? "Catch a wild Pokémon on any unlocked route during the event. No Sinnoh access needed."
        : `${method}${rule?.time?.includes("night") ? " after dark" : ""}. ${names ? `In ${regionName(region)}, look for ${names}.` : ""}`,
      qualifies: snow ? "Catch the featured visitor." : first ? "Your first qualifying catch earns the reward." : "Catch a featured event Pokémon during active play.",
    };
  });
}

export function homeWorldEvents(player, clock, holidays) {
  const region = player.currentRegion || "kanto";
  const { month, day } = localDateFor(player, clock);
  const calendar = holidayRows(player, clock, holidays);
  const localYear = Number.isFinite(player.tzOffset)
    ? new Date(clock - player.tzOffset * 60_000).getUTCFullYear()
    : new Date(clock).getFullYear();
  const snowpointActive = calendar.some(row => row.id === "snowpoint-lights" && row.active && row.eligible);
  const rows = calendar.filter(e => e.active && !e.completed && e.eligible);
  const regional = [];
  const swarm = swarmFor(player, region, clock);
  if (swarm) regional.push({
    id: "daily-swarm", name: swarmLabel(swarm.species), species: swarm.species, openLocation: true,
    areaId: swarm.area, region, where: `${regionName(region)} · ${swarm.areaName}`,
    deadline: "Ends at local midnight",
  });
  for (const areaId of Object.keys(WEEKDAY_VISITORS)) {
    const area = areaFor(areaId);
    if (!area || area.region !== region || !areaUnlocked(player, area)) continue;
    const e = activeEvents(player, area, clock).find((event) => event.kind === "weekday");
    if (e) regional.push({
      id: e.id, name: visitorLabel(e.species[0]), species: e.species[0], areaId, region, where: area.name, openLocation: true,
      deadline: "Rotates at local midnight",
    });
  }
  for (const e of SPECIAL_EVENTS) {
    if (calendar.some(row => row.id === e.id) || !regionOpen(player, region) || !e.species[region]?.length || !eventRunsOn(e, month, day)) continue;
    regional.push({
      id: e.id, name: e.name, region, where: `Eligible ${regionName(region)} routes`, icon: "star",
      starts: dateLabel(e.from), until: dateLabel(e.to),
      species: e.species[region][0], active: true, eligible: true,
      announce: e.id !== "winter" || !snowpointActive,
      seasonKey: `${e.id}:${localYear - (e.id === "winter" && month === 1 ? 1 : 0)}`,
      detail: `${e.note} Look for it in ${methodText(e.methods)} encounters${e.time?.includes("night") ? " at night" : ""}.`,
    });
  }
  return [...rows, ...regional].map(row => ({ ...row, homeKey: eventRowKey(row, swarmDay(player, clock)) }));
}

const readPref = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const writePref = (key, value) => { try { localStorage.setItem(key, value); } catch {} };

export function WorldEventCard({ rows, onNext, owner, editing = false }) {
  const [selected, setSelected] = useState(null), [all, setAll] = useState(false);
  const collapseKey = `rivals.world-events.collapsed.v1:${owner || "local"}`;
  const [collapsed, setCollapsed] = useState(() => readPref(collapseKey) === "1");
  const contentId = useId();
  const hiddenKey = `rivals.world-events.hidden.v1:${owner || "local"}`;
  const [hidden, setHidden] = useState(() => readHiddenWorldEvents(readPref(hiddenKey)));
  const [exposed, setExposed] = useState(null);
  const [last, setLast] = useState(null);
  const undoButton = useRef(null), focusUndo = useRef(false);
  const liveRows = rows.filter(row => !hidden.includes(row.homeKey));
  const lastLive = last && rows.some(row => row.homeKey === last.homeKey) ? last : null;
  const finalUndo = !editing && !liveRows.length && !!lastLive;
  useEffect(() => {
    if (!finalUndo) return;
    const hideUndo = () => setLast(null);
    const button = undoButton.current;
    const timer = setTimeout(() => {
      if (button && document.activeElement === button) button.addEventListener("blur", hideUndo, { once: true });
      else hideUndo();
    }, 8000);
    return () => {
      clearTimeout(timer);
      button?.removeEventListener("blur", hideUndo);
    };
  }, [finalUndo, lastLive?.homeKey]);
  const saveHidden = next => { writePref(hiddenKey, JSON.stringify(next)); setHidden(next); };
  const dismiss = (row, keyboard) => {
    if (keyboard) focusUndo.current = true;
    saveHidden([row.homeKey, ...hidden.filter(k => k !== row.homeKey)].slice(0,64));
    setLast(row);
    setExposed(null);
  };
  const undo = () => {
    saveHidden(hidden.filter(k => k !== lastLive.homeKey));
    setLast(null);
    requestAnimationFrame(() => [...document.querySelectorAll("[data-world-event-row]")]
      .find(el => el.dataset.worldEventRow === lastLive.homeKey)?.focus({preventScroll:true}));
  };
  useEffect(() => {
    if (lastLive && focusUndo.current) {
      undoButton.current?.focus({preventScroll:true});
      focusUndo.current = false;
    }
  }, [lastLive]);
  const toggleCollapsed = () => {
    writePref(collapseKey, collapsed ? "0" : "1");
    setCollapsed(!collapsed);
    setExposed(null);
  };
  const header = useRef(null), focusedRow = useRef(null);
  const e = liveRows.find((row) => row.homeKey === selected);
  useEffect(() => {
    if (e) header.current?.focus({ preventScroll: true });
    else if (focusedRow.current) {
      const target = [...document.querySelectorAll("[data-world-event-row]")].find((el) => el.dataset.worldEventRow === focusedRow.current);
      target?.focus({ preventScroll: true });
      focusedRow.current = null;
    }
  }, [e?.homeKey]);
  if (!liveRows.length) {
    if (editing) return <section className="panel world-events"><p className="world-event-meta">No visible events. This card appears when a new event is live.</p></section>;
    // Keep the final Undo available without leaving an empty card or Home grid row.
    return finalUndo ? createPortal(
      <div className="world-event-undo world-event-undo-toast">
        <p role="status">{lastLive.name} hidden</p>
        <button type="button" ref={undoButton} className="world-event-undo-button" onClick={undo}>Undo</button>
      </div>, document.body
    ) : null;
  }
  return (
    <section className={`panel world-events${collapsed && !e ? " is-collapsed" : ""}`} aria-label="World Events">
      {e ? <div className="world-events-header">
        <h2 tabIndex={-1} ref={header}>{e.name}</h2>
        <span className="world-event-status">Live</span>
      </div> : <h2>
        <button className="world-events-toggle" type="button" onClick={toggleCollapsed} aria-expanded={!collapsed} aria-controls={contentId}>
          <Icon name="explore" size={20} aria-hidden="true" />
          <span className="world-events-title">World Events</span>
          <span className="world-events-trailing">
            <span className="world-event-status">{liveRows.length} live</span>
            <Icon className="world-events-disclosure" name="chevron" size={16} aria-hidden="true" />
          </span>
        </button>
      </h2>}
      {e ? (
        <>
          {e.image && <div className="world-event-scene"><img src={`${import.meta.env.BASE_URL}${e.image}`} alt="" /><span>{e.where}</span></div>}
          {e.until && <p className="world-event-meta">{e.starts} to {e.until} · Ends at midnight after {e.until}, local time.</p>}
          {e.deadline && <p className="world-event-meta">{e.where} · {e.deadline}</p>}
          <div><span className="world-event-kicker">How it works</span><p>{e.detail}</p></div>
          {e.holiday && <div><span className="world-event-kicker">One-time reward</span><p>{e.qualifies}{eventRewardLabel(e) && <> Reward: <strong>{eventRewardLabel(e)}</strong>.</>}{!e.eligible && " Unlock the route to participate."}</p></div>}
          <div className="world-event-actions">
            <button className="btn secondary" onClick={() => setSelected(null)}>Back to events</button>
            {e.areaId && e.eligible !== false && <button className="btn primary" onClick={() => onNext({ area: e.areaId, region: e.region })}>Open {areaFor(e.areaId)?.name || "route"}</button>}
          </div>
        </>
      ) : (
        <div id={contentId} className="world-event-list-body" hidden={collapsed}>
          <div className="world-event-rows">
            {(all ? liveRows : liveRows.slice(0, 2)).map((row) => {
              const button = <button type="button" className="world-event-row" key={row.homeKey} data-world-event-row={row.homeKey} onClick={() => {
                setExposed(null);
                if (row.openLocation) {
                  onNext({ area: row.areaId, region: row.region });
                  return;
                }
                focusedRow.current = row.homeKey;
                setSelected(row.homeKey);
              }}>
                <span className="world-event-icon" aria-hidden="true">{row.species ? <Sprite species={row.species} size={38} alt="" /> : <Icon name={row.icon || "star"} size={20} />}</span>
                <span><strong>{row.name}</strong><small>{row.where}</small><small>{row.until ? `Through ${row.until}` : row.deadline}</small></span>
                <Icon name="chevron" size={17} />
              </button>;
              return editing ? button : <WorldEventSwipeRow key={row.homeKey} title={row.name}
                exposed={exposed === row.homeKey} onExpose={open => setExposed(open ? row.homeKey : null)}
                onDismiss={keyboard => dismiss(row, keyboard)}>{button}</WorldEventSwipeRow>;
            })}
          </div>
          {lastLive && !editing && <div className="world-event-undo">
            <p className="world-event-meta" role="status">{lastLive.name} hidden</p>
            <button type="button" ref={undoButton} className="world-event-undo-button" onClick={undo}>Undo</button>
          </div>}
          {liveRows.length > 2 && <button type="button" className="btn secondary world-events-more" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Show fewer events" : `More events (${liveRows.length - 2})`}</button>}
        </div>
      )}
    </section>
  );
}

// Seasonal notices use the already-authoritative season key; daily swarms
// and rotating visitors remain in the card and never open a popup.
const EVENT_THEMES = {
  "snowpoint-lights": ["#a9edff", "#172d4b", "❄", "emerald/scenes/sinnoh-route-217.png"],
  winter: ["#a9edff", "#172d4b", "❄", "emerald/scenes/sinnoh-route-217.png"],
  "first-catch": ["#ffdb92", "#40283f", "✦"],
  valentine: ["#ffc1df", "#4a2342", "♥"],
  "pokemon-day": ["#ffe28f", "#423142", "✦"],
  "spring-bloom": ["#ccf6aa", "#254635", "✿"],
  "egg-festival": ["#e4cbff", "#3a2d58", "✿"],
  "garden-week": ["#ebf4a5", "#33452d", "✿"],
  "solstice-sprint": ["#ffe3a2", "#523829", "☀"],
  "summer-fishing": ["#a4f3ee", "#123e51", "≈"],
  "meteor-watch": ["#dbd8ff", "#2c2755", "✦"],
  "harvest-fair": ["#ffd29c", "#533522", "✧"],
  halloween: ["#ffcc95", "#432544", "☾"],
  "lantern-route": ["#ffe2a0", "#4d2d31", "✧"],
};

export function WorldEventAnnouncement({ rows, owner, blocked, onNext }) {
  // At most one notice per event and season on this device, per trainer.
  const key = `rivals.world-events.seen.v1:${owner || "local"}`;
  const [seen, setSeen] = useState(() => {
    try { const value = JSON.parse(readPref(key)); return Array.isArray(value) ? value : []; } catch { return []; }
  });
  const [safe, setSafe] = useState(false);
  useEffect(() => {
    setSafe(false);
    if (blocked) return;
    const timer = setTimeout(() => setSafe(true), 500);
    return () => clearTimeout(timer);
  }, [blocked]);
  const event = rows.find(e => (e.holiday || e.announce) && e.active && e.eligible && !e.completed && !seen.includes(e.seasonKey));
  if (!event || blocked || !safe) return null;
  const dismiss = () => {
    const next = [...seen, event.seasonKey].slice(-64);
    writePref(key, JSON.stringify(next));
    setSeen(next);
  };
  const visit = event.areaId ? () => {
    dismiss();
    onNext({ area: event.areaId, region: event.region });
  } : null;
  return <EventAnnouncementDialog key={event.seasonKey} event={event} dismiss={dismiss} visit={visit} />;
}

function EventAnnouncementDialog({ event, dismiss, visit }) {
  const dialog = useRef(null), heading = useRef(null), titleId = useId();
  const [accent, color, glyph, art] = EVENT_THEMES[event.id] || ["#b3edff", "#1d3851", "✦"];
  const item = event.reward?.master ? "master" : event.reward?.ultra ? "ultra" : Object.keys(event.reward?.items || {})[0];
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    heading.current?.focus({ preventScroll: true });
    return () => { if (element.open) element.close(); };
  }, []);
  return (
    <dialog ref={dialog} aria-labelledby={titleId} className="world-event-announcement" data-popup-standard="off"
      style={{ "--event-accent": accent, "--event-color": color, "--accent": accent, "--ink": "#172034" }} onCancel={e => { e.preventDefault(); dismiss(); }}>
      <div className="world-event-hero">
        {art && <img className="world-event-hero-art" src={`${import.meta.env.BASE_URL}${art}`} alt="" />}
        <div className="world-event-glyphs" aria-hidden="true"><i>{glyph}</i><i>{glyph}</i><i>{glyph}</i><i>{glyph}</i><i>{glyph}</i><i>{glyph}</i></div>
        <div className="world-event-hero-mark" aria-hidden="true">{event.species ? <Sprite species={event.species} size={76} alt="" /> : <span>{glyph}</span>}</div>
        <p className="world-event-announcement-kicker">Seasonal event · Now live</p>
        <h2 tabIndex={-1} ref={heading} id={titleId}>{event.name}</h2>
        <p>{event.where} · Through {event.until}</p>
      </div>
      <div className="world-event-announcement-body">
        <p>{event.detail}</p>
        {eventRewardLabel(event) && <div className="world-event-prize">
          {item ? <ItemIcon id={item} size={30} /> : <span className="world-event-prize-money" aria-hidden="true">₽</span>}
          <div><small>One-time catch reward</small><strong>{eventRewardLabel(event)}</strong></div>
        </div>}
        <div className="world-event-actions">
          <button type="button" className={`btn ${visit ? "secondary" : "primary"}`} onClick={dismiss}>Got it</button>
          {visit && <button type="button" className="btn primary" onClick={visit}>Open {areaFor(event.areaId)?.name || "route"}</button>}
        </div>
      </div>
    </dialog>
  );
}

const WINTER_FESTIVAL = SPECIAL_EVENTS.find(event => event.id === "winter");
function winterFestivalDeadline(player, now) {
  const offset = player?.tzOffset;
  const fixedOffset = Number.isFinite(offset);
  const date = new Date(fixedOffset ? now - offset * 60_000 : now);
  const month = fixedOffset ? date.getUTCMonth() + 1 : date.getMonth() + 1;
  const localYear = fixedOffset ? date.getUTCFullYear() : date.getFullYear();
  const [endMonth, endDay] = WINTER_FESTIVAL.to;
  const endYear = localYear + (month > endMonth ? 1 : 0);
  return fixedOffset ? Date.UTC(endYear, endMonth - 1, endDay + 1) + offset * 60_000
    : new Date(endYear, endMonth - 1, endDay + 1).getTime();
}

function WinterFestivalBanner({ event, player, now }) {
  const endAt = winterFestivalDeadline(player, now);
  if (now >= endAt) return null;
  const hours = Math.floor((endAt - now) / 3_600_000);
  const days = Math.floor(hours / 24), remainder = hours % 24;
  const timeLeft = [days ? `${days} ${days === 1 ? "day" : "days"}` : "",
    remainder ? `${remainder} ${remainder === 1 ? "hour" : "hours"}` : ""].filter(Boolean).join(" ");
  const [, , glyph, art] = EVENT_THEMES.winter;
  return (
    <article className="world-event-winter" data-event="winter">
      <div className="world-event-winter-copy">
        <h2>{event.name}</h2>
        <p>Icy Pokémon are visiting this route.</p>
        <time dateTime={new Date(endAt).toISOString()}>Ends in {timeLeft || "less than 1 hour"}</time>
      </div>
      <div className="world-event-winter-art" aria-hidden="true">
        <img src={`${import.meta.env.BASE_URL}${art}`} alt="" />
        <div className="world-event-winter-flakes"><span>{glyph}</span><span>{glyph}</span><span>{glyph}</span></div>
        <Sprite species={event.species[0]} size={56} alt="" />
      </div>
    </article>
  );
}

export function WorldEventRoute({ player, area, holidays }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const update = () => setNow(Date.now());
    const timer = setInterval(update, 30_000);
    document.addEventListener("visibilitychange", update);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", update); };
  }, []);
  const original = activeEvents(player, area, now, { livingWorld: holidays }).filter((e) => e.id !== "snowpoint-lights");
  const snow = holidays && livingWorldEvents(player, now).find((e) => e.id === "snowpoint-lights" && e.areaId === area.id && e.active);
  const rows = original.filter((e) => e.id !== "winter");
  const winter = !snow && original.find((e) => e.id === "winter");
  const swarm = swarmAt(player, area.id, now);
  if (!rows.length && !snow && !swarm && !winter) return null;
  return (
    <section className="world-events-route" aria-label="Events at this location">
      {winter && <WinterFestivalBanner event={winter} player={player} now={now} />}
      {(swarm || snow || rows.length > 0) && <div className="panel world-events">
      {swarm && <div className="world-event-route-item">
        <div className="world-event-route-visitor">
          <span className="world-event-icon" aria-hidden="true"><Sprite species={swarm.species} size={38} /></span>
          <div>
            <strong>{swarmLabel(swarm.species)}</strong>
            <p>{Math.round(SWARM_CHANCE * 100)}% of eligible {methodText(swarm.methods)} encounters.</p>
            <small>Ends at local midnight</small>
          </div>
        </div>
        <p className="world-event-swarm-note">A different Hunt target or Repel can prevent swarm encounters.</p>
      </div>}
      {snow && <div className="world-event-route-item">
        <strong>Snowpoint Lights</strong><p>{snow.completed ? "Reward earned. Winter visitors are still here." : `Catch any featured visitor for ${eventRewardLabel(snow)}.`}</p>
        <small>Land · Visitor changes at local midnight · Through {snow.endLabel || "Jan 2"}</small>
      </div>}
      {rows.map((e) => <div className="world-event-route-item" key={e.id}>
        {e.kind === "weekday" ? <div className="world-event-route-visitor">
          <span className="world-event-icon" aria-hidden="true"><Sprite species={e.species[0]} size={38} alt="" /></span>
          <div><strong>{visitorLabel(e.species[0])}</strong><p>Find it in land encounters.</p><small>Rotates at local midnight</small></div>
        </div> : <>
          <strong>{e.name}</strong><p>{e.note}</p>
          <small>Seasonal · {methodText(e.methods)}{e.time?.includes("night") ? " · Night encounters only" : ""}</small>
        </>}
      </div>)}
      </div>}
    </section>
  );
}
