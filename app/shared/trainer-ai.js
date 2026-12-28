// Trainer AI after Emerald's own battle AI (pokeemerald data/battle_ai_scripts.s), as flags a trainer carries.
// Every move starts at 100; each flagged script adds or subtracts; the AI picks at random among the best. In Emerald
// most trainers carry only CHECK_BAD_MOVE (they pick any move that is not pointless), Gym leaders, the Elite Four and
// Champions add TRY_TO_FAINT and CHECK_VIABILITY, a few add SETUP_FIRST_TURN or HP_AWARE. A wild Pokémon has no
// flags and picks any usable move. Scores here are ports of the scripts' main rules, driven by the move data of
// the simulator instead of Emerald's effect ids, and use the simulator's random numbers like the cartridge uses its own.
export const AI = {
  CHECK_BAD_MOVE: 1 << 0,
  TRY_TO_FAINT: 1 << 1,
  CHECK_VIABILITY: 1 << 2,
  SETUP_FIRST_TURN: 1 << 3,
  HP_AWARE: 1 << 8,
  TOWER_MATCHUP: 1 << 9,
  DOUBLES_PARTNER: 1 << 10,
  DOUBLES_LEARNING: 1 << 11, // Frontier-specific: allow reasonable, less optimized joint decisions
};
const BASIC = AI.CHECK_BAD_MOVE,
  SMART = AI.CHECK_BAD_MOVE | AI.TRY_TO_FAINT | AI.CHECK_VIABILITY;
// Emerald's tiers by trainer kind: routes and Gym trainers are basic, Gym leaders, the League and Champions smart,
// rivals try to faint and set up. A trainer may carry its own `ai` flags.
export function trainerAiFlags(def) {
  if (Number.isInteger(def?.ai)) return def.ai;
  switch (def?.kind) {
    case "gym": return SMART;
    case "rival": return AI.CHECK_BAD_MOVE | AI.TRY_TO_FAINT | AI.SETUP_FIRST_TURN;
    case "elite": return SMART;
    case "champion": return SMART | AI.HP_AWARE;
    default: return BASIC; // route trainers and Gym trainers
  }
}
export const SIMULATED_FRIEND_AI = SMART;

import trainerItemData from "./data/trainer-items.json" with { type: "json" };
// The items a trainer carries into battle (up to four), from the cartridges' trainer data. Returns a fresh list.
export const trainerItems = (def) => [...(def?.items || trainerItemData.kanto[def?.id] || trainerItemData.johto[def?.id] || trainerItemData.johto[String(def?.id).replace(/-johto$/, "")] || [])];

const pct = (mon) => Math.floor((mon.hp * 100) / mon.maxhp);
const typesOf = (mon) => mon.getTypes();
const effect = (b, type, mon) => (b.dex.getImmunity(type, typesOf(mon)) ? b.dex.getEffectiveness(type, typesOf(mon)) : -Infinity); // log2 multiplier
const multiplier = (e) => (e === -Infinity ? 0 : 2 ** e);
const stage = (mon, stat) => mon.boosts?.[stat] ?? 0;
// Moves whose power depends on the battle (Grass Knot, Gyro Ball, Return) have no fixed number: judge them as middling.
const VARIABLE_POWER = 60;
const isDamaging = (move) => move.category !== "Status" && (move.basePower > 0 || !!move.basePowerCallback || !!move.damage || !!move.ohko);

// Damage the move would do at its highest roll (no random numbers used), Gen 3 formula.
export function estimateDamage(b, me, foe, move) {
  if (!isDamaging(move)) return 0;
  const mult = multiplier(effect(b, move.type, foe));
  if (!mult) return 0;
  if (move.ohko) return me.level >= foe.level ? foe.hp : 0;
  if (move.damage === "level") return me.level;
  if (Number.isInteger(move.damage)) return move.damage;
  const power = move.basePower || (move.basePowerCallback ? VARIABLE_POWER : 0);
  if (!power) return 0;
  const physical = move.category === "Physical",
    attack = me.getStat(physical ? "atk" : "spa"),
    defense = Math.max(1, foe.getStat(physical ? "def" : "spd"));
  let damage = Math.floor(Math.floor((Math.floor((2 * me.level) / 5) + 2) * power * attack / defense) / 50);
  if (physical && me.status === "brn") damage = Math.floor(damage / 2);
  damage += 2;
  if (typesOf(me).includes(move.type)) damage = Math.floor(damage * 1.5);
  return Math.floor(damage * mult);
}


// Gen 4 additions to CHECK_BAD_MOVE: moves that would fail or do nothing because of a condition the move data does not show
// (Platinum's AI scripts check these per effect; Emerald's list stops at Gen 3). Returns the penalty, or null when the move is not one of these.
const toId = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
const FOE_VOLATILE_BLOCKS = new Set(["taunt", "encore", "disable", "torment", "healblock", "embargo", "gastroacid", "foresight", "miracleeye", "nightmare"]);
const SELF_VOLATILE_BLOCKS = new Set(["aquaring", "ingrain", "magnetrise", "focusenergy", "charge", "imprison", "destinybond", "grudge", "powertrick"]);
const HAZARDS = ["spikes", "toxicspikes", "stealthrock"];
const hazardsOn = (side) => HAZARDS.some((c) => side.sideConditions?.[c]);
const benchOf = (mon) => mon.side.pokemon.filter((m) => !m.fainted && m.hp > 0 && !m.isActive).length;
// How good a Pokémon's ability is to have (the simulator's own rating, -1 to 5); unknown abilities count as middling.
const abilityRating = (b, id) => b.dex.abilities.get(id)?.rating ?? 2;
// Abilities Gen 4 will not swap, copy or suppress.
const FIXED_ABILITIES = ["multitype", "wonderguard"];
// The stage totals that Power, Guard and Heart Swap would trade, and what the user would gain from it.
const SWAP_STATS = { powerswap: ["atk", "spa"], guardswap: ["def", "spd"], heartswap: ["atk", "def", "spa", "spd", "spe"] };
const swapGain = (me, foe, id) => SWAP_STATS[id].reduce((sum, st) => sum + stage(foe, st) - stage(me, st), 0);
// The foe has the type edge: one of its types hits the user super effectively and the user has no answer.
const outmatched = (b, me, foe) => Math.max(...typesOf(foe).map((t) => effect(b, t, me))) >= 1 && !hasSuperEffective(b, me, foe);
// Gen 4 status immunities by type and ability, for moves that hand a status over (Psycho Shift).
const cannotHold = (foe, status) =>
  (["psn", "tox"].includes(status) && (typesOf(foe).includes("Poison") || typesOf(foe).includes("Steel"))) ||
  (status === "brn" && typesOf(foe).includes("Fire")) || (status === "frz" && typesOf(foe).includes("Ice")) ||
  (status === "slp" && ["insomnia", "vitalspirit"].includes(foe.ability));
