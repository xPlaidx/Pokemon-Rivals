import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../src/style.css'; import '../../src/modern.css'; import '../../src/atlas.css'; import '../../src/popups.css';
import { ColorSelect } from '../../src/ui.jsx';

const options = Array.from({ length: 14 }, (_, i) => [`c${i}`, `Colour ${i + 1}`, <span key={i} className="swatch" style={{ background: `hsl(${i * 25} 70% 50%)` }} />]);
// A Settings card with a dropdown, placed first, in the middle or last on a long page with the bottom nav fixed under it.
function Card({ id, label }) {
  const [v, setV] = useState('c0');
  return <section className="panel settings-card border-card" id={id}><ColorSelect label={label} value={v} onChange={setV} options={options} /></section>;
}
function App() {
  return <>
    <main className="swipe-page" style={{ paddingBottom: 140 }}>
      <Card id="top" label="Top colour" />
      <div style={{ height: 1200 }} />
      <Card id="bottom" label="Bottom colour" />
    </main>
    <nav className="bottom-nav" aria-label="Main"><button className="active">Home</button><button>Team</button><button>Settings</button></nav>
  </>;
}
createRoot(document.getElementById('root')).render(<App />);
