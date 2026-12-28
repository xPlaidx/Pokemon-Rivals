// Give Kanto's route and Gym trainers the hand-picked movesets FireRed/LeafGreen gives them (pret/pokefirered, the revision
// import-trainers.mjs is pinned to). Party types "...DefaultMoves" use the last four level-up moves, which is what the game
// does at runtime for a party without moveIds, so only "...CustomMoves" parties need moveIds written here. Leaders, the
// Elite Four, the Champion and the rival already carry theirs and are left alone.
// Usage: node scripts/apply-kanto-movesets.mjs [path to a local pokefirered checkout]
import { mkdirSync, existsSync, readFileSync, writeFileSync } from "node:fs";
const localSource = process.argv[2];
const revision = "ce6406d8c2eaf46d543c8a2606de0c3cb1951982";
const cache = "/tmp/rivals-trainers";
mkdirSync(cache, { recursive: true });
async function get(file) {
  const path = `${cache}/${file.replaceAll("/", "__")}`;
  if (localSource) writeFileSync(path, readFileSync(`${localSource}/${file}`));
  if (!existsSync(path)) {
    const res = await fetch(`https://raw.githubusercontent.com/pret/pokefirered/${revision}/${file}`);
    if (!res.ok) throw Error(`${file}: ${res.status}`);
    writeFileSync(path, Buffer.from(await res.arrayBuffer()));
  }
  return readFileSync(path, "utf8");
}
const MOVE_ALIAS = { faintattack: "feintattack", hijumpkick: "highjumpkick", vicegrip: "visegrip", smellingsalt: "smellingsalts" };
const trainersC = await get("src/data/trainers.h"), partiesC = await get("src/data/trainer_parties.h");
const partyOfTrainer = {};
for (const m of trainersC.matchAll(/\[(TRAINER_\w+)\]\s*=\s*\{([\s\S]*?)\n    \},/g)) partyOfTrainer[m[1]] = m[2].match(/\.party\s*=\s*\w+\((\w+)\)/)?.[1];
const parties = {};
for (const m of partiesC.matchAll(/static const struct \w+ (sParty_\w+)\[\] = \{((?:(?!static const)[\s\S])*?)\n\};/g)) {
  parties[m[1]] = [...m[2].matchAll(/\{([\s\S]*?)\n    \},?/g)].map((b) => ({
    level: Number(b[1].match(/\.lvl\s*=\s*(\d+)/)?.[1]),
    species: b[1].match(/\.species\s*=\s*SPECIES_(\w+)/)?.[1]?.toLowerCase().replaceAll("_", ""),
    moves: b[1].match(/\.moves\s*=\s*\{([^}]*)\}/)?.[1].match(/MOVE_\w+/g)?.filter((x) => x !== "MOVE_NONE").map((x) => x.slice(5).toLowerCase().replace(/[^a-z0-9]/g, "")).map((x) => MOVE_ALIAS[x] || x),
  })).filter((x) => x.level && x.species);
}
const file = new URL("../shared/data/trainers.json", import.meta.url);
const data = JSON.parse(readFileSync(file, "utf8"));
const id = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
let changed = 0, trainers = 0, problems = [];
const apply = (t) => {
  const party = parties[partyOfTrainer[`TRAINER_${t.id.toUpperCase().replaceAll("-", "_")}`]];
  if (!party) return problems.push(`${t.id}: no source party`);
  if (party.length !== t.party.length) return problems.push(`${t.id}: team size ${t.party.length} vs ${party.length}`);
  let any = false;
  t.party.forEach((m, i) => {
    if (id(m.species) !== party[i].species || m.level !== party[i].level) return problems.push(`${t.id}: slot ${i + 1} ${m.species} ${m.level} vs ${party[i].species} ${party[i].level}`);
    if (!party[i].moves?.length || m.moveIds) return;
    m.moveIds = party[i].moves; changed++; any = true;
  });
  if (any) trainers++;
};
for (const list of Object.values(data.areas)) list.forEach(apply);
for (const list of Object.values(data.gymTrainers)) list.forEach(apply);
data.notice = data.notice.replace("everyone else uses level-up moves.", "route and Gym trainers carry theirs where the cartridge hand-picks them and use level-up moves where it does not.");
writeFileSync(file, JSON.stringify(data, null, 1) + "\n");
console.log(`${changed} Pokémon across ${trainers} trainers now carry FRLG's own moves`);
if (problems.length) console.log("Problems:\n" + problems.join("\n"));
