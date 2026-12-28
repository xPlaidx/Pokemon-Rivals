import test from "node:test";
import assert from "node:assert/strict";
import { guestSaveFromAccount } from "../shared/save-export.js";
import { createBackupFromSave, parseBackup, restoreBackup } from "../src/backup.js";
import { createGuestClient, GUEST_KEY } from "../src/guest.js";

class Store {
  constructor() { this.m = new Map(); }
  get length() { return this.m.size; }
  key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}
const account = () => ({
  name: "Ash", trainerId: "t-1", tickets: 4, research: 900, money: 12345,
  party: [{ id: "a", species: "Pikachu", level: 40, xp: 0 }, { id: "b", species: "Rattata", level: 12, xp: 0 }],
  teamIds: ["a"], friends: ["Misty"], friendRecords: { Misty: { wins: 1, losses: 0 } }, friendActivity: [{ kind: "trade" }], rewards: ["ROOM1"],
  thanksGifts: { "thanks-2026-11": { at: 1, seen: true } }, encounter: { species: "Pidgey" }, items: { potion: 3 }, pokedex: { seen: ["pikachu"], caught: ["pikachu"] },
});

test("an account save becomes a Guest save without the online-only parts", () => {
  const save = guestSaveFromAccount(account());
  assert.equal(save.version, 1);
  const p = save.player;
  assert.equal(p.guest, true);
  assert.deepEqual(p.friends, []);
  assert.equal(p.friendRecords, undefined);
  assert.equal(p.encounter, null);
  assert.equal(p.party.length, 2);
  assert.equal(p.items.potion, 3);
  assert.throws(() => guestSaveFromAccount({}), /no save/);
});
test("the exported file restores on a device and opens as a playable Guest save", async () => {
  const backup = await createBackupFromSave(guestSaveFromAccount(account()), "1.3.8");
  const parsed = await parseBackup(JSON.stringify(backup));
  assert.equal(parsed.mode, "Local");
  assert.equal(parsed.trainerName, "Ash");
  const store = new Store();
  restoreBackup(store, parsed);
  assert.equal(store.getItem("rivals.mode"), "guest");
  assert.ok(store.getItem(GUEST_KEY));
  const view = createGuestClient(store).api("me");
  assert.equal(view.name, "Ash");
  assert.equal(view.party.length, 2);
  assert.equal(view.research, 900);
});
test("a tampered export is refused", async () => {
  const backup = await createBackupFromSave(guestSaveFromAccount(account()), "1.3.8");
  backup.save.entries["rivals.guest.v1"] = backup.save.entries["rivals.guest.v1"].replace("Ash", "Mew");
  await assert.rejects(() => parseBackup(JSON.stringify(backup)), /damaged/);
});
