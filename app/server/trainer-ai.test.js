import { test } from "node:test";
import assert from "node:assert/strict";
import { Battle } from "@pkmn/sim";
import { AI, chooseMove, chooseSendOut, scoreMoves, trainerAiFlags, estimateDamage, shouldSwitch, shouldUseItem, useTrainerItem, trainerItems } from "../shared/trainer-ai.js";
import { advanceAI } from "../shared/battle.js";

const mon = (species, level, moves, extra = {}) => ({ name: species, species, level, moves, ability: extra.ability, nature: "Serious", ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 }, evs: {}, gender: "M", ...extra });
// The AI trainer is p2; the player (p1) leads with `foe`.
function fight(ai, foe, ...team) {
  const b = new Battle({ formatid: "gen4customgame", seed: [1, 2, 3, 4] });
  b.setPlayer("p1", { name: "Player", team: [foe] });
  b.setPlayer("p2", { name: "Trainer", team });
  b.rivalsAI = ai;
  return b;
}
const picks = (b, flags, n = 60) => {
  const seen = new Map();
  for (let i = 0; i < n; i++) {
    const slot = chooseMove(b, flags, (k) => Math.floor(Math.random() * k));
    seen.set(slot, (seen.get(slot) || 0) + 1);
  }
  return seen;
};

test("flags follow Emerald's tiers", () => {
  assert.equal(trainerAiFlags({ kind: "route" }), AI.CHECK_BAD_MOVE);
  assert.equal(trainerAiFlags({ kind: "gymtrainer" }), AI.CHECK_BAD_MOVE);
  assert.equal(trainerAiFlags({ kind: "gym" }) & (AI.TRY_TO_FAINT | AI.CHECK_VIABILITY), AI.TRY_TO_FAINT | AI.CHECK_VIABILITY);
  assert.ok(trainerAiFlags({ kind: "champion" }) & AI.HP_AWARE);
  assert.ok(trainerAiFlags({ kind: "rival" }) & AI.SETUP_FIRST_TURN);
  assert.equal(trainerAiFlags({ kind: "route", ai: 6 }), 6, "a trainer can carry its own flags");
});
test("a wild Pokémon (no flags) picks any usable move, not always the first", () => {
  const b = fight(0, mon("Squirtle", 30, ["tackle"]), mon("Rattata", 30, ["tackle", "quickattack", "hyperfang", "tailwhip"]));
  assert.ok(picks(b, 0).size >= 3);
});
test("check bad move: never a move that cannot hurt, never a status that is already on", () => {
  const b = fight(AI.CHECK_BAD_MOVE, mon("Gastly", 30, ["lick"], { ability: "levitate" }), mon("Rattata", 30, ["tackle", "earthquake", "watergun"]));
  const seen = picks(b, AI.CHECK_BAD_MOVE);
  assert.ok(!seen.has(1), "Tackle cannot hurt a Ghost");
  assert.ok(!seen.has(2), "Earthquake cannot hit a Levitating Gastly");
  assert.ok(seen.has(3));
  // Thunder Wave into a paralyzed foe.
  const b2 = fight(AI.CHECK_BAD_MOVE, mon("Squirtle", 30, ["tackle"]), mon("Pikachu", 30, ["thunderwave", "tackle"]));
  b2.p1.active[0].setStatus("par");
  const s2 = scoreMoves(b2, AI.CHECK_BAD_MOVE);
  assert.ok(s2.find((s) => s.move.id === "thunderwave").score < s2.find((s) => s.move.id === "tackle").score);
});
test("check bad move: absorbing abilities and maxed stages", () => {
  const b = fight(AI.CHECK_BAD_MOVE, mon("Vaporeon", 30, ["tackle"], { ability: "waterabsorb" }), mon("Squirtle", 30, ["watergun", "tackle"]));
  const s = scoreMoves(b, AI.CHECK_BAD_MOVE);
  assert.equal(s.find((x) => x.move.id === "watergun").score, 88, "-12 for a Water move into Water Absorb");
  const b2 = fight(AI.CHECK_BAD_MOVE, mon("Squirtle", 30, ["tackle"]), mon("Rattata", 30, ["swordsdance", "tackle"]));
  b2.p2.active[0].boosts.atk = 6;
  assert.equal(scoreMoves(b2, AI.CHECK_BAD_MOVE).find((x) => x.move.id === "swordsdance").score, 90);
});
test("try to faint: a move that can knock the foe out wins", () => {
  const b = fight(AI.CHECK_BAD_MOVE | AI.TRY_TO_FAINT, mon("Pidgey", 20, ["tackle"]), mon("Charizard", 60, ["tackle", "flamethrower", "growl"]));
  b.p1.active[0].hp = 3;
  const seen = picks(b, AI.CHECK_BAD_MOVE | AI.TRY_TO_FAINT);
  assert.ok(estimateDamage(b, b.p2.active[0], b.p1.active[0], b.dex.moves.get("tackle")) >= 3);
  assert.ok(!seen.has(3), "Growl is never chosen when a move can finish the foe");
});
test("check viability: no healing at full health, no setup when nearly out of health", () => {
  const b = fight(AI.CHECK_BAD_MOVE | AI.CHECK_VIABILITY, mon("Squirtle", 30, ["tackle"]), mon("Snorlax", 40, ["recover", "tackle"]));
  const seen = picks(b, AI.CHECK_BAD_MOVE | AI.CHECK_VIABILITY);
  assert.ok(!seen.has(1), "Recover at full health");
});
test("send-outs pick the best type matchup, not the first in line", () => {
  const b = fight(0, mon("Charmander", 20, ["ember"]), mon("Rattata", 5, ["tackle"]), mon("Bulbasaur", 30, ["vinewhip"]), mon("Squirtle", 30, ["watergun"]));
  const lead = b.p2.pokemon[0];
  lead.hp = 0;
  lead.fainted = true;
  lead.isActive = false;
  // Against a Fire-type, Bulbasaur (second teammate) would be resisted and burned; Squirtle (third) hits for double.
  assert.equal(chooseSendOut(b), 3, "Squirtle, the third slot of the party");
  const grass = fight(0, mon("Squirtle", 20, ["watergun"]), mon("Rattata", 5, ["tackle"]), mon("Charmander", 30, ["ember"]), mon("Bulbasaur", 30, ["vinewhip"]));
  const head = grass.p2.pokemon[0];
  head.hp = 0; head.fainted = true; head.isActive = false;
  assert.equal(chooseSendOut(grass), 3, "Bulbasaur, the third slot, beats Squirtle");
});
test("the battle loop uses the flags and sends out by matchup", () => {
  const b = fight(SMART_FLAGS(), mon("Charizard", 50, ["flamethrower"]), mon("Rattata", 5, ["tackle"]), mon("Squirtle", 40, ["watergun"]));
  b.makeRequest?.();
  assert.doesNotThrow(() => { b.choose("p1", "move 1"); advanceAI(b); });
});
function SMART_FLAGS() { return AI.CHECK_BAD_MOVE | AI.TRY_TO_FAINT | AI.CHECK_VIABILITY; }

