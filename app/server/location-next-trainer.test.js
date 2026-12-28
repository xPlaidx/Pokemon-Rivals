import {test} from "node:test";
import assert from "node:assert/strict";
import {setup,oldBadges} from "./test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
import {trainerCard,trainersAt,trainerList,leagueStepsOf,gymTrainersAt,beginTrainerBattle,awardTrainerWin} from "../shared/trainers.js";
import {regionBadges} from "../shared/region-progress.js";
import {nextLocationTrainer} from "../src/gym-next-trainer.js";
import {Dex} from "@pkmn/sim";
const dex=Dex.mod("gen4");
const now=Date.now(), day=24*60*60*1000;
const fixture=()=>{
 const {store}=setup(),p=JSON.parse(store.getItem(GUEST_KEY)).player;
 Object.assign(p,{currentRegion:"kanto",regionsOpen:["johto","hoenn","sinnoh"],badges:[...new Set([...oldBadges,...regionBadges("hoenn").map(x=>x.id),...regionBadges("sinnoh").map(x=>x.id)])],regionChampions:[]});
 p.trainerBattles.rival.done=[];
 return p;
};
const win=(p,id)=>({kind:"trainer",ended:true,winner:p.name,trainer:trainerCard(id)});
test("all four regions follow each remaining location trainer, never a different location",()=>{
 for(const location of ["route-3","johto-route-30","hoenn-route-102","sinnoh-route-202"]){
  const p=fixture(), trainers=trainersAt(location);
  assert.ok(trainers.length>1,location);
  for(let i=0;i<trainers.length;i++){
   const current=trainers[i];
   beginTrainerBattle(p,current.id,now,dex);
   awardTrainerWin(p,{trainerId:current.id,party:current.party},[],()=>0,now);
   const result=win(p,current.id);
   const next=nextLocationTrainer(p,result,now);
   if(i===trainers.length-1)assert.equal(next,null,location);
   else assert.deepEqual([next.id,next.area,next.label],[trainers[i+1].id,location,"Next Trainer"]);
   assert.equal(nextLocationTrainer(p,{...result,ended:false},now),null);
   assert.equal(nextLocationTrainer(p,{...result,winner:"Opponent"},now),null);
   assert.equal(nextLocationTrainer(p,{...result,kind:"wild"},now),null);
  }
 }
});
test("skip cooldowns, prioritize new trainers, show and respect rematch ticket cost",()=>{
 const p=fixture(),[first,second,third,...rest]=trainersAt("route-3");
 p.trainerBattles.trainers[first.id]={wins:1,lastWin:now};
 p.trainerBattles.trainers[second.id]={wins:1,lastWin:now-day};
 for(const t of rest)p.trainerBattles.trainers[t.id]={wins:1,lastWin:now};
 const result=win(p,first.id);
 assert.equal(nextLocationTrainer(p,result,now)?.id,third.id);
 p.trainerBattles.trainers[third.id]={wins:1,lastWin:now};
 assert.equal(nextLocationTrainer(p,result,now)?.id,second.id);
 assert.equal(nextLocationTrainer(p,result,now)?.label,"Next Trainer · 1 ticket");
 p.tickets=0;
 assert.equal(nextLocationTrainer(p,result,now),null);
 p.simulated=true;
 assert.equal(nextLocationTrainer(p,result,now),null);
});
test("active League run follows authoritative next step and never restarts completed League",()=>{
 const p=fixture(),steps=leagueStepsOf("kanto");
 p.simulated=true;
 p.leagueRun={active:true,region:"kanto",step:1};
 const result=win(p,steps[0].id);
 assert.equal(nextLocationTrainer(p,result,now)?.id,steps[1].id);
 p.leagueRun.step=steps.length-1;
 assert.equal(nextLocationTrainer(p,win(p,steps.at(-2).id),now)?.label,"Challenge Champion");
 p.leagueRun.active=false;
 assert.equal(nextLocationTrainer(p,win(p,steps.at(-1).id),now),null);
});
test("Gym sequencing remains unchanged and unfinished Gym run prevents unrelated prompts",()=>{
 const p=fixture();p.simulated=true;p.badges=["boulder"];
 const [first,second]=gymTrainersAt("cerulean-gym");
 beginTrainerBattle(p,first.id,now,dex);
 awardTrainerWin(p,{trainerId:first.id,party:first.party},[],()=>0,now);
 assert.equal(nextLocationTrainer(p,win(p,first.id),now)?.id,second.id);
 assert.equal(nextLocationTrainer(p,win(p,trainersAt("route-3")[0].id),now),null);
 assert.equal(nextLocationTrainer(p,{...win(p,first.id),trainer:{id:"regional-event"}},now),null);
});
test("a won regional trainer visitor uses its authoritative receipt location",()=>{
 const p=fixture();
 p.regionalActivities={"kanto:trainer-convention":{id:"event-qa",kind:"trainer-convention",status:"won",areaId:"route-3"}};
 const battle={kind:"trainer",ended:true,winner:p.name,trainer:{id:"event-qa"}};
 assert.equal(nextLocationTrainer(p,battle,now)?.id,trainersAt("route-3")[0].id);
 p.regionalActivities["kanto:trainer-convention"].status="entered";
 assert.equal(nextLocationTrainer(p,battle,now),null);
});
