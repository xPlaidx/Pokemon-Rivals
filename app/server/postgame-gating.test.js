import test from "node:test";
import assert from "node:assert/strict";
import { areaFor, availableTables, tablesFor, encounterFor, speciesAt } from "../shared/expeditions.js";
import { rarityShare, favoredTypes } from "../shared/idle-bonus.js";

const player = (extra = {}) => ({ regionsOpen: ["johto", "hoenn"], badges: [], party: [], teamIds: [], pokedex: { seen: [], caught: [] }, ...extra });
const postgameMaps = (a) => a.tables.filter((t) => t.requiresChampion).map((t) => t.map);

test("post-game tables stay closed until that region's Champion is beaten", () => {
  const safari = areaFor("hoenn-safari-zone"), p = player();
  assert.ok(postgameMaps(safari).length > 0);
  assert.ok(availableTables(safari, p).every((t) => !t.requiresChampion));
  // Another region's Champion does not open Hoenn's post-game.
  p.regionChampions = ["johto"];
  assert.ok(availableTables(safari, p).every((t) => !t.requiresChampion));
});

test("Champion is read from the older per-region battle record too (existing saves)", () => {
  const safari = areaFor("hoenn-safari-zone");
  const legacy = player({ trainerBattles: { rival: { done: ["champion-hoenn"] } } });
  assert.ok(availableTables(safari, legacy).some((t) => t.requiresChampion));
  const listed = player({ regionChampions: ["hoenn"] });
  assert.ok(availableTables(safari, listed).some((t) => t.requiresChampion));
});

test("every pool that feeds from tables honours the post-game gate", () => {
  const p = player(), id = "hoenn-safari-zone";
  const closed = new Set(tablesFor(id, "land", undefined, p).flatMap((t) => t.slots.map((s) => s.species)));
  const gatedOnly = areaFor(id).tables.filter((t) => t.requiresChampion && t.method === "land").flatMap((t) => t.slots.map((s) => s.species)).filter((s) => !closed.has(s));
  assert.ok(gatedOnly.length, "fixture needs a post-game-only species");
  const species = new Set(speciesAt(areaFor(id), p));
  for (const s of gatedOnly) assert.ok(!species.has(s), `${s} listed before Champion`);
  for (let i = 0; i < 300; i++) assert.ok(!gatedOnly.includes(encounterFor(id, (n) => Math.floor(Math.random() * n), { method: "land", player: p }).species));
  // Idle bonus helpers see the same closed pool.
  for (const s of gatedOnly) assert.equal(rarityShare(id, "land", s, p), 0);
  assert.ok(favoredTypes(id, "land", p).length);
  // Opening the region's Champion reveals them.
  const open = player({ regionChampions: ["hoenn"] });
  assert.ok(gatedOnly.some((s) => speciesAt(areaFor(id), open).includes(s)));
  assert.ok(gatedOnly.some((s) => rarityShare(id, "land", s, open) > 0));
});

test("locked post-game species are listed for the UI until Champion", async () => {
  const { lockedSpeciesAt } = await import("../shared/expeditions.js");
  const safari = areaFor("hoenn-safari-zone"), p = player();
  const locked = lockedSpeciesAt(safari, p);
  assert.ok(locked.length);
  assert.ok(locked.every((s) => !speciesAt(safari, p).includes(s)));
  assert.deepEqual(lockedSpeciesAt(safari, player({ regionChampions: ["hoenn"] })), []);
});
