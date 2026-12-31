import {test,expect} from "@playwright/test";
import {Battle} from "@pkmn/sim";
import {spectatorBattle} from "../shared/spectator-battle.js";

const mon=(species,name,moves)=>({species,name,level:50,moves,ability:"No Ability",nature:"Hardy",gender:"M",evs:{hp:0,atk:0,def:0,spa:252,spd:0,spe:252},ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31}});
function snapshots(doubles){
 const b=new Battle({formatid:doubles?"gen4doublescustomgame":"gen4customgame"});
 b.setPlayer("p1",{name:"Trainer One",team:[mon("Manectric","Spark",["discharge","protect"]),...(doubles?[mon("Jolteon","Static",["thunderbolt","protect"])]:[])]});
 b.setPlayer("p2",{name:"Trainer Two",team:[mon("Gyarados","Gyarados",["splash","protect"]),...(doubles?[mon("Skarmory","Skarmory",["splash","protect"])]:[])]});
 const snap=()=>spectatorBattle(b,["Trainer One","Trainer Two"],{"Trainer One":"brendan","Trainer Two":"red"});
 const start=snap();b.win("p1");return {start,end:snap()};
}
const layouts=[
 {name:"portrait",width:393,height:852,left:0,right:0,top:59,bottom:34,notch:""},
 {name:"landscape-left-island",width:852,height:393,left:59,right:0,top:0,bottom:21,notch:"left"},
 {name:"landscape-right-island",width:852,height:393,left:0,right:59,top:0,bottom:21,notch:"right"},
 {name:"short-landscape",width:667,height:375,left:44,right:0,top:0,bottom:21,notch:"left"},
];
async function setLayout(page,layout){
 await page.setViewportSize({width:layout.width,height:layout.height});
 // Simulate the same resolved variables Atlas gets from iOS env() + notch-side.js.
 await page.evaluate(l=>{const r=document.documentElement;if(l.notch)r.dataset.notch=l.notch;else delete r.dataset.notch;
   for(const [key,value] of [["--sai-l",l.left],["--sai-r",l.right],["--safe-top",l.top],["--safe-bottom",l.bottom]])r.style.setProperty(key,value+"px");
 },layout);
}
function assertInside(rect,l){
 expect(rect).not.toBeNull();
 expect(rect.x).toBeGreaterThanOrEqual(l.left-1);
 expect(rect.y).toBeGreaterThanOrEqual(l.top-1);
 expect(rect.x+rect.width).toBeLessThanOrEqual(l.width-l.right+1);
 expect(rect.y+rect.height).toBeLessThanOrEqual(l.height-l.bottom+1);
}
for(const doubles of [false,true])test(`${doubles?"doubles":"singles"} Watch scene, dialogue and touch targets stay in safe bounds across both rotations`,async({page},info)=>{
 const {start,end}=snapshots(doubles),errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.addInitScript(start=>{window.spectatorSnapshot=start;localStorage.setItem("rivals.game-preferences.v1",JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true}));},start);
 await page.goto("/tests/fixtures/spectator-cinematic.html");
 await setLayout(page,layouts[0]);
 await page.getByRole("button",{name:"Watch",exact:true}).click();
 const v=page.getByRole("dialog",{name:"Watch friend battle"}),arena=v.locator(".battle-canvas");
 await expect(arena).toHaveAttribute("data-ready","true",{timeout:20000});
 await arena.evaluate(el=>el.dataset.testIdentity="same");
 for(const layout of layouts){
  await setLayout(page,layout);
  await expect.poll(async()=>{
    let box=await v.locator(".cartridge-viewport").boundingBox();
    return box.y+box.height;
  }).toBeLessThanOrEqual(layout.height-layout.bottom+1);
  assertInside(await v.locator(".cartridge-viewport").boundingBox(),layout);
  assertInside(await v.locator(".battle-message").boundingBox(),layout);
  assertInside(await v.locator(".spectator-header h2").boundingBox(),layout);
  assertInside(await v.getByRole("button",{name:"Close spectator view"}).boundingBox(),layout);
  assertInside(await v.getByRole("button",{name:"Message shared group"}).boundingBox(),layout);
  assertInside(await v.getByLabel("Switch spectator viewpoint").boundingBox(),layout);
  expect(await v.evaluate(el=>({horizontal:el.scrollWidth>el.clientWidth+1,vertical:el.scrollHeight>el.clientHeight+1}))).toEqual({horizontal:false,vertical:false});
  await expect(arena).toHaveAttribute("data-test-identity","same");
  await expect(arena).toHaveAttribute("data-playback-speed","1.25");
  await expect(v.getByRole("button",{name:"Cinematic",exact:true})).toHaveCount(0);
  await page.screenshot({path:info.outputPath(layout.name+".png"),animations:"disabled",scale:"css"});
 }
 await page.evaluate(end=>window.spectatorSnapshot=end,end);
 await expect(v.getByLabel("Battle result")).toBeVisible({timeout:30000});
 const final=layouts[2];await setLayout(page,final);
 assertInside(await v.getByRole("button",{name:"Close spectator view"}).boundingBox(),final);
 await v.getByRole("button",{name:"Final battlefield"}).scrollIntoViewIfNeeded();
 await v.getByRole("button",{name:"Final battlefield"}).click();
 await expect(v.getByLabel("Live battlefield")).toBeVisible();
 assertInside(await v.locator(".cartridge-viewport").boundingBox(),final);
 await v.getByRole("button",{name:"View result"}).click();
 await v.getByRole("button",{name:"Done",exact:true}).click();
 await expect(v).toHaveCount(0);expect(errors).toEqual([]);
});
