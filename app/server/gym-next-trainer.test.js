import {test} from "node:test";
import assert from "node:assert/strict";
import {Dex} from "@pkmn/sim";
import {setup} from "./test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
import {gymLeadersOf,gymTrainersAt,beginTrainerBattle,awardTrainerWin,endGymRun,trainerCard} from "../shared/trainers.js";
import {regionBadges} from "../shared/region-progress.js";
import {nextGymTrainer} from "../src/gym-next-trainer.js";
const dex=Dex.mod("gen4");
test("Gym shortcut follows every actual ordered Gym trainer, then the leader, and stops on a badge win",()=>{
 let checked=0;
 for(const region of ["kanto","johto","hoenn","sinnoh"])for(const leader of gymLeadersOf(region)){
  const {store}=setup(),p=JSON.parse(store.getItem(GUEST_KEY)).player;
  Object.assign(p,{simulated:true,currentRegion:region,regionsOpen:["johto","hoenn","sinnoh"],badges:regionBadges(region).filter(b=>b.id!==leader.badge).map(b=>b.id)});
  const steps=[...gymTrainersAt(leader.id),leader];
  for(let i=0;i<steps.length;i++){
   const current=steps[i];beginTrainerBattle(p,current.id,Date.now(),dex);
   const live={kind:"trainer",ended:false,winner:p.name,trainer:trainerCard(current.id)};
   assert.equal(nextGymTrainer(p,live),null);
   awardTrainerWin(p,{trainerId:current.id,party:current.party},[],()=>0);
   const win={...live,ended:true};
   const next=nextGymTrainer(p,win);
   if(i===steps.length-1)assert.equal(next,null,leader.id);
   else{
    assert.equal(next?.id,steps[i+1].id,leader.id);
    assert.equal(next.area,leader.area);
    assert.equal(next.label,i===steps.length-2?"Challenge Gym Leader":"Next Trainer");
    assert.equal(nextGymTrainer(p,{...win,winner:"Opponent"}),null);
    assert.equal(nextGymTrainer(p,{...win,kind:"wild"}),null);
    checked++;
   }
  }
 }
 assert.ok(checked>=32);
});
test("stale or abandoned results never start another trainer",()=>{
 const {store}=setup(),p=JSON.parse(store.getItem(GUEST_KEY)).player;
 Object.assign(p,{simulated:true,currentRegion:"kanto",badges:["boulder"]});
 const [first,second]=gymTrainersAt("cerulean-gym");
 beginTrainerBattle(p,first.id,Date.now(),dex);
 awardTrainerWin(p,{trainerId:first.id,party:first.party},[],()=>0);
 const win={kind:"trainer",ended:true,winner:p.name,trainer:trainerCard(first.id)};
 assert.equal(nextGymTrainer(p,win)?.id,second.id);
 assert.equal(nextGymTrainer(p,{...win,trainer:trainerCard(second.id)}),null);
 const stale=structuredClone(p);stale.gymRun.step++;
 assert.equal(nextGymTrainer(stale,win),null);
 endGymRun(p,"left");
 assert.equal(nextGymTrainer(p,win),null);
});