function gen4BadMove(b, me, foe, move) {
  const id = move.id, ability = foe.ability, foeSide = foe.side;
  const benchCount = me.side.pokemon.filter((m) => !m.fainted && m.hp > 0 && !m.isActive).length;
  const vol = move.volatileStatus;
  // Moves that only work in a certain state of the user.
  if (id === "fakeout") return me.activeMoveActions > 0 ? 10 : 0; // first turn out only
  if (id === "snore") return me.status === "slp" ? 0 : 10;
  if (id === "sleeptalk") return me.status === "slp" ? 0 : 10;
  if (id === "dreameater") return foe.status === "slp" ? 0 : 8;
  if (id === "nightmare") return foe.status !== "slp" || foe.volatiles?.nightmare ? 10 : 0;
  if (id === "rest") return pct(me) >= 100 || me.status === "slp" ? 10 : 0;
  if (id === "endeavor") return foe.hp <= me.hp ? 10 : 0;
  if (id === "painsplit") return me.hp >= foe.hp ? 8 : 0;
  if (id === "spitup" || id === "swallow") return me.volatiles?.stockpile ? (id === "swallow" && pct(me) >= 100 ? 8 : 0) : 10;
  if (id === "stockpile") return (me.volatiles?.stockpile?.layers ?? 0) >= 3 ? 10 : 0;
  if (id === "wish") return me.side.slotConditions?.[me.position]?.wish ? 10 : 0;
  // Last Resort fails until every other move has been used (and it needs another move to use first).
  if (id === "lastresort") return me.moveSlots.length >= 2 && me.moveSlots.every((slot) => slot.id === "lastresort" || slot.used) ? 0 : 10;
  // Defog clears hazards and screens; with none of either it only lowers evasion.
  if (id === "defog") {
    const clears = hazardsOn(me.side) || ["reflect", "lightscreen", "safeguard", "mist"].some((c) => foeSide.sideConditions?.[c]);
    return clears ? 0 : stage(foe, "evasion") > -6 ? 6 : 10;
  }
  // Skill Swap and Role Play: nothing to gain from the same ability, and neither works on a fixed one.
  if (id === "skillswap") return me.ability === ability || FIXED_ABILITIES.includes(ability) || FIXED_ABILITIES.includes(me.ability) ? 10 : 0;
  if (id === "roleplay") return me.ability === ability || FIXED_ABILITIES.includes(ability) || me.ability === "multitype" ? 10 : 0;
  if (id === "gastroacid") return foe.volatiles?.gastroacid || ability === "multitype" ? 10 : 0;
  // Psycho Shift hands the user's status to the foe: needs a status to give and a foe that can take it.
  if (id === "psychoshift") return !me.status || foe.status || cannotHold(foe, me.status) || foeSide.sideConditions?.safeguard ? 10 : 0;
  // Power, Guard and Heart Swap are pointless unless the foe's stages are better than the user's.
  if (SWAP_STATS[id]) return swapGain(me, foe, id) > 0 ? 0 : 10;
  if (id === "healingwish" || id === "lunardance" || id === "memento" || id === "batonpass") return benchCount ? 0 : 10;
  if ((id === "trick" || id === "switcheroo") && !me.item && !foe.item) return 10;
  if (id === "fling") return me.item ? 0 : 10;
  if (id === "protect" || id === "detect" || id === "endure") return ["protect", "detect", "endure"].includes(toId(me.lastMove?.id)) ? 8 : 0;
  if (id === "worryseed") return ["insomnia", "truant", "multitype"].includes(ability) ? 10 : 0;
  if (id === "meanlook" || id === "block" || id === "spiderweb") return foe.volatiles?.trapped || typesOf(foe).includes("Ghost") ? 10 : 0;
  if (id === "perishsong") return foe.volatiles?.perishsong || me.volatiles?.perishsong ? 10 : 0;
  if (id === "yawn") return foe.volatiles?.yawn || foe.status || ability === "insomnia" || ability === "vitalspirit" || foeSide.sideConditions?.safeguard ? 10 : 0;
  if (id === "encore") return foe.volatiles?.encore || !foe.lastMove ? 10 : 0;
  if (id === "disable") return foe.volatiles?.disable || !foe.lastMove ? 10 : 0;
  if (id === "attract") {
    const genders = [me.gender, foe.gender];
    return foe.volatiles?.attract || ability === "oblivious" || !genders.includes("M") || !genders.includes("F") || me.gender === foe.gender ? 10 : 0;
  }
  if (move.pseudoWeather === "gravity") return b.field?.pseudoWeather?.gravity ? 10 : 0;
  // Trick Room swaps the turn order: pointless while it runs unless the user is the slow one it would switch back on.
  if (move.pseudoWeather === "trickroom") {
    const slower = me.getStat("spe") < foe.getStat("spe");
    return b.field?.pseudoWeather?.trickroom ? (slower ? 0 : 10) : (slower ? 0 : 6);
  }
  if (vol && FOE_VOLATILE_BLOCKS.has(vol)) return foe.volatiles?.[vol] ? 10 : 0;
  if (vol && SELF_VOLATILE_BLOCKS.has(vol)) return me.volatiles?.[vol] ? 10 : 0;
  return null;
}

