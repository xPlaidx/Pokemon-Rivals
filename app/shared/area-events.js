// Weekday visitors and calendar events: extra Pokémon that join a place's ordinary wild tables on certain days.
//
// Both kinds only ever ADD slots to a table at a fixed share of its encounters (the ordinary Pokémon keep their
// relative odds), and only when the caller says when the encounter happens (`at`), so every existing draw that
// passes no moment is unchanged. Which day it is follows the player's own clock (see time-of-day.js).
// Safari runs draw their own pools and are not affected.
//
// Most of the species lists below are Rivals' own picks, not data from the cartridges (Platinum only varies a
// few places by day). Edit the two tables to change them; tests check every species exists and fits its region.
import { holidayCalendar, holidayEventsEnabled, SNOWPOINT_ROUTE, HOLIDAY_VISITORS } from "./holiday-calendar.js";
import { localDateFor } from "./time-of-day.js";

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// Share of a table's encounters taken by the day's visitor.
export const WEEKDAY_SHARE = 0.2;
// A place's visitor of the day, Sunday first. They appear on every land table of the place, at any time of day.
export const WEEKDAY_VISITORS = {
  "sinnoh-trophy-garden": {
    methods: ["land"],
    note: "A different visitor wanders the garden each day of the week.",
    days: ["Pachirisu", "Mr. Mime", "Chansey", "Cleffa", "Smoochum", "Munchlax", "Buneary"],
  },
  "sinnoh-eterna-forest": {
    methods: ["land"],
    note: "The forest has a different regular on each day of the week.",
    days: ["Cherubi", "Budew", "Combee", "Burmy", "Roselia", "Ariados", "Yanma"],
  },
};

// Calendar events: `from` and `to` are [month, day], inclusive, and may wrap over New Year. `species` is per region
// (Gen 1 for Kanto, up to Gen 2 for Johto, Gen 3 for Hoenn, any for Sinnoh) so nothing shows up before its region.
export const SPECIAL_EVENTS = [
  {
    id: "pokemon-day", name: "Pokémon Day", from: [2, 27], to: [2, 27], share: 0.25, methods: ["land"],
    note: "It is Pokémon Day: electric mice are out in the grass.",
    species: { kanto: ["Pikachu"], johto: ["Pichu", "Pikachu"], hoenn: ["Pikachu", "Plusle", "Minun"], sinnoh: ["Pichu", "Pikachu", "Pachirisu"] },
  },
  {
    id: "valentine", name: "Valentine's Week", from: [2, 10], to: [2, 14], share: 0.15, methods: ["land"],
    note: "It is Valentine's Week: gentle, friendly Pokémon are about.",
    species: { kanto: ["Chansey", "Clefairy", "Jynx"], johto: ["Cleffa", "Togepi", "Smoochum"], hoenn: ["Plusle", "Minun", "Skitty"], sinnoh: ["Cleffa", "Chansey", "Buneary"] },
  },
  {
    id: "halloween", name: "Halloween", from: [10, 24], to: [10, 31], share: 0.15, methods: ["land"], time: ["night"],
    note: "It is Halloween week: ghosts roam at night.",
    species: { kanto: ["Gastly", "Haunter"], johto: ["Gastly", "Misdreavus"], hoenn: ["Shuppet", "Duskull", "Gastly"], sinnoh: ["Gastly", "Duskull", "Drifloon"] },
  },
  {
    id: "winter", name: "Winter Festival", from: [12, 18], to: [1, 2], share: 0.15, methods: ["land"],
    note: "It is the Winter Festival: icy Pokémon are out in the cold.",
    species: { kanto: ["Jynx"], johto: ["Delibird", "Swinub", "Sneasel"], hoenn: ["Snorunt", "Sneasel", "Delibird"], sinnoh: ["Snover", "Snorunt", "Swinub"] },
  },
];

const afterOrOn = (m, d, [fm, fd]) => m > fm || (m === fm && d >= fd);
const beforeOrOn = (m, d, [tm, td]) => m < tm || (m === tm && d <= td);
export const eventRunsOn = (event, month, day) =>
  event.from[0] > event.to[0]
    ? afterOrOn(month, day, event.from) || beforeOrOn(month, day, event.to) // wraps over New Year (Dec 18 to Jan 2)
    : afterOrOn(month, day, event.from) && beforeOrOn(month, day, event.to);

/** The events that apply at an area for a player at `at`: [{ id, kind, name, note, species, methods, time, share }]. */
export function activeEvents(player, area, at, { livingWorld = false } = {}) {
  if (!area || !Number.isFinite(at)) return [];
  const date = localDateFor(player, at),
    region = area.region || "kanto",
    out = [];
  const visitor = WEEKDAY_VISITORS[area.id];
  if (visitor)
    out.push({ id: `weekday-${area.id}`, kind: "weekday", name: `${WEEKDAYS[date.weekday]} visitor`, note: visitor.note, species: [visitor.days[date.weekday]], methods: visitor.methods, share: WEEKDAY_SHARE });
  const snow = livingWorld && area.id === SNOWPOINT_ROUTE && holidayEventsEnabled() ? holidayCalendar(player, at)[0] : null;
  for (const e of livingWorld ? [...SPECIAL_EVENTS, ...HOLIDAY_VISITORS.map(e => ({ ...e, share: 0.18 }))] : SPECIAL_EVENTS) {
    if (!eventRunsOn(e, date.month, date.day) || !e.species[region]?.length) continue;
    if (e.id === "winter" && snow?.active)
      out.push({ id: snow.id, kind: "special", name: snow.name, note: "One winter visitor rotates in at local midnight.", species: [snow.featuredSpecies], methods: e.methods, share: e.share });
    else
      out.push({ id: e.id, kind: "special", name: e.name, note: e.note, species: e.species[region], methods: e.methods, time: e.time, share: e.share });
  }
  // Only where one of the event's methods really has a table here (a water-only place gets no grass event).
  return out.filter((e) => area.tables?.some((t) => e.methods.includes(t.method)));
}

// Add the events' slots to one table. Base weights are scaled up so each event's share is exact whole numbers.
function withEventSlots(table, events, time) {
  const mine = events.filter((e) => e.methods.includes(table.method) && (!e.time || (time ? e.time.includes(time) : !table.time || table.time === "any" || e.time.some((t) => table.time.split("+").includes(t)))));
  if (!mine.length) return table;
  const SCALE = 100,
    base = table.slots.reduce((n, s) => n + s.weight, 0) * SCALE,
    low = Math.min(...table.slots.map((s) => s.minLevel)),
    high = Math.max(...table.slots.map((s) => s.maxLevel));
  const added = mine.flatMap((e) => {
    // The event takes `share` of the whole table; split it evenly across its species.
    const each = Math.max(1, Math.round((base * e.share) / (1 - e.share) / e.species.length));
    return e.species.map((species) => ({ species, minLevel: low, maxLevel: high, weight: each, event: e.id }));
  });
  return { ...table, slots: [...table.slots.map((s) => ({ ...s, weight: s.weight * SCALE })), ...added] };
}
/** `tables` of `area` with today's visitor and calendar events mixed in (unchanged when none apply). */
export function applyEvents(area, tables, player, at, options) {
  // The test suite turns events off (RIVALS_NO_EVENTS) so its fixed-seed draws and fake clocks do not depend on the
  // calendar; the event tests clear it. The app bundle has no `process`, so events are always on there.
  if (globalThis.process?.env?.RIVALS_NO_EVENTS) return tables;
  const events = activeEvents(player, area, at, options);
  return events.length ? tables.map((t) => withEventSlots(t, events, options?.time)) : tables;
}
