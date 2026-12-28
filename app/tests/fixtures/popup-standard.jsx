import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../src/style.css'; import '../../src/modern.css'; import '../../src/atlas.css'; import '../../src/popups.css';
import { PopupStandard } from '../../src/popup-standard.jsx';
import SplitPopup from '../../src/SplitPopup.jsx';
import StepsPrompt from '../../src/StepsPrompt.jsx';
import HeldItemSheet from '../../src/HeldItemSheet.jsx';
import UpdatePrompt from '../../src/UpdatePrompt.jsx';
import { SwipePage } from '../../src/ui.jsx';
import { ITEMS } from '../../shared/items.js';

localStorage.setItem('rivals.tipsSeen.v1', JSON.stringify(['friends']));
const held = Object.entries(ITEMS).filter(([, i]) => i.kind === 'held').map(([id]) => id);
const items = Object.fromEntries(held.map(id => [id, 3]));
const player = { items, splitUpdate: { until: Date.now() + 1e8 }, region: 'kanto', regionsOpen: ['kanto', 'johto', 'hoenn', 'sinnoh'], regionChampions: ['kanto', 'johto', 'hoenn', 'sinnoh'], badges: [] };
const mon = { id: 'a', species: 'Pidgey', level: 5 };
const list = Array.from({ length: 40 }, (_, i) => `Entry ${i + 1}`);

// A scrolling list popup written the way the app writes them: a backdrop that closes on a tap outside, holding a SwipePage panel.
function TallList({ onClose }) {
  return <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && onClose()}>
    <SwipePage back={onClose} className="panel modal" role="dialog" aria-modal="true" aria-label="Tall list">
      <h2>Tall list</h2>{list.map(x => <p key={x}>{x}</p>)}
      <button className="btn primary" onClick={onClose}>Close</button>
    </SwipePage>
  </div>;
}
// Long popup with no control of its own: tap outside closes it, and nothing is added.
function NoControls({ onClose }) {
  return <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && onClose()}>
    <SwipePage back={onClose} className="panel modal" role="dialog" aria-modal="true" aria-label="Long text">
      <h2>Long text</h2>{list.map(x => <p key={x}>{x}</p>)}
    </SwipePage>
  </div>;
}
function Confirm({ onClose, onConfirm }) {
  return <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && onClose()}>
    <SwipePage back={onClose} className="panel modal" role="dialog" aria-modal="true" aria-label="Release Pidgey">
      <h2>Release Pidgey?</h2><p>This cannot be undone.</p>
      <div className="button-row"><button className="btn secondary" onClick={onClose}>Keep</button><button className="btn danger" onClick={onConfirm}>Release</button></div>
    </SwipePage>
  </div>;
}
// A required choice: no tap outside.
function Required({ onChoose }) {
  return <div className="modal-backdrop">
    <SwipePage back={undefined} className="panel modal" role="dialog" aria-modal="true" aria-label="Pick one">
      <h2>Pick one</h2>{list.map(x => <p key={x}>{x}</p>)}<button className="btn primary" onClick={onChoose}>Pick</button>
    </SwipePage>
  </div>;
}
// Markup of the release notes popup: the X is the panel's first child, positioned by the shared styles.
function NotesX({ onClose }) {
  return <div className="catch-summary-backdrop" onClick={onClose}>
    <div className="panel catch-summary whats-changed rn-panel" role="dialog" aria-modal="true" aria-label="Notes" onClick={e => e.stopPropagation()}>
      <button className="icon-button rn-close" onClick={onClose} aria-label="Close notes">x</button>
      <h2>Notes</h2>{list.map(x => <p key={x}>{x}</p>)}
    </div>
  </div>;
}
function Fixture() {
  const [open, setOpen] = useState(null), [released, setReleased] = useState(0);
  const close = () => setOpen(null);
  return <main style={{ padding: 16 }}>
    <PopupStandard />
    {['update', 'split', 'steps', 'held', 'notesx', 'tall', 'plain', 'confirm', 'required'].map(k => <button key={k} className="btn" onClick={() => setOpen(k)}>{k}</button>)}
    <output aria-label="released">{released}</output>
    {open === 'update' && <UpdatePrompt prompt={{ kind: 'available', channel: 'beta', update: { displayVersion: '2.0.10', notes: Array.from({ length: 14 }, (_, i) => `Change number ${i + 1} with a reasonably long description of what is new`) } }} onView={close} onLater={close} />}
    {open === 'split' && <SplitPopup player={player} onClose={close} />}
    {open === 'steps' && <StepsPrompt trainerId="t" onDone={close} />}
    {open === 'held' && <HeldItemSheet player={player} mon={mon} busy={false} onEquip={async () => ({ ok: true })} onClose={close} />}
    {open === 'notesx' && <NotesX onClose={close} />}
    {open === 'tall' && <TallList onClose={close} />}
    {open === 'plain' && <NoControls onClose={close} />}
    {open === 'confirm' && <Confirm onClose={close} onConfirm={() => { setReleased(n => n + 1); close(); }} />}
    {open === 'required' && <Required onChoose={close} />}
  </main>;
}
createRoot(document.getElementById('root')).render(<Fixture />);
