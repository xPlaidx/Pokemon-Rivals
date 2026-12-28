// Event dates are device-local calendar dates; the final date is inclusive.
export const SNOWPOINT_ROUTE = "sinnoh-route-217";
export const SNOWPOINT_ID = "snowpoint-lights";
export const FIRST_CATCH_ID = "first-catch";
const dayMs = 86400000;
const winterVisitors = ["Snover", "Snorunt", "Swinub"];
export const holidayEventsEnabled = () => !globalThis.process?.env?.RIVALS_NO_EVENTS;
const regional = (kanto, johto, hoenn, sinnoh) => ({ kanto, johto, hoenn, sinnoh });
const land = ["land"];
const rods = ["old-rod", "good-rod", "super-rod"];
// Additional themed encounter slots are Beta-only until the client opts in.
// Stock encounters are retained, with their relative weights unchanged.
export const HOLIDAY_VISITORS = [
  { id: "spring-bloom", name: "Spring Bloom", from: [3, 20], to: [3, 26], methods: land, species: regional(["Oddish"], ["Hoppip"], ["Seedot"], ["Budew"]), reward: { items: { friendball: 2 } }, fallback: 2000, note: "Early spring brings Grass-type visitors." },
  { id: "egg-festival", name: "Egg Festival", from: [4, 3], to: [4, 9], methods: land, species: regional(["Exeggcute"], ["Togepi"], ["Azurill"], ["Buneary"]), reward: { ultra: 2 }, fallback: 2400, note: "Look for egg and bunny Pokémon in the grass." },
  { id: "garden-week", name: "Garden Week", from: [5, 18], to: [5, 24], methods: land, species: regional(["Butterfree"], ["Ledyba"], ["Beautifly"], ["Combee"]), reward: { money: 2400 }, note: "Pollinators are visiting the routes." },
  { id: "solstice-sprint", name: "Solstice Sprint", from: [6, 19], to: [6, 23], methods: land, species: regional(["Ponyta"], ["Aipom"], ["Electrike"], ["Buizel"]), reward: { items: { fastball: 2 } }, fallback: 2400, note: "Quick Pokémon are out for the summer solstice." },
  { id: "summer-fishing", name: "Summer Fishing Derby", from: [7, 10], to: [7, 16], methods: rods, species: regional(["Krabby"], ["Chinchou"], ["Corphish"], ["Finneon"]), reward: { items: { lureball: 3 } }, fallback: 3000, note: "Cast a line for featured fish and shoreline Pokémon." },
  { id: "meteor-watch", name: "Meteor Watch", from: [8, 11], to: [8, 15], methods: land, time: ["night"], species: regional(["Clefairy"], ["Cleffa"], ["Lunatone"], ["Bronzor"]), reward: { items: { moonball: 2 } }, fallback: 3000, note: "Celestial visitors appear on the ground after dark." },
  { id: "harvest-fair", name: "Harvest Fair", from: [9, 20], to: [9, 26], methods: land, species: regional(["Paras"], ["Sunkern"], ["Shroomish"], ["Cherubi"]), reward: { money: 3200 }, note: "Celebrate the harvest with woodland and orchard Pokémon." },
  { id: "lantern-route", name: "Lantern Walk", from: [11, 11], to: [11, 17], methods: land, time: ["night"], species: regional(["Voltorb"], ["Mareep"], ["Volbeat"], ["Shinx"]), reward: { ultra: 3 }, fallback: 3600, note: "Follow the glow of visitors on nighttime routes." },
];
const existingChallenges = [
  { id: "valentine", name: "Valentine’s Week", from: [2, 10], to: [2, 14], reward: { items: { loveball: 2 } }, fallback: 2400 },
  { id: "pokemon-day", name: "Pokémon Day", from: [2, 27], to: [2, 27], reward: { ultra: 2 }, fallback: 2400 },
  { id: "halloween", name: "Halloween Week", from: [10, 24], to: [10, 31], reward: { items: { duskball: 3 } }, fallback: 3600 },
];
const localMidnight = (year, month, day, offset) => Number.isFinite(offset)
  ? Date.UTC(year, month - 1, day) + offset * 60000
  : new Date(year, month - 1, day).getTime();
const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const label = ([month, day]) => `${months[month - 1]} ${day}`;
export function holidayCalendar(player, at) {
  const offset = player?.tzOffset;
  const known = Number.isFinite(offset);
  const d = new Date(known ? at - offset * 60000 : at);
  const year = known ? d.getUTCFullYear() : d.getFullYear();
  const month = (known ? d.getUTCMonth() : d.getMonth()) + 1;
  const day = known ? d.getUTCDate() : d.getDate();
  const winterYear = month === 1 && day <= 2 ? year - 1 : year;
  const holiday = (def, startYear, endYear = startYear) => {
    const startAt = localMidnight(startYear, ...def.from, offset);
    const endAt = localMidnight(endYear, def.to[0], def.to[1] + 1, offset);
    return { ...def, seasonKey: `${def.id}:${startYear}`, startLabel: label(def.from), endLabel: label(def.to), startAt, endAt, active: at >= startAt && at < endAt };
  };
  const snow = holiday({ id: SNOWPOINT_ID, name: "Snowpoint Lights", areaId: SNOWPOINT_ROUTE, from: [12, 18], to: [1, 2], reward: { master: 1 } }, winterYear, winterYear + 1);
  const days = (Date.UTC(year, month - 1, day) - Date.UTC(winterYear, 11, 18)) / dayMs;
  return [
    { ...snow, featuredSpecies: snow.active ? winterVisitors[days % winterVisitors.length] : null },
    holiday({ id: FIRST_CATCH_ID, name: "First Catch", from: [1, 1], to: [1, 2], reward: { ultra: 1 }, fallback: 1200 }, month === 1 ? year : year + 1),
    ...[...existingChallenges, ...HOLIDAY_VISITORS].map(e => holiday(e, year)),
  ];
}
