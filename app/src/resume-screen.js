// Per-tab only. No credentials, responses, moves, form values or modal state.
const key = "rivals.resume.v1";
const logKey = "rivals.transitions.v1";
const safe = new Set(["home","collection","pokedex","items","friends","explore",
  "research","research-points","goals","battle","pyramid"]);
const ttl = 10 * 60_000;
export function marker(kind, page) {
  try {
    const rows = JSON.parse(sessionStorage.getItem(logKey) || "[]");
    sessionStorage.setItem(logKey, JSON.stringify([...rows.slice(-23),
      [Date.now(), kind, safe.has(page) ? page : "-"]]));
  } catch {}
}
export function forgetScreen() {
  try { sessionStorage.removeItem(key); } catch {}
}
export function ownerOf(player, guest, server) {
  return player?.trainerId ? JSON.stringify([server, guest ? (player.simulated ? "sim" : "guest") : "online", player.trainerId]) : null;
}
export function saveScreen(owner, page, collection, room, retryAfter = 0) {
  if (!owner || !safe.has(page)) return forgetScreen();
  try {
    sessionStorage.setItem(key, JSON.stringify({ owner, page, at: Date.now(), retryAfter,
      all: page === "collection" && collection === "all", room: page === "battle" ? room : null }));
  } catch { forgetScreen(); }
}
export function takeScreen(owner) {
  try {
    const raw = sessionStorage.getItem(key);
    forgetScreen();
    const s = JSON.parse(raw);
    const now = Date.now();
    if (!owner || owner !== s?.owner || !safe.has(s.page) || !Number.isFinite(s.at) ||
        s.at > now || now - s.at > ttl || now < s.retryAfter) return null;
    return s;
  } catch { return null; }
}

// Coarse local events only. No URL, player, user agent, stack or network content.
export function trackLifecycle() {
  const visibility = () => marker(document.hidden ? "background" : "foreground");
  const event = e => marker(e.type === "pageshow" && e.persisted ? "page-cache" : e.type);
  const types = ["pagehide","pageshow","online","offline"];
  if (document.wasDiscarded === true) marker("browser-discard");
  document.addEventListener("visibilitychange", visibility);
  for (const type of types) window.addEventListener(type, event);
  return () => {
    document.removeEventListener("visibilitychange", visibility);
    for (const type of types) window.removeEventListener(type, event);
  };
}
