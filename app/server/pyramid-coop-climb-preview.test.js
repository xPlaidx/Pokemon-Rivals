import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {Battle} from "@pkmn/sim";
import {armQuads,chooseQuadsAction,chooseQuadsSendOut} from "../shared/quads.js";
import {gameDay} from "../shared/reset-clock.js";
import {createPyramidCoopPreview} from "./pyramid-coop-preview.js";
const full={bestFloor:30,runs:30,damage:3000,supportMoves:150};
const starterMoves={Charmander:["flamethrower","slash","ember","firefang"],Squirtle:["aquatail","waterpulse","bite","watergun"],Bulbasaur:["seedbomb","razorleaf","vinewhip","tackle"]};
const lateMoves={Mewtwo:["psychic","aurasphere","confusion","swift"],Lapras:["icebeam","waterpulse","bodyslam","watergun"],Aerodactyl:["rockslide","wingattack","crunch","thunderfang"]};
const make=(name,friend,moves)=>({name,friends:[friend],regionChampions:["sinnoh"],tower:{bp:30,pyramid:{best:30,collection:Object.fromEntries(Object.entries(moves).map(([s,startingLoadout])=>[s,{...full,startingLoadout}]))}},tickets:5,party:[]});
function climb(seed,moves=starterMoves,{accountMode=false,quitAfter=0,verifyCapture=false}={}){
 const a=make("Alpha","Beta",moves),b=make("Beta","Alpha",moves),players={Alpha:a,Beta:b};
 const db=new DatabaseSync(":memory:"),at=Date.UTC(2027,0,2,18);
 if(accountMode){
   for(const p of [a,b]){
     p.trainerId="identity-"+p.name;p.tower.pyramid.run={id:"solo-"+p.name,phase:"route"};p.pyramidPrivate={seed:987};p.money=456;
   }
   a.tower.daily={day:gameDay(at),bp:118};b.tower.pyramid.dailyEntry={day:gameDay(at)};
   db.exec("CREATE TABLE users(name TEXT PRIMARY KEY,data TEXT NOT NULL)");
   for(const p of [a,b])db.prepare("INSERT INTO users VALUES(?,?)").run(p.name,JSON.stringify(p));
 }
 const before=structuredClone(players),readAccount=name=>JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get(name).data);
 const writeAccount=p=>db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(p),p.name);
 const opts={seedGenerator:()=>seed,now:()=>at,...(accountMode?{readAccount,writeAccount}:{})};
 try{
 let svc=createPyramidCoopPreview(db,n=>players[n],opts);
 const id=svc.action(a,{action:"invite",friend:"Beta"}).id;
 const act=(p,action,extra={})=>svc.action(p,{id,action,...extra});
 const inspect=()=>JSON.parse(db.prepare(`SELECT payload FROM pyramid_coop_${accountMode?"account_":""}preview WHERE id=?`).get(id).payload);
 const personal=(p,choice)=>act(p,"personal",{personalRevision:svc.get(p).personalRevision,choice});
 const both=[a,b];act(b,"accept");
 for(const p of both)act(p,"roster",{species:p===a?Object.keys(moves):[...Object.keys(moves).slice(1),Object.keys(moves)[0]]});
 for(let floor=1;floor<=30;floor++){
  if([1,11,21].includes(floor)){
   for(const p of both){
    const boon=svc.get(p).boonOffers.find(o=>/HP|heal|recover|Potion/i.test(o.description))||svc.get(p).boonOffers[0];
    act(p,"boon",{boonId:boon.id});
   }
   if(accountMode&&floor===1){
     assert.equal(readAccount(a.name).tickets,before.Alpha.tickets-1);
     assert.equal(readAccount(b.name).tickets,before.Beta.tickets);
     assert.equal(readAccount(a.name).tower.pyramid.dailyEntry.day,gameDay(at));
     assert.equal(svc.get(a).rewardEligible,true);assert.equal(svc.get(b).rewardEligible,false);
   }
  }
  if(verifyCapture&&floor===1){
    // Disposable setup fixture represents previously acquired held items and
    // balls. The fight, throw, collection unlock and replacement below use
    // real authoritative settlement; no catch outcome or win is injected.
    const r=inspect();
    for(const p of both){
      r.rosters[p.name].run.heldStash.silkscarf=1;
      r.rosters[p.name].run.supplies.ultraBall=3;
    }
    db.prepare("UPDATE pyramid_coop_account_preview SET payload=? WHERE id=?").run(JSON.stringify(r),id);
    for(const p of both)personal(p,{action:"heldEquip",item:"silkscarf",targetId:svc.get(p).ownTeam[0].id});
  }
  const route=svc.get(a).route;
  const node=route.find(n=>n.kind==="recovery")||route.find(n=>n.kind==="supply"&&both.some(p=>svc.get(p).money>180&&(svc.get(p).supplies.potion||0)<2))||route.find(n=>n.kind==="wild")||route.find(n=>n.kind==="event")||route.find(n=>n.kind==="supply")||route.find(n=>n.kind==="daycare")||route.find(n=>n.kind==="trainer")||route[0];
  for(const p of both)act(p,"route",{nodeId:node.id});
  for(let i=0;i<250&&inspect().phase==="battle";i++){
   const battle=armQuads(Battle.fromJSON(inspect().battleData));
   try{
    for(const [p,side] of [[a,"p1"],[b,"p3"]]){
      if(inspect().phase!=="battle")break;
      const req=battle[side].activeRequest;if(!req||req.wait||battle[side].choice.actions.length||!battle[side].pokemonLeft)continue;
      const choice=req.forceSwitch?.some(Boolean)?`switch ${chooseQuadsSendOut(battle,side)}`:chooseQuadsAction(battle,side);
      if(choice)act(p,"move",{choice,choiceVersion:battle.rivalsQuads.commits});
    }
   }finally{battle.destroy();}
  }
  if(inspect().phase!=="reward")return {floor:floor-1,phase:inspect().phase,reason:"battle lost"};
  for(const p of both){
   let r=svc.get(p);
   if(verifyCapture&&floor===1){
      assert.ok(r.reward.catch,"Fixture must choose a genuine wild encounter");
      let attempt=0;
      while(r.reward.catch&&r.supplies.ultraBall&&attempt++<3){personal(p,{action:"catch",ball:"ultraBall"});r=svc.get(p);}
      assert.ok(r.reward.recruit,"Deterministic real throw must catch");
      const unlocked=r.reward.collectionUnlock.species;
      assert.ok(readAccount(p.name).tower.pyramid.collection[unlocked]);
      const prior=inspect().rosters[p.name].run;assert.equal(prior.team.length+prior.reserve.length,3);
      assert.throws(()=>personal(p,{action:"recruit"}),/Replace a personal team member/);
      assert.deepEqual(inspect().rosters[p.name].run,prior);
      if(p===a){
        personal(p,{action:"skipCatch"});
        assert.ok(readAccount(p.name).tower.pyramid.collection[unlocked]);
        assert.ok(svc.get(p).ownTeam.some(m=>m.item==="silkscarf"));
      }else{
        const target=r.ownTeam.find(m=>m.item==="silkscarf");assert.ok(target);
        personal(p,{action:"recruit",targetId:target.id});
        assert.equal(svc.get(p).ownTeam.length,3);
        assert.equal(svc.get(p).personalRun.heldStash.silkscarf,1);
        assert.ok(readAccount(p.name).tower.pyramid.collection[unlocked]);
        assert.ok(!svc.get(p).ownTeam.some(m=>m.id===target.id));
      }
      r=svc.get(p);
   }else if(r.reward.draftPending)personal(p,{action:"skipCatch"});
   r=svc.get(p);
   if(r.reward.draftOffers?.length){
    const o=r.reward.draftOffers.find(x=>x.kind==="heal")||r.reward.draftOffers.find(x=>x.kind==="growth")||r.reward.draftOffers.find(x=>x.kind==="supply"&&(r.supplies[x.item]||0)+x.quantity<=9)||r.reward.draftOffers.find(x=>x.kind==="money");
    let claimed=false;
    if(o){try{personal(p,{action:"draft",offerId:o.id,targetId:o.targetId||o.targets?.[0]?.id||o.targets?.[0]});claimed=true;}catch{}}
    if(!claimed)personal(p,{action:"skipDraft"});
   }
   r=svc.get(p);
   if(r.reward.relicOffers?.length)personal(p,{action:"relic",relicId:r.reward.relicOffers[0].id});
   r=svc.get(p);
   if(r.reward.daycare&&!r.reward.daycare.claimed&&!r.reward.daycare.skipped){
    const heal=r.reward.daycare.heal?.[0];
    if(heal)personal(p,{action:"daycare",kind:"heal",targetId:heal.id});else personal(p,{action:"skipDaycare"});
   }
   r=svc.get(p);
   for(const o of r.reward.evolutionMoveOffers||[])personal(p,{action:"skipEvolutionMove",offerId:o.id,targetId:o.targetId});
   r=svc.get(p);
   for(const m of r.ownTeam){
    const supply=svc.get(p).supplies;
    if(m.hp===0&&supply.revive)personal(p,{action:"item",item:"revive",targetId:m.id});
    else if(m.hp>0&&m.hp<m.maxhp*.65&&supply.potion)personal(p,{action:"item",item:"potion",targetId:m.id});
    if(m.hp>0&&supply.ether){const move=m.moves.find(x=>x.pp<4&&x.maxpp-x.pp>=8);if(move)personal(p,{action:"item",item:"ether",targetId:m.id,move:move.id});}
   }
   r=svc.get(p);if(!r.ownTeam.some(m=>m.hp>0)&&floor<30)return {floor,phase:"reward",reason:"personal team exhausted"};
   if(r.reward.shop){for(const item of r.reward.shop.items.filter(x=>["potion","ether"].includes(x.id))){
     const cur=svc.get(p);if(cur.money>=item.price&&item.stock>0&&(cur.supplies[item.id]||0)<3)personal(p,{action:"buy",item:item.id});
   }}
   r=svc.get(p);
   if(floor<30)personal(p,{action:"roster",activeIds:r.ownTeam.filter(m=>m.hp>0).sort((a,b)=>b.hp/b.maxhp-a.hp/a.maxhp).map(m=>m.id)});
   r=svc.get(p);
   assert.equal(inspect().rosters[p.name].run.cleared,floor);
   if(floor===10||floor===20)assert.equal(inspect().rosters[p.name].run.clearedAct,floor/10);
   act(p,"ready",{personalRevision:r.personalRevision});
   svc=createPyramidCoopPreview(db,n=>players[n],opts);
  }
  assert.deepEqual(players,before);
  if(accountMode){
    for(const p of both){
      const actual=readAccount(p.name),old=before[p.name];
      assert.deepEqual(actual.tower.pyramid.run,old.tower.pyramid.run);
      assert.deepEqual(actual.pyramidPrivate,old.pyramidPrivate);
      assert.equal(actual.money,old.money);
      assert.deepEqual(actual.party,old.party);
      assert.equal(actual.tickets,old.tickets-(p===a?1:0));
    }
    if(floor===1){
      // Concurrent independent preference and progress write is preserved.
      const fresh=readAccount(a.name),row=fresh.tower.pyramid.collection[Object.keys(moves)[0]];
      row.nickname="Still current";row.startingLoadoutRevision=87;row.damage+=17;writeAccount(fresh);
    }
    if(floor>=3){assert.equal(readAccount(a.name).tower.daily.bp,120);assert.equal(readAccount(b.name).tower.daily,undefined);}
    if(quitAfter===floor){
      // At floor 4 after readiness the next room is unopened. A deliberate
      // unilateral exit must preserve reserved BP and forfeit at-risk.
      const reserved=svc.get(a).bpSecured,atRisk=svc.get(a).bpAtRisk;
      assert.equal(reserved,2);
      // Near-cap eligible player has no paid remainder but can have at-risk.
      assert.ok(atRisk>0);
      assert.throws(()=>act(a,"quit"),/Confirm/);
      assert.equal(act(a,"quit",{confirm:true}).phase,"result");
      svc=createPyramidCoopPreview(db,n=>players[n],opts);
      assert.throws(()=>act(a,"quit",{confirm:true}),/No active/);
      assert.equal(readAccount(a.name).tower.bp,before.Alpha.tower.bp+reserved);
      assert.equal(readAccount(b.name).tower.bp,before.Beta.tower.bp);
      assert.equal(svc.get(a).lastRun.forfeitedBP,atRisk);
      assert.equal(svc.get(b).lastRun.reason,"abandoned");
      assert.equal(readAccount(a.name).tower.pyramid.coopRecords.completed,1);
      return {floor,phase:"result",reason:"quit"};
    }
  }
  if(verifyCapture&&floor===1){act(a,"quit",{confirm:true});return {floor,phase:"result",reason:"captures verified"};}
  if(floor<30)assert.equal(svc.get(a).floor,floor+1);
 }
 assert.equal(svc.get(a).phase,"result");assert.equal(svc.get(a).lastRun.reason,"victory");assert.equal(svc.get(b).lastRun.cleared,30);
 if(accountMode){
   const aa=readAccount(a.name),bb=readAccount(b.name);
   assert.equal(aa.tower.bp,before.Alpha.tower.bp+2);assert.equal(bb.tower.bp,before.Beta.tower.bp);
   assert.equal(aa.tower.pyramid.coopRecords.best,30);assert.equal(bb.tower.pyramid.coopRecords.victories,1);
   assert.equal(aa.tower.pyramid.best,before.Alpha.tower.pyramid.best);assert.deepEqual(aa.tower.pyramid.ascensions,before.Alpha.tower.pyramid.ascensions);assert.equal(aa.tower.pyramid.relicQualifiedClimbs,31);
   assert.equal(aa.tower.pyramid.collection[Object.keys(moves)[0]].nickname,"Still current");
   assert.equal(aa.tower.pyramid.collection[Object.keys(moves)[0]].startingLoadoutRevision,87);
 }
 return {floor:30,phase:"result",reason:"victory"};
 }finally{db.close();}
}
test("a canonical persisted co-op climb crosses Act I boundary via actual encounters and choices",()=>{
 const seed=Number(process.env.COOP_CLIMB_TEST_SEED||1337);
 const result=climb(seed);console.log("co-op climb",seed,result);assert.ok(result.floor>=10);
});

test("late-game mastered collection can complete the real 30-floor shared route",()=>{
 const seed=Number(process.env.COOP_CLIMB_FULL_SEED||2);const result=climb(seed,lateMoves);console.log("co-op full climb",seed,result);assert.equal(result.floor,30);
});

test("disposable persisted account mode completes all 30 floors, shares cap and entry and preserves solo profile",()=>{const r=climb(2,lateMoves,{accountMode:true});console.log("account summit",r);assert.equal(r.floor,30);});
test("either trainer can explicitly quit, settle both accounts exactly once and forfeit at-risk BP",()=>{const r=climb(1337,lateMoves,{accountMode:true,quitAfter:4});assert.equal(r.reason,"quit");});

test("co-op full roster catches permanently unlock even on decline and preserve old held item when replacing",()=>{const r=climb(Number(process.env.COOP_CAPTURE_SEED||2),lateMoves,{accountMode:true,verifyCapture:true});assert.equal(r.reason,"captures verified");});
