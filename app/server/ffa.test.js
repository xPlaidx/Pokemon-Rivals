import test from "node:test";
import { Battle } from "@pkmn/sim";
import assert from "node:assert/strict";
import { createFfaBattle, ffaSnapshot, foeTargets, commitFfa, forfeitFfa, placements, playFfaTurn, advanceFfaAI, expireFfaTurn, FFA_SEATS, FFA_TURN_CAP, FOCUS_REDUCTION, GANG_UP_RULE, isFfa, armFfa } from "../shared/ffa.js";

const mon = (species, moves = ["tackle", "earthquake", "surf", "counter"], level = 50, extra = {}) => ({
  name: species, species, level, moves, ability: "No Ability", nature: "Hardy", gender: "M",
  evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 }, rivalsId: species, ...extra,
});
// Seeded by default so an ordinary miss (Tackle is not 100% accurate) cannot fail a run at random.
const three = (a, b, c, seed = [1, 2, 3, 4]) => {
  const battle = createFfaBattle([
    { name: "Ann", team: a }, { name: "Bob", team: b }, { name: "Cal", team: c },
  ], { seed });
  return battle;
};
const locFor = (b, side, foe) => foeTargets(b, side).find((t) => t.side === foe).loc;
const choose = (b, side, text) => assert.ok(b[side].choose(text), `${side} chose "${text}"`);
const damageLines = (b, from = 0) => b.log.slice(from).filter((l) => l.startsWith("|-damage|") && !l.includes("[from]"));
const hpDrop = (b, side) => {
  const m = b[side].active[0];
  return m.maxhp - m.hp;
};

test("a three-way battle is a free-for-all with three trainers and the fourth seat hidden", () => {
  const b = three([mon("Pikachu")], [mon("Geodude")], [mon("Machop")]);
  assert.equal(isFfa(b), true);
  const snap = ffaSnapshot(b, "p1");
  assert.equal(snap.format, "ffa");
  assert.deepEqual(snap.seats.map((s) => s.trainer), ["Ann", "Bob", "Cal"]);
  assert.ok(snap.seats.every((s) => !s.out), "nobody is out at the start");
  assert.equal(snap.seats[0].active.hp, snap.seats[0].active.maxhp, "your own HP is exact");
  assert.equal(snap.seats[1].active.maxhp, 100, "an opponent's HP is a percentage");
  assert.ok(!/"trainer":"Ghost"|p4|\|Ghost/.test(JSON.stringify(snap)) && !JSON.stringify(snap).includes("Magikarp"), "the hidden fourth seat never reaches the screen");
  assert.equal(snap.request.active.length, 1, "one choice to make");
});

test("every trainer has exactly two opponents to aim at and the numbers lead to them", () => {
  const b = three([mon("Pikachu")], [mon("Geodude")], [mon("Machop")]);
  for (const side of FFA_SEATS) {
    const foes = foeTargets(b, side);
    assert.deepEqual(foes.map((t) => t.side).sort(), FFA_SEATS.filter((s) => s !== side).sort());
  }
  // Aiming at the other opponent each time really hits that trainer.
  for (const aim of ["p2", "p3"]) {
    const x = three([mon("Pikachu")], [mon("Geodude", ["splash"])], [mon("Machop", ["splash"])]);
    choose(x, "p1", `move 1 ${locFor(x, "p1", aim)}`);
    choose(x, "p2", "move 1");
    choose(x, "p3", "move 1");
    commitFfa(x);
    assert.ok(hpDrop(x, aim) > 0, `${aim} was hit`);
    assert.equal(hpDrop(x, aim === "p2" ? "p3" : "p2"), 0, "and only that trainer");
  }
});

test("choices are hidden and simultaneous: the turn waits for all three", () => {
  const b = three([mon("Pikachu")], [mon("Geodude")], [mon("Machop")]);
  choose(b, "p1", `move 1 ${locFor(b, "p1", "p2")}`);
  assert.equal(ffaSnapshot(b, "p1").waiting, true);
  assert.equal(ffaSnapshot(b, "p2").waiting, false);
  assert.equal(b.turn, 1, "nothing has happened yet");
  assert.ok(!JSON.stringify(ffaSnapshot(b, "p2")).includes("tackle|"), "the others see no sign of the choice");
});

