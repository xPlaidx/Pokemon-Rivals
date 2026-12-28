import {test,expect} from "@playwright/test";
import showdown from "pokemon-showdown";
import {snapshot} from "../shared/battle.js";
import {createFfaBattle,ffaSnapshot,foeTargets,commitFfa} from "../shared/ffa.js";

const mon=(species,moves)=>({species,name:species,rivalsId:species,moves,level:50});
function battlePair(format){
  const scyther=mon("Scyther",["falseswipe"]),snorlax=mon("Snorlax",["sleeptalk"]);
  const splash=mon("Magikarp",["splash"]);
  let b,view,turn;
  if(format==="ffa"){
    b=createFfaBattle([{name:"A",team:[scyther]},{name:"B",team:[snorlax]},{name:"C",team:[splash]}],{seed:[1,2,3,4]});
    view=()=>ffaSnapshot(b,"p1");
    turn=()=>{b.p1.choose("move 1 "+foeTargets(b,"p1").find(x=>x.side==="p2").loc);b.p2.choose("move 1");b.p3.choose("move 1");commitFfa(b);};
  }else{
    b=new showdown.Battle({formatid:format==="doubles"?"gen4doublescustomgame":"gen4customgame",seed:[1,2,3,4]});
    b.setPlayer("p1",{name:"A",team:format==="doubles"?[scyther,splash]:[scyther]});
    b.setPlayer("p2",{name:"B",team:format==="doubles"?[snorlax,mon("Feebas",["splash"])]:[snorlax]});
    view=()=>snapshot(b,"p1");
    turn=()=>b.makeChoices(format==="doubles"?"move 1 1, move 1":"move 1", format==="doubles"?"move 1, move 1":"move 1");
  }
  const initial=view(), last=initial.events.at(-1)?.id??-1;
  turn();
  const next=view();
  b.destroy();
  const environment={background:"tall-grass"};
  return {initial:{...initial,kind:"practice",environment,events:[]},next:{...next,kind:"practice",environment,events:next.events.filter(e=>e.id>last)}};
}
for(const format of ["singles","doubles","ffa"]){
  test(`${format} displays a False Swipe hit before the separate failed Sleep Talk attempt`,async({page})=>{
    const {initial,next}=battlePair(format);
    expect(next.events.some(e=>e.kind==="move"&&e.move==="Sleep Talk"&&e.still)).toBeTruthy();
    await page.goto("/tests/fixtures/battle-failure.html");
    await page.waitForFunction(()=>!!window.mountBattle);
    await page.evaluate(initial=>window.mountBattle(initial),initial);
    await expect(page.locator(".battle-canvas")).toHaveAttribute("data-ready","true",{timeout:15000});
    await page.evaluate(next=>{window.__rivalsTrace.length=0;window.playTurn(next)},next);
    await expect.poll(()=>page.evaluate(()=>window.__rivalsTrace.some(e=>e.kind==="typed"&&e.text==="But it failed!")),{timeout:25000}).toBe(true);
    await page.screenshot({path:test.info().outputPath(format+"-failed-attempt.png")});
    await expect(page.locator("main")).toHaveAttribute("data-presenting","false",{timeout:25000});
    const trace=await page.evaluate(()=>window.__rivalsTrace);
    const hit=trace.findIndex(e=>e.kind==="hit"),attempt=trace.findIndex(e=>e.kind==="typed"&&/sleep talk/i.test(e.text)),failure=trace.findIndex(e=>e.kind==="typed"&&e.text==="But it failed!");
    expect(hit).toBeGreaterThanOrEqual(0);expect(attempt).toBeGreaterThan(hit);expect(failure).toBeGreaterThan(attempt);
    expect(trace.find(e=>e.kind==="anim"&&/false swipe/i.test(e.move))).toMatchObject({damage:true,miss:false});
    expect(trace.some(e=>e.kind==="anim"&&/sleep talk/i.test(e.move))).toBe(false);
    expect(trace.filter(e=>e.kind==="typed"&&e.text==="But it failed!")).toHaveLength(1);
  });
}
