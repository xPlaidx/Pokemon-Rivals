// Three-way battles: a 1v1v1 free-for-all, three trainers with one Pokémon on the field each (the design leaves room for two
// each later: nothing here assumes a single active Pokémon except the `active[0]` helpers below).
//
// @pkmn/sim has a free-for-all game type, but only for four sides. Rather than patch the library, a three-way battle is a
// four-side free-for-all whose fourth side is a "ghost": a one-Pokémon side that is knocked out before turn 1, exactly as if a
// fourth trainer had been eliminated. The engine already handles eliminated sides natively (adjacency, targeting, spread
// moves, winning), so everything a trainer sees about the ghost is hidden here: it never appears in a snapshot or the log.
import { Battle, Dex } from "@pkmn/sim";
import { armBattleBreakdown } from "./battle-breakdown.js";
import { armGen4Spread, GEN4_SPREAD_MODIFIER } from "./gen4-spread.js";
import { estimateDamage } from "./trainer-ai.js";
import { battleEvents, activeView, nameView, useBasePP } from "./battle.js";

export const FFA_SEATS = ["p1", "p2", "p3"];
export const FFA_GHOST = "p4";
// Use the Gen IV cartridge Doubles/multi-battle spread rule for Rivals' custom three-trainer FFA.
export const FFA_SPREAD_MODIFIER = GEN4_SPREAD_MODIFIER;
// Damage taken from a move by a trainer both opponents attacked last turn: -25% (the anti gang-up rule).
export const FOCUS_REDUCTION = 0.75;
// The gang-up rule is switched off for now (maintainer, Dec 2): nobody is marked, no damage is reduced and the screen shows no -25% tag.
// Set this to true to bring it back: the rest of the code and its tests are unchanged.
export const GANG_UP_RULE = false;
// Anti-stalling: a battle still going after this many turns is called and the trainers are ranked by team HP (see `capFfa`).
export const FFA_TURN_CAP = 60;

export const isFfa = (b) => b?.gameType === "freeforall";

let ffaFormat;
function format() {
  if (ffaFormat) return ffaFormat;
  const base = Dex.formats.get("gen4customgame");
  ffaFormat = Object.assign(Object.create(Object.getPrototypeOf(base)), base, { gameType: "freeforall", playerCount: 4 });
  return ffaFormat;
}

const ghostSet = () => ({
  name: "Ghost",
  species: "Magikarp",
  level: 1,
  moves: ["splash"],
  ability: "No Ability",
  nature: "Hardy",
  evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
  ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
  gender: "M",
});

// The anti gang-up damage rule. A battle restored from a save is a plain Battle, so the rule is attached to the instance (not a
// subclass) and `armFfa` is called again after every restore. The hook is not enumerable, so it never lands in a saved battle.
export function armFfa(b) {
  armGen4Spread(b);
  if (!b || b.rivalsFfaArmed) return b;
  const runEvent = b.runEvent.bind(b);
  Object.defineProperty(b, "rivalsFfaArmed", { value: true, enumerable: false });
  Object.defineProperty(b, "runEvent", {
    enumerable: false,
    configurable: true,
    writable: true,
    value: (eventid, target, source, sourceEffect, relayVar, ...rest) => {
      // For this event `target` is the attacker and `source` the Pokémon being hit (the engine's argument order).
      if (eventid === "ModifyDamage" && typeof relayVar === "number" && source?.side && b.rivalsFfa?.focus?.includes(source.side.id))
        relayVar = b.modify(relayVar, FOCUS_REDUCTION);
      return runEvent(eventid, target, source, sourceEffect, relayVar, ...rest);
    },
  });
  // Speed ties. The engine breaks a full tie (same priority, same Speed) at random. Rivals rotates the seat order instead, so
  // no trainer is favoured: the seat that wins ties moves one place along every turn.
  const speedSort = b.speedSort.bind(b);
  Object.defineProperty(b, "speedSort", {
    enumerable: false,
    configurable: true,
    writable: true,
    value: (list, comparator = b.comparePriority) =>
      speedSort(list, (x, y) => {
        const delta = comparator(x, y);
        if (delta) return delta;
        const sx = seatOf(x), sy = seatOf(y);
        return sx === undefined || sy === undefined ? 0 : seatRank(b, sx) - seatRank(b, sy);
      }),
  });
  // The engine's free-for-all rule is that a move aimed at an opponent who already fainted this turn simply fails. Rivals plays it
  // like the cartridge's double battles: the move goes to the opponent still standing (and fails only when nobody is left).
  const getTarget = b.getTarget.bind(b);
  Object.defineProperty(b, "getTarget", {
    enumerable: false,
    configurable: true,
    writable: true,
    value: (pokemon, move, targetLoc, originalTarget) => {
      const target = getTarget(pokemon, move, targetLoc, originalTarget);
      if (target?.fainted && target.side !== pokemon.side && FFA_SEATS.includes(target.side.id)) {
        const standing = pokemon.adjacentFoes().filter((m) => !m.fainted && FFA_SEATS.includes(m.side.id));
        if (standing.length) return b.sample(standing);
      }
      return target;
    },
  });
  return b;
}

