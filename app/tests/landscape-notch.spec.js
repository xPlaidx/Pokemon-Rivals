import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY, SIMULATED_KEY } from '../src/guest.js';

// iOS reports the same safe-area inset on both landscape sides. The battle screen keeps it only on the notch side.
async function enter(page, angle) {
  const {store}=setup(), d=JSON.parse(store.getItem(GUEST_KEY)), p=d.player;
  Object.assign(p,{simulated:true,simRegionLock:true,currentRegion:'kanto',regionsOpen:[],regionChampions:[],teamIds:p.party.slice(0,3).map(c=>c.id)});
  p.trainerBattles.rival.done=[]; p.tower={bp:35,best:14,symbols:{},run:null};
  await page.addInitScript(({d,key,angle})=>{
    localStorage.setItem('rivals.mode','simulated');localStorage.setItem(key,JSON.stringify(d));localStorage.setItem('rivals.whats-changed.v1','1.5.9');
    Object.defineProperty(screen.orientation,'angle',{get:()=>angle});
  },{d,key:SIMULATED_KEY,angle});
  await page.goto('/'); await expect(page.locator('.opening-animation')).toHaveCount(0);
  const close=page.getByRole('button',{name:"Close what's changed"});if(await close.isVisible())await close.click();
}
const nav=(page,name)=>page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:new RegExp(`^${name}`)});

for (const [angle, side] of [[90,'left'],[270,'right']]) for (const [w,h] of [[932,430],[852,393],[667,375]]) {
  test(`landscape battle at ${w}x${h} keeps the notch inset only on the ${side}`, async ({page}) => {
    test.setTimeout(120000);
    await enter(page, angle);
    await page.setViewportSize({width:w,height:h});await nav(page,'Expeditions').click();
    await page.locator('.expedition-region').filter({hasText:'Kanto'}).click();await page.getByRole('button',{name:'Open Route 1',exact:true}).click();
    await page.getByRole('button',{name:/Explore Route 1/}).first().click();
    await expect(page.locator('.battle-canvas')).toHaveAttribute('data-entry-self','ready',{timeout:15000});
    await expect(page.locator('html')).toHaveAttribute('data-notch',side);
    // Pretend iOS reports a 59px inset on both sides (a Dynamic Island iPhone in landscape).
    await page.addStyleTag({content:':root{--sai-l:59px!important;--sai-r:59px!important;}'});
    const r = await page.evaluate(() => { const s=document.querySelector('.battle-stage').getBoundingClientRect(), c=document.querySelector('.battle-controls').getBoundingClientRect(); return {sl:s.left, cr:c.right, sh:s.height, sw:s.width, cw:c.width, iw:innerWidth, ih:innerHeight}; });
    if (side==='left') { expect(r.sl).toBeGreaterThanOrEqual(58); expect(r.cr).toBeGreaterThan(r.iw-12); }
    else { expect(r.sl).toBeLessThanOrEqual(12); expect(r.cr).toBeLessThanOrEqual(r.iw-58); expect(r.cr).toBeGreaterThan(r.iw-62); }
    // Hunt and sound remain pills; the larger right-rail shortcuts use rounded rectangles.
    const radii = await page.locator('.battle-field-actions button').evaluateAll((bs) => bs.map((b) => [getComputedStyle(b).borderTopLeftRadius, b.getBoundingClientRect().height]));
    expect(radii).toHaveLength(2);
    for (const [rad, hgt] of radii) { expect(rad).not.toContain('%'); expect(parseFloat(rad)).toBeGreaterThanOrEqual(hgt / 2); }
    await expect(page.locator('.landscape-quick-actions .battle-shortcut').first()).toHaveCSS('border-top-left-radius', '16px');
    expect(r.cw).toBeLessThan(300);            // compact controls
    expect(r.sh).toBeGreaterThan(r.ih-30);     // the battle screen takes (nearly) the full height
  });
}
