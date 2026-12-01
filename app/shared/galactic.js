// Team Galactic's story battles (Sinnoh). Built from Platinum by scripts/build-sinnoh-galactic.mjs into
// data/sinnoh-galactic-trainers.json. They are switched ON: GALACTIC_STORY is the one-line off switch.
// Tests and tools can flip it at runtime with setGalacticStory (or start Node with RIVALS_GALACTIC_STORY=1).
export const GALACTIC_STORY = true;
let override = null;
const fromEnv = typeof process !== "undefined" && process.env?.RIVALS_GALACTIC_STORY === "1" ? true : null;
export const galacticStoryOn = () => override ?? fromEnv ?? GALACTIC_STORY;
// Pass null to go back to the shipped setting.
export const setGalacticStory = (on) => { override = on == null ? null : !!on; };
