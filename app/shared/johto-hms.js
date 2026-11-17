// Johto's HM: Whirlpool (HeartGold/SoulSilver HM05), which Gen 3 does not have as an HM. Earned with the Glacier
// Badge (HGSS field_move.c: FieldMove_CheckWhirlpool needs BADGE_GLACIER). The other HMs Johto uses (Cut, Fly,
// Surf, Strength, Rock Smash, Waterfall) are the ones already earned in Kanto. Hidden until Johto opens
// (region-content.js).
import compat from "./data/whirlpool-compat.json" with { type: "json" };
export const WHIRLPOOL_ID = "hm_whirlpool";
export const WHIRLPOOL_BADGE = "glacier";
const species = new Set(compat.species);
const idOf = (name) => name.toLowerCase().replace("♀", "f").replace("♂", "m").replace(/[^a-z0-9]/g, "");
export const canLearnWhirlpool = (name) => species.has(idOf(name));
