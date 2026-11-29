import { applyMoveSplitTo } from "../shared/move-split.js";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { Battle, Dex } from "@pkmn/sim";
import { areasOf, areaFor, assertArea, encounterFor, tablesFor, availableTables } from "../shared/expeditions.js";
import { areaUnlocked, assertApproach, unlockedMethods, trainerThreshold } from "../shared/trainer-progress.js";
import { createGuestClient, GUEST_KEY } from "../src/guest.js";
import { startIdle, settleIdle, IDLE_DURATION } from "../shared/idle.js";
import { battleEnvironment } from "../shared/battle-environment.js";
import { regionBadges } from "../shared/region-progress.js";
const online = createRequire(import.meta.url)("pokemon-showdown");
applyMoveSplitTo(online.Dex);
const player = () => ({
  name: "HoennQA", trainerId: "hoenn-qa", regionsOpen: ["johto", "hoenn"], badges: [],
  party: [{ id: "a", species: "Bulbasaur", level: 15, xp: 0 }], teamIds: ["a"],
  tickets: 7, balls: 20, great: 0, ultra: 0, items: {}, research: 0, candies: 0,
  trainer: { xp: trainerThreshold(40), sources: {}, areas: [], monLevels: {} },
  pokedex: { seen: [], caught: [] },
});
const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) || null, setItem: (k, v) => m.set(k, v) }; };

test("Hoenn registers 76 destinations and all seven methods draw only source slots and levels", () => {
  const areas = areasOf("hoenn");
  assert.equal(areas.length, 76);
  assert.equal(areas.filter((a) => a.tables.length).length, 62);
  const methods = new Set();
  let state = 1; const rand = (n) => (state = (state * 48271) % 2147483647) % n;
  for (const area of areas) {
    for (const method of area.methods) {
      methods.add(method);
      for (let i = 0; i < 15; i++) {
        const e = encounterFor(area.id, rand, { method, player: { simulated: true } });
        assert.ok(tablesFor(area.id, method).some((t) => t.map === e.map && t.slots.some((s) => s.species === e.species && e.level >= s.minLevel && e.level <= s.maxLevel)));
      }
    }
  }
  assert.deepEqual([...methods].sort(), ["land", "surf", "old-rod", "good-rod", "super-rod", "rock-smash", "dive"].sort());
  for (const id of ["hoenn-route-124", "hoenn-route-126"]) {
    assert.equal(areaFor(id).defaultMethod, "surf");
    const [dive] = tablesFor(id, "dive");
    assert.deepEqual(dive.slots.map((s) => [s.species, s.minLevel, s.maxLevel, s.weight]), [
      ["Clamperl", 20, 30, 60], ["Chinchou", 20, 30, 30], ["Clamperl", 30, 35, 5], ["Relicanth", 30, 35, 4], ["Relicanth", 30, 35, 1],
    ]);
    assert.equal(dive.encounterRate, 4);
  }
  assert.equal(tablesFor("hoenn-altering-cave", "land").length, 1);
  assert.deepEqual([...new Set(tablesFor("hoenn-altering-cave", "land")[0].slots.map((s) => s.species))], ["Zubat"]);
});

test("Hoenn region, location and method gates reject closed players and use Hoenn badges", () => {
  const p = player(), route = areaFor("hoenn-route-102");
  assert.throws(() => assertArea(route.id, "land", {}), /coming soon/);
  assert.equal(areaUnlocked({}, route), false);
  assert.ok(areaUnlocked(p, route));
  assert.ok(!unlockedMethods(route, p).includes("surf"));
  p.badges = ["boulder", "cascade", "thunder", "rainbow", "soul", "marsh", "volcano", "earth"];
  assert.throws(() => assertApproach(p, route.id, "surf"), /Balance Badge/);
  p.badges.push("balance");
  assert.doesNotThrow(() => assertApproach(p, route.id, "surf"));
  p.badges = regionBadges("hoenn").slice(0, 6).map((b) => b.id);
  assert.throws(() => assertApproach(p, "hoenn-route-124", "dive"), /Mind Badge/);
  p.badges.push("mind");
  assert.doesNotThrow(() => assertApproach(p, "hoenn-route-124", "dive"));
  p.badges = ["stone", "knuckle"];
  assert.throws(() => assertApproach(p, "hoenn-granite-cave", "rock-smash"), /Dynamo Badge/);
  p.badges.push("dynamo");
  assert.doesNotThrow(() => assertApproach(p, "hoenn-granite-cave", "rock-smash"));
  assert.ok(unlockedMethods(areaFor("hoenn-route-124"), { simulated: true }).includes("dive"));
});

test("postgame caves and Safari expansion tables require Hoenn Champion", () => {
  const p = player(); p.badges = regionBadges("hoenn").map((b) => b.id);
  const cave = areaFor("hoenn-desert-underpass"), safari = areaFor("hoenn-safari-zone");
  assert.equal(areaUnlocked(p, cave), false);
  assert.throws(() => assertApproach(p, cave.id, "land"), /Hoenn Champion/);
  assert.ok(availableTables(safari, p).every((t) => !/SOUTHEAST|NORTHEAST/.test(t.map)));
  p.regionChampions = ["hoenn"];
  assert.ok(areaUnlocked(p, cave));
  assert.ok(availableTables(safari, p).some((t) => /SOUTHEAST/.test(t.map)));
});

