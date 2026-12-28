import test from "node:test";
import assert from "node:assert/strict";
import { createGuestClient } from "../src/guest.js";

test("the party order is the battle order: the first Pokémon in the party leads", () => {
  let raw;
  const store = { getItem: () => raw || null, setItem: (k, v) => (raw = v) },
    c = createGuestClient(store, { simulated: false });
  c.start("Squirtle");
  const edit = (fn) => {
    const d = JSON.parse(raw);
    fn(d);
    raw = JSON.stringify(d);
  };
  edit((d) => {
    d.player.party.push({ ...d.player.party[0], id: "second", species: "Bulbasaur", level: 5 });
    d.player.teamIds.push("second");
    d.player.tickets = 5;
  });
  const first = JSON.parse(raw).player.party[0].id;
  // Move Squirtle out of the first slot.
  const moved = c.api("party", { ids: ["second", first] });
  assert.deepEqual(moved.teamIds, ["second", first]);
  const started = c.api("trainer/battle", { id: "bug-catcher-rick" });
  assert.equal(started.battle.self.species, "Bulbasaur", "the new first Pokémon leads the battle");
});

test("a wild encounter also leads with the first Pokémon in the party", () => {
  let raw;
  const store = { getItem: () => raw || null, setItem: (k, v) => (raw = v) },
    c = createGuestClient(store, { simulated: false });
  c.start("Squirtle");
  const edit = (fn) => {
    const d = JSON.parse(raw);
    fn(d);
    raw = JSON.stringify(d);
  };
  edit((d) => {
    d.player.party.push({ ...d.player.party[0], id: "second", species: "Bulbasaur", level: 5 });
    d.player.teamIds.push("second");
  });
  const first = JSON.parse(raw).player.party[0].id;
  c.api("party", { ids: ["second", first] });
  const r = c.api("expedition", { region: "route-1" });
  assert.equal(r.battle.self.species, "Bulbasaur");
});
