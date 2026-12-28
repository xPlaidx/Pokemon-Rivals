import { test } from "node:test";
import assert from "node:assert/strict";
import {
  browserStore,
  createBackup,
  parseBackup,
  restoreBackup,
  runBackup,
  runDailyBackup,
  lastBackup,
  backupFileName,
  KEEP_DAILY,
} from "../src/backup.js";
import { createGuestClient } from "../src/guest.js";

function memory() {
  const values = new Map();
  return {
    get length() {
      return values.size;
    },
    key: (i) => [...values.keys()][i] ?? null,
    getItem: (k) => (values.has(k) ? values.get(k) : null),
    setItem: (k, v) => values.set(k, String(v)),
    removeItem: (k) => values.delete(k),
  };
}
function seeded() {
  const storage = memory();
  createGuestClient(storage).start("Bulbasaur");
  storage.setItem("rivals.icon", "emerald-gem");
  return storage;
}

test("file names sort by time and use the .rivalsave extension", () => {
  assert.equal(
    backupFileName(new Date(2026, 10, 6, 9, 5)),
    "Rivals-Backup-2026-11-06-0905.rivalsave",
  );
});

test("a backup verifies, summarises the save and round-trips", async () => {
  const storage = seeded();
  const backup = await createBackup(storage, "Alpha 0.1");
  assert.equal(backup.trainerName, "Local");
  assert.equal(backup.pokemon, 1);
  const parsed = await parseBackup(JSON.stringify(backup));
  const original = storage.getItem("rivals.guest.v1");
  storage.setItem("rivals.guest.v1", "{}");
  storage.setItem("rivals.icon", "classic");
  restoreBackup(storage, parsed);
  assert.equal(storage.getItem("rivals.guest.v1"), original);
  assert.equal(storage.getItem("rivals.icon"), "emerald-gem");
  assert.ok(storage.getItem("rivals.backup.safety"), "safety copy kept");
});

test("damaged, foreign and newer files are refused", async () => {
  const storage = seeded();
  const backup = await createBackup(storage, "Alpha 0.1");
  const tampered = structuredClone(backup);
  tampered.save.entries["rivals.guest.v1"] += " ";
  await assert.rejects(parseBackup(JSON.stringify(tampered)), /damaged/);
  await assert.rejects(parseBackup("not json"), /not a Pokemon Rivals backup/);
  await assert.rejects(parseBackup('{"format":"other"}'), /not a Pokemon Rivals backup/);
  await assert.rejects(
    parseBackup(JSON.stringify({ ...backup, backupVersion: 99 })),
    /newer version/,
  );
});

test("daily backup runs once a day, skips unchanged saves and keeps seven", async () => {
  const storage = seeded();
  const store = browserStore(storage);
  const day = (n) => new Date(2026, 10, n, 9, 0);
  assert.equal(
    (await runDailyBackup({ storage, store, appVersion: "a", now: day(1) }))
      .status,
    "saved",
  );
  assert.equal(
    (await runDailyBackup({ storage, store, appVersion: "a", now: day(1) }))
      .reason,
    "already-today",
  );
  assert.equal(
    (await runDailyBackup({ storage, store, appVersion: "a", now: day(2) }))
      .status,
    "unchanged",
  );
  assert.equal(lastBackup(storage).date, "2026-11-02");
  for (let n = 3; n <= 14; n++) {
    storage.setItem("rivals.icon", "v" + n); // changes the save each day
    await runDailyBackup({ storage, store, appVersion: "a", now: day(n) });
  }
  const files = await store.list("app");
  assert.equal(files.length, KEEP_DAILY);
  assert.equal(files[0].name, "Rivals-Backup-2026-11-14-0900.rivalsave");
});

test("backups are not recursive and never run without a save", async () => {
  const empty = memory();
  assert.equal(
    (await runBackup({ storage: empty, store: browserStore(empty), appVersion: "a" }))
      .status,
    "skipped",
  );
  const storage = seeded();
  const store = browserStore(storage);
  await runBackup({ storage, store, appVersion: "a" });
  const backup = await createBackup(storage, "a");
  assert.ok(!Object.keys(backup.save.entries).some((k) => k.startsWith("rivals.backup.")));
});

test("a folder that fails falls back to app storage", async () => {
  const storage = seeded();
  const base = browserStore(storage);
  const store = {
    ...base,
    status: async () => ({ hasFolder: true, available: false }),
    write: async (location, name, text) => {
      if (location === "folder") throw Error("gone");
      return base.write(location, name, text);
    },
  };
  const result = await runBackup({ storage, store, appVersion: "a" });
  assert.equal(result.location, "app");
  assert.equal(result.fellBack, true);
});
