import { readFile, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { PNG } from "pngjs";
import { readIndexedPNG } from "./lib/indexed-png.mjs";
import { EV_BERRIES } from "../shared/ev-berries.js";
const source = process.argv[2];
if (!source) throw Error("Pass the pinned pokeemerald source directory.");
const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: source, encoding: "utf8" }).trim();
const manifest = { repository: "pret/pokeemerald", commit, notice: "Original Emerald berry pixels and palettes. Third-party Pokémon IP; no generated game artwork.", inputs: [], outputs: [] };
const sha = b => createHash("sha256").update(b).digest("hex");
for (const berry of Object.values(EV_BERRIES)) {
 const icon = `graphics/items/icons/${berry.file}.png`, palette = `graphics/items/icon_palettes/${berry.file}.pal`;
 const bytes = await readFile(`${source}/${icon}`), palBytes = await readFile(`${source}/${palette}`);
 const indexed = readIndexedPNG(bytes), colors = palBytes.toString().trim().split(/\r?\n/).slice(3).map(row => row.trim().split(/\s+/).map(Number));
 const image = new PNG({width:indexed.width,height:indexed.height});
 for(let i=0;i<indexed.indices.length;i++) { const ix=indexed.indices[i], color=colors[ix]; image.data.set([...color,ix?255:0],i*4); }
 const out = `public/emerald/inventory/${berry.file}.png`, rendered = PNG.sync.write(image); await writeFile(out,rendered);
 for(const [path, b] of [[icon,bytes],[palette,palBytes]]) manifest.inputs.push({path,sha256:sha(b),url:`https://github.com/pret/pokeemerald/blob/${commit}/${path}`});
 manifest.outputs.push({path:out,sha256:sha(rendered)});
}
await writeFile('public/emerald/ev-berries-sources.json',JSON.stringify(manifest,null,2)+'\n');
console.log(`Imported ${manifest.outputs.length} original Emerald berry sprites at ${commit}.`);
