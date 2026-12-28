import test from "node:test";
import assert from "node:assert/strict";
import { gainExperience, manageMoves, experienceNeeded } from "../shared/pokemon-growth.js";

test("turning down an offered move leaves the moves alone, and the move can still be learned later", () => {
  const p = { badges: [], party: [], teamIds: ["a"], regionsOpen: [] };
  const c = { id: "a", species: "Squirtle", level: 12, xp: 0, moveIds: ["tackle", "tailwhip", "bubble", "withdraw"], learnedMoveIds: ["tackle", "tailwhip", "bubble", "withdraw"] };
  p.party.push(c);
  p.items = {};
  const cap = 100;
  // Level to 13, where Squirtle is offered Water Gun with four moves already known.
  gainExperience({ ...p, badges: Array(8).fill("x") }, c, experienceNeeded(c));
  assert.equal(c.level, 13);
  assert.deepEqual(c.pendingMoves, ["watergun"]);
  // Keep current moves.
  manageMoves(p, { id: "a", move: "watergun", dismiss: true });
  assert.deepEqual(c.moveIds, ["tackle", "tailwhip", "bubble", "withdraw"], "nothing was learned");
  assert.deepEqual(c.pendingMoves, [], "the offer is gone");
  // Later, the move manager can still teach it (replacing one).
  manageMoves(p, { id: "a", move: "watergun", replace: "tailwhip" });
  assert.ok(c.moveIds.includes("watergun") && !c.moveIds.includes("tailwhip"));
});
