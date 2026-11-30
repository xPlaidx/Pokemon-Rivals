// Builds animations for the moves Emerald has no script for (Gen 4 moves, plus the
// Gen 1-3 moves no Kanto Pokémon learns), writing src/move-animation-gen4.json.
//
//   node scripts/build-gen4-move-animations.mjs [path-to-pokeplatinum]
//
// Emerald scripts do not exist for these moves, and Platinum draws its effects with
// binary particle systems this app cannot play. So each entry is COMPOSED:
//   * timing and structure come from the move's Platinum script (res/moves/<move>/anim.s):
//     when the effect starts, when it lands, how many hits, shakes, background fades,
//     Pokémon movements (see lib-platinum-anim.mjs);
//   * the sprites are Emerald's own sheets, picked per element/motif by THEMES below
//     and per move by RECIPES. Where Platinum's particle art differs, that is a guess.
// The output uses the same step format as move-animation-data.json, so it is played
// by move-animation-player.js unchanged.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Dex } from "@pkmn/sim";
import { catalog } from "../shared/game-data.js";
import { parsePlatinumAnim } from "./lib-platinum-anim.mjs";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const root = process.argv[2] || "/tmp/plat/pokeplatinum";
const emerald = JSON.parse(readFileSync(here("../src/move-animation-data.json"), "utf8"));
const atlas = JSON.parse(readFileSync(here("../public/emerald/battle/anims/atlas.json"), "utf8"));
const hasSheet = (s) => !!atlas.frames[`${s}:0`];

// The frame animation (a) each sheet is normally played with in the Emerald scripts.
const defaultAnim = {};
{
  const seen = {};
  for (const e of Object.values(emerald.moves))
    for (const s of e.steps) if (s.s && s.a !== undefined) ((seen[s.s] ||= {})[s.a] = (seen[s.s][s.a] || 0) + 1);
  for (const [sheet, c] of Object.entries(seen)) defaultAnim[sheet] = +Object.entries(c).sort((a, b) => b[1] - a[1])[0][0];
}

// ---------------------------------------------------------------- themes
// A spec is [sheet, options]. Modes: pop (stay in place), burst (fly outward from
// the centre), scatter (stay at random spots), converge (fly in to the Pokémon), rise,
// fall, orbit, stream (travel from user to target).
const P = (s, o = {}) => [s, o];
const THEMES = {
  normal: {
    charge: P("orbs_16x16", { mode: "converge", n: 5, l: 12 }),
    travel: P("orbs_16x16", { mode: "stream", n: 1, l: 14 }),
    impact: P("impact_32x32", { mode: "pop", n: 1, l: 8, k: 0 }),
    ambient: P("sparkle_3_16x16", { mode: "scatter", n: 8, l: 18 }),
    tint: [248, 248, 248],
  },
  fire: {
    charge: P("small_ember_32x32", { mode: "converge", n: 5, l: 14 }),
    travel: P("small_ember_32x32", { mode: "stream", n: 3, gap: 2, l: 14 }),
    impact: P("fire_32x32", { mode: "scatter", n: 3, gap: 2, l: 16 }),
    ambient: P("small_ember_32x32", { mode: "rise", n: 6, l: 24 }),
    tint: [248, 96, 32],
  },
  water: {
    charge: P("water_orb_16x16", { mode: "converge", n: 5, l: 12 }),
    travel: P("water_orb_16x16", { mode: "stream", n: 3, gap: 2, l: 14 }),
    impact: P("water_impact_32x32", { mode: "pop", n: 2, gap: 4, l: 10, k: 0 }),
    ambient: P("small_bubbles_16x16", { mode: "rise", n: 6, l: 26 }),
    tint: [64, 128, 248],
  },
  electric: {
    charge: P("electric_orbs_8x8", { mode: "converge", n: 6, l: 12 }),
    travel: P("spark_2_16x16", { mode: "stream", n: 3, gap: 2, l: 12 }),
    impact: P("electricity_32x32", { mode: "scatter", n: 3, gap: 3, l: 14 }),
    ambient: P("spark_2_16x16", { mode: "scatter", n: 8, l: 14 }),
    tint: [248, 232, 48],
  },
  grass: {
    charge: P("green_sparkle_16x16", { mode: "converge", n: 5, l: 12 }),
    travel: P("leaf_16x16", { mode: "stream", n: 4, gap: 2, l: 16, spread: 10 }),
    impact: P("leaf_16x16", { mode: "burst", n: 6, l: 16, r: 22 }),
    ambient: P("leaf_16x16", { mode: "fall", n: 8, l: 26 }),
    tint: [72, 200, 72],
  },
  ice: {
    charge: P("ice_crystals_16x16", { mode: "converge", n: 5, l: 12 }),
    travel: P("icicle_spear_32x32", { mode: "stream", n: 1, l: 12 }),
    impact: P("ice_chunk_32x32", { mode: "burst", n: 5, l: 16, r: 20 }),
    ambient: P("hail_16x16", { mode: "fall", n: 8, l: 24 }),
    tint: [160, 224, 248],
  },
  fighting: {
    charge: P("focus_energy_16x32", { mode: "rise", n: 2, l: 18, a: null }),
    travel: P("hands_and_feet_32x32", { mode: "stream", n: 1, l: 10, a: null }),
    impact: P("impact_32x32", { mode: "scatter", n: 3, gap: 4, l: 8, k: 0 }),
    ambient: P("blue_orb_8x8", { mode: "orbit", n: 4, l: 24 }),
    tint: [248, 160, 80],
  },
  poison: {
    charge: P("poison_bubble_16x16", { mode: "converge", n: 5, l: 14 }),
    travel: P("poison_bubble_16x16", { mode: "stream", n: 3, gap: 3, l: 14, arc: 10 }),
    impact: P("poison_bubble_16x16", { mode: "burst", n: 6, l: 16, r: 20 }),
    ambient: P("toxic_bubble_16x32", { mode: "rise", n: 4, gap: 4, l: 22 }),
    tint: [176, 64, 200],
  },
  ground: {
    charge: P("mud_sand_8x8", { mode: "converge", n: 6, l: 14 }),
    travel: P("mud_sand_16x16", { mode: "stream", n: 3, gap: 3, l: 14, arc: 12 }),
    impact: P("flying_dirt_32x16", { mode: "burst", n: 5, l: 16, r: 20 }),
    ambient: P("mud_sand_8x8", { mode: "fall", n: 8, l: 22 }),
    tint: [192, 144, 80],
  },
  flying: {
    charge: P("white_feather_32x32", { mode: "converge", n: 3, l: 14, a: null }),
    travel: P("air_wave_32x16", { mode: "stream", n: 3, gap: 3, l: 14, a: null }),
    impact: P("white_feather_32x32", { mode: "burst", n: 4, l: 18, r: 22, a: null }),
    ambient: P("whirlwind_lines_32x16", { mode: "scatter", n: 6, l: 14 }),
    tint: [200, 224, 248],
  },
  psychic: {
    charge: P("purple_ring_16x32", { mode: "converge", n: 4, gap: 3, l: 14 }),
    travel: P("purple_ring_16x32", { mode: "stream", n: 3, gap: 4, l: 16 }),
    impact: P("sparkle_6_16x16", { mode: "scatter", n: 8, gap: 2, l: 14 }),
    ambient: P("sparkle_4_32x32", { mode: "orbit", n: 4, l: 26 }),
    tint: [248, 112, 200],
    bg: "psychic",
    bgCol: [168, 72, 200],
  },
  bug: {
    charge: P("green_spike_16x16", { mode: "converge", n: 5, l: 12 }),
    travel: P("needle_16x16", { mode: "stream", n: 3, gap: 2, l: 12, spread: 8 }),
    impact: P("needle_16x16", { mode: "burst", n: 6, l: 14, r: 20 }),
    ambient: P("green_spike_16x16", { mode: "scatter", n: 6, l: 16 }),
    tint: [168, 200, 48],
  },
  rock: {
    charge: P("flat_rock_16x16", { mode: "converge", n: 5, l: 14 }),
    travel: P("flat_rock_16x16", { mode: "stream", n: 3, gap: 3, l: 14, arc: 12 }),
    impact: P("rocks_32x32", { mode: "burst", n: 4, l: 18, r: 22 }),
    ambient: P("rocks_32x32", { mode: "fall", n: 4, gap: 4, l: 20 }),
    tint: [184, 160, 56],
  },
  ghost: {
    charge: P("ghostly_spirit_32x32", { mode: "converge", n: 3, gap: 3, l: 16 }),
    travel: P("shadow_ball_32x32", { mode: "stream", n: 1, l: 20, k: 3 }),
    impact: P("ghostly_spirit_32x32", { mode: "burst", n: 4, l: 18, r: 18 }),
    ambient: P("ghostly_spirit_32x32", { mode: "rise", n: 4, gap: 4, l: 24 }),
    tint: [104, 64, 168],
    bg: "ghost",
    bgCol: [56, 24, 88],
  },
  dragon: {
    charge: P("wisp_orb_16x16", { mode: "converge", n: 6, l: 14 }),
    travel: P("wisp_orb_16x16", { mode: "stream", n: 4, gap: 2, l: 14 }),
    impact: P("blue_star_32x32", { mode: "burst", n: 5, l: 16, r: 20 }),
    ambient: P("wisp_orb_16x16", { mode: "orbit", n: 5, l: 26 }),
    tint: [96, 72, 248],
  },
  dark: {
    charge: P("black_ball_8x8", { mode: "converge", n: 6, l: 14 }),
    travel: P("black_ball_2_16x16", { mode: "stream", n: 3, gap: 2, l: 14 }),
    impact: P("black_smoke_32x16", { mode: "burst", n: 4, l: 16, r: 20 }),
    ambient: P("black_ball_8x8", { mode: "scatter", n: 8, l: 18 }),
    tint: [72, 56, 72],
    bg: "dark",
    bgCol: [0, 0, 0],
  },
  steel: {
    charge: P("gray_orb_8x8", { mode: "converge", n: 6, l: 12 }),
    travel: P("gray_orb_8x8", { mode: "stream", n: 5, gap: 2, l: 12 }),
    impact: P("sparkle_4_32x32", { mode: "scatter", n: 3, gap: 3, l: 12 }),
    ambient: P("sparkle_4_32x32", { mode: "scatter", n: 4, gap: 3, l: 14 }),
    tint: [200, 208, 224],
  },
  heal: {
    charge: P("sparkle_3_16x16", { mode: "converge", n: 6, l: 14 }),
    travel: P("green_sparkle_16x16", { mode: "stream", n: 3, l: 14 }),
    impact: P("green_sparkle_16x16", { mode: "scatter", n: 6, l: 14 }),
    ambient: P("green_sparkle_16x16", { mode: "rise", n: 8, gap: 3, l: 26 }),
    tint: [120, 248, 120],
  },
};

