// Permanent Oak Field Research rewards, derived from authoritative sequential claims. They come in the order of
// full four-hour expeditions completed: storage room at 15, 30 and 60, and a bigger daily refill in between at 20, 45 and 75.
export const BASE_TICKET_CAPACITY = 10;
export const BASE_DAILY_TICKETS = 2;
export const TICKET_UPGRADES = [
  { id: "ticket-capacity-1", kind: "capacity", target: 15, capacity: 15 },
  { id: "ticket-daily-1", kind: "daily", target: 20, daily: 3 },
  { id: "ticket-capacity-2", kind: "capacity", target: 30, capacity: 20 },
  { id: "ticket-daily-2", kind: "daily", target: 45, daily: 4 },
  { id: "ticket-capacity-3", kind: "capacity", target: 60, capacity: 25 },
  { id: "ticket-daily-3", kind: "daily", target: 75, daily: 5 },
];
const claimed = (p, step) => !!p?.areaQuests?.claimed?.[step.id];
// Each kind is its own track: the next reward of a kind needs the one before it.
function track(p, kind, key, base) {
  let value = base;
  for (const step of TICKET_UPGRADES.filter((s) => s.kind === kind)) {
    if (!claimed(p, step)) break;
    value = step[key];
  }
  return value;
}
export const ticketCapacity = (p) => track(p, "capacity", "capacity", BASE_TICKET_CAPACITY);
// Tickets earned per day (resets at midnight Central).
export const ticketDaily = (p) => track(p, "daily", "daily", BASE_DAILY_TICKETS);
export function ticketQuest(p) {
  const step = TICKET_UPGRADES.find((s) => !claimed(p, s));
  if (!step) return null;
  const value = Math.min(step.target, p?.areaQuests?.ticketRuns?.length || 0);
  const reward = step.kind === "capacity" ? `Ticket capacity ${ticketCapacity(p)} → ${step.capacity}` : `Daily tickets ${ticketDaily(p)} → ${step.daily}`;
  return { ...step, title: step.kind === "capacity" ? "Oak’s expedition supplies" : "Oak’s daily supplies", reward,
    text: `Complete ${step.target} full four-hour idle expeditions for Oak.`, value, ready: value >= step.target, claimed: false,
    note: "Progress is cumulative from this research’s introduction. Escape Rope returns do not count. Supplies add room for 5 more tickets (up to 25) or one more daily ticket (up to 5)." };
}
export function recordTicketExpedition(p, session, { fullTime, encounters }) {
  if (!fullTime || !encounters || !session?.id) return;
  p.areaQuests ??= {};
  const ids = p.areaQuests.ticketRuns ??= [];
  if (ids.length < TICKET_UPGRADES.at(-1).target && !ids.includes(session.id)) ids.push(session.id);
}
