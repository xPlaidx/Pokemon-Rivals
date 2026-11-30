// Time of day from the player's own clock (their phone's local time, wherever they are), as HeartGold/SoulSilver
// split it: morning 4-9, day 10-19, night 20-3. Used by Johto's wild tables and by day/night evolutions.
export const timeOfDay = (hour = new Date().getHours()) => (hour >= 4 && hour < 10 ? "morning" : hour >= 10 && hour < 20 ? "day" : "night");
export const isDaytime = (hour) => timeOfDay(hour) !== "night";
// The backdrop's light, as Heart & Soul sets it: 7-17 day, 5-7 and 17-19 twilight, 19-5 night.
export const battlePhase = (hour = new Date().getHours()) => (hour >= 7 && hour < 17 ? "day" : (hour >= 5 && hour < 7) || (hour >= 17 && hour < 19) ? "twilight" : "night");
// The player's local hour at `ts`. The app sends the phone's UTC offset (Date#getTimezoneOffset: minutes behind
// UTC, so UTC-6 is 360) with every request, and the server keeps it as `p.tzOffset`; without one (a guest
// save, which runs on the device) the runtime's own clock is the player's.
export function localHour(ts = Date.now(), tzOffset) {
  return Number.isFinite(tzOffset) ? new Date(ts - tzOffset * 60000).getUTCHours() : new Date(ts).getHours();
}
// The period (morning, day or night) it is for this player at `ts`.
export const timeOfDayFor = (p, ts = Date.now()) => timeOfDay(localHour(ts, p?.tzOffset));
// The player's local calendar at `ts`: weekday (0 = Sunday), month (1-12) and day of the month. Same clock rule as
// localHour: the phone's UTC offset when the server knows it, otherwise the runtime's own clock (a guest save).
export function localDate(ts = Date.now(), tzOffset) {
  const d = Number.isFinite(tzOffset) ? new Date(ts - tzOffset * 60000) : null;
  return d
    ? { weekday: d.getUTCDay(), month: d.getUTCMonth() + 1, day: d.getUTCDate() }
    : { weekday: new Date(ts).getDay(), month: new Date(ts).getMonth() + 1, day: new Date(ts).getDate() };
}
export const localDateFor = (p, ts = Date.now()) => localDate(ts, p?.tzOffset);