// ---------------------------------------------------------------- recipes
// move id: [theme, options]. Options:
//   contact  the user runs up to the target (default: the move's contact flag)
//   o        per-role sprite overrides {charge, travel, impact, ambient} (a spec, or null for none)
//   hits     most hits (the arena replays the animation once per hit; the animation is one hit)
//   flash    colour the user glows while charging
//   dash     the user vanishes and reappears (a rush move)
const R = (theme, opts = {}) => [theme, opts];
const RECIPES = {
  // ---- Gen 1-3 moves no Kanto Pokémon learn
  struggle: R("normal", { contact: true }),
  sketch: R("psychic", { o: { impact: P("sparkle_4_32x32", { mode: "scatter", n: 4, gap: 4, l: 14 }) } }),
  triplekick: R("fighting", { contact: true, hits: 3, o: { impact: P("impact_32x32", { mode: "pop", l: 8, k: 0 }) } }),
  spiderweb: R("bug", { o: { ambient: P("string_64x32", { mode: "pop", n: 1, l: 36 }) } }),
  aeroblast: R("flying", { o: { travel: P("air_wave_32x16", { mode: "stream", n: 6, gap: 2, l: 18, spread: 10 }), impact: P("gust_32x64", { mode: "pop", n: 1, l: 18 }) } }),
  cottonspore: R("grass", { o: { ambient: P("spore_16x16", { mode: "scatter", n: 10, gap: 2, l: 20 }) } }),
  milkdrink: R("heal", { o: { ambient: P("sparkle_3_16x16", { mode: "rise", n: 8, gap: 3, l: 26 }) } }),
  sacredfire: R("fire", { o: { travel: P("fire_32x32", { mode: "stream", n: 1, l: 24 }), impact: P("fire_32x32", { mode: "scatter", n: 5, gap: 3, l: 18 }) } }),
  whirlpool: R("water", { o: { ambient: P("water_orb_16x16", { mode: "orbit", n: 8, gap: 2, l: 30 }), impact: P("splash_64x64", { mode: "pop", n: 1, l: 14 }) } }),
  magiccoat: R("psychic", { o: { ambient: P("protect_64x64", { mode: "pop", n: 1, l: 30 }) } }),
  eruption: R("fire", { sky: true, o: { ambient: P("fire_plume_32x32", { mode: "scatter", n: 6, gap: 4, l: 22 }), impact: P("fire_plume_32x32", { mode: "scatter", n: 6, gap: 3, l: 22 }) } }),
  armthrust: R("fighting", { contact: true, hits: 5 }),
  tailglow: R("bug", { flash: [248, 232, 88], o: { ambient: P("sparkle_6_16x16", { mode: "rise", n: 8, gap: 2, l: 24 }) } }),
  lusterpurge: R("psychic", { o: { impact: P("round_white_halo_64x64", { mode: "pop", n: 1, l: 22 }) } }),
  mistball: R("psychic", { o: { travel: P("orbs_16x16", { mode: "stream", n: 1, l: 14, k: 22 }), impact: P("round_white_halo_64x64", { mode: "pop", n: 1, l: 16 }) } }),
  blazekick: R("fire", { contact: true, o: { impact: P("fire_32x32", { mode: "scatter", n: 3, gap: 2, l: 14 }) } }),
  needlearm: R("grass", { contact: true, o: { impact: P("needle_16x16", { mode: "burst", n: 6, l: 14, r: 22 }) } }),
  slackoff: R("heal", { o: { ambient: P("sparkle_3_16x16", { mode: "rise", n: 6, gap: 4, l: 24 }) } }),
  weatherball: R("normal", { o: { travel: P("orbs_16x16", { mode: "stream", n: 1, l: 18, k: 22 }), impact: P("impact_32x32", { mode: "pop", n: 2, gap: 4, l: 8, k: 0 }) } }),
  waterspout: R("water", { o: { ambient: P("rain_drops_16x32", { mode: "fall", n: 10, gap: 2, l: 18 }), impact: P("splash_64x64", { mode: "pop", n: 2, gap: 6, l: 14 }) } }),
  muddywater: R("ground", { o: { travel: P("mud_sand_16x16", { mode: "stream", n: 6, gap: 2, l: 16, spread: 12 }), impact: P("water_impact_32x32", { mode: "pop", n: 3, gap: 3, l: 10, k: 0 }) } }),
  irondefense: R("steel", { flash: [200, 208, 224], o: { ambient: P("sparkle_4_32x32", { mode: "scatter", n: 5, gap: 3, l: 14 }) } }),
  poisontail: R("poison", { contact: true, o: { impact: P("whip_hit_32x32", { mode: "pop", n: 1, l: 8 }) } }),
  volttackle: R("electric", { contact: true, dash: true, flash: [248, 232, 48], o: { ambient: P("electricity_32x32", { mode: "scatter", n: 6, gap: 3, l: 14 }), impact: P("shock_3_32x32", { mode: "pop", n: 2, gap: 4, l: 16 }) } }),
  leafblade: R("grass", { contact: true, o: { impact: P("slash_32x32", { mode: "pop", n: 2, gap: 5, l: 10 }) } }),
  doomdesire: R("steel", { sky: true, o: { ambient: P("sunlight_32x32", { mode: "fall", n: 5, gap: 5, l: 18 }), impact: P("explosion_32x32", { mode: "pop", n: 2, gap: 5, l: 14 }) } }),
  psychoboost: R("psychic", { o: { travel: P("purple_ring_16x32", { mode: "stream", n: 5, gap: 3, l: 18 }), impact: P("spiral_64x64", { mode: "pop", n: 1, l: 24 }) } }),
  // ---- Gen 4
  roost: R("flying", { o: { ambient: P("white_feather_32x32", { mode: "fall", n: 6, gap: 4, l: 26, a: null }) } }),
  gravity: R("psychic", { o: { ambient: P("gray_orb_8x8", { mode: "fall", n: 12, gap: 2, l: 18 }) } }),
  miracleeye: R("psychic", { o: { ambient: P("opening_eye_32x32", { mode: "pop", n: 1, l: 28 }), impact: P("sparkle_6_16x16", { mode: "scatter", n: 6, l: 14 }) } }),
  wakeupslap: R("fighting", { contact: true, o: { impact: P("whip_hit_32x32", { mode: "pop", n: 2, gap: 5, l: 8 }) } }),
  hammerarm: R("fighting", { contact: true, o: { impact: P("slam_hit_32x32", { mode: "pop", n: 1, l: 12 }) } }),
  gyroball: R("steel", { contact: true, o: { impact: P("impact_32x32", { mode: "pop", n: 1, l: 8, k: 0 }) } }),
  healingwish: R("heal", { flash: [248, 248, 200], o: { ambient: P("circle_of_light_64x64", { mode: "pop", n: 1, l: 30 }) } }),
  brine: R("water", { o: { travel: P("water_orb_16x16", { mode: "stream", n: 2, gap: 3, l: 14, arc: 14 }) } }),
  naturalgift: R("normal", { o: { travel: P("red_orb_16x16", { mode: "stream", n: 1, l: 16, arc: 16 }) } }),
  feint: R("normal", { contact: true, o: { impact: P("slash_32x32", { mode: "pop", n: 1, l: 10 }) } }),
  pluck: R("flying", { contact: true, o: { impact: P("impact_32x32", { mode: "pop", n: 2, gap: 4, l: 8, k: 0 }) } }),
  tailwind: R("flying", { o: { ambient: P("whirlwind_lines_32x16", { mode: "scatter", n: 10, gap: 2, l: 14 }) } }),
  acupressure: R("heal", { flash: [248, 160, 200], o: { ambient: P("sparkle_6_16x16", { mode: "rise", n: 6, gap: 3, l: 20 }) } }),
  metalburst: R("steel", { o: { impact: P("explosion_32x32", { mode: "pop", n: 1, l: 14 }) } }),
  uturn: R("bug", { contact: true, dash: true }),
  closecombat: R("fighting", { contact: true, o: { impact: P("impact_32x32", { mode: "scatter", n: 6, gap: 3, l: 8, k: 0 }) } }),
  payback: R("dark", { contact: true }),
  assurance: R("dark", { contact: true }),
  embargo: R("dark", { o: { ambient: P("x_sign_64x64", { mode: "pop", n: 1, l: 24 }) } }),
  fling: R("dark", { o: { travel: P("flat_rock_16x16", { mode: "stream", n: 1, l: 16, arc: 22, spin: 1 }) } }),
  psychoshift: R("psychic"),
  trumpcard: R("normal", { contact: true, o: { impact: P("sparkle_4_32x32", { mode: "scatter", n: 4, gap: 3, l: 12 }) } }),
  healblock: R("psychic", { o: { ambient: P("thin_ring_64x64", { mode: "pop", n: 2, gap: 8, l: 20 }) } }),
  wringout: R("normal", { contact: true, o: { impact: P("clamp_64x64", { mode: "pop", n: 1, l: 30 }) } }),
  powertrick: R("psychic", { flash: [248, 112, 200] }),
  gastroacid: R("poison"),
  luckychant: R("normal", { o: { ambient: P("sparkle_3_16x16", { mode: "rise", n: 10, gap: 2, l: 24 }) } }),
  mefirst: R("normal", { o: { ambient: P("finger_32x32", { mode: "pop", n: 1, l: 24 }) } }),
  copycat: R("normal", { o: { ambient: P("sparkle_4_32x32", { mode: "scatter", n: 4, gap: 4, l: 16 }) } }),
  powerswap: R("psychic", { swap: true }),
  guardswap: R("psychic", { swap: true }),
  heartswap: R("psychic", { swap: true, o: { travel: P("pink_heart_16x16", { mode: "stream", n: 1, l: 18, arc: 10 }) } }),
  punishment: R("dark", { contact: true }),
  lastresort: R("normal", { contact: true, o: { impact: P("slam_hit_32x32", { mode: "pop", n: 1, l: 12 }) } }),
  worryseed: R("grass", { o: { travel: P("seed_16x16", { mode: "stream", n: 1, l: 16, arc: 14 }), impact: P("anger_16x16", { mode: "pop", n: 1, l: 18 }) } }),
  suckerpunch: R("dark", { contact: true }),
  toxicspikes: R("poison", { o: { travel: P("spikes_16x16", { mode: "stream", n: 3, gap: 3, l: 14, arc: 16 }), impact: P("poison_bubble_16x16", { mode: "scatter", n: 4, gap: 2, l: 16 }) } }),
  aquaring: R("water", { o: { ambient: P("water_orb_16x16", { mode: "orbit", n: 6, gap: 3, l: 28 }) } }),
  magnetrise: R("electric", { lift: true, o: { ambient: P("electric_orbs_8x8", { mode: "orbit", n: 6, gap: 3, l: 26 }) } }),
  flareblitz: R("fire", { contact: true, dash: true, flash: [248, 96, 32], o: { ambient: P("fire_32x32", { mode: "scatter", n: 6, gap: 3, l: 16 }), impact: P("fire_32x32", { mode: "scatter", n: 4, gap: 2, l: 16 }) } }),
  forcepalm: R("fighting", { contact: true, o: { impact: P("thin_ring_64x64", { mode: "pop", n: 2, gap: 6, l: 14 }) } }),
  aurasphere: R("fighting", { o: { travel: P("orbs_16x16", { mode: "stream", n: 1, l: 24, k: 22 }), impact: P("blue_star_32x32", { mode: "burst", n: 6, l: 16, r: 22 }) } }),
  rockpolish: R("rock", { flash: [248, 232, 160], o: { ambient: P("sparkle_4_32x32", { mode: "scatter", n: 6, gap: 3, l: 14 }) } }),
  poisonjab: R("poison", { contact: true }),
  darkpulse: R("dark", { o: { travel: P("black_ball_2_16x16", { mode: "stream", n: 8, gap: 2, l: 18, spread: 6 }) } }),
  nightslash: R("dark", { contact: true, o: { impact: P("slash_2_32x32", { mode: "pop", n: 2, gap: 5, l: 10 }) } }),
  aquatail: R("water", { contact: true, o: { impact: P("water_impact_32x32", { mode: "pop", n: 2, gap: 4, l: 10, k: 0 }) } }),
  seedbomb: R("grass", { o: { travel: P("seed_16x16", { mode: "stream", n: 5, gap: 2, l: 14, arc: 10, spread: 8 }), impact: P("explosion_32x32", { mode: "pop", n: 1, l: 12 }) } }),
  airslash: R("flying", { o: { travel: P("cut_32x32", { mode: "stream", n: 3, gap: 3, l: 14, spread: 8 }) } }),
  xscissor: R("bug", { contact: true, o: { impact: P("slash_32x32", { mode: "pop", n: 2, gap: 4, l: 10 }) } }),
  bugbuzz: R("bug", { o: { travel: P("music_notes_16x16", { mode: "stream", n: 5, gap: 3, l: 16, spread: 10 }) } }),
  dragonpulse: R("dragon", { o: { travel: P("wisp_orb_16x16", { mode: "stream", n: 7, gap: 2, l: 16, spread: 6 }) } }),
  dragonrush: R("dragon", { contact: true, dash: true, o: { impact: P("blue_star_32x32", { mode: "burst", n: 5, l: 14, r: 20 }) } }),
  powergem: R("rock", { o: { travel: P("sparkle_4_32x32", { mode: "stream", n: 5, gap: 2, l: 18, spread: 8 }) } }),
  drainpunch: R("fighting", { contact: true, o: { impact: P("impact_32x32", { mode: "pop", n: 1, l: 8, k: 0 }) } }),
  vacuumwave: R("fighting", { o: { travel: P("air_wave_2_32x16", { mode: "stream", n: 3, gap: 3, l: 12 }) } }),
  focusblast: R("fighting", { o: { travel: P("orbs_16x16", { mode: "stream", n: 1, l: 26, k: 22 }), impact: P("explosion_32x32", { mode: "pop", n: 1, l: 14 }) } }),
  energyball: R("grass", { o: { travel: P("green_sparkle_16x16", { mode: "stream", n: 1, l: 22, k: 22 }), impact: P("green_sparkle_16x16", { mode: "burst", n: 8, l: 16, r: 22 }) } }),
  bravebird: R("flying", { contact: true, dash: true, flash: [200, 224, 248], o: { ambient: P("air_wave_32x16", { mode: "scatter", n: 6, gap: 3, l: 12, a: null }) } }),
  earthpower: R("ground", { sky: true, o: { ambient: P("dirt_mound_32x16", { mode: "scatter", n: 5, gap: 4, l: 18 }), impact: P("rocks_32x32", { mode: "burst", n: 4, l: 18, r: 20 }) } }),
  switcheroo: R("dark", { swap: true }),
  gigaimpact: R("normal", { contact: true, dash: true, flash: [248, 248, 248], o: { impact: P("slam_hit_32x32", { mode: "pop", n: 2, gap: 4, l: 12 }) } }),
  nastyplot: R("dark", { flash: [96, 40, 120], o: { ambient: P("black_ball_8x8", { mode: "orbit", n: 6, gap: 2, l: 26 }) } }),
  bulletpunch: R("steel", { contact: true }),
  avalanche: R("ice", { sky: true, o: { ambient: P("ice_chunk_32x32", { mode: "fall", n: 4, gap: 5, l: 16 }), impact: P("ice_chunk_32x32", { mode: "burst", n: 5, l: 16, r: 22 }) } }),
  iceshard: R("ice", { o: { travel: P("ice_crystals_16x16", { mode: "stream", n: 3, gap: 2, l: 10 }) } }),
  shadowclaw: R("ghost", { contact: true, o: { impact: P("purple_scratch_32x32", { mode: "pop", n: 2, gap: 5, l: 10 }) } }),
  thunderfang: R("electric", { contact: true, o: { impact: P("fang_attack_32x32", { mode: "pop", n: 1, l: 14 }) } }),
  icefang: R("ice", { contact: true, o: { impact: P("fang_attack_32x32", { mode: "pop", n: 1, l: 14 }) } }),
  firefang: R("fire", { contact: true, o: { impact: P("fang_attack_32x32", { mode: "pop", n: 1, l: 14 }) } }),
  shadowsneak: R("ghost", { contact: true, vanishUser: true, o: { impact: P("purple_scratch_32x32", { mode: "pop", n: 1, l: 10 }) } }),
  mudbomb: R("ground", { o: { travel: P("mud_sand_16x16", { mode: "stream", n: 1, l: 18, arc: 18 }) } }),
  psychocut: R("psychic", { o: { travel: P("cut_32x32", { mode: "stream", n: 3, gap: 3, l: 14, spread: 6 }) } }),
  zenheadbutt: R("psychic", { contact: true, o: { impact: P("impact_32x32", { mode: "pop", n: 1, l: 8, k: 0 }) } }),
  mirrorshot: R("steel", { o: { travel: P("sparkle_4_32x32", { mode: "stream", n: 4, gap: 3, l: 16 }) } }),
  flashcannon: R("steel", { flash: [248, 248, 248], o: { travel: P("sparkle_4_32x32", { mode: "stream", n: 8, gap: 2, l: 14, spread: 6 }), impact: P("explosion_32x32", { mode: "pop", n: 1, l: 14 }) } }),
  rockclimb: R("normal", { contact: true, dash: true, o: { impact: P("impact_32x32", { mode: "pop", n: 2, gap: 4, l: 8, k: 0 }) } }),
  defog: R("flying", { o: { ambient: P("whirlwind_lines_32x16", { mode: "scatter", n: 10, gap: 2, l: 14 }) } }),
  trickroom: R("psychic", { o: { ambient: P("spiral_64x64", { mode: "pop", n: 1, l: 40 }) } }),
  dracometeor: R("dragon", { sky: true, o: { ambient: P("meteor_64x64", { mode: "fall", n: 4, gap: 6, l: 14 }), impact: P("explosion_32x32", { mode: "pop", n: 3, gap: 8, l: 14 }) } }),
  discharge: R("electric", { o: { impact: P("electricity_32x32", { mode: "scatter", n: 6, gap: 2, l: 14 }), ambient: P("spark_2_16x16", { mode: "scatter", n: 10, gap: 2, l: 14 }) } }),
  lavaplume: R("fire", { o: { impact: P("fire_plume_32x32", { mode: "scatter", n: 4, gap: 3, l: 20 }) } }),
  leafstorm: R("grass", { o: { travel: P("razor_leaf_32x16", { mode: "stream", n: 8, gap: 2, l: 16, spread: 12 }) } }),
  powerwhip: R("grass", { contact: true, o: { impact: P("whip_hit_32x32", { mode: "pop", n: 2, gap: 5, l: 8 }) } }),
  rockwrecker: R("rock", { o: { travel: P("rocks_32x32", { mode: "stream", n: 1, l: 18 }), impact: P("rocks_32x32", { mode: "burst", n: 6, l: 20, r: 26 }) } }),
  crosspoison: R("poison", { contact: true, o: { impact: P("slash_32x32", { mode: "pop", n: 2, gap: 4, l: 10 }) } }),
  gunkshot: R("poison", { o: { travel: P("poison_bubble_16x16", { mode: "stream", n: 1, l: 20, k: 22 }), impact: P("purple_gas_cloud_32x16", { mode: "burst", n: 5, l: 18, r: 20 }) } }),
  ironhead: R("steel", { contact: true, o: { impact: P("impact_32x32", { mode: "pop", n: 1, l: 8, k: 0 }) } }),
  magnetbomb: R("steel", { o: { travel: P("gray_orb_8x8", { mode: "stream", n: 3, gap: 4, l: 14, arc: 8 }), impact: P("explosion_32x32", { mode: "pop", n: 1, l: 12 }) } }),
  stoneedge: R("rock", { sky: true, o: { ambient: P("rocks_32x32", { mode: "scatter", n: 5, gap: 2, l: 16 }), impact: P("rocks_32x32", { mode: "burst", n: 5, l: 18, r: 22 }) } }),
  captivate: R("normal", { o: { ambient: P("pink_heart_16x16", { mode: "rise", n: 6, gap: 3, l: 22 }) } }),
  stealthrock: R("rock", { o: { travel: P("flat_rock_16x16", { mode: "stream", n: 5, gap: 3, l: 12, arc: 18 }), impact: P("rocks_32x32", { mode: "scatter", n: 3, gap: 4, l: 14 }) } }),
  grassknot: R("grass", { contact: true, o: { impact: P("roots_32x32", { mode: "pop", n: 1, l: 24 }) } }),
  chatter: R("flying", { o: { travel: P("music_notes_16x16", { mode: "stream", n: 6, gap: 3, l: 16, spread: 10 }) } }),
  judgment: R("normal", { sky: true, o: { ambient: P("sunlight_32x32", { mode: "fall", n: 6, gap: 4, l: 14 }), impact: P("explosion_32x32", { mode: "pop", n: 3, gap: 6, l: 14 }) } }),
  bugbite: R("bug", { contact: true, o: { impact: P("sharp_teeth_64x64", { mode: "pop", n: 1, l: 14, k: 14 }) } }),
  chargebeam: R("electric", { o: { travel: P("spark_2_16x16", { mode: "stream", n: 8, gap: 2, l: 14, spread: 6 }) } }),
  woodhammer: R("grass", { contact: true, o: { impact: P("slam_hit_32x32", { mode: "pop", n: 1, l: 12 }) } }),
  aquajet: R("water", { contact: true, dash: true }),
  attackorder: R("bug", { o: { travel: P("needle_16x16", { mode: "stream", n: 6, gap: 2, l: 14, spread: 10 }) } }),
  defendorder: R("bug", { flash: [168, 200, 48], o: { ambient: P("green_sparkle_16x16", { mode: "scatter", n: 8, gap: 2, l: 18 }) } }),
  healorder: R("heal", { o: { ambient: P("green_sparkle_16x16", { mode: "rise", n: 8, gap: 3, l: 26 }) } }),
  headsmash: R("rock", { contact: true, dash: true, o: { impact: P("rocks_32x32", { mode: "burst", n: 5, l: 18, r: 22 }) } }),
  doublehit: R("normal", { contact: true, hits: 2 }),
  roaroftime: R("dragon", { o: { travel: P("blue_ring_16x32", { mode: "stream", n: 6, gap: 3, l: 20 }), impact: P("blue_star_32x32", { mode: "burst", n: 8, l: 20, r: 26 }) } }),
  spacialrend: R("dragon", { o: { travel: P("cut_32x32", { mode: "stream", n: 4, gap: 4, l: 16, spread: 10 }), impact: P("cross_impact_32x32", { mode: "pop", n: 1, l: 18 }) } }),
  lunardance: R("heal", { flash: [160, 200, 248], o: { ambient: P("moon_64x64", { mode: "pop", n: 1, l: 36 }) } }),
  crushgrip: R("normal", { contact: true, o: { impact: P("clamp_64x64", { mode: "pop", n: 1, l: 30 }) } }),
  magmastorm: R("fire", { o: { ambient: P("fire_32x32", { mode: "orbit", n: 8, gap: 3, l: 40 }) } }),
  darkvoid: R("dark", { o: { ambient: P("round_shadow_64x64", { mode: "pop", n: 1, l: 36 }) } }),
  seedflare: R("grass", { o: { travel: P("green_sparkle_16x16", { mode: "stream", n: 1, l: 26, k: 22 }), impact: P("round_white_halo_64x64", { mode: "pop", n: 1, l: 18 }) } }),
  ominouswind: R("ghost", { o: { impact: P("whirlwind_lines_32x16", { mode: "scatter", n: 6, gap: 3, l: 16 }) } }),
  shadowforce: R("ghost", { contact: true, vanish: true, o: { impact: P("purple_scratch_32x32", { mode: "pop", n: 2, gap: 5, l: 10 }) } }),
  bide: R("normal", { contact: true, charge: true }),
};

