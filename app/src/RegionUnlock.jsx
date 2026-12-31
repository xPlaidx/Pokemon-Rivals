import React, { useEffect, useMemo, useState } from "react";
import { cue, sound } from "./polish";
import { haptic } from "./haptics";
import { Sprite, BadgeIcon } from "./art";
import { SwipePage } from "./ui";
import { Celebrate } from "./premium";
import { REGION_STARTERS, PREVIOUS_REGION, levelCapIn, regionBadges } from "../shared/region-progress.js";

const cap1 = (s) => s[0].toUpperCase() + s.slice(1);
// What each starter is like, shown while choosing.
const STARTER_INFO = {
  Chikorita: ["Grass", "Gentle and calm. Its leaf soothes everyone nearby."],
  Cyndaquil: ["Fire", "Shy, but its back flares up when it is excited."],
  Totodile: ["Water", "Playful and strong-jawed. It loves a challenge."],
  Treecko: ["Grass", "Cool and quick. It never loses its nerve."],
  Torchic: ["Fire", "Warm and brave. It keeps a small fire burning inside."],
  Mudkip: ["Water", "Sturdy and cheerful. It can lift boulders."],
  Turtwig: ["Grass", "Steady and loyal. The shell on its back is made of soil."],
  Chimchar: ["Fire", "Lively and agile. The flame on its tail never goes out in the rain."],
  Piplup: ["Water", "Proud and plucky. It never wants to be looked after."],
};
const TYPE_COLOR = { Grass: "#5fcf6f", Fire: "#ff8a3d", Water: "#4aa8ff" };
// Confetti pieces with fixed random-looking values so a re-render does not reshuffle them.
const CONFETTI = Array.from({ length: 34 }, (_, i) => ({
  left: (i * 29 + 7) % 100,
  delay: ((i * 37) % 18) / 10,
  dur: 2.6 + ((i * 13) % 14) / 10,
  hue: [48, 8, 205, 130, 285, 28][i % 6],
  rot: (i * 47) % 360,
  w: 6 + (i % 3) * 3,
}));

