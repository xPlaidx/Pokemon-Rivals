import test from "node:test";
import assert from "node:assert/strict";
import { catalog, speciesData } from "../shared/game-data.js";
import { formCount, BATTLE_ONLY } from "../shared/forms.js";
import { daycareEggMovesOf, daycareTransferMoves, eggMovesOf, offspringSpecies } from "../shared/eggs.js";
import platinumSpecies from "../shared/data/gen4-species.json" with { type: "json" };
import platinumUpdates from "../shared/data/gen4-updates.json" with { type: "json" };
import platinumForms from "../shared/data/gen4-forms.json" with { type: "json" };
import supplement from "../shared/data/gen4-learnset-supplement.json" with { type: "json" };

const sources = { ...platinumUpdates.pokemon, ...platinumSpecies.pokemon };
const species = Object.values(catalog.pokemon);
const eggTags = learnset => learnset.filter(row => row.methods.includes("egg")).map(row => row.move);
const sorted = moves => [...new Set(moves)].sort();

test("All standard Gen IV egg tags and Day Care eligibility agree across the supported roster and forms", () => {
  assert.equal(species.length, 493);
  assert.equal(Object.keys(sources).length, species.length);
  const forward = new Map(species.map(mon => [mon.id, (sources[mon.id].evolutions || [])
    .map(edge => speciesData(edge.target)?.id).filter(Boolean)]));
  const inherited = new Map(species.map(mon => [mon.id, new Set()]));
  // Independent oracle: push each raw source's egg tags forward to all real
  // descendants, rather than using the training helper's reverse graph.
  for (const source of species) {
    const moves = [...eggTags(sources[source.id].gen3Learnable), ...(supplement.species[source.id]?.egg || []), ...(supplement.lightBallEggs[source.id] || [])];
    const queue = [...forward.get(source.id)];
    const seen = new Set([source.id]);
    while (queue.length) {
      const id = queue.shift();
      if (seen.has(id)) continue;
      seen.add(id);
      for (const move of moves) inherited.get(id).add(move);
      queue.push(...forward.get(id));
    }
  }
  const donor = { id: "catalog-probe", moveIds: Object.keys(catalog.moves) };
  let forms = 0, opportunities = 0;
  for (const mon of species) {
    for (let form = 0; form < formCount(mon.name); form++) {
      if (BATTLE_ONLY[mon.name] === form) continue;
      const target = speciesData(mon.name, form);
      const raw = platinumForms.forms[mon.id]?.[form] || sources[mon.id];
      const extra = platinumForms.forms[mon.id]?.[form] ? supplement.forms[mon.id]?.[form] : supplement.species[mon.id];
      const own = [...eggTags(raw.gen3Learnable), ...(extra?.egg || [])];
      const label = `${mon.name} / form ${form}`;
      assert.deepEqual(sorted(eggTags(target.gen3Learnable)), sorted(own), `${label}: raw imported egg list`);
      const legal = sorted([...own, ...(supplement.lightBallEggs[mon.id] || []), ...inherited.get(mon.id)]);
      assert.deepEqual(sorted(daycareEggMovesOf(mon.name, form)), legal, `${label}: Day Care preview`);
      for (const level of [1, 100]) {
        const availableByLevel = new Set([...raw.levelUp.filter(entry => entry.level <= level).map(entry => entry.move), ...Object.entries(extra?.level || {}).filter(([_,l])=>l<=level).map(([id])=>id)]);
        const recipient = {id:mon.id, species:mon.name, form, level, moveIds:[]};
        assert.deepEqual(sorted(daycareTransferMoves(recipient, donor)), legal.filter(move => !availableByLevel.has(move)),
          `${label}: training at level ${level} excludes ineligible or already available moves`);
      }
      forms++;
      opportunities += legal.length;
    }
    // The hatch pool is local to the offspring and deliberately excludes
    // level-up moves; training must not change that balance rule.
    const raw = sources[mon.id], extra=supplement.species[mon.id];
    const allLevels = new Set([...raw.levelUp.map(e=>e.move),...Object.keys(extra?.level||{})]);
    assert.deepEqual(sorted(eggMovesOf(mon.name)), sorted([...eggTags(raw.gen3Learnable),...(extra?.egg || [])].filter(id=>!allLevels.has(id))), `${mon.name}: hatch pool`);
  }
  assert.equal(forms, 549);
  assert.equal(opportunities, 3959);
});

test("incense affects offspring, independently of training eligibility", () => {
  const ditto = { id:"ditto", species:"Ditto" };
  assert.equal(offspringSpecies({id:"azu", species:"Azumarill"}, ditto), "Marill");
  assert.equal(offspringSpecies({id:"azu", species:"Azumarill", heldItem:"seaincense"}, ditto), "Azurill");
  assert.ok(eggMovesOf("Marill").includes("bellydrum"));
  assert.ok(!eggMovesOf("Azurill").includes("bellydrum"));
  assert.ok(daycareEggMovesOf("Azumarill").includes("bellydrum"));
  assert.ok(daycareEggMovesOf("Roserade").includes("extrasensory"));
  assert.ok(daycareEggMovesOf("Blissey").includes("lastresort"));
  assert.ok(!daycareEggMovesOf("Munchlax").includes("fissure"));
});
