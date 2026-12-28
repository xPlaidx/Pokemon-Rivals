// Remembers which location groups (journey chapters) the player left open or closed, per region,
// so the list comes back the way they left it after the app restarts.
const KEY = "rivals.chapterOpen";
export const chapterKey = (region, badges) => `${region || "kanto"}:${badges}`;
export function readChapterOpen(storage) {
  try {
    const saved = JSON.parse(storage.getItem(KEY));
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return {};
    return Object.fromEntries(Object.entries(saved).filter(([, open]) => typeof open === "boolean"));
  } catch { return {}; }
}
export function writeChapterOpen(storage, open) {
  try { storage.setItem(KEY, JSON.stringify(open)); } catch {}
}
