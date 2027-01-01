import { InfoButton, TipPopup, useTip } from "./Tips";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Icon, ShinyMark } from "./art";
import { ItemIcon } from "./item-art";
import { EggArt } from "./Eggs";
import RarityPill from "./RarityPill";
import { safariReportRewards } from "./safari-report";
import { spriteUrl } from "./sprites";
import "./safari-continuous-results.css";
import { speciesData } from "../shared/game-data.js";
import {
  SAFARI_AREA_ID, GREAT_MARSH_ID, SAFARI_MODES, SAFARI_SEARCHES, SAFARI_BALLS, SAFARI_TRAVEL, WARDEN_RESEARCH_PER_CATCH, hasRun, safariAreas, safariPool, safariFinds, safariBoostReasons, safariView, safariCues, safariModeBlock,
} from "../shared/safari.js";

const seenSet = (p) => new Set(p.pokedex?.seen || []);
const isSeen = (p, species) => seenSet(p).has(speciesData(species)?.id);
const nameOf = (species) => speciesData(species)?.name || species;
// A Pokémon picture; one you have never seen is a dark silhouette (the same rule as Area sightings).
function Pic({ species, known = true, shiny = false, size = 56 }) {
  return (
    <img
      className={`safari-pic${known ? "" : " pokemon-silhouette"}`}
      src={spriteUrl(species, { shiny: known && shiny })}
      alt={known ? nameOf(species) : "Unknown Pokémon"}
      width={size}
      height={size}
    />
  );
}

function Hud({ run, onLeave, busy }) {
  return (
    <div className="safari-hud" role="status" aria-label="Safari run">
      <span className="safari-stat" aria-label={`${run.searches} steps left`}>
        <Icon name="explore" size={16} /> <b>{run.searches}</b>
        <small>steps</small>
      </span>
      <span className="safari-stat" aria-label={`${run.balls} Safari Balls left`}>
        <ItemIcon id="safariball" size={22} /> <b>{run.balls}</b>
        <small>balls</small>
      </span>
      <button type="button" className="btn ghost safari-exit" disabled={busy} onClick={onLeave}>
        Leave Safari
      </button>
    </div>
  );
}

function SafariStats() {
  return <dl className="safari-entry-stats" aria-label="Safari run limits">
    <div><dt>Steps</dt><dd><Icon name="explore" size={20} /> {SAFARI_SEARCHES}</dd></div>
    <div><dt>Safari Balls</dt><dd><ItemIcon id="safariball" size={24} /> {SAFARI_BALLS}</dd></div>
    <div><dt>Cost</dt><dd><Icon name="ticket" size={20} /> 1</dd></div>
  </dl>;
}

function SafariGuideRow({ art, title, children, tone }) {
  return <div className="safari-guide-row" data-tone={tone}>
    <span className="safari-guide-glyph" aria-hidden="true">{art}</span>
    <div><strong>{title}</strong><div className="safari-guide-rule">{children}</div></div>
  </div>;
}

