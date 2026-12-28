import test from "node:test";
import assert from "node:assert/strict";
import { battleIntroPresentation } from "../src/battle-intro-presentation.js";
import { trainerCard } from "../shared/trainers.js";

test("uses actual Champion and Frontier Brain battle views, not generic Trainer battles", () => {
  const trainer = trainerCard("champion-sinnoh", "Champion Cynthia");
  const champion=battleIntroPresentation({kind:"trainer",turn:1,trainer});
  assert.deepEqual([champion.kind,champion.label,champion.name],["champion","Sinnoh Champion","Cynthia"]);
  for (const [facility, name, label] of [
    ["tower", "Salon Maiden Anabel", "Battle Tower"],
    ["factory", "Factory Head Thorton", "Battle Factory"],
    ["hall", "Hall Matron Argenta", "Battle Hall"],
  ]) assert.equal(battleIntroPresentation({ kind: "trainer", turn: 1, tower: { facility }, trainer: { name } }).label, `${label} · Frontier Brain`);
  assert.equal(battleIntroPresentation({ kind: "trainer", turn: 1, trainer: { id: "route-1", name: "Ace Trainer" } }), null);
  assert.equal(battleIntroPresentation({ kind: "trainer", turn: 1, tower: {}, trainer: { name: "Tamer" } }), null);
  assert.equal(battleIntroPresentation({ kind: "wild", turn: 1 }, false), null);
});

test("friend reveals cover every format and aren't shown post-turn, waiting or ended", () => {
  for (const [format, label] of [["singles","Singles"], ["doubles","Doubles"], ["ffa","Triples"], ["quads","Quads"]]) {
    const battle = { format, turn: 1, opponent: { trainer: "Riley" } };
    assert.equal(battleIntroPresentation(battle, true).label, `Friend battle · ${label}`);
    for (const state of [{turn: 2}, {waiting: true}, {ended: true}])
      assert.equal(battleIntroPresentation({ ...battle, ...state }, true), null);
  }
});