// ---------------------------------------------------------------- building
const hash = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);
const seeded = (id) => {
  let x = hash(id) || 1;
  return () => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296);
};
const r1 = (n) => Math.round(n * 100) / 100;
const FRAME = 1000 / 59.7275;
const ms = (frames) => Math.round(frames * FRAME);

function expand(spec, { t, who, rnd, move, rev = false }) {
  const [sheet, o] = spec;
  if (!hasSheet(sheet)) throw new Error(`missing sheet ${sheet}`);
  const out = [];
  const n = Math.min(o.n ?? 1, 10);
  const gap = o.gap ?? (o.mode === "pop" ? 4 : 2);
  const l = o.l ?? 14;
  for (let i = 0; i < n; i++) {
    const at = t + i * gap;
    const step = { t: at, s: sheet, l };
    const a = o.a === null ? undefined : (o.a ?? defaultAnim[sheet]);
    if (a !== undefined) step.a = a;
    if (o.k !== undefined && o.k !== null) step.k = o.k;
    const jx = (rnd() - 0.5) * 2,
      jy = (rnd() - 0.5) * 2;
    switch (o.mode) {
      case "pop":
        step.p = [who, r1(jx * 4 * (n > 1 ? 1 : 0)), r1(jy * 4 * (n > 1 ? 1 : 0))];
        break;
      case "scatter":
        step.p = [who, r1(jx * 24), r1(jy * 20)];
        break;
      case "burst": {
        const ang = (i / n) * Math.PI * 2 + rnd();
        const r = o.r ?? 20;
        step.p = [who, 0, 0];
        step.q = [who, r1(Math.cos(ang) * r), r1(Math.sin(ang) * r * 0.8)];
        step.d = l;
        break;
      }
      case "converge": {
        const ang = (i / n) * Math.PI * 2 + rnd();
        const r = o.r ?? 30;
        step.p = [who, r1(Math.cos(ang) * r), r1(Math.sin(ang) * r * 0.8)];
        step.q = [who, 0, 0];
        step.d = l;
        break;
      }
      case "rise":
        step.p = [who, r1(jx * 22), r1(18 + jy * 6)];
        step.v = [0, -0.8];
        step.sx = [2, 1.5, rnd()];
        break;
      case "fall":
        step.p = [who, r1(jx * 28), -70];
        step.q = [who, r1(jx * 28 + jy * 6), r1(jy * 10)];
        step.d = Math.max(6, l - 4);
        break;
      case "orbit":
        step.p = [who, 0, -4];
        step.orb = [26, 26, 1, i / n, 0.4];
        step.l = Math.max(l, 24);
        break;
      case "stream": {
        const from = rev ? 1 : 0,
          to = rev ? 0 : 1;
        const spread = o.spread ?? 0;
        const off = n > 1 ? (i - (n - 1) / 2) * (spread / Math.max(1, n - 1)) * 2 : 0;
        step.p = [from, 0, r1(off)];
        step.q = [to, 0, r1(off * 0.3)];
        step.d = Math.max(5, l);
        step.l = step.d + 2;
        if (o.arc) step.arc = o.arc;
        if (o.spin) step.spin = 1;
        step.nx = undefined;
        break;
      }
    }
    if (o.mode !== "stream" && o.mode !== "burst" && o.mode !== "converge" && o.mode !== "fall" && who === 2) step.p[0] = 2;
    out.push(JSON.parse(JSON.stringify(step)));
  }
  void move;
  return out;
}

