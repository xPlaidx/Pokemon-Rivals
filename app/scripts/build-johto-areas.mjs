import { withAreaProgression } from "../shared/area-progression.js";
/**
 * Johto's playable places (the 63 that are Johto proper; the 37 Kanto postgame maps in the game data are left out)
 * as shared/data/johto-areas.json, small enough for the app bundle. Usage: node scripts/build-johto-areas.mjs
 */
import { readFile, writeFile } from "node:fs/promises";
const johto = JSON.parse(await readFile(new URL("../shared/data/johto.json", import.meta.url)));
const areas = johto.areas.filter((a) => a.subregion !== "kanto").map(withAreaProgression);
await writeFile(new URL("../shared/data/johto-areas.json", import.meta.url), JSON.stringify({ areas }) + "\n");
console.log(areas.length, "areas");
