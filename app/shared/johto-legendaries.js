// Compatibility exports use the same live definitions as the Journal and authoritative quest engine.
// This replaces the old disconnected preview-only Johto list.
import regional from "./data/regional-legendaries.json" with { type: "json" };
export const JOHTO_LEGENDARIES = regional.quests.filter(l => l.region === "johto");
export { legendaryQuestsFor as legendariesFor } from "./research-quests.js";
