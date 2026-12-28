import {expect,test} from "@playwright/test";
import showdown from "pokemon-showdown";
import {snapshot} from "../shared/battle.js";
import {createFfaBattle,ffaSnapshot,foeTargets,commitFfa} from "../shared/ffa.js";
const mon=(species,moves)=>({species,name:species,rivalsId:species,moves,level:50});
const environment={background:"tall-grass"};
const env=s=>({...s,kind:"practice",environment});
function turns(format,move,foeMove="splash",count=2){
 const a=mon("Mew",[move,"splash"]),b=mon("Snorlax",[foeMove]),c=mon("Magikarp",["splash"]);
 let battle,view,choose;
 if(format==="ffa"){
  battle=createFfaBattle([{name:"A",team:[a]},{name:"B",team:[b]},{name:"C",team:[c]}],{seed:[1,2,3,4]});
  view=()=>ffaSnapshot(battle,"p1");
  choose=(n)=>{battle.p1.choose("move "+(move==="futuresight"&&n>0?"2":move==="dig"&&n>0?"1":"1 "+foeTargets(battle,"p1").find(x=>x.side==="p2").loc));battle.p2.choose("move 1");battle.p3.choose("move 1");commitFfa(battle)};
 }else{
  battle=new showdown.Battle({formatid:format==="doubles"?"gen4doublescustomgame":"gen4customgame",seed:[1,2,3,4]});
  battle.setPlayer("p1",{name:"A",team:format==="doubles"?[a,c]:[a]});
  battle.setPlayer("p2",{name:"B",team:format==="doubles"?[b,mon("Feebas",["splash"])]:[b]});
  view=()=>snapshot(battle,"p1");
  choose=n=>{const m=move==="futuresight"&&n>0?"2":"1";battle.makeChoices(format==="doubles"?`move ${m}${move==="dig"&&n>0?"":" 1"}, move 1`:`move ${m}`,format==="doubles"?"move 1, move 1":"move 1")};
 }
 const start=env(view()); let last=start.events.at(-1)?.id??-1;start.events=[];
 const next=[];
 for(let n=0;n<count;n++){
  choose(n);
  const s=env(view());s.events=s.events.filter(e=>e.id>last);last=s.events.at(-1)?.id??last;next.push(s);
 }
 battle.destroy();return {start,next};
}
async function mount(page,start){
 await page.goto("/tests/fixtures/battle-failure.html");
 await page.waitForFunction(()=>!!window.mountBattle);
 await page.evaluate(s=>window.mountBattle(s),start);
 await expect(page.locator(".battle-canvas")).toHaveAttribute("data-ready","true",{timeout:15000});
 await expect(page.locator("main")).toHaveAttribute("data-presenting","false",{timeout:15000});
}
async function play(page,next,move,preparing){
 await page.evaluate(s=>{window.__rivalsTrace.length=0;window.playTurn(s)},next);
 await expect.poll(()=>page.evaluate(({move,preparing})=>window.__rivalsTrace.some(e=>e.kind==="anim"&&e.move===move&&e.preparing===preparing),{move,preparing}),{timeout:15000}).toBe(true);
 await expect(page.locator("main")).toHaveAttribute("data-presenting","false",{timeout:20000});
 return page.evaluate(()=>window.__rivalsTrace);
}
for(const format of ["singles","doubles","ffa"]){
 test(`${format}: Dig charge and release animate separately`,async({page})=>{
  const {start,next}=turns(format,"dig");await mount(page,start);
  const first=await play(page,next[0],"Dig",true);
  expect(first.some(e=>e.kind==="hit")).toBe(false);
  await page.screenshot({path:test.info().outputPath(format+"-dig-charged.png")});
  const second=await play(page,next[1],"Dig",false);
  expect(second.some(e=>e.kind==="hit")).toBe(true);
 });
}
test("singles: Future Sight's delayed hit is shown on the victim instead of Splash",async({page})=>{
 const {start,next}=turns("singles","futuresight","splash",3);await mount(page,start);
 await play(page,next[0],"Future Sight",false);await play(page,next[1],"Splash",false);
 const events=await play(page,next[2],"Future Sight",false);
 expect(events.some(e=>e.kind==="typed"&&/took the.*FUTURE SIGHT/is.test(e.text))).toBe(true);
 expect(events.some(e=>e.kind==="hit")).toBe(true);
});
test("singles: Bide release animates after storing energy",async({page})=>{
 const {start,next}=turns("singles","bide","tackle",3);await mount(page,start);
 await play(page,next[0],"Bide",true);await play(page,next[1],"Tackle",false);
 const events=await play(page,next[2],"Bide",false);
 expect(events.some(e=>e.kind==="typed"&&/unleashed.*BIDE/is.test(e.text))).toBe(true);
 expect(events.some(e=>e.kind==="hit"&&e.side==="opponent")).toBe(true);
});
