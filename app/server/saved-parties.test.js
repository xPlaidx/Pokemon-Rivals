import test from "node:test";
import assert from "node:assert/strict";
import { setup } from "./test-support/hoenn-journey.js";
import { GUEST_KEY, createGuestClient } from "../src/guest.js";
import { applyParty, storageSlots } from "../shared/storage.js";
import { updateSavedParties } from "../shared/saved-parties.js";
import { battleRoomFixture } from "./test-support/battle-room-fixture.js";

const use = row => ({ action: "use", id: row.id, revision: row.revision });
const snapshot = p => ({ teamIds: [...p.teamIds], boxSlots: storageSlots(p), mons: structuredClone(p.party), items: structuredClone(p.items), builds: structuredClone(p.builds) });

test("ordered presets keep unrelated slots, owned Pokémon and items untouched; stale writes never switch", () => {
  const { store } = setup(), p = JSON.parse(store.getItem(GUEST_KEY)).player;
  const chosen = [p.teamIds[2], p.teamIds[0]], alternative = [p.teamIds[1], p.teamIds[5]], unrelated = p.teamIds[4];
  applyParty(p, chosen);
  updateSavedParties(p, { action: "save", name: "Story", expectedIds: chosen });
  const old = p.savedParties[0];
  applyParty(p, alternative);
  const before = snapshot(p), slot = before.boxSlots.indexOf(unrelated);
  updateSavedParties(p, use(old));
  assert.deepEqual(p.teamIds, chosen);
  assert.equal(p.boxSlots[slot], unrelated);
  assert.deepEqual(p.party, before.mons);
  assert.deepEqual(p.items, before.items);
  assert.deepEqual(p.builds, before.builds);
  applyParty(p, alternative);
  updateSavedParties(p, { action:"overwrite", id: old.id, revision: old.revision, expectedIds: alternative });
  assert.throws(() => updateSavedParties(p, use(old)), /changed/);
  assert.deepEqual(p.teamIds, alternative);
});

test("locked, away, Day Care and missing Pokémon leave active roster and box layout untouched", () => {
  const { store } = setup(), p = JSON.parse(store.getItem(GUEST_KEY)).player;
  const ids = [p.teamIds[1], p.teamIds[0]];
  applyParty(p, ids);
  updateSavedParties(p, { action: "save", name: "Hunt", expectedIds: ids });
  applyParty(p, [ids[1]]);
  const row = p.savedParties[0];
  const verify = (condition, match, options) => {
    const q = { ...structuredClone(p), ...condition };
    const before = snapshot(q);
    assert.throws(() => updateSavedParties(q, use(row), options), match);
    assert.deepEqual(snapshot(q), before);
  };
  verify({}, /battle/, { battleInProgress: true });
  verify({ encounter: {} }, /encounter/);
  verify({ leagueRun: { active: true } }, /League run/);
  verify({ gymRun: { active: true } }, /Gym/);
  verify({ idleExpedition: { away: [ids[0]] } }, /away/);
  verify({ daycare: { pairs: [{ a: ids[0] }] } }, /Day Care/);
  verify({ party: p.party.filter(x => x.id !== ids[0]) }, /no longer/);
  assert.throws(() => updateSavedParties(p, { action:"save", name:"Hunt", expectedIds:[] }), /active party changed/);
  assert.throws(() => updateSavedParties(p, { action:"save", name:" hunt ", expectedIds:p.teamIds }), /already/);
});

test("local play persists create, rename, use and delete across guest client reloads", () => {
  const { store, client } = setup();
  const first = client.api("me").teamIds;
  const reversed = [...first].reverse();
  client.api("party", { ids: reversed });
  const saved = client.api("party/saved", { action:"save", name:"Reverse", expectedIds:reversed });
  assert.equal(saved.savedPartiesVersion, 1);
  const row = saved.savedParties[0];
  client.api("party", { ids:first });
  const reloaded = createGuestClient(store);
  assert.deepEqual(reloaded.api("me").savedParties[0].ids, reversed);
  const used = reloaded.api("party/saved", use(row));
  assert.deepEqual(used.teamIds, reversed);
  const renamed = reloaded.api("party/saved", { action:"rename", id:row.id, revision:row.revision, name:"Hunt Team" }).savedParties[0];
  assert.equal(renamed.name, "Hunt Team");
  reloaded.api("party/saved", { action:"delete", id:row.id, revision:renamed.revision });
  assert.deepEqual(createGuestClient(store).api("me").savedParties, []);
});

test("signed-in presets are account-scoped and persisted; old party route still works", async t => {
  const fixture = await battleRoomFixture(fn => t.after(fn));
  const health = await fixture.ok("health");
  assert.equal(health.savedParties, 1);
  const p = await fixture.ok("me", undefined, 0);
  assert.equal(p.savedPartiesVersion, 1);
  const ids = [p.teamIds[3], p.teamIds[0]];
  await fixture.ok("party", { ids }, 0);
  const save = await fixture.ok("party/saved", { action:"save", name:"Hunt Team", expectedIds:ids }, 0);
  const row = save.savedParties[0];
  await fixture.ok("party", { ids:p.teamIds }, 0);
  const foreign = await fixture.call("party/saved", use(row), 1);
  assert.equal(foreign.status, 400);
  assert.equal((await fixture.ok("me", undefined, 1)).savedParties, undefined);
  await fixture.ok("party/saved", use(row), 0);
  const restored = await fixture.ok("me", undefined, 0);
  assert.deepEqual(restored.teamIds, ids);
  assert.deepEqual(restored.savedParties[0].ids, ids);
});
