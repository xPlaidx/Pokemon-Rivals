#!/usr/bin/env node
// Publishes a signed Ad Hoc IPA for over-the-air install from Edith. Run on the Mac that signs the builds.
// Nothing secret goes to the server: only the IPA (which already contains its public profile), a manifest and a
// small release.json. See docs/OTA_INSTALL.md.
//
//   node scripts/publish-ota.mjs path/to/Rivals.ipa --public-url https://edith.example:10000 --dest edith:rivals-data
//   node scripts/publish-ota.mjs --rollback --dest edith:rivals-data
//
// Options (or the environment variables in brackets):
//   --public-url  https address friends use                [RIVALS_PUBLIC_URL]
//   --channel     main (default) or beta; independent latest/previous pointers [RIVALS_UPDATE_CHANNEL]
//   --dest        a folder (the server's data folder) or host:folder reached with ssh/rsync   [RIVALS_OTA_DEST]
//   --notes       release notes, lines separated by |; default: the in-app changelog entry for this version
//   --install-code  the install code, to test the staged release before it goes live           [RIVALS_INSTALL_CODE]
//   --no-verify   skip the reachability checks (not recommended)
//   --dry-run     validate and show what would happen, change nothing
//   --force       publish a build that is not newer than the current one
//   --bundle-id / --team-id   expected values (default dev.rivals.prototype / YJPE549SGN)
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { installPage, releasePointer, updateChannel, updateFeed } from "../shared/update-channels.js";
import { buildManifest, cleanRelease, displayVersion } from "../shared/ota.js";

const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...opts }).trim();
const plist = (file, keypath) => {
  try {
    return run("plutil", ["-extract", keypath, "raw", "-o", "-", "--", file]);
  } catch {
    return null;
  }
};

