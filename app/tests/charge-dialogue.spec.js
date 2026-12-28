import {test,expect} from "@playwright/test";
import showdown from "pokemon-showdown";
import {snapshot} from "../shared/battle.js";
import {createFfaBattle,ffaSnapshot,foeTargets,commitFfa} from "../shared/ffa.js";
const mon=(species,name,moves)=>({species,name,rivalsId:name,moves,level:50});
function fixture(format){
 const player=mon("Shuckle","Shield",["splash"]),enemy=mon("Venusaur","Venusaur",["solarbeam"]),ally=mon("Magikarp","Buddy",["splash"]);
 let b,view,choose;
 if(format==="ffa"){
   b=createFfaBattle([{name:"A",team:[player]},{name:"B",team:[enemy]},{name:"C",team:[ally]}],{seed:[1,2,3,4]});
   view=()=>ffaSnapshot(b,"p1");
   choose=n=>{b.p1.choose("move 1");b.p2.choose(n?"move 1":"move 1 "+foeTargets(b,"p2").find(x=>x.side==="p1").loc);b.p3.choose("move 1");commitFfa(b);};
 }else{
   b=new showdown.Battle({formatid:format==="doubles"?"gen4doublescustomgame":"gen4customgame",seed:[1,2,3,4]});
   b.setPlayer("p1",{name:"A",team:format==="doubles"?[player,ally]:[player]});
   b.setPlayer("p2",{name:"B",team:format==="doubles"?[enemy,mon("Feebas","Fish",["splash"])]:[enemy]});
   view=()=>snapshot(b,"p1");
   choose=n=>b.makeChoices(format==="doubles"?"move 1, move 1":"move 1",format==="doubles"?(n?"move 1, move 1":"move 1 1, move 1"):"move 1");
 }
 const env=s=>({...s,kind:"practice",environment:{background:"tall-grass"}});
 const initial=env(view());let last=initial.events.at(-1)?.id??-1;initial.events=[];
 const next=[];
 for(let n=0;n<2;n++){choose(n);const s=env(view());s.events=s.events.filter(e=>e.id>last);last=s.events.at(-1)?.id??last;next.push(s);}
 b.destroy();return {initial,next};
}
for(const format of ["singles","doubles","ffa"]){
 test(`${format}: opponent shows the sunlight cue before any Solar Beam hit`,async({page})=>{
  const {initial,next}=fixture(format);
  await page.goto("/tests/fixtures/battle-failure.html");
  await page.waitForFunction(()=>!!window.mountBattle);
  if(process.env.RIVALS_CHARGE_PREVIEW && format==="singles")await page.evaluate(()=>localStorage.setItem("rivals.game-preferences.v1",JSON.stringify({textSpeed:"instant",battleSpeed:.5})));
  await page.evaluate(initial=>window.mountBattle(initial),initial);
  await expect(page.locator(".battle-canvas")).toHaveAttribute("data-ready","true",{timeout:15000});
  await expect(page.locator("main")).toHaveAttribute("data-presenting","false",{timeout:15000});
  await page.evaluate(next=>{window.__rivalsTrace.length=0;window.playTurn(next)},next[0]);
  await expect.poll(()=>page.evaluate(()=>window.__rivalsTrace.some(e=>e.kind==="typed"&&/VENUSAUR absorbed sunlight!/i.test(e.text))),{timeout:25000}).toBe(true);
  if(process.env.RIVALS_CHARGE_PREVIEW && format==="singles") {
    await expect(page.locator(".battle-message [role=status]")).toHaveText(/VENUSAUR absorbed sunlight!/i);
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await page.locator(".battle-stage").screenshot({path:process.env.RIVALS_CHARGE_PREVIEW+"/Solar Beam charge.png"});
  }
  await expect(page.locator("main")).toHaveAttribute("data-presenting","false",{timeout:25000});
  const first=await page.evaluate(()=>window.__rivalsTrace);
  expect(first.some(e=>e.kind==="anim"&&e.move==="Solar Beam"&&e.preparing)).toBe(true);
  expect(first.some(e=>e.kind==="hit")).toBe(false);
  expect(first.filter(e=>e.kind==="typed"&&/VENUSAUR absorbed sunlight!/i.test(e.text))).toHaveLength(1);
  await page.evaluate(next=>{window.__rivalsTrace.length=0;window.playTurn(next)},next[1]);
  await expect.poll(()=>page.evaluate(()=>window.__rivalsTrace.some(e=>e.kind==="anim"&&e.move==="Solar Beam"&&!e.preparing)),{timeout:25000}).toBe(true);
  await expect(page.locator("main")).toHaveAttribute("data-presenting","false",{timeout:25000});
  const second=await page.evaluate(()=>window.__rivalsTrace);
  expect(second.some(e=>e.kind==="hit")).toBe(true);
  expect(second.some(e=>e.kind==="typed"&&/absorbed sunlight/i.test(e.text))).toBe(false);
 });
}