function SafariGuide({ tip, location, areaCount, guideTitle }) {
  return <TipPopup tip={tip} title={guideTitle} icon="explore" className="safari-guide">
    <div className="safari-guide-scroll" role="region" aria-label="Safari rules" tabIndex={0}>
      <SafariStats />
      <div className="safari-guide-subtitle"><Icon name="ball" size={16}/><span>Catch Pokémon without battles</span></div>
      <div className="safari-guide-groups">
        <section className="safari-guide-group" aria-label="Explore">
          <h3>Explore</h3>
          <div className="safari-guide-card">
            <SafariGuideRow art={<Icon name="steps" size={21}/>} title={`Explore ${areaCount} ${areaCount === 1 ? "area" : "areas"}`}>
              Walk or cast for 1 step. Find native Pokémon, items or nothing.{areaCount > 1 && <> Changing area costs {SAFARI_TRAVEL} extra step.</>}
            </SafariGuideRow>
            <SafariGuideRow art={<Icon name="star" size={21}/>} title="Rustling grass">Hard rustling favors rarer Pokémon.</SafariGuideRow>
            <SafariGuideRow art={<Icon name="fishing" size={21}/>} title="Fishing">Unlock the appropriate regional rod. Available rods appear where you can use them.</SafariGuideRow>
            {location === "johto-safari-zone" && <SafariGuideRow art={<Icon name="clock" size={21}/>} title="Johto habitats">Four habitats combine the original Safari areas; Pokémon change with time of day. Former block encounters are rare finds.</SafariGuideRow>}
            {location === GREAT_MARSH_ID && <SafariGuideRow art={<Icon name="clock" size={21}/>} title="Great Marsh rotation">Pokémon change with time of day. Daily visitors boost the odds of certain Pokémon in each area.</SafariGuideRow>}
          </div>
        </section>
        <section className="safari-guide-group" aria-label="Catch">
          <h3>Catch</h3>
          <div className="safari-guide-card">
            <SafariGuideRow art={<ItemIcon id="oranberry" size={26}/>} title="Bait" tone="good">
              <div className="safari-guide-effects"><span data-effect="good">Less likely to flee</span><span data-effect="warn">Harder to catch</span></div>
              <span>Exception: bait can help catch very rare Pokémon such as Chansey.</span>
            </SafariGuideRow>
            <SafariGuideRow art={<ItemIcon id="hardstone" size={26}/>} title="Rock" tone="warn">
              <div className="safari-guide-effects"><span data-effect="good">Easier to catch</span><span data-effect="warn">Much more likely to flee</span></div>
              <span>Increases the chance of fleeing on the next turn.</span>
            </SafariGuideRow>
          </div>
        </section>
        <section className="safari-guide-group" aria-label="Rewards">
          <h3>Rewards</h3>
          <div className="safari-guide-card">
            <SafariGuideRow art={<Icon name="research" size={21}/>} title="Warden reward"><span className="safari-guide-rp">+{WARDEN_RESEARCH_PER_CATCH} research points</span> per Pokémon caught.</SafariGuideRow>
            <SafariGuideRow art={<Icon name="gift" size={21}/>} title="Hidden finds">Balls, stones, research, rare candies, and occasionally a rare egg.</SafariGuideRow>
          </div>
        </section>
      </div>
    </div>
  </TipPopup>;
}

function Entry({ p, busy, onStep, location }) {
  const noTicket = !p.simulated && (p.tickets || 0) < 1;
  const tip = useTip("safari:" + location, { covers: ["safari"] });
  const areaCount = safariAreas(location, p).length;
  const guideTitle = location === GREAT_MARSH_ID ? "How the Great Marsh works" : "How the Safari Zone works";
  return (
    <section className="panel safari-entry">
      <SafariGuide tip={tip} location={location} areaCount={areaCount} guideTitle={guideTitle} />
      <header className="safari-entry-head">
        <h2>Safari run</h2>
        <InfoButton onClick={tip.show} label={guideTitle} />
      </header>
      <SafariStats />
      <button type="button" className="btn primary safari-start" disabled={busy || noTicket} onClick={() => onStep("start", { location })}>
        Start a run · 1 ticket
      </button>
      {noTicket && <p className="small muted">You need an Expedition ticket.</p>}
    </section>
  );
}

