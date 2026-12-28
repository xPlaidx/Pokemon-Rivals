import test from "node:test";
import assert from "node:assert/strict";
import { battleRoomFixture } from "./test-support/battle-room-fixture.js";
import { regionalDex } from "../shared/region-progress.js";
test("real API migrates legacy and Sinnoh Champion rewards once; preserves pre-earned Hoenn charm", async t => {
 const cleanups=[];t.after(async()=>{for(const f of cleanups.reverse())await f();});
 const dex=regionalDex("hoenn");
 const {ok}=await battleRoomFixture(f=>cleanups.push(f),{seedPlayer(p,i){
   p.regionsOpen=["johto","hoenn","sinnoh"];p.items.shinycharm=2;delete p.championCharmSource;
   p.quests??={};p.quests.chains={hnotes:{claimed:i===2?5:4}};p.pokedex={caught:dex.slice(0,i===3?202:200),seen:dex.slice(0,i===3?202:200)};
   if(i===0||i===2){p.grandChampionAt=123;p.regionChampions=["hoenn","sinnoh"];p.items.shinycharm=3;}
   else if(i===1){delete p.grandChampionAt;p.regionChampions=["sinnoh"];}
   else{delete p.grandChampionAt;p.regionChampions=["hoenn"];}
 }});
 for(const [i,count,source] of [[0,3,"legacy-hoenn"],[1,3,"sinnoh"],[2,3,"legacy-hoenn"],[3,2,"pending"],[4,2,"pending"]]){
  const a=await ok("me",undefined,i),b=await ok("me",undefined,i);
  assert.equal(a.items.shinycharm,count);
  assert.equal(b.items.shinycharm,count);
  assert.equal(b.championCharmSource,source);
 }
});
