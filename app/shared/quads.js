// Quads: a 2v2 multi battle in the cartridge's style (Battle Frontier / Battle Tower multi, Wi-Fi "Multi Battle"). Four trainers in
// two teams of two: p1 and p3 are partners against p2 and p4. Every trainer plays ONE Pokémon on the field at a time and picks that
// Pokémon's moves; the partner's Pokémon stands beside it and the two foes face them. @pkmn/sim has this natively as the `multi`
// game type (four sides, one active Pokémon each, the ally on `allySide`), so this module only adds what Rivals needs on top, and
// it mirrors shared/ffa.js (Triples) call for call so the rooms, the turn timer and the AI seats can share the same server code.
//
// The cartridge rules it follows: a trainer whose Pokémon have all fainted is out and simply watches while their partner fights on
// against both foes; the battle ends when BOTH trainers of a team are out. Spread moves (Earthquake, Surf, Explosion) hit every
// adjacent Pokémon including the partner, as in doubles.
import { Battle, Dex } from "@pkmn/sim";
import { armBattleBreakdown } from "./battle-breakdown.js";
import { armGen4Spread } from "./gen4-spread.js";
import { estimateDamage } from "./trainer-ai.js";
import { battleEvents, activeView, nameView, useBasePP } from "./battle.js";
import { friendTurnRecap } from "./friend-turn-recap.js";

export const QUADS_SEATS = ["p1", "p2", "p3", "p4"];
// Teams: p1 + p3 against p2 + p4 (the engine's own pairing for multi battles).
export const QUADS_TEAMS = [["p1", "p3"], ["p2", "p4"]];
export const partnerOf = (side) => QUADS_SEATS[(QUADS_SEATS.indexOf(side) + 2) % 4];
export const teamIndex = (side) => QUADS_SEATS.indexOf(side) % 2;
// Anti-stalling: a battle still going after this many turns is called and the team with more HP left wins.
export const QUADS_TURN_CAP = 60;
export const QUADS_TIMEOUT_FORFEIT = 2;

export const isQuads = (b) => b?.gameType === "multi";

let quadsFormat;
function format() {
  if (quadsFormat) return quadsFormat;
  const base = Dex.formats.get("gen4customgame");
  quadsFormat = Object.assign(Object.create(Object.getPrototypeOf(base)), base, { gameType: "multi", playerCount: 4 });
  return quadsFormat;
}

// Which seat a queued action or event handler belongs to (undefined when it has none: field effects, for instance).
const seatOf = (item) => {
  const id = item?.pokemon?.side?.id ?? item?.effectHolder?.side?.id ?? item?.effectHolder?.pokemon?.side?.id;
  return QUADS_SEATS.indexOf(id) >= 0 ? QUADS_SEATS.indexOf(id) : undefined;
};
// Lower goes first in a full tie. The seat that wins ties moves one place along every turn (no trainer is favoured).
const seatRank = (b, index) => (index - (b.turn - 1) + 400) % 4;

// A battle restored from a save is a plain Battle, so the rules are attached to the instance and `armQuads` is called again after
// every restore. The hooks are not enumerable, so they never land in a saved battle.
export function armQuads(b) {
  armGen4Spread(b);
  if (!b || b.rivalsQuadsArmed) return b;
  Object.defineProperty(b, "rivalsQuadsArmed", { value: true, enumerable: false });
  // Speed ties: the engine breaks a full tie (same priority, same Speed) at random; Rivals rotates the seat order instead.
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
  return b;
}

// trainers: four of { name, team, ai? } in seat order p1, p2, p3, p4. p1 and p3 are partners. `ai` is the AI flag set for a seat a
// trainer AI plays (null for a person).
export function createQuadsBattle(trainers, { seed, hpUnit="percent", trackSuccessfulMoves=false, pve=false } = {}) {
  if (trainers.length !== 4) throw new Error("A Quads battle needs four trainers.");
  const b = armBattleBreakdown(armQuads(new Battle({ format: format(), ...(seed ? { seed } : {}) })), { hpUnit, sides:QUADS_SEATS, trackSuccessfulMoves });
  trainers.forEach((t, i) => b.setPlayer(QUADS_SEATS[i], { name: t.name, team: t.team }));
  b.rivalsQuads = {
    ai: Object.fromEntries(trainers.map((t, i) => [QUADS_SEATS[i], t.ai ?? null])),
    ...(pve?{pve:true}:{}),
    out: [], // elimination order: { side, turn }
    commits: 0, // turns and replacement rounds played (the room's turn timer restarts after each)
    strikes: {}, // consecutive turns a person let the timer run out (see `expireQuadsTurn`)
    timedOut: [],
  };
  useBasePP(b); // no PP Ups in Rivals
  return b;
}

