import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import express from "express";
import { authRateLimit, configureAuthProxy } from "./accounts.js";

test("auth throttling groups IPv6 clients and resets after one minute", async (t) => {
  const app = express();
  assert.throws(() => configureAuthProxy(app, "true"), /literal IP/);
  assert.throws(() => configureAuthProxy(app, "127.0.0.0/8"), /literal IP/);
  configureAuthProxy(app, "127.0.0.1");
  let time = 0;
  app.post(
    "/api/auth",
    authRateLimit({ now: () => time, maxClients: 2 }),
    (req, res) => res.sendStatus(204),
  );
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, "listening");
  async function request(address) {
    return fetch(`http://127.0.0.1:${server.address().port}/api/auth`, {
      method: "POST",
      headers: { "X-Forwarded-For": `203.0.113.8, ${address}` },
    });
  }
  for (let i = 1; i <= 20; i++)
    assert.equal((await request(`2001:db8:1:2::${i}`)).status, 204);
  time = 59000;
  const limited = await request("2001:db8:1:2::99");
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get("retry-after"), "1");
  assert.equal((await request("2001:db8:1:3::1")).status, 204);
  assert.equal((await request("198.51.100.2")).status, 429);
  time = 60000;
  assert.equal((await request("198.51.100.2")).status, 204);
  time = 120000;
  assert.equal((await request("2001:db8:1:2::99")).status, 204);
});
