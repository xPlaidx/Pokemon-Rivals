import {test} from 'node:test';
import assert from 'node:assert/strict';
import {isEVMax,isIVMax,matchesTraining} from '../shared/collection-sort.js';
const keys=['hp','atk','def','spa','spd','spe'];
const stats=n=>Object.fromEntries(keys.map(k=>[k,n]));
const active={hp:252,atk:252,def:6,spa:0,spd:0,spe:0};
test('max EV means all six earned stats, independent of active spread',()=>{
 assert.equal(isEVMax({evs:active}),false);
 assert.equal(isEVMax({trainedEvs:stats(252),evs:active}),true);
 assert.equal(isEVMax({trainedEvs:{...stats(252),spe:251},evs:active}),false);
 assert.equal(isEVMax({trainedEvs:{...stats(252),hp:0},evs:active}),true);
});
test('max IV requires six perfect effective IVs, not just total',()=>{
 assert.equal(isIVMax({ivs:stats(31)}),true);
 assert.equal(isIVMax({ivs:{...stats(31),spe:30}}),false);
 assert.equal(isIVMax({ivs:{...stats(31),spe:30,hp:32}}),false);
 assert.equal(isIVMax({}),true); // legacy effective IV defaults match the battle engine
});
test('both filters are an intersection and do not mutate a specimen',()=>{
 const mon={trainedEvs:stats(252),evs:active,ivs:{...stats(31),spe:30}};
 const before=JSON.stringify(mon);
 assert.equal(matchesTraining(mon,true,false),true);
 assert.equal(matchesTraining(mon,false,true),false);
 assert.equal(matchesTraining(mon,true,true),false);
 assert.equal(matchesTraining({...mon,ivs:stats(31)},true,true),true);
 assert.equal(matchesTraining(null,true,true),false);
 assert.equal(JSON.stringify(mon),before);
});
