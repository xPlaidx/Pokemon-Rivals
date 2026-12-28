// Update check: asks the Rivals host which iOS build is newest and compares it with the installed build number.
// Optional and non-blocking: nothing here may stop the app from opening, and it needs no sign-in. It is not part
// of the game API (a plain GET of /app-update/ios.json, no credentials, no player data), so Guest play is unaffected.
import { useCallback, useEffect, useRef, useState } from "react";
import { cleanUpdate, isNewerBuild } from "../shared/app-update.js";
import { updateChannel, updateFeed } from "../shared/update-channels.js";
import { getServerUrl } from "./server-connection";

const handler = () => window.webkit?.messageHandlers?.rivalsAppInfo;
const BETA_TOKEN_KEY = "rivals.beta-access.v1";
const betaToken = () => { try { return localStorage.getItem(BETA_TOKEN_KEY) || ""; } catch { return ""; } };
const CHANNEL_KEY = "rivals.update-channel.v1";
const channelKey = (key, channel) => channel === "beta" ? `${key}.beta` : key;
export function readUpdateChannel() {
  try { const channel = updateChannel(localStorage.getItem(CHANNEL_KEY) || "main"); return channel === "beta" && !betaToken() ? "main" : channel; } catch { return "main"; }
}
// The server validates the existing Beta token before using this as a gift audience.
export function giftDeskBranchReport(channel) {
  if (channel === "main") return { channel };
  const token = betaToken();
  return channel === "beta" && token ? { channel, betaToken: token } : null;
}
const DISMISSED_KEY = "rivals.update-later.v1";
// How soon a new release should show up: when the app comes to the front (if the last look was over a minute ago),
// every 10 minutes while it is open, and immediately when a push says a new version is out.
const RESUME_MS = 60 * 1000;
const POLL_MS = 10 * 60 * 1000;

// The installed native build number (CFBundleVersion). Falls back to the number baked into the web bundle.
export async function installedBuild() {
  try {
    const info = await handler()?.postMessage({ action: "info" });
    if (Number(info?.build) > 0) return Number(info.build);
  } catch {}
  return Number(__APP_BUILD__) || 0;
}

// Resolves to { ok:true, update|null } or { ok:false }. Never throws.
export async function fetchLatestUpdate(base = getServerUrl(), { timeoutMs = 6000, channel = "main" } = {}) {
  if (!base) return { ok: false, reason: "none" };
  const ctl = new AbortController(),
    timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(`${base}${updateFeed(channel)}`, { signal: ctl.signal, cache: "no-store", credentials: "omit", headers: channel === "beta" ? { Authorization: `Bearer ${betaToken()}` } : {} });
    if (r.status === 403 && channel === "beta") return { ok: false, reason: "beta-access" };
    if (r.status === 404) return { ok: true, update: null }; // nothing published
    if (!r.ok) return { ok: false, reason: "error" };
    const update = cleanUpdate(await r.json());
    return update ? { ok: true, update } : { ok: false, reason: "invalid" };
  } catch {
    return { ok: false, reason: "unreachable" };
  } finally {
    clearTimeout(timer);
  }
}

const laterBuild = (channel) => {
  try {
    return Number(localStorage.getItem(channelKey(DISMISSED_KEY, channel))) || 0;
  } catch {
    return 0;
  }
};

// "View Update" counts as handled for an hour, so the steady checks don't nag while the install is under way.
const VIEWED_KEY = "rivals.update-viewed.v1";
const markViewed = (build, channel) => {
  try {
    localStorage.setItem(channelKey(VIEWED_KEY, channel), JSON.stringify({ build, at: Date.now() }));
  } catch {}
};
const recentlyViewed = (build, channel) => {
  try {
    const v = JSON.parse(localStorage.getItem(channelKey(VIEWED_KEY, channel)) || "null");
    return !!v && v.build === build && Date.now() - v.at < 3600 * 1000;
  } catch {
    return false;
  }
};

export async function openInstallPage(url) {
  try {
    if (handler() && (await handler().postMessage({ action: "open", url }))) return true;
  } catch {}
  try {
    window.open(url, "_blank", "noopener");
    return true;
  } catch {
    return false;
  }
}

