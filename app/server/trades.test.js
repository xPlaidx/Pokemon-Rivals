import { test } from "node:test";
import assert from "node:assert/strict";
import { executeTrade, tradeBlock, tradeEvolution } from "../shared/trades.js";

const mon = (id, species, extra = {}) => ({ id, species, level: 30, xp: 0, ...extra });
const trainer = (name, party, teamIds) => ({
  name,
  party,
  teamIds,
  items: {},
  pokedex: { caught: [], seen: [] },
  trainer: { xp: 0 },
});

test("a trade swaps the two Pokémon, keeps their original trainer and takes the sent one's place", () => {
  const ash = trainer("Ash", [mon("a1", "Pidgey"), mon("a2", "Rattata")], ["a1", "a2"]);
  const gary = trainer("Gary", [mon("g1", "Eevee", { friendship: 180, heldItem: "oranberry" }), mon("g2", "Oddish")], ["g1", "g2"]);
  const r = executeTrade(ash, "a2", gary, "g1");
  assert.deepEqual(ash.party.map((c) => c.id).sort(), ["a1", "g1"]);
  assert.deepEqual(ash.teamIds, ["a1", "g1"], "the received Pokémon takes the sent one's party slot");
  assert.deepEqual(gary.teamIds, ["a2", "g2"]);
  const eevee = ash.party.find((c) => c.id === "g1");
  assert.equal(eevee.ot, "Gary");
  assert.equal(eevee.friendship, 180, "friendship travels with it (Gen 3 doesn't reset it)");
  assert.equal(eevee.heldItem, "oranberry");
  assert.equal(r.Ash.received.species, "Eevee");
  assert.equal(r.Gary.received.species, "Rattata");
  assert.ok(ash.pokedex.caught.includes("eevee"), "the Pokédex registers the new Pokémon");
});

test("trading evolves Kadabra, Machoke, Graveler and Haunter; trading back keeps the first trainer", () => {
  assert.equal(tradeEvolution(mon("x", "Kadabra"))?.target, "Alakazam");
  assert.equal(tradeEvolution(mon("x", "Pidgey")), null);
  const ash = trainer("Ash", [mon("a1", "Pidgey"), mon("a2", "Kadabra")], ["a1"]);
  const gary = trainer("Gary", [mon("g1", "Haunter"), mon("g2", "Oddish")], ["g1", "g2"]);
  const r = executeTrade(ash, "a2", gary, "g1");
  assert.equal(gary.party.find((c) => c.id === "a2").species, "Alakazam");
  assert.equal(ash.party.find((c) => c.id === "g1").species, "Gengar");
  assert.deepEqual(r.Gary.evolved, { from: "Kadabra", to: "Alakazam" });
  assert.equal(r.Gary.received.species, "Kadabra", "the animation shows it as it was sent");
  executeTrade(ash, "g1", gary, "a2");
  assert.equal(gary.party.find((c) => c.id === "g1").ot, "Gary", "a Pokémon traded home keeps its first trainer");
});

test("what can't be traded, and nothing changes when a trade is refused", () => {
  const ash = trainer("Ash", [mon("a1", "Pidgey"), mon("a2", "Rattata")], ["a1"]);
  assert.match(tradeBlock(ash, "a1"), /at least one Pokémon in your party/);
  assert.match(tradeBlock(ash, "zz"), /Choose a Pokémon you own/);
  assert.equal(tradeBlock(ash, "a2"), null);
  ash.idleExpedition = { team: [{ id: "a2" }] };
  assert.match(tradeBlock(ash, "a2"), /idle expedition/);
  const solo = trainer("Solo", [mon("s1", "Pidgey")], ["s1"]);
  assert.match(tradeBlock(solo, "s1"), /only Pokémon/);
  const gary = trainer("Gary", [mon("g1", "Eevee"), mon("g2", "Oddish")], ["g1", "g2"]);
  const before = JSON.stringify([ash, gary]);
  assert.throws(() => executeTrade(ash, "a2", gary, "g1"), /Ash: That Pokémon is on an idle expedition/);
  assert.equal(JSON.stringify([ash, gary]), before);
  assert.throws(() => executeTrade(ash, "a1", ash, "a2"), /yourself/);
});
