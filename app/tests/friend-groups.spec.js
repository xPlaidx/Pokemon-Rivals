import {test,expect} from '@playwright/test';
import {DatabaseSync} from 'node:sqlite';
import {setup} from '../server/test-support/hoenn-journey.js';
import {GUEST_KEY} from '../src/guest.js';
import {createMessageStore} from '../server/messages.js';
const api=process.env.RIVALS_GROUP_TEST_API,dbPath=process.env.RIVALS_GROUP_TEST_DB;
const target=route=>{const u=new URL(route.request().url());return api+u.pathname.replace(/^\/api\//,"")+u.search;};
test.skip(!api||!dbPath,'Requires disposable group API and database');
// Wait for in-flight intercepted polling requests before Playwright disposes their responses.
test.afterEach(async ({ page }) => { await page.unrouteAll({ behavior: "wait" }); });

async function call(path,body,token){const r=await fetch(api+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},body:body===undefined?undefined:JSON.stringify(body)});const d=r.status===204?null:await r.json();expect(r.ok,JSON.stringify(d)).toBe(true);return d;}
async function account(name){const r=await call('auth',{name,email:`${name}@example.test`,password:'testing-password-123',register:true});const db=new DatabaseSync(dbPath),old=JSON.parse(db.prepare('SELECT data FROM users WHERE name=?').get(name).data);const p=JSON.parse(setup().store.getItem(GUEST_KEY)).player;Object.assign(p,{name,guest:false,trainerId:old.trainerId,currentRegion:'kanto',regionsOpen:[],regionChampions:[],starterPending:false,rivalPending:false});p.trainerBattles.rival.done=[];db.prepare('UPDATE users SET data=? WHERE name=?').run(JSON.stringify({...old,...p}),name);db.close();return r.token;}
async function enter(page,token){await page.emulateMedia({reducedMotion:"reduce",colorScheme:"dark"});await page.clock.setFixedTime(new Date("2026-12-20T15:00:00Z"));page.setDefaultTimeout(10000);await page.addLocatorHandler(page.locator(".world-event-announcement"),async dialog=>{await dialog.getByRole("button",{name:"Got it",exact:true}).click()});await page.addLocatorHandler(page.locator(".catch-summary-backdrop").filter({has:page.getByRole("button",{name:"Continue",exact:true})}),async dialog=>{await dialog.getByRole("button",{name:"Continue",exact:true}).click()});await page.route('**/api/**',async route=>route.fulfill({response:await route.fetch({url:target(route)})}));await page.addInitScript(token=>{localStorage.removeItem('rivals.mode');localStorage.setItem('rivals.token',token);localStorage.setItem('rivals.token.server','');localStorage.setItem('rivals.whats-changed.v1','999.9.9');localStorage.setItem('rivals.tipsSeen.v1',JSON.stringify(['pokemon','friends','trainers','research','quests','journal','gym','idle','oak-lab']));},token);await page.goto('/');await expect(page.getByRole('navigation',{name:'Main navigation'})).toBeVisible({timeout:20000});await expect(page.locator('.opening-animation')).toHaveCount(0);}
test('three real local accounts create a named group, exchange escaped text, clear only their unread state and leave',async({page})=>{
 const id=Date.now().toString().slice(-7),alice=`GroupA${id}`,bob=`GroupB${id}`,cara=`GroupC${id}`,a=await account(alice),b=await account(bob),c=await account(cara);for(const [name,token] of [[bob,b],[cara,c]]){await call('friends/request',{name},a);await call('friends/respond',{name:alice,accept:true},token);}
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await enter(page,a);await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:/^Battles/}).click();await page.getByRole('button',{name:/Messages (and|&) groups/}).click();const dialog=page.getByRole('dialog',{name:'Messages',exact:true});const options=dialog.getByRole('button',{name:'Conversation options',exact:true});await expect(dialog.getByRole('button',{name:new RegExp('Open conversation with '+bob)})).toBeVisible();await expect(dialog.getByRole('textbox',{name:'Message',exact:true})).toHaveCount(0);const create=dialog.getByRole('button',{name:'New group',exact:true});await expect(create).toBeEnabled();await page.setViewportSize({width:852,height:393});await create.click();await dialog.getByRole('textbox',{name:'Group name'}).fill('Weekend trainers');await dialog.getByRole('checkbox',{name:bob,exact:true}).check();await dialog.getByRole('checkbox',{name:cara,exact:true}).check();await dialog.getByRole('button',{name:'Create group',exact:true}).click();await expect(dialog.locator('.message-direct-recipient')).toHaveText('Weekend trainers');await options.click();await expect(dialog.locator('.message-group-heading')).toContainText(cara);await options.click();await page.setViewportSize({width:393,height:852});
 const group=(await call('groups',undefined,a)).groups[0];const text='<img src=x onerror="window.groupXSS=1"> hello crew';await dialog.getByRole('textbox',{name:'Message',exact:true}).fill(text);await dialog.getByRole('button',{name:'Send',exact:true}).click();await expect(dialog.getByText(text,{exact:true})).toBeVisible();expect(await page.evaluate(()=>window.groupXSS)).toBeUndefined();
 // A committed send whose response is lost must retry with the same id, yielding one server row.
 let first=true;const attempts=[];await page.route('**/api/groups/send?*',async route=>{attempts.push(route.request().postDataJSON().clientId);if(first){first=false;await route.fetch({url:target(route)});await route.abort('failed');}else await route.fallback();});await dialog.getByRole('textbox',{name:'Message',exact:true}).fill('retry group message');await dialog.getByRole('button',{name:'Send',exact:true}).click();await expect(dialog.getByRole('alert')).toBeVisible();await page.waitForTimeout(2200);await expect(dialog.getByRole('alert')).toBeVisible();await dialog.getByRole('button',{name:'Send',exact:true}).click();await expect(dialog.getByRole('log').getByText('retry group message',{exact:true})).toBeVisible();await expect(dialog.getByRole('textbox',{name:'Message',exact:true})).toHaveValue('');expect(attempts).toHaveLength(2);expect(attempts[0]).toBe(attempts[1]);
 await call('groups/send',{group:group.id,text:'Hello from Cara',clientId:`browser-cara-${id}`},c);await expect(dialog.getByText('Hello from Cara',{exact:true})).toBeVisible({timeout:10000});await expect.poll(async()=>(await call('alerts',undefined,a)).groupMessages?.length||0).toBe(0);expect((await call('alerts',undefined,b)).groupMessages[0].count).toBe(3);
 for(const [width,height] of [[320,740],[393,852],[852,393]]){await page.setViewportSize({width,height});await expect(dialog.getByRole('textbox',{name:'Message',exact:true})).toBeVisible();await expect.poll(async()=>{ const box=await dialog.getByRole('button',{name:'Send',exact:true}).boundingBox(); return box ? box.y+box.height : Infinity; }).toBeLessThanOrEqual(height);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.waitForTimeout(500);await page.screenshot({path:`work/friend-groups/group-${width}.png`});}
 await options.click();await dialog.getByRole('button',{name:'Leave group',exact:true}).click();await expect(dialog.getByText('Leave this group?',{exact:true})).toBeVisible();await dialog.getByRole('button',{name:'Leave group',exact:true}).click();await expect(dialog.locator('.message-group-heading')).toHaveCount(0);expect((await call('groups',undefined,a)).groups).toHaveLength(0);expect((await call(`groups/messages?group=${group.id}`,undefined,b)).messages).toHaveLength(3);
 await page.setViewportSize({width:393,height:852});
 const next=(await call('groups/create',{name:'Notification crew',members:[alice],clientId:`notify-group-${id}`},b)).group;
 await call('groups/send',{group:next.id,text:'Open the right group',clientId:`notify-message-${id}`},b);
 await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
 const notice=page.locator('.game-notice').filter({hasText:'New messages in Notification crew.'});await expect(notice).toBeVisible({timeout:10000});await notice.click();await expect(dialog.locator('.message-direct-recipient')).toHaveText(/Notification crew/);await expect(dialog.getByText('Open the right group',{exact:true})).toBeVisible();expect(errors).toEqual([]);
});