// prompt: null | { kind: "available", update } | { kind: "current" | "failed" }. `hold` keeps the automatic
// prompt away from moments like a battle; a manual check always answers.
export function useAppUpdate({ hold = false } = {}) {
  const [channel, setChannel] = useState(readUpdateChannel);
  const generation = useRef(0);
  const [prompt, setPrompt] = useState(null);
  const [checking, setChecking] = useState(false);
  const [pending, setPending] = useState(null);
  const last = useRef(0);
  // mode: false = automatic (waits for a quiet moment, respects Later), true = a manual check (always answers),
  // "tap" = the player tapped an update notification (shows the prompt if there is something newer, otherwise nothing).
  const run = useCallback(async (mode) => {
    if (!getServerUrl()) return;
    const request = ++generation.current;
    last.current = Date.now();
    if (mode === true) setChecking(true);
    const [result, build] = await Promise.all([fetchLatestUpdate(undefined, { channel }), installedBuild()]);
    if (request !== generation.current) return;
    if (result.reason === "beta-access") {
      try { localStorage.removeItem(BETA_TOKEN_KEY); localStorage.setItem(CHANNEL_KEY, "main"); } catch {}
      setPending(null);
      setChannel("main");
      setChecking(false);
      setPrompt({ kind: "access", channel: "beta" });
      return;
    }
    setChecking(false);
    const newer = result.ok && isNewerBuild(result.update, build);
    if (mode === true) setPrompt(newer ? { kind: "available", update: result.update, channel } : { kind: result.ok ? (result.update ? "current" : "empty") : "failed", channel });
    else if (mode === "tap") {
      if (newer) setPrompt({ kind: "available", update: result.update, channel });
    } else if (newer && result.update.build > laterBuild(channel)) setPending({ ...result.update, channel });
  }, [channel]);
  const changeChannel = useCallback((value) => {
    const next = updateChannel(value);
    if (next === "beta" && !betaToken()) throw Error("Enter your beta access code first.");
    ++generation.current;
    setPrompt(null);
    setPending(null);
    setChecking(false);
    try { localStorage.setItem(CHANNEL_KEY, next); } catch {}
    setChannel(next);
  }, []);
  const enableBeta = useCallback(async (code) => {
    const base = getServerUrl();
    if (!base) throw Error("Beta access requires the update server.");
    const r = await fetch(`${base}/app-update/beta/access`, {
      method: "POST", credentials: "omit", cache: "no-store",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }), signal: AbortSignal.timeout(6000),
    }).catch(() => { throw Error("Couldn't reach the update server. Try again later."); });
    const data = await r.json().catch(() => ({}));
    if (!r.ok || typeof data.token !== "string") throw Error(r.status === 403 ? "That beta access code isn't right." : r.status === 429 ? "Too many tries. Wait a few minutes." : "Beta testing is not available yet.");
    try { localStorage.setItem(BETA_TOKEN_KEY, data.token); } catch { throw Error("Beta access could not be saved on this device."); }
    changeChannel("beta");
  }, [changeChannel]);
  // On launch (a few seconds in, so start-up is never slowed), when the app comes back, on a steady timer while it is
  // open, and when a push or a tapped notification says a new version is out.
  useEffect(() => {
    if (!getServerUrl()) return;
    const t = setTimeout(() => run(false), 4000);
    const visible = () => document.visibilityState === "visible";
    const back = () => visible() && Date.now() - last.current > RESUME_MS && run(false);
    const poll = setInterval(() => visible() && run(false), POLL_MS);
    const hint = () => run(false); // a push arrived while the app was open
    const tapped = () => run("tap");
    document.addEventListener("visibilitychange", back);
    window.addEventListener("rivals:update-hint", hint);
    window.addEventListener("rivals:check-update", tapped);
    return () => {
      ++generation.current;
      clearTimeout(t);
      clearInterval(poll);
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("rivals:update-hint", hint);
      window.removeEventListener("rivals:check-update", tapped);
    };
  }, [run]);
  // The automatic prompt waits for a quiet moment.
  useEffect(() => {
    if (pending && pending.channel === channel && !hold && !prompt) {
      // Checked again here (not just when found): the player may have answered while it waited.
      if (pending.build > laterBuild(channel) && !recentlyViewed(pending.build, channel)) setPrompt({ kind: "available", update: pending, channel });
      setPending(null);
    }
  }, [pending, hold, prompt, channel]);
  const later = useCallback(() => {
    if (prompt?.update) {
      try {
        localStorage.setItem(channelKey(DISMISSED_KEY, prompt.channel), String(prompt.update.build));
      } catch {}
    }
    setPrompt(null);
  }, [prompt]);
  const view = useCallback(async () => {
    if (prompt?.update) {
      markViewed(prompt.update.build, prompt.channel);
      await openInstallPage(prompt.update.url);
    }
    setPrompt(null);
  }, [prompt]);
  return { channel, enableBeta, setChannel: changeChannel, prompt, checking, check: () => run(true), later, view, supported: !!getServerUrl() };
}