const hitBy = (b, move) => { b.p2.active[0].attackedBy = [{ source: b.p1.active[0], damage: 20, move, thisTurn: false }]; };
const many = (b, n = 200) => { const out = new Map(); for (let i = 0; i < n; i++) { const k = shouldSwitch(b, (m) => Math.floor(Math.random() * m)); out.set(k, (out.get(k) || 0) + 1); } return out; };

test("mid-battle: a teammate that is immune to the move that hit it and can hurt the attacker comes in", () => {
  const b = fight(AI.CHECK_BAD_MOVE, mon("Bulbasaur", 30, ["vinewhip"]), mon("Charmander", 30, ["scratch"]), mon("Pidgeotto", 30, ["wingattack"]), mon("Rattata", 30, ["tackle"]));
  hitBy(b, "earthquake");
  const out = many(b);
  assert.ok(out.get(2) > 20, "Pidgeotto (Flying, immune to Ground, super effective on Grass) is sent in about half the time");
  assert.ok(!out.has(3), "Rattata is never the answer");
  assert.ok(out.get(0) > 20, "and the rest of the time the Pokémon attacks");
});
test("mid-battle: it stays in with a super-effective move, with raised stats, or when trapped", () => {
  const strong = fight(AI.CHECK_BAD_MOVE, mon("Bulbasaur", 30, ["vinewhip"]), mon("Charmander", 30, ["ember"]), mon("Pidgeotto", 30, ["wingattack"]));
  hitBy(strong, "earthquake");
  const seen = many(strong);
  assert.ok((seen.get(0) || 0) >= 170, "Ember is super effective on Grass: it almost always stays (the cartridge switches one time in ten)");
  const boosted = fight(AI.CHECK_BAD_MOVE, mon("Bulbasaur", 30, ["vinewhip"]), mon("Charmander", 30, ["scratch"]), mon("Pidgeotto", 30, ["wingattack"]));
  hitBy(boosted, "earthquake");
  boosted.p2.active[0].boosts.atk = 4;
  assert.equal(many(boosted).get(0), 200, "stats raised by more than 3 stages: it keeps attacking");
  const trapped = fight(AI.CHECK_BAD_MOVE, mon("Bulbasaur", 30, ["vinewhip"]), mon("Charmander", 30, ["scratch"]), mon("Pidgeotto", 30, ["wingattack"]));
  hitBy(trapped, "earthquake");
  trapped.p2.activeRequest.active[0].trapped = true;
  assert.equal(many(trapped).get(0), 200, "a trapped Pokémon cannot leave");
});
test("mid-battle: absorbing abilities, Wonder Guard and a wild Pokémon", () => {
  const absorb = fight(AI.CHECK_BAD_MOVE, mon("Squirtle", 30, ["watergun"]), mon("Rattata", 30, ["tackle"]), mon("Vaporeon", 30, ["tackle"], { ability: "waterabsorb" }));
  hitBy(absorb, "watergun");
  const out = many(absorb);
  assert.ok(out.get(2) > 20 && !out.has(1), "the Water Absorb teammate takes the Water Gun");
  const guard = fight(AI.CHECK_BAD_MOVE, mon("Shedinja", 30, ["tackle"], { ability: "wonderguard" }), mon("Rattata", 30, ["tackle"]), mon("Charizard", 30, ["flamethrower"]));
  assert.equal(shouldSwitch(guard, () => 0), 2, "nothing hurts Shedinja but Fire: swap in Charizard");
  // A wild Pokémon has no flags, so advanceAI never switches it out.
  const wild = fight(0, mon("Bulbasaur", 30, ["vinewhip"]), mon("Charmander", 30, ["scratch"]), mon("Pidgeotto", 30, ["wingattack"]));
  hitBy(wild, "earthquake");
  const before = wild.p2.active[0].species.name;
  wild.choose("p1", "move 1");
  advanceAI(wild);
  assert.equal(wild.p2.active[0].species.name, before);
});

