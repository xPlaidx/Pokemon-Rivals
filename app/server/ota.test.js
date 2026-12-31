import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, mkdir, rm, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildManifest, cleanRelease, displayVersion, installLink } from "../shared/ota.js";
import { rollback, validatePublishTarget } from "../scripts/publish-ota.mjs";

test("the manifest and install link are what iOS expects", () => {
  const xml = buildManifest({ ipaUrl: "https://release.example.test/releases/9/Rivals.ipa?t=a&b", bundleId: "dev.rivals.prototype", version: "0.1.09" });
  assert.match(xml, /<string>software-package<\/string>/);
  assert.match(xml, /<string>https:\/\/release\.example\.test\/releases\/9\/Rivals\.ipa\?t=a&amp;b<\/string>/, "escaped");
  assert.match(xml, /<key>bundle-identifier<\/key>\s*<string>dev\.rivals\.prototype<\/string>/);
  assert.throws(() => buildManifest({ ipaUrl: "http://release.example.test/x.ipa", bundleId: "a", version: "1" }), /https/);
  assert.equal(installLink("https://e.test/m.plist?t=1.2"), "itms-services://?action=download-manifest&url=https%3A%2F%2Fe.test%2Fm.plist%3Ft%3D1.2");
  assert.equal(displayVersion("0.1.09"), "Beta 0.1.09");
  assert.equal(displayVersion("0.0.84"), "Alpha 0.0.84");
  assert.equal(displayVersion("1.0.0"), "Version 1.0.0");
  assert.equal(cleanRelease({ build: 0, version: "1", bundleId: "a" }), null);
  assert.equal(cleanRelease({ build: 5, version: "0.1.09", bundleId: "a" }).displayVersion, "Beta 0.1.09");
});

test("restoring the previous listing swaps latest and previous without touching the files", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-rb-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(join(dir, "releases", "113"), { recursive: true });
  await writeFile(join(dir, "releases", "113", "release.json"), "{}");
  await writeFile(join(dir, "releases", "latest.json"), JSON.stringify({ build: 114 }));
  await writeFile(join(dir, "releases", "previous.json"), JSON.stringify({ build: 113 }));
  rollback({ dest: dir, log() {} });
  assert.equal(JSON.parse(await readFile(join(dir, "releases", "latest.json"), "utf8")).build, 113);
  assert.equal(JSON.parse(await readFile(join(dir, "releases", "previous.json"), "utf8")).build, 114);
  await rm(join(dir, "releases", "113"), { recursive: true });
  assert.throws(() => rollback({ dest: dir, log() {} }), /missing/);
});