const tintCol = (c) => c || [248, 248, 248];
const SELFISH = new Set(["self", "adjacentAllyOrSelf", "allySide", "allyTeam"]);

function build(id, [themeName, opt], T, dexMove, which = "attack") {
  const theme = THEMES[themeName];
  const spec = (role) => (opt.o && role in opt.o ? opt.o[role] : theme[role]);
  const rnd = seeded(id + which);
  const status = dexMove.category === "Status";
  const selfish = SELFISH.has(dexMove.target);
  const fieldwide = ["all", "foeSide"].includes(dexMove.target);
  const contact = opt.contact ?? (!status && !!dexMove.flags.contact);
  const steps = [];
  const prep = which === "prepare";
  let hit = T.hit ?? (status ? null : Math.round(T.total * 0.55));
  if (hit !== null && opt.hits) hit = T.hits[0] ?? hit;
  const cut = opt.hits ? (hit ?? 0) + 14 : Infinity; // multi-hit: one hit only
  const total = Math.max(opt.hits ? cut : T.total, 24);
  const live = (e) => e.t <= cut;

  // Background: Platinum's fades of the backdrop colour.
  for (const f of T.bgFades.filter(live)) {
    if (!f.col) continue;
    steps.push({ t: f.t, c: "pal", sel: 1, f: f.from, to: f.to, col: f.col, d: Math.max(1, f.frames) });
  }
  // Move backdrop where Platinum switches to one of its own.
  if (T.bgSwitch && theme.bg && !prep) {
    const at = Math.max(0, T.bgSwitch.t);
    steps.push({ t: at, c: "bg", img: theme.bg, col: theme.bgCol, al: 1, d: 12 });
    steps.push({ t: Math.max(at + 20, total - 12), c: "bgoff", d: 12 });
  }
  // Pokémon movements.
  const w = (on) => (on === "target" ? 1 : 0);
  const userSlid = [];
  for (const m of T.battlerMoves.filter(live)) {
    if (m.on === "any") continue;
    steps.push({ t: m.t, m: "slide", w: w(m.on), x: m.dx, y: -m.dy, d: Math.max(1, m.frames) });
    userSlid.push(m);
  }
  for (const side of [0, 1]) {
    const mine = userSlid.filter((m) => w(m.on) === side);
    if (!mine.length) continue;
    const last = mine[mine.length - 1];
    const net = mine.reduce((s, m) => s + Math.abs(m.dx) + Math.abs(m.dy), 0);
    if (net) steps.push({ t: last.t + last.frames + 1, m: "home", w: side, d: 4 });
  }
  for (const h of T.hides.filter(live)) {
    if (h.on === "any") continue;
    steps.push({ t: h.t, m: "fade", w: w(h.on), to: h.hide ? 0 : 1, d: 1 });
  }
  for (const s of T.scales.filter(live)) {
    if (s.on === "any") continue;
    for (let c = 0; c < s.cycles; c++)
      steps.push({ t: s.t + c * (s.scale + s.restore + s.hold), m: "scale", w: w(s.on), kx: s.x[1] / 100 || 1, ky: s.y[1] / 100 || 1, d: Math.max(2, s.scale + Math.round(s.hold / 2)) });
  }
  for (const f of T.battlerFades.filter(live)) {
    if (f.on === "any" || !f.col) continue;
    steps.push({ t: f.t, c: "pal", sel: f.on === "target" ? 4 : 2, f: 0, to: Math.min(16, f.alpha), col: f.col, d: Math.max(2, f.step * f.alpha), hold: Math.max(2, f.hold) });
  }
  // Shakes.
  for (const s of T.shakes.filter(live)) {
    if (s.on === "any") continue;
    steps.push({ t: s.t, m: "shake", w: w(s.on), x: Math.max(1, s.x), y: s.y, n: Math.max(2, s.amount * 2), dl: Math.max(0, s.interval - 1) });
  }
  for (const s of T.bgShakes.filter(live))
    steps.push({ t: s.t, c: "quake", ax: s.x ? 0 : 1, amp: Math.max(2, s.x || s.y), d: Math.max(4, s.interval * s.amount) });

  // The user closes in for a contact move unless Platinum already moves it.
  const userMoves = T.battlerMoves.some((m) => m.on === "user");
  if (contact && hit !== null && !userMoves) {
    if (opt.dash) {
      steps.push({ t: Math.max(0, hit - 10), m: "slide", w: 0, x: 40, y: 0, d: 6 });
      steps.push({ t: hit + 6, m: "home", w: 0, d: 8 });
    } else steps.push({ t: Math.max(0, hit - 4), m: "lunge", w: 0, x: 16, d: 4 });
  }
  if (opt.vanishUser && hit !== null) {
    steps.push({ t: Math.max(0, hit - 14), m: "fade", w: 0, to: 0, d: 4 });
    steps.push({ t: hit + 8, m: "fade", w: 0, to: 1, d: 4 });
  }
  if (opt.lift) steps.push({ t: 4, m: "dip", w: 0, y: -10, d: 20 });
  if (opt.flash) steps.push({ t: 0, c: "cycle", sel: 2, n: 4, f: 0, to: 9, col: opt.flash, d: 8 });

  // Emitters → sprites.
  const groups = new Map();
  for (const e of T.emitters.filter(live)) {
    const cls = e.move ? "travel" : e.at === "target" || e.at === "foeSide" ? "impact" : e.at === "user" || e.at === "userSide" ? "charge" : "ambient";
    const key = `${cls}:${Math.round(e.t / 3)}`;
    if (!groups.has(key)) groups.set(key, { cls, t: e.t, e });
  }
  let sprites = 0,
    swapFlip = false;
  const list = [...groups.values()].sort((a, b) => a.t - b.t).slice(0, 14);
  for (const g of list) {
    let { cls } = g;
    const t = g.t + (g.e.move?.delay || 0);
    let who = 1,
      use = cls;
    if (cls === "charge") who = 0;
    // Platinum's free-floating emitters are the move's own effect: on a damaging move they sit on the target
    // (or, well before the hit, on the user as a charge-up); on a status move they sit on its subject.
    if (cls === "ambient" && !status && !selfish && !fieldwide) {
      if (opt.sky) {
        cls = "ambient"; // falls onto the target
      } else if (hit !== null && t < hit - 12) {
        cls = "charge";
        who = 0;
        use = "charge";
      } else {
        cls = "impact";
        use = "impact";
      }
    }
    if (cls === "ambient") {
      // Free-floating particles go on whoever the move is about.
      who = selfish || (status && T.hit === null && !opt.swap) ? 0 : 1;
      if (fieldwide) who = 2;
    }
    if (cls === "impact" && selfish) who = 0;
    if (cls === "travel" && selfish) {
      cls = "ambient";
      who = 0;
      use = "ambient";
    }
    const sp = spec(use) || spec("ambient");
    if (!sp) continue;
    if (cls === "travel" && g.e.move) {
      const s2 = [sp[0], { ...sp[1], l: Math.max(6, Math.min(40, g.e.move.frames || sp[1].l || 14)) }];
      if (g.e.move.curve && !s2[1].arc) s2[1].arc = 10;
      const spr = expand(s2, { t, who, rnd, rev: opt.swap && (swapFlip = !swapFlip) });
      steps.push(...spr);
      sprites += spr.length;
    } else {
      const spr = expand(sp, { t, who: who === 2 ? 2 : who, rnd });
      if (who === 2) for (const s of spr) s.p = [2, 120 + Math.round((rnd() - 0.5) * 200), 20 + Math.round(rnd() * 100)];
      steps.push(...spr);
      sprites += spr.length;
    }
    if (sprites > 70) break;
  }
  // A move with nothing found (rare): a single effect on its subject.
  if (!sprites) {
    const sp = spec(selfish || status ? "ambient" : "impact") || spec("impact");
    steps.push(...expand(sp, { t: Math.round(total * 0.3), who: selfish ? 0 : 1, rnd }));
  }
  // The hit: a colour blink on the target for damaging moves.
  if (!status && hit !== null && !prep) steps.push({ t: hit, c: "blink", sel: 4, n: 1, col: tintCol(theme.tint), y: 9, col2: [0, 0, 0], y2: 0, d: 10 });
  steps.sort((a, b) => a.t - b.t);
  const end = Math.max(total + 8, ...steps.map((s) => s.t + (s.l || s.d || 0)));
  const impactFrames = Math.max(8, hit ?? Math.round(total * 0.55));
  return {
    steps,
    duration: ms(Math.min(end, 220)),
    impact: ms(impactFrames),
    hit,
  };
}