export const alive = (b, id) => b[id].pokemonLeft > 0;
const teamAlive = (b, id) => alive(b, id) || alive(b, partnerOf(id));
const sideHp = (b, id) => b[id].pokemon.reduce((n, m) => n + (m.fainted ? 0 : m.hp / m.maxhp), 0) / b[id].pokemon.length;
const teamHp = (b, id) => (sideHp(b, id) + sideHp(b, partnerOf(id))) / 2;

function afterTurn(b) {
  const f = b.rivalsQuads;
  for (const id of QUADS_SEATS) if (!alive(b, id) && !f.out.some((o) => o.side === id)) f.out.push({ side: id, turn: b.turn });
}

// The turn cap: the team with more HP left (then more Pokémon, then the first team) is called the winner.
function capQuads(b) {
  if (b.ended) return;
  const f = b.rivalsQuads;
  f.capped = true;
  b.add("message", `The battle went on for ${QUADS_TURN_CAP} turns and was called. The team with the most HP left wins.`);
  const score = (id) => [teamHp(b, id), b[id].pokemonLeft + b[partnerOf(id)].pokemonLeft];
  const [a, c] = [score("p1"), score("p2")];
  const win = a[0] !== c[0] ? (a[0] > c[0] ? "p1" : "p2") : a[1] !== c[1] ? (a[1] > c[1] ? "p1" : "p2") : "p1";
  b.win(b[win]);
}

// Everyone's choice is in: run the turn.
export function commitQuads(b) {
  const f = b.rivalsQuads;
  b.commitChoices();
  f.commits = (f.commits ?? 0) + 1;
  f.strikes ??= {};
  for (const id of QUADS_SEATS) if (!f.timedOut?.includes(id)) f.strikes[id] = 0;
  f.timedOut = [];
  afterTurn(b);
  if (!b.ended && !f.pve && b.turn > QUADS_TURN_CAP) capQuads(b);
}

// Leaves the battle: that trainer is out at once and their partner fights on alone (the battle ends only when the whole team is out).
// The engine's own `lose` would end the battle for the whole team in a multi battle, so the seat is knocked out the way it is for a
// free-for-all instead.
export function forfeitQuads(b, side) {
  if (b.ended || !alive(b, side)) return;
  const s = b[side];
  s.pokemonLeft = 0;
  for (const m of s.pokemon) if (!m.isActive) { m.hp = 0; m.fainted = true; }
  s.active[0]?.faint();
  b.resolveFaints({ checkWinIfNoFaints: true });
  if (!b.ended && s.requestState) {
    s.emitRequest({ wait: true, side: s.getRequestData() });
    s.clearChoice();
    if (b.allChoicesDone()) b.commitChoices();
  }
  afterTurn(b);
}

// ---- results --------------------------------------------------------------------------------------------------------
export function winnerSeats(b) {
  if (!b.ended || !b.winner) return [];
  // The engine names the winner by the one seat it declared (`win(side)`); its team is the winning team.
  const seat = QUADS_SEATS.find((id) => b[id].name === b.winner);
  return seat ? [...QUADS_TEAMS[teamIndex(seat)]] : [];
}
// "1st" for the winning team's two trainers, "2nd" for the other two.
export function placements(b) {
  const win = winnerSeats(b);
  return QUADS_SEATS.map((side) => ({ side, name: b[side].name, place: win.includes(side) ? 1 : 2 })).sort((x, y) => x.place - y.place);
}
export const quadsWinner = (b) => (b.ended ? winnerSeats(b).map((id) => b[id].name).join(" & ") : "");

// ---- what a trainer can aim at -------------------------------------------------------------------------------------
// Target numbers are relative to where each Pokémon stands, so they differ for every trainer: the engine's own numbers are
// translated here into "which trainer". Returns the opponents and the partner this trainer can aim at right now.
export function targetsFor(b, side) {
  const mon = b[side].active[0];
  const out = { foes: [], allies: [] };
  if (!mon || mon.fainted) return out;
  for (const loc of [1, 2, -1, -2]) {
    const target = mon.getAtLoc(loc);
    if (!target || target.fainted || target === mon || !QUADS_SEATS.includes(target.side.id)) continue;
    const entry = { loc, side: target.side.id, name: target.side.name };
    if (target.side === mon.side.foe || target.side === mon.side.foe.allySide) {
      if (b.validTargetLoc(loc, mon, "normal")) out.foes.push(entry);
    } else if (target.side === mon.side.allySide) out.allies.push(entry);
  }
  return out;
}

