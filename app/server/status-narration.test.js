import { test } from "node:test";
import assert from "node:assert/strict";
import { statusNarration } from "../shared/battle.js";
const line = (s) => s.split("|");
test("a sleeping Pokémon that tries to move is reported as fast asleep", () => {
  assert.equal(statusNarration(line("|cant|p1a: Charmander|slp")), "Charmander is fast asleep!");
  assert.equal(statusNarration(line("|cant|p2a: Geodude|slp")), "Geodude is fast asleep!");
  assert.equal(statusNarration(line("|-status|p2a: Pidgey|slp")), "Pidgey fell asleep!");
  assert.equal(statusNarration(line("|-curestatus|p1a: Bulbasaur|slp|[msg]")), "Bulbasaur woke up!");
  assert.equal(statusNarration(line("|cant|p1a: Pikachu|par")), "Pikachu is paralyzed! It can't move!");
  assert.equal(statusNarration(line("|move|p1a: Pikachu|Thunderbolt|p2a: Pidgey")), null);
  assert.equal(statusNarration(line("|-status|p2a: Pidgey|par")), null);
});