// Which seat a queued action or event handler belongs to (undefined when it has none: field effects, for instance).
const seatOf = (item) => {
  const id = item?.pokemon?.side?.id ?? item?.effectHolder?.side?.id ?? item?.effectHolder?.pokemon?.side?.id;
  return FFA_SEATS.indexOf(id) >= 0 ? FFA_SEATS.indexOf(id) : undefined;
};
// Lower goes first in a full tie. Turn 1: p1, p2, p3. Turn 2: p2, p3, p1. Turn 3: p3, p1, p2. Then it repeats.
const seatRank = (b, index) => (index - (b.turn - 1) + 300) % 3;

// trainers: three of { name, team, ai? }. `ai` is the AI flag set for a seat a trainer AI plays (null for a person).
export function createFfaBattle(trainers, { seed } = {}) {
  if (trainers.length !== 3) throw new Error("A three-way battle needs three trainers.");
  const b = armBattleBreakdown(armFfa(new Battle({ format: format(), ...(seed ? { seed } : {}) })), { hpUnit:"percent", sides:FFA_SEATS });
  trainers.forEach((t, i) => b.setPlayer(FFA_SEATS[i], { name: t.name, team: t.team }));
  b.setPlayer(FFA_GHOST, { name: "Ghost", team: [ghostSet()] });
  b.lose(b.sides[3]); // the fourth trainer is out before the first turn
  b.rivalsFfa = {
    ai: Object.fromEntries(trainers.map((t, i) => [FFA_SEATS[i], t.ai ?? null])),
    focus: [], // trainers both opponents hit last turn (plain data: the battle is saved and restored with it)
    out: [], // elimination order: { side, turn, hp }
    hpAtTurn: teamHp(b),
    lastTurn: b.turn,
    commits: 0, // turns and replacement rounds played (the room's turn timer restarts after each)
    strikes: {}, // consecutive turns a person let the timer run out (see `expireFfaTurn`)
  };
  useBasePP(b); // no PP Ups in Rivals
  return b;
}

const hpOf = (side) => side.pokemon.reduce((n, m) => n + (m.fainted ? 0 : m.hp / m.maxhp), 0) / side.pokemon.length;
function teamHp(b) {
  return Object.fromEntries(FFA_SEATS.map((id) => [id, hpOf(b[id])]));
}
const seat = (b, id) => b[id];
export const alive = (b, id) => seat(b, id).pokemonLeft > 0;

