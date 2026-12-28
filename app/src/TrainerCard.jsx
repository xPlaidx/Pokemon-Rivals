import TrainerLegacyPage, {LegacyIcon, LegacyLink, legacyTitles} from "./TrainerLegacy";
import TrophyRoom, { TrophyRoomIcon, TrophyRoomLink, TROPHY_ROOM_TITLE } from "./TrophyRoom";
import {readTrainerLegacy} from "../shared/trainer-legacy.js";
import { trainerPokedex } from "../shared/trainer-pokedex.js";
import PremiumServices from "./PremiumServices";
import { premiumEquipped } from "../shared/premium-services.js";
import { equippedCosmetics } from "../shared/cosmetics.js";
import PinBadge from "./PinBadge";
import TrainerFrontierStats from "./TrainerFrontierStats";
import { pinDef } from "../shared/trainer-pins.js";
import { trainerUnlocks } from "../shared/trainer-unlocks.js";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Icon, TrainerPortrait, BadgeIcon } from "./art";
import "./trainer-id-showcase.css";
import { captureTrainerCardPeek, SwipePage } from "./ui";
import { usePagerSwipe } from "./use-pager-swipe";
import { refreshedMotionReduced } from "./refreshed-motion";
import { PROJECTS, projectReady } from "../shared/items.js";
import { regionBadges, regionBadgeCount } from "../shared/region-progress.js";
import { eggLuck, incubatorGrade, INCUBATOR_GRADES, shinyIncubatorOwned, SHINY_INCUBATOR_CHANCE } from "../shared/eggs.js";
import { regionOpen, regionChampion } from "../shared/region-content.js";
import { charmMultiplier } from "../shared/trainer-actions.js";
import { grandChampion } from "../shared/trainers.js";
import { shinyChance, SHINY_CEILING, MAX_SHINY_CHARMS } from "../shared/trainer-actions.js";
import { shinyDexUnlocked, shinyTotal, shinyHunterTitle, topShinyFrame } from "../shared/shiny-dex.js";
import { trainerLevel, trainerThreshold, trainerLevelCap } from "../shared/trainer-progress.js";

