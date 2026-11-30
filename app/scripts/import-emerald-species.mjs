/**
 * Emerald sprites, animation sheets and footprints for the later-region Pokémon (#152-386: Johto and Hoenn),
 * rendered exactly like the Kanto set (scripts/import-emerald.mjs): 96 px canvas, 64 px sprite, original
 * normal/shiny palettes. They sit unused in public/ until the region opens.
 * Usage: node scripts/import-emerald-species.mjs [/path/to/pinned/pokeemerald]
 */
import { PNG } from "pngjs";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
const source =
  process.argv[2] ||
  "/Users/jaredarmstrong/Documents/Codex/2026-11-02/referenced-chatgpt-conversation-this-is-an/work/pokeemerald/";
const output = fileURLToPath(new URL("../public/", import.meta.url));
const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: source, encoding: "utf8" }).trim();
if (commit !== "731ad5bfd6e6f265508d0efcca0ba42f9dcf5881") throw Error("Unexpected Emerald revision");
const sha = (b) => createHash("sha256").update(b).digest("hex");
async function palette(path) {
  return (await readFile(join(source, path), "utf8")).trim().split(/\r?\n/).slice(3).filter(Boolean)
    .map((l) => l.trim().split(/\s+/).map(Number));
}
async function indexed(path) {
  const bytes = await readFile(join(source, path)), png = PNG.sync.read(bytes);
  let offset = 8; const colors = [];
  while (offset < bytes.length) {
    const length = bytes.readUInt32BE(offset), type = bytes.toString("ascii", offset + 4, offset + 8);
    if (type === "PLTE") for (let i = 0; i < length; i += 3) colors.push([...bytes.subarray(offset + 8 + i, offset + 11 + i)]);
    offset += length + 12;
  }
  if (!colors.length) throw Error("No indexed palette: " + path);
  const table = new Map(colors.map((c, i) => [c.join(","), i]));
  const indices = new Uint8Array(png.width * png.height);
  for (let i = 0; i < indices.length; i++) {
    const k = [png.data[i * 4], png.data[i * 4 + 1], png.data[i * 4 + 2]].join(",");
    if (!table.has(k)) throw Error("Invalid palette index " + path);
    indices[i] = table.get(k);
  }
  return { width: png.width, height: png.height, indices };
}
const put = (png, x, y, c) => {
  const i = (y * png.width + x) * 4;
  png.data[i] = c[0]; png.data[i + 1] = c[1]; png.data[i + 2] = c[2]; png.data[i + 3] = 255;
};
async function save(path, png) {
  const bytes = PNG.sync.write(png);
  await mkdir(join(output, path, ".."), { recursive: true });
  await writeFile(join(output, path), bytes);
  return { path, sha256: sha(bytes), width: png.width, height: png.height };
}
async function renderSprite(path, pal) {
  const image = await indexed(path), colors = await palette(pal), png = new PNG({ width: 96, height: 96 });
  for (let y = 0; y < Math.min(64, image.height); y++)
    for (let x = 0; x < Math.min(64, image.width); x++) {
      const index = image.indices[y * image.width + x];
      if (index) put(png, x + 16, y + 16, colors[index]);
    }
  return png;
}
const { Dex } = createRequire(import.meta.url)("pokemon-showdown");
const species = Dex.mod("gen3").species.all().filter((s) => s.num >= 152 && s.num <= 386 && !s.forme);
const folderOf = (s) => ({ hooh: "ho_oh" }[s.id] || s.id);
const sprites = [], pets = [], gaps = [];
for (const s of species) {
  let folder = folderOf(s);
  // Unown: the "A" form here; the other 27 come from scripts/import-unown-forms.py.
  // Castform's pictures are per weather: use the normal form's.
  const dir = folder === "unown" ? "unown/a" : folder === "castform" ? "castform/normal" : folder;
  const pal = folder === "unown" ? "unown" : folder === "castform" ? "castform/normal" : folder;
  try {
    for (const back of [false, true])
      for (const shiny of [false, true]) {
        const variant = `gen3${back ? "-back" : ""}${shiny ? "-shiny" : ""}`;
        const path = `graphics/pokemon/${dir}/${back ? "back" : "front"}.png`,
          palPath = `graphics/pokemon/${pal}/${shiny ? "shiny" : "normal"}.pal`;
        const meta = await save(`sprites/${variant}/${s.id}.png`, await renderSprite(path, palPath));
        sprites.push({ ...meta, path: meta.path.replace("sprites/", ""), id: s.id, name: s.name, num: s.num, variant, source: path, palette: palPath });
      }
    // Idle animation sheet (the Home pets), 64 px frames stacked.
    const animPath = `graphics/pokemon/${dir}/anim_front.png`;
    const anim = await indexed(animPath);
    if (anim.width !== 64 || anim.height % 64 !== 0) throw Error("Unexpected animation sheet: " + animPath);
    for (const shiny of [false, true]) {
      const colors = await palette(`graphics/pokemon/${pal}/${shiny ? "shiny" : "normal"}.pal`);
      const sheet = new PNG({ width: anim.width, height: anim.height });
      for (let y = 0; y < anim.height; y++) for (let x = 0; x < anim.width; x++) {
        const index = anim.indices[y * anim.width + x];
        if (index) put(sheet, x, y, colors[index]);
      }
      pets.push({ ...(await save(`sprites/pet${shiny ? "-shiny" : ""}/${s.id}.png`, sheet)), source: animPath });
    }
    // Footprint (white becomes transparent), as the Kanto ones.
    const fp = PNG.sync.read(await readFile(join(source, `graphics/pokemon/${folder}/footprint.png`)));
    for (let i = 0; i < fp.data.length; i += 4)
      if (fp.data[i] === 255 && fp.data[i + 1] === 255 && fp.data[i + 2] === 255) fp.data[i + 3] = 0;
    await save(`emerald/footprints/${s.id}.png`, fp);
  } catch (e) {
    gaps.push(`${s.num} ${s.name}: ${e.message}`);
  }
}
await writeFile(
  join(output, "sprites/manifest-later-regions.json"),
  JSON.stringify({
    source: "pret/pokeemerald", commit, range: "152-386",
    notice: "Original Emerald sprite pixels rendered with original normal/shiny palettes. Third-party Pokémon IP. Not used by the app until the region opens.",
    gaps, sprites, pets,
  }, null, 2) + "\n",
);
console.log(`Species ${species.length}, sprites ${sprites.length}, pet sheets ${pets.length}, gaps ${gaps.length}`);
gaps.slice(0, 20).forEach((g) => console.log("gap:", g));
