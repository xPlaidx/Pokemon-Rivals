import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { Battle as LocalBattle } from "@pkmn/sim";
import { battleChoiceError } from "../shared/battle-choice.js";
import { setup } from "./test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
const { Battle: OnlineBattle } = createRequire(import.meta.url)(
  "pokemon-showdown",
);
for (const [name, Battle] of [
  ["local", LocalBattle],
  ["account", OnlineBattle],
]) {
  function battle() {
    const b = new Battle({ formatid: "gen3customgame", seed: [1, 2, 3, 4] });
    b.setPlayer("p1", {
      name: "Trainer",
      team: [
        "Pikachu",
        "Bulbasaur",
        "Squirtle",
        "Charmander",
        "Eevee",
        "Pikachu",
      ].map((species, i) => ({
        name: "Partner" + i,
        species,
        ability: species === "Pikachu" ? "Static" : "Run Away",
        level: 50,
        moves: ["splash"],
      })),
    });
    b.setPlayer("p2", {
      name: "Opponent",
      team: [
        {
          species: "Umbreon",
          ability: "Synchronize",
          level: 50,
          moves: ["meanlook", "splash", "dragonrage"],
        },
      ],
    });
    return b;
  }
  test(`${name}: repeated party switches follow the current request slots, including slot six`, () => {
    const b = battle();
    try {
      for (const slot of [6, 2, 4, 6, 3]) {
        const expected = b.p1.pokemon[slot - 1].name;
        assert.ok(b.choose("p1", `switch ${slot}`));
        assert.ok(b.choose("p2", "move 2"));
        assert.equal(b.p1.active[0].name, expected);
        assert.equal(b.p1.activeRequest.side.pokemon[0].active, true);
      }
    } finally {
      b.destroy();
    }
  });
  test(`${name}: trapping rejects a switch with an actionable reason and does not spend a turn`, () => {
    const b = battle();
    try {
      b.makeChoices("move 1", "move 1");
      const turn = b.turn,
        hp = b.p1.active[0].hp;
      assert.equal(b.choose("p1", "switch 2"), false);
      assert.match(
        battleChoiceError(b, "p1", "switch 2"),
        /trapped.*Choose a move/,
      );
      assert.equal(b.turn, turn);
      assert.equal(b.p1.active[0].hp, hp);
      assert.ok(b.choose("p1", "move 1"));
      assert.ok(b.choose("p2", "move 2"));
      assert.equal(b.turn, turn + 1);
    } finally {
      b.destroy();
    }
  });
  test(`${name}: a forced replacement works after fainting and fainted targets explain rejection`, () => {
    const b = battle();
    try {
      b.p1.pokemon[1].hp = 0;
      b.p1.pokemon[1].fainted = true;
      assert.equal(b.choose("p1", "switch 2"), false);
      assert.match(battleChoiceError(b, "p1", "switch 2"), /has fainted/);
      b.p1.active[0].hp = 1;
      b.makeChoices("move 1", "move 3");
      assert.ok(b.p1.activeRequest.forceSwitch[0]);
      assert.ok(b.choose("p1", "switch 6"));
      assert.equal(b.p1.active[0].name, "Partner5");
    } finally {
      b.destroy();
    }
  });
}
test("Guest API preserves the actual trapping reason and permits a move after rejection", () => {
  const { store, client } = setup();
  client.api("expedition", { region: "forest" });
  const d = JSON.parse(store.getItem(GUEST_KEY)),
    b = LocalBattle.fromJSON(d.battle.state);
  b.p1.active[0].addVolatile(
    "trapped",
    b.p2.active[0],
    b.dex.moves.get("meanlook"),
  );
  b.p1.active[0].trapped = true;
  b.makeRequest("move");
  d.battle.state = b.toJSON();
  b.destroy();
  store.setItem(GUEST_KEY, JSON.stringify(d));
  const before = client.api("battle");
  assert.throws(
    () => client.api("move", { choice: "switch 2" }),
    /trapped.*Choose a move/,
  );
  assert.equal(client.api("battle").turn, before.turn);
  assert.doesNotThrow(() => client.api("move", { choice: "move 1" }));
});