// Professor Oak's offer once a region's Champion is beaten: a celebration, then the player picks a partner for
// the next region and watches it join. `revealed` ({ region, starter }) is set once the region has opened, so the
// popup stays up to show the new partner. `onChoose(species)` opens the region; `onFinish` closes the reveal.
export default function RegionUnlock({ player, region = "johto", busy, revealed, onChoose, onFinish, onClose }) {
  const [step, setStep] = useState(0),
    [pick, setPick] = useState(null),
    starters = REGION_STARTERS[region] || [],
    cap = levelCapIn({ badges: [] }, region),
    title = cap1(region),
    previous = PREVIOUS_REGION[region],
    previousTitle = cap1(previous),
    badges = regionBadges(previous),
    shown = revealed ? 2 : step,
    [info, flavor] = STARTER_INFO[pick || revealed?.starter] || [];
  // The celebration plays its fanfare; the reveal knocks three times with the ball, then opens it.
  useEffect(() => {
    if (shown === 0) cue("badge");
  }, [shown === 0]);
  useEffect(() => {
    if (!revealed) return;
    const timers = [650, 1000, 1350].map((ms) => setTimeout(() => { sound("tick"); haptic("medium"); }, ms));
    timers.push(setTimeout(() => cue("catch"), 1450), setTimeout(() => cue("levelup"), 1900));
    return () => timers.forEach(clearTimeout);
  }, [!!revealed]);
  const confetti = useMemo(
    () =>
      CONFETTI.map((c, i) => (
        <i
          key={i}
          className="confetti-piece"
          style={{ left: `${c.left}%`, width: c.w, height: c.w * 1.6, background: `hsl(${c.hue} 90% 60%)`, animationDelay: `${c.delay}s`, animationDuration: `${c.dur}s`, "--rot": `${c.rot}deg` }}
        />
      )),
    [],
  );
  return (
    <div className={`modal-backdrop region-unlock-backdrop step-${shown}`} onClick={(e) => e.target === e.currentTarget && shown === 0 && onClose()}>
      <SwipePage back={shown === 2 ? undefined : shown === 1 ? () => setStep(0) : onClose} data-popup-layout={shown < 2 ? "framed" : undefined} className="panel modal region-unlock" role="dialog" aria-modal="true" aria-labelledby="region-unlock-title">
        {shown === 0 && (
          <>
            <div className="confetti" aria-hidden="true">{confetti}</div>
            <div className="region-rays" aria-hidden="true" />
            <div key="complete" className="framed-popup-body region-body region-complete">
            <div className="region-professors" style={{ display: "flex", justifyContent: "center", alignItems: "flex-end", gap: 12 }}>
              <img className="oak-portrait region-oak" src={`${import.meta.env.BASE_URL}emerald/professor-oak.png`} alt="Professor Oak" width="72" height="72" />
              {region === "sinnoh" && <img className="oak-portrait region-oak" src={`${import.meta.env.BASE_URL}emerald/professor-rowan.png`} alt="Professor Rowan" width="72" height="72" />}
            </div>
            <p className="region-kicker">Region complete</p>
            <h2 id="region-unlock-title" className="region-title">Champion of {previousTitle}!</h2>
            <div className="region-badge-row" aria-label={`All ${badges.length} ${previousTitle} badges earned`}>
              {badges.map((b, i) => (
                <span key={b.id} className="region-badge" style={{ animationDelay: `${0.35 + i * 0.12}s` }}>
                  <BadgeIcon id={b.id} earned size={28} />
                </span>
              ))}
            </div>
            <p>
              You earned all eight badges and beat the {previousTitle} League.
              {region === "sinnoh" && " Professor Oak’s old colleague, Professor Rowan, is waiting for you in Sinnoh."}
            </p>
            <p className="region-next-teaser">
              <strong>{title} awaits</strong>
              <span>Eight new Gyms and a new League.</span>
            </p>
            </div>
            <footer className="region-actions">
            <button type="button" className="btn primary region-cta" onClick={() => setStep(1)} autoFocus>
              Choose your partner
            </button>
            <button type="button" className="btn secondary" onClick={onClose}>
              Later
            </button>
            </footer>
          </>
        )}
        {shown === 1 && (
          <>
            <div key="partner" className="framed-popup-body region-body">
            <p className="region-kicker">Welcome to {title}</p>
            <h2 id="region-unlock-title">Choose your partner</h2>
            <p className="muted">Your partner starts at Lv. 5. If your party is full, it joins your Collection. {title}’s level cap starts at Lv. {cap}.</p>
            <div className="region-unlock-starters">
              {starters.map((name) => {
                const [type] = STARTER_INFO[name] || [];
                return (
                  <button
                    key={name}
                    type="button"
                    className={`region-unlock-starter${pick === name ? " is-picked" : ""}${pick && pick !== name ? " is-dim" : ""}`}
                    style={{ "--type": TYPE_COLOR[type] || "var(--accent)" }}
                    aria-pressed={pick === name}
                    onClick={() => { setPick(name); sound("tick"); }}
                  >
                    <Sprite species={name} size={84} />
                    <strong>{name}</strong>
                    <small>{type}</small>
                  </button>
                );
              })}
            </div>
            <p className="region-flavor" style={{ "--type": TYPE_COLOR[info] || "var(--accent)" }} aria-live="polite">
              {pick ? flavor : "Tap a Pokémon to meet it."}
            </p>
            </div>
            <footer className="region-actions">
            <button type="button" className="btn primary region-cta" disabled={!pick || busy} onClick={() => onChoose(pick)}>
              {pick ? `Take ${pick}` : "Pick one"}
            </button>
            <button type="button" className="btn secondary" disabled={busy} onClick={() => setStep(0)}>
              Back
            </button>
            </footer>
          </>
        )}
        {shown === 2 && revealed && (
          <div className="region-reveal" style={{ "--type": TYPE_COLOR[info] || "var(--accent)" }}>
            {revealed.shiny && <Celebrate kind="shiny" />}
            <div className="confetti" aria-hidden="true">{confetti}</div>
            <div className="reveal-stage" aria-hidden="true">
              <span className="reveal-ball"><i /></span>
              <span className="reveal-flash" />
                            <span className="reveal-mon"><Sprite species={revealed.starter} shiny={!!revealed.shiny} size={150} /></span>
            </div>
            <h2 id="region-unlock-title" className="reveal-title">{revealed.starter} joined your team!</h2>
            <p className="reveal-meta"><span className="reveal-chip">{info}</span> Lv. 5 partner</p>
            <p className="muted reveal-line">{flavor}</p>
            <button type="button" className="btn primary region-cta reveal-cta" onClick={onFinish} autoFocus>
              Begin your {title} journey
            </button>
          </div>
        )}
      </SwipePage>
    </div>
  );
}