// CHECK_BAD_MOVE: -10 for moves that would do nothing or fail (the cartridge's Score_Minus10 and Minus12 cases).
function badMovePenalty(b, me, foe, move) {
  const foeSide = foe.side, ownSide = me.side;
  const ability = foe.ability;
  if (foe.ability === "soundproof" && move.flags?.sound) return 10;
  if (isDamaging(move)) {
    if (["fakeout", "snore", "dreameater", "endeavor", "spitup", "lastresort"].includes(move.id)) {
      const g = gen4BadMove(b, me, foe, move);
      if (g) return g;
    }
    if (move.ohko) return me.level < foe.level ? 10 : 0;
    const e = effect(b, move.type, foe);
    if (e === -Infinity) return 10;
    if (ability === "voltabsorb" && move.type === "Electric") return 12;
    if ((ability === "waterabsorb" || ability === "dryskin") && move.type === "Water") return 12;
    if (ability === "motordrive" && move.type === "Electric") return 12;
    if (ability === "flashfire" && move.type === "Fire") return 12;
    if (ability === "wonderguard" && e <= 0) return 10;
    if (ability === "levitate" && move.type === "Ground") return 10;
    if (move.selfdestruct && pct(me) > 50) return 3;
    return 0;
  }
  // Status moves.
  if (foe.volatiles?.substitute && move.target !== "self" && move.target !== "allySide" && move.target !== "all") return 8;
  const gen4 = gen4BadMove(b, me, foe, move);
  if (gen4 !== null) return gen4;
  if (move.status) {
    if (foe.status) return 10;
    const types = typesOf(foe);
    if ((move.status === "psn" || move.status === "tox") && (types.includes("Poison") || types.includes("Steel"))) return 10;
    if (move.status === "brn" && types.includes("Fire")) return 10;
    if (move.status === "frz" && types.includes("Ice")) return 10;
    if (move.status === "slp" && (ability === "insomnia" || ability === "vitalspirit")) return 10;
    if (foeSide.sideConditions?.safeguard) return 10;
    return 0;
  }
  if (move.volatileStatus === "confusion") return foe.volatiles?.confusion || ability === "owntempo" || foeSide.sideConditions?.safeguard ? 10 : 0;
  if (move.volatileStatus === "leechseed") return foe.volatiles?.leechseed || typesOf(foe).includes("Grass") ? 10 : 0;
  if (move.volatileStatus === "substitute") return me.volatiles?.substitute ? 8 : 0;
  if (move.heal && move.target === "self") return pct(me) >= 100 ? 8 : 0;
  const selfBoosts = move.target === "self" ? move.boosts : move.self?.boosts;
  if (selfBoosts && Object.values(selfBoosts).some((n) => n > 0))
    return Object.entries(selfBoosts).every(([stat, n]) => n <= 0 || stage(me, stat) >= 6) ? 10 : 0;
  if (move.boosts && move.target !== "self" && Object.values(move.boosts).some((n) => n < 0)) {
    if (["clearbody", "whitesmoke"].includes(ability) || foeSide.sideConditions?.mist) return 10;
    return Object.entries(move.boosts).every(([stat, n]) => n >= 0 || stage(foe, stat) <= -6) ? 10 : 0;
  }
  if (move.id === "haze") {
    const any = (mon) => Object.values(mon.boosts || {}).some((n) => n !== 0);
    return any(me) || any(foe) ? 0 : 10;
  }
  if (move.sideCondition) {
    // Entry hazards go on the foe's side; everything else (Reflect, Safeguard) on the user's.
    const layers = { spikes: 3, toxicspikes: 2, stealthrock: 1 }[move.sideCondition];
    const cond = (layers ? foeSide : ownSide).sideConditions?.[move.sideCondition];
    if (layers) return cond && (cond.layers || 1) >= layers ? 10 : 0;
    return cond ? 10 : 0;
  }
  if (move.weather) return toId(b.field?.weather) === toId(move.weather) ? 8 : 0;
  if (move.selfdestruct) return pct(me) > 50 ? 3 : 0;
  return 0;
}