const withItems = (items, ...rest) => { const b = fight(AI.CHECK_BAD_MOVE, ...rest); b.rivalsItems = [...items]; b.rivalsItemCount = items.length; return b; };

test("items: Full Restore under a quarter of health, spending the turn", () => {
  const b = withItems(["fullrestore"], mon("Squirtle", 30, ["watergun"]), mon("Charmander", 40, ["scratch"]), mon("Bulbasaur", 30, ["vinewhip"]));
  assert.equal(shouldUseItem(b), -1, "healthy: no item");
  const me = b.p2.active[0];
  me.hp = Math.floor(me.maxhp / 4) - 1;
  me.setStatus("par");
  b.choose("p1", "move 1");
  advanceAI(b);
  assert.equal(b.turn, 2, "the turn resolved after the item");
  assert.ok(b.log.some((l) => l.includes("Trainer used Full Restore!")));
  assert.equal(b.rivalsItems[0], null, "the item is used up");
});
test("items: healing when the missing HP is more than the item restores, cures for a status, X items only on the first turn", () => {
  const potion = withItems(["potion"], mon("Squirtle", 30, ["watergun"]), mon("Charmander", 40, ["scratch"]), mon("Bulbasaur", 30, ["vinewhip"]));
  const me = potion.p2.active[0];
  me.hp = me.maxhp - 10;
  assert.equal(shouldUseItem(potion), -1, "a Potion restores 20: not worth it for 10 missing");
  me.hp = me.maxhp - 30;
  assert.equal(shouldUseItem(potion), 0);
  const cure = withItems(["fullheal"], mon("Squirtle", 30, ["watergun"]), mon("Charmander", 40, ["scratch"]), mon("Bulbasaur", 30, ["vinewhip"]));
  assert.equal(shouldUseItem(cure), -1);
  cure.p2.active[0].setStatus("psn");
  assert.equal(shouldUseItem(cure), 0);
  const x = withItems(["xattack"], mon("Squirtle", 30, ["watergun"]), mon("Charmander", 40, ["scratch"]), mon("Bulbasaur", 30, ["vinewhip"]));
  assert.equal(shouldUseItem(x), 0, "first turn on the field");
  useTrainerItem(x, 0);
  assert.equal(x.p2.active[0].boosts.atk, 1);
  x.rivalsItems = ["xattack"];
  x.p2.active[0].activeMoveActions = 3;
  assert.equal(shouldUseItem(x), -1, "not once it has been out a while");
});
test("items: later slots wait until few teammates are left", () => {
  const b = withItems(["fullrestore", "fullrestore"], mon("Squirtle", 30, ["watergun"]), mon("Charmander", 40, ["scratch"]), mon("Bulbasaur", 30, ["vinewhip"]), mon("Pidgey", 30, ["gust"]));
  b.rivalsItems[0] = null;
  const me = b.p2.active[0];
  me.hp = 1;
  assert.equal(shouldUseItem(b), -1, "four alive: the second Full Restore is saved");
  for (const m of b.p2.pokemon.slice(2)) { m.hp = 0; m.fainted = true; }
  assert.equal(shouldUseItem(b), 1, "two left: it is used");
});
test("trainers carry the items of the cartridges' data", () => {
  assert.deepEqual(trainerItems({ id: "elite-lorelei" }), ["fullrestore", "fullrestore"]);
  assert.deepEqual(trainerItems({ id: "champion" }), ["fullrestore", "fullrestore", "fullrestore", "fullrestore"]);
  assert.deepEqual(trainerItems({ id: "champion-johto" }).length, 4);
  assert.deepEqual(trainerItems({ id: "azalea-gym" }), ["superpotion"]);
  assert.deepEqual(trainerItems({ id: "pewter-gym" }), [], "Brock carries none");
  assert.deepEqual(trainerItems(null), []);
  const list = trainerItems({ id: "elite-lorelei" });
  list.pop();
  assert.equal(trainerItems({ id: "elite-lorelei" }).length, 2, "each battle gets its own copy");
});