// ---- the screen's view ---------------------------------------------------------------------------------------------
export function quadsSnapshot(b, viewer = "p1") {
  useBasePP(b);
  const f = b.rivalsQuads;
  const me = b[viewer];
  const team = teamIndex(viewer);
  const seats = QUADS_SEATS.map((id) => {
    const s = b[id];
    const mon = s.active[0];
    return {
      side: id,
      trainer: s.name,
      self: id === viewer,
      // Partner of the viewer (same team, not the viewer) and which team colour the seat wears: "mine" or "foe".
      ally: id !== viewer && teamIndex(id) === team,
      team: teamIndex(id) === team ? "mine" : "foe",
      ai: f.ai[id] != null,
      out: !alive(b, id),
      ready: alive(b, id) && !b.ended && !!s.choice?.actions?.length,
      balls: s.pokemon.map((m) => (m.fainted || m.hp <= 0 ? "fainted" : "ok")),
      // Your partner's exact HP is shown too (they are on your team); the opponents' is a percentage.
      active: mon && !mon.fainted ? activeView(mon, id === viewer || teamIndex(id) === team) : null,
    };
  });
  const { foes, allies } = targetsFor(b, viewer);
  const request = me.activeRequest
    ? {
        ...me.activeRequest,
        active: me.activeRequest.active?.map((a) => ({ ...a, moves: a.moves?.map((m) => ({ ...m, spread: /^(allAdjacent|allAdjacentFoes|all|foeSide)$/.test(m.target) })) })),
      }
    : null;
  const win = winnerSeats(b);
  return {
    side: viewer,
    format: "quads",
    seats,
    foes, // [{ loc, side, name }]: the number to send with a move for each opponent you can aim at
    allies, // the partner, when they can still be aimed at
    partner: b[partnerOf(viewer)].name,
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
    events: battleEvents(b, viewer, partnerOf(viewer)),
    recap: friendTurnRecap(b, QUADS_SEATS),
    turn: b.turn,
    ended: b.ended,
    winner: b.ended ? quadsWinner(b) : "",
    won: b.ended ? win.includes(viewer) : null,
    capped: !!f.capped,
    placements: b.ended ? placements(b) : null,
    // You chose and the others have not: an eliminated trainer only watches, so is never "waiting".
    waiting: !b.ended && alive(b, viewer) && !!me.choice?.actions?.length,
    eliminated: !alive(b, viewer),
    // Your partner is out (your team is down to you).
    partnerOut: !alive(b, partnerOf(viewer)),
    request,
    log: b.log.filter((l) => /^\|(message|move|faint|win|tie|turn|-supereffective|-resisted|-crit|-status|cant)\|/.test(l)).slice(-30),
  };
}

// ---- AI trainers ---------------------------------------------------------------------------------------------------
// A trainer AI picks the move and opponent with the best expected result: a hit that knocks an opponent out beats one that does
// not; otherwise the most damage as a share of the target's HP. A move that hits everyone adjacent subtracts what it would do to
// the partner, so AI trainers do not wreck their own side. With nothing that damages, it plays a random usable move.
export function chooseQuadsAction(b, side) {
  const req = b[side].activeRequest;
  if (!req?.active) return "default";
  const mon = b[side].active[0];
  const { foes, allies } = targetsFor(b, side);
  const acc = (move) => (move.accuracy === true ? 1 : (move.accuracy || 100) / 100);
  const share = (victim, move, factor = 1) => {
    const dmg = Math.min(victim.hp, estimateDamage(b, mon, victim, move) * factor);
    return (dmg / victim.maxhp) * acc(move) + (dmg >= victim.hp ? 1 : 0);
  };
  let best = null;
  const offer = (score, text) => {
    score += b.random(100) / 1000;
    if (!best || score > best.score) best = { score, text };
  };
  req.active[0].moves.forEach((m, i) => {
    if (m.disabled || (m.pp !== undefined && m.pp <= 0)) return;
    const move = b.dex.moves.get(m.id);
    const n = i + 1;
    if (["normal", "any", "randomNormal", "adjacentFoe"].includes(move.target)) {
      if (move.category === "Status" && move.target !== "randomNormal") return;
      for (const v of foes) offer(share(b[v.side].active[0], move), `move ${n} ${v.loc}`);
      if (!foes.length) return;
      if (move.target === "randomNormal") return;
    } else if (move.target === "allAdjacent") {
      let score = 0;
      for (const v of foes) score += share(b[v.side].active[0], move, 0.75);
      // Hitting the partner costs the team: weigh it against what is gained.
      for (const v of allies) score -= (estimateDamage(b, mon, b[v.side].active[0], move) * 0.75) / b[v.side].active[0].maxhp;
      offer(score, `move ${n}`);
    } else if (move.target === "allAdjacentFoes") {
      let score = 0;
      for (const v of foes) score += share(b[v.side].active[0], move, 0.75);
      offer(score, `move ${n}`);
    } else if (move.target === "adjacentAlly") {
      if (allies.length) offer(0.08, `move ${n} ${allies[0].loc}`);
    } else if (move.target === "adjacentAllyOrSelf") {
      offer(0.05, `move ${n} ${allies.length ? allies[0].loc : -1}`);
    } else offer(move.category === "Status" || move.target === "self" ? 0.04 : 0.02, `move ${n}`);
  });
  if (!best || best.score < 0.05) {
    // Nothing worth doing: a random move that is safe for the partner; an aimed one gets a random opponent.
    const usable = req.active[0].moves
      .map((m, i) => ({ m, i }))
      .filter(({ m }) => !m.disabled && (m.pp === undefined || m.pp > 0) && !(allies.length && ["allAdjacent", "adjacentAlly"].includes(b.dex.moves.get(m.id).target)));
    const pick = usable.length ? usable[b.random(usable.length)] : null;
    if (!pick) return "default";
    const move = b.dex.moves.get(pick.m.id);
    const aim = ["normal", "any", "randomNormal", "adjacentFoe"].includes(move.target);
    return `move ${pick.i + 1}${aim && foes.length ? ` ${foes[b.random(foes.length)].loc}` : ""}`;
  }
  return best.text;
}