test("release host serves the install page, manifest and IPA only with a valid link", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-ota-"));
  const ipa = Buffer.from("PK-not-a-real-ipa-but-bytes-0123456789");
  const release = (build, version) => ({ build, version, bundleId: "dev.rivals.prototype", notes: ["Note <b>one</b>"], size: ipa.length });
  for (const [b, v] of [[113, "0.1.07"], [114, "0.1.08"], [115, "0.1.09"]]) {
    await mkdir(join(dir, "releases", String(b)), { recursive: true });
    await writeFile(join(dir, "releases", String(b), "release.json"), JSON.stringify(release(b, v)));
    if (b !== 115) await writeFile(join(dir, "releases", String(b), "Rivals.ipa"), ipa);
  }
  await writeFile(join(dir, "releases", "latest.json"), JSON.stringify({ build: 114 }));
  const child = spawn(process.execPath, ["server/index.js"], {
    env: { ...process.env, NODE_ENV: "test", PORT: "0", RIVALS_HOST: "127.0.0.1", RIVALS_DATA_DIR: dir, RIVALS_TRUSTED_PROXY_IPS: "", RIVALS_PUBLIC_URL: "https://release.example.test:10000", RIVALS_INSTALL_CODE: "open-sesame" },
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
        resolve(`http://127.0.0.1:${m[1]}`);
      }
    });
  });
  const token = (body) => fetch(`${base}/install/token`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const local = (u) => u.replace("https://release.example.test:10000", base); // the public address maps to this test server

  const pageHtml = await (await fetch(`${base}/install`)).text();
  assert.match(pageHtml, /Beta 0\.1\.08/);
  assert.match(pageHtml, /Note &lt;b&gt;one&lt;\/b&gt;/, "notes are escaped");
  assert.doesNotMatch(pageHtml, /itms-services/, "the install link is not in the public page");
  assert.match(pageHtml, /<img class="logo" src="\/install\/rivals-icon\.png"/);
  const icon = await fetch(base + "/install/rivals-icon.png");
  assert.match(icon.headers.get("content-type"), /^image\/png/);
  assert.deepEqual(Buffer.from(await icon.arrayBuffer()), await readFile(new URL("./assets/rivals-install-icon.png", import.meta.url)));


  const upd = await (await fetch(`${base}/app-update/ios.json`)).json();
  assert.deepEqual([upd.build, upd.url], [114, "https://release.example.test:10000/install"]);

  assert.equal((await token({ code: "wrong" })).status, 403);
  const ok = await (await token({ code: "open-sesame" })).json();
  assert.match(ok.link, /^itms-services:\/\/\?action=download-manifest&url=https%3A%2F%2Frelease\.example\.test%3A10000%2Freleases%2F114%2Fmanifest\.plist%3Ft%3D/);

  const manifestUrl = local(ok.manifestUrl);
  const manifest = await fetch(manifestUrl);
  assert.equal(manifest.status, 200);
  assert.match(manifest.headers.get("content-type"), /xml/);
  const xml = await manifest.text();
  assert.match(xml, /releases\/114\/Rivals\.ipa\?t=/);
  assert.equal((await fetch(`${base}/releases/114/manifest.plist`)).status, 403, "no token");
  assert.equal((await fetch(`${base}/releases/114/manifest.plist?t=1.bad`)).status, 403);
  assert.equal((await fetch(`${base}/releases/113/manifest.plist?t=${new URL(manifestUrl).searchParams.get("t")}`)).status, 403, "a token is for one build");

  const ipaUrl = local(xml.match(/<string>(https:[^<]*Rivals\.ipa[^<]*)<\/string>/)[1].replace(/&amp;/g, "&"));
  const got = await fetch(ipaUrl);
  assert.equal(got.status, 200);
  assert.deepEqual(Buffer.from(await got.arrayBuffer()), ipa);
  const part = await fetch(ipaUrl, { headers: { Range: "bytes=0-1" } });
  assert.equal(part.status, 206);
  assert.equal((await fetch(`${base}/releases/114/Rivals.ipa`)).status, 403);
  assert.equal((await fetch(`${base}/releases/..%2f114/Rivals.ipa?t=1.x`)).status, 404, "no path tricks");

  // A staged release (files there, not yet latest) can be tested by asking for its build; an incomplete one cannot.
  assert.equal((await (await token({ code: "open-sesame", build: 113 })).json()).build, 113);
  assert.equal((await token({ code: "open-sesame", build: 115 })).status, 503, "no IPA yet");
  assert.equal((await token({ code: "open-sesame", build: "../x" })).status, 503);

  // Restoring the previous listing: latest.json points back at 113.
  await writeFile(join(dir, "releases", "latest.json"), JSON.stringify({ build: 113 }));
  assert.equal((await (await fetch(`${base}/app-update/ios.json`)).json()).build, 113);
  // A latest.json that points at a release with no IPA is ignored (the app update check falls back to 404).
  await writeFile(join(dir, "releases", "latest.json"), JSON.stringify({ build: 115 }));
  assert.equal((await fetch(`${base}/app-update/ios.json`)).status, 404);

  await writeFile(join(dir, "releases", "latest.json"), JSON.stringify({ build: 114 }));
  // Guessing the code is limited.
  let last = 0;
  for (let i = 0; i < 12; i++) last = (await token({ code: `guess${i}` })).status;
  assert.equal(last, 429);
});

