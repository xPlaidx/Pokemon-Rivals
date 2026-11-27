import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { snapshot, choiceLocked } from "../shared/battle.js";
import { validBattleChoice } from "../shared/battle-choice.js";

const { Battle } = createRequire(import.meta.url)("pokemon-showdown");
const SPECIES = ["Pikachu", "Rattata", "Pidgey", "Machop", "Geodude", "Zubat", "Snorlax", "Gengar", "Alakazam", "Raichu"];
const mon = (species, id, level) => ({ name: species, species, level, moves: ["tackle", "thundershock", "earthquake", "surf"], ability: "No Ability", nature: "Hardy", evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 }, gender: "M", rivalsId: id });
const lcg = (seed) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const pick = (n, r) => Math.floor(r() * n);
// What the double-battle controls send for a request: forced replacements, or a move (with a target when it aims) per live Pokémon.
function choiceFor(b, id, r) {
  const req = b[id].activeRequest;
  if (!req || req.wait) return null;
  const forced = Array.isArray(req.forceSwitch) ? req.forceSwitch : null;
  const slots = forced ? forced.length : req.active?.length || 2;
  const down = (c) => /\bfnt\b/.test(String(c?.condition || ""));
  const autoPass = (i) => (forced ? !forced[i] : down(req.side.pokemon[i]) || !req.active?.[i]);
  const bench = req.side.pokemon.map((c, i) => ({ c, i: i + 1 })).filter(({ c }) => !c.active && !down(c));
  const used = new Set();
  const parts = [];
  for (let i = 0; i < slots; i++) {
    if (autoPass(i)) parts.push("pass");
    else if (forced) {
      const next = bench.find((x) => !used.has(x.i));
      if (next) used.add(next.i);
      parts.push(next ? `switch ${next.i}` : "pass");
    } else {
      const moves = req.active[i].moves,
        m = pick(moves.length, r) + 1;
      parts.push(["normal", "any", "adjacentFoe"].includes(moves[m - 1].target) ? `move ${m} ${1 + pick(2, r)}` : `move ${m}`);
    }
  }
  return parts.join(", ");
}

test("a double friend battle never has both trainers waiting, even when a Pokémon fainted with nothing to replace it", () => {
  let halfChosen = 0;
  for (let g = 0; g < 120; g++) {
    const r = lcg(g * 7919 + 13);
    const b = new Battle({ formatid: "gen4doublescustomgame", seed: [g, g + 1, g + 2, g + 3] });
    const team = (tag) => Array.from({ length: 2 + pick(3, r) }, (_, i) => mon(SPECIES[pick(SPECIES.length, r)], tag + i, 20 + pick(40, r)));
    b.setPlayer("p1", { name: "A", team: team("a") });
    b.setPlayer("p2", { name: "B", team: team("b") });
    for (let step = 0; step < 400 && !b.ended; step++) {
      let progressed = false;
      for (const id of ["p1", "p2"]) {
        // The engine can pre-fill a slot (a fainted Pokémon with no replacement): that is not a locked choice.
        if (!choiceLocked(b, id) && b[id].choice?.actions?.length) halfChosen++;
        if (choiceLocked(b, id)) continue;
        const choice = choiceFor(b, id, r);
        if (!choice) continue;
        assert.ok(validBattleChoice(choice, true), choice);
        assert.ok(b[id].choose(choice) && b[id].isChoiceDone(), `${id} could not choose "${choice}" in battle ${g}`);
        progressed = true;
      }
      // Neither trainer is shown as waiting while someone still has something to choose.
      const waiting = ["p1", "p2"].map((id) => snapshot(b, id).waiting);
      assert.ok(!b.allChoicesDone() ? !waiting.every(Boolean) : true, `both trainers waiting in battle ${g}, step ${step}`);
      if (b.allChoicesDone()) {
        b.commitChoices();
        progressed = true;
      }
      assert.ok(progressed || b.ended, `battle ${g} stalled at step ${step}`);
    }
    assert.ok(b.ended, `battle ${g} ended`);
  }
  assert.ok(halfChosen > 0, "the fainted-slot case was exercised");
});

import { Battle as SimBattle } from "@pkmn/sim";
import { advanceAI } from "../shared/battle.js";
import { SIMULATED_FRIEND_AI } from "../shared/trainer-ai.js";
test("the trainer AI always plays its turn in a double battle, even in the middle of a two-turn move like Solar Beam", () => {
  const set = (species, id, moves) => mon(species, id, 50, moves);
  for (let g = 0; g < 60; g++) {
    const b = new SimBattle({ formatid: "gen4doublescustomgame", seed: [g, g + 1, g + 2, g + 3] });
    b.setPlayer("p1", { name: "Me", team: [set("Snorlax", "a", ["tackle"]), set("Pikachu", "b", ["tackle"]), set("Machop", "c", ["tackle"])] });
    b.setPlayer("p2", { name: "Rival", team: [set("Bulbasaur", "r1", ["solarbeam", "tackle"]), set("Squirtle", "r2", ["skullbash", "watergun"]), set("Pidgey", "r3", ["tackle"])] });
    b.rivalsAI = SIMULATED_FRIEND_AI;
    for (let turn = 0; turn < 200 && !b.ended; turn++) {
      const req = b.p1.activeRequest;
      if (!req || req.wait) { advanceAI(b); continue; }
      const forced = Array.isArray(req.forceSwitch) ? req.forceSwitch : null;
      const down = (c) => /\bfnt\b/.test(String(c.condition));
      const bench = req.side.pokemon.map((c, i) => ({ c, i: i + 1 })).filter(({ c }) => !c.active && !down(c));
      const used = new Set();
      const parts = (forced || req.active).map((x, i) => {
        if (forced ? !forced[i] : down(req.side.pokemon[i]) || !req.active[i]) return "pass";
        if (forced) {
          const n = bench.find((y) => !used.has(y.i));
          if (n) used.add(n.i);
          return n ? `switch ${n.i}` : "pass";
        }
        return "move 1 1";
      });
      assert.ok(b.choose("p1", parts.join(", ")));
      advanceAI(b);
      assert.ok(b.ended || !b.p1.choice.actions.length, `the rival did not play (battle ${g}, turn ${turn})`);
    }
    assert.ok(b.ended, `battle ${g} ended`);
  }
});
