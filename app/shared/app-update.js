// The "update available" notice: what the server publishes and how the app reads it.
// The server serves the owner's app-update.json as /app-update/ios.json (not part of the game API, no
// sign-in, nothing about the player is sent). The app compares `build` with its own native build number.

const text = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");

// Returns a clean { build, version, displayVersion, notes, url } or null when the data is unusable.
export function cleanUpdate(raw) {
  if (!raw || typeof raw !== "object") return null;
  const build = Number(raw.build);
  if (!Number.isInteger(build) || build < 1 || build > 1e9) return null;
  const version = text(raw.version, 40);
  let url = "";
  try {
    const u = new URL(String(raw.url || ""));
    if (u.protocol === "https:" && u.hostname) url = u.href.slice(0, 500);
  } catch {}
  if (!version || !url) return null;
  const notes = (Array.isArray(raw.notes) ? raw.notes : [])
    .map((n) => text(n, 240))
    .filter(Boolean)
    .slice(0, 8);
  return { build, version, displayVersion: text(raw.displayVersion, 60) || version, notes, url };
}

// True when the published build is newer than the installed one (so a same-version rebuild still counts).
export const isNewerBuild = (update, installedBuild) => !!update && Number(installedBuild) > 0 && update.build > Number(installedBuild);
