import { test, before } from "node:test";
import assert from "node:assert/strict";
import { catalog } from "../shared/game-data.js";
import later from "../shared/data/gen3-later.json" with { type: "json" };
import trainers from "../shared/data/johto-trainers.json" with { type: "json" };
import progress from "../shared/data/region-progress.json" with { type: "json" };

let movesFor;
before(async () => {
  Object.assign(catalog.pokemon, later.pokemon); // Johto species join the catalog when the region opens
  ({ movesFor } = await import("../shared/battle.js"));
});
const everyone = () => [
  ...trainers.gyms,
  ...Object.values(trainers.gymTrainers).flat(),
  ...trainers.league,
  ...trainers.rival.flatMap((r) => Object.values(r.parties).map((party) => ({ ...r, party }))),
];

test("every Johto trainer has a legal party of known species", () => {
  for (const t of everyone()) {
    assert.ok(t.party.length >= 1 && t.party.length <= 6, `${t.name} has 1-6 Pokémon`);
    for (const m of t.party) {
      assert.ok(catalog.pokemon[m.species.toLowerCase().replace(/[^a-z0-9]/g, "")], `${t.name}: ${m.species} is a known species`);
      assert.ok(Number.isInteger(m.level) && m.level >= 2 && m.level <= 100, `${t.name}: level ${m.level}`);
      // Trainers that HGSS gives a hand-picked moveset keep it (moveIds); the rest use level-up moves.
      if (m.moveIds) assert.ok(m.moveIds.length >= 1 && m.moveIds.length <= 4 && m.moveIds.every((id) => catalog.moves[id]), `${t.name}: ${m.species} moves`);
    }
  }
});
test("HGSS gives Falkner and Lance their own movesets", () => {
  const gyms = trainers.gyms, falkner = gyms.find((g) => g.name === "Falkner");
  assert.deepEqual(falkner.party[0].moveIds, ["tackle", "sandattack"]);
  assert.ok(trainers.league.at(-1).party.every((m) => m.moveIds?.length >= 1));
});
test("every Johto Pokémon gets a Gen 3 moveset from its learnset at its level", () => {
  for (const t of everyone())
    for (const m of t.party) {
      const moves = movesFor(m.species, m.level);
      assert.ok(moves.length >= 1 && moves.length <= 4, `${m.species} Lv. ${m.level} has ${moves.length} moves`);
      for (const id of moves) assert.ok(catalog.moves[id], `${m.species}: ${id} is a Gen 3 move`);
    }
});
test("Gyms, badges and level caps agree with the region progress table", () => {
  assert.equal(trainers.gyms.length, 8);
  trainers.gyms.forEach((g, i) => {
    assert.equal(g.number, i + 1);
    assert.equal(g.badge, progress.johto.badges[i].id);
    assert.equal(Math.max(...g.party.map((m) => m.level)), progress.johto.badges[i].ace);
  });
  assert.equal(Math.max(...trainers.league.at(-1).party.map((m) => m.level)), progress.johto.championCap);
  const ids = everyone().map((t) => t.id);
  assert.equal(new Set([...trainers.gyms, ...Object.values(trainers.gymTrainers).flat(), ...trainers.league, ...trainers.rival].map((t) => t.id)).size, trainers.gyms.length + Object.values(trainers.gymTrainers).flat().length + trainers.league.length + trainers.rival.length, "ids are unique");
  assert.ok(ids.length > 0);
});
test("Silver brings the starter that beats yours, in seven stages", () => {
  assert.equal(trainers.rival.length, 7);
  const last = (r, starter) => r.parties[starter].at(-1).species;
  const first = trainers.rival[0];
  assert.equal(last(first, "chikorita"), "Cyndaquil");
  assert.equal(last(first, "cyndaquil"), "Totodile");
  assert.equal(last(first, "totodile"), "Chikorita");
  const stage2 = trainers.rival[1];
  assert.equal(last(stage2, "chikorita"), "Quilava");
  assert.equal(last(stage2, "totodile"), "Bayleef");
  for (const r of trainers.rival) assert.deepEqual(Object.keys(r.parties).sort(), ["chikorita", "cyndaquil", "totodile"]);
  // Each stage is stronger than the one before it.
  const ace = (r) => Math.max(...r.parties.chikorita.map((m) => m.level));
  for (let i = 1; i < trainers.rival.length; i++) assert.ok(ace(trainers.rival[i]) >= ace(trainers.rival[i - 1]), `stage ${i + 1} is not weaker`);
});
test("the Elite Four are Will, Koga, Bruno and Karen, then Lance", () => {
  assert.deepEqual(trainers.league.map((t) => t.name), ["Will", "Koga", "Bruno", "Karen", "Lance"]);
  assert.equal(trainers.league.at(-1).kind, "champion");
});

