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
test("stale cinematic preference cannot enable film effects during standard spectating",async({page})=>{
 const {start,end}=snapshots();const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.addInitScript(start=>{window.spectatorSnapshot=start;localStorage.setItem("rivals.spectator-mode.v1","cinematic");localStorage.setItem("rivals.game-preferences.v1",JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true}))},start);
 await page.goto("/tests/fixtures/spectator-cinematic.html");await page.getByRole("button",{name:"Watch",exact:true}).click();
 const v=page.getByRole("dialog",{name:"Watch friend battle"});await expect(v.locator(".battle-canvas")).toHaveAttribute("data-ready","true",{timeout:15000});
 await expect(v.locator(".battle-canvas")).toHaveAttribute("data-playback-speed","1.25");
 await expect(v.locator(".film-stage")).toHaveCount(0);
 await page.evaluate(end=>window.spectatorSnapshot=end,end);
 await expect(v.getByLabel("Battle result")).toBeVisible({timeout:30000});
 await expect(v.locator(".film-stage, .film-authored-effects")).toHaveCount(0);
 expect(errors).toEqual([]);
});
