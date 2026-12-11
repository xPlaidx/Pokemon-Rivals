import {test,expect} from '@playwright/test';
import {DatabaseSync} from 'node:sqlite';
import {setup} from '../server/test-support/hoenn-journey.js';
import {GUEST_KEY} from '../src/guest.js';
const api=process.env.RIVALS_GROUP_TEST_API,dbPath=process.env.RIVALS_GROUP_TEST_DB;
const target=route=>{const u=new URL(route.request().url());return api+u.pathname.replace(/^\/api\//,"")+u.search;};
test.skip(!api||!dbPath,'Requires disposable Rivals test API and database');
async function call(path,body,token){const r=await fetch(api+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},body:body===undefined?undefined:JSON.stringify(body)});const d=r.status===204?null:await r.json();expect(r.ok,JSON.stringify(d)).toBe(true);return d;}
async function account(name){const r=await call('auth',{name,email:`${name}@example.test`,password:'testing-password-123',register:true});const db=new DatabaseSync(dbPath),old=JSON.parse(db.prepare('SELECT data FROM users WHERE name=?').get(name).data);const p=JSON.parse(setup().store.getItem(GUEST_KEY)).player;Object.assign(p,{name,guest:false,trainerId:old.trainerId,currentRegion:'kanto',regionsOpen:[],regionChampions:[],starterPending:false,rivalPending:false});p.trainerBattles.rival.done=[];db.prepare('UPDATE users SET data=? WHERE name=?').run(JSON.stringify({...old,...p}),name);db.close();return r.token;}
async function enter(page,token){page.setDefaultTimeout(10000);await page.route('**/api/**',async route=>route.fulfill({response:await route.fetch({url:target(route)})}));await page.addInitScript(token=>{localStorage.removeItem('rivals.mode');localStorage.setItem('rivals.token',token);localStorage.setItem('rivals.token.server','');localStorage.setItem('rivals.whats-changed.v1','999.9.9');localStorage.setItem('rivals.tipsSeen.v1',JSON.stringify(['pokemon','friends','trainers','research','quests','journal','gym','idle','oak-lab']));},token);await page.goto('/');await expect(page.getByRole('navigation',{name:'Main navigation'})).toBeVisible();await expect(page.locator('.opening-animation')).toHaveCount(0);}

test("crossed offers reuse the first trade and the friend action reopens it", async ({page}) => {
  const suffix = Date.now().toString().slice(-7);
  const alice = `TradeA${suffix}`, bob = `TradeB${suffix}`;
  const a = await account(alice), b = await account(bob);
  await call("friends/request", {name:bob}, a);
  await call("friends/respond", {name:alice,accept:true}, b);
  const player = JSON.parse(setup().store.getItem(GUEST_KEY)).player;
  const choice = player.party.find(p => !player.teamIds.includes(p.id)) || player.party[1];
  const original = await call("trades/offer", {name:bob,id:choice.id}, a);
  const duplicate = await call("trades/offer", {name:bob,id:"stale-id"}, a);
  const crossed = await call("trades/offer", {name:alice,id:choice.id}, b);
  expect(duplicate.id).toBe(original.id);
  expect(duplicate.mine.id).toBe(choice.id);
  expect(crossed.id).toBe(original.id);
  expect(crossed.mine).toBeNull();
  expect(crossed.theirs.id).toBe(choice.id);
  expect((await call("trades",undefined,b)).trades).toHaveLength(1);

  await page.setViewportSize({width:393,height:852});
  await enter(page,b);
  await Promise.all([page.waitForResponse(r => /\/api\/trades(?:\?.*)?$/.test(r.url())),
    page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click()]);
  const trade = page.getByRole("button",{name:`Trade with ${alice}`,exact:true});
  let unblock, started;
  const requested = new Promise(resolve => { started = resolve; });
  const delayed = new Promise(resolve => { unblock = resolve; });
  await page.route(/\/api\/trades(?:\?.*)?$/, async route => {
    started();
    await delayed;
    await route.fallback();
  }, {times:1});
  try {
    await trade.click();
    await requested;
    await expect(trade).toBeVisible();
    await expect(page.getByText("Checking for an existing offer…")).toHaveCount(0);
    await expect(page.locator(".trade-screen")).toHaveCount(0);
    await expect(page.getByRole("heading",{name:"Choose Pokémon"})).toHaveCount(0);
  } finally { unblock(); }
  await expect(page.getByText(`${alice} offered a Pokémon. Choose one to trade back.`)).toBeVisible();
  await page.getByRole("button",{name:"Back to Battles",exact:true}).click();
  await trade.click();
  await expect(page.getByText(`${alice} offered a Pokémon. Choose one to trade back.`)).toBeVisible();
  expect((await call("trades",undefined,b)).trades.map(t=>t.id)).toEqual([original.id]);
});

test("a failed trade lookup keeps Battles open; retry opens a new offer only after a fresh lookup", async ({page}) => {
  const suffix = Date.now().toString().slice(-7);
  const alice = `RetryA${suffix}`, bob = `RetryB${suffix}`;
  const a = await account(alice), b = await account(bob);
  await call("friends/request", {name:bob}, a);
  await call("friends/respond", {name:alice,accept:true}, b);
  await enter(page,b);
  const nav = page.getByRole("navigation",{name:"Main navigation"});
  await Promise.all([page.waitForResponse(r => /\/api\/trades(?:\?.*)?$/.test(r.url())),
    nav.getByRole("button",{name:/^Battles/}).click()]);
  const trade = page.getByRole("button",{name:`Trade with ${alice}`,exact:true});
  await page.route(/\/api\/trades(?:\?.*)?$/, route => route.fulfill({
    status: 503,
    json: {error: "Unavailable"},
  }), {times:1});
  await trade.click();
  await expect(page.getByText(/Couldn’t check for an existing offer/)).toBeVisible();
  await expect(trade).toBeVisible();
  await expect(page.getByRole("heading",{name:"Choose Pokémon"})).toHaveCount(0);

  let unblock, started;
  const requested = new Promise(resolve => { started = resolve; });
  const delayed = new Promise(resolve => { unblock = resolve; });
  await page.route(/\/api\/trades(?:\?.*)?$/, async route => {
    started();
    await delayed;
    await route.fallback();
  }, {times:1});
  try {
    await trade.click();
    await requested;
    await nav.getByRole("button",{name:/^Home/}).click();
    const response = page.waitForResponse(r => /\/api\/trades(?:\?.*)?$/.test(r.url()) && r.ok());
    unblock();
    await response;
  } finally { unblock(); }
  await expect(nav.getByRole("button",{name:/^Home/})).toHaveAttribute("aria-current","page");
  await expect(page.getByRole("heading",{name:"Choose Pokémon"})).toHaveCount(0);

  await nav.getByRole("button",{name:/^Battles/}).click();
  await trade.click();
  await expect(page.getByRole("heading",{name:"Choose Pokémon"})).toBeVisible();
  expect((await call("trades",undefined,b)).trades).toHaveLength(0);
});
