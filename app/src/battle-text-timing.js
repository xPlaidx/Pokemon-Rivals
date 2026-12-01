import { gamePreferences } from "./game-preferences";
import { holdMs, scaledMs } from "../shared/battle-pacing.js";
// How long a battle line has to stay up, in real milliseconds: the time BattleText needs to type it out plus a moment to read
// it. Text speed sets how fast it types; battle speed scales typing, reading time and every pause (see shared/battle-pacing.js).
export const textHoldMs = (text, reduced = false) => holdMs(text, gamePreferences(), reduced);
// A pause of `ms` at 1x, scaled by the battle speed setting.
export const pauseMs = (ms) => scaledMs(ms, gamePreferences().battleSpeed);
