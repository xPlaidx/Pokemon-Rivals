import test from "node:test";
import assert from "node:assert/strict";
import { eventRowKey,readHiddenWorldEvents,swipeIntent,swipeOutcome } from "../src/world-event-swipe.js";
test("season keys survive region travel; daily keys are unique by place and day",()=>{
 const row={id:"daily-swarm",areaId:"route-2",region:"kanto"};
 assert.notEqual(eventRowKey(row,1),eventRowKey(row,2));
 assert.notEqual(eventRowKey(row,1),eventRowKey({...row,areaId:"route-1"},1));
 const winter={id:"winter",seasonKey:"winter:2026",region:"kanto"};
 assert.equal(eventRowKey(winter,1),eventRowKey({...winter,region:"johto"},2));
 assert.notEqual(eventRowKey(winter,1),eventRowKey({...winter,seasonKey:"winter:2027"},2));
});
test("a rotating Snowpoint visitor expires within its unchanged season", () => {
 const snow = {id:"snowpoint-lights",seasonKey:"snowpoint-lights:2026",areaId:"sinnoh-route-217"};
 assert.equal(eventRowKey(snow,1),eventRowKey({...snow,region:"johto"},1));
 assert.notEqual(eventRowKey(snow,1),eventRowKey(snow,2));
 assert.notEqual(eventRowKey(snow,1),eventRowKey({...snow,seasonKey:"snowpoint-lights:2027"},1));
});
test("invalid or duplicate storage is safe and bounded",()=>{
 assert.deepEqual(readHiddenWorldEvents("["),[]);
 assert.deepEqual(readHiddenWorldEvents('[1,"a",null,"a","b"]'),["a","b"]);
 assert.equal(readHiddenWorldEvents(JSON.stringify(Array.from({length:70},(_,i)=>String(i)))).length,64);
});
test("horizontal intention, cancellation and dismissal thresholds",()=>{
 assert.equal(swipeIntent(-6,4),"pending");
 assert.equal(swipeIntent(-55,80),"ignore");
 assert.equal(swipeIntent(-23,1),"swipe");
 assert.equal(swipeIntent(70,2),"ignore");
 assert.equal(swipeOutcome(30,330),"close");
 assert.equal(swipeOutcome(75,330),"reveal");
 assert.equal(swipeOutcome(125,330),"dismiss");
});
