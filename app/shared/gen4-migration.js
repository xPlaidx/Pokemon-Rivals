import { idleSessions } from "./idle-sessions.js";
// Pokémon owned before the Gen 4 update keep the moves they had: ones that never had a stored move list
// took it from their species' level-up moves, which have now changed, so write the old list down once.
import { speciesData } from "./game-data.js";
import { gen4Notice } from "./gen4-notice.js";

function gen3Moves(species, level) {
  const record = speciesData(species);
  const learned = [];
  for (const entry of record?.gen3LevelUp || record?.naturalLevelUp || record?.levelUp || []) {
    if (entry.level > Math.min(100, level)) continue;
    if (!learned.includes(entry.move)) learned.push(entry.move);
  }
  return learned.slice(-4);
}

export function keepGen3Moves(p) {
  if (!p || p.gen4Rules) return false;
  // A running idle expedition keeps its own copy of the team.
  for (const c of [...(p.party || []), ...idleSessions(p).flatMap(s => s.team || [])]) {
    c.moveIds ??= gen3Moves(c.species, c.level);
    c.learnedMoveIds = [...new Set([...(c.learnedMoveIds || []), ...c.moveIds])];
  }
  // Anyone who already has Pokémon is told what the update changes for them.
  if (p.party?.length) p.gen4Notice = gen4Notice(p);
  p.gen4Rules = true;
  return true;
}
