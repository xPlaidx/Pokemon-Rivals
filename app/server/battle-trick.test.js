import test from "node:test";
import assert from "node:assert/strict";
import { Battle } from "@pkmn/sim";
import { snapshot, statusNarration } from "../shared/battle.js";

function play(move, ownItem, foeItem, formatid = "gen4customgame") {
  const b = new Battle({ formatid, seed: [1, 2, 3, 4] });
  const doubles = b.gameType === "doubles";
  const lead = { species: "Alakazam", moves: [move], item: ownItem };
  const foe = { species: "Snorlax", moves: ["splash"], item: foeItem };
  const partner = { species: "Slowpoke", moves: ["splash"] };
  b.setPlayer("p1", { name: "Ann", team: doubles ? [lead, partner] : [lead] });
  b.setPlayer("p2", { name: "Bob", team: doubles ? [partner, foe] : [foe] });
  b.p1.choose(doubles ? "move 1 2, move 1" : "move 1");
  b.p2.choose(doubles ? "move 1, move 1" : "move 1");
  b.commitChoices();
  return b;
}

const messages = (b, side = "p1") => snapshot(b, side).events.filter((e) => e.kind === "message");
const texts = (b, side) => messages(b, side).map((e) => e.text);

for (const [format, move, firstItem, secondItem] of [
  ["gen3customgame", "trick", "choiceband", "leftovers"],
  ["gen4customgame", "trick", "choicescarf", "leftovers"],
  ["gen4doublescustomgame", "switcheroo", "choicescarf", "leftovers"],
]) {
  test(`${format} ${move} reports the two item recipients in battle order to each viewer`, () => {
    const b = play(move, firstItem, secondItem, format);
    const events = snapshot(b, "p1").events;
    const use = events.find((e) => e.kind === "move" && e.move.toLowerCase() === move);
    assert.ok(use);
    const given = firstItem === "choiceband" ? "Choice Band" : "Choice Scarf";
    assert.deepEqual(texts(b), [`Foe SNORLAX received ${given}!`, "ALAKAZAM received Leftovers!"]);
    assert.deepEqual(texts(b, "p2"), [`SNORLAX received ${given}!`, "Foe ALAKAZAM received Leftovers!"]);
    assert.ok(messages(b).every((msg) => msg.id > use.id));
    if (format.includes("doubles")) assert.equal(use.targetSlot, "b");
  });
}

test("Trick with only one item reports who gained it and who now has none", () => {
  assert.deepEqual(texts(play("trick", "", "leftovers")), [
    "Foe SNORLAX gave up Leftovers and is no longer holding an item!",
    "ALAKAZAM received Leftovers!",
  ]);
  assert.deepEqual(texts(play("trick", "choicescarf", "")), [
    "Foe SNORLAX received Choice Scarf!",
    "ALAKAZAM gave up Choice Scarf and is no longer holding an item!",
  ]);
});

test("failed Trick and unrelated item events do not announce a swap", () => {
  const b = play("trick", "", "");
  assert.ok(snapshot(b, "p1").events.some((e) => e.kind === "-fail"));
  assert.deepEqual(texts(b), []);
  assert.equal(statusNarration("|-item|p2a: Snorlax|Leftovers|[from] ability: Frisk".split("|"), "p1"), null);
});
