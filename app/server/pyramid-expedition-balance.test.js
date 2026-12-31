import test from "node:test";
import assert from "node:assert/strict";
import {Battle,Dex} from "@pkmn/sim";
import {catalog,speciesData,tutorMoveIds} from "../shared/game-data.js";
import {useBasePP,advanceAI} from "../shared/battle.js";
import {earliestPyramidSpecies,pyramidAccess,pyramidAct,pyramidActFloor,pyramidFloorLevelCap,pyramidCollectionView,pyramidRoster,pyramidLineupReady,startPyramid,pyramidAction,pyramidBattleSetup,applyPyramidConditions,settlePyramidBattle,PYRAMID_RELICS,PYRAMID_STARTER_KITS} from "../shared/battle-pyramid.js";
import {expeditionAverageLevel,expeditionWildMoves,revivalOpportunityCount,spendRevivalOpportunity,pyramidExpeditionKit} from "../shared/pyramid-expedition-balance.js";
import {battleRoomFixture} from "./test-support/battle-room-fixture.js";
const now=Date.UTC(2026,11,31,18);
const roster=["Charmander","Squirtle","Bulbasaur"];
const fixture=()=>({name:"ExpeditionQA",regionChampions:["kanto","johto","hoenn","sinnoh"],tower:{bp:0,symbols:{},run:null,pyramid:{best:0,bestAct:0,champions:[],symbols:{},run:null}},tickets:3,items:{oranberry:4},money:15,party:[{id:"owned",species:"Charmander",level:50,moveIds:["fireblast"]}],builds:[]});
const act=(p,r,action,extra={})=>pyramidAction(p,{id:r.id,revision:r.revision,action,...(r.expeditionVersion===1?{expeditionVersion:1}:{}),...extra},now);
function start(p,seed,modern=true,preferRescue=true){
 const r=startPyramid(p,{collectionSpecies:roster,rewardDraft:1,...(modern?{expeditionVersion:1}:{})},seed,now);
 if(modern){assert.equal(r.expeditionVersion,1);assert.deepEqual(r.reserve,[]);}
 if(preferRescue)chooseBoon(p,r);else act(p,r,"boon",{boonId:r.boonOffers[seed%r.boonOffers.length].id});
 return r;
}
function chooseBoon(p,r){act(p,r,"boon",{boonId:r.boonOffers.find(b=>b.id==="rescue")?.id||r.boonOffers[0].id});}
function stage(r,floor,kind){
 r.floor=floor;r.act=pyramidAct(floor);r.actFloor=pyramidActFloor(floor);r.phase="route";
 const n={id:`${floor}-1-lane-1`,kind,floor,room:1,column:1,nextIds:[]};r.nodes=[n];r.map.current=[n.id];r.map.visited=[];return n;
}
const stats=s=>Object.values(speciesData(s).baseStats).reduce((a,b)=>a+b,0);
function win(p,r,node=r.nodes[0]){
 if(r.expeditionVersion===1&&!["supply","event","recovery","daycare"].includes(node.kind)){const ids=pyramidRoster(r).filter(m=>m.hp>0).slice(0,3).map(m=>m.id);if(ids.join()!==r.team.map(m=>m.id).join())act(p,r,"roster",{activeIds:ids});}
 const setup=pyramidBattleSetup(p,r,node.id,undefined,now);
 if(!setup)return null;
 const b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});b.setPlayer("p1",{name:p.name,team:setup.playerTeam});b.setPlayer("p2",{name:"CPU",team:setup.opponentTeam});useBasePP(b);applyPyramidConditions(b,r);
 // Explicit synthetic victory, real simulator snapshot/settlement.
 for(const m of b.p2.pokemon){m.hp=0;m.fainted=true;}b.win("p1");assert.equal(settlePyramidBattle(p,{battle:b},now),true);b.destroy();return setup;
}
function finishReward(p,r,preferCampfire=true){
 if(r.reward.daycare)act(p,r,"skipDaycare");
 if(r.reward.catch||r.reward.recruit)act(p,r,"skipCatch");
 if(r.reward.draftOffers?.length)act(p,r,"skipDraft");
 if(r.reward.relicOffers?.length){const v=(preferCampfire?r.reward.relicOffers.find(x=>x.id==="relic-campfireToken"):null)||r.reward.relicOffers[0];act(p,r,"relic",{relicId:v.id});}
}
test("wild pool sample: early legal, fair base-form opposition, later stronger diverse candidates, repeat deterministic",()=>{
 const reports={};
 for(const [floor,lv] of [[1,5],[2,7],[3,9],[6,16],[12,29],[22,49],[29,63]]){
  const seen=new Set(),types=new Set(),bst=[],rare=[];let stronger=0;
  for(let seed=1;seed<=160;seed++){
   const p=fixture(),r=start(p,seed);
   r.team.forEach(m=>{m.level=lv;if(floor>=3&&m.species==="Charmander")m.moves=[{id:"ember",pp:25,maxpp:25}];if(floor>=3&&m.species==="Squirtle")m.moves=[{id:"watergun",pp:25,maxpp:25}];if(floor>=3&&m.species==="Bulbasaur")m.moves=[{id:"vinewhip",pp:25,maxpp:25}];});
   const node=stage(r,floor,"wild"),snapshot=structuredClone(p),setup=pyramidBattleSetup(p,r,node.id),foe=setup.foes[0];
   const replay=pyramidBattleSetup(snapshot,snapshot.tower.pyramid.run,node.id).foes[0];
   assert.deepEqual(foe,replay);assert.equal(foe.level,Math.min(pyramidFloorLevelCap(floor,r.progressionVersion),Math.max(5,lv-1)));
   assert.ok(foe.moves.length>=1&&foe.moves.length<=4);assert.ok(foe.moves.some(m=>catalog.moves[m.id]?.power>1));
   const learn=speciesData(foe.species).naturalLevelUp||speciesData(foe.species).levelUp;
   for(const m of foe.moves)assert.ok(learn.some(x=>x.move===m.id&&x.level<=foe.level));
   if(floor<=2){assert.equal(earliestPyramidSpecies(foe.species),foe.species);assert.ok(!speciesData(foe.species).types.some(t=>["Ghost","Steel","Rock"].includes(t)));assert.ok(foe.moves.every(m=>catalog.moves[m.id].category==="Status"||catalog.moves[m.id].power>1&&catalog.moves[m.id].power<=50));}
   const value=stats(foe.species),normalMax=Math.min(510,315+floor*8);if(value>normalMax){stronger++;rare.push(foe.species);}
   assert.ok(value<=Math.min(570,normalMax+65));seen.add(foe.species);speciesData(foe.species).types.forEach(t=>types.add(t));bst.push(value);
  }
  reports[floor]={sample:bst.length,species:seen.size,types:types.size,meanBST:Math.round(bst.reduce((a,b)=>a+b,0)/bst.length),maxBST:Math.max(...bst),rare:stronger,rareSpecies:[...new Set(rare)].slice(0,8)};
  assert.ok(seen.size>=20);assert.ok(types.size>=8);if(floor<=2)assert.equal(stronger,0);if(floor>=6)assert.ok(stronger>0);
 }
 console.log("Expedition wild opponent sample",JSON.stringify(reports));
});
test("successful recruit scales to frozen post-settlement average active level, full health/PP, valid moves, same traits and family unlock; old runs retain half HP",()=>{
 let completed=false;
 for(let seed=1;seed<=120&&!completed;seed++){
  const p=fixture(),r=start(p,seed);r.team[0].level=9;r.team[1].level=10;r.team[2].level=7;r.supplies.ball=9;
  const setup=win(p,r,stage(r,3,"wild"));const source=setup.foes[0],offer=r.reward.catch;if(!offer)continue;
  assert.equal(offer.recruitLevel,expeditionAverageLevel(r));let tries=0;while(r.reward.catch&&tries++<9)act(p,r,"catch");
  if(!r.reward.recruit)continue;
  const m=r.reward.recruit;assert.equal(m.level,offer.recruitLevel);assert.ok(m.level>=source.level);assert.equal(m.hp,m.maxhp);assert.equal(m.status,"");assert.ok(m.moves.every(v=>v.pp===v.maxpp&&v.pp===catalog.moves[v.id].pp));
  assert.deepEqual(m.ivs,source.ivs);assert.equal(m.nature,source.nature);assert.equal(m.ability,source.ability);assert.equal(m.gender,source.gender);assert.equal(m.species,source.species);assert.equal(m.item,null);
  const species=speciesData(m.species,m.form),natural=species.naturalLevelUp||species.levelUp;
  const extras=m.moves.filter(v=>!natural.some(x=>x.move===v.id&&x.level<=m.level));
  assert.ok(extras.length<=1);assert.ok(extras.every(v=>tutorMoveIds(m.species,m.form).includes(v.id)||species.gen3Learnable?.some(x=>x.move===v.id&&x.methods.some(method=>["machine","tutor"].includes(method)))));assert.ok(extras.every(v=>catalog.moves[v.id].power>=35&&catalog.moves[v.id].power<=60));
  assert.equal(r.reward.collectionUnlock.species,earliestPyramidSpecies(m.species));assert.ok(pyramidCollectionView(p).some(x=>x.species===r.reward.collectionUnlock.species));
  assert.deepEqual(p.party,fixture().party);completed=true;
 }
 assert.ok(completed);
 for(let seed=1;seed<=100;seed++){
  const p=fixture(),r=start(p,seed,false);r.supplies.ball=9;win(p,r,stage(r,3,"wild"));if(!r.reward.catch)continue;assert.equal(r.reward.catch.recruitLevel,undefined);
  while(r.reward.catch)act(p,r,"catch");if(r.reward.recruit){assert.equal(r.reward.recruit.hp,Math.ceil(r.reward.recruit.maxhp*.5));return;}
 }
 assert.fail("No legacy capture succeeded");
});
test("revival opportunity counting never rejects rare sources; shops and ordinary choices never offer opted revives, legacy shop remains",()=>{
 const p=fixture(),r=start(p,5);r.supplies.revive=1;
 assert.equal(revivalOpportunityCount(r),1);
 assert.equal(spendRevivalOpportunity(r,()=>true),true);assert.equal(revivalOpportunityCount(r),2);
 r.supplies.revive=0;assert.equal(spendRevivalOpportunity(r,()=>true),true);assert.equal(revivalOpportunityCount(r),3);assert.equal(spendRevivalOpportunity(r,()=>false),false);assert.equal(revivalOpportunityCount(r),3);
 stage(r,4,"supply");pyramidBattleSetup(p,r,r.nodes[0].id);assert.ok(!r.reward.shop.items.some(v=>v.id==="revive"||v.id==="maxrevive"));
 const q=fixture(),legacy=start(q,5,false);stage(legacy,4,"supply");pyramidBattleSetup(q,legacy,legacy.nodes[0].id);assert.ok(legacy.reward.shop.items.some(v=>v.id==="revive"));
 for(let seed=1;seed<=40;seed++){const a=fixture(),run=start(a,seed);win(a,run,stage(run,2,"trainer"));assert.ok(!run.reward.draftOffers.some(v=>v.item==="revive"||v.item==="maxrevive"));}
});
test("rescue and campfire revive once each across Acts even after multiple rare finds, cannot revive via item in battle, tier4 keeps earned benefits",()=>{
 const p=fixture(),r=start(p,13);r.boons=[{id:"rescue"}];r.relics=[{id:"relic-campfireToken"},{id:"relic-firstAidBadge"}];
 const rescueTarget=r.team[1];rescueTarget.hp=0;win(p,r,stage(r,10,"champion"));assert.ok(rescueTarget.hp>0);assert.equal(r.boonUses.rescueClimb,true);
 // The Campfire still applies after several previously earned revivals.
 r.supplies.revive=0;r.revivalOpportunities=4;const campfireTarget=r.team[1];campfireTarget.hp=0;
 stage(r,11,"recovery");pyramidBattleSetup(p,r,r.nodes[0].id);assert.ok(campfireTarget.hp>0);assert.equal(r.relicUses.campfireClimb,true);assert.equal(revivalOpportunityCount(r),5);
 campfireTarget.hp=0;stage(r,22,"recovery");pyramidBattleSetup(p,r,r.nodes[0].id);assert.equal(campfireTarget.hp,0);
 r.supplies.revive=1;stage(r,23,"trainer");act(p,r,"roster",{activeIds:pyramidRoster(r).filter(m=>m.hp>0).map(m=>m.id)});pyramidBattleSetup(p,r,r.nodes[0].id);assert.throws(()=>act(p,r,"item",{item:"revive",targetId:campfireTarget.id}),/Finish this battle/);
 const old=PYRAMID_STARTER_KITS[3],up=pyramidExpeditionKit(old);assert.equal(old.supplies.maxrevive,1);assert.equal(up.supplies.maxrevive,0);assert.equal(up.supplies.maxpotion,3);assert.equal(up.supplies.ultraBall,3);assert.deepEqual(up.requirements,old.requirements);
});
test("mixed synthetic full-climb revival sample: very rare opportunities without a hard cap or guaranteed shop drops",()=>{
 const counts=[0,0,0],sources={};let floors=0,shops=0;
 for(let seed=1;seed<=80;seed++){
  const p=fixture(),r=start(p,seed,true,false);
  for(let guard=0;guard<30&&p.tower.pyramid.run;guard++){
   if(r.phase==="boon")act(p,r,"boon",{boonId:r.boonOffers[(seed+r.act)%r.boonOffers.length].id});
   const choices=r.nodes;const node=choices[(seed*17+r.floor*7)%choices.length];
   if([5,12,20].includes(r.floor)){const living=pyramidRoster(r).filter(m=>m.hp>0);if(living.length>=2)living[1].hp=0;}
   win(p,r,node);floors++;
   if(node.kind==="supply"){shops++;assert.ok(!r.reward.shop.items.some(v=>v.id==="revive"));}
   finishReward(p,r,false);
   const fallen=pyramidRoster(r).find(m=>m.hp<=0);
   if(fallen&&r.supplies.revive>0)act(p,r,"item",{item:"revive",targetId:fallen.id});
   assert.ok(Number.isInteger(revivalOpportunityCount(r)));assert.ok(pyramidRoster(r).some(m=>m.hp>0));
   if(!pyramidLineupReady(r))act(p,r,"roster",{activeIds:pyramidRoster(r).filter(m=>m.hp>0).slice(0,3).map(m=>m.id)});
   act(p,r,"descend");
  }
  const opportunities=revivalOpportunityCount(r);counts[opportunities]=(counts[opportunities]||0)+1;
  for(const x of r.history||[]){if(x.text.includes("Found a rare Revive"))sources.combat=(sources.combat||0)+1;else if(x.text.includes("Revival shrine"))sources.event=(sources.event||0)+1;else if(x.text.includes("Rescue Instinct revived"))sources.boon=(sources.boon||0)+1;else if(x.text.includes("Campfire Token revived"))sources.relic=(sources.relic||0)+1;}
 }
 console.log("Revival sample",JSON.stringify({counts,mean:counts.reduce((n,c,i)=>n+(c||0)*i,0)/80,floors,shops,sources}));
 assert.equal(floors,80*30);assert.ok(counts[0]>0&&counts[1]>0&&counts[2]>0);assert.ok(counts.slice(3).reduce((n,c)=>n+(c||0),0)>0);assert.ok(counts.slice(3).reduce((n,c)=>n+(c||0),0)<8);
});

