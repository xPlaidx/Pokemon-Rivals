import { gamePreferences } from "./game-preferences";
// How long a battle line has to stay up, in real milliseconds: the time BattleText needs to type it out at the chosen text
// speed (same speeds as BattleText in BattleStage.jsx), plus a moment to read it. Battle speed only speeds up animations,
// so it never shortens this.
const TYPE_MS = { slow: 42, normal: 12, fast: 4, instant: 0 };
export const READ_MS = 220;
export const textHoldMs = (text, reduced = false) => {
  const per = reduced ? 0 : TYPE_MS[gamePreferences().textSpeed] ?? TYPE_MS.normal;
  return String(text || "").length * per + READ_MS;
};
