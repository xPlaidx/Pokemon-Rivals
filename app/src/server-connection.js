// Where the game server is, and whether it can be reached. The address is fixed (see DEFAULT_SERVER).
import { useEffect, useState, useCallback } from "react";

export const CLIENT_API_VERSION = 1; // bump when the app and server stop understanding each other
// The Rivals server the installed iOS app always uses (players cannot change it for now).
// Only the iOS app uses it; the web preview and tests stay unset unless VITE_API_URL is given.
export const DEFAULT_SERVER = ""; // Configure VITE_API_URL for account play.
const EVENT = "rivals:server";

export function getServerUrl() {
  if (import.meta.env?.VITE_API_URL) return import.meta.env?.VITE_API_URL;
  return typeof location !== "undefined" && location.protocol === "capacitor:" ? DEFAULT_SERVER : "";
}
// "rivals.example.test" becomes "https://rivals.example.test"; trailing slashes are dropped.
export function normalizeServerUrl(text) {
  let t = String(text || "").trim();
  if (!t) return "";
  if (!/^https?:\/\//i.test(t)) t = `https://${t}`;
  let u;
  try {
    u = new URL(t);
  } catch {
    throw Error("That does not look like a server address.");
  }
  if (!u.hostname) throw Error("That does not look like a server address.");
  return `${u.protocol}//${u.host}`;
}
export function useServerUrl() {
  const [url, setUrl] = useState(getServerUrl);
  useEffect(() => {
    const sync = () => setUrl(getServerUrl());
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);
  return url;
}
// One health check: status is connected, outdated-app, outdated-server, unreachable or bad.
export async function checkServer(url, { timeoutMs = 6000 } = {}) {
  if (!url) return { status: "none" };
  const started = Date.now(),
    ctl = new AbortController(),
    timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(`${url}/api/health`, { signal: ctl.signal, cache: "no-store" });
    if (!r.ok) return { status: "bad", detail: `The server answered with an error (${r.status}).` };
    const d = await r.json();
    if (!d || d.ok !== true) return { status: "bad", detail: "That address is not a Pokemon Rivals server." };
    const server = Number(d.apiVersion ?? 1);
    const out = { status: "connected", ms: Date.now() - started, version: d.version, apiVersion: server, serverApp: d.app, serverBuild: d.build, buildPlans: Number(d.buildPlans) || 0, livingWorld: Number(d.livingWorld) || 0, regionalConditions: Number(d.regionalConditions) || 0, vitaminBatch: Number(d.vitaminBatch) || 0 };
    if (server > CLIENT_API_VERSION) return { ...out, status: "outdated-app", detail: "The server is newer than this app. Update the app." };
    if (server < CLIENT_API_VERSION) return { ...out, status: "outdated-server", detail: "The server is older than this app. Update the server." };
    return out;
  } catch (e) {
    return {
      status: "unreachable",
      detail: e?.name === "AbortError" ? "The server did not answer in time." : "Could not reach the server. Check the address and that you are online.",
    };
  } finally {
    clearTimeout(timer);
  }
}
// The live status of the saved address; re-checks on request and when the app returns to the front.
export function useServerStatus() {
  const url = useServerUrl();
  const [state, setState] = useState({ status: url ? "checking" : "none" });
  const recheck = useCallback(async () => {
    if (!url) return setState({ status: "none" });
    setState({ status: "checking" });
    setState(await checkServer(url));
  }, [url]);
  useEffect(() => {
    recheck();
    const visible = () => document.visibilityState === "visible" && recheck();
    document.addEventListener("visibilitychange", visible);
    return () => document.removeEventListener("visibilitychange", visible);
  }, [recheck]);
  return { url, ...state, recheck };
}
export const STATUS_TEXT = {
  none: "No server set",
  checking: "Checking…",
  connected: "Connected",
  unreachable: "Can't reach it",
  bad: "Not a Pokemon Rivals server",
  "outdated-app": "Update the app",
  "outdated-server": "Server needs an update",
};
