import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
test.describe.configure({mode:"parallel"});
for(const viewer of [0,1,2]) test(`Triples perspective ${viewer+1}: targets correspond to the drawn left/right foes`, async ({page})=>{
  test.setTimeout(90000);
  const clean=[];
  try {
    const {ok,call,names,tokens}=await battleRoomFixture(fn=>clean.push(fn),{seedPlayer(p,i){
      p.party.forEach((m,j)=>Object.assign(m,{species:j===0?["Bulbasaur","Squirtle","Pikachu","Eevee","Oddish"][i]:m.species,moveIds:["tackle"]}));
    }});
    const room=await ok("battle-rooms",{format:"ffa"},0,201),path="battle-rooms/"+room.id;
    for(let i=1;i<3;i++)await ok(path+"/join",{seat:i},i);
    for(let i=0;i<3;i++)await ok(path+"/ready",{team:names.slice(i,i+1).flatMap(n=>[n+"-0",n+"-1",n+"-2"]),source:"collection"},i);
    const p=await ok("me",undefined,viewer);
    const snapshot=(await ok("rooms",undefined,viewer)).find(r=>r.id===room.id).battle;
    let submitted;
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    await page.route("**/api/**",async route=>{
      const req=route.request(),url=new URL(req.url()),endpoint=url.pathname.slice(5)+url.search;
      const res=await call(endpoint,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));
      if(res.data?.seasonView)res.data.seasonView.announcement=null;
      if(url.pathname==="/api/frontier/seasons/status"&&res.data)res.data.announcement=null;
      if(url.pathname===`/api/rooms/${room.id}/move`)submitted={payload:req.postDataJSON(),status:res.status};
      await route.fulfill(res.status===204?{status:204}:{status:res.status,json:res.data});
    });
    await page.addInitScript(({token,id})=>{
      Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"1","rivals.game-preferences.v1":JSON.stringify({battleSpeed:3,textSpeed:"instant",visualStyle:"gen4",muteByDefault:true}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut"])});
      localStorage.setItem(`rivals.welcome.v1:${id}`,"1");
    },{token:tokens[viewer],id:p.trainerId});
    await page.clock.setFixedTime(new Date("2026-12-08T15:00:00Z"));
    await page.emulateMedia({reducedMotion:"reduce",colorScheme:"dark"});
    await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
    await page.goto("/");
    const notice=page.getByRole("dialog",{name:"Season countdown"});
    if(await notice.isVisible())await notice.getByRole("button",{name:"Continue"}).click();
    await page.addLocatorHandler(notice,async d=>await d.getByRole("button",{name:"Continue"}).click());
    await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
    const entry=page.getByRole("button",{name:"Enter battle",exact:true});
    if(await entry.isVisible())await entry.click();
    const attack=page.locator(".move-grid").getByRole("button",{name:/Tackle/});
    await expect(attack).toBeEnabled({timeout:30000});
    await attack.click();
    const huds=[page.locator(".ffa-hud.foe0"),page.locator(".ffa-hud.foe1")];
    const buttons=await Promise.all(huds.map(async hud=>{
      await expect(hud).toBeVisible();
      const side=await hud.getAttribute("data-side");
      const seat=snapshot.seats.find(s=>s.side===side);
      const foe=snapshot.foes.find(f=>f.side===side);
      const button=page.locator(".target-button").filter({hasText:seat.active.name});
      await expect(button).toBeVisible();
      return {side,seat,foe,button,box:await button.boundingBox(),hudBox:await hud.boundingBox()};
    }));
    expect(buttons[0].hudBox.x).toBeLessThan(buttons[1].hudBox.x);
    expect(buttons[0].box.x).toBeLessThan(buttons[1].box.x);
    // Click right from each authenticated perspective, independently of API target location ordering.
    await buttons[1].button.click();
    await expect.poll(()=>submitted).toEqual({payload:{choice:`move 1 ${buttons[1].foe.loc}`,choiceVersion:snapshot.choiceVersion},status:200});
    expect(errors).toEqual([]);
    console.log(names[viewer],buttons.map(b=>b.seat.active.name+" "+b.side+" loc="+b.foe.loc).join(" | "));
  } finally {for(const stop of clean.reverse())await stop();}
});
