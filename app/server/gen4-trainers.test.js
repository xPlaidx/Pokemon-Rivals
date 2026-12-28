import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { trainerDef, trainersAt, gymLeadersOf, gymTrainersAt, rivalStepsOf } from "../shared/trainers.js";
import { speciesData, catalog } from "../shared/game-data.js";
import { areaFor } from "../shared/expeditions.js";
import data from "../shared/data/sinnoh-trainers.json" with { type: "json" };
import routes from "../shared/data/sinnoh-route-trainers.json" with { type: "json" };
import progress from "../shared/data/region-progress.json" with { type: "json" };

const everyone = [...data.gyms, ...Object.values(data.gymTrainers).flat(), ...data.rival, ...data.league, ...Object.values(routes.areas).flat()];
const pic = (name) => new URL(`../public/emerald/trainers/${name}.png`, import.meta.url);

test("every Sinnoh trainer has a legal team, a picture and a place", () => {
  assert.equal(new Set(everyone.map((t) => t.id)).size, everyone.length, "ids are unique");
  for (const t of everyone) {
    assert.ok(existsSync(pic(t.pic)), `${t.id} ${t.pic}`);
    const teams = t.parties ? Object.values(t.parties) : [t.party];
    for (const party of teams) {
      assert.ok(party.length >= 1 && party.length <= 6, t.id);
      for (const m of party) {
        const s = speciesData(m.species);
        assert.ok(s, `${t.id} ${m.species}`);
        assert.ok(s.abilities.includes(m.ability), `${t.id} ${m.species} ${m.ability}`);
        assert.ok(m.moveIds.length >= 1 && m.moveIds.length <= 4 && m.moveIds.every((id) => catalog.moves[id]), `${t.id} ${m.species} ${m.moveIds}`);
        assert.ok(m.level >= 1 && m.level <= 100);
      }
    }
    if (t.double) assert.ok(t.party.length >= 2, `${t.id} needs two for a double battle`);
  }
  for (const area of Object.keys(routes.areas)) assert.ok(areaFor(area), area);
});

test("eight Gyms match the badge table; Barry and the League are in order", () => {
  const gyms = gymLeadersOf("sinnoh");
  assert.deepEqual(gyms.map((g) => g.name), ["Roark", "Gardenia", "Fantina", "Maylene", "Crasher Wake", "Byron", "Candice", "Volkner"]);
  for (const g of gyms) {
    const badge = progress.sinnoh.badges.find((b) => b.id === g.badge);
    assert.equal(badge.gym, g.id);
    assert.equal(Math.max(...g.party.map((m) => m.level)), badge.ace, g.name);
    assert.ok(gymTrainersAt(g.id).length >= 2, `${g.name} has Gym trainers`);
  }
  const steps = rivalStepsOf("sinnoh");
  assert.deepEqual(steps.map((s) => s.name), ["Barry", "Barry", "Barry", "Barry", "Barry", "Barry", "Aaron", "Bertha", "Flint", "Lucian", "Cynthia", "Barry"]);
  assert.equal(trainerDef("champion-sinnoh").kind, "champion");
  assert.ok(trainersAt("sinnoh-route-202").length >= 3);
  // Barry brings the starter that beats yours.
  assert.ok(steps[0].parties.turtwig.some((m) => m.species === "Chimchar"));
});

test("the battle engine accepts every Sinnoh team", async () => {
  const { Battle } = await import("@pkmn/sim");
  for (const t of everyone) {
    const b = new Battle({ formatid: t.double ? "gen4doublescustomgame" : "gen4customgame" });
    const team = t.party.map((m, i) => ({ species: m.species, name: `m${i}`, level: m.level, moves: m.moveIds, ability: m.ability, nature: m.nature, ivs: m.ivs, evs: m.evs, item: m.item || "" }));
    b.setPlayer("p1", { name: "a", team });
    b.setPlayer("p2", { name: "b", team });
    assert.equal(b.p1.pokemon.length, t.party.length, t.id);
    b.destroy();
  }
});

test("Gym leaders, the League and Cynthia use Platinum's own movesets, not level-up moves", () => {
  const moves = (id, species) => trainerDef(id).party.find((m) => m.species === species).moveIds;
  assert.deepEqual(moves("champion-sinnoh", "Garchomp"), ["dragonrush", "earthquake", "flamethrower", "gigaimpact"]);
  assert.deepEqual(moves("champion-sinnoh", "Spiritomb"), ["darkpulse", "psychic", "silverwind", "shadowball"]);
  assert.deepEqual(moves("hearthome-gym", "Mismagius"), ["shadowball", "psybeam", "magicalleaf", "confuseray"]);
  assert.deepEqual(moves("oreburgh-gym", "Geodude"), ["stealthrock", "rockthrow"]);
  // Platinum's Faint Attack is this game's Feint Attack.
  assert.ok(moves("snowpoint-gym", "Sneasel").includes("feintattack"));
});
