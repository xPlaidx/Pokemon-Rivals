import { recordItemUse } from "./item-usage.js";
// Poké Balls. The first four are counters on the player (p.balls, p.great, p.ultra, p.master); the Gen 3
// specialty balls are Bag items. Catch multipliers are Emerald's (pokeemerald battle_script_commands.c,
// Cmd_handleballthrow; 10 = x1).
import { speciesData } from "./game-data.js";

export const BALL_FIELDS = { basic: "balls", great: "great", ultra: "ultra", master: "master" };
export const SPECIAL_BALLS = {
  netball: { name: "Net Ball", text: "Works especially well on Water- and Bug-type Pokémon (x3)." },
  diveball: { name: "Dive Ball", text: "Works especially well on Pokémon found by diving, Surfing or fishing (x3.5)." },
  nestball: { name: "Nest Ball", text: "Works better the lower the wild Pokémon's level (up to x3.9 at Lv. 1)." },
  repeatball: { name: "Repeat Ball", text: "Works especially well on Pokémon you've already caught (x3)." },
  timerball: { name: "Timer Ball", text: "Works better the longer the battle goes on (up to x4 after 30 turns)." },
  luxuryball: { name: "Luxury Ball", text: "A comfortable ball: a Pokémon caught in it grows friendly faster." },
  premierball: { name: "Premier Ball", text: "A rare ball made in honor of an event. Works like a Poké Ball." },
  // Gen 4 (Sinnoh's stock).
  duskball: { name: "Dusk Ball", text: "Works especially well at night and in caves (x3.5)." },
  quickball: { name: "Quick Ball", text: "Works especially well on the first turn (x4)." },
  healball: { name: "Heal Ball", text: "Fully restores the Pokémon it catches." },
};
export const isBallId = (id) => !!BALL_FIELDS[id] || !!SPECIAL_BALLS[id];
export const ballCount = (p, id) => (BALL_FIELDS[id] ? p[BALL_FIELDS[id]] || 0 : p.items?.[id] || 0);
export function spendBall(p, id) {
  if (!isBallId(id) || ballCount(p, id) < 1) throw Error("You have no balls of that type.");
  if (BALL_FIELDS[id]) p[BALL_FIELDS[id]]--;
  else p.items[id]--;
  recordItemUse(p, id);
}
const WATERY = new Set(["dive", "surf", "old-rod", "good-rod", "super-rod"]);
// The ball's multiplier in tenths. ctx: { species, level, method, turns, caughtBefore, dark }.
export function ballMultiplier(id, ctx = {}) {
  switch (id) {
    case "great":
      return 15;
    case "ultra":
      return 20;
    case "netball":
      return (speciesData(ctx.species)?.types || []).some((t) => t === "Water" || t === "Bug") ? 30 : 10;
    // Emerald: x3.5 underwater. Rivals also retains its Surfing/fishing bonus.
    case "diveball":
      return WATERY.has(ctx.method) ? 35 : 10;
    case "nestball":
      return ctx.level < 40 ? Math.max(10, 40 - ctx.level) : 10;
    case "repeatball":
      return ctx.caughtBefore ? 30 : 10;
    case "timerball":
      return Math.min(40, (ctx.turns || 0) + 10);
    case "duskball":
      return ctx.dark ? 35 : 10;
    case "quickball":
      return ctx.turns ? 10 : 40;
    default:
      return 10; // Poké, Luxury, Premier
  }
}

// Pokédex IDs include the sex suffix for Nidoran; use the catalog identity everywhere.
export const caughtSpeciesBefore = (p, species) => !!p.pokedex?.caught?.includes(speciesData(species)?.id);