test("a friend's Message button opens only their direct chat after a group was open", async ({ page }) => {
  const id = Date.now().toString().slice(-7), alice = `DirectA${id}`, bob = `DirectB${id}`, cara = `DirectC${id}`;
  const a = await account(alice), b = await account(bob), c = await account(cara);
  for (const [name, token] of [[bob, b], [cara, c]]) {
    await call("friends/request", { name }, a);
    await call("friends/respond", { name: alice, accept: true }, token);
  }
  await call("messages/send", { name: alice, text: "Original direct conversation", clientId: `direct-first-${id}` }, c);
  const crew = (await call("groups/create", { name: "Battle crew", members: [bob, cara], clientId: `direct-crew-${id}` }, a)).group;
  await call("groups/send", { group: crew.id, text: "In the group", clientId: `direct-group-message-${id}` }, a);
  await enter(page, a);
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Battles/ }).click();
  const inbox = page.getByRole("button", { name: /Messages (and|&) groups/ });
  const dialog = page.getByRole("dialog", { name: "Messages", exact: true });
  const picker = dialog.getByRole("combobox", { name: "Message conversation" });
  await inbox.click();
  await dialog.getByRole("button",{name:/Open conversation with Battle crew/}).click();
  await expect(dialog.getByText("In the group", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Back to conversations" }).click();
  await dialog.getByRole("button", { name: "Back", exact:true }).click();
  await page.getByRole("button", { name: `Message ${cara}`, exact: true }).click();
  await expect(dialog.locator(".message-direct-recipient")).toContainText(cara);
  await expect(picker).toHaveCount(0);
  await expect(dialog.getByText("Original direct conversation", { exact: true })).toBeVisible();
  await expect(dialog.getByText("In the group", { exact: true })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Conversation options" }).click();
  await expect(dialog.getByRole("button", { name: "New group", exact: true })).toHaveCount(0);
  await expect.poll(async () => (await call("alerts", undefined, a)).messages?.length || 0).toBe(0);
  await dialog.getByRole("textbox", { name: "Message", exact: true }).fill("Direct reply");
  await dialog.getByRole("button", { name: "Send", exact: true }).click();
  await expect(dialog.getByText("Direct reply", { exact: true })).toBeVisible();
  expect((await call(`messages?with=${alice}`, undefined, c)).messages.at(-1).text).toBe("Direct reply");
  expect((await call(`messages?with=${alice}`, undefined, b)).messages).toHaveLength(0);
  expect((await call(`groups/messages?group=${crew.id}`, undefined, b)).messages.map(m => m.text)).toEqual(["In the group"]);
});

test("messages keep drafts by conversation, respect history scroll and leave room above the keyboard", async ({ page }) => {
  const suffix = Date.now().toString().slice(-7);
  const owner = "ChatTrainer", scout = "Maya", rival = "Ethan";
  const a = await account(owner), b = await account(scout), c = await account(rival);
  for (const [name, token] of [[scout, b], [rival, c]]) {
    await call("friends/request", { name }, a);
    await call("friends/respond", { name: owner, accept: true }, token);
  }
  const db = new DatabaseSync(dbPath);
  try {
    const messages = createMessageStore(db);
    for (let i = 1; i <= 22; i++)
      messages.send(i % 2 ? scout : owner, i % 2 ? owner : scout,
        `Training log ${i}: Ready for another round?`, `history-${suffix}-${i}`, Date.now() - (30 - i) * 60_000);
  } finally { db.close(); }
  await page.setViewportSize({ width: 393, height: 852 });
  await enter(page, a);
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Battles/ }).click();
  await page.getByRole("button", { name: /Messages (and|&) groups/ }).click();
  const dialog = page.getByRole("dialog", { name: "Messages", exact: true });
  const stream = dialog.getByRole("log", { name: "Conversation" });
  const compose = dialog.getByRole("textbox", { name: "Message", exact: true });
  const choose = async name => {
    const back=dialog.getByRole("button",{name:"Back to conversations"});
    if(await back.isVisible()) await back.click();
    await dialog.getByRole("button",{name:new RegExp("Open conversation with "+name)}).click();
  };
  await choose(scout);
  await expect(stream.getByText(/Training log 22:/)).toBeInViewport();
  await compose.fill("Draft for my first friend");
  await choose(rival);
  await expect(compose).toHaveValue("");
  await compose.fill("Different friend, different draft");
  await choose(scout);
  await expect(compose).toHaveValue("Draft for my first friend");
  await expect(stream.getByText(/Training log 22:/)).toBeInViewport();
  await stream.evaluate(el => { el.scrollTop = 0; });
  const jump = dialog.getByRole("button", { name: /Jump to latest/ });
  await expect(jump).toBeVisible();
  await call("messages/send", { name: owner, text: "New message while reading", clientId: "new-message-" + suffix }, b);
  const incoming = stream.getByText("New message while reading");
  await expect(incoming).toHaveCount(1);
  await expect(incoming).not.toBeInViewport();
  expect((await call("alerts", undefined, a)).messages[0].count).toBe(1);
  await jump.click();
  await expect(incoming).toBeInViewport();
  await expect.poll(async () => (await call("alerts", undefined, a)).messages?.length || 0).toBe(0);

  const quick = dialog.getByRole("button", { name: "Quick replies", exact: true });
  await expect(dialog.getByRole("button", { name: "GG!", exact: true })).toHaveCount(0);
  await quick.click();
  await expect(dialog.getByRole("button", { name: "GG!", exact: true })).toBeVisible();
  await quick.click();
  if (process.env.RIVALS_MESSAGES_PREVIEW)
    await page.screenshot({ path: process.env.RIVALS_MESSAGES_PREVIEW, animations: "disabled" });
  await compose.focus();
  await page.evaluate(() => {
    Object.defineProperty(window.visualViewport, "height", { configurable: true, get: () => 325 });
    Object.defineProperty(window.visualViewport, "offsetTop", { configurable: true, get: () => window.chatViewportOffset });
    window.chatViewportOffset = 0;
    window.visualViewport.dispatchEvent(new Event("resize"));
    window.visualViewport.dispatchEvent(new Event("scroll"));
    // The generic keyboard overlay may still describe an earlier frame during iOS's focus-pan animation.
    document.documentElement.dataset.keyboard = "up";
    // Chromium has no native status bar. Give it the iPhone safe area independently of the keyboard pan.
    document.documentElement.style.setProperty("--safe-top", "59px");
    document.documentElement.style.setProperty("--kb-top", "0px");
    document.documentElement.style.setProperty("--kb-vh", "325px");
  });
  const send = dialog.getByRole("button", { name: "Send", exact: true });
  const close = dialog.getByRole("button", { name: "Back to conversations", exact: true });
  for (const visibleTop of [0, 246, 0]) {
    await page.evaluate(top => {
      window.chatViewportOffset = top;
      window.visualViewport.dispatchEvent(new Event("scroll"));
    }, visibleTop);
    await expect.poll(async () => (await dialog.boundingBox())?.y ?? -1)
      .toBeGreaterThanOrEqual(visibleTop);
    await expect.poll(async () => (await close.boundingBox())?.y ?? -1)
      .toBeGreaterThanOrEqual(visibleTop + 59);
    await expect.poll(async () => {
      const box = await send.boundingBox();
      return box ? box.y + box.height : Infinity;
    }).toBeLessThanOrEqual(visibleTop + 325);
  }
  // The tall status bar and two-line draft still leave room to read messages.
  expect((await stream.boundingBox()).height).toBeGreaterThan(120);
  await expect(dialog).not.toHaveClass(/\\bpopup-panel\\b/);
  await send.click();
  await expect(compose).toBeFocused();
  await expect(compose).toHaveValue("");
  await expect(stream.getByText("Draft for my first friend")).toBeVisible();
});

