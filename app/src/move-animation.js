// Move animations follow the pinned Emerald battle_anim_scripts.s: every move a
// Kanto Pokémon can learn in Gen 3 has its own entry in move-animation-data.json
// (built by scripts/build-move-animations.mjs; see MOVE-ANIMATIONS.md), played
// by move-animation-player.js. EFFECT_SIZES are the older single sheets still
// used for the shiny sparkle.
import { entryFor } from "./move-animation-player";
export const EFFECT_SIZES = {
  impact: 32,
  scratch: 32,
  bubble: 16,
  lightning: 32,
  leaf: 16,
  fire: 32,
  ring: 16,
  poison_powder: 8,
  music_notes: 16,
  small_ember: 32,
  water_impact: 32,
  water_droplet: 32,
  seed: 16,
  orbs: 16,
  spore: 16,
  noise_line: 32,
  electricity: 32,
  spark_2: 16,
  whip_hit: 32,
  gold_stars: 16,
};
// The table entry for a move: its cartridge script, timeline, the moment the
// hit lands (impact) and total length, both in milliseconds.
export function moveAnimation(move, damage) {
  return entryFor(move, damage);
}
