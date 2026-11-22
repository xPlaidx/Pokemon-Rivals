// Run from the project root: node scripts/audit-acquisition.mjs
// Endgame coverage is cumulative across unlocked regions, not every species in every region.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { catalog, speciesData, evolutionLive } from "../shared/game-data.js";
import { areasOf, encounterFor, METHOD_NAMES } from "../shared/expeditions.js";
import { addEgg, hatchEgg, rewardEggSpecies, specialEggSpecies } from "../shared/eggs.js";
import { GIFTS } from "../shared/gifts.js";
import { legendaryQuestsFor } from "../shared/research-quests.js";
import { regionalDex } from "../shared/region-progress.js";
import { speciesAvailable } from "../shared/species-availability.js";
import { levelUpEvolution, evolutionFor, evolvePokemon } from "../shared/pokemon-growth.js";

const regions = ["kanto", "johto", "hoenn"];
const stages = [];
let eggChecks = 0, wildChecks = 0;
const makePlayer = open => ({ regionsOpen: open.slice(1), regionChampions: open,
  party: [], teamIds: [], pokedex: { seen: [], caught: [] } });
const evolutionMon = (species, e) => ({ id: "audit", species, xp: 0,
  level: e.method.startsWith("level") ? Number(e.parameter) : 30,
  friendship: 255, beauty: 170, nature: "Hardy", personality: e.method === "level_cascoon" ? 5 << 16 : 0,
  ivs: { atk: e.method === "level_atk_gt_def" ? 31 : 0, def: e.method === "level_atk_lt_def" ? 31 : 0 }, evs: {} });
// Verify each authored evolution has an executable rule, rather than counting metadata alone.
for (const s of Object.values(catalog.pokemon)) for (const e of (s.evolutions || []).filter(evolutionLive)) {
  const c = evolutionMon(s.name, e);
  if (e.method === "level_shedinja") {
    const p = makePlayer(regions); p.party.push(c); p.teamIds.push(c.id);
    evolvePokemon(p, c, "Ninjask");
    assert.ok(p.party.some(m => m.species === e.target), `${s.name} → ${e.target}`);
    continue;
  }
  c.heldItem = e.method === "trade_item" ? e.parameter.replaceAll("_", "") : null;
  const actual = ["trade", "trade_item", "item"].includes(e.method)
    ? evolutionFor(c, e.method === "item" ? e.parameter : "linking_cord")
    : levelUpEvolution(c, e.method === "friendship_night" ? 22 : 12);
  assert.equal(actual?.target, e.target, `${s.name} → ${e.target}: ${e.method}`);
}