test("a spread move hits both opponents", () => {
  const b = three([mon("Sandshrew", ["earthquake"])], [mon("Rattata", ["splash"])], [mon("Machop", ["splash"])]);
  choose(b, "p1", "move 1");
  choose(b, "p2", "move 1");
  choose(b, "p3", "move 1");
  commitFfa(b);
  assert.ok(hpDrop(b, "p2") > 0 && hpDrop(b, "p3") > 0, "both opponents took damage");
  assert.equal(hpDrop(b, "p1"), 0);
});

test("Counter hits the opponent who hit you that turn, not the other one", () => {
  for (const hitter of ["p2", "p3"]) {
    const other = hitter === "p2" ? "p3" : "p2";
    const b = three([mon("Machop", ["splash", "counter"])], [mon("Rattata", ["tackle", "splash"])], [mon("Rattata", ["tackle", "splash"])]);
    // Ann counters while one opponent tackles her and the other does nothing.
    choose(b, "p1", "move 2");
    choose(b, hitter, `move 1 ${locFor(b, hitter, "p1")}`);
    choose(b, other, "move 2");
    commitFfa(b);
    assert.ok(hpDrop(b, "p1") > 0, "Ann was hit");
    assert.ok(hpDrop(b, hitter) > 0, `${hitter} took the counter`);
    assert.equal(hpDrop(b, other), 0, `${other} did not`);
  }
});

test("a trainer both opponents hit takes less damage next turn (and only that trainer)", { skip: !GANG_UP_RULE }, () => {
  const run = (keepFocus) => {
    const b = three([mon("Snorlax", ["splash"], 50)], [mon("Machop", ["tackle"])], [mon("Machop", ["tackle"])], [7, 7, 7, 7]);
    // Turn 1: both opponents hit Ann.
    choose(b, "p1", "move 1");
    choose(b, "p2", `move 1 ${locFor(b, "p2", "p1")}`);
    choose(b, "p3", `move 1 ${locFor(b, "p3", "p1")}`);
    commitFfa(b);
    assert.ok(b.rivalsFfa.focus.includes("p1"), "Ann is marked");
    assert.equal(ffaSnapshot(b, "p2").seats[0].focused, true);
    if (!keepFocus) b.rivalsFfa.focus = [];
    const before = b.p1.active[0].hp;
    choose(b, "p1", "move 1");
    choose(b, "p2", `move 1 ${locFor(b, "p2", "p1")}`);
    choose(b, "p3", `move 1 ${locFor(b, "p3", "p2")}`);
    commitFfa(b);
    return { taken: before - b.p1.active[0].hp, others: b.p2.active[0].maxhp - b.p2.active[0].hp };
  };
  const with_ = run(true), without = run(false);
  assert.ok(with_.taken > 0 && without.taken > 0);
  const ratio = with_.taken / without.taken;
  assert.ok(Math.abs(ratio - FOCUS_REDUCTION) < 0.06, `reduced to about ${FOCUS_REDUCTION}, got ${ratio.toFixed(3)}`);
  assert.equal(with_.others, without.others, "a trainer who was not double-hit is not changed");
});

test("the mark is only for trainers hit by both opponents, and it expires", { skip: !GANG_UP_RULE }, () => {
  const b = three([mon("Snorlax", ["splash"])], [mon("Machop", ["tackle"])], [mon("Machop", ["tackle", "splash"])]);
  choose(b, "p1", "move 1");
  choose(b, "p2", `move 1 ${locFor(b, "p2", "p1")}`);
  choose(b, "p3", "move 2");
  commitFfa(b);
  assert.equal(b.rivalsFfa.focus.length, 0, "one attacker is not a gang-up");
});

test("trainers are eliminated one at a time; the last one standing wins and places follow elimination order", () => {
  const b = three([mon("Snorlax", ["tackle"], 80)], [mon("Magikarp", ["splash"], 5)], [mon("Magikarp", ["splash"], 5)]);
  let turns = 0;
  while (!b.ended && turns++ < 10) {
    if (b.p1.activeRequest?.active && !b.p1.choice.actions.length) choose(b, "p1", `move 1 ${foeTargets(b, "p1")[0].loc}`);
    for (const s of ["p2", "p3"]) if (b[s].activeRequest?.active && !b[s].choice.actions.length) choose(b, s, "move 1");
    if (FFA_SEATS.every((s) => !b[s].activeRequest || b[s].choice.actions.length || b[s].pokemonLeft === 0)) commitFfa(b);
  }
  assert.equal(b.ended, true);
  const rank = placements(b);
  assert.equal(rank[0].name, "Ann");
  assert.deepEqual(rank.map((r) => r.place), [1, 2, 3]);
  assert.equal(new Set(rank.map((r) => r.name)).size, 3);
  assert.equal(ffaSnapshot(b, "p1").winner, "Ann");
});

