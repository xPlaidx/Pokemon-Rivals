import {test,expect} from "@playwright/test";
import {DatabaseSync} from "node:sqlite";
import {join} from "node:path";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {gameWeek} from "../shared/reset-clock.js";
const out=process.env.COOP_QA;
const testPath="coop/research";
test("actual Research UI: create, invite, accept, current project, claims and group controls",async({browser,baseURL})=>{
 test.setTimeout(90000);
 const cleans=[];
 try{
  const f=await battleRoomFixture(fn=>cleans.push(fn),{seedPlayer:p=>{p.research=16520;p.avatar="brendan";}});
  async function open(i){
   const c=await browser.newContext({baseURL,viewport:{width:393,height:852},isMobile:true,hasTouch:true,colorScheme:"dark",reducedMotion:"reduce"});
   cleans.push(()=>c.close());const page=await c.newPage();page.on("pageerror",err=>console.log("PAGE ERROR",err.message));
   await page.route("**/api/**",async route=>{const r=route.request(),u=new URL(r.url()),path=u.pathname.replace("/api/","")+u.search;const result=await f.call(path,r.method()==="GET"?undefined:r.postDataJSON(),undefined,r.headers().authorization?.replace(/^Bearer /,""));await route.fulfill(result.status===204?{status:204}:{status:result.status,json:result.data});});
   const p=await f.ok("me",undefined,i);
   await page.addInitScript(({token,id})=>{localStorage.setItem("rivals.token",token);localStorage.setItem("rivals.token.server","");localStorage.setItem("rivals.whats-changed.v1","999.9.9");localStorage.setItem("rivals.appearance","dark");localStorage.setItem("rivals.refreshed-motion.v1","0");localStorage.setItem(`rivals.welcome.v1:${id}`,"1");localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","friends","oak-lab"]));},{token:f.tokens[i],id:p.trainerId||p.name});
   await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
   await page.addLocatorHandler(page.locator(".region-unlock-backdrop"),popup=>popup.getByRole("button",{name:"Later",exact:true}).click());
   await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}).getByRole("button",{name:"Later",exact:true}),b=>b.click());
   await page.addLocatorHandler(page.getByRole("dialog",{name:/Season countdown|Season welcome|Season ending/}).getByRole("button",{name:"Continue",exact:true}),b=>b.click());
   await page.goto("/");await page.getByRole("button",{name:"Open research",exact:true}).click();
   const tabs=page.getByRole("group",{name:"Research sections"});
   await expect(tabs.getByRole("button")).toHaveCount(4);
   await expect(page.getByRole("heading",{name:"Daily requests"})).toBeVisible();
   if(i===0&&out)await page.screenshot({path:out+"/Combined Projects.png",scale:"css",animations:"disabled"});
   await tabs.getByRole("button",{name:"Co-op",exact:true}).click();
   await expect(page.getByRole("region",{name:"Cooperative research"})).toBeVisible();return page;
  }
  const host=await open(0);const root=host.getByRole("region",{name:"Cooperative research"});
  await root.getByPlaceholder("Fieldwork Crew").fill("Fieldwork Crew");
  await root.getByRole("button",{name:"Create group",exact:true}).click();
  await expect(root.getByRole("heading",{name:"Fieldwork Crew"})).toBeVisible();
  await root.getByRole("button",{name:"Manage"}).click();const group=host.getByRole("dialog",{name:"Research group"});
  await group.getByRole("button",{name:"Invite",exact:true}).click();
  const invite=host.getByRole("dialog",{name:"Invite a friend"});
  for(const name of f.names.slice(1,3)){
   await invite.locator(".coop-group-member").filter({hasText:name}).getByRole("button",{name:"Invite",exact:true}).click();
   await expect(invite.getByText(name,{exact:true})).toHaveCount(0);
  }
  await invite.getByRole("button",{name:"Back to group"}).click();
  await expect(group.getByText("Invitation pending")).toHaveCount(2);
  if(out)await host.screenshot({path:out+"/Private group invites.png",scale:"css",animations:"disabled"});
  await group.getByRole("button",{name:"Close Research group"}).click();
  const rival=await open(1);
  await rival.getByRole("button",{name:"Join",exact:true}).click();
  await expect(rival.getByRole("heading",{name:"Fieldwork Crew"})).toBeVisible();
  await f.ok(testPath,{action:"accept",groupId:(await f.ok(testPath,undefined,0)).group.id},2);
  const db=new DatabaseSync(join(f.dataDir,"game.sqlite"));cleans.push(()=>db.close());
  db.prepare("UPDATE coop_memberships SET start_week=?").run(gameWeek());
  const initial=(await f.ok(testPath,undefined,0)).project;
  expect(initial.members).toHaveLength(3);
  for(const i of [0,1,2]){
   const p=JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get(f.names[i]).data);
   p.cooperativeResearch={[gameWeek()]:{[initial.objective.id]:i===0?initial.need:i===1?Math.ceil(initial.goal*.6):0}};
   db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(p),f.names[i]);
  }
  await host.getByRole("group",{name:"Research sections"}).getByRole("button",{name:/^Projects/}).click();
  await host.getByRole("group",{name:"Research sections"}).getByRole("button",{name:"Co-op"}).click();
  await expect(root.getByText("Rewards eligible",{exact:true})).toBeVisible();
  await expect(root.getByRole("progressbar")).toHaveAttribute("aria-valuemax",String(initial.goal));
  if(out)await host.screenshot({path:out+"/Weekly project.png",scale:"css",animations:"disabled"});
  await root.getByRole("button",{name:/View rewards/}).click();
  const rewards=host.getByRole("dialog",{name:"Weekly rewards"});
  await expect(rewards.getByRole("button",{name:/Claim [12] rewards?/})).toBeEnabled();
  if(out)await host.screenshot({path:out+"/Weekly rewards.png",scale:"css",animations:"disabled"});
  await rewards.getByRole("button",{name:/Claim [12] rewards?/}).click();
  await expect.poll(async()=>(await f.ok(testPath,undefined,0)).project.milestones.filter(m=>m.claimed).length).toBeGreaterThan(0);
  await expect(rewards.getByRole("button",{name:"Rewards claimed"})).toBeDisabled();
  await expect(rewards.getByRole("status")).toContainText("Rewards collected");
  await rewards.getByRole("button",{name:"Close Weekly rewards"}).click();
  await root.getByRole("button",{name:"Manage"}).click();
  await group.getByRole("switch",{name:"Join next week's project"}).click();
  await expect(group.getByRole("switch")).toHaveAttribute("aria-checked","false");
  // Changing next week's opt-in must not remove the current project.
  expect((await f.ok(testPath,undefined,0)).project.members).toHaveLength(3);
 }finally{for(const cleanup of cleans.reverse())await cleanup();}
});
