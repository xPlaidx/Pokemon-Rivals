import {test,expect} from "@playwright/test";
const out=process.env.RIVALS_SEASONS_PREVIEW;
for(const [mode,label,title] of [["preview","Season 1 countdown","SEASON 1 BEGINS IN 7 DAYS"],["welcome","Season 1 welcome","WELCOME TO SEASON 1"],["feb","Season 2 countdown","SEASON 2 BEGINS IN 4 DAYS"]]){
 test(mode+" announcement",async({page})=>{
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto("/tests/fixtures/frontier-seasons-live.html?mode="+mode);
  const dialog=page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(title);
  await expect(dialog).toContainText("+300 BP");
  await expect(dialog).toContainText(mode==="feb"?"Ability Pill":"Gold Bottle Cap");
  if(mode==="feb")await expect(dialog).toContainText("Season 1 ends in 4 days.");
  const chips=await dialog.locator(".season-reward-pill").evaluateAll(els=>els.map(e=>{const b=e.getBoundingClientRect();return {x:b.x,width:b.width,height:b.height}}));
  expect(new Set(chips.map(b=>Math.round(b.width)+":"+Math.round(b.height))).size).toBe(1);
  if(chips.length%2){const row=await dialog.locator(".season-goal-rewards").boundingBox(),last=chips.at(-1);expect(Math.abs(last.x+last.width/2-(row.x+row.width/2))).toBeLessThan(1);}

  await page.waitForTimeout(250);
  if(out)await page.screenshot({path:out+"/"+label+".png",animations:"disabled"});
  await dialog.getByRole("button",{name:"Continue",exact:true}).click();
  await expect(dialog).toHaveCount(0);
  expect(errors).toEqual([]);
 });
}
test("actual season tile opens used entry, claimed goal, history and standings",async({page})=>{
 await page.goto("/tests/fixtures/frontier-seasons-live.html?mode=used");
 await page.getByRole("button",{name:/Opening Bell/}).click();
 await expect(page.getByRole("button",{name:"Ranked entry used"})).toBeDisabled();
 await page.getByRole("button",{name:"Goals",exact:true}).click();
 await expect(page.locator(".season-goal[data-claimed=true]")).toHaveCount(1);
 await page.getByRole("button",{name:"History",exact:true}).click();
 await expect(page.locator(".season-calendar-item")).toHaveCount(12);
 await page.getByRole("button",{name:/Double Trouble/}).click();
 await expect(page.getByRole("heading",{name:"Double Trouble"})).toBeVisible();
 await page.getByRole("button",{name:"Rankings",exact:true}).click();
 await expect(page.getByText("No scores yet.")).toBeVisible();
});

test("February preview opens February, and small phone dialog fits",async({page})=>{
 await page.setViewportSize({width:320,height:680});
 await page.goto("/tests/fixtures/frontier-seasons-live.html?mode=feb");
 const dialog=page.getByRole("dialog");await expect(dialog).toBeVisible();
 const bounds=await dialog.boundingBox();expect(bounds.x).toBeGreaterThanOrEqual(0);expect(bounds.y).toBeGreaterThanOrEqual(0);expect(bounds.y+bounds.height).toBeLessThanOrEqual(680);
 await dialog.getByRole("button",{name:"Preview the season"}).click();
 await expect(page.getByRole("heading",{name:"Double Trouble",exact:true})).toBeVisible();
});
