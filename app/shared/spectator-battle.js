// A read-only view of what both battlers have publicly revealed. Neither
// trainer's private HP, owned Pokémon IDs, move requests or future choices are
// sent, and the spectator doesn't acquire a side or a room seat.
import { activeView, battleEvents, isDoubles } from "./battle.js";

export function spectatorBattle(b, names, avatars = {}) {
  const sides = ["p1", "p2"].map(side => b[side].active.map(mon => {
    if (!mon) return null;
    const v = activeView(mon, false);
    const { species, form, name, gender, hp, maxhp, level, status, hiddenWhileCharging, shiny, fainted, sub } = v;
    // A presentation-only identity, unrelated to an owned Pokémon's record.
    return { id: [side, species, form ?? "", name, gender].join(":"), species, form, name, gender, hp, maxhp, level, status, hiddenWhileCharging, shiny, fainted, sub, publicHp: true, trainer: b[side].name };
  }));
  const individual = (i) => ({ ...sides[i][0], trainer: names[i] });
  const balls = side => b[side].pokemon.map(mon => mon.fainted || mon.hp <= 0 ? "fainted" : "ok");
  // There is no viewer side: both sides' switch/damage events use percentages.
  const events = battleEvents(b, null).map(e => e.text?.startsWith("Foe ") ? {...e, text:e.text.slice(4)} : e);
  const log = b.log.filter((line, i, all) => {
    if (all[i-1]?.startsWith("|split|")) return false;
    return /^\|(message|move|faint|win|turn|-supereffective|-resisted|-crit|-status|cant|switch|drag)\|/.test(line);
  }).map(line => /^\|(switch|drag)\|/.test(line) ? line.split("|").slice(0,4).join("|").replace(/^\|drag\|/, "|switch|") : line).slice(-20);
  return {
    trainers: names, turn: b.turn, ended: b.ended, winner: b.winner,
    sides, log,
    presentation: {
      spectator: true, side: "p1", kind: "friend", format: isDoubles(b) ? "doubles" : "singles",
      turn: b.turn, ended: b.ended, winner: b.winner, events,
      self: sides[0][0] ? individual(0) : null, opponent: sides[1][0] ? individual(1) : null,
      ...(isDoubles(b) ? { selfActive: sides[0], opponentActive: sides[1] } : {}),
      selfBalls: balls("p1"), opponentBalls: balls("p2"),
      selfAvatar: avatars[names[0]] || "red", opponentAvatar: avatars[names[1]] || "red",
    }
  };
}
