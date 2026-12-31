import {auditPyramidSpacing} from "./support/pyramid-spacing-audit.js";
import {hubOf,clickPyramidHubAction} from "./support/pyramid-hub.js";
import {test,expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
const originalPhoto=(page,key)=>process.env.PYRAMID_QA&&page.screenshot({path:`${process.env.PYRAMID_QA}/${key}.png`,scale:"css",animations:"disabled"});
const photo=async(page,key)=>{await auditPyramidSpacing(page,key);return originalPhoto(page,key);};
const mons=[
 {id:"ri",species:"Riolu",level:14,hp:31,maxhp:40,nature:"Hardy",ability:"Steadfast",abilityOptions:["Steadfast","Inner Focus"],stats:{hp:40,atk:28,def:19,spa:18,spd:19,spe:25},moves:[{id:"quickattack",pp:19,maxpp:30},{id:"counter",pp:0,maxpp:20},{id:"forcepalm",pp:9,maxpp:10}],item:"blackbelt"},
 {id:"gi",species:"Gible",level:14,hp:0,maxhp:49,nature:"Adamant",ability:"Sand Veil",abilityOptions:["Sand Veil"],stats:{hp:49,atk:30,def:22,spa:15,spd:22,spe:19},moves:[{id:"tackle",pp:24,maxpp:35}],item:null},
 {id:"ro",species:"Rotom",level:14,hp:37,maxhp:38,nature:"Timid",ability:"Levitate",abilityOptions:["Levitate"],stats:{hp:38,atk:18,def:22,spa:30,spd:22,spe:32},moves:[{id:"astonish",pp:15,maxpp:15},{id:"thunderwave",pp:14,maxpp:20}],item:null}];
test("Run-only details, explicit lead choice, trait item selections, repeated capture and recruit",async({page})=>{
 test.setTimeout(90000);
 const {store}=setup(),p=JSON.parse(store.getItem(GUEST_KEY)).player;
 Object.assign(p,{simulated:false,pyramidVersion:1,simRegionLock:false,currentRegion:"sinnoh",regionsOpen:["johto","hoenn","sinnoh"],regionChampions:["kanto","johto","hoenn","sinnoh"],tickets:7});
 p.trainerBattles.rival.done=["champion","champion-johto","champion-hoenn","champion-sinnoh"];
 const state={id:"qa-run-new",revision:7,floor:3,room:1,cleared:2,phase:"reward",selected:{kind:"wild"},team:structuredClone(mons),nodes:[],reward:{items:[],moves:[],evolutions:[],catch:{species:"Mareep",level:14,chance:.48,attempts:0,fleeChance:.15},catchOutcome:null},supplies:{potion:2,ether:1,revive:1,antidote:1,ball:3,evolutionToken:0,natureMint:1,abilityPill:1},bankedBP:0,unbankedBP:4,history:[]};
 p.tower={bp:76,best:2,symbols:{silver:true},run:null,pyramid:{unlocked:true,best:2,freeToday:false,run:state}};
 const actions=[];
 await page.route("**/api/**",async route=>{
 const req=route.request(),path=new URL(req.url()).pathname.slice(5),body=req.method()==="POST"?req.postDataJSON():null;
 if(path==="me")return route.fulfill({json:p});
 if(path==="battle")return route.fulfill({json:null});
 if(path==="pyramid")return route.fulfill({json:{player:p,battle:null}});
 if(path==="pyramid/action"){
  expect(body.id).toBe(state.id);expect(body.revision).toBe(state.revision);state.revision++;actions.push(body);
  if(body.action==="item"){
   const m=state.team.find(m=>m.id===body.targetId);
   if(body.item==="natureMint"){expect(body.nature).toBe("Jolly");m.nature=body.nature;m.stats={...m.stats,spa:16,spe:27};state.supplies.natureMint--;}
   else if(body.item==="abilityPill"){expect(body.ability).toBe("Inner Focus");m.ability=body.ability;state.supplies.abilityPill--;}
  }else if(body.action==="catch"){
   state.supplies.ball--;
   if(state.reward.catch.attempts===0){state.reward.catch.attempts++;state.reward.catch.fleeChance=.3;state.reward.catchOutcome="failed";state.history.push({floor:3,room:1,text:"Mareep broke free and stayed nearby."});}
   else{state.reward.catch=null;state.reward.catchOutcome="caught";state.reward.recruit={id:"ma",species:"Mareep",level:14,hp:23,maxhp:46,nature:"Hardy",ability:"Static",abilityOptions:["Static"],stats:{hp:46,atk:18,def:18,spa:25,spd:21,spe:16},moves:[{id:"tackle",pp:12,maxpp:35}],item:null};}
  }else if(body.action==="recruit"){state.team=state.team.map(m=>m.id===body.targetId?state.reward.recruit:m);state.reward.recruit=null;}
  return route.fulfill({json:{player:p,battle:null}});
 }
 return route.fulfill({json:({rooms:[],friends:{friends:[],incoming:[],outgoing:[]},alerts:{requests:[],challenges:[]}})[path]??[]});
 });
 await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});await page.setViewportSize({width:393,height:852});
 await page.addInitScript(({id})=>{Object.assign(localStorage,{"rivals.token":"pyramid-synthetic-details","rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"0","rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","oak-lab"])});localStorage.setItem("rivals.welcome.v1:"+id,"1");},{id:p.trainerId||p.name});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto("/",{waitUntil:"domcontentloaded"});await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();await page.getByRole("button",{name:"Explore the Frontier"}).click();
 const tile=page.getByRole("region",{name:"Battle Pyramid",exact:true});await tile.getByRole("button").click();await clickPyramidHubAction(page);
 await page.locator(".pyramid-page").evaluate(el=>el.scrollIntoView({block:"start"}));
 await expect(page.locator(".pyramid-recruit-odds")).toContainText("15%");await photo(page,"04-first-catch");
 await page.getByRole("button",{name:"Throw Poké Ball",exact:true}).click();await expect(page.getByRole("button",{name:"Throw again"})).toBeEnabled();await expect(page.locator(".pyramid-recruit-odds")).toContainText("30%");await expect(page.locator(".pyramid-recruit-odds")).toContainText("48%");await expect(page.getByRole("region",{name:"Recruit defeated wild Pokémon"})).toContainText("Broke free!");await photo(page,"05-retry");
 await page.getByRole("button",{name:"Throw again"}).click();await expect(page.getByRole("region",{name:"Caught wild Pokémon"})).toBeVisible();await photo(page,"06-caught");
 await page.getByRole("button",{name:/Replace Rotom/}).click();await page.getByRole("button",{name:"Continue to Pyramid"}).click();
 const team=page.getByRole("region",{name:"Expedition team"});await expect(team).toBeVisible();
 await expect(team.getByRole("button",{name:"Riolu is lead"})).toHaveAttribute("aria-pressed","true");await team.getByRole("button",{name:"Set Mareep as lead"}).click();await expect(team.getByRole("button",{name:"Mareep is lead"})).toHaveAttribute("aria-pressed","true");
 await team.getByRole("button",{name:"Select Gible for items"}).click();await team.getByRole("button",{name:/View Gible/}).click();let dialog=page.getByRole("dialog",{name:/Gible · Pyramid Pokémon/});
 await expect(dialog).toContainText("0/49 HP");await dialog.getByRole("button",{name:/Choose ability:/}).click();const gibleAbility=page.getByRole("dialog",{name:"Ability",exact:true});await expect(gibleAbility.getByRole("button",{name:"Use Ability Pill"})).toBeDisabled();await gibleAbility.getByRole("button",{name:"Cancel",exact:true}).click();await dialog.getByRole("button",{name:"Close Pokémon details"}).click();
 await team.getByRole("button",{name:"Select Riolu for items"}).click();await team.getByRole("button",{name:/View Riolu/}).click();dialog=page.getByRole("dialog",{name:/Riolu · Pyramid Pokémon/});
 await expect(dialog).toContainText("19/30 PP");await expect(dialog).toContainText("0/20 PP");await expect(dialog).toContainText("Hardy");await expect(dialog).toContainText("Steadfast");await expect(dialog).toContainText("Black Belt");await photo(page,"01-details");
 await page.setViewportSize({width:852,height:393});await photo(page,"01b-details-landscape");await page.setViewportSize({width:393,height:852});
 await dialog.getByRole("button",{name:/Choose nature:/}).click();const natureDialog=page.getByRole("dialog",{name:"Nature",exact:true});await natureDialog.getByRole("button",{name:/^Jolly/}).click();await photo(page,"02-nature-mint");await natureDialog.getByRole("button",{name:"Use Nature Mint"}).click();
 await expect(dialog).toContainText("Jolly");await expect(dialog.getByRole("button",{name:/Mint ×0/})).toHaveCount(0);await expect(dialog.locator(".pyramid-familiar-stats")).toContainText("27");
 await dialog.getByRole("button",{name:/Choose ability:/}).click();const abilityDialog=page.getByRole("dialog",{name:"Ability",exact:true});await abilityDialog.getByRole("button",{name:/^Inner Focus/}).click();await photo(page,"03-ability-pill");await abilityDialog.getByRole("button",{name:"Use Ability Pill"}).click();
 await expect(dialog).toContainText("Inner Focus");await expect(dialog.getByRole("button",{name:/Pill ×0/})).toHaveCount(0);
 await dialog.getByRole("button",{name:"Close Pokémon details"}).click();await expect(team.getByRole("button",{name:"Mareep is lead"})).toHaveAttribute("aria-pressed","true");
 await expect(team).toContainText("Mareep");expect(actions.filter(a=>a.action==="catch")).toHaveLength(2);expect(actions.filter(a=>a.action==="item")).toHaveLength(2);expect(errors).toEqual([]);
 // Explicit terminal states from server, no fabricated rethrow or lost ball.
 for(const outcome of ["fled","exhausted","left"]){state.reward.catch=null;state.reward.catchOutcome=outcome;await page.reload();if(!(await page.locator(".pyramid-page").isVisible())){await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();await page.getByRole("button",{name:"Explore the Frontier"}).click();await tile.getByRole("button").click();await clickPyramidHubAction(page);}
 await expect(page.locator(".pyramid-page .pyramid-recruit-outcome")).toHaveCount(0);await expect(page.getByRole("button",{name:/Throw.*Poké Ball/})).toHaveCount(0);if(outcome!=="left")await photo(page,"07-"+outcome);}
});