// Called after every committed turn (and after a forfeit): works out who was hit by both opponents, who went out this turn
// and in which order they rank.
function afterTurn(b) {
  const f = b.rivalsFfa;
  // Who attacked whom this turn.
  const hits = {};
  let actor = null;
  for (let i = f.logFrom ?? 0; i < b.log.length; i++) {
    const parts = b.log[i].split("|");
    if (parts[1] === "move") {
      actor = parts[2]?.slice(0, 2);
      // A trainer counts as "ganged up on" when both opponents aimed at them, even if a move missed or failed.
      const aimed = parts[4]?.slice(0, 2);
      if (aimed && actor && aimed !== actor && FFA_SEATS.includes(aimed) && FFA_SEATS.includes(actor)) (hits[aimed] ??= new Set()).add(actor);
    } else if (parts[1] === "-damage" && actor && !parts.some((x) => x.startsWith("[from]"))) {
      const victim = parts[2]?.slice(0, 2);
      if (victim && victim !== actor && FFA_SEATS.includes(victim) && FFA_SEATS.includes(actor)) (hits[victim] ??= new Set()).add(actor);
    }
  }
  f.logFrom = b.log.length;
  f.focus = GANG_UP_RULE ? Object.keys(hits).filter((s) => hits[s].size >= 2) : [];
  // Eliminations this turn: lower HP at the turn's start ranks lower; the order is recorded worst first.
  const gone = FFA_SEATS.filter((id) => !alive(b, id) && !f.out.some((o) => o.side === id));
  gone.sort((x, y) => f.hpAtTurn[x] - f.hpAtTurn[y]);
  for (const side of gone) f.out.push({ side, turn: b.turn, hp: f.hpAtTurn[side] });
  f.hpAtTurn = teamHp(b);
}

// The turn cap: the battle is called and ranked by the share of team HP left, then Pokémon left, then the rotating seat order.
// Trainers are put out worst first, so placements and the end of the battle work exactly as for knockouts.
function capFfa(b) {
  const f = b.rivalsFfa;
  const live = FFA_SEATS.filter((id) => alive(b, id));
  if (b.ended || live.length < 2) return;
  f.capped = true;
  b.add("message", `The battle went on for ${FFA_TURN_CAP} turns and was called. The most HP left wins.`);
  const hp = teamHp(b);
  live.sort((x, y) => hp[x] - hp[y] || b[x].pokemonLeft - b[y].pokemonLeft || seatRank(b, FFA_SEATS.indexOf(y)) - seatRank(b, FFA_SEATS.indexOf(x)));
  for (const id of live.slice(0, -1)) {
    f.hpAtTurn = teamHp(b);
    b.lose(b[id]);
    afterTurn(b);
  }
}

// Everyone's choice is in: run the turn.
export function commitFfa(b) {
  const f = b.rivalsFfa;
  if (f.logFrom === undefined) f.logFrom = 0;
  f.hpAtTurn = f.hpAtTurn || teamHp(b);
  b.commitChoices();
  f.commits = (f.commits ?? 0) + 1;
  // A person who chose in time starts over; the strikes of those the timer chose for stay.
  f.strikes ??= {};
  for (const id of FFA_SEATS) if (!f.timedOut?.includes(id)) f.strikes[id] = 0;
  f.timedOut = [];
  afterTurn(b);
  if (!b.ended && b.turn > FFA_TURN_CAP) capFfa(b);
}

// Leaves the battle: that trainer is out at once (the others play on).
export function forfeitFfa(b, side) {
  if (b.ended || !alive(b, side)) return;
  b.rivalsFfa.hpAtTurn = teamHp(b);
  b.lose(b[side]);
  afterTurn(b);
}

// 1st place, 2nd, 3rd: the winner, then the last trainer out, then the first. A last turn that knocks out everyone left
// is settled by who had more HP when that turn began.
export function placements(b) {
  const f = b.rivalsFfa;
  const order = [...f.out.map((o) => o.side)]; // worst first
  const rest = FFA_SEATS.filter((id) => !order.includes(id));
  if (rest.length > 1) rest.sort((x, y) => f.hpAtTurn[x] - f.hpAtTurn[y]);
  const ranking = [...order, ...rest].reverse();
  return ranking.map((side, i) => ({ side, name: b[side].name, place: i + 1 }));
}
export const ffaWinner = (b) => (b.ended ? placements(b)[0].name : "");

