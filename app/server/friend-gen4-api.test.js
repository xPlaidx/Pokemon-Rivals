import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { catalog, speciesData } from "../shared/game-data.js";

for (const style of ["singles", "doubles"]) test(`account friend ${style} with Gen 4 Pokémon, moves and items plays to the end`, { timeout: 60000 }, async t => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-friend-gen4-"));
  const child = spawn(process.execPath, ["server/index.js"], { env: { ...process.env,
    NODE_ENV: "test", PORT: "0", RIVALS_HOST: "127.0.0.1", RIVALS_DATA_DIR: dir,
    RIVALS_TRUSTED_PROXY_IPS: "", RIVALS_TEST_REGISTRATION: "1" }, stdio: ["ignore", "pipe", "pipe"] });
  t.after(async () => { if (child.exitCode === null) { child.kill(); await once(child, "exit"); } await rm(dir, { recursive: true, force: true }); });
  const base = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Local account server startup timed out")), 15000);
    child.once("error", e => { clearTimeout(timer); reject(e); });
    child.once("exit", code => { clearTimeout(timer); reject(Error(`Local account server exited: ${code}`)); });
    child.stdout.on("data", d => { const m = String(d).match(/127\.0\.0\.1:(\d+)/); if (m) { clearTimeout(timer); resolve(`http://127.0.0.1:${m[1]}/api/`); } });
  });
  const call = async (path, body, token) => {
    const r = await fetch(base + path, { method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(10000) });
    return { status: r.status, data: r.status === 204 ? null : await r.json() };
  };
  const tokens = [];
  const names = ["SinnohAlice", "SinnohBob"];
  for (const name of names) tokens.push((await call("auth", { name, email: `${name}@example.test`, password: "testing-password-123", register: true })).data.token);
  const teams = [["Lucario", "Garchomp", "Rotom", "Staraptor"], ["Infernape", "Empoleon", "Weavile", "Luxray"]];
  const items = ["choicescarf", "lifeorb", "focussash", "leftovers"];
  const db = new DatabaseSync(join(dir, "game.sqlite"));
  for (const [index, name] of names.entries()) {
    const p = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get(name).data);
    p.friends = [names[1 - index]];
    // Only the first player has opened Sinnoh: the other must still be able to face its Pokémon.
    if (!index) p.regionsOpen = ["johto", "hoenn", "sinnoh"];
    p.party = teams[index].map((species, i) => ({ ...p.party[0], id: `${name}-${i}`, species, level: 50, growthVersion: 1, heldItem: items[i], gender: "M",
      moveIds: [...new Set(speciesData(species).levelUp.map((e) => e.move))].filter((m) => catalog.moves[m]).slice(-4), nature: "Hardy", abilitySlot: 0 }));
    p.teamIds = p.party.map((c) => c.id);
    db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(p), name);
  }
  db.close();
  const mine = [];
  for (const token of tokens) mine.push((await call("me", undefined, token)).data.party);
  const room = await call("friends/challenge", { name: names[1], mode: "owned", style, team: mine[0].slice(0, style === "doubles" ? 4 : 3).map((c) => c.id), level: 50 }, tokens[0]);
  assert.equal(room.status, 200, JSON.stringify(room.data));
  await call("rooms/join", { code: room.data.id }, tokens[1]);
  const accepted = await call(`rooms/${room.data.id}/accept`, { team: mine[1].slice(0, style === "doubles" ? 4 : 3).map((c) => c.id), level: 50, style }, tokens[1]);
  assert.equal(accepted.status, 200, JSON.stringify(accepted.data));
  let ended = false, moves = 0;
  const refused = [];
  for (let turn = 0; turn < 400 && !ended; turn++) {
    for (const token of tokens) {
      const r = (await call("rooms", undefined, token)).data.find((x) => x.id === room.data.id);
      if (r.battle.ended) { ended = true; break; }
      const request = r.battle.request;
      if (!request || request.wait) continue;
      const bench = request.side.pokemon.map((c, i) => [c, i + 1]).filter(([c]) => !c.active && !c.condition.endsWith(" fnt"));
      let choice;
      if (style === "doubles") {
        const spare = [...bench];
        choice = request.side.pokemon.slice(0, 2).map((own, i) => {
          if (request.forceSwitch) return request.forceSwitch[i] && spare.length ? `switch ${spare.shift()[1]}` : "pass";
          if (own.condition.endsWith(" fnt") || !request.active?.[i]) return "pass";
          const k = request.active[i].moves.findIndex((m) => !m.disabled && m.pp !== 0);
          const target = request.active[i].moves[Math.max(0, k)].target;
          return `move ${Math.max(0, k) + 1}${["normal", "any", "adjacentFoe"].includes(target) ? " 1" : ""}`;
        }).join(", ");
      } else choice = request.forceSwitch ? `switch ${bench[0][1]}` : `move ${1 + Math.max(0, request.active[0].moves.findIndex((m) => !m.disabled && m.pp !== 0))}`;
      let moved = await call(`rooms/${room.data.id}/move`, { choice }, token);
      // A foe slot that has fainted cannot be aimed at: aim at the other one.
      if (moved.status !== 200 && style === "doubles") moved = await call(`rooms/${room.data.id}/move`, { choice: choice.replaceAll(/(move \d) 1/g, "$1 2") }, token);
      if (moved.status === 200) moves++;
      else refused.push(`${choice}: ${JSON.stringify(moved.data)}`);
      if (moved.status === 200 && moved.data.battle?.ended) { ended = true; break; }
    }
  }
  assert.ok(ended, `unfinished after ${moves} moves: ${refused.slice(-3).join(" | ")}`);
});
