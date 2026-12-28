import {test,expect} from "@playwright/test";
import {Battle} from "@pkmn/sim";
import {spectatorBattle} from "../shared/spectator-battle.js";
const mon=(species,name,moves,shiny=false)=>({species,name,level:50,moves,ability:"No Ability",nature:"Hardy",gender:"M",shiny,evs:{hp:0,atk:252,def:0,spa:252,spd:0,spe:252},ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31}});
function snapshots(){
 const b=new Battle({formatid:"gen4doublescustomgame",seed:[9,20,15,37]});
 b.setPlayer("p1",{name:"Avery",team:[mon("Manectric","Spark",["flamethrower","protect"]),mon("Jolteon","Static",["thunderbolt","protect"],true)]});
 b.setPlayer("p2",{name:"Riley",team:[mon("Gyarados","Red Rider",["waterfall","protect"],true),mon("Mamoswine","Mammoth",["iceshard","protect"])]});
 b.p1.active.forEach(p=>p.hp=Math.floor(p.maxhp*.83));b.p2.active[0].hp=Math.floor(b.p2.active[0].maxhp*.48);b.p2.active[1].hp=Math.floor(b.p2.active[1].maxhp*.38);
 const read=()=>spectatorBattle(b,["Avery","Riley"],{Avery:"brendan",Riley:"red"});
 const start=read();b.choose("p1","move 1 2, move 1 1");b.choose("p2","move 1 1, move 1 2");return {start,end:read()};
}
test("actual cinematic move-specific art paints Ice Shard, Thunderbolt and Flamethrower without changing replay timing",async({page},info)=>{
 test.setTimeout(60000);
 const {start,end}=snapshots();const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.addInitScript(start=>{window.spectatorSnapshot=start;localStorage.setItem("rivals.spectator-mode.v1","cinematic");localStorage.setItem("rivals.game-preferences.v1",JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true}))},start);
 await page.goto("/tests/fixtures/spectator-cinematic.html");await page.getByRole("button",{name:"Watch",exact:true}).click();
 const v=page.getByRole("dialog",{name:"Watch friend battle"});await expect(v.locator(".battle-canvas")).toHaveAttribute("data-ready","true",{timeout:15000});
 await page.waitForTimeout(400);
 const dimensions=async()=>v.evaluate(el=>({width:el.clientWidth,height:el.clientHeight,sw:el.scrollWidth,sh:el.scrollHeight}));
 expect(await dimensions()).toEqual({width:393,height:852,sw:393,sh:852});
 await page.setViewportSize({width:852,height:393});await page.waitForTimeout(200);
 expect(await dimensions()).toEqual({width:852,height:393,sw:852,sh:393});
 await page.setViewportSize({width:393,height:852});await page.waitForTimeout(200);
 await page.evaluate(end=>window.spectatorSnapshot=end,end);
 for(const [move,signature] of [["Ice Shard","ice-shard"],["Thunderbolt","lightning-strike"],["Flamethrower","flame-stream"]]){
  const fx=v.locator(`canvas.film-authored-effects[data-signature="${signature}"]`);
  await expect(fx).toHaveAttribute("data-move",new RegExp(move.replace(/ /g,".?"),"i"),{timeout:20000});
  await expect.poll(()=>fx.evaluate(el=>{const a=el.getContext("2d").getImageData(0,0,el.width,el.height).data;let count=0;for(let i=3;i<a.length;i+=48)if(a[i]>12)count++;return count}),{timeout:6000,intervals:[100]}).toBeGreaterThan(30);
  await page.screenshot({path:info.outputPath(signature+".png"),scale:"css"});
 }
 await expect(v.getByLabel("Battle result")).toBeVisible({timeout:20000});await expect(v.getByLabel("Battle result").getByRole("heading",{name:"Avery",exact:true})).toBeVisible();
 expect(errors).toEqual([]);
});