// ---- what a trainer can aim at -------------------------------------------------------------------------------------
// Target numbers are relative to where each Pokémon stands, so they differ for every trainer: the engine's own numbers are
// translated here into "which trainer". Returns [{ loc, side, name }] for the opponents this trainer can hit right now.
export function foeTargets(b, side) {
  const mon = b[side].active[0];
  if (!mon || mon.fainted) return [];
  const out = [];
  for (const loc of [1, 2, -1, -2]) {
    const target = mon.getAtLoc(loc);
    if (!target || target.fainted || target.side === mon.side || !FFA_SEATS.includes(target.side.id)) continue;
    if (!b.validTargetLoc(loc, mon, "normal")) continue;
    out.push({ loc, side: target.side.id, name: target.side.name });
  }
  return out;
}

// ---- the screen's view ---------------------------------------------------------------------------------------------
export function ffaSnapshot(b, viewer = "p1") {
  useBasePP(b);
  const f = b.rivalsFfa;
  const me = b[viewer];
  const seats = FFA_SEATS.map((id) => {
    const s = b[id];
    const mon = s.active[0];
    return {
      side: id,
      trainer: s.name,
      self: id === viewer,
      ai: f.ai[id] != null,
      out: !alive(b, id),
      // Has this trainer locked in a choice for the turn? (Trainer AIs choose at once.) Only that, never what was chosen.
      ready: alive(b, id) && !b.ended && !!s.choice?.actions?.length,
      choosing: alive(b, id) && !b.ended && needsChoice(b, id), // still has to choose (false for a trainer with nothing to do this round)
      balls: s.pokemon.map((m) => (m.fainted || m.hp <= 0 ? "fainted" : "ok")),
      active: mon && !mon.fainted ? activeView(mon, id === viewer) : null,
      // The trainers who hit this one with both opponents' moves last turn take less damage this turn.
      focused: f.focus.includes(id),
    };
  });
  const foes = foeTargets(b, viewer);
  const request = me.activeRequest
    ? {
        ...me.activeRequest,
        active: me.activeRequest.active?.map((a) => ({ ...a, moves: a.moves?.map((m) => ({ ...m, spread: /^(allAdjacent|allAdjacentFoes|all|foeSide)$/.test(m.target) })) })),
      }
    : null;
  return {
    side: viewer,
    format: "ffa",
    seats,
    foes, // [{ loc, side, name }]: the number to send with a move for each trainer you can aim at
    party: me.pokemon.map((mon) => ({
      id: mon.set.rivalsId,
      ...nameView(mon.species.name),
      shiny: !!mon.set.shiny,
      hp: mon.hp,
      maxhp: mon.maxhp,
      fainted: mon.fainted,
      active: mon.isActive,
      moves: mon.moveSlots.map((m) => ({ id: m.id, name: m.move, pp: m.pp, maxpp: m.maxpp })),
    })),
    events: battleEvents(b, viewer).filter((e) => !String(e.actor || "").startsWith(FFA_GHOST) && !String(e.target || "").startsWith(FFA_GHOST)),
    turn: b.turn,
    ended: b.ended,
    winner: b.ended ? ffaWinner(b) : "",
    capped: !!f.capped,
    placements: b.ended ? placements(b) : null,
    // You chose and the others have not: an eliminated trainer only watches, so is never "waiting".
    waiting: !b.ended && alive(b, viewer) && !!me.choice?.actions?.length,
    eliminated: !alive(b, viewer),
    // Where you finished when you went out, while the others play on (3rd for the first one out, 2nd for the second).
    outPlace: alive(b, viewer) || b.ended ? null : 3 - Math.max(0, f.out.findIndex((o) => o.side === viewer)),
    recap: ffaRecap(b),
    request,
    log: b.log
      .filter((l) => /^\|(message|move|faint|win|tie|turn|-supereffective|-resisted|-crit|-status|cant)\|/.test(l) && !l.includes(`|${FFA_GHOST}`) && !/\|Ghost$/.test(l))
      .slice(-30),
  };
}

