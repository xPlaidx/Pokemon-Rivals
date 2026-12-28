import { test, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { DatabaseSync } from "node:sqlite";

test("a signed-in player can use 20 candies and Keep All against the real save API", async ({ page }) => {
  page.setDefaultTimeout(10000);
  const dir = await mkdtemp(join(tmpdir(), "rivals-keep-all-account-"));
  const child = spawn(process.execPath, ["server/index.js"], {
    env: { ...process.env, NODE_ENV: "test", PORT: "0", RIVALS_HOST: "127.0.0.1",
      RIVALS_DATA_DIR: dir, RIVALS_TEST_REGISTRATION: "1", RIVALS_TRUSTED_PROXY_IPS: "", RIVALS_NO_EVENTS: "1" },
  });
  try {
    const backend = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Isolated test API did not start")), 12_000);
      child.once("error", error => { clearTimeout(timer); reject(error); });
      child.once("exit", code => { clearTimeout(timer); reject(new Error("Isolated test API exited: " + code)); });
      child.stdout.on("data", chunk => {
        const port = String(chunk).match(/127[.]0[.]0[.]1:(\d+)/)?.[1];
        if (port) { clearTimeout(timer); resolve("http://127.0.0.1:" + port); }
      });
    });
    const name = "CandyQA";
    let token;
    const call = async (path, body) => {
      const res = await fetch(backend + path, {
        method: body ? "POST" : "GET",
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
        body: body && JSON.stringify(body),
      });
      expect(res.ok, path).toBe(true);
      return res.json();
    };
    ({ token } = await call("/api/auth", {
      name, email: "candyqa@example.test", starter: "Bulbasaur", password: "disposable-qa-password", register: true,
    }));
    const moves = ["watergun", "rapidspin", "recover", "camouflage"];
    const db = new DatabaseSync(join(dir, "game.sqlite"));
    let monId;
    try {
      const p = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get(name).data);
      const mon = p.party[0];
      monId = mon.id;
      Object.assign(mon, { species: "Staryu", nickname: "Staryu", level: 35, xp: 0, growthVersion: 1,
        moveIds: [...moves], learnedMoveIds: [...moves], pendingMoves: [] });
      p.items = { ...p.items, rarecandy: 20 };
      p.starterPending = false;
      p.rivalPending = false;
      db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(p), name);
    } finally { db.close(); }

    const trainer = await call("/api/me");
    await page.setViewportSize({ width: 320, height: 740 });
    await page.addInitScript(({ token, trainerKey }) => {
      localStorage.setItem(`rivals.welcome.v1:${trainerKey}`, "1");
      localStorage.setItem("rivals.token", token);
      localStorage.setItem("rivals.token.server", "");
      localStorage.setItem("rivals.menuPreview.v1", "1");
      localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
      localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "journal", "research"]));
    }, { token, trainerKey: trainer.trainerId || trainer.name });
    const dismissals = [];
    await page.route("**/api/**", async route => {
      const url = new URL(route.request().url());
      if (url.pathname === "/api/pokemon/moves" && route.request().method() === "POST")
        dismissals.push(route.request().postDataJSON());
      await route.fulfill({ response: await route.fetch({ url: backend + url.pathname + url.search }) });
    });
    await page.goto("/");
    await expect(page.locator(".opening-animation")).toHaveCount(0);
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Items", exact: true }).click();
    const candy = page.locator('.items-bag section[data-item-id="rarecandy"]');
    await candy.getByRole("button", { name: /^Rare Candy/ }).click();
    await candy.getByRole("button", { name: "Find Pokémon", exact: true }).click();
    await page.getByRole("region", { name: "Choose an item recipient" }).getByRole("button", { name: /Staryu/ }).click();
    await candy.getByRole("button", { name: /^Rare Candy quantity: 1[.]/ }).click();
    const input = candy.getByRole("textbox", { name: "Rare Candy quantity" });
    await input.fill("20");
    await input.press("Enter");
    await candy.getByRole("button", { name: "Use 20 Rare Candies", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Learn a move" });
    await dialog.getByRole("button", { name: "Keep All", exact: true }).click();
    await expect(dialog).toHaveCount(0);
    expect(dismissals).toHaveLength(1);
    expect(dismissals[0].id).toBe(monId);
    expect(dismissals[0].dismissOffers).toContain("hydropump");

    await page.reload();
    await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
    await expect(dialog).toHaveCount(0);
    const saved = await call("/api/me");
    const staryu = saved.party.find(mon => mon.id === monId);
    expect(staryu.level).toBe(55);
    expect(staryu.moveIds).toEqual(moves);
    expect(staryu.pendingMoves).toEqual([]);
    expect(saved.items.rarecandy || 0).toBe(0);
    const relearned = await call("/api/pokemon/moves", { id: monId, move: "hydropump", replace: "watergun" });
    expect(relearned.party.find(mon => mon.id === monId).moveIds).toEqual(["hydropump", ...moves.slice(1)]);
  } finally {
    if (child.exitCode === null) { const done = once(child, "exit"); child.kill(); await done; }
    await rm(dir, { recursive: true, force: true });
  }
});
