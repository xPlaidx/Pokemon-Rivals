import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { planTargetVersion } from "../shared/builds.js";
import { ownedMoves } from "../shared/pokemon-growth.js";
import { giveThree } from "./test-support/friend-team.js";

test("builds are saved on the account and worn in a friend battle without changing the Pokémon", { timeout: 60000 }, async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-builds-"));
  const child = spawn(process.execPath, ["server/index.js"], { env: { ...process.env, NODE_ENV: "test", PORT: "0", RIVALS_HOST: "127.0.0.1", RIVALS_DATA_DIR: dir, RIVALS_TRUSTED_PROXY_IPS: "", RIVALS_TEST_REGISTRATION: "1" }, stdio: ["ignore", "pipe", "pipe"] });
  t.after(async () => { if (child.exitCode === null) { child.kill(); await once(child, "exit"); } await rm(dir, { recursive: true, force: true }); });
  const base = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Local account server startup timed out")), 15000);
    child.once("error", (e) => { clearTimeout(timer); reject(e); });
    child.stdout.on("data", (d) => { const m = String(d).match(/127\.0\.0\.1:(\d+)/); if (m) { clearTimeout(timer); resolve(`http://127.0.0.1:${m[1]}/api/`); } });
  });
  const call = async (path, body, token) => {
    const r = await fetch(base + path, { method: body === undefined ? "GET" : "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(10000) });
    return { status: r.status, data: r.status === 204 ? null : await r.json() };
  };
  const health = (await call("health")).data;
  assert.equal(health.buildPlans, 3);
  assert.equal(health.competitiveTeamSlots, 6);
  const names = ["BuildAlice", "BuildBob"];
  const tokens = [];
  for (const name of names) tokens.push((await call("auth", { name, email: `${name}@example.test`, password: "testing-password-123", register: true })).data.token);
  const idsOf = giveThree(dir, names);
  const db = new DatabaseSync(join(dir, "game.sqlite"));
  for (const [i, name] of names.entries()) {
    const p = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get(name).data);
    p.friends = [names[1 - i]];
    p.items = { ...p.items, liechiberry: 1 };
    // Keep the 3-member party for the battle checks; four extra Pokémon are in boxes.
    if (i === 0) {
      for (let slot = 3; slot < 7; slot++) p.party.push({ ...p.party[0], id: `${name}-mon-${slot}` });
    }
    db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(p), name);
  }
  db.close();
  const [a, b] = tokens;
  const me = (await call("me", undefined, a)).data;
  const mon = me.party.find((c) => c.id === idsOf("BuildAlice")[0]);
  const moves = ownedMoves(mon);
  // Saving a build needs an item you own and moves the Pokémon knows.
  const bad = await call("builds/save", { pokemonId: mon.id, item: "masterball", moves }, a);
  assert.equal(bad.status, 400);
  const saved = await call("builds/save", { pokemonId: mon.id, name: "Berry", item: "liechiberry", moves: moves.slice(0, 1) }, a);
  assert.equal(saved.status, 200, JSON.stringify(saved.data));
  const build = saved.data.builds[0];
  assert.equal(build.item, "liechiberry");
  const team = await call("buildteams/save", { name: "Squad", slots: [{ pokemonId: mon.id, buildId: build.id }] }, a);
  assert.equal(team.data.buildTeams.length, 1);
  // A friend battle can bring the build; a build for a Pokémon that is not on the team is refused.
  const refused = await call("friends/challenge", { name: names[1], mode: "owned", style: "singles", team: idsOf("BuildAlice"), source: "collection", builds: { nobody: build.id } }, a);
  assert.equal(refused.status, 400);
  const room = await call("friends/challenge", { name: names[1], mode: "owned", style: "singles", team: idsOf("BuildAlice"), source: "collection", builds: { [mon.id]: build.id } }, a);
  assert.equal(room.status, 200, JSON.stringify(room.data));
  await call("rooms/join", { code: room.data.id }, b);
  const accepted = await call(`rooms/${room.data.id}/accept`, { team: idsOf("BuildBob"), source: "collection", style: "singles" }, b);
  assert.equal(accepted.status, 200, JSON.stringify(accepted.data));
  const live = (await call("rooms", undefined, a)).data.find((r) => r.id === room.data.id);
  assert.ok(live.battle, "the battle starts");
  // The battle shows the build's move only, and the Pokémon and Bag are unchanged.
  const lead = live.battle.request.side.pokemon[0];
  assert.equal(lead.item, "liechiberry");
  assert.equal(live.battle.request.active[0].moves.length, 1);
  const after = (await call("me", undefined, a)).data;
  assert.equal(after.party.find((c) => c.id === mon.id).heldItem ?? null, mon.heldItem ?? null);
  assert.deepEqual(ownedMoves(after.party.find((c) => c.id === mon.id)), moves);
  assert.equal(after.items.liechiberry, 1);
  // Deleting the build clears it from the team.
  const gone = await call("builds/delete", { id: build.id }, a);
  assert.equal(gone.data.buildTeams[0].slots[0].buildId, null);
  // The real account route creates a linked team plus both builds and never sends its internal retry receipts.
  const partner = me.party.find(c => c.id === idsOf("BuildAlice")[1]);
  const payload = { kind: "team", name: "AI pair", requestId: "0123456789abcdef0123456789abcdef",
    slots: [{ pokemonId: mon.id, name: "Lead", moves: moves.slice(0, 1), item: null },
      { pokemonId: partner.id, name: "Support", moves: ownedMoves(partner).slice(0, 1), item: null }] };
  const invalid = await call("builds/plan", { ...payload, slots: [payload.slots[0], { ...payload.slots[1], pokemonId: "not-owned" }] }, a);
  assert.equal(invalid.status, 400);
  assert.equal((await call("me", undefined, a)).data.builds.length, 0);
  const planned = await call("builds/plan", payload, a);
  assert.equal(planned.status, 200, JSON.stringify(planned.data));
  assert.equal(planned.data.builds.length, 2);
  assert.equal(planned.data.buildTeams.at(-1).name, "AI pair");
  assert.deepEqual(planned.data.buildTeams.at(-1).slots.map(slot => slot.buildId), planned.data.builds.map(build => build.id));
  const repeated = await call("builds/plan", payload, a);
  assert.equal(repeated.status, 200);
  assert.deepEqual(repeated.data.builds, planned.data.builds);
  assert.deepEqual(repeated.data.buildTeams, planned.data.buildTeams);
  assert.equal(Object.hasOwn(repeated.data, "buildPlanRequests"), false);

  const targetTeam = repeated.data.buildTeams.at(-1);
  const update = { ...payload, slots:[...payload.slots].reverse(), requestId:"abcdabcdabcdabcdabcdabcdabcdabcd",
    target:{id:targetTeam.id,version:planTargetVersion("team",targetTeam)} };
  const wrongAccount = await call("builds/plan-update", update, b);
  assert.equal(wrongAccount.status, 400);
  const replaced = await call("builds/plan-update", update, a);
  assert.equal(replaced.status, 200, JSON.stringify(replaced.data));
  assert.equal(replaced.data.buildTeams.length, repeated.data.buildTeams.length);
  assert.deepEqual(replaced.data.builds,repeated.data.builds);
  assert.deepEqual(replaced.data.buildTeams.at(-1).slots.map(slot=>slot.pokemonId),[partner.id,mon.id]);
  const retry = await call("builds/plan-update", update, a);
  assert.deepEqual(retry.data.buildTeams,replaced.data.buildTeams);
  const stale = await call("builds/plan-update", {...update,requestId:"22222222222222222222222222222222"},a);
  assert.equal(stale.status,400);
  assert.deepEqual((await call("me",undefined,a)).data.buildTeams,replaced.data.buildTeams);

  const third = me.party.find(c => c.id === idsOf("BuildAlice")[2]);
  const another = await call("builds/plan", { ...payload, name:"My named team", requestId:"33333333333333333333333333333333",
    slots:[{ ...payload.slots[0],name:"Do not overwrite" },
      { pokemonId:third.id,name:"Custom third build",moves:ownedMoves(third).slice(0,1),item:null }] }, a);
  assert.equal(another.status,200,JSON.stringify(another.data));
  assert.equal(another.data.builds.length,3);
  assert.deepEqual(another.data.builds.slice(0,2),planned.data.builds);
  assert.equal(another.data.builds.at(-1).name,"Custom third build");
  assert.equal(another.data.buildTeams.at(-1).name,"My named team");
  assert.deepEqual(another.data.buildTeams.at(-1).slots.map(slot=>slot.buildId),[planned.data.builds[0].id,another.data.builds.at(-1).id]);


  const allSlots = me.party.map(c => ({pokemonId:c.id, buildId:c.id === third.id ? another.data.builds.at(-1).id : null}));
  const sixSlots = allSlots.slice(0,6).reverse();
  const full = await call("buildteams/save", {name:"Full six", slots:sixSlots}, a);
  assert.equal(full.status, 200);
  assert.deepEqual(full.data.buildTeams.at(-1).slots, sixSlots);
  const overflow = await call("buildteams/save", {id:full.data.buildTeams.at(-1).id, slots:allSlots}, a);
  assert.equal(overflow.status, 400);
  assert.match(overflow.data.error, /1 to 6/);
  assert.deepEqual((await call("me",undefined,a)).data.buildTeams.at(-1).slots,sixSlots);

});