// CHECK_VIABILITY: the cartridge's tuning for setup and recovery moves, ported from its scripts.
function viabilityBonus(b, me, foe, move, rand) {
  let score = 0;
  const hp = pct(me);
  // Rapid Spin and Defog: worth it when hazards sit on the user's side with teammates to protect, or the user is bound or seeded.
  if (move.id === "rapidspin" || move.id === "defog") {
    const clears = hazardsOn(me.side) && benchOf(me) > 0;
    if (clears) return 2;
    if (move.id === "rapidspin" && (me.volatiles?.leechseed || me.volatiles?.partiallytrapped)) return 1;
    return move.id === "defog" ? -1 : 0;
  }
  // U-turn and Baton Pass as switching tactics: leave when outmatched or when stages are worth passing, otherwise stay and fight.
  if (move.id === "uturn" && benchOf(me) > 0 && outmatched(b, me, foe)) return 2;
  if (move.id === "batonpass") {
    const passed = Object.values(me.boosts || {}).reduce((sum, n) => sum + Math.max(0, n), 0) + (me.volatiles?.substitute ? 2 : 0);
    if (passed >= 2) return 3;
    return outmatched(b, me, foe) ? 1 : -2;
  }
  // Ability tricks: compare the simulator's ratings of the two abilities.
  if (move.id === "skillswap" || move.id === "roleplay") {
    const gain = abilityRating(b, foe.ability) - abilityRating(b, me.ability);
    return gain >= 2 ? 2 : gain >= 1 ? 1 : -3;
  }
  if (move.id === "gastroacid") return abilityRating(b, foe.ability) >= 3 ? 1 : abilityRating(b, foe.ability) <= 1 ? -1 : 0;
  if (move.id === "psychoshift") return pct(me) <= 70 || me.status === "slp" ? 2 : 1;
  if (SWAP_STATS[move.id]) return swapGain(me, foe, move.id) >= 3 ? 2 : 1;
  // Moves that lower the user's own stats (Close Combat, Draco Meteor): fine for the finishing blow, a cost otherwise.
  const drops = isDamaging(move) && move.self?.boosts ? Object.entries(move.self.boosts).filter(([, n]) => n < 0) : [];
  if (drops.length) {
    if (estimateDamage(b, me, foe, move) >= foe.hp) return 0;
    return drops.some(([st, n]) => stage(me, st) + n <= -3) ? -3 : -1;
  }
  if (move.heal && move.target === "self") {
    // AI_CV_Heal: healing at full health or when it is safe to wait is discouraged, healing when low is good.
    if (hp === 100) return -8;
    const foeFaster = foe.getStat("spe") > me.getStat("spe");
    if (!foeFaster) return -8;
    if (hp < 70) return 0;
    return rand(256) < 30 ? 0 : -3;
  }
  const selfBoosts = move.target === "self" ? move.boosts : move.self?.boosts;
  if (move.category === "Status" && selfBoosts && Object.values(selfBoosts).some((n) => n > 0)) {
    const stat = Object.keys(selfBoosts).find((s) => selfBoosts[s] > 0);
    if (stage(me, stat) >= 3) score -= rand(256) < 100 ? 0 : 1;
    else if (hp === 100 && rand(256) >= 128) score += 2;
    if (hp > 70) return score;
    if (hp < 40) return score - 2;
    return rand(256) < 40 ? score : score - 2;
  }
  if (move.status === "par") {
    const foeFaster = foe.getStat("spe") > me.getStat("spe");
    if (foeFaster) return rand(256) < 20 ? 0 : 3;
    return hp > 70 ? 0 : -1;
  }
  if (move.status === "psn") return hp < 50 || pct(foe) <= 50 ? -1 : 0;
  if (move.status === "tox") {
    if (hp <= 50 && rand(256) >= 50) score -= 3;
    if (pct(foe) <= 50 && rand(256) >= 50) score -= 3;
    return score;
  }
  if (move.volatileStatus === "confusion") {
    const f = pct(foe);
    if (f > 70) return 0;
    if (rand(256) >= 128) score -= 1;
    if (f <= 50) score -= 1;
    if (f <= 30) score -= 1;
    return score;
  }
  // Gen 4 moves (interpretation: Platinum's scripts, ported by their intent, not their numbers).
  const slower = me.getStat("spe") < foe.getStat("spe");
  if (move.sideCondition === "tailwind") return slower ? 2 : -1; // pays off for a Pokémon that is outsped
  if (move.pseudoWeather === "trickroom") return slower ? 2 : -3;
  if (move.volatileStatus === "taunt") {
    // Worth it against a foe holding status or setup moves, a waste against one that only attacks.
    const foeStatusMoves = (foe.moveSlots || []).filter((s) => b.dex.moves.get(s.id).category === "Status").length;
    return foeStatusMoves >= 2 ? 1 : foeStatusMoves === 0 ? -2 : 0;
  }
  if (move.volatileStatus === "encore") return foe.lastMove && b.dex.moves.get(foe.lastMove.id).category === "Status" ? 2 : -1;
  if (move.volatileStatus === "healblock") return foe.moveSlots?.some((s) => b.dex.moves.get(s.id).heal) ? 1 : -1;
  if (move.volatileStatus === "yawn" || move.id === "nightmare") return slower ? 0 : 1;
  if (move.id === "wish") return hp < 70 ? 1 : -1;
  return 0;
}

// HP_AWARE: discourage moves that make no sense at the current health of either side (50% chance of -2 each).
function hpAwarePenalty(me, foe, move, rand) {
  let penalty = 0;
  const mine = pct(me), theirs = pct(foe);
  const setup = move.category === "Status" && ((move.target === "self" && move.boosts) || move.sideCondition || move.id === "bide");
  const heals = !!move.heal && move.target === "self";
  const selfHarm = !!move.selfdestruct || move.id === "bellydrum" || move.id === "curse";
  if (mine > 70 && (selfHarm || heals) && rand(100) >= 50) penalty += 2;
  else if (mine > 30 && mine <= 70 && selfHarm && rand(100) >= 50) penalty += 2;
  else if (mine <= 30 && setup && rand(100) >= 50) penalty += 2;
  const status = move.category === "Status" && move.target !== "self" && move.target !== "allySide";
  if (theirs <= 30 && status && rand(100) >= 50) penalty += 2;
  else if (theirs > 30 && theirs <= 70 && status && (move.status || move.boosts) && rand(100) >= 50) penalty += 2;
  return penalty;
}

// One score per usable move for the active Pokémon, by the flags.
// In a double battle `at` names the AI's Pokémon (`slot`, 0 or 1) and the foe it is scored against (`target`, 0 or 1).
export function scoreMoves(b, flags, rand = (n) => b.random(n), at = { slot: 0, target: 0 }) {
  const me = b.p2.active[at.slot], foe = b.p1.active[at.target];
  const moves = b.p2.activeRequest?.active?.[at.slot]?.moves || [];
  const out = [];
  moves.forEach((m, i) => {
    if (m.disabled || m.pp === 0) return;
    const move = b.dex.moves.get(m.id);
    let score = 100;
    if (flags & AI.CHECK_BAD_MOVE) score -= badMovePenalty(b, me, foe, move);
    out.push({ index: i + 1, move, score });
  });
  if (!out.length) return out;
  if (flags & AI.TRY_TO_FAINT) {
    const damage = new Map(out.map((o) => [o.index, estimateDamage(b, me, foe, o.move)]));
    const best = Math.max(...damage.values());
    for (const o of out) {
      const d = damage.get(o.index);
      if (isDamaging(o.move) && d >= foe.hp && !o.move.selfdestruct) o.score += 4 + (o.move.priority > 0 ? 2 : 0);
      else if (isDamaging(o.move) && d < best) o.score -= 1;
      if (isDamaging(o.move) && effect(b, o.move.type, foe) >= 2 && rand(256) >= 80) o.score += 2;
    }
  }
  if (flags & AI.CHECK_VIABILITY) for (const o of out) o.score += viabilityBonus(b, me, foe, o.move, rand);
  if (flags & AI.SETUP_FIRST_TURN) {
    const first = me.activeMoveActions === 0; // has not acted since it came in
    for (const o of out) {
      const setup = o.move.category === "Status" && (o.move.boosts || o.move.sideCondition || o.move.status || o.move.volatileStatus);
      if (first && setup && rand(256) >= 80) o.score += 2;
    }
  }
  if (flags & AI.HP_AWARE) for (const o of out) o.score -= hpAwarePenalty(me, foe, o.move, rand);
  for (const o of out) o.score = Math.max(0, o.score);
  return out;
}
// The move slot (1-based) to use: random among the best scores (any usable move when there are no flags).
export function chooseMove(b, flags = 0, rand = (n) => b.random(n)) {
  const scored = scoreMoves(b, flags, rand);
  if (!scored.length) return 1; // Struggle
  const top = Math.max(...scored.map((s) => s.score));
  const best = scored.filter((s) => s.score === top);
  return best[rand(best.length)].index;
}