test("after an item or a switch, a Pokémon that faints that turn is replaced at once", () => {
  const b = withItems(["potion"], mon("Squirtle", 60, ["watergun"]), mon("Charmander", 10, ["scratch"]), mon("Bulbasaur", 30, ["vinewhip"]));
  b.p2.active[0].hp = 1; // a Potion cannot save it from a level-60 Water Gun
  b.choose("p1", "move 1");
  advanceAI(b);
  assert.equal(b.p2.active[0].species.name, "Bulbasaur", "the next Pokémon is out, not left waiting");
  assert.ok(b.p1.activeRequest?.active, "and the player can choose again");
});

// ── Gen 4 move effects ──────────────────────────────────────────────────────────────────────────────────────────────
const scoreOf = (b, id, flags = AI.CHECK_BAD_MOVE) => scoreMoves(b, flags, () => 0).find((s) => s.move.id === id)?.score;
test("gen 4 bad moves: states that make a move fail", () => {
  const f = AI.CHECK_BAD_MOVE;
  const b = fight(f, mon("Squirtle", 30, ["tackle"]), mon("Rattata", 30, ["fakeout", "snore", "sleeptalk", "rest", "dreameater", "nightmare", "tackle"]));
  assert.equal(scoreOf(b, "snore"), 90, "Snore only works asleep");
  assert.equal(scoreOf(b, "sleeptalk"), 90);
  assert.equal(scoreOf(b, "rest"), 90, "Rest at full health");
  assert.equal(scoreOf(b, "dreameater"), 92, "Dream Eater into an awake foe (was missed as a damaging move)");
  assert.equal(scoreOf(b, "nightmare"), 90);
  assert.equal(scoreOf(b, "fakeout"), 100, "Fake Out on the first turn");
  b.p2.active[0].activeMoveActions = 1;
  assert.equal(scoreOf(b, "fakeout"), 90, "Fake Out after the first turn");
  b.p1.active[0].setStatus("slp");
  assert.equal(scoreOf(b, "dreameater"), 100);
  assert.equal(scoreOf(b, "nightmare"), 100);
});
test("gen 4 bad moves: repeated volatile, field and side effects", () => {
  const f = AI.CHECK_BAD_MOVE;
  const b = fight(f, mon("Squirtle", 30, ["tackle"]), mon("Rattata", 30, ["taunt", "torment", "yawn", "gravity", "tailwind", "wish", "stockpile", "tackle"]));
  const foe = b.p1.active[0], me = b.p2.active[0];
  for (const id of ["taunt", "torment", "yawn", "gravity", "tailwind", "wish", "stockpile"]) assert.equal(scoreOf(b, id), 100, id + " is fine at first");
  foe.addVolatile("taunt"); foe.addVolatile("torment"); foe.addVolatile("yawn");
  b.field.addPseudoWeather("gravity", me); me.side.addSideCondition("tailwind", me);
  me.side.addSlotCondition(me, "wish", me);
  me.addVolatile("stockpile"); me.volatiles.stockpile.layers = 3;
  for (const id of ["taunt", "torment", "yawn", "gravity", "tailwind", "wish", "stockpile"]) assert.equal(scoreOf(b, id), 90, id + " already in effect");
});
test("gen 4 bad moves: sacrifice and pass moves need a teammate; Trick needs an item; Attract needs the opposite gender", () => {
  const f = AI.CHECK_BAD_MOVE;
  const solo = fight(f, mon("Squirtle", 30, ["tackle"]), mon("Rattata", 30, ["memento", "batonpass", "tackle"]));
  assert.equal(scoreOf(solo, "memento"), 90);
  assert.equal(scoreOf(solo, "batonpass"), 90);
  const duo = fight(f, mon("Squirtle", 30, ["tackle"]), mon("Rattata", 30, ["memento", "batonpass", "trick", "attract", "tackle"], { gender: "M" }), mon("Pidgey", 30, ["tackle"]));
  assert.equal(scoreOf(duo, "memento"), 100);
  assert.equal(scoreOf(duo, "trick"), 90, "no item on either side");
  assert.equal(scoreOf(duo, "attract"), 90, "same gender");
  duo.p1.active[0].gender = "F";
  assert.equal(scoreOf(duo, "attract"), 100);
});
test("weather moves are penalised only when that weather is already up", () => {
  const b = fight(AI.CHECK_BAD_MOVE, mon("Squirtle", 30, ["tackle"]), mon("Rattata", 30, ["raindance", "tackle"]));
  assert.equal(scoreOf(b, "raindance"), 100);
  b.field.setWeather("raindance", b.p2.active[0]);
  assert.equal(scoreOf(b, "raindance"), 92);
});
test("viability: Tailwind and Trick Room favour the outsped, Taunt the foe that holds status moves", () => {
  const f = AI.CHECK_BAD_MOVE | AI.CHECK_VIABILITY;
  const b = fight(f, mon("Jolteon", 40, ["thunderwave", "recover", "tackle"]), mon("Snorlax", 40, ["tailwind", "trickroom", "taunt", "tackle"]));
  assert.equal(scoreOf(b, "tailwind", f), 102);
  assert.equal(scoreOf(b, "trickroom", f), 102);
  assert.equal(scoreOf(b, "taunt", f), 101);
  const fast = fight(f, mon("Snorlax", 40, ["tackle"]), mon("Jolteon", 40, ["tailwind", "trickroom", "taunt", "tackle"]));
  assert.equal(scoreOf(fast, "tailwind", f), 99);
  assert.equal(scoreOf(fast, "trickroom", f), 91, "-6 bad move, -3 viability: never when already faster");
  assert.equal(scoreOf(fast, "taunt", f), 98, "foe only attacks");
});

