import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY } from '../src/guest.js';

const preview = '/tmp/rivals-reward-screens';
async function seed(page, idle) {
  const { store } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  const p = data.player;
  Object.assign(p, { currentRegion: 'kanto', regionsOpen: [], regionChampions: [], teamIds: ['qa-0'] });
  p.trainerBattles.rival.done = [];
  p.speciesLog = Object.fromEntries(['Shellos','Drifloon','Shinx','Pachirisu','Combee'].map(s => [s, { caught: 4 }]));
  p.speciesResearch = {};
  if (idle) p.idleSummary = {
    id: 'preview-expedition', region: 'route-1', reason: 'Time ran out', acknowledged: false,
    money:17032, research:425, xp:1385, candies:3, familyCandies:{Shellos:3, Drifloon:1, Shinx:6, Pachirisu:1, Buizel:1},
    ballsSpent: 22, greatSpent: 4, encounters:Array.from({length:40}, (_,i) => ({result: i < 16 ? 'Caught':'Defeated', species:'Starly', level:14,at:i+1})),
    party:[], catches:[], evolutions:[], items:{ potion:4, antidote:3 },
    clue:{title:'The Being of Knowledge',have:2,need:3},
    trainer:{won:true,name:'Galactic Grunt',pic:'sinnoh_galactic_grunt_male',money:520,trainerXp:59,xp:450,items:{balls:3}},
  };
  page.setDefaultTimeout(7000);
  await page.emulateMedia({reducedMotion:'reduce',colorScheme:'dark'});
  await page.addInitScript(saved => {
    localStorage.setItem('rivals.mode','guest');
    localStorage.setItem('rivals.guest.v1',saved);
    localStorage.setItem('rivals.palette','frostlight');
    localStorage.setItem('rivals.colors',JSON.stringify({bg:'midnight'}));
    localStorage.setItem('rivals.whats-changed.v1','3.5.2');
    localStorage.setItem('rivals.tipsSeen.v1',JSON.stringify(['idle','gym','trainers','research','quests','journal','pokemon','oak-lab']));
  }, JSON.stringify(data));
  await page.goto('/');
  await expect(page.getByRole('navigation',{name:'Main navigation'})).toBeVisible({timeout:45000});
  const got = page.getByRole('button',{name:'Got it',exact:true});
  await expect(page.locator('.opening-animation')).toHaveCount(0);
  if (await got.isVisible()) await got.click();
}
test('goal rewards: one sprite pill per family and reachable Done', async ({ page }) => {
  await seed(page,false);
  await page.getByRole('button',{name:'Open goals'}).click();
  await page.getByRole('button',{name:/^Claim All/}).click();
  const dlg=page.getByRole('dialog',{name:'Rewards received'});
  for(const name of ['Shellos','Drifloon','Shinx','Pachirisu','Combee']){
    const pill=dlg.locator('.rewards-chips li').filter({hasText:new RegExp(name+' Candy')});
    await expect(pill).toHaveCount(1);
    await expect(pill.getByRole('img',{name})).toBeVisible();
  }
  await expect(dlg).not.toContainText('Family Candy');
  await page.screenshot({path: preview+'/01-Goal-rewards.png'});
  await dlg.getByRole('button',{name:'Done',exact:true}).click();
  await expect(dlg).toHaveCount(0);
});
test('expedition: header and opaque footer stay clear of scrollable content', async ({ page }) => {
  await seed(page,true);
  await page.getByRole('button',{name:'Collect',exact:true}).click();
  const dlg=page.getByRole('dialog',{name:'Success!'});
  await expect(dlg).toBeVisible();
  const scroller=dlg.locator('.framed-popup-body');
  async function check(scroll){
    await scroller.evaluate((el, n) => {el.scrollTop = n === null ? el.scrollHeight : n;},scroll);
    const result=await dlg.evaluate(el=>{
      const head=el.querySelector('.panel-heading'), body=el.querySelector('.framed-popup-body'), footer=el.querySelector('.framed-popup-footer');
      const h=head.getBoundingClientRect(), b=body.getBoundingClientRect(), f=footer.getBoundingClientRect(), p=el.getBoundingClientRect();
      return { scroll:body.scrollTop, outer:el.scrollTop, clear:h.bottom<=b.top+1&&b.bottom<=f.top+1,
        inside:p.bottom>=f.bottom-1&&p.top<=h.top+1, background:getComputedStyle(footer).backgroundColor };
    });
    expect(result.outer).toBe(0);
    expect(result.clear&&result.inside).toBe(true);
    expect(result.background).not.toBe('rgba(0, 0, 0, 0)');
    if(scroll!==0) expect(result.scroll).toBeGreaterThan(0);
  }
  await expect(page.locator('.notification-stack').getByText('Idle expedition ended')).toHaveCount(0, {timeout: 15000});
  await check(135);
  await page.screenshot({path:preview+'/02-Expedition-results.png'});
  for (const size of [{width:320,height:568},{width:852,height:393}]){
    await page.setViewportSize(size);
    await check(0); await check(null);
    await expect(dlg.getByText('The Pokémon that went on this expedition were fully healed when it ended.')).toBeInViewport();
  }
  await dlg.getByRole('button',{name:'Done',exact:true}).click();
  await expect(dlg).toHaveCount(0);
});
