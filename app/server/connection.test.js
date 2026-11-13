import test from "node:test";
import assert from "node:assert/strict";
import { normalizeServerUrl, checkServer, CLIENT_API_VERSION } from "../src/server-connection.js";

test("server addresses are tidied: https is assumed, paths and trailing slashes are dropped", () => {
  assert.equal(normalizeServerUrl("my-pc.tail1234.ts.net"), "https://my-pc.tail1234.ts.net");
  assert.equal(normalizeServerUrl("  http://192.168.1.20:3001/ "), "http://192.168.1.20:3001");
  assert.equal(normalizeServerUrl("https://example.com/api/health"), "https://example.com");
  assert.equal(normalizeServerUrl(""), "");
  assert.throws(() => normalizeServerUrl("http://"), /server address/);
});

test("checkServer reads the health check: connected, not a Rivals server, newer or older protocol, unreachable", async () => {
  const real = globalThis.fetch;
  const answer = (body, ok = true, status = 200) => async () => ({ ok, status, json: async () => body });
  try {
    globalThis.fetch = answer({ ok: true, version: "0.2.0", apiVersion: CLIENT_API_VERSION });
    const good = await checkServer("https://x.example");
    assert.equal(good.status, "connected");
    assert.equal(good.version, "0.2.0");
    globalThis.fetch = answer({ ok: true, version: "0.2.0" });
    assert.equal((await checkServer("https://x.example")).status, "connected", "an older server without a protocol number counts as 1");
    globalThis.fetch = answer({ hello: "world" });
    assert.equal((await checkServer("https://x.example")).status, "bad");
    globalThis.fetch = answer({ ok: true, apiVersion: CLIENT_API_VERSION + 1 });
    assert.equal((await checkServer("https://x.example")).status, "outdated-app");
    globalThis.fetch = answer({ ok: true, apiVersion: CLIENT_API_VERSION - 1 });
    assert.equal((await checkServer("https://x.example")).status, "outdated-server");
    globalThis.fetch = answer({}, false, 500);
    assert.equal((await checkServer("https://x.example")).status, "bad");
    globalThis.fetch = async () => {
      throw new TypeError("Failed to fetch");
    };
    assert.equal((await checkServer("https://x.example")).status, "unreachable");
    assert.equal((await checkServer("")).status, "none");
  } finally {
    globalThis.fetch = real;
  }
});
