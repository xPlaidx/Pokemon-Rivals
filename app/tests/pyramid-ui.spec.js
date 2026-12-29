import {test,expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
const photo=(page,key)=>process.env.PYRAMID_QA&&page.screenshot({path:`${process.env.PYRAMID_QA}/${key}.png`,scale:"css",animations:"disabled"});
const nodes=[{id:"wild",kind:"wild",label:"Wild Pokémon",description:"Battle · chance to recruit"},{id:"trainer",kind:"trainer",label:"Trainer",description:"Known battle"},{id:"elite",kind:"elite",label:"Elite trainer",description:"Harder · premium loot"}];
const mk=(id,species,level,moves)=>({id,species,level,hp:20,maxhp:24,moves:moves.map(id=>({id,pp:15,maxpp:15})),item:null});
test("Pyramid authoritative renderer contract: starter roster, route, wild recruitment, optional growth, held item, checkpoint and extraction",async({page})=>{
 test.setTimeout(90000);
 const {store}=setup(),p=JSON.parse(store.getItem(GUEST_KEY)).player;
 Object.assign(p,{simulated:false,pyramidVersion:1,simRegionLock:false,currentRegion:"sinnoh",regionsOpen:["johto","hoenn","sinnoh"],regionChampions:["kanto","johto","hoenn","sinnoh"],tickets:7});
 p.trainerBattles.rival.done=["champion"];
 const names=["Lucario","Garchomp","Rotom","Starmie","Togekiss","Snorlax"];
 p.party.forEach((c,i)=>Object.assign(c,{species:names[i],nickname:null,level:65,heldItem:null}));
 p.tower={bp:76,best:35,symbols:{silver:true},run:null,pyramid:{unlocked:true,best:0,freeToday:true,run:null}};
 const actions=[];
 let state=null;
 const change=(patch)=>{state={...state,...patch,revision:state.revision+1};p.tower.pyramid.run=state};
 await page.route("**/api/**",async route=>{
 const req=route.request(),path=new URL(req.url()).pathname.slice(5),body=req.method()==="POST"?req.postDataJSON():null;
 if(path==="me")return route.fulfill({json:p});
 if(path==="battle")return route.fulfill({json:null});
 if(path==="pyramid/start"){
  expect(body.ids).toEqual(p.party.slice(0,3).map(m=>m.id));expect(body.builds).toEqual({});
  state={id:"qa-run",revision:1,floor:1,room:1,cleared:0,phase:"route",team:[mk("ri","Riolu",5,["quickattack","endure","foresight"]),mk("gi","Gible",5,["tackle","sandattack"]),mk("ro","Rotom",5,["astonish","thunderwave","thundershock","confuseray"])],nodes,reward:null,supplies:{potion:2,ether:1,revive:1,antidote:1,ball:2,evolutionToken:0},bankedBP:0,unbankedBP:0,history:[]};
  p.tower.pyramid.run=state;return route.fulfill({json:{player:p,battle:null}});
 }
 if(path==="pyramid")return route.fulfill({json:{player:p,battle:null}});
 if(path==="pyramid/action"){
  expect(body.id).toBe(state.id);expect(body.revision).toBe(state.revision);actions.push(body.action);
  if(body.action==="choose"){
   if(body.nodeId==="wild")change({phase:"reward",reward:{items:[],moves:[],evolutions:[],catch:{species:"Mareep",level:5,chance:.7}}});
   else if(body.nodeId==="supply")change({phase:"reward",supplies:{...state.supplies,ball:3},reward:{items:["oranberry","silkscarf"],moves:[],evolutions:[]},history:["Found a Poké Ball in the supply cache."]});
   else change({phase:"reward",cleared:1,unbankedBP:2,team:state.team.map(m=>({...m,level:10,maxhp:33,hp:29})),reward:{items:["blackbelt","magnet"],moves:[{id:"ri",move:"counter"},{id:"gi",move:"dragonrage"}],evolutions:[]}});
  } else if(body.action==="catch")change({supplies:{...state.supplies,ball:state.supplies.ball-1},reward:{...state.reward,catch:null,recruit:mk("ma","Mareep",5,["tackle","growl"]) }});
  else if(body.action==="recruit")change({team:state.team.map(m=>m.id===body.targetId?state.reward.recruit:m),reward:{...state.reward,recruit:null}});
  else if(body.action==="descend")change({phase:"route",room:state.room+1,reward:null,nodes:state.room===1?[{id:"event",kind:"event",label:"Unknown room",description:"Risk or reward"},{id:"elite",kind:"elite",label:"Elite trainer",description:"Harder · premium loot"},{id:"supply",kind:"supply",label:"Supply room",description:"Find run supplies"}]:[{id:"guardian",kind:"guardian",label:"Guardian",description:"Required battle"}]});
  else if(body.action==="loot")change({reward:{...state.reward,items:[]},team:state.team.map(m=>m.id===body.targetId?{...m,item:body.item}:m)});
  else if(body.action==="learn")change({reward:{...state.reward,moves:state.reward.moves.filter(m=>m.id!==body.targetId||m.move!==body.move)},team:state.team.map(m=>m.id===body.targetId?{...m,moves:[...m.moves,{id:body.move,pp:15,maxpp:15}]}:m)});
  else if(body.action==="extract"){p.tower.pyramid.lastRun={id:state.id,cleared:state.cleared,bankedBP:2,reason:"extracted"};p.tower.pyramid.run=null;p.tower.bp+=2;}
  return route.fulfill({json:{player:p,battle:null}});
 }
 return route.fulfill({json:({rooms:[],friends:{friends:[],incoming:[],outgoing:[]},alerts:{requests:[],challenges:[]}})[path]??[]});
 });
 await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.addInitScript(({id})=>{Object.assign(localStorage,{"rivals.token":"pyramid-synthetic","rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"0","rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","oak-lab"])});localStorage.setItem("rivals.welcome.v1:"+id,"1");},{id:p.trainerId||p.name});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.locator(".region-unlock-backdrop").getByRole("button",{name:"Later",exact:true}),b=>b.click({timeout:2000}).catch(()=>{}),{noWaitAfter:true});
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.goto("/",{waitUntil:"domcontentloaded"});console.log("Navigated",await page.title());await page.waitForTimeout(1000);await photo(page,"00-start");await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();await page.getByRole("button",{name:"Explore the Frontier"}).click();
 const tile=page.getByRole("region",{name:"Battle Pyramid",exact:true});await expect(tile).toBeVisible();await tile.scrollIntoViewIfNeeded();await photo(page,"01-tile");
 await tile.getByRole("button").click();const picker=page.getByRole("dialog",{name:"Enter the Battle Pyramid"});
 for(const n of names.slice(0,3))await picker.getByRole("button",{name:new RegExp("^"+n+", level")}).click();
 await expect(picker.getByRole("button",{name:"Enter Pyramid · Free run"})).toBeEnabled();await photo(page,"02-picker");await picker.getByRole("button",{name:"Enter Pyramid · Free run"}).click();
 const route=page.getByRole("region",{name:"Choose your next room"});await expect(route).toBeVisible();await expect(page.getByRole("region",{name:"Expedition team"})).toContainText("Riolu");await photo(page,"03-map");
 await page.setViewportSize({width:852,height:393});await photo(page,"03b-map-landscape");await page.setViewportSize({width:393,height:852});
 await route.getByRole("button",{name:/Wild Pokémon/}).click();await expect(page.getByRole("button",{name:"Throw Poké Ball"})).toBeEnabled();await photo(page,"04-catch");
 await page.getByRole("button",{name:"Throw Poké Ball"}).click();await expect(page.getByRole("heading",{name:"Swap a team member"})).toBeVisible();await photo(page,"05-swap");
 await page.getByRole("button",{name:/Replace Rotom/}).click();await expect(page.getByRole("region",{name:"Expedition team"})).toContainText("Mareep");
 await page.getByRole("button",{name:"Continue to Room 2"}).click();
 await expect(route.getByRole("button",{name:/Elite trainer/})).toBeVisible();await photo(page,"06-event-elite");
 await route.getByRole("button",{name:/Supply room/}).click();await page.getByRole("button",{name:/Oran Berry/}).click();await page.getByRole("button",{name:"Equip Oran Berry"}).click();await page.getByRole("button",{name:"Continue to Room 3"}).click();await route.getByRole("button",{name:/Guardian/}).click();
 await expect(page.getByRole("heading",{name:"Grow your team"})).toBeVisible();await page.getByRole("button",{name:/Counter/}).click();await photo(page,"07-growth");
 await page.getByRole("button",{name:"Learn in empty slot"}).click();
 await page.getByRole("button",{name:/Black Belt/}).click();await photo(page,"08-held-item");await page.getByRole("button",{name:"Equip Black Belt"}).click();
 await page.getByRole("button",{name:"Save & pause"}).click();await expect(tile).toContainText("Resume");await tile.getByRole("button").click();
 await page.getByRole("button",{name:/Extract · \+2 BP/}).click();await page.getByRole("button",{name:"Extract",exact:true}).click();
 await expect(page.getByRole("region",{name:"Pyramid expedition result"})).toContainText("+2 BP earned");await photo(page,"09-result");
 expect(actions).toContain("recruit");expect(actions).toContain("learn");expect(actions).toContain("extract");expect(errors).toEqual([]);
});
