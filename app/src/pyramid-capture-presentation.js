import {pyramidBallOptions,pyramidBallCount,PYRAMID_ENVIRONMENT} from "../shared/battle-pyramid.js";

// Never change the authoritative tower battle kind or enable ordinary wild
// controls/Bag. Only the visuals use the natural wild entrance and audio.
export function pyramidStageBattle(battle,run){
  if(battle?.tower?.facility!=="pyramid")return battle;
  const wild=run?.selected?.kind==="wild"||battle.tower.result?.summary?.kind==="wild"||battle.opponent?.trainer==="Wild Pokémon";
  if(!wild)return battle;
  return {...battle,kind:"wild",pyramidWild:true,pyramidCapture:!!(battle.ended&&run?.phase==="reward"&&run.reward?.catch&&pyramidBallCount(run)>0)};
}
export function restoredPyramidCapture(run,trainer){
  const scene=run?.reward?.captureScene;
  if(run?.phase!=="reward"||!scene?.self||!scene?.opponent)return null;
  return {...scene,kind:"tower",pyramidRestored:true,format:"singles",environment:PYRAMID_ENVIRONMENT,side:"p1",turn:2,events:[],ended:true,winner:trainer,
    tower:{facility:"pyramid",runId:run.id,revision:run.revision,battle:run.floor,room:run.room,result:{won:true,cleared:run.cleared,summary:run.reward.summary,rewardEligible:run.rewardEligible}}};
}
export function pyramidCaptureAnimation(run,ball,trainer){
  const choice=ball===undefined?pyramidBallOptions(run)[0]:pyramidBallOptions(run).find(b=>b.id===ball);
  if(!choice||!run?.reward?.catch)return null;
  let resolveOutcome,finishVisual;
  const outcome=new Promise(resolve=>{resolveOutcome=resolve;});
  const visual=new Promise(resolve=>{finishVisual=resolve;});
  // The effect uses the exact selected run ball art, and only reveals the
  // server result after the existing throw/absorb/shake sequence.
  window.dispatchEvent(new CustomEvent("rivals:throw-ball",{detail:{
    ball:choice.ball,trainer,species:run.reward.catch.species,outcome,complete:finishVisual,pyramid:true
  }}));
  const timer=setTimeout(finishVisual,15000);
  return {async finish(result){resolveOutcome(result);await visual;clearTimeout(timer);}};
}
