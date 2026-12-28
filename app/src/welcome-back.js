import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { eggStatus, eggSpeedFor } from "../shared/eggs.js";
import { shownReadyGoals } from "./quest-ready";

export const WELCOME_MODES = [
  ["full", "All ready actions"],
  ["compact", "One-line recap"],
  ["priority", "Top action first"],
  ["off", "Off"],
];
const DEFAULT_MODE = "priority";
const RETURN_SYNC_MS = 12000;
const empty = [];
const keysEqual = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const key = (kind, owner) => `rivals.welcome-back.${kind}.v1:${owner}`;
const modes = new Set(WELCOME_MODES.map(([id]) => id));

function read(kind, owner) {
  try { return owner ? JSON.parse(localStorage.getItem(key(kind, owner))) : null; } catch { return null; }
}
function write(kind, owner, value) {
  if (!owner) return false;
  try { localStorage.setItem(key(kind, owner), JSON.stringify(value)); return true; } catch { return false; }
}
const list = (v) => Array.isArray(v) ? [...new Set(v.filter(x => typeof x === "string").slice(0, 512))] : [];

export function readWelcomeMode(owner) {
  const saved = read("mode", owner);
  return modes.has(saved) ? saved : DEFAULT_MODE;
}

export function readyWelcomeEntries(player, quests, now = Date.now()) {
  if (!player) return { entries: [], nextEggAt: null };
  const entries = [];
  let nextEggAt = null;
  const result = player.idleSummary;
  if (result && !result.acknowledged)
    entries.push({ kind: "expedition", key: `idle:${result.id || ""}:${result.region || ""}:${result.startedAt || result.endedAt || 0}` });
  for (const egg of player.eggs?.list || []) {
    if (egg.id == null || egg.since == null) continue;
    const status = eggStatus(egg, now, eggSpeedFor(player, egg));
    if (status.ready) entries.push({ kind: "egg", key: `egg:${egg.id}` });
    else if (Number.isFinite(status.timeReadyAt)) nextEggAt = Math.min(nextEggAt ?? Infinity, status.timeReadyAt);
  }
  for (const hatch of player.eggs?.hatched || []) {
    if (hatch.eventId != null) entries.push({ kind: "hatch", key: `hatch:${hatch.eventId}:${hatch.id || ""}` });
  }
  for (const q of quests) if (q.key) entries.push({ kind: "quest", key: `quest:${q.key}`, period: q.period });
  return { entries, nextEggAt };
}

// Persist identifiers only. Old ready actions aren't recast as new on first install.
// Dismissal clears the recap, not the underlying readiness or rewards.
export function reconcileWelcome(previous, keys, { returning = false, enabled = true } = {}) {
  const ready = list(keys), current = new Set(ready), before = new Set(list(previous?.ready));
  const pending = enabled ? list(previous?.pending).filter(k => current.has(k)) : [];
  const included = new Set(pending);
  if (enabled && previous && returning)
    for (const id of ready) if (!before.has(id) && !included.has(id)) { pending.push(id); included.add(id); }
  return { ready, pending };
}

export function useWelcomeBack(player, owner) {
  const [preference, setPreference] = useState(null);
  const savedMode = useMemo(() => readWelcomeMode(owner), [owner]);
  const mode = preference?.owner === owner ? preference.mode : savedMode;
  const [published, publish] = useState(null);
  const [tick, updateTick] = useState(0);
  const runtime = useRef({ owner: null, record: null, until: 0 });
  const quests = useMemo(() => shownReadyGoals(player), [player]);
  const snapshot = useMemo(() => readyWelcomeEntries(player, quests), [player, quests, tick]);
  useLayoutEffect(() => {
    if (runtime.current.owner !== owner)
      runtime.current = { owner, record: read("state", owner), until: Date.now() + RETURN_SYNC_MS };
    if (!player || !owner || document.visibilityState === "hidden") return;
    const state = runtime.current;
    const previous = state.record;
    if (!previous) state.until = 0;
    const next = reconcileWelcome(previous, snapshot.entries.map(e => e.key), {
      returning: Date.now() <= state.until, enabled: mode !== "off",
    });
    if (!previous || !keysEqual(next.ready, previous.ready || []) || !keysEqual(next.pending, previous.pending || []))
      write("state", owner, next);
    state.record = next;
    publish(old => old?.owner === owner && keysEqual(old.keys, next.pending) ? old : { owner, keys: next.pending });
  }, [player, owner, mode, snapshot]);
  useEffect(() => {
    if (!owner) return undefined;
    const visible = () => {
      if (document.visibilityState === "hidden") {
        runtime.current.until = 0;
        return;
      }
      runtime.current.until = Date.now() + RETURN_SYNC_MS;
      updateTick(n => n + 1);
    };
    const onPageShow = event => { if (event.persisted) visible(); };
    // Let existing foreground sync contribute until the first user interaction.
    const acted = () => { runtime.current.until = 0; };
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("pointerdown", acted, true);
    window.addEventListener("keydown", acted, true);
    return () => {
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("pointerdown", acted, true);
      window.removeEventListener("keydown", acted, true);
    };
  }, [owner]);
  useEffect(() => {
    if (!owner || snapshot.nextEggAt == null) return undefined;
    // A single deadline, no polling and no network requests.
    const timer = setTimeout(() => updateTick(n => n + 1), Math.max(50, Math.min(2147483647, snapshot.nextEggAt - Date.now() + 50)));
    return () => clearTimeout(timer);
  }, [owner, snapshot.nextEggAt, tick]);
  const pending = new Set(published?.owner === owner ? published.keys : empty);
  return {
    mode,
    entries: mode === "off" ? empty : snapshot.entries.filter(e => pending.has(e.key)),
    setMode(next) {
      if (!modes.has(next) || !write("mode", owner, next)) return false;
      setPreference({ owner, mode: next });
      return true;
    },
    dismiss() {
      const state = runtime.current;
      if (state.owner !== owner || !state.record) return;
      state.until = 0;
      state.record = { ...state.record, pending: [] };
      write("state", owner, state.record);
      publish({ owner, keys: [] });
    },
  };
}