// The healthy teammates that could come in (not the Pokémon in front, not fainted), as { mon, i } with 0-based party slots.
const bench = (b) => b.p2.pokemon.map((mon, i) => ({ mon, i })).filter(({ mon }) => !mon.fainted && !mon.isActive && mon.hp > 0);
const hasSuperEffective = (b, mon, foe) =>
  mon.moveSlots.some((slot) => {
    const move = b.dex.moves.get(slot.id);
    return isDamaging(move) && !move.ohko && effect(b, move.type, foe) >= 1;
  });

// Who to send out (after a KO or a forced switch, or when the trainer switches mid-battle). Emerald's own order
// (GetMostSuitableMonToSwitchInto): prefer a teammate that has a super-effective move against the Pokémon in front,
// the best type matchup first; if none has one, the teammate whose best move does the most damage. (The cartridge
// ranks the type matchup by which teammate would take the MOST damage, which looks like a slip; here the one that
// stands up best wins.) `from` limits the choice to given { mon, i } entries.
export function chooseSendOut(b, rand = (n) => b.random(n), from = null) {
  const foe = b.p1.active.find((m) => m && !m.fainted && m.hp > 0) || b.p1.active[0];
  const candidates = from || bench(b);
  if (!candidates.length) return -1;
  if (!foe) return candidates[0].i + 1;
  const foeTypes = typesOf(foe);
  const matchup = ({ mon }) => {
    let offence = 0;
    for (const slot of mon.moveSlots) {
      const move = b.dex.moves.get(slot.id);
      if (!isDamaging(move) || move.ohko) continue;
      offence = Math.max(offence, multiplier(effect(b, move.type, foe)) * (typesOf(mon).includes(move.type) ? 1.5 : 1));
    }
    const incoming = Math.max(...foeTypes.map((t) => multiplier(effect(b, t, mon))));
    return offence - incoming;
  };
  const pickBest = (list, score) => {
    const scored = list.map((c) => ({ ...c, s: score(c) }));
    const top = Math.max(...scored.map((c) => c.s));
    return scored.find((c) => c.s === top); // ties keep the trainer's own party order
  };
  const withSuperEffective = candidates.filter(({ mon }) => hasSuperEffective(b, mon, foe));
  if (withSuperEffective.length) return pickBest(withSuperEffective, matchup).i + 1;
  const mostDamage = ({ mon }) =>
    Math.max(0, ...mon.moveSlots.map((slot) => {
      const move = b.dex.moves.get(slot.id);
      return estimateDamage(b, mon, foe, move);
    }));
  return pickBest(candidates, mostDamage).i + 1;
}

// Tower scouts the opposing Pokémon's typing and its most recently revealed attack, not its moveset.
const SWITCH_IN_ABILITIES = {
  flashfire: "Fire", waterabsorb: "Water", dryskin: "Water", voltabsorb: "Electric", motordrive: "Electric", levitate: "Ground",
};
function matchupPressure(b, foe, mon) {
  const seen = b.dex.moves.get(foe.lastMove?.id || "");
  const threats = isDamaging(seen) ? [...typesOf(foe), seen.type] : typesOf(foe);
  return Math.max(...threats.map(type => {
    if (foe.ability !== "moldbreaker" && SWITCH_IN_ABILITIES[mon.ability] === type) return 0;
    return multiplier(effect(b, type, mon));
  }));
}

function matchupAttack(b, mon, foe, slots) {
  return Math.max(0, ...slots.map(slot => {
    if (slot.disabled || slot.pp <= 0) return 0;
    const move = b.dex.moves.get(slot.id);
    if (!isDamaging(move) || move.ohko || badMovePenalty(b, mon, foe, move) >= 8) return 0;
    return estimateDamage(b, mon, foe, move) * (move.accuracy === true ? 1 : move.accuracy / 100);
  }));
}

function entryHealth(b, mon) {
  const hazards = mon.side.sideConditions;
  const rock = hazards?.stealthrock ? multiplier(effect(b, "Rock", mon)) / 8 : 0;
  const spikes = hazards?.spikes && mon.isGrounded() ? [0, 1 / 8, 1 / 6, 1 / 4][hazards.spikes.layers || 1] : 0;
  return mon.hp / mon.maxhp - (mon.ability === "magicguard" ? 0 : rock + spikes);
}

function towerMatchupSwitch(b, rand, me, foe, request, team) {
  if (!request || me.volatiles?.lockedmove || me.volatiles?.twoturnmove || me.volatiles?.mustrecharge) return 0;
  const raised = Object.values(me.boosts || {}).reduce((sum, n) => sum + Math.max(0, n), 0);
  if (raised >= 2) return 0; // keep a setup that the trainer has invested turns into
  const currentAttack = matchupAttack(b, me, foe, request.moves || []);
  if (currentAttack >= foe.hp) return 0; // take the finishing blow instead
  const currentPressure = matchupPressure(b, foe, me);
  const walled = currentAttack <= foe.maxhp * 0.08;
  if (!walled && (currentPressure < 2 || currentAttack >= foe.maxhp * 0.35)) return 0;
  const options = team.flatMap(({ mon, i }) => {
    const hp = entryHealth(b, mon);
    if (hp < 0.18 || mon.status === "slp" || mon.status === "frz") return [];
    const pressure = matchupPressure(b, foe, mon);
    if (pressure > 1 || (walled ? pressure > currentPressure : pressure > currentPressure / 2)) return [];
    const attack = matchupAttack(b, mon, foe, mon.moveSlots);
    if (attack < Math.min(foe.hp, foe.maxhp * 0.20) || attack < currentAttack * 1.15) return [];
    // Safety on entry comes first; prefer healthier options that actually threaten the opponent.
    return [{ i, score: 1 - pressure + hp + Math.min(attack / foe.maxhp, 1) }];
  }).sort((a, b) => b.score - a.score);
  return options.length && rand(walled ? 2 : 4) === 0 ? options[0].i + 1 : 0;
}