// ── Moves the AI used to score as plain damage or ignore ───────────────────────────────────────────────────────────
test("Roost heals like Recover: wasted at full health, welcome when hurt", () => {
  const f = AI.CHECK_BAD_MOVE | AI.CHECK_VIABILITY;
  const b = fight(f, mon("Jolteon", 40, ["tackle"]), mon("Snorlax", 40, ["roost", "tackle"]));
  assert.ok(scoreOf(b, "roost", f) < scoreOf(b, "tackle", f));
  b.p2.active[0].hp = 40;
  assert.ok(scoreOf(b, "roost", f) >= 100);
});
test("Defog and Rapid Spin: used to clear hazards, not otherwise", () => {
  const f = AI.CHECK_BAD_MOVE | AI.CHECK_VIABILITY;
  const b = fight(f, mon("Squirtle", 30, ["tackle"]), mon("Starmie", 40, ["rapidspin", "defog", "tackle"]), mon("Pidgey", 30, ["tackle"]));
  const base = scoreOf(b, "tackle", f);
  assert.ok(scoreOf(b, "defog", f) < base, "nothing to clear");
  b.p2.active[0].side.addSideCondition("stealthrock", b.p1.active[0]);
  assert.ok(scoreOf(b, "defog", f) > base);
  assert.ok(scoreOf(b, "rapidspin", f) > base);
  const solo = fight(f, mon("Squirtle", 30, ["tackle"]), mon("Starmie", 40, ["rapidspin", "tackle"]));
  solo.p2.active[0].side.addSideCondition("stealthrock", solo.p1.active[0]);
  assert.ok(scoreOf(solo, "rapidspin", f) <= scoreOf(solo, "tackle", f), "no teammate left to protect");
});
test("Skill Swap, Role Play, Gastro Acid: need a different, better ability to be worth it", () => {
  const f = AI.CHECK_BAD_MOVE | AI.CHECK_VIABILITY;
  const same = fight(f, mon("Squirtle", 30, ["tackle"], { ability: "torrent" }), mon("Blastoise", 40, ["skillswap", "roleplay", "gastroacid", "tackle"], { ability: "torrent" }));
  assert.equal(scoreOf(same, "skillswap", f), 87, "same ability: -10 and no gain");
  assert.equal(scoreOf(same, "roleplay", f), 87);
  const better = fight(f, mon("Gengar", 40, ["tackle"], { ability: "levitate" }), mon("Rattata", 40, ["skillswap", "roleplay", "gastroacid", "tackle"], { ability: "runaway" }));
  assert.ok(scoreOf(better, "skillswap", f) > 100);
  assert.ok(scoreOf(better, "roleplay", f) > 100);
  assert.ok(scoreOf(better, "gastroacid", f) >= 100);
  better.p1.active[0].addVolatile("gastroacid");
  assert.equal(scoreOf(better, "gastroacid"), 90, "already suppressed");
  const fixed = fight(f, mon("Arceus", 40, ["tackle"], { ability: "multitype" }), mon("Rattata", 40, ["skillswap", "gastroacid", "tackle"]));
  assert.equal(scoreOf(fixed, "skillswap"), 90);
  assert.equal(scoreOf(fixed, "gastroacid"), 90);
});
test("Psycho Shift needs a status to give and a foe that can take it", () => {
  const f = AI.CHECK_BAD_MOVE;
  const b = fight(f, mon("Squirtle", 30, ["tackle"]), mon("Alakazam", 40, ["psychoshift", "tackle"]));
  assert.equal(scoreOf(b, "psychoshift"), 90, "no status");
  b.p2.active[0].setStatus("brn");
  assert.equal(scoreOf(b, "psychoshift"), 100);
  b.p1.active[0].setStatus("par");
  assert.equal(scoreOf(b, "psychoshift"), 90, "foe already has a status");
  const fire = fight(f, mon("Charmander", 30, ["tackle"]), mon("Alakazam", 40, ["psychoshift", "tackle"]));
  fire.p2.active[0].setStatus("brn");
  assert.equal(scoreOf(fire, "psychoshift"), 90, "a Fire type cannot be burned");
});
test("Power, Guard and Heart Swap: only when the foe's stages are better", () => {
  const f = AI.CHECK_BAD_MOVE | AI.CHECK_VIABILITY;
  const b = fight(f, mon("Squirtle", 30, ["tackle"]), mon("Alakazam", 40, ["powerswap", "guardswap", "heartswap", "tackle"]));
  for (const id of ["powerswap", "guardswap", "heartswap"]) assert.equal(scoreOf(b, id), 90, id + " with even stages");
  const foe = b.p1.active[0];
  foe.boosts.atk = 2; foe.boosts.spa = 1;
  assert.equal(scoreOf(b, "powerswap", f), 102);
  assert.equal(scoreOf(b, "guardswap"), 90, "no Defense stages to take");
  assert.equal(scoreOf(b, "heartswap", f), 102);
  b.p2.active[0].boosts.atk = 3;
  assert.equal(scoreOf(b, "powerswap"), 90, "the user's +3 Attack already matches the foe's +3 total");
});
test("U-turn and Baton Pass are switching tactics", () => {
  const f = AI.CHECK_BAD_MOVE | AI.CHECK_VIABILITY;
  const mk = () => fight(f, mon("Gengar", 40, ["tackle"], { ability: "levitate" }), mon("Scyther", 40, ["uturn", "batonpass", "tackle"]), mon("Pidgey", 30, ["tackle"]));
  const out = mk();
  out.p1.active[0].moveSlots = [{ id: "shadowball", move: "Shadow Ball", pp: 10, maxpp: 10 }];
  assert.ok(scoreOf(out, "uturn", f) > scoreOf(out, "tackle", f) || scoreOf(out, "uturn", f) >= 100, "outmatched user leaves");
  const calm = fight(f, mon("Squirtle", 30, ["tackle"]), mon("Scyther", 40, ["uturn", "batonpass", "tackle"]), mon("Pidgey", 30, ["tackle"]));
  assert.ok(scoreOf(calm, "batonpass", f) < 100, "nothing to pass");
  calm.p2.active[0].boosts.atk = 2; calm.p2.active[0].boosts.spe = 2;
  assert.equal(scoreOf(calm, "batonpass", f), 103, "passing +2/+2");
});
test("Last Resort only after every other move has been used", () => {
  const b = fight(AI.CHECK_BAD_MOVE, mon("Squirtle", 30, ["tackle"]), mon("Eevee", 40, ["lastresort", "tackle", "growl"]));
  assert.equal(scoreOf(b, "lastresort"), 90);
  for (const slot of b.p2.active[0].moveSlots) slot.used = true;
  assert.equal(scoreOf(b, "lastresort"), 100);
  const one = fight(AI.CHECK_BAD_MOVE, mon("Squirtle", 30, ["tackle"]), mon("Eevee", 40, ["lastresort"]));
  assert.equal(scoreOf(one, "lastresort"), 90, "needs a second move");
});
test("self-lowering moves (Close Combat, Draco Meteor) cost something unless they finish the foe", () => {
  const f = AI.CHECK_BAD_MOVE | AI.CHECK_VIABILITY;
  const b = fight(f, mon("Squirtle", 40, ["tackle"]), mon("Garchomp", 40, ["dracometeor", "closecombat", "tackle"]));
  assert.equal(scoreOf(b, "dracometeor", f), 99);
  b.p2.active[0].boosts.spa = -2;
  assert.equal(scoreOf(b, "dracometeor", f), 97, "already at -2, another -2 would leave it at -4");
  b.p1.active[0].hp = 1;
  assert.equal(scoreOf(b, "dracometeor", f), 100, "a finishing blow costs nothing");
  assert.equal(scoreOf(b, "tackle", f), 100);
});