for (let i = 0; i < regions.length; i++) {
  const open = regions.slice(0, i + 1), p = makePlayer(open), paths = new Map();
  const add = (name, path) => {
    const id = speciesData(name)?.id; assert.ok(id, name);
    if (!paths.has(id)) paths.set(id, new Set());
    paths.get(id).add(path);
  };
  for (const region of open) for (const a of areasOf(region)) for (const t of a.tables) {
    for (const name of new Set(t.slots.map(s => s.species))) {
      const hit = encounterFor(a.id, () => 0, { method: t.method, target: name, player: p });
      assert.equal(hit.species, name, `${a.id}/${t.method}`);
      wildChecks++;
      add(name, `Wild: ${region} / ${a.name} / ${METHOD_NAMES[t.method]}${t.time && t.time !== "any" ? ` (${t.time})` : ""}${t.requiresChampion ? " (regional Champion required)" : ""}`);
    }
  }
  for (const tier of ["common", "uncommon", "rare", "legendary"]) {
    const pool = rewardEggSpecies(p, tier);
    for (const [index, name] of pool.entries()) {
      const recipient = makePlayer(open);
      // Select through the actual random reward pool, without forcing a species.
      const egg = addEgg(recipient, { tier, rand: () => (index + 0.5) / pool.length });
      assert.equal(egg.species, name);
      hatchEgg(recipient, egg);
      assert.equal(recipient.party[0].species, name);
      assert.ok(recipient.pokedex.caught.includes(speciesData(name).id));
      eggChecks++;
      add(name, `Reward egg: ${tier}`);
    }
  }
  // giftsAt is a display helper that hides unclaimed gifts; inspect the authoritative catalog instead.
  for (const species of specialEggSpecies(p)) add(species, "Special Egg: hidden hatch milestone, missing family only (unreleased)");
  for (const gift of GIFTS) if (open.some(r => areasOf(r).some(a => a.id === gift.area)))
    add(gift.species, `Gift: ${gift.area} Lv.${gift.level} (area quest required)`);
  for (const q of legendaryQuestsFor(p)) add(q.species, `Research: ${q.region || "kanto"} / ${q.title} (${q.location || q.area})`);
  let changed;
  do {
    const before = paths.size;
    for (const id of [...paths.keys()]) for (const e of (catalog.pokemon[id].evolutions || []).filter(evolutionLive))
      if (speciesAvailable(p, e.target)) add(e.target, `Evolve: ${catalog.pokemon[id].name} / ${e.method} / ${e.parameter}`);
    changed = paths.size !== before;
  } while (changed);
  const missing = regionalDex(regions[i]).filter(id => !paths.has(id));
  const nationalMissing = Object.values(catalog.pokemon).filter(s => s.number <= 386 && speciesAvailable(p, s.name) && !paths.has(s.id));
  assert.deepEqual(missing, [], `${regions[i]} regional missing`);
  assert.deepEqual(nationalMissing, [], `${regions[i]} National missing`);
  stages.push({ region: regions[i], regionalTotal: regionalDex(regions[i]).length,
    nationalObtainable: Object.values(catalog.pokemon).filter(s => s.number <= 386 && paths.has(s.id)).length,
    species: Object.values(catalog.pokemon).filter(s => s.number <= 386 && paths.has(s.id))
      .sort((a, b) => a.number - b.number).map(s => ({ id: s.id, number: s.number, name: s.name, paths: [...paths.get(s.id)] })) });
}
mkdirSync("work/acquisition-audit", { recursive: true });
writeFileSync("work/acquisition-audit/audit.json", JSON.stringify({ eggChecks, wildChecks, stages }, null, 2) + "\n");
const lines = ["# Pokémon availability audit", "", "Checked November 21, 2026 against the current Emerald Decomp source.", "",
  "Coverage is cumulative: Johto includes Kanto access; Hoenn includes both earlier regions. This verifies eventual acquisition, not immediate access. Region, badge, field-method, time, research, Champion and evolution requirements still apply. Ordinary reward eggs remain random. The unreleased Special Egg feature targets missing egg-only families after hidden hatch milestones, without a displayed counter. Cartridge NPC trades, fossil restoration, gifts and static encounters are not automatically implemented by importing wild tables.", "",
  `Verified ${wildChecks} wild species/table combinations and ${eggChecks} actual reward-pool selections and hatches across the three stages. Every evolution edge was checked against its executable rule, including Shedinja. Original source-table comparison is recorded separately in work/progression-audit-20261120/audit.json. These are local source/runtime checks, not live account deployment checks.`, "",
  "Rare reward eggs are awarded by later Gyms and research; repeatable weekly large goals provide eggs from Trainer Lv.15, upgrading their base tier to Rare at Lv.40 before the weekly reward upgrade. Legendary-tier eggs also draw from the Rare family pool. Their name does not imply an uncaught Legendary can hatch. Idle eggs use their own location-dependent family pool and should not be assumed to include every reward-egg species.", ""];
for (const stage of stages) {
  lines.push(`## ${stage.region}: ${stage.regionalTotal}/${stage.regionalTotal} regional, ${stage.nationalObtainable} National species obtainable`, "",
    "| # | Pokémon | Existing acquisition paths |", "| ---: | --- | --- |",
    ...stage.species.map(s => `| ${s.number} | ${s.name} | ${s.paths.join("; ")} |`), "");
}
writeFileSync("docs/POKEMON-AVAILABILITY.md", lines.join("\n") + "\n");
console.log(JSON.stringify({ eggChecks, wildChecks, stages: stages.map(({ region, regionalTotal, nationalObtainable }) => ({ region, regionalTotal, nationalObtainable })) }, null, 2));
