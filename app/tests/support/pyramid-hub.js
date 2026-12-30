import {expect} from "@playwright/test";
export const hubOf=page=>page.getByRole("dialog",{name:"Battle Pyramid hub"});
export async function clickPyramidHubAction(page){
 const hub=hubOf(page);await expect(hub).toBeVisible();
 const resume=hub.getByRole("button",{name:"Resume Climb",exact:true});
 if(await resume.isVisible())await resume.click();
 else {await hub.getByRole("button",{name:/^Select Team/}).click();const guide=page.getByRole("dialog",{name:"How to climb the Pyramid"});if(await guide.isVisible())await guide.getByRole("button",{name:"Choose team"}).click();}
}
