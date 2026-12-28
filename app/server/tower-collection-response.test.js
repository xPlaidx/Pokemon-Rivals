import {test} from "node:test";
import assert from "node:assert/strict";
import {battleRoomFixture} from "./test-support/battle-room-fixture.js";
import {setup,battleChoice} from "./test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
const {store}=setup(), fixture=JSON.parse(store.getItem(GUEST_KEY)).player;
test("Tower nonterminal collection revisions are opt-in; stale revisions and final turns return authoritative full player",{timeout:60000},async t=>{
 const {ok,names}=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p,i){
  Object.assign(p,{party:fixture.party.map((c,j)=>({...c,id:p.name+"-"+j,heldItem:null,evs:{hp:252,spa:252,spd:4}})),regionsOpen:["johto","hoenn","sinnoh"],regionChampions:["kanto"],trainerBattles:{rival:{done:["champion"]}}});
  p.party[0].moveIds=["protect","psychic","icebeam","thunderbolt"];
  p.teamIds=p.party.map(m=>m.id);
  p.tower={bp:0,best:0,symbols:{},run:{id:"test-"+i,seed:123,wins:0,phase:"ready",team:p.teamIds.slice(0,3).map(id=>({id}))}};
 }});
 const initial=await ok("tower/next?dex=local-v1",{},0);
 assert.equal(initial.player.party.length,6);
 const revision=initial.player.collectionRevision;
 assert.match(revision,/^[a-f0-9]{64}$/);
 const compact=await ok("move?dex=local-v1&collectionRevision="+revision,{choice:"move 1"},0);
 assert.equal(compact.battle.ended,false);
 assert.equal(compact.player.partyUnchanged,true);
 assert.equal(compact.player.collectionRevision,revision);
 assert.ok(!Object.hasOwn(compact.player,"party"));
 assert.ok(compact.player.tower.run);
 // A simultaneous permitted collection edit must be returned in the next turn,
 // not overwritten or silently hidden because the client supplied an old token.
 const changed=await ok("pokemon/favorite",{id:names[0]+"-5",favorite:true},0);
 assert.notEqual(changed.collectionRevision,revision);
 const stale=await ok("move?dex=local-v1&collectionRevision="+revision,{choice:"move 1"},0);
 assert.notEqual(stale.player.collectionRevision,revision);
 assert.equal(stale.player.party.find(m=>m.id===names[0]+"-5").favorite,true);
 assert.ok(!stale.player.partyUnchanged);
 // Current old clients never send a token and still see complete collection.
 let result=await ok("move?dex=local-v1",{choice:battleChoice(stale.battle)},0);
 assert.equal(result.player.party.length,6);
 assert.ok(!result.player.partyUnchanged);
 for(let k=0;k<30&&!result.battle.ended;k++){
  const next=await ok("move?dex=local-v1&collectionRevision="+(result.player.collectionRevision||revision),{choice:battleChoice(result.battle)},0);
  result=next;
 }
 assert.ok(result.battle.ended,"fixture must reach a final result");
 assert.equal(result.player.party.length,6);
 assert.ok(!result.player.partyUnchanged);
 assert.equal(result.player.party.find(m=>m.id===names[0]+"-5").favorite,true);
});
