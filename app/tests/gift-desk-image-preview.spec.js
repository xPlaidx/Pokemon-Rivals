import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { giftArt } from "../server/test-support/gift-art.js";

test("owner uploads and previews exactly the image that will send", async ({ page }) => {
  const image = giftArt();
  const mimeType = image.data.split(";")[0].slice(5);
  let ignoreImage = true;
  await page.route(/\/gift-desk(?:\/[^?]+)?(?:\?.*)?$/, route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/gift-desk") return route.fulfill({ contentType:"text/html", body:readFileSync("server/gift-desk/index.html") });
    if (path.endsWith("/desk.js")) return route.fulfill({ contentType:"application/javascript", body:readFileSync("server/gift-desk/desk.js") });
    if (path.endsWith("/desk.css")) return route.fulfill({ contentType:"text/css", body:readFileSync("server/gift-desk/desk.css") });
    if (path.endsWith("/options")) return route.fulfill({ json:[] });
    if (path.endsWith("/preview")) {
      const payload = route.request().postDataJSON();
      expect(payload.audience).toBe("beta");
      expect(payload.image).toEqual(image);
      return route.fulfill({ json:{ ...payload, image:ignoreImage ? undefined : image, id:"sample", recipients:1, gift:{kind:"money",amount:1,name:"Pokédollar"} } });
    }
    throw Error("Unexpected gift request: "+path);
  });
  await page.goto("/gift-desk");
  await page.getByLabel("Gift Desk access code").fill("a".repeat(64));
  await page.getByRole("button",{name:"Unlock"}).click();
  await page.getByLabel("Audience").selectOption("beta");
  await page.locator("#kind").selectOption("money");
  await page.getByLabel("Gift image (optional)").setInputFiles({
    name:mimeType.endsWith("jpeg")?"sample.jpeg":"sample.png", mimeType,
    buffer:Buffer.from(image.data.split(",")[1],"base64"),
  });
  await page.getByLabel("Image description for screen readers").fill(image.alt);
  await page.getByRole("button",{name:"Preview gift"}).click();
  await expect(page.getByRole("status")).toContainText("didn’t accept the image");
  await expect(page.getByRole("button",{name:"Send gift"})).toBeHidden();
  ignoreImage = false;
  await page.getByRole("button",{name:"Preview gift"}).click();
  const preview = page.getByRole("img",{name:image.alt});
  await expect(preview).toBeVisible();
  await expect.poll(() => preview.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
  await expect(page.getByText(/Beta · 1 eligible/)).toBeVisible();
  await expect(page.getByRole("button",{name:"Send gift"})).toBeDisabled();
});