// The AI's choice for a forced replacement: the healthiest Pokémon left.
export function chooseQuadsSendOut(b, side) {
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
    const i = chooseQuadsSendOut(b, side);
    text = i < 0 ? "default" : `switch ${i}`;
  } else text = chooseQuadsAction(b, side);
  if (!s.choose(text)) {
    s.clearChoice?.();
    if (!s.choose("default")) {
      s.clearChoice?.();
      s.choose("move 1");
    }
  }
}
const needsChoice = (b, side) => {
  const s = b[side];
  return !!s.activeRequest && !s.choice?.actions?.length && !s.activeRequest.wait;
};

// Plays every AI seat that is waiting to choose. Returns true if it chose for anyone.
export function advanceQuadsAI(b) {
  let did = false;
  for (const side of QUADS_SEATS) {
    if (b.ended) break;
    if (b.rivalsQuads.ai[side] == null || !alive(b, side) || !needsChoice(b, side)) continue;
    autoChoose(b, side);
    did = true;
  }
  return did;
}

// The turn timer ran out (rooms with several people). Each person who has not chosen gets a trainer AI's choice for this turn;
// one who lets it run out QUADS_TIMEOUT_FORFEIT turns in a row forfeits, so an idle player cannot hold the others. Whoever chose
// in time starts over. Returns the seats that were timed out: [{ side, forfeited }].
export function expireQuadsTurn(b) {
  const f = b.rivalsQuads;
  f.strikes ??= {};
  const out = [];
  for (const side of QUADS_SEATS) {
    if (b.ended || f.ai[side] != null || !alive(b, side)) continue;
    if (!needsChoice(b, side)) continue;
    f.strikes[side] = (f.strikes[side] ?? 0) + 1;
    const forfeited = f.strikes[side] >= QUADS_TIMEOUT_FORFEIT;
    if (forfeited) forfeitQuads(b, side);
    else {
      autoChoose(b, side);
      (f.timedOut ??= []).push(side);
    }
    out.push({ side, forfeited });
  }
  return out;
}

// True once every living trainer has chosen (people and AI) and the turn can run.
export const quadsReady = (b) => !b.ended && QUADS_SEATS.filter((id) => alive(b, id)).every((id) => b[id].isChoiceDone?.() || b[id].choice?.actions?.length);

// A person's choice, then (when every person has chosen) the AI's, then the turn runs. Returns true if the turn ran.
export function playQuadsTurn(b) {
  let ran = false;
  // With no person left in it (eliminated people watching AI trainers finish) the whole rest of the battle is played.
  const people = QUADS_SEATS.filter((id) => b.rivalsQuads.ai[id] == null && alive(b, id)).length;
  for (let i = 0; i < (people ? 10 : 400) && !b.ended; i++) {
    advanceQuadsAI(b);
    if (!quadsReady(b)) break;
    commitQuads(b);
    ran = true;
  }
  return ran;
}
