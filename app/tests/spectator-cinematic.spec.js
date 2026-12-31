import {test,expect} from "@playwright/test";
import {Battle} from "@pkmn/sim";
import {spectatorBattle} from "../shared/spectator-battle.js";
const mon=(species,name,moves,shiny=false)=>({species,name,level:50,moves,ability:"No Ability",nature:"Hardy",gender:"M",shiny,evs:{hp:0,atk:0,def:0,spa:252,spd:0,spe:252},ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31}});
function snapshots(doubles=false){
 const b=new Battle({formatid:doubles?"gen4doublescustomgame":"gen4customgame"});
 b.setPlayer("p1",{name:"Trainer One",team:[mon("Manectric","Spark",["discharge","protect"]),...(doubles?[mon("Jolteon","Static",["thunderbolt","protect"],true)]:[])]});
 b.setPlayer("p2",{name:"Trainer Two",team:[mon("Gyarados","Gyarados",["splash","protect"],true),...(doubles?[mon("Skarmory","Skarmory",["splash","protect"])]:[])]});
 b.p1.active[0].hp=Math.floor(b.p1.active[0].maxhp*.8);
 b.p2.active.forEach(p=>p.hp=12);
 const read=()=>spectatorBattle(b,["Trainer One","Trainer Two"],{"Trainer One":"brendan","Trainer Two":"red"});
 const start=read();
 b.choose("p1",doubles?"move 1, move 1 2":"move 1");
 b.choose("p2",doubles?"move 1, move 1":"move 1");
 if(!b.ended)b.win("p1");
 return {start,end:read()};
}
for(const doubles of [false,true]){
 test(`${doubles?"doubles":"singles"} spectator stays at 1.25×, uses standard viewing without mode controls, and waits for final result`,async({page},info)=>{
  const {start,end}=snapshots(doubles);let errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.addInitScript(({start})=>{window.spectatorSnapshot=start;window.__rivalsTrace=[];localStorage.setItem("rivals.game-preferences.v1",JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true}));localStorage.setItem("rivals.spectator-mode.v1","cinematic");localStorage.setItem("rivals.appearance","dark");},{start});
  await page.goto("/tests/fixtures/spectator-cinematic.html");
  await page.getByRole("button",{name:"Watch",exact:true}).click();
  const v=page.getByRole("dialog",{name:"Watch friend battle"});
  await expect(v.getByText("1.25×",{exact:true})).toBeVisible();
  const arena=v.locator(".battle-canvas");await expect(arena).toHaveAttribute("data-playback-speed","1.25");
  await expect(arena).toHaveAttribute("data-ready","true",{timeout:20000});
  await arena.evaluate(el=>{el.dataset.testIdentity="same-arena"});
  await page.screenshot({path:info.outputPath("classic.png"),animations:"disabled",scale:"css"});
  await expect(v.getByRole("group",{name:"Spectator viewing mode"})).toHaveCount(0);
  await expect(v.getByRole("button",{name:"Cinematic",exact:true})).toHaveCount(0);
  await expect(v.getByLabel("Switch spectator viewpoint")).toBeVisible();
  await expect(v.locator(".film-stage")).toHaveCount(0);
  await expect.poll(()=>page.evaluate(()=>localStorage.getItem("rivals.spectator-mode.v1"))).toBeNull();
  // Changing the viewer's preference during playback must not speed it up.
  await page.evaluate(()=>{localStorage.setItem("rivals.game-preferences.v1",JSON.stringify({battleSpeed:.5,textSpeed:"instant"}));window.dispatchEvent(new Event("rivals:preferences"))});
  await expect(arena).toHaveAttribute("data-playback-speed","1.25");
  await expect(arena).toHaveAttribute("data-test-identity","same-arena");
  await page.setViewportSize({width:852,height:393});
  await expect(v.getByLabel("Switch spectator viewpoint")).toBeVisible();
  await page.screenshot({path:info.outputPath("standard-landscape.png"),animations:"disabled",scale:"css"});
  await page.setViewportSize({width:393,height:852});
  await v.getByRole("button",{name:"Watch from Trainer Two's side"}).click();
  await expect(v.getByRole("button",{name:"Watch from Trainer Two's side"})).toHaveAttribute("aria-pressed","true");
  await expect(arena).toHaveAttribute("data-ready","true",{timeout:20000});
  await page.waitForTimeout(300);
  await page.evaluate(end=>{window.__rivalsTrace.length=0;window.spectatorSnapshot=end},end);
  await expect(v.getByText("Playing final turn",{exact:true})).toBeVisible({timeout:7000});
  await expect(v.getByLabel("Battle result")).toHaveCount(0);
  await page.waitForTimeout(300);
  await page.screenshot({path:info.outputPath("action.png"),scale:"css"});
  await expect(v.getByLabel("Battle result")).toBeVisible({timeout:45000});
  await expect(v.getByLabel("Battle result").getByRole("heading",{name:"Trainer One",exact:true})).toBeVisible();
  if(doubles){
    const trace=await page.evaluate(()=>window.__rivalsTrace);
    expect(trace.filter(e=>e.kind==="anim"&&e.move==="Discharge")).toHaveLength(1);
    expect(trace.filter(e=>e.kind==="shown"&&/used Discharge!/.test(e.text))).toHaveLength(1);
    expect(trace.filter(e=>e.kind==="spread-impact"&&e.move==="Discharge").length).toBeGreaterThan(0);
  }

  await page.screenshot({path:info.outputPath("winner.png"),animations:"disabled",scale:"css"});
  await v.getByRole("button",{name:"Final battlefield"}).click();
  await expect(v.getByLabel("Live battlefield")).toBeVisible();
  await v.getByRole("button",{name:"View result"}).click();await expect(v.getByLabel("Battle result")).toBeVisible();
  await v.getByRole("button",{name:"Done",exact:true}).click();await expect(v).toHaveCount(0);
  expect(errors).toEqual([]);
 });
}
test("completed draw reveals no winner",async({page})=>{
 const {end}=snapshots();end.winner=null;end.presentation.winner=null;
 await page.addInitScript(end=>{window.spectatorSnapshot=end;localStorage.setItem("rivals.spectator-mode.v1","classic")},end);
 await page.goto("/tests/fixtures/spectator-cinematic.html");await page.getByRole("button",{name:"Watch",exact:true}).click();
 const result=page.getByLabel("Battle result");await expect(result.getByRole("heading",{name:"Draw"})).toBeVisible({timeout:20000});await expect(result.getByText("Neither trainer won.")).toBeVisible();
});