function RunHome({ p, run, busy, onStep }) {
  const location = run.location || SAFARI_AREA_ID;
  const areas = safariAreas(location, p);
  const initialArea = areas.some(a => a.id === run.area) ? run.area : areas[0].id;
  const [area, setArea] = useState(initialArea),
    [mode, setMode] = useState(safariPool(initialArea, run.mode || "grass", location).length && !safariModeBlock(p, location, run.mode || "grass") ? run.mode || "grass" : "grass"),
    [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!safariView(p, location)) return;
    let timer;
    // Align refreshes to local minute boundaries (all rotation changes occur
    // on the hour). Refresh instantly after returning from the background.
    const refresh=()=>{
      clearTimeout(timer);
      const current=Date.now();
      setNow(current);
      timer=setTimeout(refresh,60000-current%60000+20);
    };
    const visible=()=>{if(!document.hidden)refresh();};
    refresh();
    window.addEventListener("focus",refresh);
    document.addEventListener("visibilitychange",visible);
    return ()=>{clearTimeout(timer);window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",visible);};
  }, [location]);
  const time = safariView(p, location, now);
  const info = areas.find((a) => a.id === area);
  const finds = safariFinds(area, mode, location, time);
  const seen = seenSet(p),
    caught = new Set(p.pokedex?.caught || []);
  const modes = Object.entries(SAFARI_MODES).filter(([id]) => (location !== SAFARI_AREA_ID || ["grass", "oldrod", "goodrod", "fishing"].includes(id)) && !safariModeBlock(p, location, id) && safariPool(area, id, location, time).length);
  const boosts = safariBoostReasons(area, mode, location, time, p);
  const boostLabel=reason=>reason==="window"?"Best encounter odds this time of day":reason==="daily"?"Increased encounter odds from today's visitor":"Higher encounter odds in this area";
  const rareHere = finds.filter((f) => f.rarity === "rare");
  const runArea = areas.some(a => a.id === run.area) ? run.area : areas[0].id;
  const travel = run.report.searches > 0 && runArea !== area ? SAFARI_TRAVEL : 0,
    cost = 1 + travel;
  return (
    <>
      <Hud run={run} busy={busy} onLeave={() => onStep("leave")} />
      <section className="panel safari-plan">
        <div className={`segmented safari-areas${areas.length > 4 ? " safari-areas-many" : ""}`} style={{ "--cols": Math.min(areas.length, areas.length > 4 ? 3 : 4) }} role="group" aria-label="Safari area">
          {areas.map((a) => (
            <button key={a.id} type="button" className={area === a.id ? "active" : ""} aria-pressed={area === a.id} onClick={() => { setArea(a.id); if (!safariPool(a.id, mode, location, time).length) setMode("grass"); }}>
              {a.name}
            </button>
          ))}
        </div>
        <div className={`segmented safari-modes${location !== SAFARI_AREA_ID ? " safari-modes-many" : ""}`} style={{ "--cols": Math.min(Math.max(modes.length, 2), 4) }} role="group" aria-label="How to look">
          {modes.map(([id, m]) => (
            <button key={id} type="button" className={mode === id ? "active" : ""} aria-pressed={mode === id} onClick={() => setMode(id)}>
              {m.label}
            </button>
          ))}
        </div>
        {time?.day != null && <p className="small muted safari-note">Some Pokémon here change every day.</p>}
        <div className="safari-run-controls">
          <div className="safari-log-row">
            <p className="safari-log" role="status">{run.log}</p>
            {time && <span className="safari-time" title="Encounters here change by time of day"><span className="safari-note">{time.time}</span></span>}
          </div>
          <button type="button" className="btn primary safari-search" disabled={busy || run.searches < cost} onClick={() => onStep("search", { area, mode })}>
            <span className="safari-search-label"><Icon name="explore" size={20} /> {SAFARI_MODES[mode].verb}</span>
            <span className="safari-search-cost">{cost} {cost > 1 ? "steps" : "step"}</span>
          </button>
          {travel > 0 && <p className="small muted safari-travel">Going to {info.name} costs {SAFARI_TRAVEL} extra step.{run.searches < cost ? " Not enough steps left: stay in the current area for the last one." : ""}</p>}
        </div>
        <h3 className="safari-finds-heading">Pokémon here <span>{finds.length}</span>{boosts.size>0&&<small className="safari-boost-legend">↑ {time?"Higher encounter odds now":"Higher encounter odds here"}</small>}</h3>
        <ul className="safari-finds" aria-label="What might be here">
          {finds.map((f) => {
            const id = speciesData(f.species)?.id,
              known = seen.has(id),
              owned = caught.has(id);
            return (
              <li key={f.species} className={`rarity-${f.rarity}${owned ? " is-owned" : ""}`}>
                {owned && (
                  <span className="safari-caught" role="img" aria-label="Already caught" title="Already caught">
                    <Icon name="ball" size={18} />
                  </span>
                )}
                {boosts.has(f.species) && (
                  <span className="safari-boost" role="img" aria-label={boostLabel(boosts.get(f.species))} title={boostLabel(boosts.get(f.species))}>
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
                  </span>
                )}
                <Pic species={f.species} known={known} size={48} />
                <strong>{known ? nameOf(f.species) : "???"}</strong>
                <RarityPill tier={f.rarity} />
              </li>
            );
          })}
        </ul>
        {rareHere.length > 0 && <p className="small safari-rare">Rare here: {rareHere.map((f) => (seen.has(speciesData(f.species)?.id) ? nameOf(f.species) : "???")).join(", ")}</p>}
      </section>

    </>
  );
}

