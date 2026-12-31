import {test,expect} from "@playwright/test";
import {PNG} from "pngjs";
import {writeFileSync} from "node:fs";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {startPyramid,pyramidAction} from "../shared/battle-pyramid.js";
import {clickPyramidHubAction} from "./support/pyramid-hub.js";

// A real GPU context is required for this renderer-specific regression in headless Chrome.
test.use({launchOptions:{args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]}});

function seed(p,i) {
 if(i!==0)return;
 p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.regionsOpen=["johto","hoenn","sinnoh"];
 p.trainerBattles={trainers:{},rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]}};
 p.tower={bp:0,symbols:{},run:null};p.tickets=7;
 const r=startPyramid(p,{collectionSpecies:["Squirtle","Charmander","Bulbasaur"],rewardDraft:1,expeditionVersion:1},18,Date.now());
 pyramidAction(p,{id:r.id,revision:r.revision,expeditionVersion:1,action:"boon",boonId:r.boonOffers[0].id});
}

function pixelsChanged(a,b){
 const x=PNG.sync.read(a),y=PNG.sync.read(b);expect([x.width,x.height]).toEqual([y.width,y.height]);
 let changed=0;for(let i=0;i<x.data.length;i+=4)if(Math.abs(x.data[i]-y.data[i])+Math.abs(x.data[i+1]-y.data[i+1])+Math.abs(x.data[i+2]-y.data[i+2])>40)changed++;
 return changed;
}