// ---- what happened last turn ---------------------------------------------------------------------------------------
// Plain sentences for the turn that was just played (and the replacements after it), for the "Last turn" panel.
export function ffaRecap(b) {
  const turns = b.log.reduce((n, l, i) => (l.startsWith("|turn|") ? [...n, i] : n), []);
  const from = turns.length >= 2 ? turns.at(-2) : 0;
  const who = (ident) => {
    const side = String(ident || "").slice(0, 2);
    if (!FFA_SEATS.includes(side)) return null;
    return { side, text: `${b[side].name}'s ${String(ident).split(": ")[1] || "Pokémon"}` };
  };
  const out = [];
  let actor = null;
  for (const line of b.log.slice(from)) {
    const p = line.split("|");
    const a = who(p[2]);
    if (p[1] === "move" && a) {
      actor = a;
      const t = who(p[4]);
      out.push(`${a.text} used ${p[3]}${t && t.side !== a.side ? ` on ${t.text}` : ""}.`);
    } else if (p[1] === "-damage" && a) {
      const [cur, max] = String(p[3] || "").split(" ")[0].split("/").map(Number);
      const source = p.find((x) => x.startsWith("[from]"));
      out.push(max ? `${a.text} ${cur ? `is down to ${Math.round((cur / max) * 100)}% HP` : "lost all its HP"}${source ? ` (${source.replace("[from] ", "").replace("item: ", "")})` : ""}.` : "");
    } else if (p[1] === "faint" && a) out.push(`${a.text} fainted.`);
    else if (p[1] === "switch" && a) out.push(`${b[a.side].name} sent out ${String(p[3] || "").split(",")[0]}.`);
    else if (p[1] === "-miss") out.push(`${actor?.text || "The attack"} missed.`);
    else if (p[1] === "-supereffective") out.push("It was super effective.");
    else if (p[1] === "-resisted") out.push("It was not very effective.");
    else if (p[1] === "-crit") out.push("A critical hit.");
    else if (p[1] === "message" && p[2]) out.push(p[2]);
  }
  return out.filter(Boolean).filter((l) => !l.includes("Ghost")).slice(-40);
}

// ---- AI trainers ---------------------------------------------------------------------------------------------------
// A trainer AI picks the move and opponent with the best expected result: a hit that knocks an opponent out beats one that
// does not; otherwise the most damage as a share of the target's HP. A move that hits both opponents adds its two shares.
// With nothing that damages, it plays a random usable move.
export function chooseFfaAction(b, side) {
  const req = b[side].activeRequest;
  if (!req?.active) return "default";
  const mon = b[side].active[0];
  const foes = foeTargets(b, side);
  let best = null;
  req.active[0].moves.forEach((m, i) => {
    if (m.disabled || (m.pp !== undefined && m.pp <= 0)) return;
    const move = b.dex.moves.get(m.id);
    const aim = move.target === "normal" || move.target === "any" || move.target === "randomNormal" || move.target === "adjacentFoe";
    const spread = move.target === "allAdjacent" || move.target === "allAdjacentFoes";
    const consider = (loc, victims) => {
      let score = 0;
      for (const v of victims) {
        const foe = b[v.side].active[0];
        const dmg = Math.min(foe.hp, estimateDamage(b, mon, foe, move) * (spread && victims.length > 1 ? FFA_SPREAD_MODIFIER : 1));
        const acc = move.accuracy === true ? 1 : (move.accuracy || 100) / 100;
        score += (dmg / foe.maxhp) * acc + (dmg >= foe.hp ? 1 : 0);
        if (f_focus(b, v.side)) score *= 1.1;
      }
      score += b.random(100) / 1000;
      if (!best || score > best.score) best = { score, text: `move ${i + 1}${loc ? ` ${loc}` : ""}` };
    };
    if (aim) foes.forEach((v) => consider(v.loc, [v]));
    else if (spread) consider(0, foes);
    else if (move.category === "Status" || move.target === "self") consider(0, []);
    else consider(0, foes.slice(0, 1));
  });
  if (!best || best.score < 0.05) {
    // Nothing worth doing: a random move that is usable; an aimed one gets a random opponent.
    const usable = req.active[0].moves.map((m, i) => ({ m, i })).filter(({ m }) => !m.disabled && (m.pp === undefined || m.pp > 0));
    const pick = usable.length ? usable[b.random(usable.length)] : null;
    if (!pick) return "default";
    const move = b.dex.moves.get(pick.m.id);
    const aim = ["normal", "any", "randomNormal", "adjacentFoe"].includes(move.target);
    return `move ${pick.i + 1}${aim && foes.length ? ` ${foes[b.random(foes.length)].loc}` : ""}`;
  }
  return best.text;
}
const f_focus = (b, id) => b.rivalsFfa.focus.includes(id);