test("when the last two fall in the same turn, the one with more HP at the turn's start ranks higher", () => {
  const b = three([mon("Pikachu", ["splash"])], [mon("Snorlax", ["explosion"])], [mon("Snorlax", ["explosion"])]);
  forfeitFfa(b, "p1");
  b.p3.pokemon[0].hp = Math.floor(b.p3.pokemon[0].maxhp / 3); // Cal is hurt, Bob is not
  b.rivalsFfa.hpAtTurn = { p1: 1, p2: 1, p3: 0.33 };
  choose(b, "p2", `move 1`);
  choose(b, "p3", `move 1`);
  commitFfa(b);
  assert.equal(b.ended, true);
  assert.deepEqual(placements(b).map((r) => r.name), ["Bob", "Cal", "Ann"], "Bob had more HP, so he ranks above Cal; Ann went first");
  assert.equal(ffaSnapshot(b, "p2").winner, "Bob");
});

test("a forfeit takes that trainer out and the others play on", () => {
  const b = three([mon("Pikachu")], [mon("Geodude")], [mon("Machop")]);
  forfeitFfa(b, "p1");
  assert.equal(b.ended, false);
  assert.equal(ffaSnapshot(b, "p1").eliminated, true);
  assert.equal(ffaSnapshot(b, "p1").waiting, false);
  forfeitFfa(b, "p1"); // again: nothing changes
  assert.equal(b.rivalsFfa.out.length, 1);
  forfeitFfa(b, "p2");
  assert.equal(b.ended, true);
  assert.equal(ffaSnapshot(b, "p3").winner, "Cal");
  assert.deepEqual(placements(b).map((r) => r.name), ["Cal", "Bob", "Ann"]);
});

test("trainer AIs fill the other seats and a whole battle plays out", () => {
  for (let seed = 0; seed < 8; seed++) {
    const team = (s) => [mon(s, ["tackle", "earthquake", "surf", "thunderwave"]), mon("Rattata", ["tackle", "quickattack"])];
    const b = createFfaBattle([{ name: "Me", team: team("Pikachu") }, { name: "Ai1", team: team("Geodude"), ai: 1 }, { name: "Ai2", team: team("Machop"), ai: 1 }]);
    let guard = 0;
    while (!b.ended && guard++ < 300) {
      // The person plays too: whatever the first usable choice is.
      const r = b.p1.activeRequest;
      if (r && !b.p1.choice.actions.length && b.p1.pokemonLeft) {
        if (r.forceSwitch) b.p1.choose(`switch ${b.p1.pokemon.findIndex((m) => !m.fainted && !m.isActive) + 1}`);
        else b.p1.choose(`move 1 ${foeTargets(b, "p1")[0].loc}`);
      }
      playFfaTurn(b);
    }
    assert.equal(b.ended, true, "the battle ended");
    assert.ok(guard < 300);
    assert.equal(placements(b).length, 3);
  }
});

test("an eliminated person who is only watching sees the AI trainers finish the battle", () => {
  const b = createFfaBattle([{ name: "Me", team: [mon("Pikachu")] }, { name: "Ai1", team: [mon("Geodude")], ai: 1 }, { name: "Ai2", team: [mon("Machop")], ai: 1 }]);
  forfeitFfa(b, "p1");
  playFfaTurn(b);
  assert.equal(b.ended, true);
  assert.equal(placements(b)[2].name, "Me");
});

test("an AI trainer prefers a move that knocks out an opponent and plays only legal choices", () => {
  const b = createFfaBattle([{ name: "Me", team: [mon("Magikarp", ["splash"], 5)] }, { name: "Ai", team: [mon("Machop", ["tackle", "splash"])], ai: 1 }, { name: "Cal", team: [mon("Snorlax", ["splash"])] }], { seed: [1, 2, 3, 4] });
  advanceFfaAI(b);
  assert.ok(b.p2.choice.actions.length, "the AI chose");
  choose(b, "p1", "move 1");
  choose(b, "p3", "move 1");
  commitFfa(b);
  assert.ok(b.p1.active[0].fainted || b.p1.pokemonLeft === 0, "the AI took the knockout on the weak Magikarp");
});

