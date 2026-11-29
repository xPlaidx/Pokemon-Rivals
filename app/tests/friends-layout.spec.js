import {test,expect} from '@playwright/test';
test('friends can watch a live battle without battle controls',async({page})=>{
 await page.goto('/tests/fixtures/friends-layout.html');
 await page.getByRole('button',{name:'Watch',exact:true}).click();
 const view=page.getByRole('dialog',{name:'Watch friend battle'});
 await expect(view).toContainText('Live · Turn 4');
 await expect(view).toContainText('Pikachu used Thunderbolt!');
 await expect(view.getByLabel('Pikachu HP: 75%')).toBeVisible();
 await expect(view.getByRole('button',{name:/Fight|Switch|Forfeit/})).toHaveCount(0);
 await view.getByRole('button',{name:'Close spectator view'}).click();
 await expect(view).toHaveCount(0);
});
test('Friends use aligned touch targets at phone sizes and all local actions keep working',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/tests/fixtures/friends-layout.html');await expect(page.locator('.friend-list .friend-row')).toHaveCount(3);
 for(const size of [{width:393,height:852},{width:320,height:568},{width:852,height:393}]) {
  await page.setViewportSize(size);
  await page.screenshot({path:`work/friends-location-stages/friends-${size.width}.png`,fullPage:true});
  for(const row of await page.locator('.friend-list .friend-row').all()) {
   const buttons=await row.locator('.friend-actions button').evaluateAll(nodes=>nodes.map(e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height};}));
   expect(buttons).toHaveLength(3);expect(Math.max(...buttons.map(b=>b.y))-Math.min(...buttons.map(b=>b.y))).toBeLessThan(1);
   expect(Math.max(...buttons.map(b=>b.w))-Math.min(...buttons.map(b=>b.w))).toBeLessThan(1);
   expect(buttons.every(b=>b.h>=44&&b.x>=0&&b.x+b.w<=size.width)).toBe(true);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:`work/friends-location-stages/friends-${size.width}.png`,fullPage:true});
 }
 await page.getByRole('button',{name:'Message Boss',exact:true}).click();await expect(page.getByRole('status')).toHaveText('Message Boss');
 await page.getByRole('button',{name:'Trade with Grant',exact:true}).click();await expect(page.getByRole('status')).toHaveText('Trade Grant');
 await page.getByRole('button',{name:'Battle Boss',exact:true}).click();await expect(page.getByRole('button',{name:'Battle Boss',exact:true})).toBeDisabled();
 await page.getByRole('button',{name:"Grant's trainer card",exact:true}).click();await expect(page.getByRole('dialog',{name:"Grant's trainer card",exact:true})).toBeVisible();await page.getByRole('button',{name:'Close trainer card',exact:true}).click();
 await page.getByRole('button',{name:'Accept',exact:true}).click();await expect(page.getByRole('status')).toHaveText('Accept Maya');
 await page.getByRole('button',{name:'Cancel',exact:true}).click();await expect(page.getByRole('status')).toHaveText('Cancel Ethan');
 expect(errors).toEqual([]);
});
