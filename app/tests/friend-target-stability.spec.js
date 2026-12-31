import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { mkdirSync } from "node:fs";
const move = {id:"tackle",move:"Tackle",pp:35,maxpp:35,target:"normal"};
const mon = (id,species,trainer)=>({id,species,name:species,hp:100,maxhp:100,level:50,trainer,fainted:false});
const nav = page=>page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles(,|$)/});
const target = (page,species)=>page.locator(".target-button").filter({hasText:species});
for (const format of ["singles","doubles","ffa","quads"]) test(`actual friend ${format} player controls keep target identity stable through room polls`,async ({page})=>{
  const {store}=setup();
  const p=JSON.parse(store.getItem(GUEST_KEY)).player;
  Object.assign(p,{name:"Trainer",currentRegion:"kanto",regionChampions:[],regionsOpen:[],encounter:null});
  p.trainerBattles.rival.done=[];
  const mine=[mon("a","Pikachu",p.name),mon("b","Bulbasaur",p.name),mon("c","Squirtle",p.name)];
  const first=mon("x","Geodude","Friend");
  const second=mon("y","Pidgey","Rival");
  const other=mon("z","Charmander","Partner");
  const multi=["ffa","quads"].includes(format);
  const battle={format,side:"p1",turn:6,choiceVersion:"decision-a",events:[],party:mine,self:mine[0],opponent:first,
    selfActive:mine.slice(0,2),opponentActive:[first,second],selfBalls:["ok","ok","ok"],opponentBalls:["ok","ok","ok"],
    request:{active:Array.from({length:format==="doubles"?2:1},()=>({moves:[move]})), side:{pokemon:mine.map((m,i)=>({ident:"p1: "+m.name,details:m.species+", L50",condition:"100/100",active:i<(format==="doubles"?2:1)}))}}};
  const seats=[{side:"p1",trainer:p.name,self:true,active:mine[0],balls:["ok"],team:"mine"},
    {side:"p2",trainer:"Friend",active:first,balls:["ok"],team:"foe"},
    {side:"p3",trainer:format==="quads"?"Partner":"Rival",active:format==="quads"?other:second,balls:["ok"],...(format==="quads"?{ally:true,team:"mine"}:{})},
    ...(format==="quads"?[{side:"p4",trainer:"Rival",active:second,balls:["ok"],team:"foe"}]:[])];
  if(multi)Object.assign(battle,{seats,foes:[{side:format==="quads"?"p4":"p3",loc:1,name:"Rival"},{side:"p2",loc:2,name:"Friend"}],allies:format==="quads"?[{side:"p3",loc:-2,name:"Partner"}]:[]});
  const room={id:"target-fixture",started:true,host:p.name,guest:"Friend",names:seats.map(s=>s.trainer),battle,style:format,...(multi?{ffa:true}:{}),...(format==="quads"?{quads:true}:{} )};
  let submitted=[],polls=0;
  await page.emulateMedia({reducedMotion:"reduce",colorScheme:"dark"});
  await page.addInitScript(()=>{localStorage.setItem("rivals.token","target-fixture");localStorage.setItem("rivals.token.server","");localStorage.setItem("rivals.whats-changed.v1","999.9.9");localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","journal","research","friends"]));});
  await page.route("**/api/**",route=>{
    const endpoint=new URL(route.request().url()).pathname.split("/").at(-1);
    if(endpoint==="move"){submitted.push(route.request().postDataJSON());battle.waiting=true;return route.fulfill({json:room});}
    if(endpoint==="rooms"){polls++;return route.fulfill({json:[room]});}
    const responses={me:p,battle:null,friends:{friends:[],incoming:[],outgoing:[]}};return route.fulfill({body:JSON.stringify(Object.hasOwn(responses,endpoint)?responses[endpoint]:[]),contentType:"application/json"});
  });
  await page.goto("/");await expect(page.locator(".opening-animation")).toHaveCount(0);
  await nav(page).click();
  const tackle=()=>page.locator(".battle-controls .move-grid button").filter({hasText:"Tackle"}).first();
  await expect(tackle()).toBeEnabled({timeout:15000});
  if(format==="singles"){
    await tackle().click();
    await expect.poll(()=>submitted.length).toBe(1);
    expect(submitted[0]).toEqual({choice:"move 1",choiceVersion:"decision-a"});
    return;
  }
  await tackle().click();
  await expect(target(page,"Geodude")).toBeVisible();
  const left=await target(page,"Geodude").boundingBox(),right=await target(page,"Pidgey").boundingBox();
  expect(left.x).toBeLessThan(right.x);
  const prev=polls;
  if(multi){battle.foes.reverse();battle.seats.reverse();battle.seats[0].ready=true;}
  else battle.opponentActive[0].hp=80;
  await expect.poll(()=>polls).toBeGreaterThan(prev);
  await expect(target(page,"Geodude")).toBeVisible();
  const updated=await target(page,"Pidgey").boundingBox();
  expect(updated.x).toBeCloseTo(right.x,1);
  expect(updated.y).toBeCloseTo(right.y,1);
  // Hold a finger/mouse down on the old target while an authoritative
  // replacement arrives. Releasing cannot submit a move to the replacement.
  await page.mouse.move(left.x+left.width/2,left.y+left.height/2);await page.mouse.down();
  battle.choiceVersion="decision-b";
  const replacement=mon("w","Eevee","Friend");
  if(multi)battle.seats.find(s=>s.side==="p2").active=replacement;
  else battle.opponentActive[0]=replacement;
  await expect(tackle()).toBeVisible({timeout:8000});
  await page.mouse.up();await page.waitForTimeout(200);
  expect(submitted).toEqual([]);
  await tackle().click();
  await expect(target(page,"Eevee")).toBeVisible();
  expect((await target(page,"Pidgey").boundingBox()).x).toBeCloseTo(right.x,1);
  mkdirSync("../qa",{recursive:true});
  await page.screenshot({path:`../qa/${format}-targets.png`,animations:"disabled"});
  if(format!=="ffa"){
    // An unavailable left foe leaves a blank, not a shifted right target.
    battle.choiceVersion="decision-c";
    if(format==="quads"){battle.seats.find(s=>s.side==="p2").active=null;battle.foes=battle.foes.filter(f=>f.side!=="p2");}
    else battle.opponentActive[0]={...replacement,hp:0,fainted:true};
    await expect(tackle()).toBeVisible({timeout:8000});
    await tackle().click();
    await expect(target(page,"Pidgey")).toBeVisible();
    expect((await target(page,"Pidgey").boundingBox()).x).toBeCloseTo(right.x,1);
    await expect(target(page,"Eevee")).toHaveCount(0);
    battle.choiceVersion="decision-b-restored";
    if(format==="quads"){battle.seats.find(s=>s.side==="p2").active=replacement;battle.foes.push({side:"p2",loc:2,name:"Friend"});}
    else battle.opponentActive[0]=replacement;
    await expect(tackle()).toBeVisible({timeout:8000});
    await tackle().click();
    await expect(target(page,"Eevee")).toBeVisible();
  }
  await target(page,"Pidgey").click();
  if(format==="doubles"){
    await tackle().click();
    await target(page,"Eevee").click();
  }
  await expect.poll(()=>submitted.length).toBe(1);
  expect(submitted[0]).toEqual({choice:format==="doubles"?"move 1 2, move 1 1":"move 1 1",choiceVersion:format==="ffa"?"decision-b":"decision-b-restored"});
});
