import { trainerPokedex } from "../shared/trainer-pokedex.js";
import { equippedCosmetics } from "../shared/cosmetics.js";
import PinBadge from "./PinBadge";
import TrainerFrontierStats from "./TrainerFrontierStats";
import { pinDef } from "../shared/trainer-pins.js";
import { trainerUnlocks } from "../shared/trainer-unlocks.js";
import React, { useEffect, useRef, useState } from "react";
import { Icon, TrainerPortrait, BadgeIcon } from "./art";
import { SwipePage } from "./ui";
import { usePagerSwipe } from "./use-pager-swipe";
import { PROJECTS, projectReady } from "../shared/items.js";
import { regionBadges, regionBadgeCount } from "../shared/region-progress.js";
import { eggLuck, incubatorGrade, INCUBATOR_GRADES, shinyIncubatorOwned, SHINY_INCUBATOR_CHANCE } from "../shared/eggs.js";
import { regionOpen } from "../shared/region-content.js";
import { charmMultiplier } from "../shared/trainer-actions.js";
import { grandChampion } from "../shared/trainers.js";
import { shinyChance, SHINY_CEILING, MAX_SHINY_CHARMS } from "../shared/trainer-actions.js";
import { shinyDexUnlocked, shinyTotal, shinyHunterTitle, topShinyFrame } from "../shared/shiny-dex.js";
import { trainerLevel, trainerThreshold, trainerLevelCap } from "../shared/trainer-progress.js";

