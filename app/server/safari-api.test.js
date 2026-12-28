import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { regionBadges } from "../shared/region-progress.js";

test("the Safari endpoints run a whole run on the server", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-safari-"));
  const child = spawn(process.execPath, ["server/index.js"], {
    env: { ...process.env, NODE_ENV: "test", PORT: "0", RIVALS_HOST: "127.0.0.1", RIVALS_DATA_DIR: dir, RIVALS_TRUSTED_PROXY_IPS: "", RIVALS_TEST_REGISTRATION: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  t.after(async () => {
    child.kill();
    await rm(dir, { recursive: true, force: true });
  });
  const base = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Server startup timed out")), 15000);
    child.stdout.on("data", (d) => {
      const m = String(d).match(/127\.0\.0\.1:(\d+)/);
      if (m) {
        clearTimeout(timer);
        resolve(`http://127.0.0.1:${m[1]}/api/`);
      }
    });
  });
  const call = async (path, body, token, compact = true) => {
    const r = await fetch(base + path + (compact && path.startsWith("safari/") ? "?dex=local-v1" : ""), {
      method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: r.status, data: r.status === 204 ? null : await r.json() };
  };
  const password = "testing-password-123";
  const reg = await call("auth", { name: "Ranger", email: "ranger@example.test", password, register: true });
  const token = reg.data.token;

  // Locked until the 4th badge
  assert.equal((await call("safari/start", {}, token)).status, 400);
  {
    const db = new DatabaseSync(join(dir, "game.sqlite"));
    const row = db.prepare("SELECT data FROM users WHERE name='Ranger'").get();
    const data = JSON.parse(row.data);
    data.badges = ["boulder", "cascade", "thunder", "rainbow"];
    data.tickets = 5;
    db.prepare("UPDATE users SET data=? WHERE name='Ranger'").run(JSON.stringify(data));
    db.close();
  }
  const started = await call("safari/start", {}, token, false);
  assert.equal(started.status, 200);
  assert.ok(started.data.player.party[0].referenceData, "older clients retain bundled reference data");
  assert.equal(started.data.player.tickets, 4, "one ticket buys the run");
  assert.deepEqual([started.data.player.safari.searches, started.data.player.safari.balls], [23, 24]);
  assert.equal((await call("safari/start", {}, token)).status, 400, "only one run at a time");

  // bad input is refused
  assert.equal((await call("safari/search", { area: "nowhere", mode: "grass" }, token)).status, 400);
  assert.equal((await call("safari/search", { area: "north", mode: "swim" }, token)).status, 400);
  assert.equal((await call("safari/search", { area: "north", mode: "fishing" }, token)).status, 400, "a locked rod cannot be used through the API");
  assert.equal((await call("safari/act", { action: "ball" }, token)).status, 400, "no Pokémon yet");

  let found = await call("safari/search", { area: "north", mode: "grass" }, token);
  assert.equal(found.status, 200);
  assert.equal(found.data.player.party[0].referenceData, undefined, "bundled-Dex clients get compact player data");
  assert.equal(found.data.player.safari.searches, 22);
  // Some walks find an item or nothing: keep walking until a Pokémon shows up.
  for (let i = 0; i < 10 && !found.data.player.safari.encounter; i++) found = await call("safari/search", { area: "north", mode: "grass" }, token);
  assert.ok(found.data.player.safari.encounter.mon.species);
  assert.equal((await call("safari/search", { area: "east", mode: "grass" }, token)).status, 400, "finish the encounter first");
  assert.equal((await call("safari/act", { action: "dance" }, token)).status, 400);
  const previous = found.data.player.safari, previousId=previous.encounter.mon.id;
  const continued=await call("safari/keep-searching",{encounterId:previousId,area:"east",mode:"fishing"},token);
  assert.equal(continued.status,200);assert.equal(continued.data.player.party[0].referenceData,undefined);const next=continued.data.player.safari;
  assert.equal(next.searches,previous.searches-1);assert.equal(next.balls,previous.balls);assert.equal(next.area,"north");assert.equal(next.mode,"grass");assert.equal(next.report.escaped.length,previous.report.escaped.length+1);
  assert.equal((await call("safari/keep-searching",{encounterId:previousId},token)).status,400);
  // If the shortcut found an item or nothing, a normal search remains available.
  let current=continued;while(!current.data.player.safari.encounter&&current.data.player.safari.searches>0)current=await call("safari/search",{area:"north",mode:"grass"},token);
  assert.ok(current.data.player.safari.encounter);
  const baited = await call("safari/act", { action: "bait" }, token);
  assert.equal(baited.status, 200);
  assert.equal(baited.data.player.party[0].referenceData, undefined);
  // Bait can make it flee, which ends the encounter on its own.
  if (baited.data.player.safari.encounter) {
    const left = await call("safari/act", { action: "leave" }, token);
    assert.equal(left.data.player.safari.encounter, null);
  }
  const out = await call("safari/leave", {}, token);
  assert.equal(out.data.player.safari.ended, true);
  assert.ok(out.data.player.safari.report.searches >= 1);
  const closed = await call("safari/close", {}, token);
  assert.equal(closed.data.player.safari, null);
  assert.equal(closed.data.player.party[0].referenceData, undefined);
  assert.equal((await call("safari/leave", {}, token)).status, 400, "nothing to leave any more");
  {
    const db = new DatabaseSync(join(dir, "game.sqlite"));
    const data = JSON.parse(db.prepare("SELECT data FROM users WHERE name='Ranger'").get().data);
    data.regionsOpen = ["johto", "hoenn", "sinnoh"];
    data.badges = ["boulder", "cascade", "thunder", "rainbow", ...["johto", "hoenn", "sinnoh"].flatMap(region => regionBadges(region).map(b => b.id))];
    data.tickets = 10;
    db.prepare("UPDATE users SET data=? WHERE name='Ranger'").run(JSON.stringify(data));
    db.close();
  }
  for (const [location, area] of [
    ...["grassland", "woodland", "highlands", "wetlands"].map(area => ["johto-safari-zone", area]),
    ["hoenn-safari-zone", "south"], ["sinnoh-great-marsh", "area-1"],
  ]) {
    const regional = await call("safari/start", { location }, token);
    assert.equal(regional.status, 200, location);
    assert.equal(regional.data.player.safari.location, location);
    const search = await call("safari/search", { area, mode: "grass" }, token);
    assert.equal(search.status, 200, `${location}: ${area}`);
    if (search.data.player.safari.encounter) assert.equal(search.data.player.safari.encounter.mon.area, location);
    await call("safari/leave", {}, token);
    await call("safari/close", {}, token);
  }
});