// ---------------------------------------------------------------- main
const ids = Object.keys(catalog.moves).filter((m) => !emerald.moves[m]);
const moves = {};
const notes = [];
for (const id of ids) {
  const recipe = RECIPES[id];
  if (!recipe) throw new Error(`no recipe for ${id}`);
  const dex = Dex.moves.get(id);
  const folder = dex.name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  const T = parsePlatinumAnim(root, folder, recipe[1].vanish || recipe[1].charge ? "L_2" : null);
  if (!T) throw new Error(`no Platinum script for ${id} (${folder})`);
  const built = build(id, recipe, T, dex);
  const status = dex.category === "Status";
  const contact = recipe[1].contact ?? (!status && !!dex.flags.contact);
  const entry = {
    script: null,
    platinum: `res/moves/${folder}/anim.s`,
    kind: status ? "status" : contact ? "contact" : "ranged",
    grade: "composed",
    impact: built.impact,
    duration: built.duration,
    steps: built.steps,
  };
  if (recipe[1].hits) entry.hits = recipe[1].hits;
  if (recipe[1].vanish || recipe[1].charge) {
    const P1 = parsePlatinumAnim(root, folder, "L_1");
    const pre = build(id, [recipe[0], { ...recipe[1], contact: false, o: recipe[1].vanish ? { ambient: P("ghostly_spirit_32x32", { mode: "rise", n: 4, gap: 4, l: 20 }) } : { ambient: P("orbs_16x16", { mode: "converge", n: 5, l: 12 }) } }], P1, { ...dex, category: "Status", target: "self" }, "prepare");
    entry.prepare = { duration: pre.duration, steps: pre.steps };
    if (recipe[1].vanish) entry.vanish = true;
  }
  moves[id] = entry;
}
const gen = {
  source: "Timing and structure: pret/pokeplatinum res/moves/*/anim.s. Sprites: Emerald sheets (composed, not extracted).",
  moves,
};
writeFileSync(here("../src/move-animation-gen4.json"), JSON.stringify(gen) + "\n");
console.log(`${Object.keys(moves).length} moves written`);