// The Trainer ID card, opened from the trainer avatar in the header.
export default function TrainerCard({ p, guest, onRename, onClose, onSettings, onTimeline, onCustomize }) {
  const look = equippedCosmetics(p);
  const dex = trainerPokedex(p);
  const box = useRef();
  // The rival's name is edited in place: tap it, type, and it saves when you press Return or tap away.
  const [editingRival, setEditingRival] = useState(false);
  const rival = p.rivalName || "Blue";
  const saveRival = async (value) => {
    setEditingRival(false);
    const name = String(value || "").trim();
    if (name && name !== rival) await onRename(name);
  };
  // Badges: one page per opened region, swiped sideways.
  const badgeRegions = ["kanto", "johto", "hoenn", "sinnoh"].filter((r) => regionOpen(p, r) && regionBadges(r).length);
  const badges = useRef();
  const [badgePage, setBadgePage] = useState(0);
  usePagerSwipe(badges, [badgeRegions.length]);
  const goBadgePage = (i) => badges.current?.scrollTo({ left: i * badges.current.clientWidth, behavior: "smooth" });
  useEffect(() => {
    const prior = document.activeElement;
    box.current?.querySelector("button")?.focus();
    const key = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      if (prior?.isConnected) prior.focus();
    };
  }, []);
  return (
    <div className="catch-summary-backdrop" onClick={onClose}>
      <SwipePage
        forwardedRef={box}
        back={onClose}
        className="panel catch-summary trainer-card-popup trainer-id"
        data-shiny-frame={topShinyFrame(p)?.id}
        data-card-style={look.style}
        data-card-bg={look.background}
        role="dialog"
        aria-modal="true"
        aria-label="Trainer ID"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="catch-summary-heading">
          <span className="eyebrow">TRAINER ID</span>
          {onSettings && (
            <button className="icon-button trainer-card-settings" onClick={onSettings} aria-label="Settings">
              <Icon name="settings" />
            </button>
          )}
          <button className="icon-button" onClick={onClose} aria-label="Close Trainer ID">
            <Icon name="close" />
          </button>
        </div>
        <>
          <div className={`trainer-card-hero${look.background !== "none" ? " has-scene" : ""}`}>
            {look.background !== "none" && (
              <div className="trainer-card-scene" style={{ backgroundImage: `url("${import.meta.env.BASE_URL}emerald/battle/${look.background}.png")` }} aria-hidden="true" />
            )}
            <div className="trainer-card-hero-body">
              <span className="trainer-card-avatar" aria-label="Your trainer picture">
                <TrainerPortrait size={72} />
              </span>
              <div className="trainer-card-id-text">
                <span className="trainer-card-name">{p.name}</span>
                <h2>Trainer Lv. {trainerLevel(p)}</h2>
                <span className="trainer-xp">
                  EXP {(p.trainer?.xp || 0).toLocaleString()}
                  {trainerLevel(p) < trainerLevelCap(p)
                    ? ` / ${trainerThreshold(trainerLevel(p) + 1).toLocaleString()}`
                    : ` · Level cap (Lv. ${trainerLevelCap(p)})`}
                </span>
              </div>
            </div>
          </div>
          {look.pins.length > 0 && (
            <div className="trainer-card-pins" aria-label="Seals">
              {look.pins.map((id) => {
                const pin = pinDef(id);
                return pin ? (
                  <span key={id} className="trainer-card-pin">
                    <PinBadge pin={pin} size={44} />
                    <small>{pin.name}</small>
                  </span>
                ) : null;
              })}
            </div>
          )}
          {(grandChampion(p) || shinyHunterTitle(p)) && (
            <div className="trainer-titles">
              {grandChampion(p) && <span className="trainer-grand-title">Grand Champion</span>}
              {shinyHunterTitle(p) && (
                <span className="trainer-grand-title shiny-hunter">
                  <Icon name="shiny" size={13} /> {shinyHunterTitle(p)}
                </span>
              )}
            </div>
          )}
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
          <dl className="values-facts">
            <div>
              <dt>Trainer name</dt>
              <dd>{p.name}</dd>
            </div>
            <div>
              <dt>Trainer Level</dt>
              <dd>{trainerLevel(p)} / {trainerLevelCap(p)}</dd>
            </div>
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
                      if (e.key === "Enter") e.currentTarget.blur();
                      if (e.key === "Escape") {
                        e.currentTarget.value = rival;
                        e.currentTarget.blur();
                      }
                    }}
                  />
                ) : (
                  <button type="button" className="name-edit rival-name-button" aria-label={`${rival}: change your rival's name`} onClick={() => setEditingRival(true)}>
                    {rival}
                  </button>
                )}
              </dd>
            </div>
            <div>
              <dt>Pokédex</dt>
              <dd>{dex.caught} / {dex.total}</dd>
            </div>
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
          </dl>
          {shinyDexUnlocked(p) && (() => {
            const odds = Math.round(1 / Math.min(SHINY_CEILING, shinyChance(0) * charmMultiplier(p)));
            return (
              <div className="trainer-shiny">
                <h3><Icon name="shiny" size={16} /> Shiny</h3>
                <dl className="trainer-shiny-grid">
                  <div>
                    <dt>Shiny odds</dt>
                    <dd>1 in {odds.toLocaleString()}</dd>
                  </div>
                  <div>
                    <dt>Shiny Dex</dt>
                    <dd>{shinyTotal(p)} species</dd>
                  </div>
                </dl>
              </div>
            );
          })()}
          <TrainerFrontierStats player={p} />
          {trainerUnlocks(p).some((u) => !u.unlocked) && (
            <details className="trainer-collapsible trainer-unlocks" aria-label="Upcoming Trainer unlocks">
              <summary>Upcoming unlocks · {trainerUnlocks(p).filter((u) => !u.unlocked).length}</summary>
              <ul>{trainerUnlocks(p).filter((u) => !u.unlocked).map((unlock) => (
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
          {onTimeline && (
            <button type="button" className="btn secondary trainer-timeline-button" onClick={onTimeline}>
              <Icon name="journal" size={18} /> Timeline
            </button>
          )}
          {onCustomize && (
            <button type="button" className="btn secondary trainer-card-customize" onClick={onCustomize}>
              <Icon name="palette" size={18} /> Customize
            </button>
          )}
        </>
      </SwipePage>
    </div>
  );
}