// Emerald's ShouldSwitch: whether the trainer takes the Pokémon in front out instead of attacking, and for whom (a 1-based
// party slot, or 0 to stay in). Every trainer does this (a wild Pokémon never does). In order: a Perish Song about to end,
// Wonder Guard it cannot break, a teammate that absorbs the Fire, Water or Electric move that just hit, Natural Cure
// curing sleep, then (unless it has a super-effective move or has raised its stats) a teammate that is immune to or
// resists the last move that hit it and has a super-effective move against the attacker.
// In a double battle `at` names the Pokémon that is thinking (`slot`) and the foe it weighs up (`target`), and `exclude` holds
// the 0-based party positions its partner already chose to bring in this turn.
export function shouldSwitch(b, rand = (n) => b.random(n), at = { slot: 0, target: 0 }, exclude = new Set()) {
  const me = b.p2.active[at.slot], foe = b.p1.active[at.target];
  if (!me || !foe || me.fainted) return 0;
  const request = b.p2.activeRequest?.active?.[at.slot];
  if (request?.trapped || me.volatiles?.partiallytrapped || me.volatiles?.ingrain) return 0;
  if (foe.ability === "shadowtag" || foe.ability === "arenatrap") return 0;
  if (foe.ability === "magnetpull" && typesOf(me).includes("Steel")) return 0;
  const team = bench(b).filter(({ i }) => !exclude.has(i));
  if (!team.length) return 0;
  const last = me.attackedBy?.at(-1);
  const lastMove = last ? b.dex.moves.get(last.move) : null;
  const hit = lastMove && isDamaging(lastMove) ? lastMove : null;
  const best = (list = team) => chooseSendOut(b, rand, list);
  // Perish Song: about to be taken out whatever it does.
  if (me.volatiles?.perishsong && (me.volatiles.perishsong.duration ?? 9) <= 1) return best();
  // Wonder Guard: nothing it has can hurt the foe.
  if (foe.ability === "wonderguard" && !hasSuperEffective(b, me, foe)) {
    const answer = team.filter(({ mon }) => hasSuperEffective(b, mon, foe));
    if (answer.length) return best(answer);
  }
  const tower = !!(b.rivalsAI & AI.TOWER_MATCHUP) && b.gameType === "singles";
  // Emergency and forced switches aren't subject to the tactical cooldown.
  if (tower && b.rivalsLastSwitchTurn != null && b.turn - b.rivalsLastSwitchTurn < 3) return 0;
  // A teammate that absorbs the type that just hit.
  if (hit && !(hasSuperEffective(b, me, foe) && rand(3) !== 0)) {
    const absorber = { Fire: "flashfire", Water: "waterabsorb", Electric: "voltabsorb" }[hit.type];
    if (absorber && me.ability !== absorber) {
      for (const { mon, i } of team) if (mon.ability === absorber && rand(2) === 1) return i + 1;
    }
  }
  // The Pokémon in front has the best of it: a super-effective move (the cartridge ignores that one time in ten).
  const answersTheHit = (list, wanted, oneIn) => {
    if (!hit) return 0;
    for (const { mon, i } of list) {
      const e = effect(b, hit.type, mon);
      const matches = wanted === "immune" ? e === -Infinity : e !== -Infinity && e < 0;
      if (!matches) continue;
      if (mon.moveSlots.some((slot) => {
        const move = b.dex.moves.get(slot.id);
        return isDamaging(move) && !move.ohko && effect(b, move.type, foe) >= 1 && rand(oneIn) === 0;
      })) return i + 1;
    }
    return 0;
  };
  // Natural Cure: asleep, healthy enough, and the sleep is the only thing wrong: swap to cure it.
  if (me.status === "slp" && me.ability === "naturalcure" && pct(me) >= 50) {
    if ((!hit) && rand(2) === 1) return best();
    return answersTheHit(team, "immune", 1) || answersTheHit(team, "resisted", 1) || (rand(2) === 1 ? best() : 0);
  }
  if (tower) {
    const tactical = towerMatchupSwitch(b, rand, me, foe, request, team);
    if (tactical) return tactical;
  }
  if (hasSuperEffective(b, me, foe) && rand(10) !== 0) return 0;
  const raised = Object.values(me.boosts || {}).reduce((sum, n) => sum + Math.max(0, n), 0);
  if (raised > 3) return 0;
  return answersTheHit(team, "immune", 2) || answersTheHit(team, "resisted", 3);
}

