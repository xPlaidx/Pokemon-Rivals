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
  fastball: { name: "Fast Ball", text: "Works better on Pokémon with base Speed of at least 100 (x4)." },
  friendball: { name: "Friend Ball", text: "Caught Pokémon start with 200 friendship." },
  heavyball: { name: "Heavy Ball", text: "Changes the catch rate based on the Pokémon's weight." },
  levelball: { name: "Level Ball", text: "Works better when your active Pokémon has a higher level (up to x8)." },
  loveball: { name: "Love Ball", text: "Works on the same species of the opposite gender (x8)." },
  lureball: { name: "Lure Ball", text: "Works better on Pokémon caught by fishing (x3)." },
  moonball: { name: "Moon Ball", text: "Works better on Moon Stone evolution families (x4)." },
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
    case "fastball": return ctx.species && (speciesData(ctx.species)?.baseStats?.spe || 0) >= 100 ? 40 : 10;
    case "levelball": return !ctx.leadLevel || !ctx.level || ctx.leadLevel <= ctx.level ? 10 : ctx.leadLevel >= ctx.level * 4 ? 80 : ctx.leadLevel >= ctx.level * 2 ? 40 : 20;
    case "lureball": return ["old-rod", "good-rod", "super-rod"].includes(ctx.method) ? 30 : 10;
    case "loveball": return ctx.leadSpecies && ctx.species && speciesData(ctx.leadSpecies)?.id === speciesData(ctx.species)?.id && ["M", "F"].includes(ctx.leadGender) && ["M", "F"].includes(ctx.wildGender) && ctx.leadGender !== ctx.wildGender ? 80 : 10;
    case "moonball": return ctx.species && new Set(["nidoranf", "nidorina", "nidoqueen", "nidoranm", "nidorino", "nidoking", "cleffa", "clefairy", "clefable", "igglybuff", "jigglypuff", "wigglytuff", "skitty", "delcatty"]).has(speciesData(ctx.species)?.id) ? 40 : 10;
    default:
      return 10; // Poké, Luxury, Premier
  }
}

// Pokédex IDs include the sex suffix for Nidoran; use the catalog identity everywhere.
export const caughtSpeciesBefore = (p, species) => !!p.pokedex?.caught?.includes(speciesData(species)?.id);
