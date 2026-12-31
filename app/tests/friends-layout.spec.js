import {test,expect} from '@playwright/test';
test('friends can watch a live battle without battle controls',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('rivals.spectator-mode.v1','cinematic'));
 await page.goto('/tests/fixtures/friends-layout.html');
 await page.getByRole('button',{name:'Watch',exact:true}).click();
 const view=page.getByRole('dialog',{name:'Watch friend battle'});
 await expect(view).toContainText('Live · Turn 4');
 await expect(view.getByText("1.25×",{exact:true})).toBeVisible();
 await expect(view.locator(".battle-canvas")).toBeVisible();
 await expect(view.getByRole("group",{name:"Spectator viewing mode"})).toHaveCount(0);
 await expect(view.getByRole("button",{name:"Cinematic",exact:true})).toHaveCount(0);
 await expect(view.getByLabel("Switch spectator viewpoint")).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>localStorage.getItem("rivals.spectator-mode.v1"))).toBeNull();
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
   expect(buttons.every(b=>b.h>=44&&b.w>=44&&b.x>=0&&b.x+b.w<=size.width)).toBe(true);
   const identity=await row.locator('.friend-open').boundingBox();
   const bounds=await row.boundingBox();
   expect(identity.x+identity.width).toBeLessThan(buttons[0].x);
   expect(Math.abs(identity.y+identity.height/2-buttons[0].y-buttons[0].h/2)).toBeLessThan(1);
   expect(bounds.height).toBeGreaterThanOrEqual(64);
   expect(bounds.height).toBeLessThan(82);
   const text=await row.locator('.friend-name').boundingBox();
   expect(text.x+text.width).toBeLessThan(buttons[0].x);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:`work/friends-location-stages/friends-${size.width}.png`,fullPage:true});
 }
 await expect(page.getByRole('button',{name:'Message Quinn',exact:true})).toHaveAccessibleDescription('2 unread messages');
 await page.getByRole('button',{name:'Message Quinn',exact:true}).click();await expect(page.getByRole('status')).toHaveText('Message Quinn');
 await page.getByRole('button',{name:'Trade with Riley',exact:true}).click();await expect(page.getByRole('status')).toHaveText('Trade Riley');
 await page.getByRole('button',{name:'Battle Quinn',exact:true}).click();await expect(page.getByRole('button',{name:'Battle Quinn',exact:true})).toBeDisabled();
 await expect(page.getByRole('button',{name:'Battle Quinn',exact:true})).toHaveAccessibleDescription('Waiting for response');
 await page.getByRole('button',{name:"Riley's trainer card",exact:true}).click();await expect(page.getByRole('dialog',{name:"Riley's trainer card",exact:true})).toBeVisible();await page.getByRole('button',{name:'Close trainer card',exact:true}).click();
 await page.getByRole('button',{name:'Accept',exact:true}).click();await expect(page.getByRole('status')).toHaveText('Accept Maya');
 await page.getByRole('button',{name:'Cancel',exact:true}).click();await expect(page.getByRole('status')).toHaveText('Cancel Ethan');
 expect(errors).toEqual([]);
});

test('Friends collapse keeps the online pill and independent header actions after reopening', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 650 });
  await page.goto('/tests/fixtures/friends-layout.html');
  const toggle = page.getByRole('button', { name: 'Friends, 1 friend online' });
  const messages = page.getByRole('button', { name: 'Messages and groups, 2 unread' });
  const add = page.getByRole('button', { name: '+ Add', exact: true });
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(toggle.locator('svg path')).toHaveAttribute('d', 'm6 9 6 6 6-6');
  await expect(toggle.locator('.friends-online')).toHaveCSS('min-height', '36px');
  await expect(toggle.locator('.friends-online i')).toHaveCSS('width', '8px');
  await expect(toggle.locator('.friends-online i')).toHaveCSS('height', '8px');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle.locator('svg path')).toHaveAttribute('d', 'm9 5 7 7-7 7');
  await expect(toggle.locator('.friends-online')).toHaveText('1');
  await expect(page.getByRole('button', { name: 'Message Quinn' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Accept', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Wishlist', exact: true })).toHaveCount(0);
  await messages.click();
  await expect(page.getByRole('status')).toHaveText('Messages');
  await add.click();
  await expect(page.getByRole('textbox', { name: 'Add a friend by their name' })).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await toggle.click();
  await page.reload();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  for (const control of [toggle, messages, add]) {
    const rect = await control.boundingBox();
    expect(rect.x + rect.width).toBeLessThanOrEqual(320);
    expect(rect.height).toBeGreaterThanOrEqual(44);
  }
  await toggle.click();
  await expect(page.getByRole('button', { name: 'Message Quinn' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Accept', exact: true })).toBeVisible();
});

test('Messages sits beside Add in Friends header and own Wishlist follows all rows below divider', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 650 });
  await page.goto('/tests/fixtures/friends-layout.html');
  const panel = page.locator('.friends-panel');
  const messages = panel.locator('.friends-heading').getByRole('button', { name: 'Messages and groups, 2 unread' });
  const wishlist = panel.getByRole('button', { name: 'Wishlist', exact: true });
  const add = panel.getByRole('button', { name: '+ Add', exact: true });
  await expect(page.locator('.battles-heading').getByRole('button', { name: /Messages and groups/ })).toHaveCount(0);
  await expect(messages.locator('svg')).toBeVisible();
  await expect(messages.locator('.message-count-badge')).toHaveText('2');
  await expect(panel.getByRole('button', { name: 'Message Quinn' })).toBeVisible();
  const picks = panel.getByRole('group', { name: 'Pokémon on your wishlist' });
  const [w, a, p, m, last] = await Promise.all([wishlist, add, picks, messages, panel.locator(".friend-requests").last()].map(el => el.boundingBox()));
  expect(Math.abs(m.y - a.y)).toBeLessThan(3);
  expect(m.x + m.width).toBeLessThan(a.x);
  expect(w.y).toBeGreaterThan(last.y + last.height);
  await expect(panel.locator(".trade-wishlist-own")).toHaveCSS("border-top-width","1px");
  expect(a.x + a.width).toBeLessThanOrEqual(320);
  expect(p.y).toBeGreaterThanOrEqual(w.y+w.height);
  const footer=await panel.locator('.trade-wishlist-own').boundingBox();
  expect(Math.abs(w.x+w.width/2-footer.x-footer.width/2)).toBeLessThan(1);
  expect(Math.abs(p.x+p.width/2-footer.x-footer.width/2)).toBeLessThan(1);
  expect(p.x + p.width).toBeLessThanOrEqual(320);
  expect(w.height).toBeGreaterThanOrEqual(44);
  await expect(picks).toContainText('Sudowoodo');
  await expect(picks).toContainText('Eevee');
  await wishlist.click();
  await expect(page.getByRole('dialog', { name: 'Trade wishlist' })).toBeVisible();
});