test("Feebas uses Emerald's level 20–25 range with every fishing rod", () => {
  for (const method of ["old-rod", "good-rod", "super-rod"]) {
    const feebas = tablesFor("hoenn-route-119", method).flatMap(t => t.slots.filter(s => s.species === "Feebas"));
    assert.ok(feebas.length);
    assert.ok(feebas.every(s => s.minLevel === 20 && s.maxLevel === 25));
  }
});

test("guest active Hoenn encounters persist and over-cap party members are scaled to the cap", () => {
  const storage = memory(), client = createGuestClient(storage);
  client.start();
  const data = JSON.parse(storage.getItem(GUEST_KEY));
  Object.assign(data.player, player());
  data.player.party.unshift({ id: "high", species: "Charizard", level: 50, xp: 0 });
  data.player.teamIds.unshift("high");
  storage.setItem(GUEST_KEY, JSON.stringify(data));
  const result = client.api("expedition", { region: "hoenn-route-101", method: "land" });
  assert.equal(result.battle.party.length, 2, "nobody is left behind");
  assert.equal(result.battle.party[0].id, "high");
  assert.equal(result.battle.self.scaled, true);
  assert.ok(result.battle.self.level < 50, `scaled to the cap, not Lv. 50: ${result.battle.self.level}`);
  assert.equal(result.player.encounter.area, "hoenn-route-101");
  assert.ok(["Wurmple", "Poochyena", "Zigzagoon"].includes(result.player.encounter.species));
  assert.equal(JSON.parse(storage.getItem(GUEST_KEY)).player.encounter.area, "hoenn-route-101");
});

test("closed-region active and idle rejections preserve resources", () => {
  const p = player(); p.regionsOpen = [];
  const before = JSON.stringify(p);
  assert.throws(() => startIdle(p, { region: "hoenn-route-101", team: ["a"], balls: 2 }), /coming soon/);
  assert.equal(JSON.stringify(p), before);
  const storage = memory(), client = createGuestClient(storage); client.start();
  const data = JSON.parse(storage.getItem(GUEST_KEY)); Object.assign(data.player, p); storage.setItem(GUEST_KEY, JSON.stringify(data));
  const saved = storage.getItem(GUEST_KEY);
  assert.throws(() => client.api("expedition", { region: "hoenn-route-101", method: "land" }), /coming soon/);
  assert.equal(storage.getItem(GUEST_KEY), saved);
});

test("Hoenn idle accepts an eligible boxed team and settles identically in both engines, once", () => {
  const p = player(); p.party.unshift({ id: "high", species: "Charizard", level: 50, xp: 0 }); p.teamIds = ["high"];
  startIdle(p, { region: "hoenn-route-101", method: "land", team: ["a"], balls: 0, great: 0 }, 100, "hoenn-idle", 1234);
  const q = structuredClone(p);
  assert.equal(p.idleExpedition.team[0].id, "a");
  settleIdle(p, { Battle, dex: Dex.mod("gen4") }, 100 + IDLE_DURATION);
  settleIdle(q, { Battle: online.Battle, dex: online.Dex.mod("gen4") }, 100 + IDLE_DURATION);
  assert.deepEqual(p, q);
  assert.ok(p.idleSummary.encounters.length > 0);
  assert.ok(p.idleSummary.encounters.every((e) => ["Wurmple", "Poochyena", "Zigzagoon"].includes(e.species)));
  const saved = JSON.stringify(p); settleIdle(p, { Battle, dex: Dex.mod("gen4") }, 100 + IDLE_DURATION * 2);
  assert.equal(JSON.stringify(p), saved);
});

test("all 76 Hoenn scenes and the Dive battle background have pinned original-map provenance", async () => {
  const manifest = JSON.parse(await readFile("public/emerald/hoenn-scenes.json"));
  assert.equal(manifest.commit, "731ad5bfd6e6f265508d0efcca0ba42f9dcf5881");
  assert.equal(manifest.scenes.length, 76);
  assert.equal(new Set(manifest.scenes.map((s) => s.sha256)).size, 76);
  for (const area of areasOf("hoenn")) {
    const scene = manifest.scenes.find((s) => s.id === area.id);
    const bytes = await readFile(`public/${scene.path}`);
    assert.equal(createHash("sha256").update(bytes).digest("hex"), scene.sha256, area.id);
    assert.ok(manifest.inputs.some((i) => i.path === `data/maps/${scene.sourceMap}/map.json`));
    assert.ok(scene.crop.width > 0 && scene.crop.height > 0);
  }
  const env = battleEnvironment({ area: "hoenn-route-124", method: "dive" });
  assert.equal(env.background, "underwater");
  const bytes = await readFile(`public/emerald/battle/${env.background}.png`);
  assert.equal(bytes.readUInt32BE(16), 256);
});
