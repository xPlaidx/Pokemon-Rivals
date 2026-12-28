// Over-the-air Ad Hoc installs from the game server: an Install page, a manifest and the signed IPA, plus the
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
const INSTALL_ICON = new URL("./assets/rivals-install-icon.png", import.meta.url);
const INSTALL_ICON_PATH = "/install/rivals-icon.png";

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
    const notes = r?.notes?.length ? `<section class="card changelog" aria-labelledby="changes"><h2 id="changes">What’s new</h2><ul>${r.notes.map((n) => `<li>${escapeXml(n)}</li>`).join("")}</ul></section>` : "";
    const version = r ? escapeXml(r.displayVersion) : channel === "beta" ? "Tester preview" : "No version yet";
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="robots" content="noindex"><title>Install Pokémon Rivals</title>
<link rel="icon" href="${INSTALL_ICON_PATH}" type="image/png"><link rel="apple-touch-icon" href="${INSTALL_ICON_PATH}">
<meta name="theme-color" content="#142334" media="(prefers-color-scheme: dark)"><meta name="theme-color" content="#eaf3fb" media="(prefers-color-scheme: light)">
<style>
:root{color-scheme:dark light;--bg:#142334;--card:#233a50;--input:#1c3044;--text:#f0f8ff;--muted:#b7cedf;--accent:#8eddf7;--ink:#102235;--line:#4d6a81;--danger:#ffb6af;--glow:#2e4e66}
@media(prefers-color-scheme:light){:root{--bg:#eaf3fb;--card:#fff;--input:#f2f7fc;--text:#13283d;--muted:#485e72;--accent:#195b82;--ink:#fff;--line:#9cb3c9;--danger:#8f2823;--glow:#cae5f5}}
*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at 50% 0,var(--glow),transparent 520px),var(--bg);color:var(--text);font:16px/1.45 -apple-system,system-ui,sans-serif;padding:max(25px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(34px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));min-height:100dvh}
main{max-width:460px;margin:0 auto}header{text-align:center;padding:8px 0 15px}.logo{border-radius:26%;display:block;margin:0 auto 16px;box-shadow:0 12px 35px #0005}h1{font-size:clamp(1.85rem,8.5vw,2.7rem);letter-spacing:-.035em;line-height:1.08;margin:.18em 0 .24em}h2{font-size:1.05rem;margin:0 0 8px}.meta{color:var(--muted);margin:6px 0}.version{display:inline-block;border:1px solid var(--line);border-radius:100px;padding:4px 12px;font-size:.82rem;font-weight:650}.eyebrow{color:var(--accent);font-size:.74rem;letter-spacing:.1em;font-weight:800;text-transform:uppercase;margin:0}
.card{background:var(--card);border:1px solid var(--line);border-radius:20px;padding:16px;margin:11px 0;overflow-wrap:anywhere}ul{margin:0;padding-left:1.2em}.changelog li+li{margin-top:8px}.field-label{display:block;font-weight:700;margin-bottom:7px}
input{width:100%;font:inherit;min-height:48px;padding:12px;border-radius:13px;border:1px solid var(--line);background:var(--input);color:var(--text)}
input::placeholder{color:var(--muted);opacity:1}.btn{display:block;width:100%;text-align:center;font:inherit;font-weight:750;min-height:48px;padding:12px;border:0;border-radius:14px;background:var(--accent);color:var(--ink);text-decoration:none;margin-top:10px;cursor:pointer}
.btn:disabled{opacity:.65;cursor:wait}:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
small,.note{color:var(--muted)}#err{color:var(--danger);min-height:0;margin:8px 0 0}#err:empty{display:none}.card ol{margin:12px 0 0;padding-left:1.3em}.card .btn:first-child{margin-top:0}[hidden]{display:none!important}
</style></head><body><main>
<header><img class="logo" src="${INSTALL_ICON_PATH}" alt="" width="96" height="96"><p class="eyebrow">${channel === "beta" ? "Beta updates" : "Private iOS install"}</p><h1>Pokémon Rivals</h1><p class="meta">For invited iPhone and iPad testers</p><p class="meta version">${version}</p></header>
${
  ready
    ? `<div class="card"><label class="field-label" id="code-label" for="code">Install code</label><input id="code" type="password" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="From the person who invited you">
<button class="btn" id="go" type="button">Get Pokémon Rivals</button><p id="err" role="alert"></p>
<a class="btn" id="install" href="#" hidden>Install Pokémon Rivals</a><ol class="note" id="after" hidden><li>Tap Install, then Install again when iOS asks.</li><li>Press the Home button or swipe up to go to your Home Screen.</li><li>Watch the Rivals icon fill up, then open it.</li></ol></div>`
    : `<div class="card"><p>${r ? "Installing from this page is not set up on the server yet." : "Check back soon."}</p></div>`
}
${notes}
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
document.querySelector(".version").textContent=d.version;$("install").href=d.link;$("install").hidden=false;$("after").hidden=false;$("go").hidden=true;$("code").hidden=true;$("code-label").hidden=true;$("install").focus();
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
    app.get(INSTALL_ICON_PATH, (_req, res) => {
      res.set("Cache-Control", "public, max-age=3600").type("png").send(readFileSync(INSTALL_ICON));
    });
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
