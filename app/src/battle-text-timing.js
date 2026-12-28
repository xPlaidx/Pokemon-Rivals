import { playbackPreferences } from "./battle-playback-preferences.js";
import { gamePreferences } from "./game-preferences";
import { holdMs, scaledMs } from "../shared/battle-pacing.js";
// How long a battle line has to stay up, in real milliseconds: the time BattleText needs to type it out plus a moment to read
// it. Text speed sets how fast it types; battle speed scales typing, reading time and every pause (see shared/battle-pacing.js).
export const textHoldMs = (text, reduced = false, faintHandoff = false, spectator = false) => holdMs(text, playbackPreferences(gamePreferences(), spectator), reduced, faintHandoff);
// A pause of `ms` at 1x, scaled by the battle speed setting.
export const pauseMs = (ms, spectator = false) => scaledMs(ms, playbackPreferences(gamePreferences(), spectator).battleSpeed);