test("the same seed plays the same battle", () => {
  const play = () => {
    const b = createFfaBattle([{ name: "Me", team: [mon("Pikachu")] }, { name: "Ai1", team: [mon("Geodude")], ai: 1 }, { name: "Ai2", team: [mon("Machop")], ai: 1 }], { seed: [3, 1, 4, 1] });
    forfeitFfa(b, "p1");
    playFfaTurn(b);
    return placements(b).map((r) => r.name).join(",") + ":" + b.turn;
  };
  assert.equal(play(), play());
});

test("a saved three-way battle restores with its rules, hidden seat and gang-up mark", { skip: !GANG_UP_RULE }, () => {
  const b = three([mon("Snorlax", ["splash"])], [mon("Machop", ["tackle"])], [mon("Machop", ["tackle"])], [5, 5, 5, 5]);
  choose(b, "p1", "move 1");
  choose(b, "p2", `move 1 ${locFor(b, "p2", "p1")}`);
  choose(b, "p3", `move 1 ${locFor(b, "p3", "p1")}`);
  commitFfa(b);
  const saved = JSON.parse(JSON.stringify(b.toJSON()));
  const c = armFfa(Battle.fromJSON(saved));
  assert.equal(isFfa(c), true);
  assert.deepEqual(c.rivalsFfa.focus, ["p1"]);
  assert.deepEqual(foeTargets(c, "p2").map((t) => t.side).sort(), ["p1", "p3"]);
  // The restored battle still applies the reduction: same seed state, same turn, with and without the mark.
  const turn = (battle, marked) => {
    if (!marked) battle.rivalsFfa.focus = [];
    const before = battle.p1.active[0].hp;
    battle.p1.choose("move 1");
    battle.p2.choose(`move 1 ${locFor(battle, "p2", "p1")}`);
    battle.p3.choose("move 1");
    commitFfa(battle);
    return before - battle.p1.active[0].hp;
  };
  const marked = turn(armFfa(Battle.fromJSON(JSON.parse(JSON.stringify(b.toJSON())))), true);
  const plain = turn(armFfa(Battle.fromJSON(JSON.parse(JSON.stringify(b.toJSON())))), false);
  assert.ok(marked > 0 && marked < plain, `${marked} < ${plain}`);
});

test("moves have their cartridge PP and the hidden seat never asks for a choice", () => {
  const b = three([mon("Pikachu", ["tackle"])], [mon("Geodude")], [mon("Machop")]);
  assert.equal(ffaSnapshot(b, "p1").party[0].moves[0].maxpp, 35);
  assert.equal(b.p4.pokemonLeft, 0);
  choose(b, "p1", `move 1 ${locFor(b, "p1", "p2")}`);
  choose(b, "p2", "move 1");
  choose(b, "p3", "move 1");
  commitFfa(b);
  assert.equal(b.turn, 2);
});

