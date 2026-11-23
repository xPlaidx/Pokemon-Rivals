import { journeyChapters } from "../shared/location-journey.js";
import Pokedex from "./Pokedex";
import { readEncounterMethods, writeEncounterMethods, selectedEncounterMethod } from "./encounter-method.js";
import AreaSightings from "./AreaSightings";
import SafariZone from "./SafariZone";
import { regionOpen } from "../shared/region-content.js";
import { currentRegion } from "../shared/caught-region.js";
import { BackButton, AppSelect, SwipePage } from "./ui";
import { InfoButton, TipPopup, useTip, holdTip } from "./Tips";
import { createPortal } from "react-dom";
import IdleExpeditions from "./IdleExpeditions";
import { WalletPills } from "./PokeMart";
import { ItemIcon } from "./item-art";
import React, { useState, useEffect, useLayoutEffect, useRef } from "react";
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
import { trainerList, gymAt, leagueInfo } from "../shared/trainers.js";
import { awayIds } from "../shared/condition.js";
import { regionBadges, championBeaten, regionReady, overCapMembers, swapSuggestions, levelCapIn } from "../shared/region-progress.js";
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
  const urls = ["kanto", "johto", "hoenn"].map((r) => `${base}regions/${r}.png`);
  for (const name of "bulbasaur charmander squirtle chikorita cyndaquil totodile treecko torchic mudkip".split(" "))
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
// Shown when Explore or Idle is tapped while team members are above this region's level cap.
function CapPopup({ player, region, onTeam, onGo, onClose, busy }) {
  const [swapFor, setSwapFor] = useState(null);
  const over = overCapMembers(player, region),
    cap = levelCapIn(player, region),
    team = player.teamIds || [],
    canGo = team.length > over.length,
    away = awayIds(player);
  // Everything owned that is not on the team: what a Swap can bring in.
  const spare = (player.party || [])
    .filter((c) => !team.includes(c.id))
    .sort((a, b) => b.level - a.level || String(a.species).localeCompare(String(b.species)));
  const swapTarget = swapFor && player.party.find((c) => c.id === swapFor);
  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <SwipePage back={swapFor ? () => setSwapFor(null) : onClose} className="panel modal cap-popup" role="dialog" aria-modal="true" aria-labelledby="cap-popup-title">
        {swapTarget ? (
          <>
            <h2 id="cap-popup-title">Swap out {swapTarget.nickname || speciesLabel(swapTarget.species)}</h2>
            <p className="cap-level">
              Level cap <strong>Lv. {cap}</strong>
            </p>
            <div className="cap-collection" role="list">
              {spare.length === 0 && <p className="muted">You have no other Pokémon.</p>}
              {spare.map((c) => {
                const tooHigh = c.level > cap,
                  gone = away.has(c.id),
                  disabled = busy || tooHigh || gone;
                return (
                  <button
                    key={c.id}
                    role="listitem"
                    type="button"
                    className={`cap-mon${disabled ? " is-disabled" : ""}`}
                    disabled={disabled}
                    onClick={() => {
                      onTeam(team.map((id) => (id === swapTarget.id ? c.id : id)));
                      setSwapFor(null);
                    }}
                  >
                    <Sprite species={c.species} shiny={c.shiny} size={56} />
                    <strong>{c.nickname || speciesLabel(c.species)}</strong>
                    <small className={tooHigh ? "cap-over" : undefined}>
                      Lv. {c.level}
                      {tooHigh ? " · over the cap" : gone ? " · on an expedition" : ""}
                    </small>
                  </button>
                );
              })}
            </div>
            <button className="btn secondary" onClick={() => setSwapFor(null)}>
              Back
            </button>
          </>
        ) : (
          <>
            <h2 id="cap-popup-title">Pokémon Above Level Cap</h2>
            <p className="cap-level">
              Level cap <strong>Lv. {cap}</strong>
            </p>
            {over.length === 0 ? (
              <p className="muted">Everyone on your team is at or under the cap.</p>
            ) : (
              <div className="cap-list">
                {over.map((c) => (
                  <div className="cap-row" key={c.id}>
                    <Sprite species={c.species} shiny={c.shiny} size={56} />
                    <span>
                      <strong>{c.nickname || speciesLabel(c.species)}</strong>
                      <small className="cap-over">Lv. {c.level}</small>
                    </span>
                    <button className="btn secondary" disabled={busy} onClick={() => setSwapFor(c.id)}>
                      Swap
                    </button>
                  </div>
                ))}
              </div>
            )}
            {over.length === 0 ? (
              <button className="btn cap-continue" disabled={busy} onClick={onGo}>
                Continue
              </button>
            ) : (
              <button className="btn danger" disabled={busy || !canGo} onClick={onGo}>
                Go without them
              </button>
            )}
            {over.length > 0 && !canGo && <small className="muted">None of your team can go. Swap at least one Pokémon first.</small>}
            <button className="btn secondary" onClick={onClose}>
              Cancel
            </button>
          </>
        )}
      </SwipePage>
    </div>
  );
}
// Trainers (and the rival) found at a location; battles are manual.
function LeagueRun({ player, blocked, onLeague, region }) {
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
function TrainerBattles({ player, area, tickets, blocked, onTrainer, onLeague, onBag }) {
  const now = Date.now(),
    list = trainerList(player, area.id, now).filter((t) => t.state !== "done" || t.kind === "gymtrainer");
  const isGym = list.some((t) => t.kind === "gym" || t.kind === "gymtrainer"),
    gymTip = useTip("gym", { ready: isGym, covers: ["trainers"] }),
    trainerTip = useTip("trainers", { ready: !isGym && list.length > 0, covers: [] });
  const regionTitle = (area.region || "kanto").replace(/^./, (c) => c.toUpperCase()),
    isLeaguePlace = area.id === "pokemon-league" || area.id === "johto-pokemon-league" || area.id === "hoenn-pokemon-league";
  // The League place always says what is needed, even before any League member can be fought.
  if (!list.length && !(isLeaguePlace && onLeague)) return null;
  return (
    <section className="trainer-battles" aria-label="Trainers">
      <div className="section-title-row">
        <h2>Trainers</h2>
        <InfoButton onClick={isGym ? gymTip.show : trainerTip.show} label="How trainer battles work" />
      </div>
      <TipPopup
        tip={trainerTip}
        title="Trainer battles"
        points={[
          "Win for party EXP, Trainer EXP and items.",
          "Rematches cost 1 ticket and need time to recover.",
          `Gym leaders award a badge that opens more of ${regionTitle}.`,
        ]}
      />
      <TipPopup
        tip={gymTip}
        title="How Gyms work"
        icon="shield"
        points={[
          "Beat the Gym's trainers in order, then the leader.",
          "Use Bag items between battles. HP, PP and status carry over, with no automatic recovery during a run.",
          `Leaving the Gym or losing resets the run. Your party stays locked until the run ends. The leader awards a badge that opens more of ${regionTitle}.`,
        ]}
      />
      {(area.id === "pokemon-league" || area.id === "johto-pokemon-league" || area.id === "hoenn-pokemon-league") && onLeague && (
        <LeagueRun player={player} blocked={blocked} onLeague={onLeague} region={area.region} />
      )}
      {isGym && (
        <section className="panel gym-run-status" aria-label="Gym run">
          <strong>{player.gymRun?.active && player.gymRun.area === area.id
            ? `Gym run · ${player.gymRun.step} of ${list.filter(t => t.kind === "gymtrainer").length + 1} battles won`
            : "Beat every trainer, then the Gym Leader in one visit."}</strong>
          <p>Leaving or losing resets this run. You can use Bag items between battles, but cannot change your party.</p>
          {player.gymRun?.active && <button className="btn secondary" disabled={blocked} onClick={onBag}>Bag</button>}
        </section>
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
                  {isGym && ["gymtrainer", "gym"].includes(t.kind) ? `${list.filter(x => ["gymtrainer", "gym"].includes(x.kind)).findIndex(x => x.id === t.id) + 1}. ` : ""}{t.name}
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
    </section>
  );
}
export default function ExpeditionRegions({
  player,
  online = false,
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
  onLeague,
  onBag,
  onSeen,
  battleActive,
  onIdle,
  onResume,
  onRun,
  onBlocked,
  initialArea,
  onPosition,
  navigationMemory = {},
  onSafari,
  onRegion,
  onUnlock,
  onTeam,
}) {
  const [dexEntry, setDexEntry] = useState(null),
    [region, setRegion] = useState(() => player.gymRun?.active ? player.gymRun.region : initialArea?.region ?? null),
    [selected, setSelected] = useState(() => player.gymRun?.active ? player.gymRun.area : initialArea?.areaId ?? null),
    [methods, setMethods] = useState(() => readEncounterMethods(localStorage)),
    [query, setQuery] = useState(() => navigationMemory.query || ""),
    [view, setView] = useState(() => navigationMemory.view || "order"),
    searchCache = useRef({}),
    [showLocked, setShowLockedState] = useState(() => localStorage.getItem(LOCKED_KEY) === "1"),
    [favorites, setFavorites] = useState(() => readList(FAVORITES_KEY)),
    [recents, setRecents] = useState(() => readList(RECENT_KEY)),
    [chapterOpen, setChapterOpen] = useState(() => navigationMemory.chapterOpen || {}),
    [history, setHistory] = useState(false),
    [viewed, setViewed] = useState(null);
  const setMethod = (value) => {
    if (!selected) return;
    const next = { ...methods, [selected]: value };
    setMethods(next);
    writeEncounterMethods(localStorage, next);
  };
  // One list menu: game order, "New Pokémon" (only places with Pokémon you have not caught), or a sort order.
  const gapsOnly = view === "new",
    sort = view === "recent" || view === "todo" ? view : "order";
  useEffect(() => {
    onPosition?.({ region, areaId: selected });
  }, [region, selected]);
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
    window.scrollTo(0, !previous || goingBack ? scrollMemory.current[viewKey] || 0 : 0);
  }, [viewKey]);
  useEffect(() => {
    Object.assign(navigationMemory, { query, view, chapterOpen });
  }, [query, view, chapterOpen]);
  useEffect(() => {
    const remember = () => { scrollMemory.current[viewKey] = Math.max(0, window.scrollY); };
    window.addEventListener("scroll", remember, { passive: true });
    return () => window.removeEventListener("scroll", remember);
  }, [viewKey]);
  const ticketBadge = <WalletPills player={player} showMoney={false} />;
  const resumeBanner = encounter && (
    <section className="panel resume-banner">
      <Sprite species={encounter.species} shiny={encounter.shiny} size={40} />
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
  // Towns with no wild Pokémon (Littleroot, Azalea...) stay out of the list for now.
  const placesHere = areasOf(region || "kanto").filter(
      (a) => !(a.kind === "City / town" && !Object.values(a.tables || {}).flat().length),
    ),
    regionName = expeditionRegions.find((r) => r.id === (region || "kanto"))?.name || "Kanto";
  // Going out with team members above the region's level cap asks first.
  const [capGo, setCapGo] = useState(null);
  const [leaveGym, setLeaveGym] = useState(false);
  const tryGo = (go) => {
    if (!player.gymRun?.active && region && onTeam && overCapMembers(player, region).length) setCapGo(() => go);
    else go();
  };
  const area = placesHere.find((a) => a.id === selected),
    level = trainerLevel(player || {});
  const back = () => {
    if (history) setHistory(false);
    else if (selected && player.gymRun?.active) setLeaveGym(true);
    else if (selected) setSelected(null);
    else {
      setQuery("");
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
        initialSelected={dexEntry}
        onBack={() => setDexEntry(null)}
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
                  {when(e.endedAt)} · {(e.encounters || []).length} encounters ·{" "}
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
                idleExpedition: null,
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
        {resumeBanner}
        {expeditionRegions.map((r) => (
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
            <span className="region-card-footer">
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
        </button>
      </div>,
    );
  const toggleFavorite = (id) => {
    const next = favorites.includes(id) ? favorites.filter((f) => f !== id) : [id, ...favorites];
    setFavorites(next);
    writeList(FAVORITES_KEY, next);
  };
  if (area) {
    const availableMethods = unlockedMethods(area, player, online);
    const chosenMethod = selectedEncounterMethod(methods, area.id, availableMethods);
    const locked = !chosenMethod;
    const idleHere = idle && areaFor(idle.region)?.id === area.id;
    // Show Hunt Mode in the facts row where wild battles can start.
    const canHunt =
      !locked && areaUnlocked(player, area) && !gymAt(area.id) && area.tables.length > 0 && area.id !== "safari-zone";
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
        {heading(area.name, `Back to ${regionName}`, regionName)}
        {capGo && (
          <CapPopup
            player={player}
            region={region}
            busy={busy}
            onTeam={onTeam}
            onClose={() => setCapGo(null)}
            onGo={() => {
              const go = capGo;
              setCapGo(null);
              go();
            }}
          />
        )}
        {resumeBanner}
        {/* During a Safari run the controls come first, so the scenery steps aside. */}
        {!(area.id === "safari-zone" && player?.safari) && (
        <div
          className="location-identity-hero"
          aria-label={`${area.name} scenery`}
        >
          <img
            src={`${import.meta.env.BASE_URL}emerald/scenes/${area.id}.png`}
            alt=""
          />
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
        ) : area.id === "safari-zone" ? (
          <SafariZone player={player} busy={busy} onStep={onSafari} />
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
                  busy || !!idle ||
                  (!idleHere &&
                    (!tickets ||
                      locked ||
                      (!!pendingSummary && !idle)))
                }
                onClick={() =>
                  encounter
                    ? onBlocked?.()
                    : tryGo(() => onIdle({ region: area.id, method: chosenMethod }))
                }
                aria-label={`Idle ${area.name}`}
              >
                <Icon name="journal" size={16} /> Idle
              </button>
              <button
                className={`btn secondary${huntMode && player?.huntTarget ? " area-hunt-go" : ""}`}
                disabled={busy || locked}
                onClick={() =>
                  encounter ? onBlocked?.() : tryGo(() => onExplore(area.id, chosenMethod))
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
            <Sprite species={gift.species} size={64} />
            <div><h2>{gift.title}</h2><p>Receive {gift.species} · Lv. {gift.level}</p></div>
            <button className="btn secondary" disabled={gift.claimed || busy || !!encounter || !!battleActive || !!player.gymRun?.active || !!player.leagueRun?.active} onClick={() => onGift?.(gift.id)}>{gift.claimed ? "Received" : "Receive gift"}</button>
          </section>
        ))}
        {areaUnlocked(player, area) && (
        <TrainerBattles
          player={player}
          area={area}
          tickets={tickets}
          blocked={busy || !!encounter || !!battleActive}
          onTrainer={onTrainer}
          onLeague={onLeague}
          onBag={onBag}
        />
        )}
        {!(area.id === "safari-zone" && player?.safari) && (
          <AreaSightings player={player} area={area} onSelect={setDexEntry} onHunt={area.id === "safari-zone" ? undefined : (species, huntMethod) => { if (species !== player.huntTarget) setMethod(huntMethod); onHunt?.(species); }} method={chosenMethod} methods={availableMethods} huntBusy={busy || !!encounter || !!battleActive} />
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
      species: speciesAt(x, player),
      trainers: trainerList(player, x.id).map((t) => ({ name: t.name, gym: t.kind === "gym", badge: t.badge?.name || "" })),
      gym: !!gymAt(x.id),
    });
  const q = clean(query.trim());
  // Why a place matched, other than its name.
  const reasonFor = (x) => {
    if (!q || clean(x.name).includes(q)) return "";
    const idx = indexOf(x),
      mons = idx.species.filter((n) => clean(n).includes(q)),
      who = idx.trainers.filter((t) => clean(t.name).includes(q)),
      badge = idx.trainers.find((t) => t.badge && clean(t.badge).includes(q));
    if (mons.length) return `${mons.slice(0, 3).join(", ")} found here`;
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
    if (x.id === "pokemon-league" || x.id === "johto-pokemon-league" || x.id === "hoenn-pokemon-league") return championBeaten(player, x.region || "kanto");
    return false;
  };
  const explored = { has: (id) => isExplored(placesHere.find((a) => a.id === id)) };
  const isOpen = (c) =>
    chapterOpen[c.badges] ?? (c.badges === currentLeg || c.areas.some((x) => isNewArea(player, x)));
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
  // Pinned places first, then places you have not visited, then the places
  // where a visit would add the most (Pokémon to catch, trainers to beat).
  const upNext = (() => {
    if (filtering) return [];
    const open = placesHere.filter(
        (x) => unlockedHere(x) && (!x.tables.length || unlockedLevelRange(x, player)),
      ),
      byId = (id) => open.find((x) => x.id === id),
      pinned = favorites.map(byId).filter(Boolean),
      rest = open.filter((x) => !favorites.includes(x.id)),
      score = (x) => todo(x),
      fresh = rest
        .filter((x) => !explored.has(x.id) || isNewArea(player, x))
        .sort((p1, p2) => score(p2) - score(p1) || p1.order - p2.order),
      busy = rest
        .filter((x) => explored.has(x.id) && !isNewArea(player, x) && score(x) > 0)
        .sort((p1, p2) => score(p2) - score(p1) || p1.order - p2.order);
    const label = (x, kind) => {
      const g = progress[x.id];
      if (kind === "Pinned") return "Pinned";
      if (g.missing > 0) return `${g.missing} to catch`;
      return g.trainersLeft > 0 ? `${g.trainersLeft} trainer${g.trainersLeft === 1 ? "" : "s"}` : "Unvisited";
    };
    return [
      ...pinned.map((x) => [x, "Pinned"]),
      ...fresh.map((x) => [x, "New"]),
      ...busy.map((x) => [x, "Todo"]),
    ]
      .slice(0, 8)
      .map(([x, kind]) => [x, label(x, kind), kind]);
  })();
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
  const row = (x) => {
    const g = progress[x.id], gym = gymAt(x.id);
    return (
      <div className="kanto-row" key={x.id}>
        <button
          className="panel kanto-location"
          data-locked={!unlockedHere(x)}
          onClick={() => pickArea(x)}
          aria-label={`Open ${x.name}`}
        >
          {gym ? <span className="location-avatar gym-badge-avatar" role="img" aria-label={`${gym.badgeName}${(player.badges || []).includes(gym.badge) ? " · Earned" : " · Not yet earned"}`}><BadgeIcon id={gym.badge} size={34} /></span> : <Avatar area={x} />}
          <div>
            <strong className="location-name">
              <span>{x.name}</span>
              {isNewArea(player, x) && <span className="new-pill location-new">New</span>}
            </strong>
            <small>
              {gymAt(x.id)
                ? `${gymAt(x.id).name} · ${gymAt(x.id).badgeName}`
                : (
                    <>
                      {x.kind === "City / town" ? "City / Town" : x.kind} ·{" "}
                      {unlockedHere(x) ? range(x, player, online) : "Locked"}
                    </>
                  )}
            </small>
            {reasonFor(x) && <small className="match-reason">{reasonFor(x)}</small>}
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
  return shell(
    <section className="kanto-browser">
      {heading(regionName, "Back to Regions")}
      {resumeBanner}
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
                    onClick={() => setChapterOpen({ ...chapterOpen, [c.badges]: !open })}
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
      {hiddenLocked > 0 && (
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
      {!eligible.length && <p>No matching locations.</p>}
    </section>,
  );
}
