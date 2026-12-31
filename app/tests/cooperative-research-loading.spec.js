import {test,expect} from "@playwright/test";
import {DatabaseSync} from "node:sqlite";
import {join} from "node:path";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {gameWeek} from "../shared/reset-clock.js";
const out=process.env.COOP_QA;
const coop="coop/research";
const deferred=()=>{let resolve;const promise=new Promise(a=>{resolve=a});return {promise,resolve}};
test("prefetch, cold slow and warm fast tab switch, authoritative refresh, retry, logout and late response isolation",async({browser,baseURL})=>{
 test.setTimeout(100000);
 const cleans=[];
 try {
  const f=await battleRoomFixture(fn=>cleans.push(fn));
  const host=(await f.ok(coop,{action:"create",name:"Fieldwork Crew"},0)).view.group;
  for(const i of [1,2]){await f.ok(coop,{action:"invite",name:f.names[i]},0);await f.ok(coop,{action:"accept",groupId:host.id},i);}
  await f.ok(coop,{action:"create",name:"Separate Crew"},4);
  const db=new DatabaseSync(join(f.dataDir,"game.sqlite"));cleans.push(()=>db.close());
  db.prepare("UPDATE coop_memberships SET start_week=? WHERE gid=?").run(gameWeek(),host.id);
  const project=(await f.ok(coop,undefined,0)).project;
  const setCounter=(i,n)=>{
   const p=JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get(f.names[i]).data);p.cooperativeResearch={[gameWeek()]:{[project.objective.id]:n}};
   db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(p),f.names[i]);
  };
  setCounter(0,project.need);setCounter(1,project.milestones[0].target);
  const ctx=await browser.newContext({baseURL,viewport:{width:393,height:852},isMobile:true,hasTouch:true,colorScheme:"dark",reducedMotion:"reduce"});
  cleans.push(()=>ctx.close());
  const page=await ctx.newPage();const errors=[];page.on("pageerror",e=>errors.push(e.message));
  let gate=deferred(),fault=false,reads=0,held=0;
  const release=()=>{gate?.resolve();gate=null};
  cleans.push(release);
  await page.route("**/api/**",async route=>{
   const r=route.request(),u=new URL(r.url()),path=u.pathname.replace("/api/","")+u.search,body=r.method()==="GET"?undefined:r.postDataJSON();
   const isRead=u.pathname==="/api/coop/research"&&body===undefined;
   if(isRead)reads++;
   const wait=isRead?gate:null,fail=isRead&&fault;
   const reply=fail?{status:503,data:{error:"Research connection interrupted."}}:await f.call(path,body,undefined,r.headers().authorization?.replace(/^Bearer /,""));
   if(wait){held++;await wait.promise;held--;}
   await route.fulfill(reply.status===204?{status:204}:{status:reply.status,json:reply.data}).catch(()=>{});
  });
  const profile=await f.ok("me",undefined,0);
  await page.addInitScript(({token,id})=>{
   localStorage.setItem("rivals.token",token);localStorage.setItem("rivals.token.server","");localStorage.setItem("rivals.whats-changed.v1","999.9.9");localStorage.setItem("rivals.appearance","dark");localStorage.setItem("rivals.refreshed-motion.v1","0");localStorage.setItem(`rivals.welcome.v1:${id}`,"1");localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","friends","oak-lab"]));
  },{token:f.tokens[0],id:profile.trainerId});
  await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
  await page.addLocatorHandler(page.locator(".region-unlock-backdrop"),popup=>popup.getByRole("button",{name:"Later",exact:true}).click());
  await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}).getByRole("button",{name:"Later",exact:true}),b=>b.click());
  await page.addLocatorHandler(page.getByRole("dialog",{name:/Season countdown|Season welcome|Season ending/}).getByRole("button",{name:"Continue",exact:true}),b=>b.click());
  await page.goto("/");
  const research=()=>page.getByRole("button",{name:"Open research",exact:true}).click();
  const tabs=page.getByRole("group",{name:"Research sections"});
  const select=()=>tabs.getByRole("button",{name:"Co-op",exact:true}).click();
  const projects=()=>tabs.getByRole("button",{name:/^Projects/}).click();
  const root=page.getByRole("region",{name:"Cooperative research"});
  const back=()=>page.getByRole("button",{name:"Back to Home",exact:true}).click();
  await research();
  await expect.poll(()=>held).toBe(1); // Prefetch starts on Projects, before selecting Co-op.
  expect(reads).toBe(1);
  await select();await expect(root).toHaveAttribute("aria-busy","true");
  await expect(page.getByText("Loading cooperative research…",{exact:true})).toHaveCount(0);
  await expect(root.getByRole("progressbar")).toHaveCount(0); // no invented progress.
  if(out)await page.screenshot({path:out+"/Cold slow request.png",scale:"css",animations:"disabled"});
  await projects();await select();expect(reads).toBe(1);await expect(root).toHaveAttribute("aria-busy","true");
  release();
  await expect(root.getByRole("heading",{name:"Fieldwork Crew"})).toBeVisible();
  const bar=root.getByRole("progressbar");const first=Number(await bar.getAttribute("aria-valuenow"));
  if(out)await page.screenshot({path:out+"/Ready project.png",scale:"css",animations:"disabled"});
  // An authoritative change is fetched after rapid tabs switch, without
  // replacing the previously displayed group or creating duplicate flights.
  setCounter(1,project.goal);
  gate=deferred();await projects();await select();
  await expect.poll(()=>held).toBe(1);
  await expect(root.getByRole("heading",{name:"Fieldwork Crew"})).toBeVisible();
  await expect(bar).toHaveAttribute("aria-valuenow",String(first));
  await expect(root).not.toHaveAttribute("aria-busy","true");
  if(out)await page.screenshot({path:out+"/Warm refresh retains group.png",scale:"css",animations:"disabled"});
  await projects();await select();expect(reads).toBe(2);
  release();await expect(bar).toHaveAttribute("aria-valuenow",String(project.goal));
  // Whole Research page reentry also uses the in-memory session view.
  await back();gate=deferred();await research();await expect.poll(()=>held).toBe(1);await select();
  await expect(root.getByRole("heading",{name:"Fieldwork Crew"})).toBeVisible();expect(reads).toBe(3);
  release();await expect.poll(()=>held).toBe(0);
  // Failure keeps actual cached data, exposes Retry.
  fault=true;await projects();await select();
  await expect(root.getByRole("alert")).toContainText("Research connection interrupted.");
  await expect(root.getByRole("heading",{name:"Fieldwork Crew"})).toBeVisible();
  fault=false;await root.getByRole("button",{name:"Retry",exact:true}).click();await expect(root.getByRole("alert")).toHaveCount(0);
  // Real sign-out with an old response held, then sign in as another trainer
  // within the same SPA. Prior private group must never cross the session.
  gate=deferred();const oldGate=gate;cleans.push(()=>oldGate.resolve());await projects();await select();await expect.poll(()=>held).toBe(1);
  await back();await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
  await page.getByRole("button",{name:"Settings",exact:true}).click();
  await page.getByRole("button",{name:"Log out",exact:true}).click();
  await page.getByRole("dialog",{name:"Log out of Pokémon Rivals?"}).getByRole("button",{name:"Log out",exact:true}).click();
  await page.getByRole("button",{name:"Sign in",exact:true}).click();
  await page.getByRole("textbox",{name:"Email address"}).fill(f.names[4]+"@example.test");
  await page.locator('input[name="password"]').fill("testing-password-123");
  await page.getByRole("button",{name:"Continue adventure"}).click();
  gate=null;fault=true;
  await research();await select();
  await expect(root.getByRole("heading",{name:"Research unavailable"})).toBeVisible();
  await expect(root.getByRole("heading",{name:"Fieldwork Crew"})).toHaveCount(0);
  fault=false;await root.getByRole("button",{name:"Retry",exact:true}).click();
  await expect(root.getByRole("heading",{name:"Separate Crew"})).toBeVisible();
  oldGate.resolve();await expect.poll(()=>held).toBe(0);
  await expect(root.getByRole("heading",{name:"Fieldwork Crew"})).toHaveCount(0);
  await expect(root.getByRole("heading",{name:"Separate Crew"})).toBeVisible();
  expect(errors).toEqual([]);
 } finally {for(const cleanup of cleans.reverse())await cleanup();}
});
