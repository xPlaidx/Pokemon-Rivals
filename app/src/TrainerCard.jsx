import React, { useEffect, useRef } from "react";
import { Icon, TrainerPortrait, BadgeIcon } from "./art";
import { SwipePage } from "./ui";
import { openAvatars, useAvatar, setAvatar } from "./avatar";
import { PROJECTS, projectReady } from "../shared/items.js";
import { regionBadges, regionBadgeCount } from "../shared/region-progress.js";
import { regionOpen } from "../shared/region-content.js";
import { hasShinyCharm, charmMultiplier } from "../shared/trainer-actions.js";
import { grandChampion } from "../shared/trainers.js";
import { shinyChance, SHINY_CEILING, MAX_SHINY_CHARMS } from "../shared/trainer-actions.js";
import { shinyDexUnlocked, shinyTotal, shinyCount, shinyDexIds, shinyHunterTitle, earnedShinyFrames, topShinyFrame, SHINY_REGIONS, SHINY_FRAMES } from "../shared/shiny-dex.js";
import { trainerLevel, trainerThreshold, trainerLevelCap, BADGES } from "../shared/trainer-progress.js";

// The Trainer ID card, opened from the trainer avatar in the header.
export default function TrainerCard({ p, guest, onRename, onClose, onSettings, onTimeline }) {
  const box = useRef();
  const avatar = useAvatar();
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
          <div className="avatar-picker" role="radiogroup" aria-label="Trainer picture">
            {openAvatars().map((a) => (
              <button
                key={a.id}
                role="radio"
                aria-checked={avatar === a.id}
                className={`avatar-option${avatar === a.id ? " active" : ""}`}
                onClick={() => setAvatar(a.id)}
              >
                <span className="avatar-option-pic">
                  <TrainerPortrait avatar={a.id} />
                </span>
                {a.name}
              </button>
            ))}
          </div>
          <dl className="values-facts">
            <div>
              <dt>Trainer name</dt>
              <dd>{p.name}</dd>
            </div>
            <div>
              <dt>Trainer ID</dt>
              <dd>{p.trainerId || p.name}</dd>
            </div>
            <div className="rival-name-row">
              <dt>Rival name</dt>
              <dd>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const name = new FormData(e.currentTarget).get("rival");
                    await onRename(name);
                  }}
                >
                  <input
                    name="rival"
                    aria-label="Rival name"
                    key={p.rivalName || "Blue"}
                    defaultValue={p.rivalName || "Blue"}
                    maxLength={12}
                  />
                  <button type="submit" className="btn ghost">
                    Save
                  </button>
                </form>
              </dd>
            </div>
            <div>
              <dt>Trainer Level</dt>
              <dd>{trainerLevel(p)} / {trainerLevelCap(p)}</dd>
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
            <div>
              <dt>Pokémon owned</dt>
              <dd>{p.party.length}</dd>
            </div>
            <div className="trainer-badge-row">
              <dt>Badges · {(p.badges || []).length} / {BADGES.length}</dt>
              <dd>
                {BADGES.map((b) => (
                  <BadgeIcon
                    key={b.id}
                    id={b.id}
                    earned={(p.badges || []).includes(b.id)}
                    size={32}
                  />
                ))}
              </dd>
            </div>
          </dl>
          {/* Badges of every other region the trainer has opened (none are shown before then). */}
          {["johto", "hoenn"].filter((r) => regionOpen(p, r) && regionBadges(r).length).map((r) => (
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
            const charms = Math.min(MAX_SHINY_CHARMS, p.items?.shinycharm || 0),
              odds = Math.round(1 / Math.min(SHINY_CEILING, shinyChance(0) * charmMultiplier(p))),
              frames = earnedShinyFrames(p);
            return (
              <div className="trainer-shiny">
                <h3><Icon name="shiny" size={16} /> Shiny</h3>
                <dl className="trainer-shiny-grid">
                  <div>
                    <dt>Shiny odds</dt>
                    <dd>1 in {odds.toLocaleString()}</dd>
                    <small>{charms} of {MAX_SHINY_CHARMS} Shiny Charms · ×{charmMultiplier(p)}. A shiny chain can improve it, up to 1 in {Math.round(1 / SHINY_CEILING)}.</small>
                  </div>
                  <div>
                    <dt>Shiny Dex</dt>
                    <dd>{shinyTotal(p)} species</dd>
                    <small>
                      {SHINY_REGIONS.filter((r) => regionOpen(p, r)).map((r) => `${r[0].toUpperCase() + r.slice(1)} ${shinyCount(p, r)}/${shinyDexIds(r).length}`).join(" · ")}
                    </small>
                  </div>
                </dl>
                <div className="trainer-frames">
                  <strong>Frames</strong>
                  {frames.length ? (
                    <ul>
                      {frames.map((f) => (
                        <li key={f.id} data-frame={f.id}>{f.name}</li>
                      ))}
                    </ul>
                  ) : (
                    <small>Complete a regional Shiny Dex to earn a frame for this card.</small>
                  )}
                </div>
              </div>
            );
          })()}
          {(() => {
            // Permanent upgrades: the Shiny Charm and every finished Oak project (incubators, Day Care, and so on).
            const upgrades = [
              ...(hasShinyCharm(p) ? [{ id: "shinycharm", name: "Shiny Charm", text: charmMultiplier(p) > 2 ? `${p.items.shinycharm} charms: your shiny chances are ${charmMultiplier(p)} times higher.` : "Doubles your shiny chances." }] : []),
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
