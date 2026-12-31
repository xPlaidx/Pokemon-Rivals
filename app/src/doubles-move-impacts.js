// One move event can produce damage or substitute events for several slots, or several hits on one slot.
const spreadTargetTypes = new Set(["allAdjacent", "allAdjacentFoes", "all"]);
const spotKey = ({ target, targetSlot }) => `${target}:${targetSlot === "b" ? 1 : 0}`;

export function doublesMoveImpacts(move, upcoming) {
  const bySlot = new Map();
  let failed = false;
  let dollDrop = false;
  for (const event of upcoming) {
    if (["move", "switch", "faint"].includes(event.kind)) break;
    const damage = event.kind === "-damage" && !event.residual;
    const substitute = event.kind === "sub" && event.phase !== "start";
    if ((damage || substitute) && event.target) {
      const key = spotKey(event);
      if (!bySlot.has(key)) bySlot.set(key, { target: event.target, targetSlot: event.targetSlot, hits: 0 });
      if (damage) bySlot.get(key).hits++;
    }
    if (["-miss", "-immune", "-fail"].includes(event.kind)) failed = true;
    if (event.kind === "sub" && event.phase === "start" &&
        event.actor === move.actor && event.actorSlot === move.actorSlot) dollDrop = true;
  }
  const targets = [...bySlot.values()];
  const primary = (move.sequentialSpread ? targets[0] : bySlot.get(spotKey(move))) || targets[0] || null;
  const spread = !!move.sequentialSpread || targets.length > 1 || spreadTargetTypes.has(move.targetType);
  return {
    primary,
    others: targets.filter(target => target !== primary),
    // A failure against one Pokémon does not turn a successful spread move into a miss.
    miss: failed && !primary && !dollDrop,
    dollDrop,
    repeatKey: !spread && primary?.hits > 1 ? spotKey(primary) : null,
  };
}

export function repeatsDoublesHit(repeat, hit) {
  if (!repeat || hit.residual || repeat.key !== spotKey(hit)) return false;
  repeat.seen += 1;
  return repeat.seen > 1;
}

// Every spread move gets one full attack animation. A secondary target gets
// only a local impact when its own public damage/substitute event arrives;
// this also accepts older snapshots without the sequentialSpread marker.
export function sequentialDoublesTargets(plan) {
  return new Set(plan.others.map(spotKey));
}
export function nextSequentialDoublesHit(sequence, event) {
  if(!sequence || event.residual) return false;
  const key=spotKey(event);
  if(!sequence.has(key))return false;
  sequence.delete(key);
  return true;
}