// The Trainer ID card, opened from the trainer avatar in the header.
export default function TrainerCard({ p, guest, onRename, onClose, onSettings, onCustomize, returnCard, covered, busy, premiumBlocked, onPremiumService }) {
  const look = equippedCosmetics(p);
  const dex = trainerPokedex(p);
  const level = trainerLevel(p), cap = trainerLevelCap(p), xp = p.trainer?.xp || 0;
  const xpProgress = level >= cap ? 100 : Math.max(0, Math.min(100, (xp - trainerThreshold(level)) / (trainerThreshold(level + 1) - trainerThreshold(level)) * 100));
  const legacy = readTrainerLegacy(p);
  const isChampion = grandChampion(p), hunterTitle = shinyHunterTitle(p), shinyUnlocked = shinyDexUnlocked(p);
  const lastChampion = ["sinnoh", "hoenn", "johto", "kanto"].find(r => regionChampion(p,r));
  const rank = isChampion ? "Grand Champion" : lastChampion ? `${lastChampion[0].toUpperCase()+lastChampion.slice(1)} Champion` : "Pokémon Trainer";
  const unlocks = trainerUnlocks(p).filter((u) => !u.unlocked);
  const tournamentTitles = Object.values(p.trainerLegacy?.tournamentTitles || {});
  const box = useRef();
  const rootScroll = useRef();
  const heading = useRef();
  const focusTrail = useRef([]);
  const previousDepth = useRef(0);
  const [history, setHistory] = useState([]);
  const depth = history.length;
  const child = history.at(-1);
  function openChild(view, trigger) {
    if (depth >= 8) return;
    focusTrail.current[depth] = trigger || document.activeElement;
    setHistory(stack => stack.length < 8 ? [...stack, view] : stack);
  }
  function goBack() {
    if (depth) {
      setHistory(stack => stack.slice(0,-1));
    } else onClose();
  }
  useLayoutEffect(() => {
    const prior = previousDepth.current;
    if (prior > depth && focusTrail.current[depth]?.isConnected)
      focusTrail.current[depth].focus({preventScroll:true});
    else if (prior < depth) heading.current?.focus({preventScroll:true});
    previousDepth.current = depth;
  }, [depth]);
  // The rival's name is edited in place: tap it, type, and it saves when you press Return or tap away.
  const [editingRival, setEditingRival] = useState(false);
  const rivalButton = useRef();
  const restoreRivalFocus = useRef(false);
  useLayoutEffect(() => {
    if (!editingRival && restoreRivalFocus.current) {
      restoreRivalFocus.current = false;
      rivalButton.current?.focus({preventScroll:true});
    }
  }, [editingRival]);
  const rival = p.rivalName || "Blue";
  const saveRival = async (value) => {
    setEditingRival(false);
    const name = String(value || "").trim();
    if (name && name !== rival) await onRename(name);
  };
  // Badges: one page per opened region, swiped sideways.
  const badgeRegions = ["kanto", "johto", "hoenn", "sinnoh"].filter((r) => regionOpen(p, r) && regionBadges(r).length);
  const badgeCount = badgeRegions.reduce((n,r) => n+regionBadgeCount(p,r),0);
  const badgeTotal = badgeRegions.reduce((n,r) => n+regionBadges(r).length,0);
  const badges = useRef();
  const [badgePage, setBadgePage] = useState(0);
  usePagerSwipe(badges, [badgeRegions.length]);
  const goBadgePage = (i) => {
    if (!badges.current) return;
    const reduced = refreshedMotionReduced() || matchMedia("(prefers-reduced-motion: reduce)").matches;
    badges.current.scrollTo({ left: i * badges.current.clientWidth, behavior: reduced ? "instant" : "smooth" });
  };
  function rememberCard() {
    if (returnCard) returnCard.current = captureTrainerCardPeek(box.current);
  }
  useLayoutEffect(() => {
    const state = returnCard?.current?.cardState;
    if (!state || !box.current) return;
    [...box.current.querySelectorAll("details")].forEach((el, i) => { el.open = !!state.details[i]; });
    if (badges.current) {
      badges.current.scrollLeft = state.badgeLeft;
      setBadgePage(Math.round(badges.current.scrollLeft / (badges.current.clientWidth || 1)));
    }
    if (rootScroll.current) rootScroll.current.scrollTop = state.scrollTop;
  }, []);
  useEffect(() => {
    const prior = document.activeElement;
    box.current?.querySelector("button")?.focus({ preventScroll: true });
    return () => {
      if (prior?.isConnected) prior.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    if (covered) return;
    const key = (e) => {
      if (e.key === "Escape" && !e.defaultPrevented) { e.preventDefault(); goBack(); }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [covered, onClose, depth]);
  function renderHeader(view, active) { return (
        <div className="catch-summary-heading">
          {view ? <>
            <button type="button" className="icon-button trainer-card-back" onClick={goBack} aria-label="Back">
              <Icon name="back" />
            </button>
            <h1 ref={active ? heading : null} tabIndex={-1} className="trainer-child-title">{view.type === "trophies" ? <><TrophyRoomIcon/>{TROPHY_ROOM_TITLE}</> : <><LegacyIcon type={view.type}/>{legacyTitles[view.type]}</>}</h1>
          </> : <span className="eyebrow">TRAINER ID {premiumEquipped(p,"platinum-card")&&<small className="premium-platinum-label">Platinum</small>}</span>}
          {!view && onSettings && (
            <button className="icon-button trainer-card-settings" onClick={() => { rememberCard(); onSettings(); }} aria-label="Settings">
              <Icon name="settings" />
            </button>
          )}
          <button className="icon-button" onClick={onClose} aria-label="Close Trainer ID">
            <Icon name="close" />
          </button>
        </div>
  ); }
  return (
    <div className="catch-summary-backdrop" data-swipe-modal-surface="" inert={covered || undefined} onClick={onClose}>
      <SwipePage
        forwardedRef={box}
        back={covered ? null : goBack}
        edgeOnly
        confinedReturn={!!depth}
        gestureKey={child ? `trainer:${depth}:${child.type}` : "trainer:root"}
        data-popup-layout="framed"
        data-trainer-panel={child?.type || "root"}
        swipeModal
        liveUnderlay={!depth}
        className="panel catch-summary trainer-card-popup trainer-id"
        data-premium-card={!child&&premiumEquipped(p,"platinum-card")?"platinum":undefined}
        data-shiny-frame={child ? undefined : topShinyFrame(p)?.id}
        data-card-style={child ? undefined : look.style}
        data-card-bg={child ? undefined : look.background}
        role="dialog"
        aria-modal="true"
        aria-label="Trainer ID"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="trainer-id-track">
          <div className="trainer-id-layer trainer-id-card-layer" data-trainer-layer="0" data-active={!depth} inert={!!depth || undefined} aria-hidden={depth ? true : undefined} data-card-style={look.style} data-premium-card={premiumEquipped(p,"platinum-card")?"platinum":undefined}>
            {renderHeader(null, !depth)}
            <div ref={rootScroll} className="trainer-id-scroll trainer-id-root" data-swipe-scroll>
          <div className="trainer-showcase-grid">
            <section className="trainer-showcase-profile" aria-label="Trainer showcase">
              <div className={`trainer-card-hero${look.background !== "none" ? " has-scene" : ""}`}>
                {look.background !== "none" && (
                  <div className="trainer-card-scene" style={{ backgroundImage: `url("${import.meta.env.BASE_URL}emerald/battle/${look.background}.png")` }} aria-hidden="true" />
                )}
                <div className="trainer-card-hero-body">
                  <div className="trainer-showcase-kicker"><span>TRAINER PROFILE</span><span className="trainer-showcase-level">Lv. {level}</span></div>
                  <div className="trainer-showcase-identity">
                    <span className="trainer-card-avatar" aria-label="Your trainer picture"><TrainerPortrait size={96} /></span>
                    <div className="trainer-card-id-text">
                      <h2 className="trainer-card-name">{p.name}</h2>
                      <span className="trainer-showcase-rank">{rank}</span>
                      {hunterTitle && <span className="trainer-showcase-hunter"><Icon name="shiny" size={15}/>{hunterTitle}</span>}
                    </div>
                  </div>
                  <div className="trainer-showcase-xp">
                    <span className="trainer-xp">{level >= cap ? `EXP ${xp.toLocaleString()} · Level cap (Lv. ${cap})` : `EXP ${xp.toLocaleString()} / ${trainerThreshold(level + 1).toLocaleString()}`}</span>
                    <div className="trainer-showcase-xp-track" role="progressbar" aria-label="Trainer level progress" aria-valuenow={Math.round(xpProgress)} aria-valuemin={0} aria-valuemax={100}><span style={{width:`${xpProgress}%`}} /></div>
                  </div>
                  {look.pins.length > 0 && <div className="trainer-showcase-pin-shelf" aria-label="Seals">
                    {look.pins.map(id => { const pin=pinDef(id); return pin && <span key={id} className="trainer-card-pin"><PinBadge pin={pin} size={30}/><small>{pin.name}</small></span>; })}
                  </div>}
                </div>
              </div>
              <dl className="values-facts trainer-showcase-stats" aria-label="Career highlights">
                <div><dt><Icon name="ball" size={15}/>Pokédex</dt><dd>{dex.caught} / {dex.total}</dd></div>
                <div><dt><Icon name="shield" size={15}/>Badges</dt><dd>{badgeCount} / {badgeTotal}</dd></div>
                {shinyUnlocked ? <div><dt><Icon name="shiny" size={15}/>Shiny Dex</dt><dd>{shinyTotal(p)}</dd></div> : <div><dt><LegacyIcon type="hall" size={15}/>League wins</dt><dd>{legacy.hall.length}</dd></div>}
              </dl>
            </section>
            <div className="trainer-showcase-journey">
          {badgeRegions.length > 0 && (
            <section className="trainer-badges" aria-label="Badges">
              <div
                className="badge-pages"
                ref={badges}
                data-gesture-lock="true"
                onScroll={(e) => setBadgePage(Math.round(e.currentTarget.scrollLeft / (e.currentTarget.clientWidth || 1)))}
              >
                {badgeRegions.map((r) => (
                  <div className="badge-page" key={r}>
                    <h3>{r[0].toUpperCase() + r.slice(1)} badges · {regionBadgeCount(p, r)} / {regionBadges(r).length}</h3>
                    <div className="region-badge-icons">
                      {regionBadges(r).map((b) => (
                        <BadgeIcon key={b.id} id={b.id} earned={(p.badges || []).includes(b.id)} size={32} />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              {badgeRegions.length > 1 && (
                <div className="badge-dots" role="tablist" aria-label="Badge regions">
                  {badgeRegions.map((r, i) => (
                    <button key={r} type="button" role="tab" aria-selected={badgePage === i} aria-label={`${r} badges`} className={badgePage === i ? "active" : ""} onClick={() => goBadgePage(i)} />
                  ))}
                </div>
              )}
            </section>
          )}
          <section className="trainer-showcase-legacy" aria-label="Trainer legacy">
            <h3 className="trainer-showcase-heading">Your legacy</h3>
            <div className="trainer-legacy-links">
              <LegacyLink type="hall" caption={legacy.hall.length ? `${legacy.hall.length} League ${legacy.hall.length===1?"clear":"clears"}` : "Winning teams"} onClick={e=>openChild({type:"hall"}, e.currentTarget)} />
              <TrophyRoomLink onClick={e=>openChild({type:"trophies"}, e.currentTarget)}/>
              <LegacyLink type="adventure" caption="Milestones" onClick={e=>openChild({type:"adventure"}, e.currentTarget)} />
            </div>
          </section>
          </div>
          </div>
          <section className="trainer-showcase-details" aria-label="Trainer records and settings">
            <h3 className="trainer-showcase-heading">Progress & preferences</h3>
            <TrainerFrontierStats player={p} />
            {tournamentTitles.length > 0 && (
              <details className="trainer-collapsible tournament-titles" aria-label="Tournament titles">
                <summary>Tournament titles · {tournamentTitles.length}</summary>
                <ul>{tournamentTitles.map(record => <li key={record.title}><Icon name="star" size={16} /> {record.title}</li>)}</ul>
              </details>
            )}
            <details className="trainer-collapsible trainer-profile-data">
              <summary>Trainer details</summary>
              <dl className="values-facts">
            <div className="rival-name-row">
              <dt>Rival name</dt>
              <dd>
                {editingRival ? (
                  <input
                    className="rival-name-input"
                    aria-label="Rival name"
                    autoFocus
                    defaultValue={rival}
                    maxLength={12}
                    onFocus={(e) => e.target.select()}
                    onBlur={(e) => saveRival(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key !== "Enter" && e.key !== "Escape") return;
                      e.preventDefault();
                      restoreRivalFocus.current = true;
                      if (e.key === "Escape") e.currentTarget.value = rival;
                      e.currentTarget.blur();
                    }}
                  />
                ) : (
                  <button ref={rivalButton} type="button" className="name-edit rival-name-button" aria-label={`${rival}: change your rival's name`} onClick={() => setEditingRival(true)}>
                    {rival}
                  </button>
                )}
              </dd>
            </div>
            <div><dt>Trainer Level</dt><dd>{level} / {cap}</dd></div>
            <div>
              <dt>Account type</dt>
              <dd>
                {p.simulated
                  ? "Simulated"
                  : guest
                    ? "Local"
                    : "Registered"}
              </dd>
            </div>
            <div>
              <dt>Progress saved</dt>
              <dd>{guest ? "On this device" : "Game server"}</dd>
            </div>
            {shinyUnlocked && <div><dt>Shiny odds</dt><dd>1 in {Math.round(1 / Math.min(SHINY_CEILING, shinyChance(0) * charmMultiplier(p))).toLocaleString()}</dd></div>}
          </dl>
          </details>
          {unlocks.length > 0 && (
            <details className="trainer-collapsible trainer-unlocks" aria-label="Upcoming Trainer unlocks">
              <summary>Upcoming unlocks · {unlocks.length}</summary>
              <ul>{unlocks.map((unlock) => (
                <li key={unlock.id}><strong>{unlock.name}</strong><span>{unlock.requirement}</span><small>{unlock.progress}</small></li>
              ))}</ul>
            </details>
          )}
          {(() => {
            // Permanent upgrades: the Shiny Charms, the Shiny Incubator, Oak's egg studies and every finished Oak project.
            const charms = Math.min(MAX_SHINY_CHARMS, p.items?.shinycharm || 0),
              grade = incubatorGrade(p),
              luck = eggLuck(p),
              upgrades = [
                ...(charms
                  ? [{ id: "shinycharm", name: charms > 1 ? `Shiny Charms ×${charms}` : "Shiny Charm", text: charms > 1 ? `Your shiny chances are ${charmMultiplier(p)} times higher.` : "Doubles your shiny chances." }]
                  : []),
                ...(shinyIncubatorOwned(p) ? [{ id: "shinyincubator", name: "Shiny Incubator", text: `If the normal shiny roll misses, eggs get a separate ${SHINY_INCUBATOR_CHANCE * 100}% chance. They take twice as long to hatch.` }] : []),
                ...(grade > 0 ? [{ id: "incubatorgrade", name: `${INCUBATOR_GRADES[grade].name} incubators`, text: `Every incubator hatches eggs ${grade >= 2 ? "twice as fast" : `${Math.round((INCUBATOR_GRADES[grade].speed - 1) * 100)}% faster`}.` }] : []),
                ...(luck > 0 ? [{ id: "eggluck", name: `Better egg odds ${luck > 1 ? `(level ${luck})` : ""}`.trim(), text: "Eggs are slightly more likely to be rare." }] : []),
                ...PROJECTS.filter((g) => projectReady(p, g.id)),
              ];
            return (
              <details className="trainer-collapsible trainer-upgrades">
                <summary>Permanent upgrades · {upgrades.length}</summary>
                {upgrades.length ? (
                  <ul>
                    {upgrades.map((g) => (
                      <li key={g.id}>
                        <strong>{g.name}</strong>
                        <small>{g.text}</small>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <small>None yet. Fund Oak's projects to unlock them.</small>
                )}
              </details>
            );
          })()}
          <PremiumServices player={p} cosmeticsOnly busy={busy} blocked={premiumBlocked} onAction={onPremiumService}/>
          </section>
          {onCustomize && <div className="trainer-showcase-footer"><button type="button" className="btn secondary trainer-card-customize" onClick={onCustomize}><Icon name="palette" size={18}/> Customize</button></div>}
        </div>
          </div>
          {history.map((view,i)=><div key={`${i}:${view.type}:${view.clearId || view.pokemonId || ""}`}
            className="trainer-id-layer trainer-id-history-layer" data-trainer-layer={i+1} data-active={i === depth-1}
            inert={i !== depth-1 || undefined} aria-hidden={i !== depth-1 ? true : undefined}>
            {renderHeader(view, i === depth-1)}
            <div className="trainer-id-scroll trainer-id-child trainer-legacy-page" data-swipe-scroll>
              {view.type === "trophies" ? <TrophyRoom player={p} onNavigate={openChild}/> : <TrainerLegacyPage embedded view={view} player={p} onNavigate={openChild}/>}
            </div>
          </div>)}
        </div>
      </SwipePage>
    </div>
  );
}
