import {test,expect} from "@playwright/test";
import {berryPlaybackFixture} from "../server/test-support/berry-playback-fixture.js";

for(const [format,kind,viewer] of [
  ["singles","wild","p1"],["singles","trainer","p2"],["doubles","friend","p1"],
  ["ffa","friend","p1"],["quads","friend","p1"],["singles","friend","spectator"],["doubles","friend","spectator"]
]){
  test(`${format}/${kind}/${viewer}: actual HUD shows full damage before berry recovery`,async({page})=>{
    const {initial,next}=berryPlaybackFixture(format,viewer,"Sitrus Berry",kind);
    const damage=next.events.find(e=>e.kind==="-damage"&&e.target==="p2");
    const healed=next.events.find(e=>e.kind==="-heal"&&e.target==="p2");
    await page.goto("/tests/fixtures/berry-playback.html");
    await page.waitForFunction(()=>!!window.mountBattle);
    await page.evaluate(initial=>window.mountBattle(initial),initial);
    await expect(page.locator(".battle-canvas")).toHaveAttribute("data-ready","true",{timeout:15000});
    const hud=page.locator('.hp-panel[data-species="Snorlax"]');
    await expect(hud).toBeVisible();
    await page.evaluate(next=>{window.__rivalsTrace.length=0;window.playTurn(next)},next);
    await expect(hud).toHaveAttribute("data-hp",String(damage.hpAfter),{timeout:25000});
    await page.screenshot({path:test.info().outputPath("01-damage.png")});
    await expect.poll(()=>page.evaluate(()=>window.__rivalsTrace.some(e=>e.kind==="shown"&&/ate its Sitrus Berry/.test(e.text))),{timeout:15000}).toBe(true);
    await expect(hud).toHaveAttribute("data-hp",String(damage.hpAfter));
    await page.screenshot({path:test.info().outputPath("02-berry.png")});
    await expect(hud).toHaveAttribute("data-hp",String(healed.hpAfter),{timeout:15000});
    await page.screenshot({path:test.info().outputPath("03-healed.png")});
    await expect(page.locator("main")).toHaveAttribute("data-presenting","false",{timeout:25000});
    const trace=await page.evaluate(()=>window.__rivalsTrace);
    const attack=trace.findIndex(e=>e.kind==="shown"&&/used\s*thunderbolt/i.test(e.text));
    const hit=trace.findIndex(e=>e.kind==="hit"), berry=trace.findIndex(e=>e.kind==="shown"&&/ate its Sitrus Berry/.test(e.text)),heal=trace.findIndex(e=>e.kind==="heal");
    expect(attack).toBeGreaterThanOrEqual(0);
    expect(hit).toBeGreaterThan(attack);
    expect(berry).toBeGreaterThan(hit);
    expect(heal).toBeGreaterThan(berry);
    expect(trace.filter(e=>e.kind==="heal")).toHaveLength(1);
  });
}
for(const format of ["singles","doubles","ffa","quads"]){
  test(`${format}: actual renderer preserves an interleaved Fury Swipes heal`,async({page})=>{
    const {initial,next}=berryPlaybackFixture(format,"p1","Sitrus Berry","friend",true);
    const hpEvents=next.events.filter(e=>e.target==="p2"&&["-damage","-heal"].includes(e.kind));
    await page.goto("/tests/fixtures/berry-playback.html");
    await page.waitForFunction(()=>!!window.mountBattle);
    await page.evaluate(initial=>window.mountBattle(initial),initial);
    await expect(page.locator(".battle-canvas")).toHaveAttribute("data-ready","true",{timeout:15000});
    await page.evaluate(next=>{window.__rivalsTrace.length=0;window.playTurn(next)},next);
    const hud=page.locator('.hp-panel[data-species="Snorlax"]');
    for(const event of hpEvents)await expect(hud).toHaveAttribute("data-hp",String(event.hpAfter),{timeout:25000});
    await expect(page.locator("main")).toHaveAttribute("data-presenting","false",{timeout:25000});
    const trace=await page.evaluate(()=>window.__rivalsTrace);
    const hpTrace=trace.filter(e=>["hit","heal"].includes(e.kind));
    expect(hpTrace.map(e=>e.kind)).toEqual(hpEvents.map(e=>e.kind==="-heal"?"heal":"hit"));
    const berry=trace.findIndex(e=>e.kind==="shown"&&/ate its Sitrus Berry/.test(e.text));
    expect(berry).toBeGreaterThan(trace.findIndex(e=>e.kind==="hit"));
    expect(berry).toBeLessThan(trace.findIndex(e=>e.kind==="heal"));
    expect(trace.filter(e=>e.kind==="shown"&&/ate its Sitrus Berry/.test(e.text))).toHaveLength(1);
  });
}

test("reduced motion healing event remains visible and does not duplicate",async({page})=>{
  await page.emulateMedia({reducedMotion:"reduce"});
  const {initial,next}=berryPlaybackFixture("singles","p1","Sitrus Berry","friend");
  await page.goto("/tests/fixtures/berry-playback.html");
  await page.waitForFunction(()=>!!window.mountBattle);
  await page.evaluate(initial=>window.mountBattle(initial),initial);
  await expect(page.locator(".battle-canvas")).toHaveAttribute("data-ready","true",{timeout:15000});
  await page.evaluate(next=>{window.__rivalsTrace.length=0;window.playTurn(next)},next);
  await expect(page.locator("main")).toHaveAttribute("data-presenting","false",{timeout:25000});
  const trace=await page.evaluate(()=>window.__rivalsTrace);
  expect(trace.filter(e=>["hit","heal"].includes(e.kind)).map(e=>e.kind)).toEqual(["hit","heal"]);
});
test("resist berry reduces damage before its only HP drop",async({page})=>{
  const {initial,next}=berryPlaybackFixture("singles","p1","Wacan Berry","trainer");
  await page.goto("/tests/fixtures/berry-playback.html");
  await page.waitForFunction(()=>!!window.mountBattle);
  await page.evaluate(initial=>window.mountBattle(initial),initial);
  await expect(page.locator(".battle-canvas")).toHaveAttribute("data-ready","true",{timeout:15000});
  await page.evaluate(next=>{window.__rivalsTrace.length=0;window.playTurn(next)},next);
  await expect(page.locator("main")).toHaveAttribute("data-presenting","false",{timeout:25000});
  const trace=await page.evaluate(()=>window.__rivalsTrace);
  const attack=trace.findIndex(e=>e.kind==="shown"&&/used\s*thunderbolt/i.test(e.text));
  const berry=trace.findIndex(e=>e.kind==="shown"&&/ate its Wacan Berry/.test(e.text));
  const damage=trace.findIndex(e=>e.kind==="hit");
  expect(attack).toBeGreaterThanOrEqual(0);expect(berry).toBeGreaterThan(attack);expect(damage).toBeGreaterThan(berry);
  expect(trace.filter(e=>e.kind==="hit")).toHaveLength(1);
  expect(trace.filter(e=>e.kind==="heal")).toHaveLength(0);
});
