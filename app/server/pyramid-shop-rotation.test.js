import test from "node:test";
import assert from "node:assert/strict";
import {startPyramid,pyramidAction,pyramidBattleSetup,pyramidAct,pyramidActFloor} from "../shared/battle-pyramid.js";

const now=Date.UTC(2026,11,31,18);
const fixture=()=>({name:"Shop QA",regionChampions:["kanto","johto","hoenn","sinnoh"],tower:{bp:0,symbols:{}},tickets:4,money:15,items:{oranberry:4},party:[],builds:[]});
const act=(p,r,action,extra={})=>pyramidAction(p,{id:r.id,revision:r.revision,action,expeditionVersion:1,...extra},now);
function fresh(seed){const p=fixture(),r=startPyramid(p,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1,expeditionVersion:1},seed,now);assert.equal(r.refinementVersion,1);act(p,r,"boon",{boonId:r.boonOffers[0].id});r.boons=[];return {p,r};}
function stage(r,floor){r.floor=floor;r.act=pyramidAct(floor);r.actFloor=pyramidActFloor(floor);r.phase="route";r.reward=null;const n={id:`${floor}-1-lane-1`,kind:"supply",floor,room:1,column:1,nextIds:[]};r.nodes=[n];r.map.current=[n.id];r.map.visited=[];return n;}
function shop(p,r,floor){const n=stage(r,floor);assert.equal(pyramidBattleSetup(p,r,n.id,undefined,now),null);return r.reward.shop.items;}
const items=rows=>rows.map(({id,stock})=>[id,stock]);
const priceOf={ball:60,potion:80,ether:110,antidote:70,evolutionToken:260,natureMint:400,abilityPill:450};
const bounds={ball:[1,5],potion:[2,4],ether:[1,3],antidote:[1,3],evolutionToken:[1,1],natureMint:[1,1],abilityPill:[1,1]};
test("New shops rotate quantities and meaningful assortments, no consecutive repeat, replay deterministic",()=>{
 const seen=new Set(),amounts={},assortments=new Set(),counts={};
 for(let seed=1;seed<=80;seed++){
  const x=fresh(seed),y=fresh(seed);let prior;
  for(const floor of [2,5,8,12,15,18,22,25,28]){
   const a=shop(x.p,x.r,floor),b=shop(y.p,y.r,floor);
   assert.deepEqual(a,b);
   const current=JSON.stringify(items(a));assert.notEqual(current,prior);prior=current;
   assert.ok(a.length>=3&&a.length<=6);
   assert.ok(a.some(row=>row.id==="ball")&&a.some(row=>row.id==="potion"));
   assert.ok(a.some(row=>row.id==="ether"||row.id==="antidote"));
   assert.equal(new Set(a.map(r=>r.id)).size,a.length);
   for(const row of a){const [min,max]=bounds[row.id];assert.ok(row.stock>=min&&row.stock<=max);assert.equal(row.price,Math.ceil(priceOf[row.id]*(100+8*(floor-1)+20*(pyramidAct(floor)-1))/500)*5);assert.equal(row.kind,undefined);(amounts[row.id]??=new Set()).add(row.stock);counts[row.id]=(counts[row.id]||0)+1;}
   seen.add(current);assortments.add(a.map(v=>v.id).join("|"));
  }
 }
 assert.ok(seen.size>200);assert.ok(assortments.size>=12);
 for(const [id,[min,max]] of Object.entries(bounds))assert.equal(amounts[id].size,max-min+1);
 assert.equal(counts.potion,720);assert.equal(counts.ball,720);assert.ok(counts.ether<680&&counts.ether>500);assert.ok(counts.antidote<680&&counts.antidote>500);
 assert.ok(counts.evolutionToken>270&&counts.evolutionToken<450);
 assert.ok(counts.natureMint+counts.abilityPill>120&&counts.natureMint+counts.abilityPill<250);
 console.log("Shop rotation sample",JSON.stringify({draws:720,uniqueStock:seen.size,uniqueAssortments:assortments.size,counts}));
});
test("Exact saved b612 shop deterministic inventory and prices retain original fixture values",()=>{
 const snapshots=[
  [1,3,[["ball",70,2],["potion",95,2],["ether",130,2],["antidote",85,2],["evolutionToken",305,1],["natureMint",465,1]]],
  [18,8,[["ball",95,3],["potion",125,3],["ether",175,2],["antidote",110,1],["evolutionToken",410,1]]],
  [23,19,[["ball",160,2],["potion",215,2],["ether",295,1],["antidote",185,2],["evolutionToken",690,1],["abilityPill",1190,1]]],
  [100,28,[["ball",215,2],["potion",285,3],["ether",395,2],["antidote",250,1],["evolutionToken",930,1],["abilityPill",1605,1]]],
 ];
 for(const [seed,floor,expected] of snapshots){const {p,r}=fresh(seed);delete r.refinementVersion;const rows=shop(p,r,floor);assert.deepEqual(rows.map(v=>[v.id,v.price,v.stock]),expected);assert.equal(r.lastShopAssortment,undefined);}
});
test("Existing discounts, guaranteed extra paid ball, purchase state and post-visit reload persist exactly",()=>{
 const a=fresh(42),b=fresh(42);
 b.r.relics=["merchantToken","bargainTicket","stockLedger","traderBadge"].map(id=>({id:"relic-"+id}));
 b.r.boons=[{id:"merchant"},{id:"pocketTrader"}];
 const original=shop(a.p,a.r,4),reduced=shop(b.p,b.r,4);
 assert.deepEqual(original.map(v=>v.id),reduced.map(v=>v.id));
 for(const row of reduced){const before=original.find(v=>v.id===row.id);assert.equal(row.listPrice,before.price);const discount=row.id==="ball"?.35:["potion","ether","antidote"].includes(row.id)?.4:.25;assert.equal(row.price,Math.ceil(before.price*(100-Math.round(discount*100))/100));assert.equal(row.stock,before.stock+(row.id==="ball"?1:0));}
 const saved=structuredClone(b.p),wallet=100000;
 const bowl=b.r.reward.shop.items.find(v=>v.id==="ball");b.r.money=wallet;b.r.supplies.ball=0;
 const signature=b.r.lastShopAssortment,stock=bowl.stock,price=bowl.price;
 act(b.p,b.r,"buy",{item:"ball",quantity:1});assert.equal(bowl.stock,stock-1);assert.equal(b.r.money,wallet-price);assert.equal(b.r.supplies.ball,1);assert.equal(b.r.lastShopAssortment,signature);
 assert.deepEqual(b.p.items,fixture().items);assert.equal(b.p.money,fixture().money);
 const reloaded=JSON.parse(JSON.stringify(b.p)),run=reloaded.tower.pyramid.run;
 assert.deepEqual(run.reward.shop,b.r.reward.shop);assert.equal(run.lastShopAssortment,signature);
 const next=shop(reloaded,run,8);const clean=shop(saved,saved.tower.pyramid.run,8);assert.deepEqual(next,clean);
 assert.notEqual(run.lastShopAssortment,signature);
});
