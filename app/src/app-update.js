// Update check: asks the Rivals host which iOS build is newest and compares it with the installed build number.
// Optional and non-blocking: nothing here may stop the app from opening, and it needs no sign-in. It is not part
// of the game API (a plain GET of /app-update/ios.json, no credentials, no player data), so Guest play is unaffected.
import { useCallback, useEffect, useRef, useState } from "react";
import { cleanUpdate, isNewerBuild } from "../shared/app-update.js";
import { getServerUrl } from "./server-connection";

const handler = () => window.webkit?.messageHandlers?.rivalsAppInfo;
const DISMISSED_KEY = "rivals.update-later.v1";
const RECHECK_MS = 6 * 3600 * 1000;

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
  const run = useCallback(async (manual) => {
    if (!getServerUrl()) return;
    last.current = Date.now();
    if (manual) setChecking(true);
    const [result, build] = await Promise.all([fetchLatestUpdate(), installedBuild()]);
    if (manual) setChecking(false);
    const newer = result.ok && isNewerBuild(result.update, build);
    if (manual) setPrompt(newer ? { kind: "available", update: result.update } : { kind: result.ok ? "current" : "failed" });
    else if (newer && result.update.build > laterBuild()) setPending(result.update);
  }, []);
  // On launch (a few seconds in, so start-up is never slowed) and when the app comes back after a while.
  useEffect(() => {
    if (!getServerUrl()) return;
    const t = setTimeout(() => run(false), 4000);
    const back = () => document.visibilityState === "visible" && Date.now() - last.current > RECHECK_MS && run(false);
    document.addEventListener("visibilitychange", back);
    return () => {
      clearTimeout(t);
      document.removeEventListener("visibilitychange", back);
    };
  }, [run]);
  // The automatic prompt waits for a quiet moment.
  useEffect(() => {
    if (pending && !hold && !prompt) {
      setPrompt({ kind: "available", update: pending });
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
    if (prompt?.update) await openInstallPage(prompt.update.url);
    setPrompt(null);
  }, [prompt]);
  return { prompt, checking, check: () => run(true), later, view, supported: !!getServerUrl() };
}
