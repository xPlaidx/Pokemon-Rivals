// The species that belong to Johto alone. They are in the catalog (shared/game-data.js) so Johto can run, but a player who has not
// opened Johto is never offered one: not in the Pokédex list, not in a reward or Day Care egg, not in a trade.
import johto from "./data/gen3-johto.json" with { type: "json" };
import { regionOpen } from "./region-content.js";
export const JOHTO_NATIVE_IDS = new Set(johto.ids);
const idOf = (name) => String(name).toLowerCase().replace("♀", "f").replace("♂", "m").replace(/[^a-z0-9]/g, "");
export const isJohtoNative = (name) => JOHTO_NATIVE_IDS.has(idOf(name));
// Whether this player may be offered (or receive) the species.
export const speciesAvailable = (p, name) => !isJohtoNative(name) || regionOpen(p, "johto");
