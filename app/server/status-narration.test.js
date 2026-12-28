import test from "node:test";
import assert from "node:assert/strict";
import { statusNarration,battleEvents } from "../shared/battle.js";

const line = (text) => text.split("|");
test("a sleeping Pokémon that tries to move is reported as fast asleep", () => {
  assert.equal(statusNarration(line("|cant|p1a: Charmander|slp")), "CHARMANDER is fast asleep!");
  assert.equal(statusNarration(line("|cant|p2a: Geodude|slp"), "p1"), "Foe GEODUDE is fast asleep!");
  assert.equal(statusNarration(line("|-status|p2a: Pidgey|slp")), "PIDGEY fell asleep!");
  assert.equal(statusNarration(line("|-curestatus|p1a: Bulbasaur|slp|[msg]")), "BULBASAUR woke up!");
  assert.equal(statusNarration(line("|cant|p1a: Pikachu|par")), "PIKACHU is paralyzed! It can't move!");
  assert.equal(statusNarration(line("|move|p1a: Pikachu|Thunderbolt|p2a: Pidgey")), null);
});

test("stat changes and status conditions are spelled out, with Foe for the other trainer's Pokémon", () => {
  assert.equal(statusNarration(line("|-unboost|p2a: Sandshrew|def|1"), "p1"), "Foe SANDSHREW's DEFENSE fell!");
  assert.equal(statusNarration(line("|-unboost|p1a: Squirtle|spe|2"), "p1"), "SQUIRTLE's SPEED harshly fell!");
  assert.equal(statusNarration(line("|-boost|p1a: Squirtle|atk|2"), "p1"), "SQUIRTLE's ATTACK sharply rose!");
  assert.equal(statusNarration(line("|-boost|p2a: Sandshrew|def|1"), "p1"), "Foe SANDSHREW's DEFENSE rose!");
  assert.equal(statusNarration(line("|-status|p2a: Pidgey|par"), "p1"), "Foe PIDGEY is paralyzed! It may be unable to move!");
  assert.equal(statusNarration(line("|-status|p1a: Pidgey|psn")), "PIDGEY was poisoned!");
  assert.equal(statusNarration(line("|-start|p1a: Rattata|confusion")), "RATTATA became confused!");
  assert.equal(statusNarration(line("|-start|p2a: Oddish|move: Leech Seed"), "p1"), "Foe ODDISH was seeded!");
});

test("all major status events carry side, slot, nickname and gain/cure metadata",()=>{
 for(const status of ["brn","psn","tox","par","slp","frz"]){
  const events=battleEvents({log:[`|-status|p2b: Queen Beetle|${status}`,`|-curestatus|p2b: Queen Beetle|${status}`]},"p1");
  assert.equal(events.length,2);
  assert.deepEqual(events[0].statusChange,{side:"p2",slot:"b",nick:"Queen Beetle",status});
  assert.deepEqual(events[1].statusChange,{side:"p2",slot:"b",nick:"Queen Beetle",status:""});
 }
});
