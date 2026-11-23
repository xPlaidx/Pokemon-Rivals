import { test } from "node:test";
import assert from "node:assert/strict";
import { applyImpact, applyPresentationEnd } from "../src/battle-hud.js";
const geodude = { id: "g", species: "Geodude", hp: 7, maxhp: 30 };
const onix = { id: "o", species: "Onix", hp: 40, maxhp: 40 };
const mankey = { id: "m", species: "Mankey", hp: 25, maxhp: 28 };
test("a trainer's HUD stays on the fainted Pokémon until the next one is sent out", () => {
  const awaiting = { self: false, opponent: false };
  // The newest state already holds Onix while Geodude is still on screen.
  const latest = { self: mankey, opponent: onix };
  let shown = { self: mankey, opponent: geodude };
  // A hit on the player's side does not touch the foe HUD.
  shown = applyImpact(shown, latest, "self", "hit", awaiting);
  assert.equal(shown.opponent.species, "Geodude");
  // The faint empties Geodude's bar instead of flipping to Onix.
  shown = applyImpact(shown, latest, "opponent", "faint", awaiting);
  assert.equal(shown.opponent.species, "Geodude");
  assert.equal(shown.opponent.hp, 0);
  assert.equal(awaiting.opponent, true);
  // Even when the presentation ends first, the HUD waits for the send-out.
  shown = applyPresentationEnd(shown, latest, awaiting);
  assert.equal(shown.opponent.species, "Geodude");
  // The send-out brings Onix's HUD up.
  shown = applyImpact(shown, latest, "opponent", "entry", awaiting);
  assert.equal(shown.opponent.species, "Onix");
  assert.equal(awaiting.opponent, false);
  assert.equal(shown.opponent.hp, 40);
});
test("with no replacement the HUD simply follows the state", () => {
  const awaiting = { self: false, opponent: false };
  const dead = { ...geodude, hp: 0 };
  const latest = { self: mankey, opponent: dead };
  let shown = { self: mankey, opponent: geodude };
  shown = applyImpact(shown, latest, "opponent", "faint", awaiting);
  assert.equal(shown.opponent.hp, 0);
  assert.equal(awaiting.opponent, false);
  shown = applyPresentationEnd(shown, latest, awaiting);
  assert.equal(shown.opponent.species, "Geodude");
});

test("a one-hit KO drains the outgoing Pokémon before its replacement's snapshot is shown", () => {
  const awaiting = { self: false, opponent: false };
  const latest = { self: mankey, opponent: onix };
  let shown = { self: mankey, opponent: { ...geodude, hp: 30 } };
  shown = applyImpact(shown, latest, "opponent", "hit", awaiting, 0);
  assert.equal(shown.opponent.id, geodude.id);
  assert.equal(shown.opponent.species, "Geodude");
  assert.equal(shown.opponent.hp, 0);
  assert.equal(shown.opponent.maxhp, 30);
  assert.equal(latest.opponent.hp, 40, "replacement snapshot stays untouched");
  shown = applyImpact(shown, latest, "opponent", "faint", awaiting);
  assert.equal(shown.opponent.id, geodude.id);
  shown = applyImpact(shown, latest, "opponent", "entry", awaiting);
  assert.equal(shown.opponent.id, onix.id);
  assert.equal(shown.opponent.hp, 40);
});

test("one-hit replacements of the same species retain their distinct identities", () => {
  const next = { ...geodude, id: "g2", hp: 30 };
  const latest = { self: mankey, opponent: next };
  const awaiting = { self: false, opponent: false };
  const shown = applyImpact({ self: mankey, opponent: geodude }, latest, "opponent", "hit", awaiting, 0);
  assert.equal(shown.opponent.id, "g");
  assert.equal(shown.opponent.hp, 0);
  assert.equal(applyImpact(shown, latest, "opponent", "entry", awaiting).opponent.id, "g2");
});

test("ordinary hits retain authoritative HP and a missing drain never guesses replacement damage", () => {
  const awaiting = { self: false, opponent: false };
  const shown = { self: mankey, opponent: geodude };
  const damaged = { ...geodude, hp: 3 };
  assert.equal(applyImpact(shown, { self: mankey, opponent: damaged }, "opponent", "hit", awaiting, 0.1).opponent.hp, 3);
  assert.equal(applyImpact(shown, { self: mankey, opponent: onix }, "opponent", "hit", awaiting).opponent.hp, 7);
});
