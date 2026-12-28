import React, { useEffect, useMemo } from "react";
import { cue } from "./polish";
import { SwipePage } from "./ui";
import { GRAND_CHAMPION_BONUS, CHAMPION_BONUS } from "../shared/trainers.js";
import { championBeaten } from "../shared/region-progress.js";

// Grand Champion covers the first three regions; Sinnoh's own celebration shows all four crowns.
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

// Shown once when Hoenn's Champion is beaten (the Grand Champion finale) and once when Sinnoh's is.
export default function GrandChampion({ player, region = "hoenn", onClose }) {
  const grand = region === "hoenn";
  const gotBonus = grand && !!player?.grandChampionAt;
  const regions = grand ? REGIONS : [...REGIONS, region].filter((r) => championBeaten(player, r));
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
    <div className="modal-backdrop region-unlock-backdrop step-0 grand-champion-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <SwipePage back={onClose} className="panel modal region-unlock grand-champion" role="dialog" aria-modal="true" aria-labelledby="grand-title">
        <div className="confetti" aria-hidden="true">{confetti}</div>
        <div className="region-rays" aria-hidden="true" />
        <div className="region-professors">
          <img className="oak-portrait region-oak" src={`${import.meta.env.BASE_URL}emerald/professor-oak.png`} alt="" width="72" height="72" />
          {region === "sinnoh" && <img className="oak-portrait region-oak" src={`${import.meta.env.BASE_URL}emerald/professor-rowan.png`} alt="" width="72" height="72" />}
        </div>
        <p className="region-kicker">{cap1(region)} complete</p>
        <h2 id="grand-title" className="region-title">Champion of {cap1(region)}!</h2>
        <div className="grand-crowns" data-count={regions.length} aria-label={grand ? "Champion of every region" : "Your Champion crowns"}>
          {regions.map((r, i) => (
            <span key={r} className="grand-crown" style={{ animationDelay: `${0.4 + i * 0.35}s` }}>
              <img className="grand-crown-art" src={`${import.meta.env.BASE_URL}emerald/regions/${r}-circle.png`} alt="" width="64" height="64" />
              <strong>{cap1(r)}</strong>
              <small>Champion</small>
            </span>
          ))}
        </div>
        <p className="grand-title-line">
          <strong>{grand ? "Grand Champion" : "Sinnoh Champion"}</strong>
          <span>{grand ? "You have beaten the Leagues of Kanto, Johto and Hoenn. Professor Oak could not be prouder." : "You have beaten Cynthia. Professor Rowan and Professor Oak raise a cheer, and Barry is already asking for a rematch."}</span>
        </p>
        <ul className="grand-rewards">
          <li>Champion prizes: {CHAMPION_BONUS.master} Master Ball, {CHAMPION_BONUS.ultra} Ultra Balls, {CHAMPION_BONUS.tickets} tickets and a legendary egg</li>
          {gotBonus && (
            <li>
              Grand Champion bonus: {GRAND_CHAMPION_BONUS.research.toLocaleString()} research points, a legendary shiny egg, and the Shiny Incubator
            </li>
          )}
          {!grand && <li>{player?.championCharmSource === "legacy-hoenn" ? "Champion Shiny Charm already earned" : "Sinnoh Champion prize: Shiny Charm"}</li>}
          {grand ? <li>"Grand Champion" title on your Trainer ID</li> : <li>Sinnoh's post-game places and Barry's last battle are open</li>}
        </ul>
        <button type="button" className="btn primary region-cta" onClick={onClose} autoFocus>
          Continue
        </button>
      </SwipePage>
    </div>
  );
}
