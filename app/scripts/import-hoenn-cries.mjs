// Copy byte-original Hoenn cries and retain their pinned Emerald provenance.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import hoenn from "../shared/data/gen3-hoenn.json" with { type: "json" };
const source = process.argv[2] || fileURLToPath(new URL("../../../work/pokeemerald/", import.meta.url));
const repository = "https://github.com/pret/pokeemerald";
const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: source, encoding: "utf8" }).trim();
if (commit !== "731ad5bfd6e6f265508d0efcca0ba42f9dcf5881") throw Error("Unexpected Emerald revision");
const output = fileURLToPath(new URL("../public/", import.meta.url));
await mkdir(join(output, "emerald/audio/cries"), { recursive: true });
const assets = [];
for (const s of Object.values(hoenn.pokemon)) {
  const input = `sound/direct_sound_samples/cries/${s.id}.wav`;
  const bytes = await readFile(join(source, input));
  const path = `emerald/audio/cries/${s.id}.wav`;
  await writeFile(join(output, path), bytes);
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  assets.push({ species: s.name, path, source: `${repository}/blob/${commit}/${input}`, inputSha256: sha256, sha256 });
}
await writeFile(join(output, "emerald/hoenn-cries.json"), JSON.stringify({
  repository, commit,
  notice: "Byte-original Pokémon Emerald cry samples. Third-party Pokémon IP; no rights are granted by this import.",
  assets,
}, null, 2) + "\n");
console.log(`${assets.length} original Hoenn cries verified and imported`);
