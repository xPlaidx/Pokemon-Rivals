import { test } from "node:test";
import assert from "node:assert/strict";
import { createGuestClient, GUEST_KEY } from "../src/guest.js";
function memory() {
  const values = new Map();
  return {
    getItem: (k) => values.get(k) || null,
    setItem: (k, v) => values.set(k, String(v)),
    removeItem: (k) => values.delete(k),
  };
}
test("guest is local, persistent and resumes the exact Gen III battle state", () => {
  const storage = memory();
  const client = createGuestClient(storage);
  const first = client.start("Bulbasaur");
  assert.equal(first.name, "Guest");
  assert.equal(client.api("battle"), null);
  assert.equal(first.party.length, 1);
  assert.equal(first.tickets, 7);
  assert.equal(first.party[0].species, "Bulbasaur");
  assert.equal(first.party[0].ability, "Overgrow");
  assert.equal(client.start("Squirtle").party[0].species, "Bulbasaur");
  assert.deepEqual(client.api("rooms"), []);
  assert.throws(() => client.api("rooms", { mode: "owned" }), /account/);
  const battle = client.api("battle", {});
  assert.equal(battle.turn, 1);
  const turn = client.api("move", { choice: "move 2" });
  assert.equal(turn.battle.turn, 2);
  const fresh = createGuestClient(storage);
  const restored = fresh.api("battle");
  assert.equal(restored.turn, 2);
  assert.equal(restored.self.hp, turn.battle.self.hp);
  assert.deepEqual(restored.request, turn.battle.request);
  assert.throws(() => fresh.api("party", { ids: [] }), /battle/);
  fresh.api("flee", {});
  assert.throws(() => fresh.api("party", { ids: ["invented"] }), /owned/);
  const expedition = fresh.api("expedition", { region: "forest" });
  assert.equal(expedition.player.tickets, 7); // active play is free
  assert.equal(expedition.player.expeditionLocation, "forest");
  assert.equal(expedition.player.hunt.encounters, 1);
  assert.equal(
    expedition.player.hunt.shinies,
    expedition.player.encounter.shiny ? 1 : 0,
  );
  assert.equal(
    expedition.player.hunt.sinceShiny,
    expedition.player.encounter.shiny ? 0 : 1,
  );
  assert.equal(fresh.api("me").hunt.encounters, 1);
  assert.equal(expedition.player.party[0].xp, 0);
  assert.ok(expedition.player.encounter);
  assert.throws(
    () => fresh.api("expedition", { region: "forest" }),
    /current encounter/,
  );
  assert.equal(fresh.api("me").tickets, 7);
  const after = fresh.api("catch", { ball: "basic" });
  assert.equal(after.player.balls, 9);
  assert.ok(after.message);
  assert.equal(JSON.parse(storage.getItem(GUEST_KEY)).version, 1);
});
test("guest storage errors are surfaced without silently replacing the save", () => {
  const storage = memory();
  storage.setItem(GUEST_KEY, "bad-json");
  assert.throws(
    () => createGuestClient(storage).start("Bulbasaur"),
    /kept unchanged/,
  );
  assert.equal(storage.getItem(GUEST_KEY), "bad-json");
  const blocked = {
    getItem: () => null,
    setItem: () => {
      throw Error("quota");
    },
  };
  assert.throws(
    () => createGuestClient(blocked).start("Bulbasaur"),
    /could not save/,
  );
});
test("guest preserves inventory and collection when recovering a legacy minified battle", () => {
  const storage = memory(),
    client = createGuestClient(storage);
  client.start("Bulbasaur");
  client.api("expedition", { region: "forest" });
  const before = JSON.parse(storage.getItem(GUEST_KEY));
  storage.setItem(
    GUEST_KEY,
    JSON.stringify(before).replaceAll("[Pokemon:", "[legacy:"),
  );
  const after = client.api("me");
  assert.equal(after.tickets, before.player.tickets);
  assert.deepEqual(
    after.party.map((c) => c.id),
    before.player.party.map((c) => c.id),
  );
  const b = client.api("battle");
  assert.match(b.notice, /restarted after an app update/);
  assert.equal(b.turn, 1);
  assert.equal(client.api("move", { choice: "move 2" }).battle.turn, 2);
});