test("Wallace gets a legal fallback when the simulator rejects his planned move", () => {
  const b = fight(trainerAiFlags({ kind: "champion" }),
    mon("Starmie", 58, ["recover", "surf"]),
    mon("Milotic", 58, ["recover", "surf", "icebeam", "toxic"]));
  const choose = b.choose.bind(b);
  const choices = [];
  b.choose = (side, command) => {
    if (side === "p2") {
      choices.push(command);
      // Model a planned move rejected at submission using the real simulator's error path.
      if (choices.length === 1) return choose(side, "move 99");
    }
    return choose(side, command);
  };
  const turn = b.turn;
  assert.ok(b.choose("p1", "move 2"));
  advanceAI(b);
  assert.match(choices[0], /^move [1-4]$/);
  assert.equal(choices[1], "default");
  assert.equal(b.turn, turn + 1);
  assert.equal(b.p1.choice.actions.length, 0);
  b.destroy();
});

test("a rejected forced send-out falls back without stranding the player", () => {
  const b = fight(trainerAiFlags({ kind: "champion" }),
    mon("Starmie", 58, ["thunderbolt"]),
    mon("Wailord", 58, ["splash"]), mon("Milotic", 58, ["surf"]));
  assert.equal(b.choose("p1", "move 1"), true);
  b.p2.active[0].hp = 1;
  assert.equal(b.choose("p2", "move 1"), true);
  assert.ok(b.p2.activeRequest.forceSwitch);
  const choose = b.choose.bind(b);
  const choices = [];
  b.choose = (side, command) => {
    if (side === "p2") {
      choices.push(command);
      if (choices.length === 1) return choose(side, "switch 99");
    }
    return choose(side, command);
  };
  advanceAI(b);
  assert.deepEqual(choices, ["switch 2", "default"]);
  assert.equal(b.p2.active[0].species.name, "Milotic");
  assert.ok(b.p1.activeRequest.active);
  b.destroy();
});