test("first wild fights played out with simple starter attacks remain fair; active singleton has an answer to wild typing",()=>{
 const report={};for(const modern of [false,true]){
  let won=0,hpLost=0,turns=0;
  for(let seed=1;seed<=120;seed++){
   const p=fixture(),r=start(p,seed,modern),setup=pyramidBattleSetup(p,r,stage(r,1,"wild").id);
   const b=new Battle({formatid:"gen4customgame",seed:[seed,2,3,4]});b.setPlayer("p1",{name:p.name,team:setup.playerTeam});b.setPlayer("p2",{name:"CPU",team:setup.opponentTeam});b.rivalsAI=setup.ai;useBasePP(b);applyPyramidConditions(b,r);
   const initial=b.p1.pokemon.reduce((n,m)=>n+m.hp,0);
   for(let guard=0;!b.ended&&guard<150;guard++){
    const req=b.p1.activeRequest;if(req?.forceSwitch){const slot=b.p1.pokemon.findIndex(m=>m.hp>0&&!m.isActive)+1;if(slot>0)b.choose("p1","switch "+slot);}
    else if(req?.active){const opts=req.active[0].moves;let i=opts.findIndex(m=>!m.disabled&&catalog.moves[m.id]?.power>0);if(i<0)i=opts.findIndex(m=>!m.disabled);b.choose("p1",i>=0?"move "+(i+1):"default");}
    advanceAI(b);
   }
   if(b.ended&&b.winner===p.name)won++;hpLost+=1-b.p1.pokemon.reduce((n,m)=>n+m.hp,0)/initial;turns+=b.turn;b.destroy();
  }
  report[modern?"opted":"legacy"]={won,meanLostMaxHp:Math.round(hpLost/120*100),meanTurns:Math.round(turns/120*10)/10};
 }
 console.log("First wild actual starter attack simulation",JSON.stringify(report));assert.ok(report.opted.won>=110);assert.ok(report.opted.meanLostMaxHp<50);
 // A lone Electric-only active teammate must not roll a Ground or Volt Absorb
 // matchup at any tested depth; no hidden reserve counts as an answer.
 for(let seed=1;seed<=40;seed++){
  const p=fixture(),r=start(p,seed);r.team=r.team.slice(0,1);r.team[0].moves=[{id:"thundershock",pp:20,maxpp:20}];r.team[0].level=15;
  const foe=pyramidBattleSetup(p,r,stage(r,6,"wild").id).foes[0],types=speciesData(foe.species).types;
  assert.equal(Dex.forGen(4).getImmunity("Electric",types),true);assert.ok(!["Volt Absorb","Motor Drive"].includes(foe.ability));
 }
});
test("Nest Sigil first throw bonus expires on a failed non-flee catch and does not reroll",()=>{
 let found=false;for(let seed=1;seed<=160&&!found;seed++){
  const p=fixture(),r=start(p,seed);r.supplies.ball=9;r.relics=[{id:"relic-nestSigil"}];win(p,r,stage(r,3,"wild"));const offer=r.reward.catch;
  if(!offer?.baseChances)continue;assert.equal(offer.chances.ball,Math.min(.95,offer.baseChances.ball+.05));const base=structuredClone(offer.baseChances);
  act(p,r,"catch");if(r.reward.catch){assert.equal(r.reward.catch.attempts,1);assert.deepEqual(r.reward.catch.chances,base);assert.equal(r.reward.catch.baseChances,undefined);found=true;}
 }
 assert.ok(found);
});
test("authenticated actual catch uses frozen recruitment level and persists full heal, PP and independent capture family",async t=>{
 const f=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p,i){
  p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.tower={bp:0,symbols:{}};p.tickets=3;
  if(i!==0)return;
  for(let seed=1;seed<=120;seed++){
   const q=structuredClone(p),r=start(q,seed);r.supplies.ball=9;win(q,r,stage(r,3,"wild"));
   if(!r.reward.catch)continue;
   const trial=structuredClone(q);act(trial,trial.tower.pyramid.run,"catch");
   if(trial.tower.pyramid.run.reward.recruit){Object.assign(p,q);return;}
  }
  throw Error("No viable capture fixture");
 }});
 const before=await f.ok("me",undefined,0),r=before.tower.pyramid.run;
 const result=await f.ok("pyramid/action",{id:r.id,revision:r.revision,expeditionVersion:1,action:"catch"},0),m=result.player.tower.pyramid.run.reward.recruit;
 assert.equal(m.level,r.reward.catch.recruitLevel);assert.equal(m.hp,m.maxhp);assert.ok(m.moves.every(v=>v.pp===v.maxpp));assert.ok(result.player.tower.pyramid.collection.some(x=>x.species===earliestPyramidSpecies(m.species)));
 const after=await f.ok("me",undefined,0);assert.deepEqual(after.tower.pyramid.run.reward.recruit,m);const stableParty=party=>party.map(({condition,...m})=>({...m,condition:Object.fromEntries(Object.entries(condition||{}).filter(([k])=>k!=="asOf"))}));assert.deepEqual(stableParty(after.party),stableParty(before.party));assert.deepEqual(after.items,before.items);assert.equal(after.money,before.money);
 const other=await f.ok("me",undefined,1);assert.equal(other.tower.pyramid.run,null);
});
