// The sprite and name of every ball the game can throw, in one place: the catch animation (Arena.jsx) and the battle text use
// it, so a Timer Ball is drawn and named as a Timer Ball and never falls back to the Poké Ball. `dir` is the Emerald art folder the
// picture lives in (the Poké and Great Ball art is in items/, every other ball in inventory/; the Gen 4 style swaps in Platinum's).
import { SPECIAL_BALLS } from "./balls.js";

export const BALL_ART = {
  basic: { name: "Poké Ball", file: "poke_ball", dir: "items" },
  great: { name: "Great Ball", file: "great_ball", dir: "items" },
  ultra: { name: "Ultra Ball", file: "ultra_ball", dir: "inventory" },
  master: { name: "Master Ball", file: "master_ball", dir: "inventory" },
  // Safari Balls exist only inside a Safari run (see safari.js).
  safariball: { name: "Safari Ball", file: "safari_ball", dir: "inventory" },
  ...Object.fromEntries(
    Object.entries(SPECIAL_BALLS).map(([id, b]) => [id, { name: b.name, file: id.replace(/ball$/, "_ball"), dir: "inventory" }]),
  ),
};
export const ballArt = (id) => BALL_ART[id] || BALL_ART.basic;
export const ballTextureKey = (id) => `ball-${BALL_ART[id] ? id : "basic"}`;
// "Ash threw a Timer Ball!" / "Ash threw an Ultra Ball!"
export const ballThrowText = (trainer, id) => {
  const name = ballArt(id).name;
  return `${trainer || "Trainer"} threw ${/^[AEIOU]/.test(name) ? "an" : "a"} ${name}!`;
};
