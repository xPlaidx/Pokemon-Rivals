import { test } from "node:test";
import assert from "node:assert/strict";
import { Battle, Dex } from "@pkmn/sim";
import { useBasePP, snapshot } from "../shared/battle.js";
import { ensureTraits, randomTraits } from "../shared/individuals.js";
import { renamePokemon, genderInfo } from "../shared/pokemon-identity.js";
import { createGuestClient, GUEST_KEY } from "../src/guest.js";
test("base Gen III PP is authoritative, spends on a turn, and survives serialization", () => {
  const b = new Battle({ formatid: "gen3customgame" });
  b.setPlayer("p1", {
    name: "A",
    team: [{ species: "Bulbasaur", moves: ["tackle", "growl"], level: 5 }],
  });
  b.setPlayer("p2", {
    name: "B",
    team: [{ species: "Rattata", moves: ["tackle"], level: 5 }],
  });
  useBasePP(b);
  assert.equal(snapshot(b).request.active[0].moves[0].maxpp, 35);
  assert.equal(b.p1.pokemon[0].moveSlots[1].maxpp, 40);
  b.choose("p1", "move 1");
  b.choose("p2", "move 1");
  assert.equal(b.p1.pokemon[0].moveSlots[0].pp, 34);
  const restored = Battle.fromJSON(JSON.parse(JSON.stringify(b.toJSON())));
  assert.equal(snapshot(restored).request.active[0].moves[0].pp, 34);
  assert.equal(snapshot(restored).request.active[0].moves[0].maxpp, 35);
  restored.destroy();
  b.destroy();
});
test("gender migrates once, respects single-gender/genderless species, and nickname validation preserves species", () => {
  const c = { species: "Bulbasaur", ...randomTraits("Bulbasaur", () => 0) };
  const gender = c.gender;
  ensureTraits(c, () => 255);
  assert.equal(c.gender, gender);
  assert.equal(randomTraits("Nidoran-F", () => 0).gender, "F");
  assert.equal(randomTraits("Magnemite", () => 0).gender, "N");
  assert.equal(genderInfo("Bulbasaur").female, 0.125);
  const p = { party: [{ id: "mine", species: "Bulbasaur" }] };
  renamePokemon(p, "mine", " Sprout ");
  assert.equal(p.party[0].nickname, "Sprout");
  assert.equal(p.party[0].species, "Bulbasaur");
  assert.throws(() => renamePokemon(p, "someone-else", "Oops"));
  assert.throws(() => renamePokemon(p, "mine", "x".repeat(13)));
  assert.throws(() => renamePokemon(p, "mine", "bad\nname"));
  renamePokemon(p, "mine", "");
  assert.equal(p.party[0].nickname, undefined);
});
test("local nickname API persists across client recreation without an account", () => {
  const store = new Map(),
    storage = {
      getItem: (k) => store.get(k) || null,
      setItem: (k, v) => store.set(k, v),
    };
  const client = createGuestClient(storage);
  client.start("Bulbasaur");
  const p = client.api("me");
  client.api("pokemon/name", { id: p.party[0].id, name: "Sprout" });
  assert.equal(
    createGuestClient(storage).api("me").party[0].nickname,
    "Sprout",
  );
  assert.ok(JSON.parse(storage.getItem(GUEST_KEY)).player.party[0].gender);
});

test("location sightings count actual active and idle encounters once, normalize aliases and never infer historical totals", () => {
  const map = new Map(),
    storage = {
      getItem: (k) => map.get(k) || null,
      setItem: (k, v) => map.set(k, v),
    },
    client = createGuestClient(storage, { simulated: true });
  let p = client.start("Bulbasaur");
  assert.equal(p.areaEncounters, undefined);
  let d = client.api("expedition", {
    region: "forest",
    areaEncounters: { total: 999999 },
  });
  const area = "forest";
  const total = (p) =>
    Object.values(p.areaEncounters.counts[area]).reduce(
      (n, c) => n + c.active + c.idle,
      0,
    );
  assert.equal(total(d.player), 1);
  client.api("battle");
  assert.equal(total(client.api("me")), 1);
  client.api("flee", {});
  client.api("idle/start", { region: "forest", balls: 5, great: 0 });
  p = client.api("idle/finish", {});
  assert.equal(total(p), 1 + p.idleSummary.encounters.length);
  const before = total(p);
  client.api("me");
  assert.equal(
    total(createGuestClient(storage, { simulated: true }).api("me")),
    before,
  );
});