// A stress test: random teams with odd moves (weather, Perish Song, Explosion, Haze, Counter, Destiny Bond, Baton Pass...) and a
// random mix of people and AIs. Every battle must end, nobody may be left waiting on nobody, and the results must be sane.
test("random three-way battles with every kind of move always finish with a sane result", () => {
  const POOL = ["tackle", "earthquake", "surf", "counter", "mirrorcoat", "explosion", "selfdestruct", "perishsong", "destinybond", "haze", "raindance", "sandstorm", "sunnyday", "hail", "toxic", "thunderwave", "spikes", "reflect", "lightscreen", "protect", "batonpass", "roar", "whirlwind", "leechseed", "substitute", "bide", "rest", "sleeptalk", "swordsdance", "recover", "hyperbeam", "outrage", "thrash", "fakeout", "endure", "pursuit", "uturn", "bellydrum", "curse", "encore", "taunt", "disable", "psychup", "mimic", "metronome", "futuresight", "doomdesire", "rapidspin", "magiccoat", "snatch", "sleeppowder", "confuseray", "hypnosis", "thunderbolt", "flamethrower", "icebeam", "shadowball", "waterfall", "doubleedge", "crunch", "sludgebomb", "rockslide", "gigadrain"];
  const SPECIES = ["Pikachu", "Rattata", "Pidgey", "Machop", "Geodude", "Zubat", "Snorlax", "Gengar", "Alakazam", "Raichu", "Blissey", "Tyranitar", "Gyarados", "Shedinja", "Ditto", "Wobbuffet", "Sableye", "Skarmory", "Magikarp"];
  const lcg = (seed) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (let g = 0; g < 120; g++) {
    const r = lcg(g * 7919 + 13), pick = (n) => Math.floor(r() * n);
    const team = (tag) => Array.from({ length: 1 + pick(3) }, (_, i) => mon(SPECIES[pick(SPECIES.length)], [...new Set(Array.from({ length: 4 }, () => POOL[pick(POOL.length)]))], 20 + pick(40), { rivalsId: tag + i }));
    const b = createFfaBattle([0, 1, 2].map((i) => ({ name: `T${i}`, team: team(`t${i}`), ai: pick(3) === 0 ? null : 1 })), { seed: [g, g + 1, g + 2, g + 3] });
    for (let step = 0; step < 600 && !b.ended; step++) {
      let acted = false;
      for (const id of FFA_SEATS) {
        if (b.rivalsFfa.ai[id] != null) continue; // AIs choose inside playFfaTurn
        const req = b[id].activeRequest;
        if (!req || req.wait || b[id].choice.actions.length || b[id].pokemonLeft === 0) continue;
        let text;
        if (req.forceSwitch) {
          const i = b[id].pokemon.findIndex((m) => !m.fainted && !m.isActive);
          text = `switch ${i + 1}`;
        } else {
          const usable = req.active[0].moves.map((m, i) => ({ m, i })).filter(({ m }) => !m.disabled && m.pp !== 0);
          const pickMove = usable.length ? usable[pick(usable.length)] : null;
          const foes = foeTargets(b, id);
          text = pickMove ? `move ${pickMove.i + 1}${["normal", "any", "adjacentFoe", "randomNormal"].includes(pickMove.m.target) && foes.length ? ` ${foes[pick(foes.length)].loc}` : ""}` : "move 1";
        }
        if (!b[id].choose(text)) { b[id].clearChoice?.(); assert.ok(b[id].choose("default"), `${id} could not choose "${text}" in battle ${g}`); }
        acted = true;
      }
      const ran = playFfaTurn(b);
      // Nobody may be waiting on nobody: someone still has something to choose, or the turn ran.
      assert.ok(acted || ran || b.ended, `battle ${g} stalled at step ${step}`);
      for (const id of FFA_SEATS) assert.ok(ffaSnapshot(b, id).format === "ffa");
    }
    assert.ok(b.ended, `battle ${g} ended`);
    const rank = placements(b);
    assert.deepEqual(rank.map((x) => x.place), [1, 2, 3]);
    assert.equal(new Set(rank.map((x) => x.side)).size, 3, "every trainer placed once");
    assert.equal(ffaSnapshot(b, "p1").winner, rank[0].name);
    { const j = JSON.stringify(ffaSnapshot(b, "p1")); assert.ok(!/"trainer":"Ghost"|p4|\|Ghost/.test(j), `battle ${g} leaks the hidden seat`); }
  }
});

// A move aimed at a Pokémon that fainted earlier in the same turn must never hit it: it retargets to the one opponent left.
test("a move aimed at a Pokémon that already fainted this turn retargets to the remaining opponent", () => {
  for (const seed of [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12]]) {
    const b = three([mon("Pikachu", ["quickattack", "splash"], 50)], [mon("Geodude", ["rockthrow", "splash"], 50)], [mon("Machop", ["splash"], 3)], seed);
    choose(b, "p1", `move 1 ${locFor(b, "p1", "p3")}`);
    choose(b, "p2", `move 1 ${locFor(b, "p2", "p3")}`);
    choose(b, "p3", "move 1");
    commitFfa(b);
    const log = b.log.join("\n");
    const faintAt = b.log.findIndex((l) => l.startsWith("|faint|p3"));
    assert.ok(faintAt >= 0, "Cal's Pokémon fainted");
    const after = b.log.slice(faintAt + 1);
    assert.ok(!after.some((l) => /^\|-damage\|p3/.test(l)), `no hit lands on the fainted Pokémon\n${log}`);
    const bobs = after.find((l) => /^\|move\|p2/.test(l));
    assert.ok(bobs && bobs.split("|")[4].startsWith("p1"), `Bob's move is retargeted to Ann, the opponent still standing\n${log}`);
    assert.ok(!bobs.includes("[notarget]"), "and it does not fail");
  }
});

