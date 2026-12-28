import { idleSessions } from "./idle-sessions.js";
import { gameDay, nextReset, weekdayOf } from "./reset-clock.js";
import { ticketCapacity, ticketDaily } from "./ticket-capacity.js";
import { partyRecovery } from "./party-healing.js";
// iPhone notifications. Nothing runs in the background: the app works out what
// should be delivered and hands the phone a list of local notifications to
// schedule (it replaces the whole list each time, so changes never leave stale
// ones behind). Rules: separate switches per kind, quiet hours, and each one
// opens the screen that matters.
import { REMATCH_COOLDOWN_MS } from "./trainers.js";
import { eggStatus, eggSpeed, eggSpeedFor, daycareNextEgg } from "./eggs.js";

export const NOTIFY_DEFAULTS = {
  appHealing: true,
  appIdle: true, // an idle expedition finished
  appEggs: true, // an egg in an incubator is ready to hatch
  appDaycare: true, // the Day Care has an egg waiting
  appQuests: true, // new daily goals (and the free Poké Balls); weekly on Mondays
  appTickets: false, // Expedition tickets are back at the player’s earned capacity
  appRematch: false, // a trainer you beat is ready to fight again
  appComeback: false, // a nudge after 3 days away
  quietHours: true,
  quietStart: 22, // local hour the quiet time begins
  quietEnd: 8, // local hour it ends
};
const DAY = 86400000;
const COMEBACK_MS = 3 * DAY;
const HORIZON_DAYS = 7;

// The next `count` daily resets after `now`.
const resets = (now, count) => {
  const list = [];
  for (let at = now; list.length < count; ) list.push((at = nextReset(at)));
  return list;
};
const localParts = (at, offsetMin) => {
  const d = new Date(at + offsetMin * 60000);
  return { hour: d.getUTCHours(), key: d.toISOString().slice(0, 10) };
};
// Moves a time out of the quiet hours to the moment they end.
function outOfQuiet(at, prefs, offsetMin) {
  if (!prefs.quietHours) return at;
  const { quietStart: s, quietEnd: e } = prefs,
    { hour } = localParts(at, offsetMin);
  const inside = s > e ? hour >= s || hour < e : hour >= s && hour < e;
  if (!inside) return at;
  const local = new Date(at + offsetMin * 60000);
  local.setUTCMinutes(0, 0, 0);
  local.setUTCHours(e);
  // After midnight (hour < end) it is the same local day; from the start hour on it is tomorrow.
  if (hour >= s && s > e) local.setUTCDate(local.getUTCDate() + 1);
  else if (hour >= s && s <= e && hour >= e) local.setUTCDate(local.getUTCDate() + 1);
  return local.getTime() - offsetMin * 60000;
}

export function planNotifications(p, prefsIn, now = Date.now(), offsetMin = -new Date(now).getTimezoneOffset()) {
  if (!p) return [];
  const prefs = { ...NOTIFY_DEFAULTS, ...prefsIn };
  const items = [];
  const add = (type, id, priority, at, title, body, screen) =>
    items.push({ type, id, priority, at, title, body, screen });

  const recovery = prefs.appHealing && partyRecovery(p, now);
  if (recovery && !recovery.ready) add("healing", `party-healed:${recovery.key}`, 1, recovery.deadline, "Your party is fully healed", "HP, PP and status recovery are complete. Your party is ready.", "collection");

  for (const session of idleSessions(p)) if (prefs.appIdle && session.endsAt > now)
    add(
      "idle", session.id ? `idle:${session.id}` : "idle", 1, session.endsAt,
      "Idle expedition complete",
      "Your Party is back. Tap to see what they found.",
      "explore",
    );
  if (prefs.appEggs) {
    // When it will hatch if no more wins come (wins can only make it sooner).
    for (const egg of p.eggs?.list || []) {
      const s = eggStatus(egg, now, eggSpeedFor(p, egg));
      if (!s.incubating || s.ready) continue;
      add(
        "egg", `egg:${egg.id}`, 1, s.timeReadyAt,
        "An egg is ready to hatch",
        "Open Pokemon Rivals to see what is inside.",
        "eggs",
      );
    }
  }
  if (prefs.appDaycare) {
    // The Day Care rolls are deterministic, so the time of the next egg is known ahead.
    for (const [i, pair] of (p.daycare?.pairs || []).entries()) {
      const next = daycareNextEgg(p, i, now);
      if (!next) continue;
      add(
        "daycare", `daycare:${i}:${next.at}`, 1, next.at,
        "The Day Care has an egg",
        "Your Day Care Pokémon left an egg. Tap to collect it.",
        `daycare-${i}`,
      );
    }
  }
  if (prefs.appQuests) {
    for (const at of resets(now, HORIZON_DAYS)) {
      const monday = weekdayOf(gameDay(at)) === 1;
      add(
        "quests", `quests:${gameDay(at)}`, 2, at,
        monday ? "A new week of goals" : "New daily goals",
        monday
          ? "Fresh daily and weekly goals are ready, plus your free Poké Balls."
          : "Today's goals and your free Poké Balls are ready.",
        "research",
      );
    }
  }
  if (prefs.appTickets && !p.simulated && (p.tickets ?? ticketCapacity(p)) < ticketCapacity(p)) {
    const days = Math.ceil((ticketCapacity(p) - p.tickets) / ticketDaily(p));
    add(
      "tickets", "tickets", 3, resets(now, days).at(-1),
      "Tickets are full",
      `You have ${ticketCapacity(p)} Expedition tickets, send a team out so none go to waste.`,
      "explore",
    );
  }
  if (prefs.appRematch && p.tickets > 0) {
    const ready = Object.values(p.trainerBattles?.trainers || {})
      .filter((t) => t.wins > 0 && t.lastWin)
      .map((t) => t.lastWin + REMATCH_COOLDOWN_MS)
      .filter((at) => at > now);
    if (ready.length)
      add(
        "rematch", "rematch", 4, Math.min(...ready),
        "A trainer wants a rematch",
        "A trainer you beat is ready to fight again (1 ticket).",
        "explore",
      );
  }
  if (prefs.appComeback)
    add(
      "comeback", "comeback", 5, now + COMEBACK_MS,
      "Your team misses you",
      "New goals and free Poké Balls are waiting in Pokemon Rivals.",
      "home",
    );

  // Quiet hours move a notification to when they end. There is no daily limit.
  return items
    .map((n) => ({ ...n, at: outOfQuiet(n.at, prefs, offsetMin) }))
    .filter((n) => n.at > now)
    .sort((a, b) => a.at - b.at);
}