// ---------------------------------------------------------------- document
// Most used first: species that learn the move by level plus three per trainer that carries it.
const PRIORITY = "closecombat feint aquaring mudbomb suckerpunch icefang aquajet discharge captivate payback rockpolish zenheadbutt nastyplot whirlpool assurance iceshard irondefense magnetbomb roost nightslash wakeupslap airslash aquatail thunderfang firefang bide gyroball poisonjab brine bugbite worryseed punishment embargo toxicspikes fling doublehit naturalgift gigaimpact lastresort stoneedge".split(" ");
const order = [...PRIORITY, ...Object.keys(moves).filter((m) => !PRIORITY.includes(m)).sort((a, b) => (Dex.moves.get(a).num - Dex.moves.get(b).num))];
const rows = order
  .filter((m) => moves[m])
  .map((m, i) => {
    const e = moves[m];
    const d = Dex.moves.get(m);
    const note = [e.hits ? `plays once per hit (up to ${e.hits})` : "", e.prepare ? "two-turn: first turn has its own animation" : ""].filter(Boolean).join("; ");
    return `| ${i + 1} | ${d.name} | ${d.type} | \`${e.platinum.replace("res/moves/", "").replace("/anim.s", "")}\` | ${e.kind} | ${(e.duration / 1000).toFixed(1)}s | ${note} |`;
  });