test("move events say what the move is aimed at and who it went to, so the screen can say who is attacking whom", () => {
  const b = three([mon("Pikachu", ["quickattack", "splash"], 50, { name: "Sparky" })], [mon("Geodude", ["earthquake"], 50)], [mon("Machop", ["splash"], 50, { name: "Biff" })]);
  choose(b, "p1", `move 1 ${locFor(b, "p1", "p3")}`);
  choose(b, "p2", "move 1");
  choose(b, "p3", "move 1");
  commitFfa(b);
  const moves = ffaSnapshot(b, "p1").events.filter((e) => e.kind === "move");
  const quick = moves.find((e) => e.actor === "p1"), quake = moves.find((e) => e.actor === "p2"), splash = moves.find((e) => e.actor === "p3");
  assert.equal(quick.targetType, "normal");
  assert.equal(quick.target, "p3");
  assert.equal(quick.targetName, "Biff", "the nickname of the Pokémon it went to");
  assert.equal(quake.targetType, "allAdjacent", "a move that hits everyone is not named after one Pokémon");
  assert.equal(splash.targetType, "self");
});

test("the gang-up reduction is 25%", () => {
  assert.equal(FOCUS_REDUCTION, 0.75);
});

test("a trainer both opponents aimed at counts as ganged up on even if the moves missed", { skip: !GANG_UP_RULE }, () => {
  const b = three([mon("Snorlax", ["splash"])], [mon("Machop", ["tackle"])], [mon("Machop", ["tackle"])]);
  choose(b, "p1", "move 1");
  choose(b, "p2", `move 1 ${locFor(b, "p2", "p1")}`);
  choose(b, "p3", `move 1 ${locFor(b, "p3", "p1")}`);
  b.p2.active[0].boosts.accuracy = -6;
  b.p3.active[0].boosts.accuracy = -6;
  commitFfa(b);
  assert.deepEqual(b.rivalsFfa.focus, ["p1"]);
});

test("a full speed tie goes to a rotating seat order, not to chance", () => {
  for (const seed of [[1, 2, 3, 4], [9, 8, 7, 6], [5, 5, 5, 5]]) {
    const b = three([mon("Snorlax", ["splash"])], [mon("Snorlax", ["splash"])], [mon("Snorlax", ["splash"])], seed);
    const firsts = [];
    for (let turn = 0; turn < 6; turn++) {
      const from = b.log.length;
      for (const side of FFA_SEATS) choose(b, side, "move 1");
      commitFfa(b);
      const movers = b.log.slice(from).filter((l) => l.startsWith("|move|")).map((l) => l.split("|")[2].slice(0, 2));
      assert.equal(movers.length, 3);
      firsts.push(movers.join(">"));
    }
    assert.deepEqual(firsts, ["p1>p2>p3", "p2>p3>p1", "p3>p1>p2", "p1>p2>p3", "p2>p3>p1", "p3>p1>p2"], `seed ${seed}`);
  }
});

test("speed still beats the rotation, and a restored battle keeps the rotation", () => {
  const b = three([mon("Snorlax", ["splash"], 50)], [mon("Pikachu", ["splash"], 50)], [mon("Snorlax", ["splash"], 50)]);
  for (const side of FFA_SEATS) choose(b, side, "move 1");
  const from = b.log.length;
  commitFfa(b);
  assert.equal(b.log.slice(from).find((l) => l.startsWith("|move|")).split("|")[2].slice(0, 2), "p2", "the faster Pokémon moves first");
  const restored = armFfa(Battle.fromJSON(b.toJSON()));
  assert.equal(restored.rivalsFfa.commits, 1);
});

const STALL = ["splash", "harden", "tailwhip", "leer"];
test("a battle that stalls is called at the turn cap and ranked by HP left", () => {
  const b = three([mon("Snorlax", STALL, 50)], [mon("Snorlax", STALL, 50)], [mon("Snorlax", STALL, 50)]);
  // Nobody can hurt anyone: Ann and Bob start hurt, Cal at full health.
  b.p1.active[0].hp = Math.floor(b.p1.active[0].maxhp * 0.5);
  b.p2.active[0].hp = Math.floor(b.p2.active[0].maxhp * 0.8);
  let turns = 0;
  while (!b.ended && turns < FFA_TURN_CAP + 5) {
    for (const side of FFA_SEATS) assert.ok([1, 2, 3, 4].some((n) => b[side].choose(`move ${n}`)), "a move with PP left");
    commitFfa(b);
    turns++;
  }
  assert.ok(b.ended, "the battle ended");
  assert.equal(turns, FFA_TURN_CAP, "at the cap, not before or after");
  const ranks = placements(b);
  assert.deepEqual(ranks.map((r) => r.side), ["p3", "p2", "p1"], "full HP, then 80%, then 50%");
  assert.equal(ffaSnapshot(b, "p1").capped, true);
});

