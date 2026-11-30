// Team Galactic's story battles (Sinnoh). Built from Platinum by scripts/build-sinnoh-galactic.mjs into
// data/sinnoh-galactic-trainers.json, and switched OFF: while this flag is false, nothing in the game lists, unlocks
// or starts them, so players see no change. To release them, set GALACTIC_STORY to true (one line) in a later release.
// Tests and tools can flip it at runtime with setGalacticStory (or start Node with RIVALS_GALACTIC_STORY=1).
export const GALACTIC_STORY = false;
let override = null;
const fromEnv = typeof process !== "undefined" && process.env?.RIVALS_GALACTIC_STORY === "1" ? true : null;
export const galacticStoryOn = () => override ?? fromEnv ?? GALACTIC_STORY;
// Pass null to go back to the shipped setting.
export const setGalacticStory = (on) => { override = on == null ? null : !!on; };