test("Tower sometimes pivots from a bad matchup before a hit, but only to a useful healthy counter", () => {
  const fire = mon("Magcargo", 50, ["flamethrower", "earthpower"]);
  const counter = mon("Starmie", 50, ["thunderbolt", "surf"]);
  const foe = mon("Gyarados", 50, ["waterfall"]);
  const flags = trainerAiFlags({ kind: "elite" });
  const other = fight(flags, foe, fire, counter);
  const tower = fight(flags | AI.TOWER_MATCHUP, foe, fire, counter);
  assert.equal(shouldSwitch(other, () => 0), 0, "regular AI still waits for a hit");
  assert.equal(shouldSwitch(tower, () => 0), 2, "the Tower recognizes both type matchups");
  assert.equal(shouldSwitch(tower, n => n - 1), 0, "the switch is not automatic");
  const active = tower.p2.active[0];
  active.boosts.spa = 2;
  assert.equal(shouldSwitch(tower, () => 0), 0, "does not throw away a setup");
  active.boosts.spa = 0;
  tower.p1.active[0].hp = 1;
  assert.equal(shouldSwitch(tower, () => 0), 0, "takes a finishing attack instead of switching");
  tower.p1.active[0].hp = tower.p1.active[0].maxhp;
  tower.p2.pokemon[1].hp = 1;
  assert.equal(shouldSwitch(tower, () => 0), 0, "does not bring in a nearly fainted counter");
  tower.p2.pokemon[1].hp = Math.floor(tower.p2.pokemon[1].maxhp * 0.25);
  tower.p2.sideConditions.stealthrock = {};
  assert.equal(shouldSwitch(tower, () => 0), 0, "accounts for hazard damage on entry");
  delete tower.p2.sideConditions.stealthrock;
  tower.p2.pokemon[1].hp = tower.p2.pokemon[1].maxhp;
  for (const slot of tower.p2.pokemon[1].moveSlots) if (slot.id === "thunderbolt") slot.pp = 0;
  assert.equal(shouldSwitch(tower, () => 0), 0, "an exhausted counter move doesn't count");
});