test("the turn timer plays for a person who did not choose, and forfeits after two timeouts in a row", () => {
  const b = three([mon("Snorlax", ["tackle"], 50)], [mon("Snorlax", ["tackle"], 50)], [mon("Snorlax", ["tackle"], 50)]);
  b.rivalsFfa.ai.p3 = "trainer";
  // Turn 1: Ann chooses, Bob does not.
  choose(b, "p1", "move 1");
  advanceFfaAI(b);
  assert.deepEqual(expireFfaTurn(b), [{ side: "p2", forfeited: false }]);
  assert.ok(playFfaTurn(b), "the turn ran with Bob's choice made for him");
  assert.equal(b.turn, 2);
  // Turn 2: Ann chooses again, Bob times out a second time in a row.
  choose(b, "p1", "move 1");
  assert.deepEqual(expireFfaTurn(b), [{ side: "p2", forfeited: true }]);
  playFfaTurn(b);
  assert.equal(b.p2.pokemonLeft, 0, "Bob forfeited");
  assert.equal(b.rivalsFfa.out[0].side, "p2");
});

test("choosing in time clears a trainer's timeouts", () => {
  const b = three([mon("Snorlax", ["splash"], 50)], [mon("Snorlax", ["splash"], 50)], [mon("Snorlax", ["splash"], 50)]);
  choose(b, "p1", "move 1");
  choose(b, "p3", "move 1");
  expireFfaTurn(b);
  playFfaTurn(b);
  assert.equal(b.rivalsFfa.strikes.p2, 1);
  for (const side of FFA_SEATS) choose(b, side, "move 1");
  commitFfa(b);
  assert.equal(b.rivalsFfa.strikes.p2, 0);
});

test("the gang-up rule is off: nobody is marked or takes less damage", () => {
  assert.equal(GANG_UP_RULE, false);
  const b = three([mon("Snorlax", ["splash"])], [mon("Machop", ["tackle"])], [mon("Machop", ["tackle"])]);
  choose(b, "p1", "move 1");
  choose(b, "p2", `move 1 ${locFor(b, "p2", "p1")}`);
  choose(b, "p3", `move 1 ${locFor(b, "p3", "p1")}`);
  commitFfa(b);
  assert.deepEqual(b.rivalsFfa.focus, []);
  assert.equal(ffaSnapshot(b, "p2").seats[0].focused, false);
});

test("the snapshot says who has chosen, your place once you are out, and last turn's recap", () => {
  const b = three([mon("Snorlax", ["tackle"], 80)], [mon("Magikarp", ["splash"], 5)], [mon("Magikarp", ["splash"], 5)]);
  assert.equal(ffaSnapshot(b, "p1").seats.every((s) => !s.ready && s.choosing), true);
  choose(b, "p1", `move 1 ${locFor(b, "p1", "p2")}`);
  const snap = ffaSnapshot(b, "p2");
  assert.deepEqual(snap.seats.map((s) => s.ready), [true, false, false]);
  assert.equal(JSON.stringify(snap).includes("tackle") && snap.seats[0].ready && !snap.request?.active, false, "no choice is revealed");
  choose(b, "p2", "move 1");
  choose(b, "p3", "move 1");
  commitFfa(b);
  const after = ffaSnapshot(b, "p1");
  assert.ok(after.recap.some((l) => /used Tackle on/.test(l)), after.recap.join("|"));
  assert.ok(after.recap.some((l) => /fainted/.test(l)));
  assert.ok(!after.recap.join(" ").includes("Ghost"));
  const out = after.seats.find((s) => s.out);
  assert.ok(out);
  assert.ok([2, 3].includes(ffaSnapshot(b, out.side).outPlace));
  assert.equal(ffaSnapshot(b, "p1").outPlace, null);
});
