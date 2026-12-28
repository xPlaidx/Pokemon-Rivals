import { trainingItemSprite } from "./training-item-art";
import { EV_BERRIES } from "../shared/ev-berries.js";
import React from "react";
import { useSpriteStyle } from "./art";
import { visualItemUrl } from "./visual-assets";
import itemBounds from "./item-sprite-bounds.json";
import "./fitted-item-icons.css";
import { ITEMS } from "../shared/items.js";
import gen4Items from "../shared/data/gen4-items.json" with { type: "json" };
export const itemFiles = {
  machobrace: "macho_brace", silkscarf: "silk_scarf", xaccuracy: "x_accuracy", xspdef: "x_sp_def",
  ...Object.fromEntries(["cheri", "liechi", "ganlon", "salac", "petaya", "apicot", "lansat", "starf", "enigma"].map(id => [`${id}berry`, `${id}_berry`])),
  ...Object.fromEntries(["fast", "friend", "heavy", "level", "love", "lure", "moon"].map(id => [`${id}ball`, `${id}_ball`])),
  ...Object.fromEntries(gen4Items.items.map((e) => [e.id, e.file])),
  ...Object.fromEntries(Object.entries(EV_BERRIES).map(([id, berry]) => [id, berry.file])),
  machbike: "bicycle", // Platinum Bicycle art stands in for Rydel's bikes
  torkoalcoal: "charcoal",
  abilitypill: "zinc", // Existing Emerald bottle art for this Rivals item.
  escaperope: "escape_rope",
  bottlecap: "silver_bottle_cap",
  goldbottlecap: "gold_bottle_cap",
  rustybottlecap: "gold_bottle_cap", // Same silhouette; copper/rust palette applied below.
  naturemint: "nature_mint",
  beautytreat: "pokeblock_case",
  seaincense: "sea_incense",
  laxincense: "lax_incense",
  deepseatooth: "deep_sea_tooth",
  deepseascale: "deep_sea_scale",
  souldew: "soul_dew",
  whiteherb: "white_herb",
  mentalherb: "mental_herb",
  everstone: "everstone",
  destinyknot: "destiny_knot",
  fire_stone: "fire_stone",
  water_stone: "water_stone",
  thunder_stone: "thunder_stone",
  leaf_stone: "leaf_stone",
  moon_stone: "moon_stone",
  potion: "potion",
  superpotion: "super_potion",
  fullheal: "full_heal",
  xattack: "x_attack",
  oranberry: "oran_berry",
  sitrusberry: "sitrus_berry",
  lumberry: "lum_berry",
  fiwapaberry: "fiwapa_berry", // drawn for Rivals in the Emerald berry style (a recolour of Oran with Sitrus's leaf)
  vsseeker: "vs_seeker", // Platinum art; the Emerald-style copy is a 24px scale-down
  charcoal: "charcoal",
  mysticwater: "mystic_water",
  miracleseed: "miracle_seed",
  leftovers: "leftovers",
  rarecandy: "rare_candy",
  ultra: "ultra_ball",
  master: "master_ball",
  basic: "poke_ball",
  great: "great_ball",
  candy: "rare_candy",
  linking_cord: "linking_cord",
  hyperpotion: "hyper_potion",
  xdefend: "x_defend",
  xspeed: "x_speed",
  magnet: "magnet",
  nevermeltice: "never_melt_ice",
  hardstone: "hard_stone",
  softsand: "soft_sand",
  sharpbeak: "sharp_beak",
  silverpowder: "silver_powder",
  blackglasses: "black_glasses",
  blackbelt: "black_belt",
  poisonbarb: "poison_barb",
  spelltag: "spell_tag",
  twistedspoon: "twisted_spoon",
  dragonfang: "dragon_fang",
  metalcoat: "metal_coat",
  shellbell: "shell_bell",
  scopelens: "scope_lens",
  quickclaw: "quick_claw",
  focusband: "focus_band",
  choiceband: "choice_band",
  shinycharm: "shiny_charm",
  freshwater: "fresh_water",
  sodapop: "soda_pop",
  lemonade: "lemonade",
  revive: "revive",
  maxrevive: "max_revive",
  revivalherb: "revival_herb",
  ether: "ether",
  elixir: "elixir",
  maxelixir: "max_elixir",
  sacredash: "sacred_ash",
  centervoucher: "center_voucher",
  ticket: "eon_ticket",
  // Johto items (hidden until Johto opens).
  sun_stone: "sun_stone",
  kingsrock: "kings_rock",
  dragonscale: "dragon_scale",
  upgrade: "up_grade",
  chestoberry: "chesto_berry",
  pechaberry: "pecha_berry",
  rawstberry: "rawst_berry",
  aspearberry: "aspear_berry",
  persimberry: "persim_berry",
  leppaberry: "leppa_berry",
  nugget: "nugget",
  pearl: "pearl",
  bigpearl: "big_pearl",
  stardust: "stardust",
  starpiece: "star_piece",
  heartscale: "heart_scale",
  bigmushroom: "big_mushroom",
  tinymushroom: "tiny_mushroom",
  redshard: "red_shard",
  blueshard: "blue_shard",
  greenshard: "green_shard",
  yellowshard: "yellow_shard",
  moomoomilk: "moomoo_milk",
  smokeball: "smoke_ball",
  safariball: "safari_ball", // run-only: not an item in the Bag
  luckyegg: "lucky_egg",
  amuletcoin: "amulet_coin",
  soothebell: "soothe_bell",
  lightball: "light_ball",
  thickclub: "thick_club",
  stick: "stick",
  luckypunch: "lucky_punch",
  metalpowder: "metal_powder",
};
// TMs use the disc tinted by the move's type; vitamins their own bottles (from pokeemerald).
for (const [id, i] of Object.entries(ITEMS))
  if (i.kind === "tm" || i.kind === "hm")
    itemFiles[id] = `${i.kind}_${i.moveType.toLowerCase().replace("???", "normal")}`;
