import { areaFor } from "./expeditions.js";
import { assertAreaUnlocked } from "./trainer-progress.js";
import { registerDex, registerShinyDex } from "./trainer-progress.js";
import { logMoment } from "./timeline.js";
import { stampRegion } from "./caught-region.js";
export const GIFTS = [{ id: "celadon-eevee", area: "celadon-city", species: "Eevee", level: 25,
  title: "Celadon rooftop gift", source: "FireRed/LeafGreen · Celadon Condominiums" },
  { id: "celadon-porygon", area: "celadon-city", species: "Porygon", level: 25,
    title: "Digital Discovery", source: "Celadon City · idle expedition" }];
export const giftsAt = (p, area) => GIFTS.filter(g => g.area === area && !!p.gifts?.[g.id]).map(g => ({ ...g, claimed: !!p.gifts?.[g.id] }));
export function claimGift(p, id, createPokemon, now = Date.now()) {
  const gift = GIFTS.find(g => g.id === id);
  if (!gift) throw Error("Unknown Pokémon gift.");
  if (p.gifts?.[id]) throw Error("You already received this gift.");
  if (p.encounter || p.gymRun?.active || p.leagueRun?.active) throw Error("Finish your battle or run before receiving a gift.");
  assertAreaUnlocked(p, gift.area);
  if (id === "celadon-eevee" && !p.areaQuests?.eeveeExpedition) throw Error("Complete Eevee’s expedition in Celadon City first.");
  if (id === "celadon-porygon" && !p.areaQuests?.porygonExpedition) throw Error("Complete Digital Discovery in Celadon City first.");
  const c = createPokemon(gift.species, gift.level);
  if (!c?.id || c.species !== gift.species || c.level !== gift.level || p.party.some(m => m.id === c.id)) throw Error("Could not prepare this Pokémon gift.");
  stampRegion(p, c, gift.area);
  c.acquiredAt = now;
  p.party.push(c);
  // Gifts are stored safely without rearranging the active team or any saved box slots.
  p.gifts ??= {};
  p.gifts[id] = { pokemonId: c.id, receivedAt: now };
  registerDex(p, c.species, true);
  if (c.shiny) registerShinyDex(p, c.species);
  logMoment(p, "gift", { species: c.species, shiny: !!c.shiny, area: gift.area }, now);
  return c;
}
