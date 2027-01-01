import { ExpeditionFocus, ExpeditionFocusStatus } from "./ExpeditionFocus";
import { focusUnlocked } from "../shared/expedition-focus.js";
import { IdleTierSelector, EliteCache } from "./EliteExpedition";
import { eliteChampion, eliteUnlocked, eliteDestinationForClient, eliteTier, eliteCacheFor, idleTierHours, hoursLabel } from "../shared/elite-expeditions.js";
import "./research-contracts.css";
import "./elite-expedition-locations.css";
import { SPECIAL_BALLS } from "../shared/balls.js";
import { prepareIdleDefaults, IDLE_BALL_NAMES, idleBallAvailable } from "./idle-defaults";
import { idleSessions, idleReservationIds, idleAwayIds, competitiveRunIds } from "../shared/idle-sessions.js";
import { daycareIds } from "../shared/daycare.js";
import { conditionLater } from "../shared/condition.js";
import { PokemonValues } from "./pokemon-values";
import { BIKES, MACH_RIDES, currentBike, fuelCount, bikeRides, rideHours } from "../shared/bike.js";
import { SwipePage } from "./ui";
import IdlePokemonPicker from "./IdlePokemonPicker";
import { ITEMS, projectReady } from "../shared/items.js";
import { fossilById } from "../shared/fossils.js";
import { ItemIcon } from "./item-art";
import FamilyCandy from "./FamilyCandy";
import { EggArt } from "./Eggs";
import { areaFor } from "../shared/expeditions.js";
import { formatMoney } from "../shared/money.js";
import React, { useEffect, useRef, useState } from "react";
import { Sprite, Icon, TrainerPic, ShinyMark } from "./art";
function duration(ms, remaining = false) {
  if (remaining) {
    const seconds = Math.max(0, Math.ceil(ms / 1000));
    return [
      Math.floor(seconds / 3600),
      Math.floor(seconds / 60) % 60,
      seconds % 60,
    ]
      .map((n) => String(n).padStart(2, "0"))
      .join(":");
  }
  const mins = Math.max(
    0,
    remaining ? Math.ceil(ms / 60000) : Math.floor(ms / 60000),
  );
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}
// Same thresholds as the battle HP bar: green above half, yellow above
// about a fifth, red below that.
function hpTone(hp, maxhp) {
  const filled = Math.max(1, Math.floor((48 * hp) / maxhp));
  return filled > 24 ? "hp-green" : filled > 9 ? "hp-yellow" : "hp-red";
}
import { idleBonus, MATCH, IDLE_PARTY_MAX } from "../shared/idle-bonus.js";
import { speciesData, speciesLabel } from "../shared/game-data.js";
import { familyCandyLabel } from "../shared/catch-candy.js";
import { InfoButton, TipPopup, useTip } from "./Tips";
import { HoldButton, QuantityValue } from "./quantity";
// Plain-language "what does sending these Pokémon do here".
function ExpeditionBonus({ bonus, place, count }) {
  const lines = [];
  if (bonus.match > 0) lines.push(`+${Math.round(bonus.match * MATCH.per * 100)}% EXP`);
  for (const pk of bonus.perks)
    if (pk.count > 0)
      lines.push(
        { trainer: `+${pk.percent}% catch chance`, forager: `+${pk.percent}% chance of extra finds`, scout: `+${pk.percent}% chance of rare Pokémon` }[pk.id],
      );
  return (
    <div className="ix-bonus" role="status">
      <span className="ix-bonus-types">
        {place || "This place"} suits
        {bonus.favored.map((t) => (
          <span className={`type ${t.toLowerCase()}`} key={t}>{t}</span>
        ))}
        Pokémon
      </span>
      {lines.length > 0 ? (
        <ul>
          {lines.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      ) : (
        <small>
          {count > 0
            ? "None of your picks suit it. They still explore, with no bonus."
            : `Send ${bonus.favored.join(" or ")} Pokémon for bonus EXP.`}
        </small>
      )}
    </div>
  );
}
function ExpeditionResultsBody({ children }) {
  return <div className="framed-popup-body" tabIndex={0} role="region" aria-label="Expedition results">{children}</div>;
}

export default function IdleExpeditions({
  p,
  regions,
  startRegion,
  onCloseStart,
  onStart,
  onClaimCache,
  onAck,
  onFinish,
  onRecall,
  busy,
  blocked,
  viewRequest,
  onClose,
}) {
  const [open, setOpen] = useState(null),
    [tier, setTier] = useState("normal"),
    [focus, setFocus] = useState("standard"),
    [focusTargets,setFocusTargets] = useState({}),
    [result, setResult] = useState(null),
    [inspected, setInspected] = useState(null),
    [now, setNow] = useState(Date.now()),
    [balls, setBalls] = useState(0),
    [great, setGreat] = useState(0),
    [ultra, setUltra] = useState(0),
    [specialBalls, setSpecialBalls] = useState({}),
    [ballTypes, setBallTypes] = useState(["basic","great","ultra"]),
    [ride, setRide] = useState(false),
    [sent, setSent] = useState([]),
    [picking, setPicking] = useState(false),
    [source, setSource] = useState("party"),
    [selectedSession, setSelectedSession] = useState(null);
  const squad = p.teamIds.map((id) => p.party.find((c) => c.id === id)).filter(Boolean);
  const idleTip = useTip("idle", { ready: !!startRegion });
  const panel = useRef(null);
  const active = idleSessions(p), summary = p.idleSummary;
  const ready = summary && !summary.acknowledged;
  const cache = summary ? eliteCacheFor(p,summary.id) : null;
  const cachePending = !!cache && !cache.receipt;
  const session = active.find(s=>s.id===selectedSession) || (selectedSession === summary?.id || ready ? null : active[0]);
  const selectable = [...(ready ? [summary] : []), ...active];
  const reserved = idleReservationIds(p);
  const competitiveLocked=new Set([...competitiveRunIds(p),...(p.competitiveReservedIds||[])]);
  const away = idleAwayIds(p);
  const homeRequired = squad.length > 1 && squad.every(c => away.has(c.id) || sent.includes(c.id));
  const plannedId =
    typeof startRegion === "object" ? startRegion?.region : startRegion;
  const canShowTiers = !!p.eliteExpeditionsVersion && eliteDestinationForClient(p, plannedId, startRegion?.method);
  const selectedTier = canShowTiers && eliteUnlocked(p) ? tier : "normal";
  const tierInfo = eliteTier(selectedTier);
  const canFocus = p.expeditionFocusVersion >= 1 && eliteChampion(p);
  const selectedFocus = canFocus && focusUnlocked(p) ? focus : "standard";
  const scanner=p.researchContractsVersion===1?p.researchContracts?.pendingScanner:null;
  const matchingScanner=scanner&&scanner.area===plannedId&&scanner.method===(startRegion?.method||areaFor(plannedId)?.defaultMethod)?scanner:null;
  const location = (id) => { const area=areaFor(id); const region=area?.region || "kanto"; return `${region.charAt(0).toUpperCase()+region.slice(1)}: ${area?.name || id}`; };
  const goers = sent.map((id) => p.party.find((c) => c.id === id)).filter(Boolean);
  const bonus = idleBonus(goers, plannedId, startRegion?.method, p);
  const bike = currentBike(p),
    coal = fuelCount(p);
  const bikeTip = useTip("bike", { ready: !!startRegion && !!bike && !picking && !session });
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (startRegion) {
      // Nobody is chosen ahead of time: the player picks the expedition party.
      setSent([]);
      setTier("normal");
      setFocus("standard");
      setFocusTargets({});
      setPicking(false);
      setSource("party");
      const defaults = prepareIdleDefaults(p);
      setBalls(defaults.balls);
      setGreat(defaults.great);
      setUltra(defaults.ultra);
      setSpecialBalls(defaults.specialBalls || {});
      setBallTypes(defaults.ballTypes);
      setRide(defaults.ride);
    }
  }, [startRegion]);
  useEffect(() => {
    if (viewRequest) {
      setNow(Date.now());
      setResult(null);
      setInspected(null);
      setSelectedSession(typeof viewRequest === "object" ? viewRequest.id : null);
      setOpen("review");
    }
  }, [viewRequest]);
  const visible = !blocked && (startRegion || open);
  function close() {
    if (busy) return;
    if (inspected) setInspected(null);
    else if (startRegion) onCloseStart();
    else if (result) setResult(null);
    else {
      setOpen(null);
      onClose?.();
      if (!session && summary && !summary.acknowledged && !cachePending) onAck(summary.id);
    }
  }
  useEffect(() => {
    if (!visible) return;
    const previous = document.activeElement,
      box = panel.current;
    box?.querySelector("button")?.focus();
    function keys(e) {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
      if (e.key === "Tab") {
        const controls = [
            ...box.querySelectorAll(
              "button:not(:disabled),input:not(:disabled),[tabindex='0']",
            ),
          ],
          first = controls[0],
          last = controls.at(-1);
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    }
    box?.addEventListener("keydown", keys);
    return () => {
      box?.removeEventListener("keydown", keys);
      previous?.focus();
    };
  }, [visible, startRegion, open, busy, summary?.id, cachePending, result, inspected]);
  const data = session || summary;
  const framedResult = !startRegion && !session && !!summary;
  const PopupBody = framedResult ? ExpeditionResultsBody : React.Fragment;
  const encounters = data?.encounters || [];
  const results = ["Caught", "Defeated"];
  const rows = encounters.filter((e) => e.result === result);
  // Match by stable catch identity, never species: several catches can be identical.
  const catchFor = e => {
    const id = e.pokemonId || `${data.id}-${encounters.indexOf(e)}`;
    const caught = p.party.find(c => c.id === id) || data.catches?.find(c => c.id === id);
    return caught ? { ...caught, types: caught.types || speciesData(caught.species).types } : null;
  };
  const locationTitle = data && (
    <div className="idle-location">
      <img
        src={`${import.meta.env.BASE_URL}emerald/scenes/${areaFor(data.region)?.id || data.region}.png`}
        alt=""
        width="44"
        height="44"
      />
      <strong>{location(data.region)}{data.idleTier && <small className="ix-elite-label">{eliteTier(data.idleTier).name} expedition</small>}</strong>
    </div>
  );
  const metrics = data && (
    <>
      <dl className="idle-metrics">
        {session && (
          <>
            <div>
              <dt>Time remaining</dt>
              <dd>{duration(session.endsAt - now, true)}</dd>
            </div>
            <div>
              <dt>Time explored</dt>
              <dd>
                {duration(Math.min(now, session.endsAt) - session.startedAt)}
              </dd>
            </div>
          </>
        )}
        <div>
          <dt>Encounters</dt>
          <dd>
            {encounters.length}
            {session && !session.rules?.gapSeconds ? `/${session.rules?.encounters || 24}` : ""}
          </dd>
        </div>
        {Number.isInteger(data.ballsRemaining) && (
          <div>
            <dt>Balls Remaining</dt>
            <dd>{data.ballsRemaining}</dd>
          </div>
        )}
        {!session && (
          <>
            <div>
              <dt>Balls used</dt>
              <dd>
                {summary.ballsSpent +
                  summary.greatSpent +
                  (summary.ultraSpent || 0) + Object.values(summary.specialBallsSpent || {}).reduce((a,b)=>a+b,0)}
              </dd>
            </div>
          </>
        )}
      </dl>
      {Object.keys(data.specialBallsRemaining || {}).length > 0 && (
        <div className="ix-special-ball-report" aria-label="Specialty ball supplies">
          {Object.entries(data.specialBallsRemaining).map(([id,n])=><span key={id}><ItemIcon id={id} size={20}/>{SPECIAL_BALLS[id]?.name || id} · {n} left{!session && data.specialBallsSpent?.[id]>0 ? ` · ${data.specialBallsSpent[id]} used` : ""}</span>)}
        </div>
      )}
      {(session ? session.rules?.bike : summary?.bike) && (
        <p className="idle-bike-note" role="status">
          <ItemIcon id="machbike" size={20} /> {BIKES[session?.rules?.bike || summary?.bike]?.name || "Bike"}: {hoursLabel(session?.rules?.bike ? rideHours(session.rules) : summary.plannedHours || BIKES[summary.bike]?.hours || 3)} expedition.
        </p>
      )}
      {!session && (
        <ul className="battle-inline-reward-list rewards-chips idle-reward-chips">
          {[
            [summary.money, "Pokédollars", "money"],
            [summary.research, "Research points", "research"],
            [summary.xp, "Party EXP", "party"],
            [summary.candies, "Rare Candy", "candy"],
            ...Object.entries(summary.familyCandies || {}).map(([family, count]) => [count, familyCandyLabel(family), "familycandy", family]),
          ]
            .filter(([n]) => n > 0)
            .map(([n, label, icon, family], i) => (
              <li key={label} style={{ "--i": i }}>
                {icon === "familycandy" ? (
                  <FamilyCandy species={family} size={20} />
                ) : icon === "candy" ? (
                  <ItemIcon id="candy" size={20} />
                ) : icon === "party" ? (
                  <Icon name="collection" size={18} />
                ) : icon === "money" ? (
                  <span className="money-glyph" aria-hidden="true">₽</span>
                ) : (
                  <Icon name={icon} size={18} />
                )}
                {icon === "money" ? `+${formatMoney(n)}` : `+${n} ${label}`}
              </li>
            ))}
        </ul>
      )}
      {!session && summary.clue && (
        <p className="idle-clue">
          <strong>Legendary clue:</strong> {summary.clue.title} ({summary.clue.have} of {summary.clue.need}). See it in the Journal.
        </p>
      )}
      {!session && summary.fossils?.length > 0 && (
        <p className="idle-fossil-find" role="status">
          Found {summary.fossils.map((id) => fossilById(id)?.name || id).join(", ")}. Take it to Professor Oak’s Lab.
        </p>
      )}
      {!session && summary.trainer && (
        <section
          className="panel idle-trainer-result"
          aria-label="Trainer battle"
          data-won={summary.trainer.won}
        >
          <TrainerPic pic={summary.trainer.pic} size={56} />
          <div>
            <strong>
              {summary.trainer.won ? "Won against" : "Lost to"}{" "}
              {summary.trainer.name}
            </strong>
            <small>
              A trainer challenged your team at the end of the expedition.
              {summary.trainer.won
                ? ` +${formatMoney(summary.trainer.money)} · +${summary.trainer.trainerXp} Trainer EXP · +${summary.trainer.xp} Party EXP`
                : ` Your team fought on its remaining strength.${summary.trainer.moneyLost ? ` You paid ${formatMoney(summary.trainer.moneyLost)}.` : ""}`}
              {summary.trainer.won && summary.trainer.items?.balls
                ? ` · +${summary.trainer.items.balls} Poké Balls`
                : ""}
            </small>
          </div>
        </section>
      )}
      <div className="idle-result-cards">
        {results.map((label) => (
          <button
            className="btn secondary"
            key={label}
            onClick={() => setResult(label)}
          >
            <strong>Pokémon {label}</strong>
            <span>{encounters.filter((e) => e.result === label).length}</span>
            <Icon name="chevron" size={16} />
          </button>
        ))}
        {!session && (
          <button
            className="btn secondary idle-trainers-button"
            onClick={() => setResult("trainers")}
          >
            <strong>Trainers fought</strong>
            <span>{summary.trainer ? 1 : 0}</span>
            <Icon name="chevron" size={16} />
          </button>
        )}
        {!!data.party?.length && (
          <button
            className="btn secondary idle-party-status-button"
            onClick={() => setResult("party")}
          >
            <strong>Party Status</strong>
            <span>{data.party.length}</span>
            <Icon name="chevron" size={16} />
          </button>
        )}
      </div>
    </>
  );
  return (
    <>
      {visible && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <SwipePage
            back={null}
            forwardedRef={panel}
            className={`panel modal idle-modal ${!session && !result && !startRegion && summary?.reason !== "Party fainted" ? "idle-success" : ""} ${result ? "idle-result-screen" : ""}`}
            data-popup-layout={framedResult ? "framed" : undefined}
            role="dialog"
            aria-modal="true"
            aria-labelledby="idle-title"
          >
            <div className="panel-heading">
              {!session &&
                !result &&
                !startRegion &&
                summary?.reason !== "Party fainted" && (
                  <span className="rewards-badge idle-success-badge">
                    <Icon name="check" size={22} />
                  </span>
                )}
              <h2 id="idle-title">
                {inspected ? "Pokémon details" : startRegion
                  ? picking
                    ? "Expedition Party"
                    : "Idle expedition"
                  : result
                    ? result === "party"
                      ? "Party Status"
                      : result === "trainers"
                        ? "Trainers fought"
                        : `Pokémon ${result}`
                    : session
                      ? "Progress Summary"
                      : summary?.reason === "Party fainted"
                        ? "Expedition complete"
                        : "Success!"}
              </h2>
              {startRegion && !picking && (
                <InfoButton onClick={idleTip.show} label="How idle expeditions work" />
              )}
              <button
                className="icon-button"
                aria-label={
                  result
                    ? "Back to expedition summary"
                    : "Close expedition summary"
                }
                disabled={busy}
                onClick={picking ? () => setPicking(false) : close}
              >
                <Icon name={result || picking ? "back" : "close"} />
              </button>
            </div>
            {startRegion && !picking && (
                    <TipPopup
                      tip={idleTip}
                      title="Idle expeditions"
                      points={[
                        "Automatic battles and catches every 3–6 minutes. Bikes shorten the trip, not the encounter count.",
                        "Send up to six Pokémon; keep one home if you have more than one. Sent Pokémon cannot be used elsewhere until return, even if fainted. Escape Rope recalls early without a ticket refund.",
                        "Earn 3× battle EXP, 2× battle money, money per encounter (more badges, more pay), extra finds and 1 Rare Candy per 8 encounters. Matching types earn additional perks.",
                        "Choose up to three ball types in Settings. Up to three throws per encounter; Quick Balls first, unused balls returned.",
                        p.eliteExpeditionLocationsVersion >= 1
                          ? "Sinnoh Champion + 10,000 RP research unlock Elite and Master wherever ordinary idle expeditions are available. Boosted catches, unchanged shiny odds, and completion caches."
                          : "Sinnoh Champion + 10,000 RP research unlock Elite and Master at eligible postgame destinations. Boosted catches, unchanged shiny odds, and completion caches.",
                      ]}
                    />
            )}
            {bike && (
              <TipPopup
                tip={bikeTip}
                title="Rydel’s bike"
                icon="clock"
                points={[
                  `Ride your ${bike.name} and the team is home sooner with the same number of encounters. Standard expeditions take ${bike.hours} hours instead of 4; longer expeditions shorten proportionally.`,
                  "Each ride uses 1 Torkoal Coal.",
                  bike.id === "acro"
                    ? bikeRides(p) < MACH_RIDES
                      ? `${MACH_RIDES - bikeRides(p)} more rides until Rydel can tune a Mach Bike (2 hours).`
                      : "Fund Rydel’s Mach Tuning at Oak’s lab for the Mach Bike (2 hours)."
                    : "Your Mach Bike gets the team home in 2 hours.",
                  "Tap the info button next to Rydel’s bike to read this again.",
                ]}
              />
            )}
            <PopupBody key={framedResult ? result || "summary" : "flow"}>
            {!startRegion && !result && !inspected && selectable.length > 1 && <div className="ix-tabs" role="tablist" aria-label="Idle expeditions">
              {selectable.map(s => <button key={s.id} type="button" role="tab" className={data?.id === s.id ? "on" : ""} aria-selected={data?.id === s.id} onClick={() => { setSelectedSession(s.id); setResult(null); setInspected(null); }}>
                {areaFor(s.region)?.name || "Expedition"}{s.id === summary?.id ? " · Ready" : selectable.filter(other=>other.region===s.region).length>1 ? ` · ${active.indexOf(s)+1}` : ""}
              </button>)}
            </div>}
            {startRegion && !picking && matchingScanner && <div className="rc-scanner-pill-row"><span className="rc-scanner-pill" role="status" title="Applies at matching natural encounter times"><Icon name="explore" size={15}/> Scanner ready · {speciesLabel(matchingScanner.species)} · 2×</span></div>}
            {!startRegion && !result && !inspected && data?.habitatScanner && <div className="rc-scanner-pill-row"><span className="rc-scanner-pill"><Icon name="explore" size={15}/> Scanner {session?"active":"used"} · {speciesLabel(data.habitatScanner.species)} · 2×</span></div>}
            {startRegion ? (
              picking ? (
                <>
                  <div className="ix-tabs" role="tablist">
                    {[["party", "Party"], ["collection", "Collection"]].map(([id, label]) => (
                      <button key={id} type="button" role="tab" aria-selected={source === id} className={source === id ? "on" : ""} onClick={() => {
                          setSource(id);
                        }}>
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="ix-strip" aria-label="Expedition Party">
                    {Array.from({ length: IDLE_PARTY_MAX }, (_, i) => {
                      const c = goers[i];
                      return c ? (
                        <button key={c.id} type="button" className="ix-slot on" aria-label={`Remove ${c.nickname || speciesLabel(c.species)}`} onClick={() => setSent((now) => now.filter((x) => x !== c.id))}>
                          <Sprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={40} />
                        </button>
                      ) : (
                        <span key={i} className="ix-slot" aria-hidden="true">+</span>
                      );
                    })}
                  </div>
                  <ExpeditionBonus bonus={bonus} place={areaFor(plannedId)?.name} count={sent.length} />
                  <IdlePokemonPicker
                    player={p}
                    source={source}
                    selected={sent}
                    favored={bonus.favored}
                    expeditionBonuses
                    canPick={(c) => sent.includes(c.id) || (!reserved.has(c.id) && !competitiveLocked.has(c.id) && !daycareIds(p).includes(c.id) && (conditionLater(c.condition, Date.now())?.hp ?? 1) > 0)}
                    note={c => reserved.has(c.id) ? "On an expedition" : competitiveLocked.has(c.id) ? "Registered for competitive play" : daycareIds(p).includes(c.id) ? "At Day Care" : null}
                    busy={busy}
                    onToggle={(id) => setSent(now => now.includes(id) ? now.filter(x => x !== id) : now.length >= IDLE_PARTY_MAX ? now : [...now, id])}
                  />
                  <button className="btn primary" onClick={() => setPicking(false)}>
                    Done{sent.length ? ` · ${sent.length}/${IDLE_PARTY_MAX} selected` : ""}
                  </button>
                </>
              ) : (
                <>
                  <header className="ix-hero">
                    <span className="ix-place">{areaFor(plannedId)?.name || "Expedition"}</span>
                    {p.parallelIdleVersion && projectReady(p,"parallelidle") && <small>{active.length + 1}/2 expedition slots · Separate teams</small>}
                    <span className="ix-meta">
                      <span><Icon name="clock" size={14} /> {hoursLabel(idleTierHours(selectedTier,ride && bike))}</span>
                      <span><ItemIcon id="ticket" size={18} /> {tierInfo.tickets} ticket{tierInfo.tickets!==1?"s":""}</span>
                    </span>
                  </header>
                  {canShowTiers && (eliteUnlocked(p) ? <IdleTierSelector p={p} tier={selectedTier} onChange={setTier} bike={ride && bike}/> : <p className="fine-print">{eliteChampion(p) ? "Fund Elite Expeditions at Oak’s Lab (10,000 RP) to unlock Elite and Master." : "Elite and Master expeditions unlock after becoming Sinnoh Champion and completing the Elite Expeditions research project."}</p>)}
                  {canFocus && (focusUnlocked(p) ? <ExpeditionFocus p={p} tier={selectedTier} goers={goers} focus={selectedFocus} onChange={setFocus} targets={focusTargets} onTargets={setFocusTargets}/> : <p className="fine-print">Fund Expedition Specialization at Oak’s Lab (12,000 RP) to unlock Expedition Focus.</p>)}
                  <button type="button" className="ix-party" onClick={() => setPicking(true)}>
                    <span className="ix-party-title">Expedition Party</span>
                    {goers.length ? (
                      <span className="ix-party-sprites">
                        {goers.slice(0, 6).map((c) => (
                          <Sprite key={c.id} species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={40} />
                        ))}
                        {goers.length > 6 && <b>+{goers.length - 6}</b>}
                      </span>
                    ) : (
                      <small>Choose who goes (up to {IDLE_PARTY_MAX})</small>
                    )}
                    <Icon name="chevron" size={18} />
                  </button>
                  {goers.length > 0 && <p className="fine-print ix-party-away"><Icon name="lock" size={13}/> Away until the expedition returns</p>}
                  {goers.length > 0 && <ExpeditionBonus bonus={bonus} place={areaFor(plannedId)?.name} count={goers.length} />}
                  <section className="ix-balls" aria-label="Poké Balls to bring">
                    <h3>Balls to bring <small>{balls + great + ultra + Object.values(specialBalls).reduce((a,b)=>a+b,0)}</small></h3>
                    {ballTypes.map(id => {
                      const label=IDLE_BALL_NAMES[id],have=idleBallAvailable(p,id);
                      const [value,set]=id==="basic"?[balls,setBalls]:id==="great"?[great,setGreat]:id==="ultra"?[ultra,setUltra]:[specialBalls[id]||0,n=>setSpecialBalls(previous=>({...previous,[id]:n}))];
                      return (
                        <div className="ix-ball" key={id}>
                          <ItemIcon id={id} size={32} />
                          <span>
                            <strong>{label}</strong>
                            <small className="ix-left" data-low={have - value <= 0}>{have - value} left in bag</small>
                          </span>
                          <div className="ix-stepper">
                            <HoldButton value={value} aria-label={`Fewer ${label}s`} disabled={value <= 0} onStep={() => set(value - 1)}>−</HoldButton>
                            <QuantityValue label={`${label}s to bring`} value={value} min={0} max={have} onChange={set} />
                            <HoldButton value={value} aria-label={`More ${label}s`} disabled={value >= have} onStep={() => set(value + 1)}>+</HoldButton>
                          </div>
                        </div>
                      );
                    })}
                    {!ballTypes.length && <p className="muted">No balls selected. Choose ball types in Settings.</p>}

                  </section>
                  {bike && (
                    <section className="ix-balls ix-bike" aria-label="Ride a bike">
                      <h3>
                        <span>Rydel’s bike</span>
                        <InfoButton onClick={bikeTip.show} label="How the bike works" />
                      </h3>
                      <label className="ix-ball ix-ride">
                        <ItemIcon id="machbike" size={32} />
                        <span>
                          <strong>Ride the {bike.name}</strong>
                          <small className="ix-left" data-low={coal < 1}>
                            {coal} Torkoal Coal
                          </small>
                        </span>
                        <input type="checkbox" role="switch" aria-label={`Ride the ${bike.name}`} checked={ride} disabled={coal < 1 && !ride} onChange={(e) => setRide(e.target.checked)} />
                        <span className="switch-track" aria-hidden="true">
                          <span />
                        </span>
                      </label>
                    </section>
                  )}
                  {sent.length < 1 ? (
                    <p className="fine-print ix-need">Choose at least one Pokémon for the Expedition Party.</p>
                  ) : homeRequired ? (
                    <p className="fine-print ix-need">Keep at least one party Pokémon home to play with.</p>
                  ) : null}
                  <button
                    className="btn primary"
                    disabled={
                      busy ||
                      p.tickets < tierInfo.tickets ||
                      sent.length < 1 ||
                      (homeRequired) ||
                      sent.length > IDLE_PARTY_MAX || sent.some(id=>competitiveLocked.has(id))
                    }
                    onClick={() => {
                      onStart({
                        region: plannedId,
                        ...(selectedTier!=="normal" ? {idleTier:selectedTier} : {}),
                        method: startRegion?.method,
                        balls,
                        great,
                        ultra,
                        ...(Object.keys(specialBalls).length ? {specialBalls} : {}),
                        ...(ride && bike ? { bike: true } : {}),
                        team: sent,
                        ...(selectedFocus!=="standard"?{focus:{kind:selectedFocus,...(selectedFocus==="training"?{targets:Object.fromEntries(sent.map(id=>[id,Object.hasOwn(focusTargets,id)?focusTargets[id]:"spe"]))}: {})}}:{}),
                        parallel: true,
                      });
                    }}
                  >
                    Start expedition
                  </button>
                </>
              )
            ) : result === "trainers" ? (
              <>
                {locationTitle}
                {summary?.trainer ? (
                  <section
                    className="panel idle-trainer-result idle-trainer-detail"
                    data-won={summary.trainer.won}
                  >
                    <TrainerPic pic={summary.trainer.pic} size={64} />
                    <div>
                      <strong>
                        {summary.trainer.won ? "Won against" : "Lost to"}{" "}
                        {summary.trainer.name}
                      </strong>
                      <small>
                        {summary.trainer.won
                          ? `+${formatMoney(summary.trainer.money)} · +${summary.trainer.trainerXp} Trainer EXP · +${summary.trainer.xp} Party EXP${
                              summary.trainer.items?.balls
                                ? ` · +${summary.trainer.items.balls} Poké Balls`
                                : ""
                            }`
                          : `Your team fought on its remaining strength.${summary.trainer.moneyLost ? ` You paid ${formatMoney(summary.trainer.moneyLost)}.` : ""}`}
                      </small>
                      <span className="idle-trainer-party">
                        {(summary.trainer.party || []).map((m, i) => (
                          <span key={i} title={`${m.species} Lv. ${m.level}`}>
                            <Sprite species={m.species} form={m.form} gender={m.gender} size={40} />
                            <small>Lv. {m.level}</small>
                          </span>
                        ))}
                      </span>
                    </div>
                  </section>
                ) : (
                  <p>
                    No trainers challenged your team on this expedition. One
                    can appear when an expedition runs its full time.
                  </p>
                )}
              </>
            ) : result === "party" ? (
              <>
                {locationTitle}
                <ol className="idle-encounters idle-party-grid">
                  {(data?.party || []).map((c) => {
                    const fainted = c.hp === 0;
                    return (
                      <li key={c.id} className={fainted ? "fainted" : ""}>
                        <Sprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={48} />
                        <strong>{c.species}</strong>
                        {Number.isInteger(c.level) && (
                          <span>Lv. {c.level}</span>
                        )}
                        {fainted ? (
                          <span className="idle-party-state">Fainted</span>
                        ) : (
                          <>
                            <span
                              className={`idle-hp-bar ${hpTone(c.hp, c.maxhp)}`}
                              role="img"
                              aria-label={`${c.hp} of ${c.maxhp} HP`}
                            >
                              <i
                                style={{
                                  width: `${Math.max(2, (100 * c.hp) / c.maxhp)}%`,
                                }}
                              />
                            </span>
                            {c.status && (
                              <span className="idle-party-state">
                                {c.status}
                              </span>
                            )}
                          </>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </>
            ) : inspected ? (
              <PokemonValues pokemon={p.party.find(c => c.id === inspected.id) || inspected} owner={p.name} caughtSpecies={p.pokedex?.caught || []} />
            ) : result ? (
              <>
                {locationTitle}
                <ol className="idle-encounters">
                  {rows.map((e, i) => {
                    const caught = result === "Caught" ? catchFor(e) : null;
                    const content = <><Sprite species={e.species} form={e.form} gender={e.gender} shiny={e.shiny} size={48} /><strong>{speciesLabel(e.species)}{e.shiny && <> <ShinyMark /></>}</strong>{Number.isInteger(e.level) && <span>Lv. {e.level}</span>}</>;
                    return <li key={e.pokemonId || e.at || i}>{caught ? <button type="button" className="idle-caught-detail" aria-label={`View ${speciesLabel(e.species)} details, level ${e.level}`} onClick={() => setInspected(caught)}>{content}</button> : content}</li>;
                  })}
                </ol>
                {rows.length === 0 && (
                  <p>No Pokémon {result.toLowerCase()} yet.</p>
                )}
              </>
            ) : (
              data && (
                <>
                  {locationTitle}
                  {!session && p.eliteExpeditionsVersion && summary.idleTier && <EliteCache key={summary.id} p={p} record={cache} summary={summary} now={now} busy={busy} onClaim={summary.acknowledged ? undefined : onClaimCache} />}
                  {metrics}
                  <ExpeditionFocusStatus session={session} summary={session?null:summary} player={p}/>
                  {session && (
                    <p className="fine-print idle-away">
                      Away: {(session.away ? session.team.filter((c) => session.away.includes(c.id)) : session.team).map((c) => c.nickname || speciesLabel(c.species)).join(", ")}
                      {session.away ? ". They can't battle until they're back." : "."}
                    </p>
                  )}
                  {session && p.simulated && (
                    <button
                      className="btn primary"
                      disabled={busy}
                      onClick={() => onFinish(session.id)}
                    >
                      {session.idleTier ? "Finish expedition now" : "Finish 4 hours now"}
                    </button>
                  )}
                  {session && onRecall && (
                    <footer className="idle-recall-footer"><button type="button" className="btn secondary" disabled={busy || !(p.items?.escaperope > 0)} onClick={() => onRecall(session.id)} aria-haspopup="dialog">
                      <ItemIcon id="escaperope" size={22} /> Use Escape Rope
                    </button></footer>
                  )}
                  {!session && (
                    <>
                      {(Object.keys(summary.items || {}).length > 0 || summary.egg) && (
                        <section className="rewards-section idle-item-finds">
                          <h3>Items found</h3>
                          <ul className="rewards-tiles">
                            {Object.entries(summary.items || {}).map(([id, n], i) => (
                              <li key={id} style={{ "--i": i }}>
                                <ItemIcon id={id} size={32} />
                                <span>{ITEMS[id]?.name || "Ultra Ball"}</span>
                                <strong className="reward-bubble">×{n}</strong>
                              </li>
                            ))}
                            {summary.egg && (
                              <li style={{ "--i": Object.keys(summary.items || {}).length }}>
                                <EggArt tier={summary.egg.tier} size={32} />
                                <span>{summary.egg.tier[0].toUpperCase() + summary.egg.tier.slice(1)} egg</span>
                                <strong className="reward-bubble">×1</strong>
                              </li>
                            )}
                          </ul>
                        </section>
                      )}
                      {Object.keys(summary.itemsUsed || {}).length > 0 && (
                        <p className="small muted">
                          Held berries used:{" "}
                          {Object.entries(summary.itemsUsed)
                            .map(([id, n]) => `${ITEMS[id]?.name} ×${n}`)
                            .join(", ")}
                        </p>
                      )}
                      {summary.catches.some((c) => c.shiny) && (
                        <section className="idle-shinies">
                          <h3>Shiny caught!</h3>
                          {summary.catches
                            .filter((c) => c.shiny)
                            .map((c) => (
                              <div className="tracked-partner" key={c.id}>
                                <Sprite species={c.species} form={c.form} gender={c.gender} shiny size={56} />
                                <strong>
                                  {c.species}
                                  {Number.isInteger(c.level) &&
                                    ` · Lv. ${c.level}`}
                                </strong>
                              </div>
                            ))}
                        </section>
                      )}
                      {summary.evolutions.length > 0 && (
                        <section>
                          <h3>Evolutions</h3>
                          {summary.evolutions.map((e, i) => (
                            <p key={i}>
                              <Sprite
                                species={e.from}
                                shiny={e.shiny}
                                size={36}
                              />{" "}
                              →{" "}
                              <Sprite
                                species={e.to}
                                shiny={e.shiny}
                                size={36}
                              />{" "}
                              {e.from} → {e.to}
                              {Number.isInteger(e.level) && ` · Lv. ${e.level}`}
                            </p>
                          ))}
                        </section>
                      )}
                      {!summary.acknowledged && !p.simulated && (
                        <p className="muted">
                          The Pokémon that went on this expedition were fully healed when it ended.
                        </p>
                      )}

                    </>
                  )}
                </>
              )
            )}
            </PopupBody>
            {framedResult && !result && !inspected && (
              <footer className="framed-popup-footer">
                <button type="button" className="btn primary" disabled={busy} onClick={close}>{cachePending ? "Close" : "Done"}</button>
              </footer>
            )}
          </SwipePage>
        </div>
      )}
    </>
  );
}
