// Permanent Oak Field Research rewards, derived from authoritative sequential claims.
export const TICKET_UPGRADES = [15, 30, 60].map((target, i) => ({ id: `ticket-capacity-${i + 1}`, target, capacity: 15 + i * 5 }));
export function ticketCapacity(p) {
  let capacity = 10;
  for (const step of TICKET_UPGRADES) {
    if (!p?.areaQuests?.claimed?.[step.id]) break;
    capacity = step.capacity;
  }
  return capacity;
}
export function ticketQuest(p) {
  const step = TICKET_UPGRADES.find(s => !p?.areaQuests?.claimed?.[s.id]);
  if (!step) return null;
  const value = Math.min(step.target, p?.areaQuests?.ticketRuns?.length || 0);
  return { ...step, title: "Oak’s expedition supplies", reward: `Ticket capacity ${step.capacity - 5} → ${step.capacity}`,
    text: `Complete ${step.target} full four-hour idle expeditions for Oak.`, value, ready: value >= step.target, claimed: false,
    note: "Progress is cumulative from this research’s introduction. Escape Rope returns do not count. Each reward permanently adds room for 5 tickets, up to 25." };
}
export function recordTicketExpedition(p, session, { fullTime, encounters }) {
  if (!fullTime || !encounters || !session?.id) return;
  p.areaQuests ??= {};
  const ids = p.areaQuests.ticketRuns ??= [];
  if (ids.length < TICKET_UPGRADES.at(-1).target && !ids.includes(session.id)) ids.push(session.id);
}
