import { reconcileHudSnapshot } from "./battle-hud.js";
import { orderedBattleSeats } from "./battle-target-stability.js";
// Quads (2v2) is drawn on the Double battle stage: your team's two Pokémon on your side (yours on the left, your partner's beside it)
// and the two opponents on the other. This turns a Quads snapshot (four trainers, `seats`) into the shape DoublesStage plays, and
// rewrites each event's actor and target to "self" or "opponent" with slot letters "a" (first) and "b" (second).
export function quadsAsDoubles(battle) {
  // Resolve the owner while the request and trainer still share a side ID.
  const seats = orderedBattleSeats(reconcileHudSnapshot(battle).seats);
  const me = seats.find((s) => s.self);
  const partner = seats.find((s) => s.ally);
  const foes = seats.filter((s) => !s.self && !s.ally);
  const where = (side) => {
    if (me?.side === side) return ["self", 0];
    if (partner?.side === side) return ["self", 1];
    const i = foes.findIndex((s) => s.side === side);
    return i < 0 ? null : ["opponent", i];
  };
  const letter = (i) => (i === 1 ? "b" : "a");
  const map = (event) => {
    const out = { ...event };
    const a = event.actor && where(event.actor);
    const t = event.target && where(event.target);
    if (a) Object.assign(out, { actor: a[0], actorSlot: letter(a[1]) });
    if (t) Object.assign(out, { target: t[0], targetSlot: letter(t[1]) });
    // The text event's nested target is in original seats, just like damage.
    // Translate it before the Doubles HUD applies a spread status effect.
    if(event.statusChange){
      const hit=where(event.statusChange.side);
      if(hit)out.statusChange={...event.statusChange,side:hit[0],slot:letter(hit[1])};
    }
    return out;
  };
  return {
    ...battle,
    side: "self",
    youSlot: 0,
    environment: battle.environment || {},
    format: "doubles",
    selfActive: [me?.active || null, partner?.active || null],
    opponentActive: [foes[0]?.active || null, foes[1]?.active || null],
    selfBalls: [...(me?.balls || []), ...(partner?.balls || [])],
    opponentBalls: foes.flatMap((s) => s.balls || []),
    events: (battle.events || []).map(map),
  };
}
