import { test, expect } from '@playwright/test';
// The friend battle team picker looks and works like the Collection: party strip, boxes, preview, search, held items.
const SIZES = [{ width: 320, height: 568 }, { width: 393, height: 852 }, { width: 430, height: 932 }];
const dlg = page => page.getByRole('dialog', { name: 'Battle Grant' });
for (const size of SIZES) {
  test(`team picker at ${size.width}px: layout, picking, preview, reachable Battle button`, async ({ page }) => {
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.setViewportSize(size);
    await page.goto('/tests/fixtures/team-picker.html');
    const d = dlg(page); await expect(d).toBeVisible(); await page.waitForTimeout(500);
    // Party strip on top, boxes under it, filters above both.
    const y = async sel => (await d.locator(sel).first().boundingBox()).y;
    expect(await y('.collection-filters')).toBeLessThan(await y('.party-slots'));
    expect(await y('.party-slots')).toBeLessThan(await y('.box-grid'));
    await expect(d.locator('.party-slots > button')).toHaveCount(6);
    // First three party Pokémon start picked, in order.
    await expect(d.locator('.team-picked')).toHaveCount(3);
    const battle = d.getByRole('button', { name: /^Battle · 3 of 3/ });
    await expect(battle).toBeEnabled();
    // Dialog fits the screen and the action bar sits below the scroll area, not over it.
    const box = await d.boundingBox();
    expect(box.y).toBeGreaterThanOrEqual(0); expect(box.y + box.height).toBeLessThanOrEqual(size.height);
    expect(box.x).toBeGreaterThanOrEqual(0); expect(box.x + box.width).toBeLessThanOrEqual(size.width + 0.5);
    const body = await d.locator('.team-setup-body').boundingBox(), bb = await battle.boundingBox();
    expect(bb.y).toBeGreaterThanOrEqual(body.y + body.height - 1);
    expect(bb.y + bb.height).toBeLessThanOrEqual(size.height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    // Held item shows on the tile and in the preview; unavailable (away) Pokémon cannot be picked.
    await expect(d.getByRole('button', { name: /Butterfree.*holding Oran Berry/i })).toBeVisible();
    await d.getByRole('button', { name: /^Butterfree/ }).click();
    await expect(d.locator('.team-preview')).toContainText('Butterfree');
    await expect(d.locator('.team-preview')).toContainText(/Oran Berry/i);
    await expect(d.getByRole('button', { name: /^Pikachu.*away/i })).toBeVisible();
    await d.getByRole('button', { name: /^Pikachu/ }).click();
    await expect(d.locator('.team-preview')).toContainText('Away on expedition');
    await expect(d.locator('.team-picked')).toHaveCount(2); // Butterfree was dropped by its tap, Pikachu cannot be added
    // Pick from the boxes with search; the team is full at 3 and stays in tap order.
    await d.getByRole('searchbox', { name: /Search Pokémon/ }).fill('Eevee');
    await d.getByRole('button', { name: /^Eevee/ }).click();
    await expect(d.getByRole('button', { name: /Eevee.*team slot 3/ })).toBeVisible();
    await expect(battle).toBeEnabled();
    await d.getByRole('searchbox', { name: /Search Pokémon/ }).fill('Mew');
    await d.getByRole('button', { name: /^Mew/ }).click(); // full: previews only
    await expect(d.locator('.team-preview')).toContainText('Mew');
    await expect(d.getByRole('button', { name: /^Mew.*team slot/ })).toHaveCount(0);
    await expect(battle).toBeEnabled();
    await page.screenshot({ path: `work/team-picker/picker-${size.width}.png` });
    await d.locator('.team-setup-body').evaluate(el => el.scrollTo(0, el.scrollHeight));
    await page.screenshot({ path: `work/team-picker/picker-${size.width}-scrolled.png` });
    await battle.click();
    const result = JSON.parse(await page.getByLabel('Result').textContent());
    expect(result).toMatchObject({ mode: 'owned', style: 'singles', source: 'collection' });
    expect(result.team).toHaveLength(3); expect(result.team).not.toContain('m3');
    expect(errors).toEqual([]);
  });
}
test('team picker closes from the X, the bottom Close and a tap outside', async ({ page }) => {
  await page.goto('/tests/fixtures/team-picker.html');
  await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).first().click();
  await expect(page.getByLabel('Result')).toHaveText('closed');
  await page.getByRole('button', { name: 'Open' }).click();
  await page.getByRole('dialog').locator('.team-setup-close').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Open' }).click();
  await page.mouse.click(3, 3);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
