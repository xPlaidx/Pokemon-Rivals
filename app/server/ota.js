// Over-the-air Ad Hoc installs from Edith: an Install page, a manifest and the signed IPA, plus the
// /app-update/ios.json the app reads. Signing stays on the owner's Mac; this only serves files the publish
// script copied into <dataDir>/releases (see docs/OTA_INSTALL.md).
//
// Access: the page is public but shows only the version and notes. Getting the manifest or IPA needs the install
// code (RIVALS_INSTALL_CODE or <dataDir>/.install-code). The code is exchanged for a short-lived signed link, so
// iOS can download the manifest and IPA with no cookies and no login. An IPA only runs on devices in the profile.
import { createHmac, randomBytes, timingSafeEqual, createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync, chmodSync } from "node:fs";
import { join } from "node:path";
import { buildManifest, cleanRelease, escapeXml, installLink } from "../shared/ota.js";

export const TOKEN_TTL_MS = 2 * 3600 * 1000;
const BUILD = /^[0-9]{1,9}$/;

function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

export function createOta({ dataDir, env = process.env, now = () => Date.now() }) {
  const releases = join(dataDir, "releases");
  const publicUrl = String(env.RIVALS_PUBLIC_URL || "").replace(/\/+$/, "");
  const secretFile = join(dataDir, ".install-secret");
  let secret = null;
  const getSecret = () => {
    if (secret) return secret;
    if (!existsSync(secretFile)) {
      mkdirSync(dataDir, { recursive: true });
      writeFileSync(secretFile, randomBytes(32).toString("hex"), { mode: 0o600 });
      try {
        chmodSync(secretFile, 0o600);
      } catch {}
    }
    secret = Buffer.from(readFileSync(secretFile, "utf8").trim(), "hex");
    return secret;
  };
  const installCode = () => {
    const fromEnv = String(env.RIVALS_INSTALL_CODE || "").trim();
    if (fromEnv) return fromEnv;
    try {
      return readFileSync(join(dataDir, ".install-code"), "utf8").trim();
    } catch {
      return "";
    }
  };
  const digest = (s) => createHash("sha256").update(String(s)).digest();
  const sameCode = (a, b) => timingSafeEqual(digest(a), digest(b));
  const sign = (build, exp) => createHmac("sha256", getSecret()).update(`${build}.${exp}`).digest("base64url");
  const makeToken = (build) => {
    const exp = now() + TOKEN_TTL_MS;
    return `${exp}.${sign(build, exp)}`;
  };
  const checkToken = (build, token) => {
    const [exp, sig] = String(token || "").split(".");
    if (!/^[0-9]{10,16}$/.test(exp || "") || !sig || Number(exp) < now()) return false;
    const want = sign(build, exp);
    return sig.length === want.length && timingSafeEqual(Buffer.from(sig), Buffer.from(want));
  };

  const release = (build) => (BUILD.test(String(build)) ? cleanRelease(readJson(join(releases, String(build), "release.json"))) : null);
  const ipaPath = (build) => join(releases, String(build), "Rivals.ipa");
  // A release is only "latest" when its files are all there.
  const latest = () => {
    const pointer = readJson(join(releases, "latest.json"));
    const r = pointer && release(pointer.build);
    return r && existsSync(ipaPath(r.build)) ? r : null;
  };
  const ipaUrl = (r, token) => `${publicUrl}/releases/${r.build}/Rivals.ipa?t=${encodeURIComponent(token)}`;
  const manifestUrl = (r, token) => `${publicUrl}/releases/${r.build}/manifest.plist?t=${encodeURIComponent(token)}`;

  // Wrong-code attempts: 10 per 10 minutes per address.
  const tries = new Map();
  const tooMany = (ip) => {
    const t = now();
    const list = (tries.get(ip) || []).filter((x) => t - x < 600000);
    tries.set(ip, list);
    return list.length >= 10;
  };

  function page(r) {
    const code = installCode();
    const ready = !!(r && publicUrl && code);
    const notes = r?.notes?.length ? `<ul>${r.notes.map((n) => `<li>${escapeXml(n)}</li>`).join("")}</ul>` : "";
    const head = r
      ? `<h1>${escapeXml(r.displayVersion)}</h1><p class="meta">Build ${r.build}</p>${notes}`
      : `<h1>No build yet</h1><p class="meta">Nothing has been published.</p>`;
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="robots" content="noindex"><title>Install Rivals</title>
<style>:root{color-scheme:dark light;--bg:#101a14;--card:#1b2b22;--text:#eef6ef;--muted:#9db3a4;--accent:#d8f08c}@media(prefers-color-scheme:light){:root{--bg:#f2f6f1;--card:#fff;--text:#14221a;--muted:#5d7365;--accent:#2f6b3f}}
body{margin:0;background:var(--bg);color:var(--text);font:16px/1.45 -apple-system,system-ui,sans-serif;padding:max(24px,env(safe-area-inset-top)) 16px 40px}main{max-width:460px;margin:0 auto}
h1{font-size:1.7rem;margin:.2em 0}.meta{color:var(--muted);margin:0 0 12px}.card{background:var(--card);border-radius:18px;padding:18px;margin:16px 0}ul{padding-left:1.2em}
input{width:100%;box-sizing:border-box;font:inherit;padding:14px;border-radius:12px;border:1px solid var(--muted);background:transparent;color:var(--text)}
.btn{display:block;width:100%;box-sizing:border-box;text-align:center;font:inherit;font-weight:700;padding:15px;border:0;border-radius:14px;background:var(--accent);color:#12200f;text-decoration:none;margin-top:12px}
small,.note{color:var(--muted)}#err{color:#e5736a;min-height:1.4em}[hidden]{display:none}</style></head><body><main>
<p class="meta">Pokémon Rivals</p>${head}
${
  ready
    ? `<div class="card"><label for="code">Install code</label><input id="code" type="password" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="From the person who invited you">
<button class="btn" id="go" type="button">Get Rivals</button><p id="err" role="alert"></p>
<a class="btn" id="install" href="#" hidden>Install Rivals</a><p class="note" id="after" hidden>Tap Install, then Install again when iOS asks. The app appears on your Home Screen. Updating keeps your save: install over the existing app, never delete it first.</p></div>`
    : `<div class="card"><p>${r ? "Installing from this page is not set up on the server yet." : "Check back soon."}</p></div>`
}
<p class="note">Only phones whose ID the owner added to the build can run it. If it says it can't be installed, send the owner your device ID (UDID), then try the new build. iPhone with iOS 16+: Settings > Privacy &amp; Security > Developer Mode may need turning on.</p>
<small>Alternative: install the IPA with Sideloadly using Normal Install.</small></main>
<script>
const $=(i)=>document.getElementById(i);
const saved=()=>{try{return localStorage.getItem("rivals.install-code")||""}catch{return""}};
const fromHash=new URLSearchParams(location.hash.slice(1)).get("code");
if($("code")){$("code").value=fromHash||saved();
async function go(){$("err").textContent="";$("go").disabled=true;
try{const r=await fetch("/install/token",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code:$("code").value.trim()})});
const d=await r.json().catch(()=>({}));
if(!r.ok){$("err").textContent=d.error||"That didn't work.";return}
try{localStorage.setItem("rivals.install-code",$("code").value.trim())}catch{}
$("install").href=d.link;$("install").hidden=false;$("after").hidden=false;$("go").hidden=true;$("code").hidden=true;
}catch{$("err").textContent="Couldn't reach the server."}finally{$("go").disabled=false}}
$("go").onclick=go;if(fromHash)go();}
</script></body></html>`;
  }

  function register(app, express) {
    app.get("/install", (req, res) => {
      res.set("Cache-Control", "no-store").type("html").send(page(latest()));
    });
    app.post("/install/token", express.json({ limit: "2kb" }), (req, res) => {
      // The publish script asks for a link to a release that is staged but not yet latest (to test it first).
      const asked = req.body?.build !== undefined ? release(req.body.build) : null;
      const r = asked && existsSync(ipaPath(asked.build)) ? asked : req.body?.build !== undefined ? null : latest();
      const code = installCode();
      if (!publicUrl || !code || !r) return res.status(503).json({ error: "Installing isn't set up on the server yet." });
      if (tooMany(req.ip)) return res.status(429).json({ error: "Too many tries. Wait a few minutes." });
      if (typeof req.body?.code !== "string" || !sameCode(req.body.code.trim(), code)) {
        tries.get(req.ip).push(now());
        return res.status(403).json({ error: "That install code isn't right." });
      }
      const token = makeToken(r.build);
      res.json({ link: installLink(manifestUrl(r, token)), manifestUrl: manifestUrl(r, token), build: r.build, version: r.displayVersion, expiresAt: now() + TOKEN_TTL_MS });
    });
    app.get("/releases/:build/manifest.plist", (req, res) => {
      const r = release(req.params.build);
      if (!r || !checkToken(r.build, req.query.t) || !publicUrl) return res.sendStatus(r ? 403 : 404);
      res.type("text/xml").send(buildManifest({ ipaUrl: ipaUrl(r, req.query.t), bundleId: r.bundleId, version: r.version }));
    });
    app.get("/releases/:build/Rivals.ipa", (req, res) => {
      const r = release(req.params.build);
      if (!r || !existsSync(ipaPath(r.build))) return res.sendStatus(404);
      if (!checkToken(r.build, req.query.t)) return res.sendStatus(403);
      res.set("Cache-Control", "private, max-age=0").type("application/octet-stream").sendFile(ipaPath(r.build));
    });
  }

  // For /app-update/ios.json: the latest published release, with the install page as the link.
  function update() {
    const r = latest();
    if (!r || !publicUrl) return null;
    return { build: r.build, version: r.version, displayVersion: r.displayVersion, notes: r.notes, url: `${publicUrl}/install` };
  }
  return { register, update, latest, checkToken, makeToken };
}
