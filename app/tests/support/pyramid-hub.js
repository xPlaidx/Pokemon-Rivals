import {expect} from "@playwright/test";
export const hubOf=page=>page.getByRole("dialog",{name:"Battle Pyramid hub"});
export async function clickPyramidHubAction(page){
 const hub=hubOf(page);
 await expect(hub.or(page.locator(".pyramid-page")).or(page.locator(".battle-canvas")).first()).toBeVisible();
 if(!await hub.isVisible())return; // saved run resumed directly
 await hub.getByRole("button",{name:/^Select Team/}).click();
 const guide=page.getByRole("dialog",{name:"How to climb the Pyramid"});
 if(await guide.isVisible())await guide.getByRole("button",{name:"Choose team"}).click();
}