test("Tower can leave a matchup where its only attacks are absorbed", () => {
  const tower = fight(AI.TOWER_MATCHUP, mon("Vaporeon", 50, ["surf"], { ability: "waterabsorb" }),
    mon("Seaking", 50, ["waterpulse", "surf", "rest"]),
    mon("Lanturn", 50, ["thunderbolt", "icebeam"]));
  assert.equal(shouldSwitch(tower, () => 0), 2);
  tower.p2.activeRequest.active[0].trapped = true;
  assert.equal(shouldSwitch(tower, () => 0), 0);
});

test("an accepted Tower switch starts a three-turn cooldown but does not block emergencies", () => {
  const lead = mon("Magcargo", 50, ["flamethrower"]);
  const counter = mon("Starmie", 50, ["thunderbolt"]);
  const foe = mon("Gyarados", 50, ["splash"]);
  const tower = fight(AI.TOWER_MATCHUP, foe, lead, counter);
  tower.random = () => 0;
  const turn = tower.turn;
  tower.choose("p1", "move 1");
  advanceAI(tower);
  assert.equal(tower.p2.active[0].species.name, "Starmie");
  assert.equal(tower.rivalsLastSwitchTurn, turn);

  const back = fight(AI.TOWER_MATCHUP, foe, lead, counter);
  back.rivalsLastSwitchTurn = back.turn;
  assert.equal(shouldSwitch(back, () => 0), 0);
  back.turn += 2;
  assert.equal(shouldSwitch(back, () => 0), 0);
  back.turn++;
  assert.equal(shouldSwitch(back, () => 0), 2);
  back.rivalsLastSwitchTurn = back.turn;
  back.p2.active[0].volatiles.perishsong = { duration: 1 };
  assert.equal(shouldSwitch(back, () => 0), 2, "don't stay in and faint because of the cooldown");
});
