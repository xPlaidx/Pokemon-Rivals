import {test,expect} from "@playwright/test";
import {heldItemDialogueFixture} from "../server/test-support/held-item-dialogue-fixture.js";

// Mount the production stage components in their renderer harness, driving
// them with actual authoritative-engine snapshots, not invented battle text.
const cases=[
 ["singles","p1","Leftovers","wild"],
 ["singles","p1","Life Orb","trainer"],
 ["singles","p1","Power Herb","tournament"],
 ["singles","spectator","Focus Sash","friend"],
 ["doubles","p1","Leftovers","tower"],
 ["doubles","p1","Lum Berry","friend"],
 ["doubles","spectator","Shell Bell","friend"],
 ["ffa","p1","Leftovers","friend"],
 ["quads","p1","Shell Bell","friend"],
];
for(const [format,viewer,item,kind] of cases)test(`${format}/${viewer}/${kind}: actual cartridge dialogue for ${item}`,async({page},info)=>{
 test.setTimeout(95000);
 const {initial,next}=heldItemDialogueFixture(format,viewer,item,kind);
 const hpEvent=next.events.find(e=>e.residualText?.includes(item));
 const message=next.events.find(e=>e.itemActivation?.item===item);
 const text=hpEvent?.residualText||message?.text;
 expect(text).toContain(item);
 await page.goto("/tests/fixtures/berry-playback.html");
 await page.waitForFunction(()=>!!window.mountBattle);
 await page.evaluate(initial=>window.mountBattle(initial),initial);
 await expect(page.locator(".battle-canvas")).toHaveAttribute("data-ready","true",{timeout:15000});
 await page.evaluate(next=>{window.__rivalsTrace.length=0;window.playTurn(next)},next);
 await expect.poll(()=>page.evaluate(text=>window.__rivalsTrace.some(e=>e.kind==="typed"&&e.text===text),text),{timeout:40000}).toBe(true);
 await expect(page.locator(".battle-message [role=status]")).toHaveText(text);
 await page.locator(".battle-message").screenshot({path:info.outputPath("cartridge-item-dialogue.png"),scale:"css"});
 await expect(page.locator("main")).toHaveAttribute("data-presenting","false",{timeout:40000});
 const trace=await page.evaluate(()=>window.__rivalsTrace);
 const announcement=trace.findIndex(e=>e.kind==="shown"&&e.text===text);
 expect(announcement).toBeGreaterThanOrEqual(0);
 expect(trace.filter(e=>e.kind==="shown"&&e.text===text)).toHaveLength(1);
 if(hpEvent?.kind==="-heal")expect(trace.findIndex(e=>e.kind==="heal")).toBeGreaterThan(announcement);
 if(hpEvent?.kind==="-damage")expect(trace.findIndex((e,i)=>i>announcement&&e.kind==="hit")).toBeGreaterThan(announcement);
 if(item==="Power Herb"){
   expect(trace.findIndex(e=>e.kind==="shown"&&/used Solar Beam/i.test(e.text))).toBeLessThan(announcement);
   expect(trace.findIndex(e=>e.kind==="hit")).toBeGreaterThan(announcement);
 }
 if(item==="Focus Sash")expect(trace.findIndex(e=>e.kind==="hit")).toBeLessThan(announcement);
});
