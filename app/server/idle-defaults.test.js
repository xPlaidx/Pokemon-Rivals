import test from "node:test";
import assert from "node:assert/strict";
import { idleDefaultsKey, normalizeIdleDefaults, prepareIdleDefaults, readIdleDefaults, saveIdleDefaults, changeIdleBallType, setIdleBallAmount } from "../src/idle-defaults.js";

const ready = { trainerId: "trainer", guest: true, balls: 20, great: 50, ultra: 4, simulated: true, items: { torkoalcoal: 2 } };

test("ordinary packing unchanged unless explicitly opted in; no bike without fuel or research", () => {
  assert.deepEqual(prepareIdleDefaults(ready, {}), { ballTypes:["basic","great","ultra"], balls: 10, great: 0, ultra: 0, ride: false });
  const prefs = { preferredBalls: true, balls: 8, great: 10, ultra: 20, bike: true };
  assert.deepEqual(prepareIdleDefaults(ready, prefs), { ballTypes:["basic","great","ultra"], balls: 8, great: 10, ultra: 4, ride: true });
  assert.deepEqual(prepareIdleDefaults({ ...ready, items: {} }, prefs), { ballTypes:["basic","great","ultra"], balls: 8, great: 10, ultra: 4, ride: false });
  assert.deepEqual(prepareIdleDefaults({ ...ready, simulated: false, oak: { projects: {} } }, prefs), { ballTypes:["basic","great","ultra"], balls: 8, great: 10, ultra: 0, ride: false });
  assert.equal(prefs.ultra, 20);
});
test("normalize rejects malformed preferences and caps counts", () => {
  assert.deepEqual(normalizeIdleDefaults({ preferredBalls: "true", balls: -1, great: 1000, ultra: 2.9, bike: "yes" }), { preferredBalls: false, ballTypes:["basic","great","ultra"], balls: 0, great: 999, ultra: 0, bike: false });
});
test("different account, server mode and trainer cannot share a preference", () => {
  const cache = new Map();
  const prior = globalThis.localStorage;
  try {
    Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { setItem: cache.set.bind(cache), getItem: cache.get.bind(cache) } });
    assert.equal(saveIdleDefaults(ready, { preferredBalls: true, balls: 1, great: 2, ultra: 3, bike: true }), true);
    assert.equal(readIdleDefaults(ready).bike, true);
    for (const other of [{ ...ready, trainerId: "other" }, { ...ready, simulated: false }, { ...ready, simulated: false, guest: false }]) {
      assert.notEqual(idleDefaultsKey(other), idleDefaultsKey(ready));
      assert.equal(readIdleDefaults(other).preferredBalls, false);
    }
    assert.equal(saveIdleDefaults({ ...ready, trainerId: null }, { bike: true }), false);
  } finally {
    Object.defineProperty(globalThis, "localStorage", { configurable: true, value: prior });
  }
});

test("three unique settings slots, None and zero amounts, no fourth or duplicate types",()=>{
 let p=normalizeIdleDefaults({preferredBalls:true,ballTypes:["basic","great","ultra"]});
 p=changeIdleBallType(p,0,"quickball");p=changeIdleBallType(p,1,"levelball");p=changeIdleBallType(p,2,"duskball");
 assert.deepEqual(p.ballTypes,["quickball","levelball","duskball"]);assert.equal(p.balls,0);
 assert.deepEqual(changeIdleBallType(p,2,"quickball"),p);assert.deepEqual(changeIdleBallType(p,3,"repeatball"),p);
 p=setIdleBallAmount(p,"quickball",0);assert.deepEqual(p.ballTypes,["quickball","levelball","duskball"]);
 p=changeIdleBallType(p,1,null);assert.deepEqual(p.ballTypes,["quickball",null,"duskball"]);
 const q=normalizeIdleDefaults({...p,ballTypes:["quickball","quickball","duskball","levelball"]});assert.deepEqual(q.ballTypes,["quickball",null,"duskball"]);
 const packed=prepareIdleDefaults({...ready,idleSpecialBallsVersion:1,items:{quickball:0,duskball:5}},p);
 assert.deepEqual(packed.ballTypes,["quickball","duskball"]);assert.deepEqual(packed.specialBalls,{duskball:5});
});
