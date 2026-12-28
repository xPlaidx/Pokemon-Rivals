// Save backups: format, verification, restore and the once-a-day job.
// Everything here is plain data + a small "store" interface, so it runs the
// same in the iOS app (native folder bridge) and in a browser (localStorage).

export const BACKUP_FORMAT = "rivals-backup";
export const BACKUP_VERSION = 1;
export const BACKUP_PREFIX = "Rivals-Backup-";
export const BACKUP_EXT = ".rivalsave";
export const KEEP_DAILY = 7;
const GAME_PREFIX = "rivals.";
// Never part of a backup: the login token and the server it belongs to.
const SESSION_KEYS = ["rivals.token", "rivals.token.server"];
const BACKUP_META_PREFIX = "rivals.backup.";
export const LAST_KEY = "rivals.backup.last";
export const SAFETY_KEY = "rivals.backup.safety";
const BROWSER_FILES_KEY = "rivals.backup.files";
const SAVE_KEYS = ["rivals.guest.v1", "rivals.simulated.v1"];

const pad = (n) => String(n).padStart(2, "0");
export const localDate = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function backupFileName(d = new Date()) {
  return `${BACKUP_PREFIX}${localDate(d)}-${pad(d.getHours())}${pad(d.getMinutes())}${BACKUP_EXT}`;
}

async function sha256(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function storageKeys(storage) {
  const keys = [];
  for (let i = 0; i < storage.length; i++) keys.push(storage.key(i));
  return keys;
}

/** Raw game entries that make up a save (settings, guest save, ...). */
export function collectEntries(storage) {
  const entries = {};
  for (const key of storageKeys(storage)) {
    if (!key.startsWith(GAME_PREFIX) || key.startsWith(BACKUP_META_PREFIX) || SESSION_KEYS.includes(key))
      continue;
    entries[key] = storage.getItem(key);
  }
  return entries;
}

export function hasSave(storage) {
  return SAVE_KEYS.some((key) => !!storage.getItem(key));
}

function summarize(entries) {
  const raw = entries["rivals.guest.v1"] || entries["rivals.simulated.v1"];
  let player = null;
  try {
    player = JSON.parse(raw)?.player;
  } catch {}
  return {
    trainerName: player?.name || "Trainer",
    pokemon: Array.isArray(player?.party) ? player.party.length : 0,
    mode: entries["rivals.guest.v1"] ? "Local" : "Simulated",
  };
}

export async function createBackup(storage, appVersion, now = new Date()) {
  const entries = collectEntries(storage);
  const save = { entries };
  return {
    format: BACKUP_FORMAT,
    backupVersion: BACKUP_VERSION,
    appVersion,
    createdAt: now.toISOString(),
    ...summarize(entries),
    checksum: await sha256(JSON.stringify(save)),
    save,
  };
}

/** A backup file built from a save that did not come from this device (an online account exported as a Local save). */
export async function createBackupFromSave(save, appVersion, now = new Date()) {
  const entries = { "rivals.guest.v1": JSON.stringify(save), "rivals.mode": "guest" };
  const body = { entries };
  return {
    format: BACKUP_FORMAT,
    backupVersion: BACKUP_VERSION,
    appVersion,
    createdAt: now.toISOString(),
    ...summarize(entries),
    checksum: await sha256(JSON.stringify(body)),
    save: body,
  };
}

export async function parseBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw Error("That file is not a Pokemon Rivals backup.");
  }
  if (data?.format !== BACKUP_FORMAT || !data.save?.entries)
    throw Error("That file is not a Pokemon Rivals backup.");
  if (data.backupVersion > BACKUP_VERSION)
    throw Error(
      "This backup was made by a newer version of Pokemon Rivals. Update the app first.",
    );
  if ((await sha256(JSON.stringify(data.save))) !== data.checksum)
    throw Error("This backup is damaged and cannot be restored.");
  if (!SAVE_KEYS.some((key) => typeof data.save.entries[key] === "string"))
    throw Error("This backup does not contain a save.");
  return data;
}

/** Replaces the current save. The previous one is kept under SAFETY_KEY. */
export function restoreBackup(storage, backup, now = new Date()) {
  const previous = collectEntries(storage);
  if (Object.keys(previous).length)
    storage.setItem(
      SAFETY_KEY,
      JSON.stringify({ at: now.toISOString(), entries: previous }),
    );
  for (const key of storageKeys(storage))
    if (key.startsWith(GAME_PREFIX) && !key.startsWith(BACKUP_META_PREFIX) && !SESSION_KEYS.includes(key))
      storage.removeItem(key);
  for (const [key, value] of Object.entries(backup.save.entries))
    if (key.startsWith(GAME_PREFIX) && !key.startsWith(BACKUP_META_PREFIX) && !SESSION_KEYS.includes(key))
      storage.setItem(key, value);
}

