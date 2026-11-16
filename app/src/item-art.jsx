import React from "react";
import { ITEMS } from "../shared/items.js";
export const itemFiles = {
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
  moomoomilk: "moomoo_milk",
  revive: "revive",
  maxrevive: "max_revive",
  revivalherb: "revival_herb",
  ether: "ether",
  elixir: "elixir",
  maxelixir: "max_elixir",
  sacredash: "sacred_ash",
  centervoucher: "center_voucher",
  ticket: "eon_ticket",
};
// TMs use the disc tinted by the move's type; vitamins their own bottles (from pokeemerald).
for (const [id, i] of Object.entries(ITEMS)) if (i.kind === "tm" || i.kind === "hm") itemFiles[id] = `${i.kind}_${i.moveType.toLowerCase()}`;
Object.assign(itemFiles, { hpup: "hp_up", protein: "protein", iron: "iron", calcium: "calcium", zinc: "zinc", carbos: "carbos" });
export function ItemIcon({ id, size = 32 }) {
  return (
    <img
      className="item-icon"
      data-item-id={id}
      src={`${import.meta.env.BASE_URL}emerald/${["basic", "great", "candy", "ticket"].includes(id) ? "items" : "inventory"}/${itemFiles[id] || "potion"}.png`}
      width={size}
      height={size}
      alt=""
    />
  );
}
