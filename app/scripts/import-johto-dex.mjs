/**
 * The Johto regional Pokédex (HeartGold/SoulSilver): files/poketool/johtozukan.narc maps every national number to its
 * Johto number (0 = not in the Johto Dex). Written to shared/data/johto-dex.json as species ids in Johto order, for
 * the species Rivals knows (the Gen IV-only entries are left out until Gen IV exists in the app).
 * Usage: node scripts/import-johto-dex.mjs
 */
import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
const repo = "ctrl-cheeb-del/pokeheartgold";
const commit = (await (await fetch(`https://api.github.com/repos/${repo}/commits/master`)).json()).sha;
const path = "files/poketool/johtozukan.narc";
const bytes = Buffer.from(await (await fetch(`https://raw.githubusercontent.com/${repo}/${commit}/${path}`)).arrayBuffer());
// NARC: 16-byte header, then BTAF (file allocation), BTNF (names), GMIF (data).
let off = 16;
if (bytes.toString("ascii", off, off + 4) !== "BTAF") throw Error("Unexpected NARC layout");
const count = bytes.readUInt32LE(off + 8);
const [start, end] = [bytes.readUInt32LE(off + 12), bytes.readUInt32LE(off + 16)];
off += bytes.readUInt32LE(off + 4);
off += bytes.readUInt32LE(off + 4);
const data = off + 8 + start;
const johtoNumber = [];
for (let i = 0; i < (end - start) / 2; i++) johtoNumber.push(bytes.readUInt16LE(data + i * 2));
const species = new Map();
for (const f of ["gen3.json", "gen3-later.json"])
  for (const s of Object.values(JSON.parse(await readFile(new URL(`../shared/data/${f}`, import.meta.url))).pokemon)) species.set(s.number, s.id);
const entries = johtoNumber.map((n, national) => ({ n, national })).filter((e) => e.n > 0).sort((a, b) => a.n - b.n);
const known = entries.filter((e) => species.has(e.national));
await writeFile(
  new URL("../shared/data/johto-dex.json", import.meta.url),
  JSON.stringify({
    source: `https://github.com/${repo}/blob/${commit}/${path}`,
    sha256: createHash("sha256").update(bytes).digest("hex"),
    officialEntries: entries.length,
    leftOutUntilGen4: entries.length - known.length,
    species: known.map((e) => species.get(e.national)),
  }, null, 2) + "\n",
);
console.log(`Johto Dex: ${entries.length} entries, ${known.length} known to Rivals (${entries.length - known.length} Gen IV-only left out), NARC files ${count}`);
