import {test, expect} from "@playwright/test";

for (const [name,saved,system,expected,theme] of [
  ["fresh dark",{}, "dark","rivals","dark"],
  ["fresh light",{}, "light","rivals","light"],
  ["existing Ocean",{"rivals.palette":"ocean","rivals.appearance":"dark"},"light","ocean","dark"],
  ["customized",{"rivals.palette":"canopy","rivals.colors":'{"bg":"navy"}',"rivals.appearance":"light"},"dark","canopy","light"],
]) {
  test(`Rivals default color preserves ${name} before and after React`, async ({page})=>{
    await page.emulateMedia({colorScheme:system});
    await page.route("**/api/**",r=>r.abort());
    await page.addInitScript((saved)=>{
      Object.assign(localStorage,saved);
      document.addEventListener("DOMContentLoaded",()=>{
        // Capture the bootstrap values independently of when React hydrates.
        window.paletteAtBoot = [document.documentElement.dataset.palette,document.documentElement.dataset.theme];
      },{once:true});
    },saved);
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-palette",expected);
    await expect(page.locator("html")).toHaveAttribute("data-theme",theme);
    expect(await page.evaluate(()=>window.paletteAtBoot)).toEqual([expected,theme]);
    if(saved["rivals.colors"]) expect(await page.evaluate(()=>JSON.parse(localStorage.getItem("rivals.colors")).bg)).toBe("navy");
  });
}
