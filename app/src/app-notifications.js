import { planNotifications } from "../shared/app-notifications.js";
// The app icon chosen in Settings (the picture that goes with each phone notification).
const activeIcon = () => {
  try {
    return localStorage.getItem("rivals.icon") || "classic";
  } catch {
    return "classic";
  }
};
// Asks the phone which screen a tapped notification wants (and clears it).
export async function takePendingScreen() {
  const native = handler();
  if (!native) return "";
  try {
    return (await native.postMessage({ action: "pending" })) || "";
  } catch {
    return "";
  }
}
// Hands the phone the current list of local notifications (it replaces the old one).
const handler = () => window.webkit?.messageHandlers?.rivalsNotifications;
let last = "";
export async function syncAppNotifications(p, prefs, now = Date.now()) {
  const native = handler();
  if (!native) return false;
  const list = p && prefs.appNotices ? planNotifications(p, prefs, now) : [];
  // Skip the call when nothing changed (times are compared by the minute).
  const icon = activeIcon();
  const key = JSON.stringify([icon, ...list.map((n) => [n.id, Math.round(n.at / 60000), n.title, n.screen])]);
  if (key === last) return false;
  last = key;
  try {
    const scheduled = await native.postMessage({
      action: "schedule",
      items: list.map((n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        screen: n.screen,
        icon,
        delay: Math.max(1, Math.round((n.at - now) / 1000)),
      })),
    });
    // false: notifications are not allowed (yet). Try again once they are.
    if (scheduled === false) last = "";
    return scheduled !== false;
  } catch {
    last = "";
    return false;
  }
}

// Test tool: asks the phone for one notification a few seconds from now (Simulated accounts only),
// then puts the real list back.
export async function sendTestNotification(kind) {
  const native = handler();
  if (!native) return false;
  const text = {
    daycare: ["The Day Care has an egg", "Your Day Care Pokémon left an egg. Tap to collect it.", "daycare"],
    egg: ["An egg is ready to hatch", "Open Pokemon Rivals to see what is inside.", "eggs"],
    idle: ["Idle expedition complete", "Your Party is back. Tap to see what they found.", "explore"],
  }[kind];
  if (!text) return false;
  try {
    await native.postMessage({ action: "schedule", items: [{ id: `test:${kind}`, title: text[0], body: text[1], screen: text[2], icon: activeIcon(), delay: 8 }] });
    last = "";
    setTimeout(() => (last = ""), 20000);
    return true;
  } catch {
    return false;
  }
}
