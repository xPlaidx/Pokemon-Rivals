/**
 * Emerald cries for the Johto and Hoenn species (#152-386): the same original pret sound samples as Kanto's
 * (sound/direct_sound_samples/cries/<species>.wav), copied to public/emerald/audio/cries/<id>.wav. Unused until the region opens.
 * Usage: node scripts/import-later-cries.mjs [/path/to/pinned/pokeemerald]
 */
import { copyFile, readFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
const source = process.argv[2] || "/Users/jaredarmstrong/Documents/Codex/2026-11-02/referenced-chatgpt-conversation-this-is-an/work/pokeemerald/";
const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: source, encoding: "utf8" }).trim();
if (commit !== "731ad5bfd6e6f265508d0efcca0ba42f9dcf5881") throw Error("Unexpected Emerald revision");
const out = fileURLToPath(new URL("../public/emerald/audio/cries/", import.meta.url));
await mkdir(out, { recursive: true });
const later = JSON.parse(await readFile(new URL("../shared/data/gen3-later.json", import.meta.url)));
const FILE = { hooh: "ho_oh" };
let n = 0;
for (const s of Object.values(later.pokemon)) {
  await copyFile(join(source, "sound/direct_sound_samples/cries", `${FILE[s.id] || s.id}.wav`), join(out, `${s.id}.wav`));
  n++;
}
console.log(`Copied ${n} cries`);
