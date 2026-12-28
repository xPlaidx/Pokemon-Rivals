import test from "node:test";
import assert from "node:assert/strict";
import {SEASONS,claimSeasonGoal,seasonFamilies} from "../shared/frontier-seasons.js";
import {ITEMS} from "../shared/items.js";
import {setup} from "./test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
test("every published season reward pays exactly once, including December training candy",{skip:!ITEMS.mastertrainingcandy},()=>{
 const {store}=setup(),p=JSON.parse(store.getItem(GUEST_KEY)).player;
 p.simulated=false;p.trainerBattles={rival:{done:["champion"]}};p.tower={bp:0};p.items={};p.frontierSeasons={records:{}};p.tickets=0;
 const family=seasonFamilies(p)[0].id;
 const expected=new Map();
 for(const s of SEASONS){
  p.frontierSeasons.records[s.id]={boards:{featured:s.targets[2]},side:s.targets[3]};
  for(const [i,r] of s.rewards.entries()){
   p.tickets=0;claimSeasonGoal(p,s.id,i,family,Date.UTC(2028,0,2));
   for(const [id,n] of r.items)expected.set(id,(expected.get(id)||0)+n);
  }
 }
 assert.equal(p.tower.bp,3600);for(const [id,n] of expected)if(id==="family")assert.equal(p.pokemonCandies[family],n);else if(id!=="ticket")assert.equal(p.items[id],n);
 assert.equal(p.items.mastertrainingcandy,1);
});