test("Messages screen lists previews, unread counts, search and preserves the conversation", async ({page},info)=>{
  const stamp=Date.now().toString().slice(-6), aName="Avery", bName="Riley", cName="Quinn";
  const a=await account(aName), b=await account(bName), c=await account(cName);
  for(const [name,token] of [[bName,b],[cName,c]]){
    await call("friends/request",{name},a);
    await call("friends/respond",{name:aName,accept:true},token);
  }
  await call("messages/send",{name:aName,text:"Ready for another battle?",clientId:"inbox-maya-1-"+stamp},b);
  await call("messages/send",{name:aName,text:"I found a shiny today!",clientId:"inbox-maya-2-"+stamp},b);
  await call("messages/send",{name:cName,text:"Great match yesterday.",clientId:"inbox-ethan-"+stamp},a);
  await call("friends/request",{name:cName},b);await call("friends/respond",{name:bName,accept:true},c);
  const group=(await call("groups/create",{name:"Frontier crew",members:[aName,cName],clientId:"inbox-group-"+stamp},b)).group;
  await call("groups/send",{group:group.id,text:"Anyone up for doubles?",clientId:"inbox-group-send-"+stamp},b);
  await enter(page,a);
  await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
  await page.getByRole("button",{name:/Messages (and|&) groups/}).click();
  const dialog=page.getByRole("dialog",{name:"Messages",exact:true});
  await expect(dialog.getByRole("button",{name:new RegExp("Open conversation with "+bName+", 2 unread")})).toBeVisible();
  await expect(dialog.getByText("I found a shiny today!",{exact:true})).toBeVisible();
  await expect(dialog.getByText("You: Great match yesterday.",{exact:true})).toBeVisible();
  await expect(dialog.getByRole("button",{name:/Open conversation with Frontier crew, 1 unread/})).toBeVisible();
  await page.screenshot({path:info.outputPath("Inbox.png"),animations:"disabled",scale:"css"});
  await dialog.getByRole("searchbox",{name:"Search conversations"}).fill("shiny");
  await expect(dialog.getByRole("button",{name:/Open conversation with Frontier crew/})).toHaveCount(0);
  await dialog.getByRole("button",{name:new RegExp("Open conversation with "+bName)}).click();
  await expect(dialog.getByText("I found a shiny today!",{exact:true})).toBeVisible();
  await dialog.getByRole("textbox",{name:"Message",exact:true}).fill("That’s awesome! Let's battle later.");
  await dialog.getByRole("button",{name:"Send",exact:true}).click();
  await expect(dialog.getByRole("log",{name:"Conversation"}).getByText("That’s awesome! Let's battle later.",{exact:true})).toBeVisible();
  await expect(dialog.getByRole("textbox",{name:"Message",exact:true})).toHaveValue("");
  await expect.poll(async()=>(await dialog.locator(".message-composer").boundingBox())?.y||0).toBeGreaterThan(740);
  await dialog.getByRole("textbox",{name:"Message",exact:true}).blur();
  await page.screenshot({path:info.outputPath("Conversation.png"),animations:"disabled",scale:"css"});
  await expect.poll(async()=>(await call("alerts",undefined,a)).messages?.length||0).toBe(0);
  await dialog.getByRole("button",{name:"Back to conversations"}).click();
  // The existing inbox filter is intentionally preserved on return. The latest
  // preview now differs from the earlier “shiny” message, so clear the query
  // before asserting the newly updated conversation preview.
  await expect(dialog.getByRole("searchbox",{name:"Search conversations"})).toHaveValue("shiny");
  await dialog.getByRole("searchbox",{name:"Search conversations"}).fill("");
  await expect(dialog.getByText("You: That’s awesome! Let's battle later.",{exact:true})).toBeVisible();
  await expect(dialog.getByRole("button",{name:/Open conversation with Frontier crew, 1 unread/})).toBeVisible();
  await dialog.getByRole("button",{name:/Open conversation with Frontier crew/}).click();
  await expect(dialog.getByText("Anyone up for doubles?",{exact:true})).toBeVisible();
  await dialog.getByRole("button",{name:"Back to conversations"}).click();
  await dialog.getByRole("button",{name:"Back",exact:true}).click();
  await expect(dialog).toHaveCount(0);
});

