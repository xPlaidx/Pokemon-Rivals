import { eliteTier } from "../shared/elite-expeditions.js";
import { idleSessions } from "../shared/idle-sessions.js";
import { projectReady } from "../shared/items.js";
import ContextEmpty from "./ContextEmpty";
import { expeditionSearch } from "../shared/expedition-search.js";
import "./expedition-search.css";
import { setRouteAmbience } from "./battle-audio";
import { routeAmbienceFor } from "./adaptive-battle-rules.js";
import RegionalConditionBanner from "./RegionalConditionBanner";
import TownMap, { TownMapPicker } from "./TownMap";
import { townMaps, TOWN_MAPS_ENABLED } from "./town-map-data";
import { ExpeditionScenery } from "./expedition-lighting";
import { recommendLocations } from "../shared/location-recommendations.js";
import { journeyChapters, chapterShouldOpen } from "../shared/location-journey.js";
import Pokedex from "./Pokedex";
import { readChapterOpen, writeChapterOpen, chapterKey } from "./chapter-open.js";
import { readEncounterMethods, writeEncounterMethods, selectedEncounterMethod } from "./encounter-method.js";
import AreaSightings from "./AreaSightings";
import { AreaMasteryPanel } from "./FieldResearch";
import SafariZone from "./SafariZone";
import { isSafariLocation, SAFARI_AREA_ID } from "../shared/safari.js";
import { regionOpen } from "../shared/region-content.js";
import { currentRegion } from "../shared/caught-region.js";
import { BackButton, AppSelect, SwipePage } from "./ui";
import { InfoButton, TipPopup, useTip, holdTip } from "./Tips";
import { createPortal } from "react-dom";
import IdleExpeditions from "./IdleExpeditions";
import { WalletPills } from "./PokeMart";
import { ItemIcon } from "./item-art";
import React, { useState, useEffect, useLayoutEffect, useRef, useId, useMemo } from "react";
import { Icon, Sprite, TrainerPic, BadgeIcon, ShinyMark } from "./art";
import {
  expeditionRegions,
  kantoAreas,
  areasOf,
  tablesFor,
  speciesAt,
  METHOD_NAMES,
  areaFor,
} from "../shared/expeditions.js";
import { giftsAt } from "../shared/gifts.js";
import { WorldEventRoute } from "./WorldEvents";
import { swarmFor } from "../shared/swarms.js";
import { trainerList, sortTrainerList, gymAt, leagueInfo, requiredRivalForGym, requiredRivalForLeague } from "../shared/trainers.js";
import { awayIds } from "../shared/condition.js";
import { regionBadges, championBeaten, regionReady, overCapMembers, levelCapIn } from "../shared/region-progress.js";
import { speciesData, speciesLabel } from "../shared/game-data.js";
import {
  BADGES,
  badgeCount,
  badgeCountIn,
  areaUnlocked,
  lockText,
  isNewArea,
  newAreas,
  trainerLevel,
  unlockedMethods,
  unlockedLevelRange,
  firstUnlockLevel,
} from "../shared/trainer-progress.js";
// Wild level range across every approach (land, rods, Surf) the trainer has unlocked.
function range(area, player, online = false) {
  if (!area.tables.length) return "No wild encounters";
  const r = unlockedLevelRange(area, player, online);
  if (!r) return `Unlocks at Trainer Lv. ${firstUnlockLevel(area)}`;
  return r.min === r.max ? `Lv. ${r.min}` : `Lv. ${r.min}–${r.max}`;
}
// Region cards use large scenery and starter art; decoding it before the cards
// mount keeps the swipe back from Kanto from stalling.
const warmArt = [];
export function preloadRegionArt() {
  if (warmArt.length) return;
  const base = import.meta.env.BASE_URL;
  const urls = ["kanto", "johto", "hoenn", "sinnoh"].map((r) => `${base}regions/${r}.png`);
  for (const name of "bulbasaur charmander squirtle chikorita cyndaquil totodile treecko torchic mudkip turtwig chimchar piplup".split(" "))
    urls.push(`${base}emerald/regions/starter-${name}.png`);
  for (const url of urls) {
    const img = new Image();
    img.src = url;
    img.decode?.().catch(() => {});
    warmArt.push(img);
  }
}
// ── Location browser helpers ─────────────────────────────────────────────────
const readList = (key) => {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};
const writeList = (key, list) => {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {}
};
const FAVORITES_KEY = "rivals.favoriteAreas";
const RECENT_KEY = "rivals.recentAreas";
const LOCKED_KEY = "rivals.showLockedAreas";
// Wild species found at a location, and how many of them the player has caught.
function areaProgress(player, area, now) {
  const found = speciesAt(area, player),
    owned = new Set(player?.pokedex?.caught || []),
    // The Pokédex stores ids ("nidoranf"); encounter tables use names ("Nidoran♀").
    caught = found.filter((s) => owned.has(speciesData(s)?.id)).length;
  const trainersLeft = trainerList(player, area.id, now).filter(
    (t) => !t.wins && !["earned", "done"].includes(t.state),
  ).length;
  return { total: found.length, caught, missing: found.length - caught, trainersLeft };
}
function Avatar({ area, region, locked = false }) {
  // A locked region keeps its Pokémon secret: its starters show as silhouettes until it opens.
  if (region)
    return (
      <span className={`region-starters${locked ? " is-locked" : ""}`}>
        {{
          kanto: ["Bulbasaur", "Charmander", "Squirtle"],
          johto: ["Chikorita", "Cyndaquil", "Totodile"],
          hoenn: ["Treecko", "Torchic", "Mudkip"],
          sinnoh: ["Turtwig", "Chimchar", "Piplup"],
        }[region].map((species) => (
          <img
            key={species}
            src={`${import.meta.env.BASE_URL}emerald/regions/starter-${species.toLowerCase()}.png`}
            alt=""
            width="64"
            height="64"
          />
        ))}
      </span>
    );
  return (
    <span className="location-avatar scenic-avatar">
      <img
        src={`${import.meta.env.BASE_URL}emerald/scenes/${area.id}.png`}
        alt=""
        width="64"
        height="64"
      />
    </span>
  );
}
function waitText(ms) {
  const minutes = Math.max(1, Math.ceil(ms / 60000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
}
// The eight Kanto Gym badges, dark until earned.
function BadgeCase({ player, region = "kanto" }) {
  const all = regionBadges(region),
    have = (player?.badges || []).filter((id) => all.some((b) => b.id === id)),
    cap = levelCapIn(player, region);
  return (
    <section className={`badge-case${cap < 100 ? "" : " no-cap"}`} aria-label={`Gym badges, ${have.length} of ${all.length}`}>
      <span className="badge-icons">
        {all.map((b) => (
          <BadgeIcon key={b.id} id={b.id} earned={have.includes(b.id)} size={26} />
        ))}
      </span>
      {cap < 100 && (
        <span className="badge-cap" role="status" aria-label={`Level cap ${cap}`}>
          Lv. cap <strong>{cap}</strong>
        </span>
      )}
    </section>
  );
}
// The current level cap, as a banner under the badges (not shown once it no longer applies).
function CapBanner({ player, region }) {
  const cap = levelCapIn(player, region);
  if (!(cap < 100)) return null;
  return (
    <div className="level-cap-banner" role="status">
      <span>Current level cap</span>
      <strong>Lv. {cap}</strong>
    </div>
  );
}
// Team members above this region's cap are scaled down in battle; say so where the player is about to go.
function ScaledNote({ player, region }) {
  const over = region ? overCapMembers(player, region) : [];
  if (!over.length) return null;
  const cap = levelCapIn(player, region);
  return (
    <div className="route-level-cap" role="status">
      <div className="route-level-cap-title"><strong>Level cap</strong><span>Lv. {cap}</span></div>
      <p>Pokémon above the cap battle at this level and earn no EXP.</p>
    </div>
  );
}
// Trainers (and the rival) found at a location; battles are manual.
function LeagueRun({ player, blocked, onLeague, region, onRivalLocation, onBag }) {
  const info = leagueInfo(player, region);
  if (info.done) return null;
  return (
    <section className="panel league-run" aria-label="League run">
      <h3>League run</h3>
      {info.active ? (
        <>
          <p>
            Fight {Math.min(info.step + 1, info.total)} of {info.total}. Next:{" "}
            <strong>{info.names[Math.min(info.step, info.total - 1)]}</strong>
          </p>
          <p className="muted">
            Your HP and PP stay as each fight leaves them and nothing recovers
            until the run ends. Items work between fights. Losing or leaving a
            battle ends the run.
          </p>
          <button className="btn secondary" disabled={blocked} onClick={onBag}>Bag</button>
          <button className="btn secondary" disabled={blocked} onClick={() => onLeague("league/abandon")}>
            End the run
          </button>
        </>
      ) : (
        <>
          <p>
            Face the Elite Four and the Champion back to back. You start with a
            full heal, then your HP and PP carry through all {info.total} fights
            with recovery paused. Every attempt costs{" "}
            {info.cost ? `${info.cost} ticket` : "no tickets (Simulated)"}, win or lose.
          </p>
          {info.last && (
            <p className="muted">
              Your last run {info.last === "lost" ? "was lost" : info.last === "abandoned" ? "was ended early" : "ended"}.
            </p>
          )}
          {info.blocked && <p className="muted">{info.blocked}</p>}
          {requiredRivalForLeague(player, region) && <button type="button" className="btn secondary" disabled={blocked} onClick={() => onRivalLocation(requiredRivalForLeague(player, region).area)}>Visit {requiredRivalForLeague(player, region).location}</button>}
          <button
            className="btn primary"
            disabled={blocked || !!info.blocked}
            onClick={() => onLeague("league/start")}
          >
            {info.cost ? `Start League run · ${info.cost} ticket` : "Start League run"}
          </button>
        </>
      )}
    </section>
  );
}
function TrainerBattles({ player, area, tickets, blocked, onTrainer, onLeague, onBag, onRivalLocation }) {
  const [expanded, setExpanded] = useState(true);
  const trainersId = useId();
  const now = Date.now(),
    originalList = trainerList(player, area.id, now),
    list = sortTrainerList(originalList);
  const isGym = list.some((t) => t.kind === "gym" || t.kind === "gymtrainer"),
    gymTip = useTip("gym", { ready: isGym, covers: ["trainers"] }),
    trainerTip = useTip("trainers", { ready: !isGym && list.length > 0, covers: [] });
  const regionTitle = (area.region || "kanto").replace(/^./, (c) => c.toUpperCase()),
    isLeaguePlace = /(^|-)pokemon-league$/.test(area.id);
  const title = isGym ? "Gym Trainers" : "Trainers";
  const gymRunActiveHere = isGym && player.gymRun?.active && player.gymRun.area === area.id;
  // The League place always says what is needed, even before any League member can be fought.
  if (!list.length && !(isLeaguePlace && onLeague)) return null;
  return (
    <section className="trainer-battles" aria-label={title}>
      <div className="section-title-row">
        <h2>
          <button type="button" className="trainer-section-toggle" data-press-style="flat"
            aria-expanded={expanded} aria-controls={trainersId} onClick={() => setExpanded(open => !open)}>
            <Icon name={expanded ? "down" : "chevron"} size={16} />
            <span>{title}</span>
          </button>
        </h2>
        <InfoButton onClick={isGym ? gymTip.show : trainerTip.show} label={isGym ? "How Gyms work" : "How trainer battles work"} />
        {gymRunActiveHere && onBag && (
          <button type="button" className="btn secondary gym-trainers-bag" disabled={blocked} onClick={onBag}>Bag</button>
        )}
      </div>
      <TipPopup
        tip={trainerTip}
        title="Trainer battles"
        points={[
          "Win for party EXP, Trainer EXP and items.",
          "Rematches cost 1 ticket and need time to recover. Oak's VS Seeker research makes the first one each day free.",
          `Gym leaders award a badge that opens more of ${regionTitle}.`,
        ]}
      />
      <TipPopup
        tip={gymTip}
        title="How Gyms work"
        icon="shield"
        points={[
          "Beat every Gym Trainer in order, then the Gym Leader, all in one visit.",
          "Use Bag items between battles. HP, PP and status carry over, with no automatic recovery during a run.",
          "Leaving the Gym or losing resets the run. You cannot change your party until the run ends.",
          `The leader awards a badge that opens more of ${regionTitle}.`,
        ]}
      />
      <div id={trainersId} className="trainer-battles-body" hidden={!expanded}>
        {isLeaguePlace && onLeague && (
          <LeagueRun player={player} blocked={blocked} onLeague={onLeague} region={area.region} onRivalLocation={onRivalLocation} onBag={onBag} />
        )}
        {isGym && requiredRivalForGym(player, gymAt(area.id)?.id) && (() => {
          const rival = requiredRivalForGym(player, gymAt(area.id)?.id);
          return <p className="gym-rival-required">Defeat {rival.name} first. <button type="button" className="btn secondary" disabled={blocked} onClick={() => onRivalLocation(rival.area)}>Visit {rival.location}</button></p>;
        })()}
        {gymRunActiveHere && (
          <p className="gym-run-status muted" role="status">
            Gym run · {player.gymRun.step} of {list.filter(t => t.kind === "gymtrainer").length + 1} battles won
          </p>
        )}
        <ul>
          {list.map((t) => {
            const levels = t.party.map((m) => m.level),
              lo = Math.min(...levels),
              hi = Math.max(...levels),
              needsTicket = t.state === "ready" && t.ticket && !tickets,
              first = t.kind === "gym" || t.kind === "elite" || t.kind === "champion" ? "Challenge" : "Battle",
              label =
                t.state === "done"
                  ? "Defeated"
                  : t.state === "cooldown"
                  ? `Ready in ${waitText(t.readyAt - now)}`
                  : t.state === "locked"
                    ? "Locked"
                    : t.state === "earned"
                      ? "Badge earned"
                      : player.gymRun?.active && ["gymtrainer", "gym"].includes(t.kind) && t.state === "ready"
                        ? "Continue"
                      : t.seeker
                        ? t.kind === "gymtrainer" ? "Begin run · VS Seeker" : "Rematch · VS Seeker"
                      : t.ticket && t.kind === "gymtrainer"
                        ? "Begin run · 1 ticket"
                      : t.rematch
                        ? player?.simulated
                          ? "Rematch"
                          : "Rematch · 1 ticket"
                        : first;
            return (
              <li key={t.id} className="panel trainer-row" data-state={t.state}>
                <TrainerPic pic={t.pic} size={64} className="trainer-row-pic" />
                <div className="trainer-info">
                  <strong>
                    {t.kind === "rival" && <Icon name="battle" size={14} />}{" "}
                    {isGym && ["gymtrainer", "gym"].includes(t.kind) ? `${originalList.filter(x => ["gymtrainer", "gym"].includes(x.kind)).findIndex(x => x.id === t.id) + 1}. ` : ""}{t.name}
                  </strong>
                  {t.badge && (
                    <span className="trainer-badge">
                      <BadgeIcon id={t.badge.id} earned={t.badge.earned} size={18} />
                      {t.badge.name}
                    </span>
                  )}
                  <small>
                    {lo === hi ? `Lv. ${lo}` : `Lv. ${lo}–${hi}`} ·{" "}
                    {t.party.length} Pokémon{t.double ? " · Double battle" : ""}
                    {t.wins ? ` · Won ${t.wins}×` : ""}
                  </small>
                  {t.state === "locked" && <small className="muted">{t.reason}</small>}
                </div>
                <button
                  className="btn secondary"
                  disabled={blocked || t.state !== "ready" || needsTicket}
                  data-state={t.state}
                  onClick={() => onTrainer(t.id, area.id)}
                  aria-label={`${label}: ${t.name}`}
                >
                  {needsTicket ? "No tickets" : label}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
export default function ExpeditionRegions({
  player,
  online = false,
  holidayEvents = false,
  regionalConditions = false,
  onRegionalCondition,
  busy,
  tickets,
  encounter,
  idle,
  pendingSummary,
  onExplore,
  onHunt,
  huntMode,
  onHuntMode,
  onHuntIntro,
  onTrainer,
  onGift,
  onField,
  onLeague,
  onBag,
  onSeen,
  battleActive,
  onIdle,
  onResume,
  onRun,
  onBlocked,
  initialArea,
  onBackToDex,
  onPosition,
  navigationMemory = {},
  onSafari,
  onRegion,
  onUnlock,
  onTeam,
}) {
  const [dexEntry, setDexEntry] = useState(null),
    [dexDetail, setDexDetail] = useState(null),
    [dexTrips, setDexTrips] = useState([]),
    [suggestedMethod, setSuggestedMethod] = useState(() => initialArea?.method ? { areaId: initialArea.areaId, method: initialArea.method } : null),
    [region, setRegion] = useState(() => player.gymRun?.active ? player.gymRun.region : initialArea?.region ?? null),
    [selected, setSelected] = useState(() => player.gymRun?.active ? player.gymRun.area : initialArea?.areaId ?? null),
    [methods, setMethods] = useState(() => readEncounterMethods(localStorage)),
    [query, setQuery] = useState(() => navigationMemory.query || ""),
    [globalQuery, setGlobalQuery] = useState(() => navigationMemory.globalQuery || ""),
    [fromGlobalSearch, setFromGlobalSearch] = useState(() => initialArea?.fromGlobalSearch || false),
    [view, setView] = useState(() => navigationMemory.view || "order"),
    searchCache = useRef({}),
    [showLocked, setShowLockedState] = useState(() => localStorage.getItem(LOCKED_KEY) === "1"),
    [favorites, setFavorites] = useState(() => readList(FAVORITES_KEY)),
    [recents, setRecents] = useState(() => readList(RECENT_KEY)),
    [chapterOpen, setChapterOpen] = useState(() => navigationMemory.chapterOpen || readChapterOpen(localStorage)),
    [history, setHistory] = useState(false),
    [viewed, setViewed] = useState(null),
    [mapRegion, setMapRegion] = useState(null);
  const setMethod = (value) => {
    if (!selected) return;
    setSuggestedMethod(null);
    const next = { ...methods, [selected]: value };
    setMethods(next);
    writeEncounterMethods(localStorage, next);
  };
  // One list menu: game order, "New Pokémon" (only places with Pokémon you have not caught), or a sort order.
  const gapsOnly = view === "new",
    sort = view === "recent" || view === "todo" ? view : "order";
  useEffect(() => {
    onPosition?.({ region, areaId: selected, fromGlobalSearch });
  }, [region, selected, fromGlobalSearch]);
  // Going deeper (region > location > Pokédex entry) starts at the top; going back returns to exactly where
  // the player was on the page they left (e.g. partway down the Kanto list).
  const viewKey = history ? "history" : dexEntry ? "dex" : selected ? `area:${selected}` : region ? `list:${region}` : "regions";
  const depthOf = (k) => (k === "regions" ? 0 : k.startsWith("list:") ? 1 : k.startsWith("area:") ? 2 : 3);
  const scrollMemory = useRef(navigationMemory.scroll || (navigationMemory.scroll = {}));
  const renderedView = useRef(viewKey);
  const currentView = useRef(null);
  // The moment the view changes (before anything is redrawn) note where the page they are leaving was scrolled to.
  if (renderedView.current !== viewKey) {
    scrollMemory.current[renderedView.current] = window.scrollY;
    renderedView.current = viewKey;
  }
  useLayoutEffect(() => {
    const previous = currentView.current;
    currentView.current = viewKey;
    const goingBack = previous && depthOf(viewKey) < depthOf(previous);
    window.scrollTo(0, !previous && onBackToDex ? 0 : !previous || goingBack ? scrollMemory.current[viewKey] || 0 : 0);
  }, [viewKey]);
  useEffect(() => {
    Object.assign(navigationMemory, { query, view, chapterOpen, globalQuery });
  }, [query, view, chapterOpen, globalQuery]);
  useEffect(() => { writeChapterOpen(localStorage, chapterOpen); }, [chapterOpen]);
  useEffect(() => {
    const remember = () => { scrollMemory.current[viewKey] = Math.max(0, window.scrollY); };
    window.addEventListener("scroll", remember, { passive: true });
    return () => window.removeEventListener("scroll", remember);
  }, [viewKey]);
  const ticketBadge = <WalletPills player={player} showMoney={false} />;
  const resumeBanner = encounter && (
    <section className="panel resume-banner">
      <Sprite species={encounter.species} form={encounter.form} gender={encounter.gender} shiny={encounter.shiny} size={40} />
      <span>
        <strong>A wild {speciesLabel(encounter.species)} is waiting!</strong>
      </span>
      <div className="resume-banner-actions">
        {onResume && (
          <button className="btn primary" disabled={busy} onClick={onResume}>
            Resume
          </button>
        )}
        {onRun && (
          <button className="btn secondary" disabled={busy} onClick={onRun}>
            Run
          </button>
        )}
      </div>
    </section>
  );
  // Towns without encounters still belong in the list when a trainer is there.
  const placesHere = areasOf(region || "kanto").filter(
      (a) => !(a.kind === "City / town" && !Object.values(a.tables || {}).flat().length) || trainerList(player, a.id).length > 0,
    ),
    regionName = expeditionRegions.find((r) => r.id === (region || "kanto"))?.name || "Kanto";
  const [leaveGym, setLeaveGym] = useState(false);
  const globalResults = useMemo(() => !region && globalQuery.trim() ? expeditionSearch(player, globalQuery, { online }) : [], [region, player, globalQuery, online]);
  const destination = selected ? areaFor(selected) : null;
  const area = placesHere.find((a) => a.id === selected) || (destination?.region === (region || "kanto") ? destination : null),
    level = trainerLevel(player || {});
  const ambientMethod = area && (suggestedMethod?.areaId === area.id ? suggestedMethod.method
    : selectedEncounterMethod(methods, area.id, unlockedMethods(area, player, online)));
  const routeAmbience = viewKey.startsWith("area:") && area && ambientMethod && areaUnlocked(player, area) && !encounter && !battleActive && !isSafariLocation(area.id)
    ? routeAmbienceFor(area, ambientMethod)
    : null;
  useEffect(() => {
    setRouteAmbience(routeAmbience);
    return () => setRouteAmbience(null);
  }, [routeAmbience]);
  function openDexDestination(destination, detail) {
    setDexTrips(trips => [...trips, { selected, region, detail, suggestedMethod }]);
    setDexEntry(null);
    setDexDetail(null);
    setRegion(destination.region);
    setSelected(destination.areaId);
    setSuggestedMethod(destination.method ? destination : null);
  }
  const back = () => {
    if (history) setHistory(false);
    else if (selected && player.gymRun?.active) setLeaveGym(true);
    else if (selected && dexTrips.length) {
      const from = dexTrips.at(-1);
      setDexTrips(trips => trips.slice(0, -1));
      setRegion(from.region);
      setSelected(from.selected);
      setSuggestedMethod(from.suggestedMethod);
      setDexDetail(from.detail);
      setDexEntry(from.detail.selected);
    }
    else if (selected && onBackToDex) onBackToDex();
    else if (selected) {
      setSelected(null); setSuggestedMethod(null);
      if (fromGlobalSearch) { setFromGlobalSearch(false); setRegion(null); }
    }
    else {
      setQuery("");
      setMapRegion(null);
      setRegion(null);
    }
  };
  const heading = (title, label, parent = "Expeditions", { icon = "explore", wallet = true } = {}) => (
    <header className={`subpage-heading expedition-heading${wallet ? " wallet-heading" : ""}`}>
      <BackButton label={label} onClick={back} />
      <div className="expedition-title-row">
        <Icon name={icon} size={26} />
        <h1 className="page-title">{title}</h1>
        <small>{parent}</small>
      </div>
      {wallet && ticketBadge}
    </header>
  );
  const shell = (children) => (
    <>
    <SwipePage
      back={region || history ? back : null}
      gestureKey={`${region}-${selected}-${history}`}
      depth={history ? 1 : region ? (selected ? 2 : 1) : 0}
      internalBack
      confirmBack={!!player.gymRun?.active}
      historyKey="expeditions"
      className="expedition-navigation"
    >
      {children}
    </SwipePage>
      {leaveGym && createPortal(
        <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && !busy && setLeaveGym(false)}>
          <SwipePage back={busy ? null : () => setLeaveGym(false)} className="panel modal" role="dialog" aria-modal="true" aria-labelledby="leave-gym-title">
            <h2 id="leave-gym-title">Leave the Gym?</h2>
            <p>Your progress in this run will reset. You will need to battle every trainer again before challenging the Gym Leader. Any badge already earned stays yours.</p>
            <div className="modal-actions">
              <button className="btn secondary" disabled={busy} onClick={() => setLeaveGym(false)}>Stay in Gym</button>
              <button className="btn danger" disabled={busy || !!battleActive || !!encounter} onClick={() => onLeague("gym/abandon", () => { setLeaveGym(false); setSelected(null); })}>Leave and reset</button>
            </div>
          </SwipePage>
        </div>, document.body)}
    </>
  );
  if (dexEntry)
    return (
      <Pokedex
        player={player}
        busy={busy}
        onClaimResearch={(species) => onField?.("species-research/claim", { species })}
        initialSelected={dexEntry}
        initialDetail={dexDetail}
        online={online}
        onFindLocation={openDexDestination}
        onBack={() => { setDexDetail(null); setDexEntry(null); }}
      />
    );
  if (history) {
    const entries = [...(player?.idleHistory || [])];
    if (
      player?.idleSummary &&
      !entries.some((e) => e.id === player.idleSummary.id)
    )
      entries.unshift(player.idleSummary);
    const when = (t) =>
      t
        ? new Date(t).toLocaleString(undefined, {
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
          })
        : "";
    return shell(
      <section className="expedition-history">
        {heading("Expedition History", "Back to Expeditions", "Idle expeditions", { icon: "journal", wallet: false })}
        {entries.length === 0 && (
          <p className="muted">No completed idle expeditions yet.</p>
        )}
        {entries.map((e) => {
          const caught = (e.encounters || []).filter(
            (x) => x.result === "Caught",
          ).length;
          return (
            <button
              key={e.id}
              className="panel history-row"
              onClick={() => setViewed(e)}
            >
              <img
                src={`${import.meta.env.BASE_URL}emerald/scenes/${areaFor(e.region)?.id || e.region}.png`}
                alt=""
                width="48"
                height="48"
              />
              <span>
                <strong>{areaFor(e.region)?.name || e.region}</strong>
                <small>
                  {e.idleTier && eliteTier(e.idleTier).name+" · "}{when(e.endedAt)} · {(e.encounters || []).length} encounters ·{" "}
                  {caught} caught
                  {e.reason && e.reason !== "Time completed"
                    ? ` · ${e.reason}`
                    : ""}
                </small>
              </span>
              <Icon name="chevron" size={16} />
            </button>
          );
        })}
        {viewed &&
          createPortal(
            <IdleExpeditions
              key={viewed.id}
              p={{
                ...player,
                idleExpedition: null, idleSecond: null,
                idleSummary: { ...viewed, acknowledged: true },
              }}
              viewRequest={1}
              onClose={() => setViewed(null)}
              onCloseStart={() => {}}
              onStart={() => {}}
              onFinish={() => {}}
              onAck={() => {}}
              busy={false}
            />,
            document.body,
          )}
      </section>,
    );
  }
  // Opened regions are playable once their destinations are loaded; simulation can preview them.
  const playable = (r) => r.available || (regionOpen(player, r.id) && areasOf(r.id).length > 0);
  const offered = (r) => regionReady(player, r.id);
  if (!region)
    return shell(
      <div className="region-browser">
        <header className="section-heading wallet-heading">
          <h1 className="page-title">
            <Icon name="explore" size={26} /> Expeditions
          </h1>
          {ticketBadge}
        </header>
        <div className="collection-search expedition-global-search" role="search" aria-label="All regions">
          <Icon name="search" size={20} />
          <input type="search" aria-label="Search places or Pokémon across all regions"
            placeholder="Search places or Pokémon" value={globalQuery}
            onChange={e => setGlobalQuery(e.target.value)} />
          {globalQuery && <button type="button" className="collection-search-clear" aria-label="Clear expedition search"
            onClick={() => setGlobalQuery("")}><Icon name="close" size={14} /></button>}
        </div>
        {resumeBanner}
        {globalQuery.trim() ? (
          <section className="expedition-search-results" aria-label="Expedition search results">
            <div className="expedition-search-summary"><h2>Search results</h2><small role="status">{globalResults.length} across all regions</small></div>
            {globalResults.map(result => {
              const { area: x, region: id, regionName: name, opened, open, matches, suggested } = result;
              const visible = matches.slice(0, 3);
              return <button key={x.id} type="button" className="panel kanto-location expedition-search-result"
                disabled={!opened} aria-label={`Open ${x.name}, ${name}${!opened ? ", region locked" : !open ? ", locked" : ""}`}
                onClick={async () => {
                  setFromGlobalSearch(true); setQuery(""); setRegion(id); setSelected(x.id);
                  setSuggestedMethod(suggested && !isSafariLocation(x.id) ? { areaId: x.id, method: suggested } : null);
                  const changed = open && id !== currentRegion(player) ? await onRegion?.(id) : null;
                  if (changed?.ok !== false && isNewArea(player, x)) onSeen?.(x.id);
                  const next = [x.id, ...recents.filter(a => a !== x.id)].slice(0, 6);
                  setRecents(next); writeList(RECENT_KEY, next);
                }}>
                <Avatar area={x} />
                <div className="expedition-result-copy">
                  <strong>{x.name}</strong>
                  <small className="expedition-result-region">{name}{!opened ? " · Region locked" : !open ? " · Locked" : ""}</small>
                  {visible.map(m => <small className="expedition-result-match" key={m.name}>
                    <Sprite species={m.name} size={23} /><span>{m.name}{m.swarm ? " · Swarm" : ""}<span className="expedition-result-method"> · {m.kind === "historical" ? "Previously seen here" : m.kind === "investigation" ? "Legendary investigation" : m.kind === "sighting" ? "Listed in area sightings" : m.methods.join(" / ")}{m.kind === "habitat" && open && !m.available ? " (locked)" : ""}</span></span>
                  </small>)}
                  {matches.length > 3 && <small>+{matches.length - 3} more Pokémon</small>}
                  {!matches.length && <small>{x.kind}</small>}
                </div>
                <Icon name={open ? "chevron" : "lock"} size={18} />
              </button>;
            })}
            {!globalResults.length && <ContextEmpty title="No matching destinations" hint="Try another location or Pokémon name." actions={<button type="button" className="btn secondary" onClick={() => setGlobalQuery("")}>Clear search</button>} />}
          </section>
        ) : <>{expeditionRegions.map((r) => (
          <button
            key={r.id}
            className="panel expedition-region"
            disabled={!playable(r) && !offered(r)}
            onClick={() => {
              if (offered(r)) return onUnlock?.();
              setRegion(r.id);
              // Choosing a region you have opened makes it the one you are playing in.
              if (playable(r) && r.id !== currentRegion(player)) onRegion?.(r.id);
            }}
          >
            <img
              className="region-card-scenery"
              src={`${import.meta.env.BASE_URL}regions/${r.id}.png`}
              alt=""
            />
            <span className="region-card-shade" aria-hidden="true" />
            <div className="region-card-copy">
              <h2>{r.name}</h2>
              <span className="region-card-caption">
                {playable(r)
                  ? `${areasOf(r.id).length} destinations${newAreas(player).filter((a) => a.region === r.id).length ? ` · ${newAreas(player).filter((a) => a.region === r.id).length} new` : ""}`
                  : offered(r)
                    ? "Professor Oak has news"
                    : "Coming soon"}
              </span>
            </div>
            <Avatar region={r.id} locked={!playable(r)} />
            <span className="region-card-footer" data-extra-description={playable(r) || undefined}>
              <span>
                <Icon name={playable(r) ? "explore" : "lock"} size={16} />
                {playable(r)
                  ? r.id === "kanto" ? "Where the first 151 began" : "Where the journey continues"
                  : offered(r)
                    ? "Choose your partner to begin"
                    : "A new region awaits"}
              </span>
              {(playable(r) || offered(r)) && (
                <span className="region-card-enter">
                  <Icon name="arrow" size={20} />
                </span>
              )}
            </span>
          </button>
        ))}
        <button
          className="btn secondary expedition-history-button"
          onClick={() => setHistory(true)}
        >
          <Icon name="journal" size={18} /> Expedition History
        </button></>}
      </div>,
    );
  const toggleFavorite = (id) => {
    const next = favorites.includes(id) ? favorites.filter((f) => f !== id) : [id, ...favorites];
    setFavorites(next);
    writeList(FAVORITES_KEY, next);
  };
  if (area) {
    const availableMethods = unlockedMethods(area, player, online);
    const chosenMethod = suggestedMethod?.areaId === area.id && availableMethods.includes(suggestedMethod.method)
      ? suggestedMethod.method : selectedEncounterMethod(methods, area.id, availableMethods);
    const locked = !chosenMethod;
    const idleHere = idleSessions(player).some(s => areaFor(s.region)?.id === area.id);
    const idleFull = idleSessions(player).length >= (player.parallelIdleVersion && projectReady(player,"parallelidle") ? 2 : 1);
    // Show Hunt Mode in the facts row where wild battles can start.
    const canHunt =
      !locked && areaUnlocked(player, area) && !gymAt(area.id) && area.tables.length > 0 && !isSafariLocation(area.id);
    const huntToggle = canHunt && (
      <button
        type="button"
        className="location-hunt-toggle"
        aria-pressed={!!huntMode}
        aria-label={huntMode ? "Hunt mode is on. Tap to turn it off." : "Turn on Hunt mode"}
        title="Hold to read how Hunt mode works"
        {...holdTip(() => onHuntIntro?.())}
        onClick={() => onHuntMode?.(!huntMode)}
      >
        Hunt
      </button>
    );
    return shell(
      <section className="expedition-area-page">
        {heading(area.name, dexTrips.length || onBackToDex ? "Back to Pokédex" : fromGlobalSearch ? "Back to search results" : `Back to ${regionName}`, regionName)}
        {resumeBanner}
        {!isSafariLocation(area.id) && <ScaledNote player={player} region={area.region || region || "kanto"} />}
        {!isSafariLocation(area.id) && areaUnlocked(player, area) && <WorldEventRoute player={player} area={area} holidays={holidayEvents} />}
        {/* During a Safari run the controls come first, so the scenery steps aside. */}
        {!(isSafariLocation(area.id) && player?.safari && (player.safari.location || SAFARI_AREA_ID) === area.id) && (
        <div
          className="location-identity-hero"
          aria-label={`${area.name} scenery`}
        >
          <ExpeditionScenery areaId={area.id} player={player} />
          {areaUnlocked(player, area) && (
            <button
              className="kanto-star hero-star"
              aria-pressed={favorites.includes(area.id)}
              aria-label={favorites.includes(area.id) ? `Unpin ${area.name}` : `Pin ${area.name} to Up next`}
              onClick={() => toggleFavorite(area.id)}
            >
              <Icon name="star" size={24} />
              <span>{favorites.includes(area.id) ? "Pinned" : "Pin"}</span>
            </button>
          )}
        </div>
        )}

        {!areaUnlocked(player, area) ? (
          <section className="panel location-locked" role="status">
            <Icon name="lock" size={22} />
            <div>
              <strong>Locked</strong>
              <p>{lockText(area)}</p>
            </div>
          </section>
        ) : gymAt(area.id) ? (
          <section className="panel gym-banner">
            <BadgeIcon
              id={gymAt(area.id).badge}
              earned={(player?.badges || []).includes(gymAt(area.id).badge)}
              size={40}
            />
            <div>
              <strong>{gymAt(area.id).name}</strong>
              <p>{gymAt(area.id).badgeName}</p>
            </div>
            <span className="gym-level-cap" role="status" aria-label={`Current level cap ${levelCapIn(player, area.region || "kanto")}`}>Lv. cap <strong>{levelCapIn(player, area.region || "kanto")}</strong></span>
          </section>
        ) : !area.tables.length ? (
          <section className="panel">
            <p>No Pokémon can be found here.</p>
          </section>
        ) : isSafariLocation(area.id) ? (
          <SafariZone player={player} busy={busy} onStep={onSafari} location={area.id} onResume={(id) => { setRegion(areaFor(id)?.region || "kanto"); setSelected(id); }} />
        ) : (
          <>
            {(player?.repel?.left || 0) > 0 && (
              <p className="repel-note" role="status">
                <ItemIcon id={player.repel.item} size={20} /> Repel: wild Pokémon weaker than your lead stay away for {player.repel.left} more explore
                {player.repel.left === 1 ? "" : "s"}.
              </p>
            )}
            <dl className={`location-expedition-facts${canHunt ? " has-hunt" : ""}`}>
              <div>
                <dt>Levels</dt>
                <dd>{range(area, player, online).replace(/^Lv\. /, "")}</dd>
              </div>
              <div>
                <dt>Idle</dt>
                <dd>1 Ticket</dd>
              </div>
              <div>
                <dt>Explore</dt>
                <dd>Free</dd>
              </div>
              {huntToggle && (
                <div className="location-hunt-fact">
                  <dt className="sr-only">Hunt Mode</dt>
                  <dd>{huntToggle}</dd>
                </div>
              )}
            </dl>
            <section className="panel location-method-panel">
              {availableMethods.length === 1 && (
                <p className="location-method-single">
                  <span>Encounter Method</span>
                  <strong>
                    {availableMethods[0] === "land" ? "Land / interior" : METHOD_NAMES[availableMethods[0]]}
                  </strong>
                </p>
              )}
              {availableMethods.length > 1 && (
                <AppSelect
                  label="Encounter Method"
                  fitContent
                  aria-label="Encounter Method"
                  value={chosenMethod}
                  onChange={(e) => setMethod(e.target.value)}
                >
                  {availableMethods.map((m) => (
                    <option key={m} value={m}>
                      {m === "land" ? "Land / interior" : METHOD_NAMES[m]}
                    </option>
                  ))}
                </AppSelect>
              )}
              {locked && (
                <p className="muted">
                  No expedition approaches are available here yet.
                </p>
              )}
            </section>
            <div className="area-actions">
              <button
                className="btn secondary"
                disabled={
                  busy || idleFull || !tickets || locked || !!pendingSummary
                }
                onClick={() =>
                  encounter
                    ? onBlocked?.()
                    : onIdle({ region: area.id, method: chosenMethod })
                }
                aria-label={`Idle ${area.name}`}
              >
                <Icon name="journal" size={16} /> Idle
              </button>
              <button
                className={`btn secondary${huntMode && player?.huntTarget ? " area-hunt-go" : ""}`}
                disabled={busy || locked}
                onClick={() =>
                  encounter ? onBlocked?.() : onExplore(area.id, chosenMethod)
                }
                aria-label={huntMode && player?.huntTarget ? `Hunt ${player.huntTarget} at ${area.name}` : `Explore ${area.name}`}
              >
                {huntMode && player?.huntTarget ? (
                  <>
                    <Sprite species={player.huntTarget} size={48} /> {speciesLabel(player.huntTarget)}
                  </>
                ) : (
                  <>
                    <Icon name="explore" size={16} /> Explore
                  </>
                )}
              </button>
            </div>
          </>
        )}
        {areaUnlocked(player, area) && giftsAt(player, area.id).filter(gift => gift.id !== "celadon-eevee").map(gift => (
          <section className="panel location-gift" key={gift.id} aria-label={`${gift.species} gift`}>
            <Sprite species={gift.species} form={gift.form} gender={gift.gender} size={64} />
            <div><h2>{gift.title}</h2><p>Receive {gift.species} · Lv. {gift.level}</p></div>
            <button className="btn secondary" disabled={gift.claimed || busy || !!encounter || !!battleActive || !!player.gymRun?.active || !!player.leagueRun?.active} onClick={() => onGift?.(gift.id)}>{gift.claimed ? "Received" : "Receive gift"}</button>
          </section>
        ))}
        {areaUnlocked(player, area) && (
        <TrainerBattles
          key={area.id}
          player={player}
          area={area}
          tickets={tickets}
          blocked={busy || !!encounter || !!battleActive}
          onTrainer={onTrainer}
          onLeague={onLeague}
          onBag={onBag}
          onRivalLocation={(id) => { setRegion(areaFor(id)?.region || area.region); setSelected(id); }}
        />
        )}
        {areaUnlocked(player, area) && !(isSafariLocation(area.id) && player.safari && (player.safari.location || SAFARI_AREA_ID) === area.id) && (
          <AreaMasteryPanel player={player} areaId={area.id} busy={busy || !!encounter || !!battleActive} onClaim={(id) => onField?.("area-mastery/claim", { id })} />
        )}
        {!(isSafariLocation(area.id) && player?.safari && (player.safari.location || SAFARI_AREA_ID) === area.id) && (
          <AreaSightings player={player} area={area} onSelect={setDexEntry} onHunt={isSafariLocation(area.id) ? undefined : (species, huntMethod) => { if (species !== player.huntTarget) setMethod(huntMethod); onHunt?.(species); }} method={chosenMethod} methods={availableMethods} huntBusy={busy || !!encounter || !!battleActive} />
        )}
      </section>,
    );
  }
  const now = Date.now(),
    badges = badgeCountIn(player || {}, region || "kanto"),
    unlockedHere = (x) => areaUnlocked(player, x);
  const progress = Object.fromEntries(
    placesHere.map((x) => [x.id, areaProgress(player, x, now)]),
  );
  const filtering = query.trim() !== "" || gapsOnly;
  // Search covers everything found at a place: its name, wild Pokémon, trainers, and Gym, leader and badge.
  const clean = (t) => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const indexOf = (x) =>
    (searchCache.current[`${x.id}:${!!player?.simulated}:${(player?.regionChampions || []).join(",")}`] ||= {
      trainers: trainerList(player, x.id).map((t) => ({ name: t.name, gym: t.kind === "gym", badge: t.badge?.name || "" })),
      gym: !!gymAt(x.id),
    });
  const q = clean(query.trim());
  const pokemonMatchesHere = q ? new Map(expeditionSearch(player, q, { online, now, regionId: region || "kanto" }).map(r => [r.area.id, r.matches])) : new Map();
  // Why a place matched, other than its name.
  const reasonFor = (x) => {
    if (!q || clean(x.name).includes(q)) return "";
    const idx = indexOf(x),
      mons = pokemonMatchesHere.get(x.id) || [],
      who = idx.trainers.filter((t) => clean(t.name).includes(q)),
      badge = idx.trainers.find((t) => t.badge && clean(t.badge).includes(q));
    if (mons.length) {
      const names = mons.slice(0, 3).map(m => m.name).join(", ");
      if (mons.every(m => m.kind === "historical")) return `${names} previously seen here`;
      if (mons.every(m => m.kind === "investigation")) return `${names} · Legendary investigation`;
      if (mons.every(m => m.kind === "sighting")) return `${names} · Area sightings`;
      return `${names} found here`;
    }
    if (who.length) return `${who[0].gym ? "Gym Leader" : "Trainer"}: ${who.slice(0, 2).map((t) => t.name.replace(/^Gym Leader /, "")).join(", ")}`;
    if (badge) return `${badge.badge} Badge`;
    if (idx.gym && "gym".includes(q)) return "Has a Gym";
    return "";
  };
  const matches = (x) =>
    (!q || clean(x.name).includes(q) || !!reasonFor({ ...x, name: "" })) &&
    (!gapsOnly || progress[x.id].missing > 0);
  // Locked places only show when asked for (or when searching for one by name).
  const eligible = placesHere.filter(
    (x) => matches(x) && (showLocked || unlockedHere(x)),
  );
  const hiddenLocked = placesHere.filter((x) => matches(x) && !unlockedHere(x)).length;
  const todo = (x) => progress[x.id].missing + 2 * progress[x.id].trainersLeft;
  const flat =
    sort === "recent"
      ? [...eligible].sort((p1, p2) => {
          const r1 = recents.indexOf(p1.id),
            r2 = recents.indexOf(p2.id);
          return (r1 < 0 ? 99 : r1) - (r2 < 0 ? 99 : r2) || p1.order - p2.order;
        })
      : sort === "todo"
        ? [...eligible].sort((p1, p2) => todo(p2) - todo(p1) || p1.order - p2.order)
        : null;
  const grouped = !filtering && sort === "order";
  const journey = journeyChapters(areasOf(region || "kanto"), region || "kanto");
  const eligibleIds = new Set(eligible.map(a => a.id));
  const chapters = grouped ? journey.map(c => ({ ...c, areas: c.areas.filter(a => eligibleIds.has(a.id)) })).filter(c => c.areas.length) : [];
  const journeyRank = new Map(journey.flatMap(c => c.areas).map((a, i) => [a.id, i]));
  const orderedEligible = [...eligible].sort((a,b) => journeyRank.get(a.id) - journeyRank.get(b.id));
  const missingGym = regionBadges(region || "kanto").findIndex(b => !(player.badges || []).includes(b.id));
  const currentLeg = missingGym >= 0 ? missingGym : championBeaten(player, region || "kanto") ? 9 : 8;
  // Explored = you have caught or beaten a wild Pokémon there. Gyms have no wild
  // Pokémon, so they count once you hold their badge (the League: the Champion).
  const wildDone = new Set(player?.quests?.totals?.areas || []);
  const isExplored = (x) => {
    if (wildDone.has(x.id)) return true;
    const gym = gymAt(x.id);
    if (gym) return (player?.badges || []).includes(gym.badge);
    if (/(^|-)pokemon-league$/.test(x.id)) return championBeaten(player, x.region || "kanto");
    return false;
  };
  const explored = { has: (id) => isExplored(placesHere.find((a) => a.id === id)) };
  const isOpen = (c) =>
    chapterOpen[chapterKey(region, c.badges)] ?? (chapterShouldOpen(c, currentLeg, unlockedHere, isExplored) || c.areas.some((x) => isNewArea(player, x)));
  const pickArea = (x) => {
    setQuery("");
    setSelected(x.id);
    if (isNewArea(player, x)) onSeen?.(x.id);
    const next = [x.id, ...recents.filter((id) => id !== x.id)].slice(0, 6);
    setRecents(next);
    writeList(RECENT_KEY, next);
  };
  const setShowLocked = (on) => {
    setShowLockedState(on);
    try {
      localStorage.setItem(LOCKED_KEY, on ? "1" : "0");
    } catch {}
  };
  // Favor accessible locations that help with the current stage of the journey.
  const upNext = filtering ? [] : recommendLocations({
    player, places: placesHere, journey, currentLeg, favorites,
    explored: isExplored, online, now,
  });
  // While shiny hunting, the places the target can be found (that you can open) come first.
  const huntName = player?.huntTarget ? speciesLabel(player.huntTarget) : "";
  const huntPlaces =
    player?.huntTarget && !filtering
      ? placesHere.filter(
          (x) =>
            unlockedHere(x) &&
            speciesAt(x, player).some((n) => n.toLowerCase() === String(player.huntTarget).toLowerCase()),
        )
      : [];
  const swarm = filtering ? null : swarmFor(player, region || "kanto", now);
  const swarmBanner = swarm && (
    <button className="panel swarm-banner" onClick={() => pickArea(areaFor(swarm.area))} aria-label={`Open ${swarm.areaName}, where ${speciesLabel(swarm.species)} are swarming`}>
      <Sprite species={swarm.species} size={40} />
      <span>
        <strong>{speciesLabel(swarm.species)} are swarming on {swarm.areaName}!</strong>
        <small>View location and details</small>
      </span>
      <Icon name="chevron" />
    </button>
  );
  const row = (x) => {
    const g = progress[x.id], gym = gymAt(x.id), completed = !!gym && (player.badges || []).includes(gym.badge);
    return (
      <div className="kanto-row" key={x.id}>
        <button
          className="panel kanto-location"
          data-locked={!unlockedHere(x)}
          onClick={() => pickArea(x)}
          aria-label={`Open ${x.name}`}
          aria-describedby={completed ? `gym-completed-${x.id}` : undefined}
        >
          {gym ? <span className="location-avatar gym-badge-avatar" role="img" aria-label={`${gym.badgeName}${(player.badges || []).includes(gym.badge) ? " · Earned" : " · Not yet earned"}`}><BadgeIcon id={gym.badge} size={34} /></span> : <Avatar area={x} />}
          <div>
            <strong className="location-name">
              <span>{x.name}</span>
              {!completed && isNewArea(player, x) && <span className="new-pill location-new">New</span>}
            </strong>
            <small>
              {gymAt(x.id)
                ? <>{gym.name} · {gym.badgeName} {completed && <span id={`gym-completed-${x.id}`} className="location-completed" role="img" aria-label="Completed"><Icon name="check" size={12} /></span>}</>
                : (
                    <>
                      {x.kind === "City / town" ? "City / Town" : x.kind} ·{" "}
                      {unlockedHere(x) ? range(x, player, online) : "Locked"}
                    </>
                  )}
            </small>
            {reasonFor(x) && <small className="match-reason">{reasonFor(x)}</small>}
            {swarm?.area === x.id && <small className="swarm-tag">Swarm: {speciesLabel(swarm.species)}</small>}
            {unlockedHere(x) && (!isExplored(x) || g.total > 0 || g.trainersLeft > 0) && (
              <small className="area-progress">
                {!isExplored(x) && <span className="unexplored">Not explored yet</span>}
                {g.total > 0 && (
                  <span data-done={g.missing === 0}>
                    Caught {g.caught}/{g.total}
                  </span>
                )}
                {g.trainersLeft > 0 && (
                  <span>
                    {g.trainersLeft} trainer{g.trainersLeft === 1 ? "" : "s"} left
                  </span>
                )}
              </small>
            )}
          </div>
          {unlockedHere(x) ? <Icon name="chevron" /> : <Icon name="lock" size={18} />}
        </button>
      </div>
    );
  };
  const map = TOWN_MAPS_ENABLED ? townMaps[region] : null;
  const switcher = map && <TownMapPicker active={mapRegion === region} onChange={show => setMapRegion(show ? region : null)} />;
  if (map && mapRegion === region) return shell(
    <section className="kanto-browser">
      {heading(regionName, "Back to Regions")}
      {switcher}
      <TownMap map={map} name={regionName} player={player} areas={placesHere} onOpen={pickArea} />
    </section>,
  );
  return shell(
    <section className="kanto-browser">
      {heading(regionName, "Back to Regions")}
      {switcher}
      {resumeBanner}
      {regionalConditions && (
        <RegionalConditionBanner player={player} region={region} onEnter={onRegionalCondition}
          disabled={busy || !!encounter || !!battleActive || !!player.gymRun?.active || !!player.leagueRun?.active || !!player.safari} />
      )}
      {swarmBanner}
      <BadgeCase player={player} region={region || "kanto"} />
      <div className="location-filters">
        <label className="area-search">
          <span className="sr-only">Find a location</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${regionName}`}
          />
        </label>
        <AppSelect
          label="Show"
          hideLabel
          fitContent
          value={view}
          onChange={(e) => setView(e.target.value)}
        >
          <option value="order">Game order</option>
          <option value="new">New Pokémon</option>
          <option value="recent">Recently visited</option>
          <option value="todo">Most to do</option>
        </AppSelect>
      </div>
      {huntPlaces.length > 0 && (
        <section className="up-next hunt-places" aria-label={`Where to find ${huntName}`}>
          <h2>
            <ShinyMark /> Hunting {huntName}
          </h2>
          <div className="up-next-strip" data-gesture-lock>
            {huntPlaces.map((x) => (
              <button key={x.id} className="up-next-tile" onClick={() => pickArea(x)}>
                <Avatar area={x} />
                <strong>{x.name}</strong>
                <small data-tag="hunt">{range(x, player, online)}</small>
              </button>
            ))}
          </div>
        </section>
      )}
      {upNext.length > 0 && (
        <section className="up-next" aria-label="Up next">
          <h2>Up next</h2>
          <div className="up-next-strip" data-gesture-lock>
            {upNext.map(([x, tag, kind]) => (
              <button key={x.id} className="up-next-tile" onClick={() => pickArea(x)}>
                <Avatar area={x} />
                <strong>{x.name}</strong>
                <small data-tag={kind}>{tag}</small>
              </button>
            ))}
          </div>
        </section>
      )}
      <div className={`kanto-locations${grouped ? "" : " is-flat"}`}>
        {grouped
          ? chapters.map((c) => {
              const open = isOpen(c),
                seen = c.areas.filter((x) => explored.has(x.id)).length;
              return (
                <section className="kanto-chapter" key={c.badges}>
                  <button
                    className="chapter-head"
                    aria-expanded={open}
                    onClick={() => setChapterOpen({ ...chapterOpen, [chapterKey(region, c.badges)]: !open })}
                  >
                    <span className="journey-badge" aria-hidden="true">{c.gymId ? <BadgeIcon id={gymAt(c.gymId)?.badge} size={30} /> : <Icon name={c.badges === 9 ? "collection" : "battle"} size={26} />}</span>
                    <span className="journey-title">
                      <strong>{c.title}</strong>
                      <small>
                        {c.gymId ? gymAt(c.gymId)?.badgeName : c.badges === 9 ? "Post-game" : "Pokémon League"}
                        {" · "}
                        {seen} of {c.areas.length} explored
                      </small>
                    </span>
                    {c.areas.every((x) => !unlockedHere(x)) ? (
                      <Icon name="lock" size={18} />
                    ) : (
                      <Icon name={open ? "up" : "down"} size={18} />
                    )}
                  </button>
                  {open && c.areas.map(row)}
                </section>
              );
            })
          : (flat || orderedEligible).map(row)}
      </div>
      {eligible.length > 0 && hiddenLocked > 0 && (
        <p className="locked-note">
          {showLocked ? (
            <button className="link-button" onClick={() => setShowLocked(false)}>
              Hide locked locations
            </button>
          ) : (
            <>
              {hiddenLocked} more {query.trim() || gapsOnly ? "matching " : ""}location{hiddenLocked === 1 ? "" : "s"} locked.{" "}
              <button className="link-button" onClick={() => setShowLocked(true)}>
                Show locked
              </button>
            </>
          )}
        </p>
      )}
      {!eligible.length && <ContextEmpty
        title={hiddenLocked ? "Matching locations are locked" : q ? "No matching locations" : gapsOnly ? "No locations with new Pokémon" : "No locations available"}
        hint={hiddenLocked ? "Show locked locations to see how to unlock them." : q ? "Search for a location, Pokémon, or Trainer in this region." : gapsOnly ? "Switch to Game order to see every available location." : "Earn more badges to unlock more destinations."}
        actions={hiddenLocked || q || gapsOnly ? <>
          {hiddenLocked > 0 && <button type="button" className="btn primary" onClick={() => setShowLocked(true)}>Show locked locations</button>}
          {q && <button type="button" className="btn secondary" onClick={() => setQuery("")}>Clear search</button>}
          {gapsOnly && <button type="button" className="btn secondary" onClick={() => setView("order")}>Show all locations</button>}
        </> : null}
      />}
    </section>,
  );
}
