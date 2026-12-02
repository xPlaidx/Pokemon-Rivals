import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
// Competitive Teams: the Battles card, the Teams and Builds cards, the builders and the "first 3 are used" notice.
const SIZES = [{ width: 320, height: 568 }, { width: 393, height: 852 }, { width: 430, height: 932 }];
const noScroll = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
for (const size of SIZES) {
  test(`Competitive Teams at ${size.width}px`, async ({ page }) => {
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    mkdirSync('work/competitive-teams', { recursive: true });
    await page.setViewportSize(size);
    await page.goto('/tests/fixtures/competitive-teams.html');
    // The card is a tap target with no "Create a build" button, and sits evenly between its neighbours.
    const card = page.getByRole('button', { name: 'Competitive Teams', exact: true });
    await expect(card).toBeVisible();
    await expect(page.getByText('Create a build')).toHaveCount(0);
    const above = await page.getByText('Battle Frontier').boundingBox(), c = await card.boundingBox(), below = await page.getByText('Friends', { exact: true }).boundingBox();
    const gapTop = c.y - (above.y + above.height + 0), gapBottom = below.y - (c.y + c.height);
    expect(Math.abs(gapTop - gapBottom)).toBeLessThanOrEqual(1);
    expect(gapBottom).toBeGreaterThanOrEqual(12);
    await page.screenshot({ path: `work/competitive-teams/card-${size.width}.png`, fullPage: true });
    // Open the screen: two cards.
    await card.click();
    await expect(page.getByRole('heading', { name: 'Competitive Teams' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Teams', exact: true })).toBeVisible();
    await page.screenshot({ path: `work/competitive-teams/home-${size.width}.png`, fullPage: true });
    await page.getByRole('button', { name: 'Teams', exact: true }).click();
    const team = page.getByRole('article', { name: 'Team Quad Squad' });
    await expect(team).toContainText('4/4'); await expect(team).toContainText('Leftovers'); await expect(team).toContainText('Flamethrower');
    await page.screenshot({ path: `work/competitive-teams/teams-${size.width}.png`, fullPage: true });
    // Quick duplicate and two-tap delete.
    await page.getByRole('button', { name: 'Duplicate Quad Squad' }).click();
    await expect(page.getByRole('article', { name: 'Team Quad Squad copy' })).toBeVisible();
    await page.getByRole('button', { name: 'Delete Quad Squad copy' }).click();
    await page.getByRole('group', { name: 'Delete Quad Squad copy?' }).getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByRole('article', { name: 'Team Quad Squad copy' })).toHaveCount(0);
    // Edit the team: four slots, reorder, one close control only.
    await team.getByRole('button', { name: /Edit/ }).click();
    const dlg = page.getByRole('dialog', { name: 'Edit team' });
    await expect(dlg).toBeVisible(); await page.waitForTimeout(500);
    await expect(dlg.locator('.ct-lineup-slot')).toHaveCount(4);
    await expect(dlg.getByRole('radio', { name: 'Base' }).first()).toBeVisible(); // no build is called Base, never "As it is"
    await expect(dlg.getByText('As it is')).toHaveCount(0);
    await dlg.getByRole('button', { name: 'Move Blastoise up' }).click();
    await expect(dlg.locator('.ct-lineup-slot').first()).toContainText('Blastoise');
    expect(await dlg.getByRole('button', { name: /^Close/ }).count()).toBeLessThanOrEqual(2); // pinned X and Close bars, nothing else
    await expect(dlg.getByRole('button', { name: 'Close edit team' })).toHaveCount(1); // one X in the heading, not two
    await page.screenshot({ path: `work/competitive-teams/team-editor-${size.width}.png` });
    // Unsaved edits ask first; keep editing, then the X discards.
    await dlg.getByRole('button', { name: 'Close edit team' }).click();
    await expect(dlg.getByRole('group', { name: 'Discard changes?' })).toBeVisible();
    await dlg.getByRole('button', { name: 'Keep editing' }).click(); await expect(dlg).toBeVisible();
    await dlg.getByRole('button', { name: 'Close edit team' }).click(); await dlg.getByRole('button', { name: 'Discard' }).click(); await expect(dlg).toHaveCount(0);
    // Swipe back with the Teams list open returns to Competitive Teams, not Battles.
    await page.evaluate(() => window.__pageBack());
    await expect(page.getByRole('heading', { name: 'Competitive Teams' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Teams', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Teams', exact: true }).click();
    // An untouched editor closes with no question; swipe back closes it too.
    await page.getByRole('article', { name: 'Team Quad Squad' }).getByRole('button', { name: /Edit/ }).click();
    await expect(dlg).toBeVisible();
    await dlg.getByRole('button', { name: 'Close edit team' }).click(); await expect(dlg).toHaveCount(0);
    await page.getByRole('article', { name: 'Team Quad Squad' }).getByRole('button', { name: /Edit/ }).click();
    await expect(dlg).toBeVisible();
    await page.evaluate(() => window.__pageBack()); await expect(dlg).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Teams' })).toBeVisible();
    await page.evaluate(() => window.__pageBack());
    await expect(page.getByRole('heading', { name: 'Competitive Teams' })).toBeVisible();
    await page.evaluate(() => window.__pageBack());
    await expect(page.getByText('Battle Frontier')).toBeVisible();
    await page.getByRole('button', { name: 'Competitive Teams', exact: true }).click();
    // Builds list, then the build editor: tap to set item and moves.
    await page.getByRole('button', { name: 'Builds', exact: true }).click();
    await expect(page.getByRole('article', { name: 'Build Sweeper' })).toContainText('Flamethrower');
    await page.screenshot({ path: `work/competitive-teams/builds-${size.width}.png`, fullPage: true });
    await page.getByRole('article', { name: 'Build Wall' }).getByRole('button', { name: /Edit/ }).click();
    const ed = page.getByRole('dialog', { name: 'Edit build' });
    await expect(ed).toBeVisible(); await page.waitForTimeout(500);
    await ed.getByRole('button', { name: /^Held item/ }).click();
    const items = page.getByRole('dialog', { name: 'Held item' }); await expect(items).toBeVisible();
    await items.getByRole('option', { name: /Choice Band/ }).click();
    await expect(ed).toContainText('Choice Band');
    await ed.getByRole('button', { name: 'Add a move' }).first().click();
    const moves = page.getByRole('dialog', { name: 'Add a move' }); await expect(moves).toBeVisible();
    await expect(moves.getByRole('option', { name: /Surf/ })).toHaveAttribute('aria-selected', 'true');
    await moves.getByRole('option', { name: /Tackle/ }).click();
    // Adding keeps the sheet open so several moves can be added in one go.
    await expect(moves).toBeVisible();
    await moves.getByRole('option', { name: /Scratch/ }).click();
    await expect(moves).toHaveCount(0); // the fourth move fills the build, so the sheet closes
    await expect(ed.locator('.ct-move-slot.filled')).toHaveCount(4);
    await page.screenshot({ path: `work/competitive-teams/build-editor-${size.width}.png` });
    // Edited, so the X asks; swipe back (while the move sheet is closed) also asks rather than losing work.
    await ed.getByRole('button', { name: 'Close edit build' }).click();
    await expect(ed.getByRole('group', { name: 'Discard changes?' })).toBeVisible();
    await ed.getByRole('button', { name: 'Discard' }).click(); await expect(ed).toHaveCount(0);
    await page.evaluate(() => window.__pageBack());
    await expect(page.getByRole('heading', { name: 'Competitive Teams' })).toBeVisible();
    expect(await noScroll(page)).toBe(true);
    expect(errors).toEqual([]);
  });
}

// Every sheet in the build flow has exactly one X, in the upper right of the sheet.
const xInCorner = async (page, dlg) => {
  const x = dlg.getByRole('button', { name: /^Close/ }).first();
  await expect(dlg.getByRole('button', { name: /^Close/ }).filter({ has: page.locator('svg') })).toHaveCount(1);
  const d = await dlg.boundingBox(), b = await x.boundingBox();
  expect(b.x + b.width).toBeGreaterThan(d.x + d.width - 70); expect(b.y).toBeLessThan(d.y + 70);
};
for (const size of SIZES) {
  test(`build flow popups have an X in the upper right at ${size.width}px`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto('/tests/fixtures/competitive-teams.html');
    await page.getByRole('button', { name: 'Competitive Teams', exact: true }).click();
    await page.getByRole('button', { name: 'Builds', exact: true }).click();
    await page.getByRole('button', { name: /New build|Create a build|Add a build/ }).first().click();
    const pick = page.getByRole('dialog', { name: /Choose a Pokémon/ }); await expect(pick).toBeVisible(); await page.waitForTimeout(400);
    await xInCorner(page, pick);
    await pick.getByRole('button', { name: /^Close/ }).first().click(); await expect(pick).toHaveCount(0);
    await page.getByRole('article', { name: 'Build Wall' }).getByRole('button', { name: /Edit/ }).click();
    const ed = page.getByRole('dialog', { name: 'Edit build' }); await page.waitForTimeout(400);
    await xInCorner(page, ed);
    await ed.getByRole('button', { name: /^Held item/ }).click();
    const items = page.getByRole('dialog', { name: 'Held item' }); await page.waitForTimeout(400);
    await xInCorner(page, items);
    await items.getByRole('button', { name: /^Close/ }).first().click(); await expect(items).toHaveCount(0); await expect(ed).toBeVisible();
    await ed.getByRole('button', { name: 'Add a move' }).first().click();
    const moves = page.getByRole('dialog', { name: 'Add a move' }); await page.waitForTimeout(400);
    await xInCorner(page, moves);
  });
  test(`back swipe from a list reveals Competitive Teams, not Battles, at ${size.width}px`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto('/tests/fixtures/competitive-teams.html');
    await page.getByRole('button', { name: 'Competitive Teams', exact: true }).click();
    await page.waitForTimeout(400);
    await page.getByRole('button', { name: 'Teams', exact: true }).click();
    await page.waitForTimeout(400);
    // Start a drag from the left edge and look at what is revealed underneath mid-swipe.
    await page.mouse.move(4, 400); await page.mouse.down(); await page.mouse.move(60, 400, { steps: 6 }); await page.mouse.move(120, 400, { steps: 6 });
    const peek = page.locator('.swipe-peek');
    await expect(peek).toHaveCount(1);
    await expect(peek).toContainText('Competitive Teams');
    await expect(peek).not.toContainText('Battle Frontier');
    await page.mouse.up();
    await expect(page.getByRole('heading', { name: 'Competitive Teams' })).toBeVisible();
    await expect(page.getByText('Battle Frontier')).toHaveCount(0);
  });
}

for (const size of SIZES) {
  test(`battle picker offers Collection and Competitive at ${size.width}px`, async ({ page }) => {
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    mkdirSync('work/competitive-teams', { recursive: true });
    await page.setViewportSize(size);
    await page.goto('/tests/fixtures/competitive-teams.html?setup');
    const d = page.getByRole('dialog', { name: 'Battle Grant' });
    await expect(d.getByRole('tab')).toHaveText(['Collection', 'Competitive']);
    await expect(d.getByRole('tab', { name: 'Collection' })).toHaveAttribute('aria-selected', 'true');
    await expect(d.locator('.party-slots')).toBeVisible();
    await expect(d.getByRole('combobox', { name: 'Build' })).toHaveCount(0);
    await d.getByRole('tab', { name: 'Competitive' }).click();
    await page.screenshot({ path: `work/competitive-teams/picker-${size.width}.png` });
    // A saved 4-Pokémon team is trimmed to the 3 this battle brings, with a notice.
    await d.getByRole('button', { name: 'Team Quad Squad' }).click();
    await expect(d.locator('.ct-notice')).toContainText('first 3 of Quad Squad will be used');
    await expect(d.getByRole('button', { name: /^Battle · 3 of 3/ })).toBeEnabled();
    await d.getByRole('button', { name: /^Battle · 3 of 3/ }).click();
    await expect(page.getByLabel('Result')).toContainText('"team":["a","b","c"]');
    await expect(page.getByLabel('Result')).toContainText('"builds":{"a":');
    expect(await noScroll(page)).toBe(true);
    expect(errors).toEqual([]);
  });
}
