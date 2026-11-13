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
if (commit !== "731ad5bfd6e6f265508d0efcca0ba42f9dcf5881")
  throw Error("Unexpected revision");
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
for (const [region, starters] of [
  ["kanto", ["bulbasaur", "charmander", "squirtle"]],
  ["johto", ["chikorita", "cyndaquil", "totodile"]],
  ["hoenn", ["treecko", "torchic", "mudkip"]],
]) {
  const out = new PNG({ width: 152, height: 64 });
  for (let i = 0; i < 3; i++) {
    const p = await sprite(
      `graphics/pokemon/${starters[i]}/front.png`,
      `graphics/pokemon/${starters[i]}/normal.pal`,
      64,
    );
    for (let y = 0; y < 64; y++)
      for (let x = 0; x < 64; x++) {
        const a = (y * 64 + x) * 4,
          b = (y * 152 + x + i * 44) * 4;
        if (p.data[a + 3]) p.data.copy(out.data, b, a, a + 4);
      }
  }
  await save(`regions/${region}.png`, out, { region, starters });
}
for (const name of [
  "old_amber",
  "helix_fossil",
  "ss_ticket",
  "silph_scope",
  "spell_tag",
  "coin_case",
  "lift_key",
  "safari_ball",
  "gold_teeth",
  "card_key",
  "black_belt",
  "magnet",
  "never_melt_ice",
  "secret_key",
  "dome_fossil",
  "max_repel",
  "escape_rope",
  "hp_up",
  "sacred_ash",
  "poke_doll",
  "twisted_spoon",
  "exp_share",
]) {
  await save(
    `locations/${name}.png`,
    await sprite(
      `graphics/items/icons/${name === "max_repel" ? "repel" : name}.png`,
      `graphics/items/icon_palettes/${{ helix_fossil: "kanto_fossil", dome_fossil: "kanto_fossil", lift_key: "key", black_belt: "black_type_enhancing_item" }[name] || name}.pal`,
      24,
    ),
    { item: name },
  );
}
// Inventory icons use their original Emerald graphics and palettes.
for (const name of [
  "potion",
  "super_potion",
  "full_heal",
  "x_attack",
  "oran_berry",
  "sitrus_berry",
  "lum_berry",
  "charcoal",
  "mystic_water",
  "miracle_seed",
  "leftovers",
  "rare_candy",
  "ultra_ball",
  "fire_stone",
  "water_stone",
  "thunder_stone",
  "leaf_stone",
  "moon_stone",
]) {
  const graphic =
    { super_potion: "potion", x_attack: "battle_stat_item" }[name] || name;
  await save(
    `inventory/${name}.png`,
    await sprite(
      `graphics/items/icons/${graphic}.png`,
      `graphics/items/icon_palettes/${name}.pal`,
      24,
    ),
    { item: name },
  );
}
// Emerald gym/house facades, never presented as literal Kanto map imagery.
const city = PNG.sync.read(
  await readFile(resolve(root, "locations/petalburg-city.png")),
);
for (const [name, x, y, w, h] of [
  ["gym", 192, 48, 112, 112],
  ["house", 112, 240, 112, 96],
]) {
  const out = new PNG({ width: w, height: h });
  PNG.bitblt(city, out, x, y, w, h, 0, 0);
  await save(`locations/${name}.png`, out, {
    source: "Emerald PetalburgCity facade",
    sourceMapSha256: hash(PNG.sync.write(city)),
  });
}
const catalog = JSON.parse(await readFile("shared/data/gen3.json", "utf8"));
for (const s of Object.values(catalog.pokemon)) {
  const folder =
      { nidoranf: "nidoran_f", nidoranm: "nidoran_m", mrmime: "mr_mime" }[
        s.id
      ] || s.id,
    path = `graphics/pokemon/${folder}/footprint.png`,
    b = await input(path),
    p = PNG.sync.read(b);
  for (let i = 0; i < p.data.length; i += 4)
    if (p.data[i] === 255 && p.data[i + 1] === 255 && p.data[i + 2] === 255)
      p.data[i + 3] = 0;
  await save(`footprints/${s.id}.png`, p, { species: s.name });
}
await writeFile(
  resolve(root, "navigation-art.json"),
  JSON.stringify(
    {
      commit,
      notice:
        "Original Emerald pixels/palettes; third-party Pokémon IP. Route signs are separately drawn interface navigation symbols. Gym facade is an Emerald visual shorthand, not Kanto map art.",
      inputs: [...inputs.values()],
      assets,
    },
    null,
    2,
  ) + "\n",
);
await writeFile(
  resolve(root, "regions/sources.json"),
  JSON.stringify(
    {
      commit,
      notice:
        "Original Emerald starter sprite pixels and palettes; third-party Pokémon material. See ../navigation-art.json for full input provenance.",
      assets: assets.filter((a) => a.region),
      inputs: [...inputs.values()].filter(
        (i) =>
          i.path.startsWith("graphics/pokemon/") &&
          !i.path.endsWith("footprint.png"),
      ),
    },
    null,
    2,
  ) + "\n",
);
