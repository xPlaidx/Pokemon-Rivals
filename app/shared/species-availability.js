// Species can be loaded for battle/data lookups without being offered before their region opens.
import johto from "./data/gen3-johto.json" with { type: "json" };
import hoenn from "./data/gen3-hoenn.json" with { type: "json" };
import { regionOpen } from "./region-content.js";
import { GEN4_IDS } from "./gen4-species.js";
export const JOHTO_NATIVE_IDS = new Set(johto.ids);
export const HOENN_NATIVE_IDS = new Set(hoenn.ids);
const idOf = (name) => String(name).toLowerCase().replace("♀", "f").replace("♂", "m").replace(/[^a-z0-9]/g, "");
export const isJohtoNative = (name) => JOHTO_NATIVE_IDS.has(idOf(name));
export const isHoennNative = (name) => HOENN_NATIVE_IDS.has(idOf(name));
export const speciesRegion = (name) => GEN4_IDS.has(idOf(name)) ? "sinnoh" : isHoennNative(name) ? "hoenn" : isJohtoNative(name) ? "johto" : "kanto";
export const speciesAvailable = (p, name) => regionOpen(p, speciesRegion(name));