test('group and direct reaction pickers use the real API, including live grouped totals and toggle after reload',async({page},info)=>{
 const stamp=Date.now().toString().slice(-7), alice='ReactA'+stamp,bob='ReactB'+stamp,cara='ReactC'+stamp;
 const a=await account(alice),b=await account(bob),c=await account(cara);
 for(const [name,token] of [[bob,b],[cara,c]]){await call('friends/request',{name},a);await call('friends/respond',{name:alice,accept:true},token);}
 const group=(await call('groups/create',{name:'Testing crew',members:[bob,cara],clientId:'react-group-'+stamp},a)).group;
 const message=(await call('groups/send',{group:group.id,text:'Anyone up for Battle Pyramid?',clientId:'react-msg-'+stamp},b)).message;
 await call('groups/send',{group:group.id,text:'Count me in!',clientId:'react-mine-'+stamp},a);
 await call('messages/send',{name:alice,text:'Direct message',clientId:'react-dm-'+stamp},b);
 await enter(page,a);
 async function openGroup(){
   await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:/^Battles/}).click();
   await page.getByRole('button',{name:/Messages (and|&) groups/}).click();
   const d=page.getByRole('dialog',{name:'Messages',exact:true});
   await d.getByRole('button',{name:/Open conversation with Testing crew/}).click();
   return d;
 }
 let dialog=await openGroup(), bubble=dialog.locator('.friend-message').filter({hasText:'Anyone up for Battle Pyramid?'});
 await bubble.getByText('Anyone up for Battle Pyramid?',{exact:true}).tap();
 await expect(bubble.getByRole('button',{name:'React 👍'})).toBeVisible();
 await page.screenshot({path:info.outputPath('GroupPicker.png'),animations:'disabled',scale:'css'});
 await bubble.getByRole('button',{name:'React 👍'}).click();
 await expect(bubble.locator('.message-reactions')).toHaveText('👍');
 await call('groups/react',{group:group.id,id:message.id,emoji:'👍'},c);
 await expect(bubble.locator('.message-reactions')).toHaveText('👍 2');
 await page.screenshot({path:info.outputPath('GroupCount.png'),animations:'disabled',scale:'css'});
 await bubble.getByText('Anyone up for Battle Pyramid?',{exact:true}).tap();
 await bubble.getByRole('button',{name:'React ❤️'}).click();
 await expect(bubble.locator('.message-reactions')).toContainText('❤️');
 await expect(bubble.locator('.message-reactions')).toContainText('👍');
 const own=dialog.locator('.friend-message').filter({hasText:'Count me in!'});
 await own.getByText('Count me in!',{exact:true}).tap();
 await expect(own.getByRole('button',{name:'Delete'})).toHaveCount(0);
 await expect(own.getByRole('button',{name:'React ❤️'})).toBeVisible();
 await page.reload();
 dialog=await openGroup();bubble=dialog.locator('.friend-message').filter({hasText:'Anyone up for Battle Pyramid?'});
 await expect(bubble.locator('.message-reactions')).toContainText('❤️');
 await bubble.getByText('Anyone up for Battle Pyramid?',{exact:true}).tap();
 await bubble.getByRole('button',{name:'React ❤️'}).click();
 await expect(bubble.locator('.message-reactions')).toHaveText('👍');
 await dialog.getByRole('button',{name:'Back to conversations'}).click();
 await dialog.getByRole('button',{name:new RegExp('Open conversation with '+bob)}).click();
 const dm=dialog.locator('.friend-message').filter({hasText:'Direct message'});
 await dm.getByText('Direct message',{exact:true}).tap();
 await dm.getByRole('button',{name:'React 👍'}).click();
 await expect(dm.locator('.message-reactions')).toHaveText('👍');
});