// ── Items in battle (Emerald's ShouldUseItem) ───────────────────────────────────────────────────────────────────────
// What each item the AI recognises does. `heal` is HP restored (Infinity: all of it), `cure` the status it cures (true: any).
const BATTLE_ITEMS = {
  potion: { name: "Potion", heal: 20 }, superpotion: { name: "Super Potion", heal: 50 }, hyperpotion: { name: "Hyper Potion", heal: 200 },
  maxpotion: { name: "Max Potion", heal: Infinity }, fullrestore: { name: "Full Restore", heal: Infinity, cure: true, full: true },
  fullheal: { name: "Full Heal", cure: true }, antidote: { name: "Antidote", cure: "psn" }, paralyzeheal: { name: "Parlyz Heal", cure: "par" },
  awakening: { name: "Awakening", cure: "slp" }, burnheal: { name: "Burn Heal", cure: "brn" }, iceheal: { name: "Ice Heal", cure: "frz" },
  xattack: { name: "X Attack", boost: "atk" }, xdefend: { name: "X Defend", boost: "def" }, xspeed: { name: "X Speed", boost: "spe" },
  xspecial: { name: "X Special", boost: "spa" }, xaccuracy: { name: "X Accuracy", boost: "accuracy" }, direhit: { name: "Dire Hit", crit: true },
  guardspec: { name: "Guard Spec.", mist: true },
};
const canCure = (mon, cure) => (cure === true ? !!mon.status || !!mon.volatiles?.confusion : cure === "psn" ? ["psn", "tox"].includes(mon.status) : mon.status === cure);
// Whether the trainer uses an item this turn, and which (an index into b.rivalsItems, or -1). In Emerald's order: for each
// item slot, Full Restore under a quarter of health, a healing item under a quarter or when the missing HP is more than
// it restores, a cure for a status the Pokémon has, X items, Dire Hit and Guard Spec. only on the Pokémon's first turn.
// Later slots are only used when few teammates are left (the cartridge saves them).
export function shouldUseItem(b, slot = 0) {
  const items = b.rivalsItems;
  const me = b.p2.active[slot];
  if (!items?.length || !me || me.fainted || me.hp <= 0) return -1;
  const alive = b.p2.pokemon.filter((m) => !m.fainted && m.hp > 0).length;
  const total = b.rivalsItemCount ?? items.length;
  const first = me.activeMoveActions === 0; // has not acted since it came in
  for (let i = 0; i < items.length; i++) {
    if (i !== 0 && alive > total - i + 1) continue;
    const it = BATTLE_ITEMS[items[i]];
    if (!it) continue;
    if (it.full) { if (me.hp < Math.floor(me.maxhp / 4)) return i; continue; }
    if (it.heal) { if (me.hp < Math.floor(me.maxhp / 4) || me.maxhp - me.hp > it.heal) return i; continue; }
    if (it.cure) { if (canCure(me, it.cure)) return i; continue; }
    if (it.boost || it.crit) { if (first) return i; continue; }
    if (it.mist && first && !b.p2.sideConditions?.mist) return i;
  }
  return -1;
}
// Uses the item: its effect, a line in the battle log, the slot emptied, and the trainer's turn spent.
// `slot` is the Pokémon that used it; in a double battle the caller turns that slot's action into a pass (see chooseWithItems).
export function useTrainerItem(b, index, slot = 0) {
  const id = b.rivalsItems[index], it = BATTLE_ITEMS[id], me = b.p2.active[slot];
  b.rivalsItems[index] = null;
  b.add("message", `${b.p2.name} used ${it.name}!`);
  if (it.heal) {
    me.heal(it.heal === Infinity ? me.maxhp : it.heal);
    b.add("-heal", me, me.getHealth, "[from] item: " + it.name);
  }
  if (it.cure && canCure(me, it.cure)) {
    me.cureStatus();
    delete me.volatiles.confusion;
  }
  if (it.boost) b.boost({ [it.boost]: 1 }, me, me, { id, name: it.name, effectType: "Item" });
  if (it.crit) me.addVolatile("focusenergy");
  if (it.mist) b.p2.addSideCondition("mist", me);
  if (b.gameType === "doubles") return; // the double-battle caller builds the whole turn
  b.p2.choice.actions = [{ choice: "pass" }];
  b.p2.choice.cantUndo = true;
  if (b.allChoicesDone()) b.commitChoices();
}