// Reads and checks an exported IPA. Returns { info, errors, warnings }.
export function inspectIpa(ipa, { bundleId = "dev.rivals.prototype", teamId = "YJPE549SGN", now = Date.now() } = {}) {
  const errors = [],
    warnings = [];
  const work = mkdtempSync(join(tmpdir(), "rivals-ipa-"));
  try {
    run("unzip", ["-q", "-o", ipa, "-d", work]);
    const app = run("sh", ["-c", `ls -d "${work}"/Payload/*.app | head -1`]);
    if (!app) throw Error("No Payload/*.app in the IPA.");
    const info = join(app, "Info.plist");
    const id = plist(info, "CFBundleIdentifier"),
      version = plist(info, "CFBundleShortVersionString"),
      build = plist(info, "CFBundleVersion");
    if (id !== bundleId) errors.push(`Bundle ID is ${id}, expected ${bundleId}.`);
    if (!/^\d+\.\d+\.\d+$/.test(version || "")) errors.push(`Unexpected version "${version}".`);
    if (!/^\d+$/.test(build || "")) errors.push(`Build number "${build}" is not a whole number.`);
    try {
      run("codesign", ["--verify", "--deep", "--strict", app]);
    } catch (e) {
      errors.push(`codesign verification failed: ${String(e.stderr || e.message).trim()}`);
    }
    const prof = join(work, "profile.plist");
    try {
      writeFileSync(prof, execFileSync("security", ["cms", "-D", "-i", join(app, "embedded.mobileprovision")]));
    } catch {
      errors.push("No readable embedded.mobileprovision (was this exported with a provisioning profile?).");
    }
    let profile = {};
    if (existsSync(prof)) {
      const expires = plist(prof, "ExpirationDate");
      const devices = plist(prof, "ProvisionedDevices");
      const appId = plist(prof, "Entitlements.application-identifier") || "";
      profile = {
        name: plist(prof, "Name") || "",
        uuid: plist(prof, "UUID") || "",
        expires,
        devices: devices === null ? 0 : Number(devices),
        teamId: plist(prof, "TeamIdentifier.0"),
        appId,
        push: plist(prof, "Entitlements.aps-environment") || "",
      };
      if (profile.teamId !== teamId) errors.push(`Profile team is ${profile.teamId}, expected ${teamId}.`);
      if (appId !== `${teamId}.${bundleId}`) errors.push(`Profile app ID is ${appId}, expected ${teamId}.${bundleId}.`);
      if (plist(prof, "Entitlements.get-task-allow") !== "false") errors.push("This is a development build (get-task-allow is on). Export with the Ad Hoc profile.");
      if (!(profile.devices > 0)) errors.push("The profile lists no devices, so it is not an Ad Hoc profile.");
      if (plist(prof, "ProvisionsAllDevices")) errors.push("This is an Enterprise profile, not Ad Hoc.");
      const ms = Date.parse(expires || "");
      if (!ms) errors.push("Couldn't read the profile's expiration date.");
      else if (ms < now) errors.push(`The profile expired on ${expires}.`);
      else if (ms - now < 30 * 86400000) warnings.push(`The profile expires on ${expires} (under 30 days).`);
    }
    return {
      info: { bundleId: id, version, build: Number(build), size: statSync(ipa).size, sha256: createHash("sha256").update(readFileSync(ipa)).digest("hex"), profile },
      errors,
      warnings,
    };
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

// Where releases are kept: a folder on this machine, or host:folder over ssh/rsync.
export function makeDest(spec) {
  const remote = /^[^/.~][^:/]*:/.test(spec) && !spec.startsWith("file:");
  const [host, path] = remote ? [spec.slice(0, spec.indexOf(":")), spec.slice(spec.indexOf(":") + 1)] : [null, resolve(spec)];
  const at = (rel) => `${path}/${rel}`;
  return {
    label: spec,
    ensureDir(rel) {
      if (host) run("ssh", [host, "mkdir", "-p", at(rel)]);
      else mkdirSync(at(rel), { recursive: true });
    },
    put(local, rel) {
      if (host) run("rsync", ["-a", "--partial", local, `${host}:${at(rel)}`]);
      else copyFileSync(local, at(rel));
    },
    text(rel) {
      try {
        return host ? run("ssh", [host, "cat", at(rel)]) : readFileSync(at(rel), "utf8");
      } catch {
        return null;
      }
    },
  };
}

const json = (v) => JSON.stringify(v, null, 2) + "\n";

// Build identities are shared across channels even though their listings/artifacts are isolated.
export function validatePublishTarget({ info, current, existing, other, force = false }) {
  if (current && info.build <= current.build && !force) throw Error(`Build ${info.build} is not newer than the published build ${current.build}. Bump the build number (or use --force).`);
  if ([existing, other].some((r) => r && r.sha256 !== info.sha256)) throw Error(`Build ${info.build} already exists with different IPA bytes. Use a unique build number across Main and Beta.`);
}

export async function publish({ channel = "main", ipa, publicUrl, dest, notes, installCode, verify = true, dryRun = false, force = false, bundleId, teamId, log = console.log }) {
  channel = updateChannel(channel);
  if (!/^https:\/\//i.test(publicUrl || "")) throw Error("--public-url must be an https address (iOS only installs over https).");
  const base = publicUrl.replace(/\/+$/, "");
  const { info, errors, warnings } = inspectIpa(ipa, { bundleId, teamId });
  warnings.forEach((w) => log(`warning: ${w}`));
  if (errors.length) throw Error(`The IPA is not ready to publish:\n- ${errors.join("\n- ")}`);
  const d = makeDest(dest);
  const current = JSON.parse(d.text(releasePointer(channel)) || "null");
  const existing = JSON.parse(d.text(`releases/${channel === "beta" ? "beta/" : ""}${info.build}/release.json`) || "null");
  const other = JSON.parse(d.text(`releases/${channel === "main" ? "beta/" : ""}${info.build}/release.json`) || "null");
  validatePublishTarget({ info, current, existing, other, force });
  if (!notes.length) log("note: no release notes were given.");
  const release = cleanRelease({
    build: info.build,
    version: info.version,
    displayVersion: displayVersion(info.version),
    bundleId: info.bundleId,
    notes,
    sha256: info.sha256,
    size: info.size,
    profileName: info.profile.name,
    profileExpires: info.profile.expires,
    publishedAt: new Date().toISOString(),
  });
  log(`${release.displayVersion} (build ${release.build}), ${(info.size / 1e6).toFixed(1)} MB, profile "${info.profile.name}" expires ${info.profile.expires}, ${info.profile.devices} device(s), push ${info.profile.push || "off"}`);
  const stage = mkdtempSync(join(tmpdir(), "rivals-ota-"));
  try {
    const manifest = join(stage, "manifest.plist"),
      relFile = join(stage, "release.json"),
      pointer = join(stage, "latest.json"),
      prev = join(stage, "previous.json");
    writeFileSync(manifest, buildManifest({ ipaUrl: `${base}/releases/${channel === "beta" ? "beta/" : ""}${release.build}/Rivals.ipa`, bundleId: release.bundleId, version: release.version }));
    writeFileSync(relFile, json(release));
    if (dryRun) return log(`Dry run: would publish to ${channel} at ${d.label} and make build ${release.build} the latest. Nothing changed.`), release;
    const dir = `releases/${channel === "beta" ? "beta/" : ""}${release.build}`;
    d.ensureDir(dir);
    if (!existing) {
      d.put(resolve(ipa), `${dir}/Rivals.ipa`); // the big file first,
      d.put(manifest, `${dir}/manifest.plist`);
      d.put(relFile, `${dir}/release.json`); // and the release only counts once this is there
    }
    log(`Uploaded to ${d.label}/${dir} (not live yet).`);
    if (verify) await verifyStaged({ channel, base, build: release.build, installCode, size: info.size, bundleId: release.bundleId, log });
    else log("warning: skipped the reachability checks.");
    // Promote last: previous.json keeps the old listing, then latest.json flips (each file is replaced atomically).
    if (current) {
      writeFileSync(prev, json(current));
      d.put(prev, releasePointer(channel, true));
    }
    writeFileSync(pointer, json({ build: release.build, publishedAt: release.publishedAt }));
    d.put(pointer, releasePointer(channel));
    log(`Build ${release.build} is now the latest.`);
    if (verify) await verifyLive({ channel, installCode, base, build: release.build, log });
    return release;
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

// Fetches the staged manifest and the first bytes of the IPA over the public https address, with only the install code.
async function verifyStaged({ channel, base, build, installCode, size, bundleId, log }) {
  if (!installCode) throw Error("Set --install-code (or RIVALS_INSTALL_CODE) so the staged release can be tested before it goes live, or pass --no-verify.");
  const r = await fetch(`${base}/install/token`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: installCode, build, channel }) }).catch((e) => {
    throw Error(`Couldn't reach ${base}: ${e.message}`);
  });
  const t = await r.json().catch(() => ({}));
  if (!r.ok) throw Error(`The server refused a link for build ${build} (${r.status}: ${t.error || "no detail"}). Is it running the version with over-the-air installs and RIVALS_PUBLIC_URL set?`);
  const m = await fetch(t.manifestUrl);
  const xml = await m.text();
  if (!m.ok || !xml.includes(bundleId) || !xml.includes(`/releases/${channel === "beta" ? "beta/" : ""}${build}/Rivals.ipa`)) throw Error(`The manifest didn't check out (${m.status}).`);
  const url = xml.match(/<string>(https:[^<]+Rivals\.ipa[^<]*)<\/string>/)?.[1].replace(/&amp;/g, "&");
  const i = await fetch(url, { headers: { Range: "bytes=0-0" } });
  const total = Number((i.headers.get("content-range") || "").split("/")[1]) || Number(i.headers.get("content-length"));
  if (!(i.status === 206 || i.status === 200) || total !== size) throw Error(`The IPA didn't check out over https (status ${i.status}, size ${total}, expected ${size}).`);
  log("Staged release is reachable: manifest and IPA download with only the install code.");
}
async function verifyLive({ channel, installCode, base, build, log }) {
  let headers = {};
  if (channel === "beta") {
    const auth = await fetch(`${base}/app-update/beta/access`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: installCode }) });
    if (!auth.ok) throw Error("Could not verify tester access to the Beta feed.");
    headers.Authorization = `Bearer ${(await auth.json()).token}`;
  }
  const r = await fetch(`${base}${updateFeed(channel)}`, { headers }).catch(() => null);
  const d = r?.ok ? await r.json().catch(() => null) : null;
  if (d?.build === build) log(`The app's update check now reports build ${build}. ${base}${installPage(channel)} is live.`);
  else log(`warning: ${base}${updateFeed(channel)} doesn't report build ${build} yet. If it never does, run --rollback.`);
}