// The AI's choice for a forced replacement: the healthiest Pokémon left.
export function chooseFfaSendOut(b, side) {
  const bench = b[side].pokemon.map((mon, i) => ({ mon, i })).filter(({ mon }) => !mon.fainted && !mon.isActive && mon.hp > 0);
  if (!bench.length) return -1;
  bench.sort((x, y) => y.mon.hp / y.mon.maxhp - x.mon.hp / x.mon.maxhp);
  return bench[0].i + 1;
}

// Makes the choice for one seat (a trainer AI, or a person whose turn timer ran out).
function autoChoose(b, side) {
  const s = b[side];
  let text;
  if (s.activeRequest.forceSwitch) {
    const i = chooseFfaSendOut(b, side);
    text = i < 0 ? "default" : `switch ${i}`;
  } else text = chooseFfaAction(b, side);
  if (!s.choose(text)) {
    s.clearChoice?.();
    s.choose("default");
  }
}
const needsChoice = (b, side) => {
  const s = b[side];
  return !!s.activeRequest && !s.choice?.actions?.length && !s.activeRequest.wait;
};

// Plays every AI seat that is waiting to choose. Returns true if it chose for anyone.
export function advanceFfaAI(b) {
  let did = false;
  for (const side of FFA_SEATS) {
    if (b.ended) break;
    if (b.rivalsFfa.ai[side] == null || !alive(b, side) || !needsChoice(b, side)) continue;
    autoChoose(b, side);
    did = true;
  }
  return did;
}

// The turn timer ran out (rooms with several people). Each person who has not chosen gets a trainer AI's choice for this turn;
// one who lets it run out TIMEOUT_FORFEIT turns in a row forfeits, so an idle player cannot hold the others. Whoever chose in
// time starts over. Returns the seats that were timed out: [{ side, forfeited }].
export const FFA_TIMEOUT_FORFEIT = 2;
export function expireFfaTurn(b) {
  const f = b.rivalsFfa;
  f.strikes ??= {};
  const out = [];
  for (const side of FFA_SEATS) {
    if (b.ended || f.ai[side] != null || !alive(b, side)) continue;
    if (!needsChoice(b, side)) continue;
    f.strikes[side] = (f.strikes[side] ?? 0) + 1;
    const forfeited = f.strikes[side] >= FFA_TIMEOUT_FORFEIT;
    if (forfeited) forfeitFfa(b, side);
    else {
      autoChoose(b, side);
      (f.timedOut ??= []).push(side);
    }
    out.push({ side, forfeited });
  }
  return out;
}

// True once every living trainer has chosen (people and AI) and the turn can run.
export const ffaReady = (b) => !b.ended && FFA_SEATS.filter((id) => alive(b, id)).every((id) => b[id].isChoiceDone?.() || b[id].choice?.actions?.length);

// A person's choice, then (when every person has chosen) the AI's, then the turn runs. Returns true if the turn ran.
export function playFfaTurn(b) {
  let ran = false;
  // With no person left in it (an eliminated player watching AI trainers finish) the whole rest of the battle is played.
  const people = FFA_SEATS.filter((id) => b.rivalsFfa.ai[id] == null && alive(b, id)).length;
  for (let i = 0; i < (people ? 10 : 300) && !b.ended; i++) {
    advanceFfaAI(b);
    if (!ffaReady(b)) break;
    commitFfa(b);
    ran = true;
    // Replacements after a faint are a request of their own: the loop lets AI seats answer them too.
  }
  return ran;
}
