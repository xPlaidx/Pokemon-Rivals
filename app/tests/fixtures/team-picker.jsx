import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import BattleSetup from '../../src/BattleSetup.jsx';
import '../../src/style.css'; import '../../src/modern.css'; import '../../src/atlas.css';
const names = ['Wartortle', 'Butterfree', 'Beedrill', 'Pikachu', 'Machop', 'Scyther', 'Abra', 'Eevee', 'Snorlax', 'Gengar', 'Onix', 'Ditto', 'Lapras', 'Mew'];
const party = names.map((species, i) => ({ id: `m${i}`, species, level: 20 + i, types: ['Normal'], favorite: i === 8, heldItem: i === 1 || i === 9 ? 'oranberry' : null, nature: 'Calm', stats: { hp: 50, atk: 40, def: 40, spa: 40, spd: 40, spe: 40 } }));
const player = { party, teamIds: party.slice(0, 6).map(c => c.id), idleExpedition: { away: ['m3'] } };
function Fixture() {
  const [out, setOut] = useState(''); const [open, setOpen] = useState(true);
  return <main><button onClick={() => setOpen(true)}>Open</button><output aria-label="Result">{out}</output>
    {open && <BattleSetup title="Battle Grant" player={player} busy={false} onConfirm={c => { setOut(JSON.stringify(c)); setOpen(false); }} onClose={() => { setOut('closed'); setOpen(false); }} />}</main>;
}
document.documentElement.dataset.theme = 'dark'; document.documentElement.dataset.palette = 'ocean';
createRoot(document.getElementById('root')).render(<Fixture />);