test("tester Beta is isolated from Main, including staged downloads and rollback", async (t) => {
  const { createOta } = await import("./ota.js");
  const express = (await import("express")).default;
  const dir = await mkdtemp(join(tmpdir(), "rivals-beta-"));
  const bytes = Buffer.from("PK-beta-test");
  for (const [channel, builds] of [["main", [216]], ["beta", [217, 218]]]) {
    for (const build of builds) {
      const folder = join(dir, "releases", channel === "beta" ? "beta" : "", String(build));
      await mkdir(folder, { recursive: true });
      await writeFile(join(folder, "release.json"), JSON.stringify({ build, version: "1.0.17", bundleId: "dev.rivals.prototype", notes: ["Testers only"] }));
      await writeFile(join(folder, "Rivals.ipa"), bytes);
    }
  }
  await writeFile(join(dir, "releases/latest.json"), JSON.stringify({ build: 216 }));
  await writeFile(join(dir, "releases/latest-beta.json"), JSON.stringify({ build: 218 }));
  await writeFile(join(dir, "releases/previous-beta.json"), JSON.stringify({ build: 217 }));
  let now = Date.now();
  const env = { RIVALS_PUBLIC_URL: "https://release.example.test", RIVALS_INSTALL_CODE: "main-code", RIVALS_BETA_CODE: "testers-code" };
  const ota = createOta({ dataDir: dir, env, now: () => now });
  const app = express();
  ota.register(app, express);
  const server = await new Promise((resolve) => { const s = app.listen(0, "127.0.0.1", () => resolve(s)); });
  t.after(async () => { await new Promise((r) => server.close(r)); await rm(dir, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (path, body) => fetch(base + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const token = (body) => post("/install/token", body);
  const local = (url) => url.replace(env.RIVALS_PUBLIC_URL, base);
  assert.equal(ota.update().build, 216);
  assert.deepEqual([ota.update("beta").build, ota.update("beta").url], [218, "https://release.example.test/install/beta"]);
  const html = await (await fetch(base + "/install/beta")).text();
  assert.match(html, /Tester preview/);
  assert.doesNotMatch(html, /Testers only/);
  assert.equal((await post("/app-update/beta/access", { code: "main-code" })).status, 403);
  const access = await (await post("/app-update/beta/access", { code: "testers-code" })).json();
  assert.equal(ota.betaAccess(access.token), true);
  assert.equal(ota.betaAccess("invented"), false);
  assert.equal((await token({ code: "main-code", channel: "beta" })).status, 403);
  assert.equal((await token({ code: "main-code", build: 218 })).status, 503, "Main cannot access staged Beta build");
  assert.equal((await token({ code: "testers-code", channel: "beta", build: 216 })).status, 503);
  assert.equal((await token({ code: "testers-code", channel: "../beta" })).status, 400);
  const beta = await (await token({ code: "testers-code", channel: "beta" })).json();
  const main = await (await token({ code: "main-code" })).json();
  assert.equal(main.build, 216);
  assert.equal(beta.build, 218);
  const manifest = await (await fetch(local(beta.manifestUrl))).text();
  assert.match(manifest, /releases\/beta\/218\/Rivals.ipa/);
  const betaSig = new URL(beta.manifestUrl).searchParams.get("t");
  const mainSig = new URL(main.manifestUrl).searchParams.get("t");
  assert.equal((await fetch(`${base}/releases/beta/218/Rivals.ipa?t=${betaSig}`)).status, 200);
  assert.equal((await fetch(`${base}/releases/beta/218/Rivals.ipa?t=${mainSig}`)).status, 403);
  assert.equal((await fetch(`${base}/releases/beta/218/Rivals.ipa`)).status, 403);
  rollback({ dest: dir, channel: "beta", log() {} });
  assert.equal(ota.latest("beta").build, 217);
  assert.equal(ota.latest().build, 216);
  assert.equal(JSON.parse(await readFile(join(dir, "releases/previous-beta.json"))).build, 218);
  now += 31 * 86400000;
  assert.equal(ota.betaAccess(access.token), false);
  now -= 31 * 86400000;
  env.RIVALS_BETA_CODE = "rotated-code";
  assert.equal(ota.betaAccess(access.token), false, "rotating tester code revokes saved feed access");
  env.RIVALS_BETA_CODE = "";
  assert.equal((await post("/app-update/beta/access", { code: "testers-code" })).status, 503);
});


test("publisher promotes identical tested bytes but rejects build reuse across branches", () => {
  const info = { build: 218, sha256: "same-ipa" };
  assert.doesNotThrow(() => validatePublishTarget({ info, current: { build: 216 }, other: { build: 218, sha256: "same-ipa" } }));
  assert.throws(() => validatePublishTarget({ info, current: { build: 218 } }), /not newer/);
  assert.throws(() => validatePublishTarget({ info, other: { build: 218, sha256: "different-ipa" } }), /different IPA bytes/);
  assert.throws(() => validatePublishTarget({ info, existing: { build: 218, sha256: "different-ipa" }, force: true }), /different IPA bytes/);
  assert.doesNotThrow(() => validatePublishTarget({ info, existing: { build: 218, sha256: "same-ipa" }, force: true }));
});
