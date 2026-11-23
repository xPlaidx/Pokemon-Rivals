import React, { useEffect, useRef, useState } from "react";
import { progressSnapshot, levelNotices } from "../shared/level-notices.js";
import { pushNotice } from "./Notifications";
import { TrainerPortrait } from "./art";
import { SwipePage } from "./ui";
function readPending(key) {
  try { const q = JSON.parse(localStorage.getItem(key)); return Array.isArray(q) ? q.filter(n => n && Array.isArray(n.unlocks) && typeof n.title === "string") : []; } catch { return []; }
}
function TrainerUnlock({ notice, onClose }) {
  const box = useRef(null);
  useEffect(() => {
    const before = document.activeElement;
    box.current?.querySelector("button")?.focus();
    const escape = e => { if (e.key === "Escape") { e.preventDefault(); onClose(); }
      if (e.key === "Tab") { e.preventDefault(); box.current?.querySelector("button")?.focus(); } };
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("keydown", escape); if (before?.isConnected) before.focus(); };
  }, []);
  return <div className="modal-backdrop" onClick={onClose}>
    <SwipePage forwardedRef={box} back={onClose} className="panel modal trainer-unlock-popup" role="dialog" aria-modal="true" aria-labelledby="trainer-unlock-title" onClick={e => e.stopPropagation()}>
      <TrainerPortrait />
      <span className="eyebrow">TRAINER LEVEL UP</span>
      <h2 id="trainer-unlock-title">Level {notice.level}</h2>
      <p>New possibilities unlocked</p>
      <ul>{notice.unlocks.map(text => <li key={text}>{text}</li>)}</ul>
      <button className="btn primary" onClick={onClose}>Continue</button>
    </SwipePage>
  </div>;
}
export default function LevelUpNotices({ player, identity, blocked, suppressPokemonLevels }) {
  const previous = useRef(null), key = `rivals.level-notices.v1:${identity}`, pendingKey = `rivals.level-pending.v1:${identity}`;
  const [state, setState] = useState(() => ({ key: pendingKey, notices: readPending(pendingKey) }));
  useEffect(() => {
    let before = previous.current?.key === key ? previous.current.snapshot : null;
    if (!before) try { before = JSON.parse(localStorage.getItem(key)); } catch {}
    const after = progressSnapshot(player);
    const additions = before?.pokemon && Number.isFinite(before.level) ? levelNotices(before, after).filter(n => !suppressPokemonLevels || !n.species || n.unlocks.length) : [];
    setState(current => ({ key: pendingKey, notices: [...(current.key === pendingKey ? current.notices : readPending(pendingKey)), ...additions] }));
    previous.current = { key, snapshot: after };
    try { localStorage.setItem(key, JSON.stringify(after)); } catch {}
  }, [player, key]);
  useEffect(() => {
    // Persist trainer unlock popups until acknowledged, including while battle/reward UI blocks them.
    try { localStorage.setItem(state.key, JSON.stringify(state.notices.filter(n => n.trainer && n.unlocks.length))); } catch {}
  }, [state]);
  const notice = state.key === pendingKey ? state.notices[0] : null;
  const close = () => setState(current => current.key === pendingKey ? { ...current, notices: current.notices.slice(1) } : current);
  useEffect(() => {
    if (blocked || !notice || (notice.trainer && notice.unlocks.length)) return;
    pushNotice("", { title: notice.title, details: notice.unlocks, species: notice.species, shiny: notice.shiny,
      category: notice.unlocks.length ? "unlock" : "level", action: notice.species ? "go:collection" : undefined });
    close();
  }, [notice, blocked]);
  return !blocked && notice?.trainer && notice.unlocks.length ? <TrainerUnlock key={`${pendingKey}:${notice.level}`} notice={notice} onClose={close} /> : null;
}