const ACTIONS = [
  { id: "ball", label: "Throw Safari Ball", icon: "ball", primary: true },
  { id: "bait", label: "Bait", note: "Less likely to run" },
  { id: "rock", label: "Rock", note: "Easier to catch, may bolt" },
  { id: "leave", label: "Leave", note: "Let it go" },
  { id: "keep-searching", label: "Keep Searching", note: "1 step · Same area" },
];
// Use the authoritative last find rather than guessing which previous find
// the player received. Older servers still return the exact report/log text.
function findRows(run) {
  if (run.lastFind) return safariReportRewards(run.lastFind);
  const latest = run.report?.finds?.at(-1);
  if (!latest || !run.log?.endsWith(": "+latest+"!")) return [];
  return safariReportRewards(null,[latest]).map(row=>row.kind==="other"&&/^an egg$/i.test(row.label)
    ? {kind:"egg",label:"Egg",amount:1}:row).filter(row=>row.kind!=="other");
}
function FindArt({row}) {
  return <span className="safari-find-art" role="img" aria-label={row.label} data-kind={row.kind}>
    {row.kind==="item"?<ItemIcon id={row.id} size={108} fitted/>
      :row.kind==="egg"?<EggArt tier={row.label.toLowerCase().split(" ")[0]} size={106}/>
      :<Icon name={row.kind==="research"?"research":"gift"} size={64}/>}
  </span>;
}
function Encounter({ p, run, busy, onStep, onBackToArea }) {
  const enc = run.encounter,
    mon = enc?.mon,
    cues = enc && safariCues(mon.species, enc),
    owned = !!enc?.known && new Set(p.pokedex?.caught || []).has(speciesData(mon.species)?.id);
  const info = useRef(null), [encounterHeight,setEncounterHeight] = useState(null);
  // Preserve the exact block height from the last actual encounter, including
  // its log. Repeated non-encounters never move any action button.
  useLayoutEffect(()=>{
    if (!enc || !info.current) return;
    const measure=()=>{const h=info.current?.getBoundingClientRect().height;if(h>0)setEncounterHeight(old=>old!==null&&Math.abs(old-h)<.5?old:h);};
    measure();
    const observer=typeof ResizeObserver==="function"?new ResizeObserver(measure):null;
    observer?.observe(info.current);
    return ()=>observer?.disconnect();
  },[!!enc]);
  const items=enc?[]:findRows(run);
  return (
    <>
      <Hud run={run} busy={busy} onLeave={() => onStep("leave")} />
      <div ref={info} className={`safari-encounter-info${enc?"":" safari-continued-info"}`} style={!enc&&encounterHeight?{minHeight:encounterHeight}:undefined}>
      <section className={`panel safari-encounter${enc ? " mood-"+enc.mood : " safari-empty-encounter"}`}>
        {enc ? <>
        {owned && (
          <span className="safari-caught-mark" role="img" aria-label="Already caught" title="Already caught">
            <Icon name="ball" size={18} />
          </span>
        )}
        <div className="safari-stage">
          <Pic species={mon.species} known={enc.known} shiny={mon.shiny} size={128} />
        </div>
        {enc.rustle && <span className="safari-cue bolt-1">Rustling grass</span>}
        <h2 className="safari-name">
          {enc.known ? nameOf(mon.species) : "???"} {enc.known && mon.shiny && <ShinyMark />}
          <small className="safari-level">{enc.known ? `Lv. ${mon.level}` : "Unfamiliar"}</small>
        </h2>
        <div className="safari-cues" role="status" aria-live="polite">
          <span className={`safari-cue mood-${enc.mood}`}>{cues.mood}</span>
          <span className={`safari-cue bolt-${cues.boltLevel}`}>{cues.bolt}</span>
        </div>
        {cues.hint && <p className="small muted safari-hint">{cues.hint}</p>}
        </> : <div className="safari-stage safari-find-stage">
          {items.map((row,i)=><FindArt key={row.id||row.kind+i} row={row}/>)}
        </div>}
      </section>
      <p className="safari-log" role="status" aria-label={enc?undefined:"Safari search result"}>{run.log}</p>
      </div>
      <div className={`safari-actions${enc ? "" : " safari-result-actions"}`}>
        {ACTIONS.map((a) => (
          <React.Fragment key={a.id}>
          {a.id === "leave" && <hr className="safari-action-divider" aria-hidden="true" />}
          <button
            type="button"
            className={`btn ${a.primary ? "primary" : "secondary"} safari-action safari-action--${a.id}`}
            disabled={busy || (!enc && ["ball","bait","rock"].includes(a.id)) || (a.id === "ball" && run.balls < 1) || (a.id === "keep-searching" && (run.searches < 1 || run.balls < 1))}
            onClick={() => a.id === "keep-searching"
              ? enc ? onStep("keep-searching", { encounterId: mon.id }) : onStep("search", { area: run.area, mode: run.mode })
              : !enc && a.id === "leave" ? onBackToArea() : onStep("act", { action: a.id })}
          >
            <strong>{a.id === "ball" ? <><ItemIcon id="safariball" size={22} /> {a.label}</> : a.label}</strong>
            <small>{a.id === "ball" ? `${run.balls} left` : a.id === "keep-searching" && run.searches < 1 ? "No steps left" : !enc && a.id === "leave" ? "Back to areas" : a.note}</small>
          </button>
          </React.Fragment>
        ))}
      </div>
    </>
  );
}

