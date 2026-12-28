import { test } from "node:test";
import assert from "node:assert/strict";
import { caughtDexEntry } from "../src/catch-dex-entry.js";
import { createGuestClient, GUEST_KEY } from "../src/guest.js";
import { setup } from "./test-support/hoenn-journey.js";

test("the reveal compares the caught list, ignoring prior sightings", () => {
  const before = { pokedex: { seen: ["shinx"], caught: [], shiny: [] } };
  const after = { pokedex: { caught: ["shinx"] } };
  const pokemon = { species: "Shinx", nickname: "Spark" };
  assert.deepEqual(caughtDexEntry(before, after, pokemon), { number: "403", name: "Shinx" });
  assert.deepEqual(caughtDexEntry(before, { pokedex: { caught: ["bulbasaur"] } }, { species: "Bulbasaur" }), { number: "001", name: "Bulbasaur" });
  assert.equal(caughtDexEntry(after, after, { ...pokemon, shiny: true }), null);
  assert.equal(caughtDexEntry({ pokedex: { caught: ["Shinx"] } }, after, pokemon), null);
  assert.equal(caughtDexEntry({ ...before, party: [pokemon] }, after, pokemon), null);
  assert.equal(caughtDexEntry(before, after, null), null);
  assert.equal(caughtDexEntry(before, before, pokemon), null);
  assert.equal(caughtDexEntry(null, after, pokemon), null);
});

test("existing catch responses need no additional server or local fields", () => {
  const { store, client } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], badges: [], master: 1 });
  data.player.trainerBattles.rival.done = [];
  store.setItem(GUEST_KEY, JSON.stringify(data));
  const started = client.api("expedition", { region: "route-1", method: "land" });
  const before = started.player;
  const result = createGuestClient(store).api("catch", { ball: "master" });
  const entry = caughtDexEntry(before, result.player, result.caught);
  assert.equal(entry?.name, result.caught.species);
  assert.equal(caughtDexEntry(result.player, result.player, result.caught), null);
});
