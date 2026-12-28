import { expect, test } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { encodeBuildCode } from "../src/build-codes.js";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const codeField = scope => scope.getByRole("textbox", { name: "Build code" });

async function openBuilds(page, details = false) {
  const save = JSON.parse(setup().store.getItem(GUEST_KEY));
  Object.assign(save.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], badges: [] });
  save.player.trainerBattles.rival.done = [];
  const mon = save.player.party[0];
  Object.assign(mon, {species:"Heracross", ability:"Swarm", abilitySlot:0, nature:"Adamant",trainedAbilities:["Swarm","Guts"],trainedNatures:["Adamant","Jolly"],trainedEvs:{hp:252,atk:252,def:252,spa:252,spd:252,spe:252}, evs:{hp:252,atk:252,def:0,spa:0,spd:4,spe:0}, moveIds:["closecombat","megahorn","stoneedge","swordsdance"]});
  save.player.items.choiceband = 0;
  for (const c of save.player.party) if (c.heldItem === "choiceband") c.heldItem = null;
  save.player.builds = [{ id: "local-build", pokemonId: mon.id, name: "Singles breaker", item: null, moves: mon.moveIds }];
  await page.route("**/api/**", route => route.abort());
  await page.addInitScript(({ key, save }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(save));
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["friends", "journal", "research"]));
  }, { key: GUEST_KEY, save });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.clock.setFixedTime(Date.UTC(2026,11,17,18));
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0,{timeout:15000});
  const seasonal=page.locator(".world-event-announcement").getByRole("button",{name:"Got it"});
  if(await seasonal.isVisible())await seasonal.click();
  if(details){await page.locator(".home-party-sprites button").first().tap();return mon;}
  await button(page, "Battles").tap();
  await button(page, "Competitive Teams").tap();
  await button(page, "Builds").tap();
  return mon;
}

async function touch(page,control,from,to,hold=0){
  await control.scrollIntoViewIfNeeded();
  const b=await control.boundingBox(), cdp=await page.context().newCDPSession(page);
  const x=b.x+b.width*from,y=b.y+b.height/2, end=b.x+b.width*to;
  try{
    await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});
    if(hold)await page.waitForTimeout(hold);
    else for(let i=1;i<=9;i++){
      await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x+(end-x)*i/9,y}]});
      await page.waitForTimeout(25);
    }
    await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
  }finally{await cdp.detach();}
  await page.waitForTimeout(150);
}
async function saved(page){return page.evaluate(k=>JSON.parse(localStorage.getItem(k)).player,GUEST_KEY);}