export function rollback({ channel = "main", dest, log = console.log }) {
  channel = updateChannel(channel);
  const d = makeDest(dest);
  const prev = JSON.parse(d.text(releasePointer(channel, true)) || "null");
  const cur = JSON.parse(d.text(releasePointer(channel)) || "null");
  if (!prev) throw Error("There is no previous listing to restore.");
  if (!d.text(`releases/${channel === "beta" ? "beta/" : ""}${prev.build}/release.json`)) throw Error(`Build ${prev.build}'s files are missing on the server.`);
  const stage = mkdtempSync(join(tmpdir(), "rivals-ota-"));
  try {
    const a = join(stage, "latest.json"),
      b = join(stage, "previous.json");
    writeFileSync(a, json(prev));
    d.put(a, releasePointer(channel));
    if (cur) {
      writeFileSync(b, json(cur));
      d.put(b, releasePointer(channel, true));
    }
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
  log(`The install page and update check now list build ${prev.build} again. Phones already on build ${cur?.build ?? "?"} are NOT downgraded (see docs/OTA_INSTALL.md).`);
}

async function main() {
  const args = process.argv.slice(2);
  const opt = (name, env) => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 ? args[i + 1] : env ? process.env[env] : undefined;
  };
  const flag = (name) => args.includes(`--${name}`);
  const dest = opt("dest", "RIVALS_OTA_DEST");
  if (!dest) throw Error("Give --dest (the server's data folder, or host:folder) or set RIVALS_OTA_DEST.");
  const channel = updateChannel(opt("channel", "RIVALS_UPDATE_CHANNEL") || "main");
  if (flag("rollback")) return rollback({ dest, channel });
  const valueFlags = new Set(["--channel", "--public-url", "--dest", "--notes", "--install-code", "--bundle-id", "--team-id"]);
  const ipa = args.find((a, i) => !a.startsWith("--") && !valueFlags.has(args[i - 1]));
  if (!ipa || !existsSync(ipa)) throw Error("Give the path to the exported .ipa.");
  let notes = (opt("notes") || "").split("|").map((s) => s.trim()).filter(Boolean);
  if (!notes.length) {
    // Default: this version's entry in the in-app changelog.
    const version = plist0(ipa);
    try {
      const { changelog } = await import(pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), "../src/changelog.js")).href);
      notes = changelog.find((e) => e.version === version)?.items || [];
    } catch {}
  }
  await publish({
    channel,
    ipa,
    publicUrl: opt("public-url", "RIVALS_PUBLIC_URL"),
    dest,
    notes,
    installCode: opt("install-code", "RIVALS_INSTALL_CODE"),
    verify: !flag("no-verify"),
    dryRun: flag("dry-run"),
    force: flag("force"),
    bundleId: opt("bundle-id"),
    teamId: opt("team-id"),
  });
}
function plist0(ipa) {
  const work = mkdtempSync(join(tmpdir(), "rivals-ver-"));
  try {
    run("unzip", ["-q", "-o", ipa, "Payload/*.app/Info.plist", "-d", work]);
    return plist(run("sh", ["-c", `ls "${work}"/Payload/*.app/Info.plist`]), "CFBundleShortVersionString");
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
