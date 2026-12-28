import {test,expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
import {ensureResearch} from "../shared/research-quests.js";
import {trainerThreshold} from "../shared/trainer-progress.js";
const at=new Date("2026-12-22T18:00:00Z");
async function openJournal(page,visualStyle) {
 const {store}=setup(),data=JSON.parse(store.getItem(GUEST_KEY)),p=data.player;
 Object.assign(p,{currentRegion:"kanto",regionsOpen:[],regionChampions:[],day:"2026-12-22"});
 p.trainerBattles.rival.done=[];p.trainer.xp=trainerThreshold(50);ensureResearch(p,+at);
 p.quests.daily.picks=["catch","sweep","specialist","veteran"];
 p.quests.weekly.picks=["daily","marathon","campaign","survey"];
 p.quests.weekly.balanceVersion=3;p.quests.weekly.goalLevel=50;
 await page.clock.setFixedTime(at);
 await page.addInitScript(({key,data,visualStyle})=>{
  localStorage.setItem("rivals.mode","guest");
  localStorage.setItem(key,JSON.stringify(data));
  localStorage.setItem("rivals.whats-changed.v1","999.9.9");
  localStorage.setItem("rivals.legendChainIntroSeen","1");
  localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["journal","quests","pokemon","research"]));
  localStorage.setItem("rivals.appearance","dark");
  localStorage.setItem("rivals.game-preferences.v1",JSON.stringify({visualStyle}));
 },{key:GUEST_KEY,data,visualStyle});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),async b=>b.click());
 await page.route("**/api/**",r=>r.abort());
 await page.goto("/");
 await page.getByRole("button",{name:"Open the Journal",exact:true}).click();
 return page.locator(".research-journal");
}
async function measure(journal) {
 return journal.locator(".quest-card .reward-chip").evaluateAll(async pills=>{
  const failures=[];let images=0,eggs=0,items=0;
  for(const pill of pills) {
    const icon=pill.querySelector(".reward-chip-icon"), i=icon.getBoundingClientRect(), p=pill.getBoundingClientRect();
    const label=pill.getAttribute("aria-label");
    if(Math.abs((p.top+p.bottom-i.top-i.bottom)/2)>1) failures.push([label,"slot vertical center"]);
    if(icon===pill.firstElementChild&&icon===pill.lastElementChild&&Math.abs((p.left+p.right-i.left-i.right)/2)>1)failures.push([label,"icon-only pill horizontal center"]);
    const img=icon.querySelector("img");if(!img)continue;
    images++;
    await img.decode();const b=img.getBoundingClientRect(), c=document.createElement("canvas");c.width=img.naturalWidth;c.height=img.naturalHeight;
    const ctx=c.getContext("2d");ctx.drawImage(img,0,0);const image=ctx.getImageData(0,0,c.width,c.height).data;
    let l=c.width,r=0,t=c.height,bot=0;
    for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(image[(y*c.width+x)*4+3]>127){l=Math.min(l,x);r=Math.max(r,x+1);t=Math.min(t,y);bot=Math.max(bot,y+1);}
    const css=getComputedStyle(img);const fit=css.objectFit==="contain";let sx=b.width/c.width,sy=b.height/c.height;
    if(fit)sx=sy=Math.min(sx,sy);
    const ox=b.left+(b.width-c.width*sx)/2,oy=b.top+(b.height-c.height*sy)/2;
    const a={left:ox+l*sx,right:ox+r*sx,top:oy+t*sy,bottom:oy+bot*sy};
    if(icon.querySelector(".egg-art"))eggs++;else items++;
    if(Math.abs((a.left+a.right-i.left-i.right)/2)>1.6 || Math.abs((a.top+a.bottom-i.top-i.bottom)/2)>1.6)failures.push([label,"visible sprite not centered",a,i.toJSON()]);
    if(a.left<i.left-.5||a.right>i.right+.5||a.top<i.top-.5||a.bottom>i.bottom+.5)failures.push([label,"sprite clipping"]);
  }
  return {failures,images,eggs,items};
 });
}
for(const visualStyle of ["gen3","gen4"]) test("Daily and Weekly reward chips center actual visible pixels and icon-only pills: "+visualStyle,async({page})=>{
 await page.setViewportSize({width:393,height:852});const journal=await openJournal(page,visualStyle);
 for(const period of ["Daily","Weekly"]){
  await journal.getByRole("group",{name:"Research category"}).getByRole("button",{name:new RegExp("^"+period)}).click();
  await expect(journal.locator(".quest-reward .reward-chip").first()).toBeVisible();
  for(const [width,height] of [[393,852],[320,740],[852,393]]){
   await page.setViewportSize({width,height});const result=await measure(journal);
   expect(result.images).toBeGreaterThan(0);expect(result.items).toBeGreaterThan(0);if(period==="Weekly")expect(result.eggs).toBeGreaterThan(0);
   expect(result.failures).toEqual([]);
   if(width===393)await journal.locator(".quest-card").filter({has:page.locator(period==="Weekly"?'.reward-chip[data-kind="egg"]':'.reward-chip[data-kind="research"]')}).first().screenshot({path:test.info().outputPath(period+" reward cards.png")});
  }
 }
});
