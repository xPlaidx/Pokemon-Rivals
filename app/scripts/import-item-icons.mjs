import { readFile, writeFile, mkdir } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { PNG } from "pngjs";
const src = resolve(process.argv[2]),
  root = resolve("public/emerald"),
  commit = execFileSync("git", ["rev-parse", "HEAD"], {
    cwd: src,
    encoding: "utf8",
  }).trim();
const inputs = new Map(),
  assets = [];
const hash = (b) => createHash("sha256").update(b).digest("hex");
async function input(path) {
  const b = await readFile(resolve(src, path));
  inputs.set(path, {
    path,
    url: `https://github.com/pret/pokeemerald/blob/${commit}/${path}`,
    sha256: hash(b),
  });
  return b;
}
async function sprite(path, pal, size) {
  const bytes = await input(path),
    image = PNG.sync.read(bytes),
    colors = [];
  for (let i = 8; i < bytes.length;) {
    const n = bytes.readUInt32BE(i);
    if (bytes.toString("ascii", i + 4, i + 8) === "PLTE")
      for (let j = 0; j < n; j += 3)
        colors.push([...bytes.subarray(i + j + 8, i + j + 11)]);
    i += n + 12;
  }
  const palette = (await input(pal))
      .toString()
      .trim()
      .split(/\r?\n/)
      .slice(3)
      .filter(Boolean)
      .map((l) => l.trim().split(/\s+/).map(Number)),
    out = new PNG({ width: size, height: size });
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = (y * image.width + x) * 4,
        index = colors.findIndex((c) =>
          c.every((v, j) => v === image.data[i + j]),
        );
      if (index > 0) {
        const o = (y * size + x) * 4;
        for (let j = 0; j < 3; j++) out.data[o + j] = palette[index][j];
        out.data[o + 3] = 255;
      }
    }
  return out;
}
async function save(path, png, extra = {}) {
  const b = PNG.sync.write(png);
  await mkdir(resolve(root, path, ".."), { recursive: true });
  await writeFile(resolve(root, path), b);
  assets.push({ path: `emerald/${path}`, sha256: hash(b), ...extra });
}

// Icons for the Alpha 0.0.50 Oak projects (type charms, battle gear, supplies).
const icons = [
  ["hyper_potion", "potion", "hyper_potion"],
  ["x_defend", "battle_stat_item", "x_defend"],
  ["x_speed", "battle_stat_item", "x_speed"],
  ["black_glasses", "black_glasses", "black_type_enhancing_item"],
  ["black_belt", "black_belt", "black_type_enhancing_item"],
  ["magnet", "magnet", "magnet"],
  ["never_melt_ice", "never_melt_ice", "never_melt_ice"],
  ["hard_stone", "hard_stone", "hard_stone"],
  ["soft_sand", "soft_sand", "soft_sand"],
  ["sharp_beak", "sharp_beak", "sharp_beak"],
  ["silver_powder", "silver_powder", "silver_powder"],
  ["poison_barb", "poison_barb", "poison_barb"],
  ["spell_tag", "spell_tag", "spell_tag"],
  ["twisted_spoon", "twisted_spoon", "twisted_spoon"],
  ["dragon_fang", "dragon_fang", "dragon_fang"],
  ["metal_coat", "metal_coat", "metal_coat"],
  ["shell_bell", "shell_bell", "shell"],
  ["scope_lens", "scope_lens", "scope_lens"],
  ["quick_claw", "quick_claw", "quick_claw"],
  ["focus_band", "focus_band", "focus_band"],
  ["choice_band", "choice_band", "choice_band"],
  // Healing items (lasting HP and PP).
  ["fresh_water", "fresh_water", "fresh_water"],
  ["soda_pop", "soda_pop", "soda_pop"],
  ["lemonade", "lemonade", "lemonade"],
  ["moomoo_milk", "moomoo_milk", "moomoo_milk"],
  ["revive", "revive", "revive"],
  ["max_revive", "max_revive", "revive"],
  ["revival_herb", "revival_herb", "revival_herb"],
  ["ether", "ether", "ether"],
  ["elixir", "ether", "elixir"],
  ["max_elixir", "ether", "max_elixir"],
  ["sacred_ash", "sacred_ash", "sacred_ash"],
  ["center_voucher", "ss_ticket", "ss_ticket"],
  // The Master Ball (never sold; only the rarest rewards).
  ["master_ball", "master_ball", "master_ball"],
  // The Shiny Charm has no Emerald icon; the Star Piece stands in for it.
  ["shiny_charm", "star_piece", "star"],
  // Poké Mart: vitamins and one TM disc per move type (the HM icon set's palettes).
  ...["hp_up", "protein", "iron", "calcium", "zinc", "carbos"].map((v) => [v, v === "hp_up" ? "hp_up" : "vitamin", v]),
  ...["normal", "fighting", "flying", "poison", "ground", "rock", "ghost", "steel", "fire", "water", "grass", "electric", "psychic", "ice", "dragon", "dark"].map((t) => [`tm_${t}`, "tm", `${t}_tm_hm`]),
  // HM discs for the types FireRed's HMs use.
  ...["normal", "flying", "water", "fighting"].map((t) => [`hm_${t}`, "hm", `${t}_tm_hm`]),
];
// Items looked up by their Emerald constant through src/data/item_icon_table.h (graphic + palette).
const table = (await readFile(resolve(src, "src/data/item_icon_table.h"), "utf8")),
  gfx = await readFile(resolve(src, "src/data/graphics/items.h"), "utf8");
const pathOf = (symbol) => gfx.match(new RegExp(`${symbol}\\[\\] = INCGFX_U32\\("graphics/items/(icons|icon_palettes)/([a-z0-9_]+)\\.`))?.[2];
for (const [name, constant] of [
  ["antidote", "ANTIDOTE"], ["paralyze_heal", "PARALYZE_HEAL"], ["awakening", "AWAKENING"], ["burn_heal", "BURN_HEAL"], ["ice_heal", "ICE_HEAL"],
  ["max_potion", "MAX_POTION"], ["full_restore", "FULL_RESTORE"], ["max_ether", "MAX_ETHER"], ["pp_up", "PP_UP"], ["pp_max", "PP_MAX"],
  ["repel", "REPEL"], ["super_repel", "SUPER_REPEL"], ["max_repel", "MAX_REPEL"], ["x_special", "X_SPECIAL"], ["dire_hit", "DIRE_HIT"], ["guard_spec", "GUARD_SPEC"],
  ["net_ball", "NET_BALL"], ["dive_ball", "DIVE_BALL"], ["nest_ball", "NEST_BALL"], ["repeat_ball", "REPEAT_BALL"], ["timer_ball", "TIMER_BALL"], ["luxury_ball", "LUXURY_BALL"], ["premier_ball", "PREMIER_BALL"],
]) {
  const m = table.match(new RegExp(`\\[ITEM_${constant}\\] = \\{(gItemIcon_\\w+), (gItemIconPalette_\\w+)\\}`));
  if (!m) throw Error(`No icon for ITEM_${constant}`);
  icons.push([name, pathOf(m[1]), pathOf(m[2])]);
}
for (const [name, graphic, pal] of icons)
  await save(
    `inventory/${name}.png`,
    await sprite(
      `graphics/items/icons/${graphic}.png`,
      `graphics/items/icon_palettes/${pal}.pal`,
      24,
    ),
    { item: name },
  );
console.log(`Wrote ${icons.length} inventory icons`);
