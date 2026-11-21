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
import { installPage, releasePointer, updateChannel } from "../shared/update-channels.js";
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
  const installCode = (channel = "main") => {
    if (channel === "beta") return String(env.RIVALS_BETA_CODE || "").trim();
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
  const sign = (build, exp, channel = "main") => createHmac("sha256", getSecret()).update(`${channel === "beta" ? "beta." : ""}${build}.${exp}`).digest("base64url");
  const makeToken = (build, channel = "main") => {
    const exp = now() + TOKEN_TTL_MS;
    return `${exp}.${sign(build, exp, channel)}`;
  };
  const checkToken = (build, token, channel = "main") => {
    const [exp, sig] = String(token || "").split(".");
    if (!/^[0-9]{10,16}$/.test(exp || "") || !sig || Number(exp) < now()) return false;
    const want = sign(build, exp, channel);
    return sig.length === want.length && timingSafeEqual(Buffer.from(sig), Buffer.from(want));
  };

  const release = (build, channel = "main") => (BUILD.test(String(build)) ? cleanRelease(readJson(join(releases, channel === "beta" ? "beta" : "", String(build), "release.json"))) : null);
  const ipaPath = (build, channel = "main") => join(releases, channel === "beta" ? "beta" : "", String(build), "Rivals.ipa");
  // A release is only "latest" when its files are all there.
  const latest = (channel = "main") => {
    const pointer = readJson(join(dataDir, releasePointer(channel)));
    const r = pointer && release(pointer.build, channel);
    return r && existsSync(ipaPath(r.build, channel)) ? r : null;
  };
  const ipaUrl = (r, token, channel = "main") => `${publicUrl}/releases/${channel === "beta" ? "beta/" : ""}${r.build}/Rivals.ipa?t=${encodeURIComponent(token)}`;
  const manifestUrl = (r, token, channel = "main") => `${publicUrl}/releases/${channel === "beta" ? "beta/" : ""}${r.build}/manifest.plist?t=${encodeURIComponent(token)}`;

  // Wrong-code attempts: 10 per 10 minutes per address.
  const tries = new Map();
  const tooMany = (ip) => {
    const t = now();
    const list = (tries.get(ip) || []).filter((x) => t - x < 600000);
    tries.set(ip, list);
    return list.length >= 10;
  };

  function page(r, channel = "main") {
    const code = installCode(channel);
    const ready = !!((r || channel === "beta") && publicUrl && code);
    const notes = r?.notes?.length ? `<ul>${r.notes.map((n) => `<li>${escapeXml(n)}</li>`).join("")}</ul>` : "";
    const head = r
      ? `<p class="meta version">${escapeXml(r.displayVersion)}</p>`
      : `<p class="meta version">${channel === "beta" ? "Tester preview" : "No version yet"}</p>`;
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="robots" content="noindex"><title>Install Rivals</title>
<style>:root{color-scheme:dark light;--bg:#101a14;--card:#1b2b22;--text:#eef6ef;--muted:#9db3a4;--accent:#d8f08c}@media(prefers-color-scheme:light){:root{--bg:#f2f6f1;--card:#fff;--text:#14221a;--muted:#5d7365;--accent:#2f6b3f}}
body{margin:0;background:var(--bg);color:var(--text);font:16px/1.45 -apple-system,system-ui,sans-serif;padding:max(24px,env(safe-area-inset-top)) 16px 40px}main{max-width:460px;margin:0 auto}
header{text-align:center;margin:0}.logo{border-radius:22px;display:block;margin:0 auto 8px}h1{font-size:2.4rem;line-height:1.1;margin:.1em 0}.version{margin:4px 0 0}.meta{color:var(--muted);margin:0 0 8px}.card{background:var(--card);border-radius:18px;padding:14px;margin:10px 0}ul{padding-left:1.2em}
input{width:100%;box-sizing:border-box;font:inherit;padding:14px;border-radius:12px;border:1px solid var(--muted);background:transparent;color:var(--text)}
.btn{display:block;width:100%;box-sizing:border-box;text-align:center;font:inherit;font-weight:700;padding:15px;border:0;border-radius:14px;background:var(--accent);color:#12200f;text-decoration:none;margin-top:10px}
small,.note{color:var(--muted)}#err{color:#e5736a;min-height:0;margin:8px 0 0}#err:empty{display:none}.card ol{margin:12px 0 0;padding-left:1.3em}.card .btn:first-child{margin-top:0}[hidden]{display:none}</style></head><body><main>
<header><img class="logo" src="data:image/png;base64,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" alt="" width="96" height="96"><h1>Pokémon Rivals</h1>${channel === "beta" ? "<p class=meta>Beta updates</p>" : ""}${head}</header>${notes}
${
  ready
    ? `<div class="card"><label for="code">Install code</label><input id="code" type="password" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="From the person who invited you">
<button class="btn" id="go" type="button">Get Pokemon Rivals</button><p id="err" role="alert"></p>
<a class="btn" id="install" href="#" hidden>Install Pokémon Rivals</a><ol class="note" id="after" hidden><li>Tap Install, then Install again when iOS asks.</li><li>Press the Home button or swipe up to go to your Home Screen.</li><li>Watch the Rivals icon fill up, then open it.</li></ol></div>`
    : `<div class="card"><p>${r ? "Installing from this page is not set up on the server yet." : "Check back soon."}</p></div>`
}
</main>
<script>
const $=(i)=>document.getElementById(i);
const saved=()=>{try{return localStorage.getItem("rivals.install-code${channel === "beta" ? ".beta" : ""}")||""}catch{return""}};
const fromHash=new URLSearchParams(location.hash.slice(1)).get("code");
if($("code")){$("code").value=fromHash||saved();
async function go(){$("err").textContent="";$("go").disabled=true;
try{const r=await fetch("/install/token",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code:$("code").value.trim(),channel:${JSON.stringify(channel)}})});
const d=await r.json().catch(()=>({}));
if(!r.ok){$("err").textContent=d.error||"That didn't work.";if(r.status===403)try{localStorage.removeItem("rivals.install-code${channel === "beta" ? ".beta" : ""}")}catch{}return}
try{localStorage.setItem("rivals.install-code${channel === "beta" ? ".beta" : ""}",$("code").value.trim())}catch{}
document.querySelector(".version").textContent=d.version;$("install").href=d.link;$("install").hidden=false;$("after").hidden=false;$("go").hidden=true;$("code").hidden=true;
}catch{$("err").textContent="Couldn't reach the server."}finally{$("go").disabled=false}}
$("go").onclick=go;if(fromHash||saved())go();}
</script></body></html>`;
  }

  const betaSignature = (exp) => createHmac("sha256", getSecret()).update(`beta-access.${exp}.${digest(installCode("beta")).toString("hex")}`).digest("base64url");
  function betaAccess(token) {
    const [exp, sig] = String(token || "").split(".");
    if (!installCode("beta") || !/^[0-9]{10,16}$/.test(exp || "") || Number(exp) < now() || Number(exp) > now() + 30 * 86400000) return false;
    const want = betaSignature(exp);
    return !!sig && sig.length === want.length && timingSafeEqual(Buffer.from(sig), Buffer.from(want));
  }
  function register(app, express) {
    app.post("/app-update/beta/access", express.json({ limit: "2kb" }), (req, res) => {
      const code = installCode("beta");
      if (!code) return res.status(503).json({ error: "Beta testing is not available yet." });
      if (tooMany(req.ip)) return res.status(429).json({ error: "Too many tries. Wait a few minutes." });
      if (typeof req.body?.code !== "string" || !sameCode(req.body.code.trim(), code)) {
        tries.get(req.ip).push(now());
        return res.status(403).json({ error: "That beta access code isn't right." });
      }
      const exp = now() + 30 * 86400000;
      res.set("Cache-Control", "no-store").json({ token: `${exp}.${betaSignature(exp)}` });
    });
    for (const channel of ["main", "beta"]) app.get(installPage(channel), (req, res) => {
      res.set("Cache-Control", "no-store").type("html").send(page(channel === "beta" ? null : latest(channel), channel));
    });
    app.post("/install/token", express.json({ limit: "2kb" }), (req, res) => {
      let channel;
      try { channel = updateChannel(req.body?.channel); } catch { return res.status(400).json({ error: "Unknown update branch." }); }
      // The publish script asks for a link to a release that is staged but not yet latest (to test it first).
      const asked = req.body?.build !== undefined ? release(req.body.build, channel) : null;
      const r = asked && existsSync(ipaPath(asked.build, channel)) ? asked : req.body?.build !== undefined ? null : latest(channel);
      const code = installCode(channel);
      if (!publicUrl || !code || !r) return res.status(503).json({ error: "Installing isn't set up on the server yet." });
      if (tooMany(req.ip)) return res.status(429).json({ error: "Too many tries. Wait a few minutes." });
      if (typeof req.body?.code !== "string" || !sameCode(req.body.code.trim(), code)) {
        tries.get(req.ip).push(now());
        return res.status(403).json({ error: "That install code isn't right." });
      }
      const token = makeToken(r.build, channel);
      res.json({ link: installLink(manifestUrl(r, token, channel)), manifestUrl: manifestUrl(r, token, channel), build: r.build, version: r.displayVersion, expiresAt: now() + TOKEN_TTL_MS });
    });
    for (const channel of ["main", "beta"]) {
      const prefix = channel === "beta" ? "/releases/beta" : "/releases";
      app.get(`${prefix}/:build/manifest.plist`, (req, res) => {
        const r = release(req.params.build, channel);
        if (!r || !checkToken(r.build, req.query.t, channel) || !publicUrl) return res.sendStatus(r ? 403 : 404);
        res.type("text/xml").send(buildManifest({ ipaUrl: ipaUrl(r, req.query.t, channel), bundleId: r.bundleId, version: r.version }));
      });
      app.get(`${prefix}/:build/Rivals.ipa`, (req, res) => {
        const r = release(req.params.build, channel);
        if (!r || !existsSync(ipaPath(r.build, channel))) return res.sendStatus(404);
        if (!checkToken(r.build, req.query.t, channel)) return res.sendStatus(403);
        res.set("Cache-Control", "private, max-age=0").type("application/octet-stream").sendFile(ipaPath(r.build, channel));
      });
    }
  }

  // For /app-update/ios.json: the latest published release, with the install page as the link.
  function update(channel = "main") {
    const r = latest(channel);
    if (!r || !publicUrl) return null;
    return { build: r.build, version: r.version, displayVersion: r.displayVersion, notes: r.notes, url: `${publicUrl}${installPage(channel)}` };
  }
  return { register, update, latest, checkToken, makeToken, betaAccess };
}
