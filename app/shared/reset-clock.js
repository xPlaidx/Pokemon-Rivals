// When the daily things reset (free Poké Center visit, quests, tickets and free balls, Tower BP, shop limits, step cap):
// midnight US Central time, following daylight saving. Weekly things reset at midnight Central on Monday.
export const RESET_ZONE = "America/Chicago";
const HOUR = 3600000;
let formatter;
// "YYYY-MM-DD" of the Central calendar day at `now`.
export function gameDay(now = Date.now()) {
  formatter ??= new Intl.DateTimeFormat("en-US", { timeZone: RESET_ZONE, year: "numeric", month: "2-digit", day: "2-digit" });
  const part = Object.fromEntries(formatter.formatToParts(new Date(now)).map((x) => [x.type, x.value]));
  return `${part.year}-${part.month}-${part.day}`;
}
const shift = (day, days) => new Date(Date.parse(`${day}T00:00:00Z`) + days * 24 * HOUR).toISOString().slice(0, 10);
export const weekdayOf = (day) => new Date(`${day}T00:00:00Z`).getUTCDay(); // 0 = Sunday
// The Monday that started the week.
export const gameWeek = (now = Date.now()) => {
  const day = gameDay(now);
  return shift(day, -((weekdayOf(day) + 6) % 7));
};
// The moment (ms) a Central day begins: 05:00 UTC in summer, 06:00 UTC in winter.
const startOf = (day) => {
  const early = Date.parse(`${day}T05:00:00Z`);
  return gameDay(early) < day ? early + HOUR : early;
};
export const nextReset = (now = Date.now()) => startOf(shift(gameDay(now), 1));
export const nextWeekReset = (now = Date.now()) => startOf(shift(gameWeek(now), 7));
