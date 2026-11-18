import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { regionReady, nextRegionReady, openRegion, REGION_STARTERS, regionBadges, levelCapIn, regionBadgeCount } from "../shared/region-progress.js";
import { trainerLevelCap, trainerThreshold, trainerLevel, addTrainerXP } from "../shared/trainer-progress.js";
import { ALL_AVATARS, avatarAvailable } from "../shared/trainer-portraits.js";
import { createGuestClient, GUEST_KEY } from "../src/guest.js";
import { storageSlots } from "../shared/storage.js";
const player = () => ({
  name: "HoennChampion", trainerId: "hoenn-unlock", regionsOpen: ["johto"], regionChampions: ["johto"],
  trainerBattles: { rival: { done: ["champion"] } }, party: [{ id: "a", species: "Charizard", level: 60, xp: 0 }], teamIds: ["a"],
  pokedex: { seen: [], caught: [] }, trainer: { xp: trainerThreshold(100), sources: {}, areas: [], monLevels: {} },
  tickets: 7, balls: 20, great: 0, research: 400, candies: 2, items: {}, badges: [],
});
test("Oak offers Hoenn only after opening Johto and beating its Champion; Johto still opens first", () => {
  const p = player();
  assert.equal(nextRegionReady(p), "hoenn");
  p.regionChampions = [];
  assert.equal(regionReady(p, "hoenn"), false);
  assert.throws(() => openRegion(p, "hoenn", "Treecko", { id: "s" }), /Johto.*Champion/);
  p.regionsOpen = []; p.regionChampions = ["johto"];
  assert.equal(regionReady(p, "hoenn"), false);
  assert.equal(nextRegionReady(p), "johto");
  assert.equal(nextRegionReady({}), null);
});
test("each Hoenn partner is free and Lv. 5 with the normal shiny odds, persists its region and Dex entry, and is granted once", () => {
  for (const starter of REGION_STARTERS.hoenn) {
    const p = player(), resources = [p.tickets, p.balls, p.research, p.candies];
    const { given, swaps } = openRegion(p, "hoenn", starter, { id: "starter", level: 99, shiny: true, xp: 1000 });
    assert.equal(given.species, starter); assert.equal(given.level, 5); assert.equal(given.xp, 0); assert.equal(given.shiny, true, "the partner keeps whatever shiny roll it was made with");
    assert.equal(given.region, "hoenn"); assert.equal(p.currentRegion, "hoenn"); assert.equal(p.regionStarters.hoenn, starter);
    assert.ok(p.pokedex.caught.includes(starter.toLowerCase()));
    assert.ok(p.teamIds.includes(given.id)); assert.equal(swaps[0].blocked.id, "a");
    assert.deepEqual([p.tickets, p.balls, p.research, p.candies], resources);
    const before = JSON.stringify(p);
    assert.throws(() => openRegion(p, "hoenn", starter, { id: "another" }), /already open/);
    assert.equal(JSON.stringify(p), before);
  }
});
test("invalid choices, duplicate receipts/IDs and active encounters reject without opening the region", () => {
  for (const [extra, starter] of [
    [{}, "Bulbasaur"],
    [{ regionStarters: { hoenn: "Mudkip" } }, "Treecko"],
    [{ encounter: { species: "Pidgey" } }, "Treecko"],
  ]) {
    const p = Object.assign(player(), extra), before = JSON.stringify(p);
    assert.throws(() => openRegion(p, "hoenn", starter, { id: "s" }));
    assert.equal(JSON.stringify(p), before);
  }
  const p = player(), before = JSON.stringify(p);
  assert.throws(() => openRegion(p, "hoenn", "Treecko", { id: "a" }), /new partner/);
  assert.equal(JSON.stringify(p), before);
});
test("the full-party guest unlock stores its starter in Collection and survives reload without a second gift", () => {
  const m = new Map(), storage = { getItem: k => m.get(k) || null, setItem: (k, v) => m.set(k, v) };
  const client = createGuestClient(storage); client.start();
  const data = JSON.parse(storage.getItem(GUEST_KEY)); Object.assign(data.player, player());
  for (let i = 1; i < 6; i++) data.player.party.push({ id: `p${i}`, species: "Pidgey", level: 10, xp: 0 });
  data.player.teamIds = data.player.party.map(c => c.id); storage.setItem(GUEST_KEY, JSON.stringify(data));
  const result = client.api("region/open", { region: "hoenn", starter: "Mudkip" });
  assert.equal(result.teamIds.length, 6); assert.equal(result.party.length, 7);
  const given = result.party.find(c => c.species === "Mudkip");
  assert.equal(given.level, 5); assert.equal(given.region, "hoenn");
  assert.ok(storageSlots(result).includes(given.id));
  assert.ok(given.ivs && given.nature && given.ability);
  const loaded = createGuestClient(storage).start();
  assert.equal(loaded.currentRegion, "hoenn"); assert.equal(loaded.party.filter(c => c.species === "Mudkip").length, 1);
  assert.throws(() => client.api("region/open", { region: "hoenn", starter: "Torchic" }), /already open/);
});
test("Trainer ceiling rises from 100 to 150 only on the sequential Hoenn unlock", () => {
  const p = player(); assert.equal(trainerLevelCap(p), 100);
  openRegion(p, "hoenn", "Treecko", { id: "s" });
  assert.equal(trainerLevelCap(p), 150);
  addTrainerXP(p, 9999999, "test"); assert.equal(trainerLevel(p), 150); assert.equal(p.trainer.xp, trainerThreshold(150));
  assert.equal(trainerLevelCap({ ...p, regionChampions: [] }), 100);
  assert.equal(trainerLevelCap({ ...p, regionsOpen: [] }), 50);
  assert.equal(trainerLevelCap({ simulated: true, regionsOpen: ["johto", "hoenn"] }), 150);
});
test("Hoenn caps and badge count are independent of Kanto/Johto and follow the Emerald leaders", () => {
  const p = player(); p.badges = ["boulder", "cascade", "thunder", "rainbow", "soul", "marsh", "volcano", "earth", "zephyr", "hive", "plain", "fog", "storm", "mineral", "glacier", "rising"];
  const caps = [15, 19, 24, 29, 31, 33, 42, 46, 58];
  const badges = regionBadges("hoenn");
  for (let i = 0; i <= 8; i++) {
    assert.equal(levelCapIn(p, "hoenn"), caps[i]); assert.equal(regionBadgeCount(p, "hoenn"), i);
    if (i < 8) p.badges.push(badges[i].id);
  }
  p.regionChampions.push("hoenn"); assert.equal(levelCapIn(p, "hoenn"), 100);
});
test("Brendan and May unlock with Hoenn, with complete original badge/portrait/sendout provenance", async () => {
  assert.deepEqual(ALL_AVATARS.filter(a => a.region === "hoenn").map(a => a.id), ["brendan", "may"]);
  const p = player();
  for (const id of ["brendan", "may"]) {
    assert.equal(avatarAvailable(p, id), false);
    assert.equal(avatarAvailable({ ...p, regionsOpen: ["johto", "hoenn"] }, id), true);
    assert.equal(avatarAvailable({ simulated: true, regionsOpen: ["johto", "hoenn"] }, id), true);
  }
  const manifest = JSON.parse(await readFile("public/emerald/hoenn-progression-art.json"));
  assert.equal(manifest.commit, "731ad5bfd6e6f265508d0efcca0ba42f9dcf5881"); assert.equal(manifest.outputs.length, 18);
  for (const a of manifest.outputs) {
    const bytes = await readFile(`public/${a.path}`);
    assert.equal(createHash("sha256").update(bytes).digest("hex"), a.sha256);
    assert.equal(bytes.readUInt32BE(16), a.width); assert.equal(bytes.readUInt32BE(20), a.height);
  }
});