test("Johto's legendary quests are real, in Kanto's shape, and hidden until Johto opens", async () => {
  const { JOHTO_LEGENDARIES, legendariesFor } = await import("../shared/johto-legendaries.js");
  const { LEGENDARIES } = await import("../shared/research-quests.js");
  const johto = (await import("../shared/data/johto.json", { with: { type: "json" } })).default;
  const areaIds = new Set(johto.areas.map((a) => a.id));
  assert.deepEqual(JOHTO_LEGENDARIES.map((l) => l.species), ["Raikou", "Entei", "Suicune", "Lugia", "Ho-Oh", "Celebi"]);
  for (const l of JOHTO_LEGENDARIES) {
    for (const key of ["id", "species", "title", "area", "location", "level", "minBadges", "types"]) assert.ok(key in l, `${l.id} has ${key}`);
    assert.ok(areaIds.has(l.area), `${l.area} is a Johto place`);
    assert.ok(catalog.pokemon[l.species.toLowerCase().replace(/[^a-z0-9]/g, "")], `${l.species} is a known species`);
    assert.ok(l.minBadges >= 1 && l.minBadges <= 8);
  }
  assert.deepEqual(legendariesFor({}), LEGENDARIES, "a Kanto-only player sees none of Johto's");
  assert.equal(legendariesFor({ regionsOpen: ["johto"] }).length, LEGENDARIES.length + 6);
  assert.equal(legendariesFor({ simulated: true, regionsOpen: ["johto"] }).length, LEGENDARIES.length + 6);
});

test("every Johto trainer has a picture that exists", async () => {
  const { existsSync } = await import("node:fs");
  const all = [...trainers.gyms, ...Object.values(trainers.gymTrainers).flat(), ...trainers.league, ...trainers.rival];
  for (const t of all) {
    assert.ok(t.pic, `${t.name} (${t.class}) has a picture`);
    assert.ok(existsSync(new URL(`../public/emerald/trainers/${t.pic}.png`, import.meta.url)), `${t.pic}.png exists`);
  }
});

test("every Johto place and badge has its art", async () => {
  const { existsSync } = await import("node:fs");
  const johto = (await import("../shared/data/johto.json", { with: { type: "json" } })).default;
  for (const a of johto.areas) assert.ok(existsSync(new URL(`../public/emerald/scenes/${a.id}.png`, import.meta.url)), `${a.id} has a scene`);
  for (const b of progress.johto.badges)
    for (const suffix of ["", "-locked"]) assert.ok(existsSync(new URL(`../public/emerald/badges/${b.id}${suffix}.png`, import.meta.url)), `${b.id}${suffix} badge`);
});

test("Johto's level cap never falls: Pryce's ace (34) is below Jasmine's (35)", async () => {
  const { levelCapIn } = await import("../shared/region-progress.js");
  const got = (n) => levelCapIn({ badges: progress.johto.badges.slice(0, n).map((b) => b.id) }, "johto");
  assert.equal(got(5), 35, "next is Jasmine");
  assert.equal(got(6), 35, "next is Pryce: keeps Jasmine's cap");
  assert.equal(got(7), 41);
  const caps = [0, 1, 2, 3, 4, 5, 6, 7].map(got);
  caps.forEach((c, i) => i && assert.ok(c >= caps[i - 1], `cap ${i}`));
});