const HOW = { fled: "Ran away", left: "You left it", noBalls: "Out of balls" };
// The same Pokémon getting away the same way twice shows once, with a count.
const grouped = (items) => {
  const rows = new Map();
  for (const c of items) {
    const key = `${c.species}|${c.how || ""}|${c.shiny ? 1 : 0}`;
    rows.set(key, { ...c, count: (rows.get(key)?.count || 0) + 1 });
  }
  return [...rows.values()];
};
function Group({ title, items, render }) {
  if (!items.length) return null;
  return (
    <section className="safari-report-group">
      <h3>{title}</h3>
      <ul className="safari-report-list">{items.map(render)}</ul>
    </section>
  );
}
function ReportRewards({ title, rows }) {
  if (!rows.length) return null;
  return <section className="safari-report-group">
    <h3>{title}</h3>
    <ul className="safari-report-rewards">{rows.map((row, i) => <li key={`${row.id || row.kind}-${i}`}>
      {row.kind === "item" ? <ItemIcon id={row.id} size={30} /> : <Icon name={row.kind === "research" ? "research" : "gift"} size={25} />}
      <span>{row.label}</span>
      {row.amount != null && <strong>{row.kind === "money" ? "+₽" : row.kind === "research" ? "+" : "×"}{row.amount.toLocaleString()}</strong>}
    </li>)}</ul>
  </section>;
}
function Report({ run, busy, onStep }) {
  const r = run.report;
  const reasons = { balls: "You ran out of Safari Balls.", searches: "You used all your steps.", left: "You left the Safari Zone." };
  // A Pokémon you had never seen is a new sighting; the rest that got away are listed separately.
  const sightings = grouped(r.escaped.filter((c) => c.sighting)),
    gotAway = grouped(r.escaped.filter((c) => !c.sighting));
  const count = (c) => (c.count > 1 ? ` ×${c.count}` : "");
  return (
    <section className="panel safari-report">
      <span className="eyebrow">FIELD REPORT</span>
      <h2>Safari run complete</h2>
      <p className="muted">{reasons[run.endReason] || ""}</p>
      <dl className="safari-report-stats">
        <div><dt>Steps</dt><dd>{r.searches}</dd></div>
        <div><dt>Balls thrown</dt><dd>{r.balls}</dd></div>
        <div><dt>Caught</dt><dd>{r.catches.length}</dd></div>
      </dl>
      <Group
        title="Caught"
        items={r.catches}
        render={(c, i) => (
          <li key={`c${i}`}>
            <Pic species={c.species} shiny={c.shiny} size={56} />
            <strong>{nameOf(c.species)}{c.shiny && <> <ShinyMark /></>}</strong>
            <small>Lv. {c.level}{c.first ? " · New entry" : ""}</small>
          </li>
        )}
      />
      <Group
        title="New sightings"
        items={sightings}
        render={(c, i) => (
          <li key={`s${i}`}>
            <Pic species={c.species} shiny={c.shiny} size={56} />
            <strong>{nameOf(c.species)}{c.shiny && <> <ShinyMark /></>}{count(c)}</strong>
            <small>{HOW[c.how] || "Got away"}</small>
          </li>
        )}
      />
      <Group
        title="Got away"
        items={gotAway}
        render={(c, i) => (
          <li key={`e${i}`}>
            <Pic species={c.species} shiny={c.shiny} size={56} />
            <strong>{nameOf(c.species)}{c.shiny && <> <ShinyMark /></>}{count(c)}</strong>
            <small>{HOW[c.how] || "Got away"}</small>
          </li>
        )}
      />
      <ReportRewards title="Found along the way" rows={safariReportRewards(null, r.finds || [])} />
      <ReportRewards title="From the Warden" rows={safariReportRewards(r.warden?.given, r.warden?.text ? [r.warden.text] : [])} />
      {!r.catches.length && !r.escaped.length && !r.finds?.length && <p className="muted">Nothing turned up this time.</p>}
      <button type="button" className="btn primary" disabled={busy} onClick={() => onStep("close")}>
        Done
      </button>
    </section>
  );
}

