import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

test("feedback endpoint stores a message and screenshots as files and rejects junk", async () => {
  const dir = mkdtempSync(join(tmpdir(), "rivals-feedback-"));
  const port = 4300 + Math.floor(Math.random() * 500);
  const child = spawn(
    process.execPath,
    [fileURLToPath(new URL("./index.js", import.meta.url))],
    { env: { ...process.env, PORT: String(port), RIVALS_DATA_DIR: dir }, stdio: "ignore" },
  );
  try {
    let up = false;
    for (let i = 0; i < 50 && !up; i++) {
      try {
        up = (await fetch(`http://127.0.0.1:${port}/api/roster`)).status < 500;
      } catch {
        await new Promise((r) => setTimeout(r, 200));
      }
    }
    assert.ok(up, "server started");
    const send = (body) =>
      fetch(`http://127.0.0.1:${port}/api/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    assert.equal((await send({})).status, 400);
    assert.equal((await send({ message: "x", screenshots: ["data:text/html;base64,AAAA"] })).status, 400);
    const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
    const ok = await send({ message: "Great game", screenshots: [png], name: "QA", app: "0.14" });
    assert.equal(ok.status, 200);
    const [entry] = readdirSync(join(dir, "feedback"));
    const saved = JSON.parse(readFileSync(join(dir, "feedback", entry, "feedback.json"), "utf8"));
    assert.equal(saved.message, "Great game");
    assert.equal(saved.screenshots, 1);
    assert.ok(readdirSync(join(dir, "feedback", entry)).includes("screenshot-1.png"));
  } finally {
    child.kill();
  }
});
