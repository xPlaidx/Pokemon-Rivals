import assert from "node:assert/strict";
import { test } from "node:test";
import { doublesMoveImpacts, repeatsDoublesHit, sequentialDoublesTargets, nextSequentialDoublesHit } from "../src/doubles-move-impacts.js";

const move = (target = "p2", targetSlot = "a") => ({ kind: "move", actor: "p1", actorSlot: "a", target, targetSlot });
const hit = (target, targetSlot, hpAfter, residual = false) => ({ kind: "-damage", target, targetSlot, hpAfter, residual });
const impacts = (action, log) => {
  const plan = doublesMoveImpacts(action, log);
  const repeat = plan.repeatKey ? { key: plan.repeatKey, seen: 0 } : null;
  return { ...plan, plays: 1 + log.filter(e => e.kind === "-damage" && repeatsDoublesHit(repeat, e)).length };
};

test("spread damage across both opponents and an ally plays the move once", () => {
  const result = impacts(move(), [hit("p2", "b", 82), hit("p2", "a", 53), hit("p1", "b", 22)]);
  assert.equal(result.plays, 1);
  assert.equal(result.primary.targetSlot, "a");
  assert.deepEqual(result.others.map(({ target, targetSlot }) => target + targetSlot), ["p2b", "p1b"]);
});

test("a spread move with an immune original target animates on a target it actually hit", () => {
  const result = impacts(move(), [
    { kind: "-immune", target: "p2", targetSlot: "a" },
    hit("p2", "b", 61),
    { kind: "sub", phase: "hit", target: "p1", targetSlot: "b" },
  ]);
  assert.equal(result.plays, 1);
  assert.equal(result.miss, false);
  assert.deepEqual(result.primary, { target: "p2", targetSlot: "b", hits: 1 });
  assert.deepEqual(result.others, [{ target: "p1", targetSlot: "b", hits: 0 }]);
});

test("genuine multi-hit moves still play once per hit on the same target, excluding residual damage", () => {
  const result = impacts(move(), [hit("p2", "a", 85), hit("p2", "a", 72), hit("p2", "a", 51), hit("p2", "a", 45, true), hit("p1", "b", 33, true)]);
  assert.equal(result.plays, 3);
  assert.deepEqual(result.others, []);
  const spread = impacts({ ...move(), targetType: "allAdjacentFoes" }, [hit("p2", "a", 85), hit("p2", "a", 72)]);
  assert.equal(spread.plays, 1);
});

test("misses, field moves and subsequent actions do not create spread targets", () => {
  const missed = doublesMoveImpacts(move(), [{ kind: "-miss", target: "p2", targetSlot: "a" }, move(), hit("p2", "a", 61)]);
  assert.equal(missed.miss, true);
  assert.equal(missed.primary, null);
  assert.deepEqual(missed.others, []);
  const substitute = doublesMoveImpacts(move("p1"), [{ kind: "sub", phase: "start", actor: "p1", actorSlot: "a" }, hit("p1", "a", 75, true)]);
  assert.equal(substitute.dollDrop, true);
  assert.equal(substitute.primary, null);
});

test("Gen IV spread animations start on the fastest logged target and queue each remaining target once",()=>{
 const events=[hit("p2","b",0),hit("p2","a",52),hit("p1","b",30)];
 const plan=doublesMoveImpacts({...move(),targetType:"allAdjacent",sequentialSpread:true},events);
 assert.equal(plan.primary.targetSlot,"b");
 const queue=sequentialDoublesTargets(plan);
 assert.equal(nextSequentialDoublesHit(queue,events[0]),false);
 assert.equal(nextSequentialDoublesHit(queue,events[1]),true);
 assert.equal(nextSequentialDoublesHit(queue,events[1]),false);
 assert.equal(nextSequentialDoublesHit(queue,events[2]),true);
 assert.equal(queue.size,0);
});

test("older spread snapshots and substitute damage use the same one-impact-per-additional-target plan",()=>{
 const events=[
  {kind:"-immune",target:"p2",targetSlot:"a"},
  {kind:"sub",phase:"hit",target:"p2",targetSlot:"b"},
  hit("p1","b",42),
  hit("p2","b",15,true),
  {kind:"sub",phase:"end",target:"p2",targetSlot:"b"},
 ];
 const plan=doublesMoveImpacts({...move(),targetType:"allAdjacent"},events);
 assert.equal(plan.miss,false);assert.equal(plan.repeatKey,null);
 assert.equal(plan.primary.targetSlot,"b");
 const pending=sequentialDoublesTargets(plan);
 assert.equal(nextSequentialDoublesHit(pending,events[2]),true);
 assert.equal(nextSequentialDoublesHit(pending,events[3]),false);
 assert.equal(nextSequentialDoublesHit(pending,events[4]),false);
 assert.equal(pending.size,0);
});