// The Safari Zone page: entry, the run (pick an area, search), an encounter, and the field report.
export default function SafariZone({ player: p, busy, onStep, location = SAFARI_AREA_ID, onResume }) {
  const run = p.safari;
  // Local presentation only: there is no dummy Pokémon and no second API
  // request. Continue using the existing real encounter/ordinary search.
  const [continuedRun, setContinuedRun] = useState(null);
  const continued = !!run && continuedRun === run.id;
  const encounterStep = (step, body) => {
    if (step === "keep-searching") setContinuedRun(run.id);
    else if (step !== "search") setContinuedRun(null);
    return onStep(step, body);
  };
  if (run && (run.location || SAFARI_AREA_ID) !== location) return (
    <section className="panel safari-entry">
      <p>Finish your current Safari run before starting another.</p>
      <button type="button" className="btn primary" onClick={() => onResume(run.location || SAFARI_AREA_ID)}>Return to your Safari run</button>
    </section>
  );
  return (
    <div className="safari-zone">
      {!run ? (
        <Entry key={location} p={p} busy={busy} onStep={onStep} location={location} />
      ) : run.ended ? (
        <Report run={run} busy={busy} onStep={onStep} />
      ) : run.encounter || continued ? (
        <Encounter p={p} run={run} busy={busy} onStep={encounterStep} onBackToArea={() => setContinuedRun(null)} />
      ) : (
        <RunHome p={p} run={run} busy={busy} onStep={onStep} />
      )}
    </div>
  );
}
export { hasRun };
