import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

test("an interrupted local hunt offers resume without resetting the server-saved chain", async ({page}) => {
  const {store}=setup();
  const p=JSON.parse(store.getItem(GUEST_KEY)).player;
  Object.assign(p,{name:"Rival",trainerId:"qa-rival",currentRegion:"kanto",regionsOpen:[],regionChampions:[],
    huntTarget:"Staryu",huntChain:{species:"Staryu",count:184},encounter:null});
  p.trainerBattles.rival.done=[];
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.addInitScript(() => {
    localStorage.setItem("rivals.token","test-token");
    localStorage.setItem("rivals.token.server","");
    localStorage.setItem("rivals.whats-changed.v1","999.9.9");
    localStorage.setItem("rivals.huntMode","on");
    localStorage.setItem("rivals.huntSession.v1:qa-rival",JSON.stringify({
      owner:"qa-rival",area:"Route 19",location:{areaId:"route-19",method:"surf"},records:[],
      current:{key:"waiting-for-result",settled:false},
    }));
  });
  const writes=[];
  await page.route("**/api/**",route=>{
    const pathname = new URL(route.request().url()).pathname;
    if(route.request().method()==="POST") writes.push(pathname);
    const r={me:p,battle:null,rooms:[],friends:[],alerts:{requests:[],outgoing:[],challenges:[],friends:[]}};
    const path=pathname.split("/").at(-1);
    return route.fulfill({json:Object.hasOwn(r,path)?r[path]:[]});
  });
  await page.goto("/");
  const pause=page.getByRole("region",{name:"Hunt paused"});
  await expect(pause.getByText("Your Staryu chain is saved at 184.")).toBeVisible();
  await expect(pause.getByRole("button",{name:"Retry encounter"})).toBeEnabled();
  expect(writes.filter(p=>/\/(flee|track|expedition)$/.test(p))).toEqual([]);
});

test("a stale online battle recovers without replaying the attempted move or clearing the chain", async ({page}) => {
  const {store, client}=setup();
  const save=JSON.parse(store.getItem(GUEST_KEY)), p=save.player;
  Object.assign(p,{name:"Rival",trainerId:"qa-recovery",currentRegion:"kanto",regionsOpen:[],regionChampions:[],
    huntTarget:"Rattata",huntChain:{species:"Rattata",count:184},encounter:null});
  p.trainerBattles.rival.done=[];
  store.setItem(GUEST_KEY,JSON.stringify(save));
  const started=client.api("expedition",{region:"route-1",method:"land"});
  const gamePlayer=started.player;
  gamePlayer.name="Rival";
  gamePlayer.trainerId="qa-recovery";
  gamePlayer.huntTarget="Rattata";
  gamePlayer.huntChain={species:"Rattata",count:184};
  let moves=0, battleReads=0;
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.addInitScript(() => {
    localStorage.setItem("rivals.token","test-token");
    localStorage.setItem("rivals.token.server","");
    localStorage.setItem("rivals.whats-changed.v1","999.9.9");
  });
  await page.route("**/api/**",route=>{
    const path=new URL(route.request().url()).pathname.split("/").at(-1);
    if(path==="move"){moves++;return route.fulfill({status:400,json:{error:"Start a battle first."}});}
    if(path==="battle")battleReads++;
    const r={me:gamePlayer,battle:started.battle,rooms:[],friends:[],alerts:{requests:[],outgoing:[],challenges:[],friends:[]}};
    return route.fulfill({json:Object.hasOwn(r,path)?r[path]:[]});
  });
  await page.goto("/");
  await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/Battles/}).click();
  const move=page.locator(".move-grid button:not(:disabled)").first();
  await expect(move).toBeVisible({timeout:10000});
  await move.click();
  await expect.poll(()=>battleReads).toBe(2);
  expect(moves).toBe(1);
  await expect(page.getByLabel("Shiny chain 184", {exact:true})).toBeVisible();
  await expect(move).toBeEnabled();
});
