import { trainerPokedex } from "../shared/trainer-pokedex.js";
import { equippedCosmetics } from "../shared/cosmetics.js";
import { ItemIcon } from "./item-art";
import { trainerUnlocks } from "../shared/trainer-unlocks.js";
import React, { useEffect, useRef, useState } from "react";
import { Icon, TrainerPortrait, BadgeIcon } from "./art";
import { SwipePage } from "./ui";
import { openAvatars, useAvatar, setAvatar } from "./avatar";
import { PROJECTS, projectReady } from "../shared/items.js";
import { regionBadges, regionBadgeCount } from "../shared/region-progress.js";
import { eggLuck, incubatorGrade, INCUBATOR_GRADES, shinyIncubatorOwned } from "../shared/eggs.js";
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
  const picker = useRef();
  const avatar = useAvatar();
  // The rival's name is edited in place: tap it, type, and it saves when you press Return or tap away.
  const [editingRival, setEditingRival] = useState(false);
  const rival = p.rivalName || "Blue";
  const saveRival = async (value) => {
    setEditingRival(false);
    const name = String(value || "").trim();
    if (name && name !== rival) await onRename(name);
  };
  // Sideways swiping on the picture row is handled here, not left to the browser: inside a scrolling card the
  // browser sometimes gives a sideways drag to the card instead. A mostly-sideways drag scrolls the row (with a
  // little momentum); a mostly-vertical one is left alone so the card can still scroll.
  useEffect(() => {
    const el = picker.current;
    if (!el) return;
    let sx = 0, sy = 0, sl = 0, axis = null, moved = false, vx = 0, lastX = 0, lastT = 0, raf = 0;
    const down = (e) => {
      cancelAnimationFrame(raf);
      const t = e.touches[0];
      sx = lastX = t.clientX;
      sy = t.clientY;
      sl = el.scrollLeft;
      lastT = e.timeStamp;
      axis = null;
      moved = false;
      vx = 0;
    };
    const move = (e) => {
      const t = e.touches[0],
        dx = t.clientX - sx,
        dy = t.clientY - sy;
      if (!axis) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        axis = Math.abs(dx) >= Math.abs(dy) * 0.8 ? "x" : "y";
      }
      if (axis !== "x") return;
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
      moved = true;
      el.scrollLeft = sl - dx;
      const dt = e.timeStamp - lastT;
      if (dt > 0) {
        vx = (lastX - t.clientX) / dt;
        lastX = t.clientX;
        lastT = e.timeStamp;
      }
    };
    const up = () => {
      if (axis === "x") {
        let v = vx * 16;
        const glide = () => {
          if (Math.abs(v) < 0.4) return;
          el.scrollLeft += v;
          v *= 0.94;
          raf = requestAnimationFrame(glide);
        };
        raf = requestAnimationFrame(glide);
      }
      if (moved) {
        el.dataset.dragged = "1"; // a drag is not a tap on a picture
        setTimeout(() => delete el.dataset.dragged, 80);
      }
    };
    el.addEventListener("touchstart", down, { passive: true });
    el.addEventListener("touchmove", move, { passive: false });
    el.addEventListener("touchend", up);
    el.addEventListener("touchcancel", up);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("touchstart", down);
      el.removeEventListener("touchmove", move);
      el.removeEventListener("touchend", up);
      el.removeEventListener("touchcancel", up);
    };
  }, []);
  // Open with the chosen picture in view.
  useEffect(() => {
    const el = picker.current?.querySelector(".avatar-option.active");
    if (el) picker.current.scrollLeft = Math.max(0, el.offsetLeft - (picker.current.clientWidth - el.offsetWidth) / 2);
  }, []);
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
          <span className="trainer-card-avatar">
            <TrainerPortrait size={36} />
          </span>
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
          {look.background !== "none" && (
            <div className="trainer-card-banner" style={{ backgroundImage: `url("${import.meta.env.BASE_URL}emerald/battle/${look.background}.png")` }} aria-hidden="true" />
          )}
          {look.seals.length > 0 && (
            <div className="trainer-card-seals" aria-label="Seals">
              {look.seals.map((id) => (
                <span key={id} className="trainer-card-seal">
                  <ItemIcon id={id} size={26} />
                </span>
              ))}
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
          <div className="card-title-row">
            <h2>Trainer Lv. {trainerLevel(p)}</h2>
            <span className="trainer-xp">
              EXP {(p.trainer?.xp || 0).toLocaleString()}
              {trainerLevel(p) < trainerLevelCap(p)
                ? ` / ${trainerThreshold(trainerLevel(p) + 1).toLocaleString()}`
                : ` · Trainer level cap (Lv. ${trainerLevelCap(p)})`}
            </span>
          </div>
          <div className="avatar-picker" role="radiogroup" aria-label="Trainer picture" data-gesture-lock="true" ref={picker}>
            {openAvatars().map((a) => (
              <button
                key={a.id}
                role="radio"
                aria-checked={avatar === a.id}
                className={`avatar-option${avatar === a.id ? " active" : ""}`}
                onClick={() => !picker.current?.dataset.dragged && setAvatar(a.id)}
              >
                <span className="avatar-option-pic">
                  <TrainerPortrait avatar={a.id} />
                </span>
                {a.name}
              </button>
            ))}
          </div>
          {onCustomize && (
            <button type="button" className="btn secondary trainer-card-customize" onClick={onCustomize}>
              Customize card
            </button>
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
                    ? "Guest"
                    : "Registered"}
              </dd>
            </div>
            <div>
              <dt>Progress saved</dt>
              <dd>{guest ? "On this device" : "Game server"}</dd>
            </div>
          </dl>
          {trainerUnlocks(p).some(u => !u.unlocked) && (
            <section className="trainer-unlocks" aria-label="Upcoming Trainer unlocks">
              <h3>Upcoming unlocks</h3>
              <ul>{trainerUnlocks(p).filter(u => !u.unlocked).map(unlock => (
                <li key={unlock.id}><strong>{unlock.name}</strong><span>{unlock.requirement}</span><small>{unlock.progress}</small></li>
              ))}</ul>
            </section>
          )}
          {/* Badges: Kanto first; Johto and Hoenn join the list when they are opened. Every row uses the same size. */}
          {["kanto", "johto", "hoenn"].filter((r) => regionOpen(p, r) && regionBadges(r).length).map((r) => (
            <div className="trainer-region-badges" key={r}>
              <h3>{r[0].toUpperCase() + r.slice(1)} badges · {regionBadgeCount(p, r)} / {regionBadges(r).length}</h3>
              <div className="region-badge-icons">
                {regionBadges(r).map((b) => (
                  <BadgeIcon key={b.id} id={b.id} earned={(p.badges || []).includes(b.id)} size={32} />
                ))}
              </div>
            </div>
          ))}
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
          {(() => {
            // Permanent upgrades: the Shiny Charms, the Shiny Incubator, Oak's egg studies and every finished Oak project.
            const charms = Math.min(MAX_SHINY_CHARMS, p.items?.shinycharm || 0),
              grade = incubatorGrade(p),
              luck = eggLuck(p),
              upgrades = [
                ...(charms
                  ? [{ id: "shinycharm", name: charms > 1 ? `Shiny Charms ×${charms}` : "Shiny Charm", text: charms > 1 ? `Your shiny chances are ${charmMultiplier(p)} times higher.` : "Doubles your shiny chances." }]
                  : []),
                ...(shinyIncubatorOwned(p) ? [{ id: "shinyincubator", name: "Shiny Incubator", text: "A fourth incubator: any egg hatched in it is always shiny, but it takes twice as long." }] : []),
                ...(grade > 0 ? [{ id: "incubatorgrade", name: `${INCUBATOR_GRADES[grade].name} incubators`, text: `Every incubator hatches eggs ${grade >= 2 ? "twice as fast" : `${Math.round((INCUBATOR_GRADES[grade].speed - 1) * 100)}% faster`}.` }] : []),
                ...(luck > 0 ? [{ id: "eggluck", name: `Better egg odds ${luck > 1 ? `(level ${luck})` : ""}`.trim(), text: "Eggs are slightly more likely to be rare." }] : []),
                ...PROJECTS.filter((g) => projectReady(p, g.id)),
              ];
            return (
              <div className="trainer-upgrades">
                <h3>Permanent upgrades · {upgrades.length}</h3>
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
              </div>
            );
          })()}
          {onTimeline && (
            <button type="button" className="btn secondary trainer-timeline-button" onClick={onTimeline}>
              <Icon name="journal" size={18} /> Timeline
            </button>
          )}
        </>
      </SwipePage>
    </div>
  );
}