export function lastBackup(storage) {
  try {
    return JSON.parse(storage.getItem(LAST_KEY)) || null;
  } catch {
    return null;
  }
}

/**
 * Backup destinations. `native` is the iOS bridge; in a browser we fall back
 * to localStorage so the feature still works in development.
 */
export function browserStore(storage) {
  const read = () => {
    try {
      return JSON.parse(storage.getItem(BROWSER_FILES_KEY)) || {};
    } catch {
      return {};
    }
  };
  const write = (files) =>
    storage.setItem(BROWSER_FILES_KEY, JSON.stringify(files));
  return {
    native: false,
    async status() {
      return { folderName: null, hasFolder: false, available: true };
    },
    async chooseFolder() {
      throw Error("Choosing a folder is only available in the iPhone app.");
    },
    async clearFolder() {},
    async write(_location, name, text) {
      const files = read();
      files[name] = text;
      write(files);
    },
    async list() {
      return Object.keys(read())
        .filter((n) => n.startsWith(BACKUP_PREFIX))
        .sort()
        .reverse()
        .map((name) => ({ name }));
    },
    async read(_location, name) {
      const text = read()[name];
      if (text == null) throw Error("Backup not found.");
      return text;
    },
    async prune(_location, keep) {
      const files = read();
      const names = Object.keys(files)
        .filter((n) => n.startsWith(BACKUP_PREFIX))
        .sort()
        .reverse();
      for (const name of names.slice(keep)) delete files[name];
      write(files);
    },
    async share(name, text) {
      const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
      const a = Object.assign(document.createElement("a"), {
        href: url,
        download: name,
      });
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    async pickFile() {
      return new Promise((resolve, reject) => {
        const input = Object.assign(document.createElement("input"), {
          type: "file",
        });
        input.onchange = async () => {
          const file = input.files?.[0];
          if (!file) return reject(Error("cancelled"));
          resolve(await file.text());
        };
        input.click();
      });
    },
  };
}

export function nativeStore() {
  const bridge = window.webkit?.messageHandlers?.rivalsBackup;
  if (!bridge) return null;
  const call = (action, args = {}) => bridge.postMessage({ action, ...args });
  return {
    native: true,
    status: () => call("status"),
    chooseFolder: () => call("chooseFolder"),
    clearFolder: () => call("clearFolder"),
    write: (location, name, text) => call("write", { location, name, text }),
    list: (location) => call("list", { location }),
    read: (location, name) => call("read", { location, name }),
    prune: (location, keep) => call("prune", { location, keep }),
    share: (name, text) => call("share", { name, text }),
    pickFile: () => call("pickFile"),
  };
}

export function backupStore(storage) {
  return nativeStore() || browserStore(storage);
}

/**
 * Writes one backup to the player's chosen folder (falling back to app
 * storage if it is unavailable) and trims old ones.
 * Returns { status: "saved"|"unchanged"|"skipped", ... }.
 */
export async function runBackup({
  storage,
  store,
  appVersion,
  now = new Date(),
  force = false,
}) {
  if (!hasSave(storage)) return { status: "skipped", reason: "no-save" };
  const backup = await createBackup(storage, appVersion, now);
  const last = lastBackup(storage);
  if (!force && last?.checksum === backup.checksum) {
    storage.setItem(LAST_KEY, JSON.stringify({ ...last, date: localDate(now) }));
    return { status: "unchanged" };
  }
  const name = backupFileName(now);
  const text = JSON.stringify(backup);
  const info = await store.status().catch(() => ({ hasFolder: false }));
  let location = info.hasFolder ? "folder" : "app";
  let fellBack = false;
  try {
    await store.write(location, name, text);
  } catch (error) {
    if (location === "app") throw error;
    location = "app";
    fellBack = true;
    await store.write("app", name, text);
  }
  await store.prune(location, KEEP_DAILY).catch(() => {});
  const record = {
    date: localDate(now),
    at: now.toISOString(),
    checksum: backup.checksum,
    location,
    name,
    fellBack,
  };
  storage.setItem(LAST_KEY, JSON.stringify(record));
  return { status: "saved", ...record };
}

/** First launch of each day: back up if the save changed. Never throws. */
export async function runDailyBackup(options) {
  const { storage, now = new Date() } = options;
  if (lastBackup(storage)?.date === localDate(now))
    return { status: "skipped", reason: "already-today" };
  try {
    return await runBackup(options);
  } catch (error) {
    return { status: "failed", error: error.message };
  }
}
