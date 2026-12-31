import {expect,test} from '@playwright/test';
const palette={psn:'#c562c5',tox:'#c562c5',par:'#bebe18',slp:'#a4a48b',frz:'#8bb4e6',brn:'#e67352'};
for(const style of ['gen3','gen4'])for(const mode of ['singles','doubles','ffa']) test(`${style} ${mode}: active status refreshes even without a new animation or HP change`,async({page},info)=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.addInitScript(style=>localStorage.setItem('rivals.game-preferences.v1',JSON.stringify({visualStyle:style,battleSpeed:3,textSpeed:'instant',muteByDefault:true})),style);
 await page.goto('/tests/fixtures/status-hud-reconcile.html?mode='+mode);
 await expect(page.locator('body')).toHaveAttribute('data-presenting','false',{timeout:15000});
 const mon=page.locator('.hp-panel.ally[data-species="Heracross"]');
 await expect(mon).toBeVisible();
 for (const status of ['brn','psn','tox','par','slp','frz','BRN','']) {
  await page.evaluate(s=>window.__updateStatus(s),status);
  await expect(mon).toHaveAttribute('data-major-status',status.toLowerCase()||'healthy',{timeout:5000});
  const pill = mon.locator('[data-status-pill]');
  if (status) {
    await expect(pill).toBeVisible();
    await expect(pill).toHaveText(status.toUpperCase());await expect(pill.locator('rect')).toHaveAttribute('fill',palette[status.toLowerCase()]);if(style==='gen3'&&mode==='singles'&&status!=='BRN')await mon.screenshot({path:info.outputPath(status+'.png'),scale:'css'});
  } else await expect(pill).toHaveCount(0);
  await expect(page.locator('.hp-panel.enemy [data-status-pill]')).toHaveCount(0);
 }
});
