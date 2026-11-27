import React, { useEffect, useMemo } from "react";
import { cue } from "./polish";
import { SwipePage } from "./ui";
import { GRAND_CHAMPION_BONUS, CHAMPION_BONUS } from "../shared/trainers.js";

const REGIONS = ["kanto", "johto", "hoenn"];
const cap1 = (s) => s[0].toUpperCase() + s.slice(1);
const CONFETTI = Array.from({ length: 40 }, (_, i) => ({
  left: (i * 31 + 5) % 100,
  delay: ((i * 37) % 22) / 10,
  dur: 2.6 + ((i * 13) % 14) / 10,
  hue: [48, 8, 205, 130, 285, 28][i % 6],
  rot: (i * 47) % 360,
  w: 6 + (i % 3) * 3,
}));

// Shown once when the last region's Champion is beaten: the player is now a Champion of every region.
export default function GrandChampion({ player, region = "hoenn", onClose }) {
  const gotBonus = !!player?.grandChampionAt;
  // Fanfare as it opens, then a second flourish as the three crowns finish.
  useEffect(() => {
    cue("badge");
    const t = setTimeout(() => cue("levelup"), 1500);
    return () => clearTimeout(t);
  }, []);
  const confetti = useMemo(
    () =>
      CONFETTI.map((c, i) => (
        <i key={i} className="confetti-piece" style={{ left: `${c.left}%`, width: c.w, height: c.w * 1.6, background: `hsl(${c.hue} 90% 60%)`, animationDelay: `${c.delay}s`, animationDuration: `${c.dur}s`, "--rot": `${c.rot}deg` }} />
      )),
    [],
  );
  return (
    <div className="modal-backdrop region-unlock-backdrop step-0 grand-champion-backdrop">
      <SwipePage back={onClose} className="panel modal region-unlock grand-champion" role="dialog" aria-modal="true" aria-labelledby="grand-title">
        <div className="confetti" aria-hidden="true">{confetti}</div>
        <div className="region-rays" aria-hidden="true" />
        <img className="oak-portrait region-oak" src={`${import.meta.env.BASE_URL}emerald/professor-oak.png`} alt="" width="72" height="72" />
        <p className="region-kicker">{cap1(region)} complete</p>
        <h2 id="grand-title" className="region-title">Champion of {cap1(region)}!</h2>
        <div className="grand-crowns" aria-label="Champion of every region">
          {REGIONS.map((r, i) => (
            <span key={r} className="grand-crown" style={{ animationDelay: `${0.4 + i * 0.35}s` }}>
              <img className="grand-crown-art" src={`${import.meta.env.BASE_URL}emerald/regions/${r}-circle.png`} alt="" width="64" height="64" />
              <strong>{cap1(r)}</strong>
              <small>Champion</small>
            </span>
          ))}
        </div>
        <p className="grand-title-line">
          <strong>Grand Champion</strong>
          <span>You have beaten the Leagues of Kanto, Johto and Hoenn. Professor Oak could not be prouder.</span>
        </p>
        <ul className="grand-rewards">
          <li>Champion prizes: {CHAMPION_BONUS.master} Master Ball, {CHAMPION_BONUS.ultra} Ultra Balls, {CHAMPION_BONUS.tickets} tickets and a legendary egg</li>
          {gotBonus && (
            <li>
              Grand Champion bonus: {GRAND_CHAMPION_BONUS.research.toLocaleString()} research points, a legendary shiny egg, the Shiny Incubator and a Shiny Charm
            </li>
          )}
          <li>"Grand Champion" title on your Trainer ID</li>
        </ul>
        <button type="button" className="btn primary region-cta" onClick={onClose} autoFocus>
          Continue
        </button>
      </SwipePage>
    </div>
  );
}