Object.assign(itemFiles, {
  antidote: "antidote",
  paralyzeheal: "paralyze_heal",
  awakening: "awakening",
  burnheal: "burn_heal",
  iceheal: "ice_heal",
  maxpotion: "max_potion",
  fullrestore: "full_restore",
  maxether: "max_ether",
  ppup: "pp_up",
  ppmax: "pp_max",
  repel: "repel",
  superrepel: "super_repel",
  maxrepel: "max_repel",
  xspecial: "x_special",
  direhit: "dire_hit",
  guardspec: "guard_spec",
  netball: "net_ball",
  diveball: "dive_ball",
  nestball: "nest_ball",
  repeatball: "repeat_ball",
  timerball: "timer_ball",
  luxuryball: "luxury_ball",
  premierball: "premier_ball",
});
Object.assign(itemFiles, {
  hpup: "hp_up",
  protein: "protein",
  iron: "iron",
  calcium: "calcium",
  zinc: "zinc",
  carbos: "carbos",
});
export function ItemIcon({ id, size = 32, fitted = false }) {
  const style = useSpriteStyle();
  const sprite = trainingItemSprite(id, size, fitted);
  if (sprite) return sprite;
  const file = itemFiles[id] || "potion";
  const platinumFile = /^(tm|hm)\d+$/.test(id) ? id : file;
  const src = visualItemUrl(platinumFile, ["basic", "great", "candy", "ticket"].includes(id) ? "items" : "inventory", style, file);
  const key = src.match(/(?:emerald|platinum)\/(?:items|inventory)\/[^/]+\.png$/)?.[0];
  const bounds = fitted && itemBounds[key];
  const img = <img className="item-icon" data-item-id={id} src={src} width={size} height={size} alt=""
    style={id === "rustybottlecap" ? {...(bounds ? itemIconGeometry(bounds, size) : {}), filter: "hue-rotate(-24deg) saturate(.8) brightness(.72)"} : bounds ? itemIconGeometry(bounds, size) : undefined} />;
  if (!fitted) return img;
  // The slot never changes size when the PNG arrives. Position the visible
  // pixels, not the source canvas (Platinum often pads on the right/bottom).
  return <span className="fitted-item-icon" style={{ width: size, height: size }}>{img}</span>;
}

function itemIconGeometry([width, height, left, top, right, bottom], size) {
  const scale = Math.min(2.5, size * .84 / Math.max(right - left, bottom - top));
  return {
    width: width * scale,
    height: height * scale,
    left: (size - (left + right) * scale) / 2,
    top: (size - (top + bottom) * scale) / 2,
  };
}
