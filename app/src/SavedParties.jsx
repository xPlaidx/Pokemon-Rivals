import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon, Sprite } from "./art";
import { sameParty } from "../shared/battle-safe.js";
import { listSavedParties, SAVED_PARTY_LIMIT, SAVED_PARTY_NAME_LENGTH, savedPartyIssue, savedPartyUseIssue } from "../shared/saved-parties.js";
import "./saved-parties.css";

const editTitles = { save: "Save current party", rename: "Rename party", overwrite: "Replace saved party?", delete: "Delete saved party?" };
export default function SavedParties({ player, battleInProgress, busy, onAction }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [managing, setManaging] = useState(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const dialog = useRef(null), opener = useRef(null), initial = useRef(null), editFocus = useRef(null);
  const rows = listSavedParties(player);
  const available = player.savedPartiesVersion === 1;
  const personalIssue = savedPartyIssue(player, player.teamIds);
  const locked = busy || pending;
  const close = () => {
    setOpen(false); setEditing(null); setManaging(null); setError("");
    requestAnimationFrame(() => opener.current?.focus({ preventScroll: true }));
  };
  useEffect(() => {
    const target = dialog.current;
    if (open && target && !target.open) {
      target.showModal();
      initial.current?.focus({ preventScroll: true });
    }
    return () => { if (target?.open) target.close(); };
  }, [open]);
  useEffect(() => { if (editing) editFocus.current?.focus({ preventScroll: true }); }, [editing]);
  function prepare(action, row) {
    setError("");
    setName(action === "rename" ? row.name : "");
    setEditing({ action, row, expectedIds: [...player.teamIds] });
  }
  async function send(action, row, extra = {}) {
    if (locked) return;
    setError(""); setPending(true);
    let result;
    try { result = await onAction({ action, ...(row ? { id: row.id, revision: row.revision } : {}), ...extra }); }
    catch { result = { ok: false, error: "Couldn’t save. Try again." }; }
    setPending(false);
    if (!result?.ok) { setError(result?.error || "Couldn’t save. Try again."); return; }
    setEditing(null); setManaging(null);
    if (action === "use") close();
  }
  function submit(event) {
    event.preventDefault();
    return send(editing.action, editing.row, {
      ...(editing.action === "save" || editing.action === "rename" ? { name } : {}),
      ...(editing.action === "save" || editing.action === "overwrite" ? { expectedIds: editing.expectedIds } : {}),
    });
  }
  const naming = editing && ["save", "rename"].includes(editing.action);
  const monById = new Map(player.party.map(mon => [mon.id, mon]));
  return <>
    <button type="button" className="btn secondary saved-parties-open" ref={opener} onClick={() => setOpen(true)}>Saved Parties</button>
    {open && createPortal(
      <dialog className="panel modal saved-parties-dialog" aria-labelledby="saved-parties-title" ref={dialog}
        onCancel={event => { event.preventDefault(); if (!locked) editing ? (setEditing(null), setError("")) : close(); }}
        onClick={event => { if (event.target === event.currentTarget && !locked) close(); }}>
        <section className="saved-parties-sheet">
          <header className="saved-parties-heading">
            <h2 id="saved-parties-title">{editing ? editTitles[editing.action] : "Saved Parties"}</h2>
            <button type="button" className="icon-button" aria-label="Close Saved Parties" ref={initial} onClick={close} disabled={locked}><Icon name="close" size={21}/></button>
          </header>
          {!available ? <div className="saved-parties-scroll"><p className="muted">Saved Parties needs a server update for signed-in play. Your current party isn’t affected.</p></div> : editing ?
            <form onSubmit={submit} className="saved-parties-editor">
              <div className="saved-parties-scroll">
                {naming ? <label>Party name<input ref={editFocus} value={name} onChange={e => setName(e.target.value)} disabled={locked} maxLength={SAVED_PARTY_NAME_LENGTH * 2} placeholder="e.g. Catching Team" autoComplete="off"/></label>
                  : <p ref={editFocus} tabIndex={-1}>{editing.action === "delete"
                    ? <>Delete <strong>{editing.row.name}</strong> from Saved Parties? Your Pokémon and active party won’t change.</>
                    : <>Replace the lineup in <strong>{editing.row.name}</strong> with your current party? This keeps the saved name.</>}</p>}
                {error && <p role="alert" className="saved-parties-error">{error}</p>}
              </div>
              <footer className="saved-parties-footer saved-parties-actions">
                <button type="button" className="btn secondary" disabled={locked} onClick={() => { setEditing(null); setError(""); }}>Cancel</button>
                <button type="submit" className={`btn ${editing.action === "delete" ? "danger" : "primary"}`}
                  disabled={locked || (naming && !name.trim())}>{pending ? "Saving…" : ({save:"Save party",rename:"Save name",overwrite:"Replace lineup",delete:"Delete party"})[editing.action]}</button>
              </footer>
            </form> :
            <>
              <div className="saved-parties-scroll">
                <p className="muted">Swap your active party without changing moves or held items.</p>
                {!rows.length && <p>No saved parties yet.</p>}
                {rows.map(row => {
                  const problem = savedPartyUseIssue(player, row.ids, battleInProgress);
                  const active = sameParty(player, row.ids);
                  return <article className="panel saved-party-row" key={row.id}>
                    <div className="saved-party-head">
                      <div><h3>{row.name}</h3><small className="muted">{row.ids.length} Pokémon · {active ? "Active" : problem ? "Unavailable" : "Ready"}</small></div>
                      <button type="button" className={`btn ${active || problem ? "secondary" : "primary"}`} aria-label={`Use ${row.name}`} disabled={locked || active || !!problem} onClick={() => send("use", row)}>{active ? "Active" : problem ? "Unavailable" : "Use party"}</button>
                    </div>
                    <div className="saved-party-roster-line"><div className="saved-party-roster" role="list" aria-label={`${row.name} Pokémon in party order`}>
                      {row.ids.map(id => {
                        const mon = monById.get(id);
                        return <span key={id} role="listitem">{mon ? <Sprite species={mon.species} form={mon.form} gender={mon.gender} shiny={mon.shiny} size={40}/> : <span aria-label="Unavailable Pokémon">?</span>}</span>;
                      })}
                    </div>
                    <button type="button" className="btn secondary saved-party-manage" aria-expanded={managing === row.id} aria-label={`Manage ${row.name}`} onClick={() => { setError(""); setManaging(managing === row.id ? null : row.id); }} disabled={locked}>Manage</button></div>
                    {!active && problem && <small className="muted saved-party-problem">{problem}</small>}
                    {managing === row.id && <div className="saved-party-menu">
                      <button type="button" className="btn secondary" disabled={locked} onClick={() => prepare("rename", row)}>Rename</button>
                      <button type="button" className="btn secondary" disabled={locked || !!personalIssue} onClick={() => prepare("overwrite", row)}>Replace with current</button>
                      <button type="button" className="btn secondary" disabled={locked} onClick={() => prepare("delete", row)}>Delete</button>
                    </div>}
                  </article>;
                })}
                {error && <p role="alert" className="saved-parties-error">{error}</p>}
              </div>
              <footer className="saved-parties-footer">
                {personalIssue && <small className="muted">{personalIssue}</small>}
                {rows.length >= SAVED_PARTY_LIMIT && <small className="muted">Up to {SAVED_PARTY_LIMIT} saved parties.</small>}
                <button type="button" className="btn secondary" disabled={locked || !!personalIssue || rows.length >= SAVED_PARTY_LIMIT} onClick={() => prepare("save")}>Save current party</button>
              </footer>
            </>}
        </section>
      </dialog>, document.body)}
  </>;
}
