import React, { useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ITEMS } from "../shared/items.js";
import { MAX_BUILDS } from "../shared/builds.js";
import { ownedMoves } from "../shared/pokemon-growth.js";
import { AI_PROVIDERS, buildMoveName, makeBuildPrompt, parseBuildReply, readAIProvider } from "./ai-build.js";
import { openInstallPage } from "./app-update.js";
import "./ask-build-ai.css";

export default function AskBuildAI({ pokemon, player, busy, onClose, onSave }) {
  const id = useId(), dialog = useRef(null), lock = useRef(false);
  const provider = AI_PROVIDERS[readAIProvider()];
  const [goal, setGoal] = useState("");
  const [contextId, setContextId] = useState("");
  const [reply, setReply] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [manual, setManual] = useState(false);
  const [replace, setReplace] = useState(false);
  const builds = (player.builds || []).filter(build => build.pokemonId === pokemon.id);
  const active = builds.find(build => build.id === contextId);
  const prompt = makeBuildPrompt(player, pokemon, goal, active);
  const full = (player.builds?.length || 0) >= MAX_BUILDS;
  useLayoutEffect(() => {
    const el = dialog.current, opener = document.activeElement;
    el.showModal();
    return () => { el.close(); opener?.focus?.({ preventScroll: true }); };
  }, []);

  const reset = () => { setResult(null); setError(""); setStatus(""); setReplace(false); };
  async function copyAndOpen() {
    reset();
    try { await navigator.clipboard.writeText(prompt); }
    catch { setManual(true); setStatus("Copy the prompt below, then open your assistant."); return; }
    setStatus(`Copied. Paste into ${provider.name}, then bring its reply back here.`);
    await openInstallPage(provider.url);
  }
  function preview() {
    reset();
    try { setResult(parseBuildReply(reply, player, pokemon)); }
    catch (error) { setError(error.message); }
  }
  async function save(overwrite) {
    if (lock.current || busy || !result || (overwrite ? !active : full)) return;
    lock.current = true;
    setError("");
    try {
      const { reason, ...validated } = parseBuildReply(reply, player, pokemon);
      const saved = await onSave(overwrite ? { ...validated, id: active.id, name: active.name } : validated);
      if (saved) {
        setResult(null); setReplace(false); setReply("");
        setStatus(overwrite ? `Updated “${active.name}.” Your Pokémon is unchanged.` : `Saved “${validated.name}” as a new build. Your Pokémon is unchanged.`);
      } else setError("Rivals couldn’t save the build. Check your connection and try again.");
    } catch (error) { setError(error.message); }
    finally { lock.current = false; }
  }
  const before = active?.moves ?? ownedMoves(pokemon);
  const oldItem = active ? active.item : pokemon.heldItem;
  const describe = moves => moves.map(buildMoveName).join(" · ") || "No moves";
  return createPortal(
    <dialog ref={dialog} className="panel modal ask-build-ai" aria-labelledby={`${id}-title`}
      onCancel={e => { e.preventDefault(); if (!lock.current && !busy) onClose(); }}>
      <header><h2 id={`${id}-title`}>Ask AI</h2><button autoFocus type="button" className="btn secondary" aria-label="Close Ask AI" disabled={busy} onClick={onClose}>✕</button></header>
      <div className="ask-build-body">
        <p className="muted small">Use your own {provider.name} account. Rivals copies your prompt, then you bring the reply back to preview it. Nothing is sent automatically.</p>
        {!!builds.length && <label>Starting build<select value={contextId} onChange={e => { setContextId(e.target.value); setReply(""); reset(); }}>
          <option value="">Current Pokémon setup</option>
          {builds.map(build => <option key={build.id} value={build.id}>{build.name}</option>)}
        </select></label>}
        <label>What should this build do?<textarea rows={3} maxLength={700} value={goal} onChange={e => { setGoal(e.target.value); setReply(""); reset(); }} placeholder="Example: Lv. 50 doubles support. Keep my held item." /></label>
        <button type="button" className="btn primary" onClick={copyAndOpen} disabled={!goal.trim() || busy}>Copy prompt &amp; open {provider.name}</button>
        {manual && <><label>Prompt to copy<textarea readOnly rows={4} value={prompt} onFocus={e => e.target.select()} /></label>
          <button type="button" className="btn secondary" onClick={() => openInstallPage(provider.url)}>Open {provider.name}</button></>}
        <label>Paste the AI reply<textarea rows={4} value={reply} maxLength={6001} spellCheck={false} autoCapitalize="none" autoCorrect="off" onChange={e => { setReply(e.target.value); reset(); }} placeholder='{"name": "...", "moves": [...], "item": null}' /></label>
        <button type="button" className="btn secondary" onClick={preview} disabled={!reply.trim() || busy}>Preview build</button>
        {error && <p role="alert">{error}</p>}
        {status && <p role="status">{status}</p>}
        {result && <section className="build-card" aria-label="Build preview">
          <strong>{result.name}</strong>
          <p><b>Before:</b> {describe(before)} · {ITEMS[oldItem]?.name || "No held item"}</p>
          <p><b>After:</b> {describe(result.moves)} · {ITEMS[result.item]?.name || "No held item"}</p>
          {result.reason && <p className="muted small">{result.reason}</p>}
          <p className="muted small">Only your competitive build changes. No moves are taught, and no items are spent.</p>
          {full && <p className="muted small">You have {MAX_BUILDS} builds. Delete one or update an existing build.</p>}
          <div className="ask-build-actions">
            <button type="button" className="btn primary" disabled={busy || full} onClick={() => save(false)}>Save as new build</button>
            {active && <button type="button" className="btn secondary" disabled={busy} onClick={() => setReplace(true)}>Update existing</button>}
          </div>
          {replace && active && <div className="ask-build-actions">
            <p>This replaces “{active.name},” including on teams using it.</p>
            <button type="button" className="btn secondary" disabled={busy} onClick={() => setReplace(false)}>Cancel</button>
            <button type="button" className="btn primary" disabled={busy} onClick={() => save(true)}>Confirm update</button>
          </div>}
        </section>}
      </div>
    </dialog>, document.body
  );
}
