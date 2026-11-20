import test from "node:test";
import assert from "node:assert/strict";
import { storageSlots, planStorageDrop } from "../shared/storage.js";
test("large valid storage moves pass while oversized and invalid requests remain bounded", async (t) => {
  const { spawn } = await import("node:child_process");
  const { DatabaseSync } = await import("node:sqlite");
  const { mkdtemp, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { once } = await import("node:events");
  const dir = await mkdtemp(join(tmpdir(), "rivals-storage-body-"));
  const child = spawn(process.execPath, ["server/index.js"], {
    env: {
      ...process.env,
      NODE_ENV: "test",
      PORT: "0",
      RIVALS_HOST: "127.0.0.1",
      RIVALS_DATA_DIR: dir,
      RIVALS_TRUSTED_PROXY_IPS: "",
      RIVALS_TEST_REGISTRATION: "1",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  t.after(async () => {
    if (child.exitCode === null) {
      child.kill();
      await once(child, "exit");
    }
    await rm(dir, { recursive: true, force: true });
  });
  const base = await new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(Error("Server startup timed out")),
      15000,
    );
    child.once("error", reject);
    child.stdout.on("data", (d) => {
      const m = String(d).match(/127\.0\.0\.1:(\d+)/);
      if (m) {
        clearTimeout(timer);
        resolve(`http://127.0.0.1:${m[1]}/api/`);
      }
    });
  });
  let token;
  const call = async (path, body) => {
    const r = await fetch(base + path, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: r.status, data: await r.json() };
  };
  token = (
    await call("auth", {
      name: "StorageQA",
      email: "storage@example.test",
      password: "testing-password-123",
      register: true,
    })
  ).data.token;
  assert.ok(token);
  const db = new DatabaseSync(join(dir, "game.sqlite"));t.after(() => db.close());
  const { randomUUID } = await import("node:crypto");
  const stored=JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get("StorageQA").data);
  const starter=stored.party[0];
  for(let i=0;i<300;i++) stored.party.push({...starter,id:randomUUID()});
  stored.boxSlots=storageSlots(stored);
  db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(stored),"StorageQA");
  const out=planStorageDrop(stored,starter.id,"box",0);
  assert.ok(Buffer.byteLength(JSON.stringify(out))>8192,"reproduces the old parser limit");
  const moved=await call("party",out);assert.equal(moved.status,200);assert.equal(moved.data.teamIds[0],stored.boxSlots[0]);assert.equal(moved.data.boxSlots[0],starter.id);
  const into=planStorageDrop(moved.data,starter.id,"party",0);
  const restored=await call("party",into);assert.equal(restored.status,200);assert.deepEqual(restored.data.teamIds,stored.teamIds);assert.deepEqual(restored.data.boxSlots,stored.boxSlots);
  const invalid=structuredClone(into);invalid.boxSlots[0]="foreign";
  assert.equal((await call("party",invalid)).status,400);
  const tooLarge=await call("party",{...into,padding:"x".repeat(256*1024)});assert.equal(tooLarge.status,413);assert.match(tooLarge.data.error,/too large/i);
  assert.equal((await call("pokemon/name",{id:starter.id,name:"x".repeat(9000)})).status,413,"other endpoints retain 8 KB limit");
  const saved=JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get("StorageQA").data);assert.deepEqual(saved.teamIds,stored.teamIds);assert.deepEqual(saved.boxSlots,stored.boxSlots);
});