writeFileSync(
  here("../MOVE-ANIMATIONS-GEN4.md"),
  `# Gen 4 move animations (composed)

Generated by \`scripts/build-gen4-move-animations.mjs\`. Do not edit by hand: change the
recipes in that script and run \`npm run data:move-animations-gen4\`.

Emerald has no script for these ${rows.length} moves: the Gen 4 moves plus a few Gen 1-3 moves
that no Kanto Pokémon learns (Bide, Sketch, Eruption...). They were a plain hit or a short hop.
Platinum's own animations are binary particle systems (\`.spa\`) that this app cannot play, so
each entry is **composed**, not extracted:

- **Timing and structure are read from Platinum** (\`res/moves/<move>/anim.s\`): when the effect
  starts and lands, how many particle emitters fire and where they sit (user, target, travelling
  between), the target's shakes, background fades and colours, Pokémon slides, hides and scales.
- **The sprites are Emerald's own sheets**, chosen per element and motif (a flame for fire, leaves
  for grass, a ring for psychic...) and per move where it matters. These are art guesses: Platinum's
  particles look different.
- Played by \`move-animation-player.js\` unchanged, from \`src/move-animation-gen4.json\`.

Not reproduced: Platinum's particle art, palette effects beyond a colour blink, move backdrops
other than the existing Emerald ones (ghost, dark and psychic moves reuse those), double-battle
targeting. Multi-hit moves (Triple Kick, Arm Thrust, Double Hit) play a single-hit animation once per hit.
The list is ordered most-used first (species that learn the move, plus trainers that carry it).

| # | Move | Type | Platinum script | Kind | Length | Notes |
|---|------|------|-----------------|------|--------|-------|
${rows.join("\n")}
`,
);
