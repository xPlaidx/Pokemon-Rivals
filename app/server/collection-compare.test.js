import test from "node:test";
import assert from "node:assert/strict";
import { Battle } from "@pkmn/sim";
import { collectionStatsAt50 } from "../src/collection-compare-stats.js";
import { formSpecies } from "../shared/forms.js";

test("Lv. 50 comparison matches the Gen IV battle engine, preserving forms and not modifying the owned Pokémon", () => {
  const owned = [
    { species:"Rotom", form:1, level:19, nature:"Timid", ivs:{ hp:3, spa:2, spe:26 }, evs:{ hp:4, spa:252, spe:252 }, heldItem:"choicescarf", ability:"Levitate" },
    { species:"Rotom", form:0, level:81, nature:"Quiet", ivs:{ hp:17, spa:26, spe:0 }, evs:{ hp:252, spa:204, spe:52 }, ability:"Levitate" },
    { species:"Shedinja", level:70, nature:"Adamant", evs:{ atk:252, spe:252 }, ability:"Wonder Guard" },
  ];
  const before = structuredClone(owned);
  for (const c of owned) {
    const b = new Battle({formatid:"gen4customgame"});
    b.setPlayer("p1", {name:"Demo","team":[{...c, species:formSpecies(c.species,c.form), level:50,
      moves:["protect"], ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31,...c.ivs},
      evs:{hp:0,atk:0,def:0,spa:0,spd:0,spe:0,...c.evs}}]});
    b.setPlayer("p2", {name:"Opponent",team:[{species:"Pikachu", level:50, moves:["protect"]}]});
    const mon = b.p1.pokemon[0];
    assert.deepEqual(collectionStatsAt50(c), {hp:mon.maxhp,...mon.storedStats});
    b.destroy();
  }
  assert.notDeepEqual(collectionStatsAt50(owned[0]), collectionStatsAt50({...owned[0],form:0}));
  assert.deepEqual(owned,before);
});
