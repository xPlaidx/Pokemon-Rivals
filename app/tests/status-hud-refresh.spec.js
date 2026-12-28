import {expect,test} from '@playwright/test';
for(const mode of ['singles','doubles','ffa']) test(`${mode}: active status refreshes even without a new animation or HP change`,async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('/tests/fixtures/status-hud-reconcile.html?mode='+mode);
 await expect(page.locator('body')).toHaveAttribute('data-presenting','false',{timeout:15000});
 const mon=page.locator('.hp-panel.ally[data-species="Heracross"]');
 await expect(mon).toBeVisible();
 for (const status of ['brn','psn','tox','par','slp','frz','BRN','']) {
  await page.evaluate(s=>window.__updateStatus(s),status);
  await expect(mon).toHaveAttribute('data-major-status',status.toLowerCase()||'healthy',{timeout:5000});
 }
});