test("drag six real mobile sliders, hold +/−, type exact EVs, respect earned and total caps",async({page},info)=>{
  await openBuilds(page);await button(page,"Edit Singles breaker").tap();
  const panel=page.getByRole("region",{name:"Build training"});
  await button(panel,"Build training").tap();
  await expect(panel.getByRole("slider")).toHaveCount(6);
  const hp=panel.getByRole("slider",{name:"HP EV slider"}), speed=panel.getByRole("slider",{name:"Speed EV slider"});
  // Start with a nearly full allocation. Drag HP down to free budget.
  await expect(hp).toHaveValue("252");await touch(page,hp,.94,.08);
  const reduced=Number(await hp.inputValue());expect(reduced).toBeLessThan(80);
  await expect(panel.getByRole("button",{name:"HP spread"})).toHaveAttribute("aria-pressed","true");
  const hpInput=panel.getByRole("spinbutton",{name:"HP build EVs"});await hpInput.fill("0");
  await hpInput.blur();await expect(hp).toHaveValue("0");
  await touch(page,speed,.07,.52);
  const v=Number(await speed.inputValue());expect(v).toBeGreaterThan(60);expect(v).toBeLessThan(190);
  await expect(panel.getByRole("button",{name:"Speed spread"})).toHaveAttribute("aria-pressed","true");
  const input=panel.getByRole("spinbutton",{name:"Speed build EVs"});
  await expect(input).toHaveValue(String(v));
  const plus=button(panel,"Increase build EVs"),minus=button(panel,"Decrease build EVs");
  await touch(page,plus,.5,.5,1100);const higher=Number(await input.inputValue());expect(higher-v).toBeGreaterThan(8);
  await touch(page,minus,.5,.5,950);const lower=Number(await input.inputValue());expect(higher-lower).toBeGreaterThan(8);
  await plus.tap();await expect(input).toHaveValue(String(lower+4));
  // Exact typing caps at 252, then the remaining two points can be assigned.
  await input.fill("999");await expect(input).toHaveValue("252");await input.blur();
  await expect(panel.getByText("508 / 510 EVs")).toBeVisible();
  await panel.getByRole("button",{name:"Defense spread"}).tap();
  await plus.tap();await expect(panel.getByRole("spinbutton",{name:"Defense build EVs"})).toHaveValue("2");
  await expect(plus).toBeDisabled();
  await expect(panel.getByText("510 / 510 EVs")).toBeVisible();
  await panel.evaluate(e=>e.scrollIntoView({block:"center",behavior:"instant"}));
  await page.screenshot({path:info.outputPath("Build-EV-sliders.png"),animations:"disabled",scale:"css"});
  await button(page,"Save build").tap();
  const p=await saved(page);
  expect(p.builds[0].training.evs).toEqual({hp:0,atk:252,def:2,spa:0,spd:4,spe:252});
  expect(p.party[0].evs).toEqual({hp:252,atk:252,def:0,spa:0,spd:4,spe:0});
  expect(p.party[0].trainedEvs).toEqual({hp:252,atk:252,def:252,spa:252,spd:252,spe:252});
});
for(const [width,height,keyboardHeight,offset] of [[393,852,340,24],[320,568,260,12],[852,393,178,8]])test("focused build EV field fits simulated keyboard "+width+"x"+height,async({page},info)=>{
  await page.setViewportSize({width,height});page.setDefaultTimeout(10000);
  await openBuilds(page);await button(page,"Edit Singles breaker").tap();
  const panel=page.getByRole("region",{name:"Build training"});
  await button(panel,"Build training").tap();
  await button(panel,"HP spread").tap();
  const input=panel.getByRole("spinbutton",{name:"HP build EVs"});await input.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));await input.tap();
  await page.evaluate(({h,top})=>{
    Object.defineProperties(window.visualViewport,{height:{value:h,configurable:true},offsetTop:{value:top,configurable:true}});
    window.visualViewport.dispatchEvent(new Event("resize"));
  },{h:keyboardHeight,top:offset});
  await expect.poll(()=>input.evaluate(el=>{
    const r=el.getBoundingClientRect(),s=el.closest(".tower-setup-scroll").getBoundingClientRect(),vv=visualViewport;
    return r.top>=Math.max(s.top,vv.offsetTop)-1&&r.bottom<=Math.min(s.bottom,vv.offsetTop+vv.height)+1&&document.activeElement===el;
  }),{timeout:4000}).toBe(true);
  await input.fill("200");await expect(input).toHaveValue("200");
  await page.screenshot({path:info.outputPath("Build-EV-keyboard.png"),animations:"disabled",scale:"css"});
  await input.press("Enter");await page.evaluate(()=>{delete window.visualViewport.height;delete window.visualViewport.offsetTop;window.visualViewport.dispatchEvent(new Event("resize"));});
  await expect(button(page,"Save build")).toBeVisible();await button(page,"Save build").tap();
  expect((await saved(page)).builds[0].training.evs.hp).toBe(200);
});
test("active EV spread shares the controls and remains independent of saved builds",async({page})=>{
  await openBuilds(page,true);await button(page,"EV Spread").tap();
  const panel=page.getByRole("region",{name:"Active EV spread"});
  await button(panel,"HP spread").tap();const input=panel.getByRole("spinbutton",{name:"HP active EVs"});
  await input.fill("0");await input.blur();
  const speed=panel.getByRole("slider",{name:"Speed EV slider"});
  await touch(page,speed,.07,.5);
  expect(Number(await speed.inputValue())).toBeGreaterThan(60);
  await button(page,"Save active EVs").tap();
  const p=await saved(page);expect(p.party[0].evs.hp).toBe(0);expect(p.party[0].evs.spe).toBeGreaterThan(60);expect(p.builds[0].training).toBeUndefined();expect(p.party[0].trainedEvs.spe).toBe(252);
});
test("active EV exact entry stays above a narrow keyboard without altering build presets",async({page})=>{
  await page.setViewportSize({width:320,height:568});page.setDefaultTimeout(10000);
  await openBuilds(page,true);await button(page,"EV Spread").tap();
  const panel=page.getByRole("region",{name:"Active EV spread"});
  await button(panel,"HP spread").tap();
  const input=panel.getByRole("spinbutton",{name:"HP active EVs"});
  await input.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));await input.tap();
  await page.evaluate(()=>{
   Object.defineProperties(window.visualViewport,{height:{value:260,configurable:true},offsetTop:{value:12,configurable:true}});
   window.visualViewport.dispatchEvent(new Event("resize"));
  });
  await expect.poll(()=>input.evaluate(el=>{
    const r=el.getBoundingClientRect(),s=el.closest("dialog").getBoundingClientRect(),vv=visualViewport;
    return r.top>=Math.max(s.top,vv.offsetTop)-1&&r.bottom<=Math.min(s.bottom,vv.offsetTop+vv.height)+1&&document.activeElement===el;
  }),{timeout:4000}).toBe(true);
  await input.fill("180");await input.press("Enter");
  await page.evaluate(()=>{delete window.visualViewport.height;delete window.visualViewport.offsetTop;window.visualViewport.dispatchEvent(new Event("resize"));});
  await button(page,"Save active EVs").tap();
  const p=await saved(page);expect(p.party[0].evs.hp).toBe(180);expect(p.builds[0].training).toBeUndefined();
});

