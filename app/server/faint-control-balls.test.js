import test from "node:test";
import assert from "node:assert/strict";
import {markFaintedBall} from "../src/battle-hud.js";
test("team counters disclose only the faint that has played, not all future KOs",()=>{
 const start=["fainted","ok","ok","ok"];
 const one=markFaintedBall(start);
 assert.deepEqual(one,["fainted","fainted","ok","ok"]);
 assert.deepEqual(start,["fainted","ok","ok","ok"]);
 assert.deepEqual(markFaintedBall(one),["fainted","fainted","fainted","ok"]);
 assert.deepEqual(markFaintedBall(["fainted"]),["fainted"]);
 assert.equal(markFaintedBall(null),null);
});