test("Friends Watch offers only shared existing groups, sends in chosen group, and Back preserves playback",async({page},info)=>{
 const {start}=snapshots();
 await page.addInitScript(start=>{
   window.spectatorSnapshot=start;
   window.spectatorChatGroups=[
     {id:"test-common1",name:"Frontier crew",members:["Viewer","Trainer One","Trainer Two"]},
     {id:"test-common2",name:"Battle club",members:["Viewer","Trainer One","Trainer Two","Extra"]},
     {id:"not-common1",name:"Private chat",members:["Viewer","Trainer One"]},
     {id:"not-common2",name:"Not a member",members:["Trainer One","Trainer Two"]},
   ];
   window.spectatorChatMessages=[{id:1,sender:"Trainer One",text:"Great battle!",sentAt:Date.now()-10000}];
 },start);
 await page.goto("/tests/fixtures/spectator-cinematic.html");
 await page.getByRole("button",{name:"Watch",exact:true}).click();
 let spectator=page.getByRole("dialog",{name:"Watch friend battle"});
 await expect(spectator.locator(".battle-canvas")).toHaveAttribute("data-ready","true",{timeout:20000});
 await spectator.locator(".battle-canvas").evaluate(el=>el.dataset.testIdentity="same-spectator");
 await spectator.getByRole("button",{name:"Message shared group"}).click();
 await expect(spectator.getByRole("button",{name:"Frontier crew",exact:true})).toBeVisible();
 await expect(spectator.getByRole("button",{name:"Battle club",exact:true})).toBeVisible();
 await expect(spectator.getByText("Private chat")).toHaveCount(0);
 await expect(spectator.getByText("Not a member")).toHaveCount(0);
 await spectator.getByRole("button",{name:"Frontier crew",exact:true}).click();
 const messages=page.getByRole("dialog",{name:"Messages",exact:true});
 await expect(messages.locator(".message-direct-recipient")).toHaveText("Frontier crew");
 await expect(messages.getByText("Great battle!",{exact:true})).toBeVisible();
 await expect(messages.getByRole("button",{name:"Back to conversations"})).toHaveCount(0);
 await expect(messages.getByRole("button",{name:"Conversation options"})).toHaveCount(0);
 await messages.getByRole("textbox",{name:"Message",exact:true}).fill("Go trainers!");
 await messages.getByRole("button",{name:"Send",exact:true}).click();
 await expect(messages.getByText("Go trainers!",{exact:true})).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>window.spectatorChatRequests.find(r=>r.path==="groups/send")?.payload?.group)).toBe("test-common1");
 await page.screenshot({path:info.outputPath("spectator-chat.png"),animations:"disabled",scale:"css"});
 await messages.getByRole("button",{name:"Back",exact:true}).click();
 await expect(messages).toHaveCount(0);
 spectator=page.getByRole("dialog",{name:"Watch friend battle"});
 await expect(spectator.locator(".battle-canvas")).toHaveAttribute("data-test-identity","same-spectator");
 await expect(spectator.locator(".battle-canvas")).toHaveAttribute("data-playback-speed","1.25");
 await expect(spectator.getByRole("button",{name:"Message shared group"})).toBeFocused();
 await page.evaluate(()=>window.spectatorChatGroups=[]);
 await spectator.getByRole("button",{name:"Message shared group"}).click();
 await expect(spectator.getByText("No existing group includes you and both trainers.")).toBeVisible();
 await expect(spectator.getByRole("button",{name:"Frontier crew",exact:true})).toHaveCount(0);
 await spectator.getByRole("button",{name:"Close",exact:true}).click();
 await spectator.getByRole("button",{name:"Close spectator view"}).click();
 await expect(spectator).toHaveCount(0);
});
