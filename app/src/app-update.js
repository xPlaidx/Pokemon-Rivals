// Update check: asks the Rivals host which iOS build is newest and compares it with the installed build number.
// Optional and non-blocking: nothing here may stop the app from opening, and it needs no sign-in. It is not part
// of the game API (a plain GET of /app-update/ios.json, no credentials, no player data), so Guest play is unaffected.
import { useCallback, useEffect, useRef, useState } from "react";
import { cleanUpdate, isNewerBuild } from "../shared/app-update.js";
import { getServerUrl } from "./server-connection";

const handler = () => window.webkit?.messageHandlers?.rivalsAppInfo;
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
export async function fetchLatestUpdate(base = getServerUrl(), { timeoutMs = 6000 } = {}) {
  if (!base) return { ok: false, reason: "none" };
  const ctl = new AbortController(),
    timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(`${base}/app-update/ios.json`, { signal: ctl.signal, cache: "no-store", credentials: "omit" });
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

const laterBuild = () => {
  try {
    return Number(localStorage.getItem(DISMISSED_KEY)) || 0;
  } catch {
    return 0;
  }
};

// "View Update" counts as handled for an hour, so the steady checks don't nag while the install is under way.
const VIEWED_KEY = "rivals.update-viewed.v1";
const markViewed = (build) => {
  try {
    localStorage.setItem(VIEWED_KEY, JSON.stringify({ build, at: Date.now() }));
  } catch {}
};
const recentlyViewed = (build) => {
  try {
    const v = JSON.parse(localStorage.getItem(VIEWED_KEY) || "null");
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
  const [prompt, setPrompt] = useState(null);
  const [checking, setChecking] = useState(false);
  const [pending, setPending] = useState(null);
  const last = useRef(0);
  // mode: false = automatic (waits for a quiet moment, respects Later), true = a manual check (always answers),
  // "tap" = the player tapped an update notification (shows the prompt if there is something newer, otherwise nothing).
  const run = useCallback(async (mode) => {
    if (!getServerUrl()) return;
    last.current = Date.now();
    if (mode === true) setChecking(true);
    const [result, build] = await Promise.all([fetchLatestUpdate(), installedBuild()]);
    if (mode === true) setChecking(false);
    const newer = result.ok && isNewerBuild(result.update, build);
    if (mode === true) setPrompt(newer ? { kind: "available", update: result.update } : { kind: result.ok ? "current" : "failed" });
    else if (mode === "tap") {
      if (newer) setPrompt({ kind: "available", update: result.update });
    } else if (newer && result.update.build > laterBuild()) setPending(result.update);
  }, []);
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
      clearTimeout(t);
      clearInterval(poll);
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("rivals:update-hint", hint);
      window.removeEventListener("rivals:check-update", tapped);
    };
  }, [run]);
  // The automatic prompt waits for a quiet moment.
  useEffect(() => {
    if (pending && !hold && !prompt) {
      // Checked again here (not just when found): the player may have answered while it waited.
      if (pending.build > laterBuild() && !recentlyViewed(pending.build)) setPrompt({ kind: "available", update: pending });
      setPending(null);
    }
  }, [pending, hold, prompt]);
  const later = useCallback(() => {
    if (prompt?.update) {
      try {
        localStorage.setItem(DISMISSED_KEY, String(prompt.update.build));
      } catch {}
    }
    setPrompt(null);
  }, [prompt]);
  const view = useCallback(async () => {
    if (prompt?.update) {
      markViewed(prompt.update.build);
      await openInstallPage(prompt.update.url);
    }
    setPrompt(null);
  }, [prompt]);
  return { prompt, checking, check: () => run(true), later, view, supported: !!getServerUrl() };
}