test("Build Training opens collapsed with the saved EV spread, updates its summary and persists on save",async({page},info)=>{
  await openBuilds(page);await button(page,"Edit Singles breaker").tap();
  const panel=page.getByRole("region",{name:"Build training"}),toggle=button(panel,"Build training");
  await expect(toggle).toHaveAttribute("aria-expanded","false");
  await expect(panel.locator(".training-spread-summary")).toHaveText("252 HP · 252 Atk · 4 SpD");
  await expect(panel.getByRole("slider")).toHaveCount(0);
  await expect(page.getByRole("button",{name:/Held item/})).toBeVisible();
  await page.screenshot({path:info.outputPath("Build-training-collapsed.png"),animations:"disabled",scale:"css"});
  await toggle.tap();await expect(toggle).toHaveAttribute("aria-expanded","true");
  await expect(panel.getByRole("slider")).toHaveCount(6);
  await panel.getByRole("combobox",{name:"Build ability"}).selectOption("Guts");
  await button(panel,"HP spread").tap();
  const hp=panel.getByRole("spinbutton",{name:"HP build EVs"});await hp.fill("0");await hp.blur();
  await button(panel,"Speed spread").evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));await button(panel,"Speed spread").tap();
  await panel.getByRole("spinbutton",{name:"Speed build EVs"}).fill("252");
  await page.evaluate(()=>document.activeElement?.blur());await toggle.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));await toggle.tap();
  await expect(panel.locator(".training-spread-summary")).toHaveText("252 Atk · 4 SpD · 252 Spe");
  await toggle.tap();await expect(panel.getByRole("combobox",{name:"Build ability"})).toHaveValue("Guts");
  await expect(panel.getByRole("slider",{name:"Speed EV slider"})).toHaveValue("252");
  await toggle.tap();await button(page,"Save build").tap();
  await expect.poll(async()=> (await saved(page)).builds[0].training?.evs.spe).toBe(252);
  await button(page,"Edit Singles breaker").tap();
  await expect(toggle).toHaveAttribute("aria-expanded","false");
  await expect(panel.locator(".training-spread-summary")).toHaveText("252 Atk · 4 SpD · 252 Spe");
  expect((await saved(page)).party[0].evs.hp).toBe(252);
});