// ── Double battles ───────────────────────────────────────────────────────────────────────────────────────────────
// Emerald scores every move against every foe on the field for each of the trainer's Pokémon, then takes the best
// (BattleAI_ChooseMoveOrAction_Doubles): the same scripts as in a single battle, aimed at one target at a time.
const AIMED_AT_ONE = new Set(["normal", "any", "adjacentFoe"]);
// Plans the trainer's whole turn: for each Pokémon, Emerald's order of thought (switch out, use an item, otherwise the best move
// against the best target). Returns the choice string and the slots whose turn went on an item.
// Competitive Doubles only: compare both legal choices together. Ordinary
// trainers and existing friend simulator retain their unchanged planner.
const protective = new Set(["protect","detect"]);
const allyImmune = (b,m,move) => {
 const a=m?.ability;
 if (!m || !b.dex.getImmunity(move.type,m.getTypes())) return true;
 return (move.type==="Ground"&&a==="levitate") ||
        (move.type==="Electric"&&["voltabsorb","motordrive"].includes(a)) ||
        (move.type==="Water"&&["waterabsorb","dryskin"].includes(a)) ||
        (move.type==="Fire"&&a==="flashfire");
};
const speed=m=>m?.getStat("spe")||0;
function competitiveDoublesPlan(b,flags,rand) {
 const req=b.p2.activeRequest;
 const learning=!!(flags & AI.DOUBLES_LEARNING);
 const foes=b.p1.active.map((m,i)=>({m,i})).filter(({m})=>m&&!m.fainted&&m.hp>0);
 const alive=m=>m&&!m.fainted&&m.hp>0;
 const active=b.p2.active;
 const taken=new Set();
 const options=(slot)=>{
   const me=active[slot],ally=active[1-slot],request=req?.active?.[slot];
   if(!request||!alive(me)||!foes.length)return [{choice:"pass",score:100,slot}];
   const swap=shouldSwitch(b,rand,{slot,target:foes[0].i},taken);
   if(swap){taken.add(swap-1);return [{choice:`switch ${swap}`,score:100,slot,swap:swap-1}];}
   const candidates=[];
   for(const {m:foe,i} of foes)for(const entry of scoreMoves(b,flags,rand,{slot,target:i})){
     const {move,index}=entry;const id=move.id,locked=request.moves?.[index-1]?.target==null;
     if(move.target==="adjacentAlly"&&!alive(ally))continue;
     const allyTarget=move.target==="adjacentAlly";
     let score=entry.score;
     const damaging=isDamaging(move);
     if(damaging){
       const damage=estimateDamage(b,me,foe,move);
       score+=Math.min(8,8*damage/Math.max(1,foe.hp));
       if(move.target==="allAdjacentFoes"||move.target==="allAdjacent")
         score+=foes.reduce((n,{m})=>n+(m===foe?0:Math.min(5,5*estimateDamage(b,me,m,move)/Math.max(1,m.hp))),0);
     } else if(id==="trickroom"){
       const own=speed(me)+speed(ally),opp=foes.reduce((n,{m})=>n+speed(m),0);
       score += !b.field.pseudoWeather.trickroom && own<opp ? 14 : -18;
     } else if(id==="raindance"||id==="sunnyday"){
       const ability=ally?.ability, preferred=id==="raindance"?["swiftswim","raindish","dryskin"]:["chlorophyll","solarpower","flowergift"];
       const power=id==="raindance"?"Water":"Fire";
       const boosts=preferred.includes(ability)||ally?.moveSlots?.some(s=>b.dex.moves.get(s.id).type===power&&isDamaging(b.dex.moves.get(s.id)));
       score+=boosts&&b.field.weather!==id?12:-16;
     } else if(id==="followme"&&alive(ally)){
       score+=pct(me)>45&&pct(ally)<65?8:0;
     } else if(protective.has(id)){
       score+=pct(me)<40&&!protective.has(toId(me.lastMove?.id))?4:-4;
     } else if(id==="helpinghand") score+=alive(ally)?3:-100;
     const target=allyTarget?-(2-slot):i+1;
     const choice=(AIMED_AT_ONE.has(move.target)||allyTarget)&&!locked?`move ${index} ${target}`:`move ${index}`;
     candidates.push({choice,score,move,slot,target:i,damage:estimateDamage(b,me,foe,move)});
   }
   return candidates.length?candidates:[{choice:"move 1",score:100,slot}];
 };
 const left=options(0),right=options(1);let best=[],top=-Infinity;
 const alternatives=[];
 for(const one of left)for(const two of right){
   let score=one.score+two.score;
   for(const [pick,partner] of [[one,two],[two,one]]){
     const move=pick.move;if(!move)continue;
     const me=active[pick.slot], ally=partner.swap==null?active[partner.slot]:b.p2.pokemon[partner.swap];
     if(move.target==="allAdjacent"&&alive(ally)&&!allyImmune(b,ally,move)&&!protective.has(partner.move?.id))
       score-=24+Math.min(20,20*estimateDamage(b,me,ally,move)/Math.max(1,ally.hp));
     if(move.id==="helpinghand")score+=partner.move&&isDamaging(partner.move)?10:-35;
   }
   if(one.move?.id===two.move?.id&&["raindance","sunnyday","trickroom","followme"].includes(one.move?.id))score-=45;
   if(["raindance","sunnyday"].includes(one.move?.id)&&["raindance","sunnyday"].includes(two.move?.id))score-=40;
   if(one.target===two.target&&one.move&&two.move&&AIMED_AT_ONE.has(one.move.target)&&AIMED_AT_ONE.has(two.move.target)&&isDamaging(one.move)&&isDamaging(two.move)&&Math.max(one.damage,two.damage)>=b.p1.active[one.target]?.hp)score-=12;
   if(score>top){top=score;best=[];}if(score===top)best.push([one,two]);
   if(learning)alternatives.push({score,pair:[one,two]});
 }
 if(learning)best=alternatives.filter(entry=>entry.score>=top-8).map(entry=>entry.pair);
 return {choice:(best[rand(best.length)]||[left[0],right[0]]).map(p=>p.choice).join(", "),itemSlots:[]};
}
export function planDoublesTurn(b, flags = 0, rand = (n) => b.random(n)) {
  if(flags & AI.DOUBLES_PARTNER)return competitiveDoublesPlan(b,flags,rand);
  const request = b.p2.activeRequest;
  const foes = b.p1.active.map((m, i) => ({ m, i })).filter(({ m }) => m && !m.fainted && m.hp > 0);
  const out = [], itemSlots = [], taken = new Set();
  for (let slot = 0; slot < (request?.active?.length || 0); slot++) {
    const me = b.p2.active[slot];
    if (!request.active[slot] || !me || me.fainted || me.hp <= 0 || !foes.length) { out.push("pass"); continue; }
    if (flags) {
      const swap = shouldSwitch(b, rand, { slot, target: foes[0].i }, taken);
      if (swap) { taken.add(swap - 1); out.push(`switch ${swap}`); continue; }
      const item = shouldUseItem(b, slot);
      if (item >= 0) { useTrainerItem(b, item, slot); itemSlots.push({ slot }); out.push("pass"); continue; }
    }
    let best = [], top = -1;
    for (const { i } of foes) {
      const scored = scoreMoves(b, flags, rand, { slot, target: i });
      for (const s of scored) {
        if (s.score > top) { top = s.score; best = []; }
        if (s.score === top) best.push({ index: s.index, move: s.move, target: i + 1 });
      }
    }
    if (!best.length) { out.push("move 1"); continue; } // Struggle
    const pick = best[rand(best.length)];
    // A Pokémon in the middle of a two-turn move (Solar Beam, Skull Bash) is only offered that move, with no target to name.
    const locked = request.active[slot].moves?.[pick.index - 1]?.target == null;
    out.push(AIMED_AT_ONE.has(pick.move.target) && !locked ? `move ${pick.index} ${pick.target}` : `move ${pick.index}`);
  }
  return { choice: out.join(", "), itemSlots };
}
export const chooseDoublesActions = (b, flags = 0, rand = (n) => b.random(n)) => planDoublesTurn(b, flags, rand).choice;
// A replacement for each slot that must be refilled, no two the same.
export function chooseDoublesSendOuts(b, rand = (n) => b.random(n)) {
  const needed = b.p2.activeRequest?.forceSwitch || [];
  const taken = new Set();
  return needed.map((need) => {
    if (!need) return "pass";
    const from = bench(b).filter(({ i }) => !taken.has(i));
    const pick = from.length ? chooseSendOut(b, rand, from) : -1;
    if (pick < 0) return "pass";
    taken.add(pick - 1);
    return `switch ${pick}`;
  }).join(", ");
}