test("Pyramid app resume recovers genuine missing GPU sprite textures and restored context without replay or a server write",async({page},info)=>{
 test.setTimeout(120000);const cleanup=[];
 try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer:seed}),profile=await f.ok("me",undefined,0),writes=[];
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.setViewportSize({width:393,height:852});await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));
 await page.addInitScript(({token,id})=>{
  Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.whats-changed.v1":"999.9.9","rivals.palette":"rivals","rivals.appearance":"dark","rivals.game-preferences.v1":JSON.stringify({battleSpeed:1,textSpeed:"normal",muteByDefault:true,visualStyle:"gen3"}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut","oak-lab"])});
  localStorage.setItem("rivals.welcome.v1:"+id,"1");window.__rivalsTrace=[];
  // Record the renderer's actual uploaded sprites, then simulate WebKit's silent
  // GPU backing-store eviction by replacing their pixels with transparent data.
  const uploads=new Map();
  for(const proto of [window.WebGLRenderingContext?.prototype,window.WebGL2RenderingContext?.prototype]){
   if(!proto||!Object.hasOwn(proto,"texImage2D"))continue;
   const original=proto.texImage2D;
   proto.texImage2D=function(...args){
    const image=args.at(-1),src=image?.src||"";
    if(image?.width===96&&image?.height===96){
      const texture=this.getParameter(this.TEXTURE_BINDING_2D);
      uploads.set(image,{gl:this,texture,width:image.width,height:image.height,src});
    }
    return original.apply(this,args);
   };
  }
  window.__battleGpuUploads=uploads;
  window.__blankBattleSprites=()=>{
   const rows=[...uploads.values()].filter(r=>r.gl.isTexture(r.texture));
   for(const {gl,texture,width,height} of rows){
    const prior=gl.getParameter(gl.TEXTURE_BINDING_2D);
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.bindTexture(gl.TEXTURE_2D,prior);
   }
   return rows.map(r=>({src:r.src,width:r.width,height:r.height}));
  };
 },{token:f.tokens[0],id:profile.trainerId||profile.name});
 await page.route("**/api/**",async route=>{
  const req=route.request(),u=new URL(req.url()),payload=req.method()==="GET"?undefined:req.postDataJSON();
  if(payload&&(/\/api\/(pyramid\/action|move|battle)$/.test(u.pathname)))writes.push({path:u.pathname,payload});
  const r=await f.call(u.pathname.slice(5)+u.search,payload,undefined,req.headers().authorization?.replace(/^Bearer /,""));
  if(r.data?.seasonView)r.data.seasonView.announcement=null;
  if(u.pathname==="/api/frontier/seasons/status"&&r.data)r.data.announcement=null;
  return route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});
 });
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}).getByRole("button",{name:"Later",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.goto("/");
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
 await page.getByRole("button",{name:"Explore the Frontier"}).click();
 await page.getByRole("region",{name:"Battle Pyramid",exact:true}).getByRole("button").click();await clickPyramidHubAction(page);
 const route=page.getByRole("region",{name:"Choose your next room"});
 await route.locator("button.pyramid-graph-node").first().click();
 await route.getByRole("button",{name:/^Enter /}).click();
 const host=page.locator(".battle-canvas"),field=page.locator(".battle-field"),move=page.locator(".battle-controls .battle-move").first();
 await expect(host).toHaveAttribute("data-ready","true",{timeout:30000});
 await expect(move).toBeEnabled({timeout:30000});
 await expect.poll(()=>page.evaluate(()=>[...window.__battleGpuUploads.values()].filter(r=>r.gl.isTexture(r.texture)).length)).toBeGreaterThanOrEqual(2);
 await page.evaluate(()=>{window.__battleCanvasBefore=document.querySelector(".battle-canvas canvas");window.__rivalsTrace=[];});
 const beforeState=await f.ok("battle?expeditionVersion=1",undefined,0),beforeRun=(await f.ok("me",undefined,0)).tower.pyramid.run;
 const beforeWrites=writes.length;
 const baseline=await field.screenshot();
 await page.screenshot({path:info.outputPath("battle-before.png"),scale:"css"});
 const blanked=await page.evaluate(()=>window.__blankBattleSprites());expect(blanked.length).toBeGreaterThanOrEqual(2);
 await page.waitForTimeout(200);
 const blank=await field.screenshot();
 await page.screenshot({path:info.outputPath("battle-sprites-evicted.png"),scale:"css"});
 const missing=pixelsChanged(baseline,blank);expect(missing).toBeGreaterThan(350);
 await page.evaluate(()=>window.dispatchEvent(new Event("rivals:audio-resume")));
 await expect(host).toHaveAttribute("data-renderer-recovery","1");
 const restored=Number(await host.getAttribute("data-renderer-textures-restored"));expect(restored).toBeGreaterThanOrEqual(2);
 await page.waitForTimeout(200);
 const after=await field.screenshot();
 await page.screenshot({path:info.outputPath("battle-after-resume.png"),scale:"css"});
 const recoveredDifference=pixelsChanged(baseline,after);expect(recoveredDifference).toBeLessThan(missing*.18);
 expect(await page.evaluate(()=>window.__battleCanvasBefore===document.querySelector(".battle-canvas canvas"))).toBe(true);
 expect((await f.ok("battle?expeditionVersion=1",undefined,0)).turn).toBe(beforeState.turn);
 expect((await f.ok("me",undefined,0)).tower.pyramid.run.revision).toBe(beforeRun.revision);
 expect(writes.length).toBe(beforeWrites);
 expect(await page.evaluate(()=>window.__rivalsTrace.filter(x=>x.kind==="entry"||x.kind==="anim"))).toEqual([]);
 // Real WebGL context loss and restoration while idle follows the same path.
 const loss=await page.evaluate(()=>{
   const gl=[...window.__battleGpuUploads.values()][0]?.gl;
   const ext=gl?.getExtension("WEBGL_lose_context");if(!ext)return false;
   window.__battleLossExt=ext;ext.loseContext();return true;
 });
 expect(loss).toBe(true);
 await page.waitForTimeout(150);
 await page.evaluate(()=>window.__battleLossExt.restoreContext());
 await expect.poll(async()=>Number(await host.getAttribute("data-renderer-recovery")),{timeout:15000}).toBeGreaterThanOrEqual(2);
 await page.waitForTimeout(250);
 const contextRestored=await field.screenshot();
 expect(pixelsChanged(baseline,contextRestored)).toBeLessThan(missing*.18);
 expect(await page.evaluate(()=>window.__battleCanvasBefore===document.querySelector(".battle-canvas canvas"))).toBe(true);
 expect(writes.length).toBe(beforeWrites);
 await expect(move).toBeEnabled();await move.click();
 await expect.poll(async()=>{const b=await f.ok("battle?expeditionVersion=1",undefined,0);return b.turn>beforeState.turn||b.ended;}).toBe(true);
 expect(writes.filter(r=>r.path==="/api/move")).toHaveLength(1);
 expect(errors).toEqual([]);
 writeFileSync(info.outputPath("recovery-audit.json"),JSON.stringify({blanked,missing,recoveredDifference,contextRestoredDifference:pixelsChanged(baseline,contextRestored),restored,recoveryCount:await host.getAttribute("data-renderer-recovery"),sameCanvas:true,serverWritesOnResume:0,moveWrites:writes.filter(r=>r.path==="/api/move").length},null,2));
 }finally{await page.unrouteAll({behavior:"wait"});await page.close();for(const fn of cleanup.reverse())await fn();}
});
