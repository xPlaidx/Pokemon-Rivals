import test from "node:test";
import assert from "node:assert/strict";
import { afterBattlePokerus, pokerusActive, POKERUS_ODDS } from "../shared/pokerus.js";
import { pokerusExpiry } from "../shared/pokerus-clock.js";
import { pokerusHistory } from "../shared/pokerus-history.js";
import { readPokemonLegacy } from "../shared/trainer-legacy.js";
import { awardEVs } from "../shared/individuals.js";
import { setup } from "./test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
const day=86400000, at=Date.UTC(2026,11,29,5,55), midnight=Date.UTC(2026,11,29,6), p0=()=>({tzOffset:360,party:["a","b","c","d"].map(id=>({id,species:"Pidgey",level:5})),teamIds:["a","b","c"]});
function rolls(...values){let n=0;return max=>{assert.ok(n<values.length,"missing roll");return values[n++]%max;};}

test("New infections expire after one through four local midnights",()=>{
 for(let days=1;days<=4;days++){
  const p=p0();afterBattlePokerus(p,rolls(0,0,days-1,1),at);
  const mon=p.party[0], until=midnight+(days-1)*day;
  assert.equal(mon.pokerus.until,until);assert.equal(pokerusActive(mon,until-1),true);assert.equal(pokerusActive(mon,until),false);
  assert.equal(pokerusHistory(mon,until).until,until);assert.equal(pokerusHistory(mon,until).state,"cured");
 }
 assert.equal(POKERUS_ODDS,4096);
});
test("Boxed infections cannot spread and do not pause, extend or reset their timer",()=>{
 const p=p0(),mon=p.party[0];afterBattlePokerus(p,rolls(0,0,2,1),at);const record={...mon.pokerus};
 p.teamIds=["b","c"];assert.deepEqual(afterBattlePokerus(p,rolls(1,0),at),[]);assert.deepEqual(mon.pokerus,record);
 assert.equal(pokerusActive(mon,record.until-1),true);assert.equal(pokerusActive(mon,record.until),false);
 assert.deepEqual(readPokemonLegacy(p,"a",record.until).memories.map(e=>[e.kind,e.date]),[["pokerus-cured",record.until],["pokerus",at]]);
 p.teamIds=["a","b","c"];assert.deepEqual(afterBattlePokerus(p,rolls(1,0),record.until+1),[]);assert.deepEqual(mon.pokerus,record);
 awardEVs(p,"Pidgey",["a"]);assert.equal(mon.evs.spe,2);
});
test("Newly infected adjacent teammates have fresh durations and enable rotation",()=>{
 const p=p0(),[a,b,c,d]=p.party;
 b.pokerus={since:at-day,until:midnight};
 const caught=afterBattlePokerus(p,rolls(1,0,3,2),at);assert.deepEqual(caught,["a","c"]);
 assert.equal(a.pokerus.until,midnight+3*day);assert.equal(c.pokerus.until,midnight+2*day);assert.equal(b.pokerus.until,midnight);
 assert.equal(d.pokerus,undefined);
 p.teamIds=["b","a","d"];const later=midnight+day;assert.equal(pokerusActive(b,later),false);
 assert.deepEqual(afterBattlePokerus(p,rolls(1,0,3),later),["d"]);
 assert.ok(d.pokerus.until>a.pokerus.until);assert.equal(b.pokerus.until,midnight);
});
test("Idle battle team cannot infect the home party; no transmission between boxes",()=>{
 const p=p0(),[a,b,c,d]=p.party;
 b.pokerus={since:at,until:midnight+day};p.idleExpedition={team:[{id:"b"},{id:"d"}],away:["b","d"]};
 assert.deepEqual(afterBattlePokerus(p,rolls(1,0),at),[]);
 assert.deepEqual(afterBattlePokerus(p,rolls(1,0,2),at,["b","d"]),["d"]);
 assert.equal(a.pokerus,undefined);assert.equal(c.pokerus,undefined);assert.equal(d.pokerus.until,pokerusExpiry(p,at,3));
});
test("Guest actual party API leaves the stored and withdrawn countdown unchanged",()=>{
 const {store,client}=setup(),now=Date.now();let data=JSON.parse(store.getItem(GUEST_KEY));
 const id=data.player.teamIds[0],record={since:now-1000,until:now+day};data.player.party[0].pokerus=record;store.setItem(GUEST_KEY,JSON.stringify(data));
 const team=data.player.teamIds.slice(1);let box=client.api("party",{ids:team});assert.deepEqual(box.party.find(c=>c.id===id).pokerus,record);
 data=JSON.parse(store.getItem(GUEST_KEY));data.player.party.find(c=>c.id===id).pokerus.until=now-1;store.setItem(GUEST_KEY,JSON.stringify(data));
 const saved=client.api("me");assert.equal(pokerusHistory(saved.party.find(c=>c.id===id),now).state,"cured");
 box=client.api("party",{ids:[id,...team]});const mon=box.party.find(c=>c.id===id);assert.equal(mon.pokerus.until,now-1);
 assert.equal(pokerusHistory(mon,now).state,"cured");
});
test("Account server party API keeps each record and existing cured history unchanged",async t=>{
 const {battleRoomFixture}=await import("./test-support/battle-room-fixture.js");
 const now=Date.now(),fresh={since:now-1000,until:now+day},cured={since:now-8*day,until:now-4*day};const fixture=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p,i){
  if(i!==0)return;p.tzOffset=360;p.party[0].pokerus=fresh;p.party[1].pokerus=cured;p.teamIds=p.teamIds.filter(id=>id!==p.party[1].id);
 }});
 const initial=await fixture.ok("me",undefined,0),[a,b]=initial.party;assert.equal(pokerusHistory(b,now).state,"cured");
 const box=await fixture.ok("party",{ids:initial.teamIds.filter(id=>id!==a.id)},0);assert.deepEqual(box.party.find(c=>c.id===a.id).pokerus,fresh);
 const persisted=await fixture.ok("me",undefined,0);assert.deepEqual(persisted.party.find(c=>c.id===a.id).pokerus,fresh);
 const restored=await fixture.ok("party",{ids:[a.id,b.id,...persisted.teamIds]},0);assert.deepEqual(restored.party.find(c=>c.id===a.id).pokerus,fresh);
 assert.deepEqual(restored.party.find(c=>c.id===b.id).pokerus,cured);assert.equal(pokerusHistory(restored.party.find(c=>c.id===b.id),now).state,"cured");
});
