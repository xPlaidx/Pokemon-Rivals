import { expect, test } from "@playwright/test";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { DatabaseSync } from "node:sqlite";
import { gameDay } from "../shared/reset-clock.js";

test("online buying and claiming show immediate pending feedback and settle only on confirmation", async ({ page }) => {
  page.setDefaultTimeout(12000);
  const dir = await mkdtemp(join(tmpdir(), "rivals-receipts-"));
  const child = spawn(process.execPath, ["server/index.js"], {
    env: { ...process.env, NODE_ENV: "test", PORT: "0", RIVALS_HOST: "127.0.0.1",
      RIVALS_DATA_DIR: dir, RIVALS_TEST_REGISTRATION: "1", RIVALS_TRUSTED_PROXY_IPS: "", RIVALS_NO_EVENTS: "1" },
  });
  const requests = new Map(), waiting = new Map();
  try {
    const port = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error("Test server did not start.")), 15000);
      const fail = error => { clearTimeout(timer); reject(error); };
      child.once("error", fail);
      child.once("exit", code => fail(Error(`Server exited ${code}`)));
      child.stdout.on("data", chunk => {
        const match = String(chunk).match(/127\.0\.0\.1:(\d+)/);
        if (match) { clearTimeout(timer); resolve(match[1]); }
      });
    });
    const base = `http://127.0.0.1:${port}`;
    let token;
    const call = async (path, body) => {
      const r = await fetch(base + path, {
        method: body ? "POST" : "GET",
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: body && JSON.stringify(body), signal: AbortSignal.timeout(8000),
      });
      expect(r.ok).toBe(true);
      return r.json();
    };
    const name = "ReceiptQA";
    ({ token } = await call("/api/auth", { name, email: "receipt@example.test", starter: "Bulbasaur", password: "disposable-qa-password", register: true }));
    const db = new DatabaseSync(join(dir, "game.sqlite"));
    try {
      const p = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get(name).data);
      Object.assign(p, { money: 5000, rivalPending: false, starterPending: false, items: { ...p.items, potion: 3 },
        regionsOpen: ["johto"], trainerBattles: { rival: { done: ["champion"] } }, tower: { bp: 30, best: 7, daily: { day: gameDay(), bp: 120 } } });
      db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(p), name);
    } finally { db.close(); }

    const trainer = await call("/api/me");
    await page.addInitScript(({ token, key }) => {
      Object.assign(localStorage, {
        "rivals.token": token, "rivals.token.server": "", "rivals.menuPreview.v1": "1",
        "rivals.whats-changed.v1": "999.9.9", "rivals.refreshed-motion.v1": "1",
        "rivals.update-channel.v1": "beta", "rivals.beta-access.v1": "fixture",
        "rivals.tipsSeen.v1": JSON.stringify(["items", "journal", "research", "tower", "friends"]),
        [`rivals.welcome.v1:${key}`]: "1",
      });
    }, { token, key: trainer.trainerId || trainer.name });
    const buy = "/api/mart/buy", claim = "/api/frontier/goals/claim";
    await page.route("**/api/**", async route => {
      const url = new URL(route.request().url());
      if ([buy, claim].includes(url.pathname)) {
        requests.set(url.pathname, [...(requests.get(url.pathname) || []), url.searchParams.get("dex")]);
        await new Promise(resolve => waiting.set(url.pathname, resolve));
      }
      await route.fulfill({ response: await route.fetch({ url: base + url.pathname + url.search }) });
    });
    const nav = page.getByRole("navigation", { name: "Main navigation" });
    const button = (root, name) => root.getByRole("button", { name, exact: typeof name === "string" });
    await page.goto("/");
    await button(nav, "Items").click();
    const potion = page.locator('.items-bag [data-item-id="potion"]');
    await button(potion, /^Potion/).click();
    await button(potion, /Buy \/ Sell Potion/).click();
    const shop = page.getByRole("dialog", { name: "Potion" });
    await button(shop, /^Buy 1 now/).click();
    await expect(button(shop, "Buying…")).toBeDisabled();
    await expect(shop.locator(".bag-trade-header")).toContainText("×3 owned");
    await expect(shop.locator(".trade-receipt")).toHaveCount(0);
    await expect.poll(() => requests.get(buy)).toEqual(["local-v1"]);
    waiting.get(buy)();
    await expect(shop.locator(".bag-trade-header")).toContainText("×4 owned");
    await expect(shop.locator(".trade-receipt")).toHaveText("1 added");
    await button(shop, "Close Buy / Sell").click();

    await button(nav, /^Battles/).click();
    await button(page, /Explore the Frontier/).click();
    await button(page, /Goals & achievements/i).click();
    const claimButton = button(page, /^Claim \d+ BP$/);
    const amount = Number((await claimButton.textContent()).match(/\d+/)[0]);
    await claimButton.click();
    await expect(button(page, "Claiming…")).toBeDisabled();
    await expect(page.getByLabel("30 Battle Points")).toBeVisible();
    await expect(page.locator(".frontier-goals-notice")).toHaveCount(0);
    await expect.poll(() => requests.get(claim)).toEqual(["local-v1"]);
    waiting.get(claim)();
    await expect(page.getByLabel(`${30 + amount} Battle Points`)).toBeVisible();
    await expect(page.locator(".frontier-goals-notice")).toHaveText(`Claimed ${amount} BP.`);
    await expect(page.locator(".frontier-count-up")).toHaveText(`${30 + amount} BP`);
    const saved = await call("/api/me");
    expect(saved.items.potion).toBe(4);
    expect(saved.tower).toMatchObject({ bp: 30 + amount, daily: { bp: 120 } });
  } finally {
    for (const release of waiting.values()) release();
    await page.unrouteAll({ behavior: "ignoreErrors" });
    if (child.exitCode === null) { const done = once(child, "exit"); child.kill(); await done; }
    await rm(dir, { recursive: true, force: true });
  }
});
