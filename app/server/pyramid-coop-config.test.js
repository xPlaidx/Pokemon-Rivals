import test from "node:test";
import assert from "node:assert/strict";
import {pyramidCoopProductionEnabled} from "./pyramid-coop-enable.js";
test("production co-op is absent by default; explicit disable overrides metadata; only a literal validated boolean opts in",()=>{
 assert.equal(pyramidCoopProductionEnabled({},null),false);
 assert.equal(pyramidCoopProductionEnabled({NODE_ENV:"production"},{pyramidCoopEnabled:"true"}),false);
 assert.equal(pyramidCoopProductionEnabled({NODE_ENV:"production"},{pyramidCoopEnabled:true}),true);
 assert.equal(pyramidCoopProductionEnabled({NODE_ENV:"production",RIVALS_PYRAMID_COOP_ENABLED:"0"},{pyramidCoopEnabled:true}),false);
 assert.equal(pyramidCoopProductionEnabled({NODE_ENV:"production",RIVALS_PYRAMID_COOP_ENABLED:"1"},null),true);
 assert.equal(pyramidCoopProductionEnabled({NODE_ENV:"test",RIVALS_PYRAMID_COOP_ENABLED:"1"},{pyramidCoopEnabled:true}),false);
});
