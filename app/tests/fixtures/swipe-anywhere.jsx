import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../src/style.css'; import '../../src/modern.css'; import '../../src/atlas.css'; import '../../src/popups.css';
import { SwipePage } from '../../src/ui.jsx';

// A short screen (little content, empty space below it) with a tab bar, the way the app lays a page out; optionally a popup over it.
function Fixture() {
  const [screen, setScreen] = useState('list'), [popup, setPopup] = useState(false), [backs, setBacks] = useState(0);
  const back = () => { setBacks(n => n + 1); setScreen('list'); setPopup(false); };
  return <div className="main-shell">
    <output aria-label="backs">{backs}</output>
    <div className="screen-name">{screen}</div>
    {screen === 'list' && <main><button className="btn" onClick={() => setScreen('short')}>open</button></main>}
    {screen === 'short' && <SwipePage as="main" back={back} className="short-page" gestureKey="short">
      <h2>Short screen</h2><p>Nothing else here.</p>
      <button className="btn" onClick={() => setPopup(true)}>popup</button>
      <div className="h-scroll" data-testid="scroller" style={{ overflowX: 'auto', whiteSpace: 'nowrap' }}><div style={{ width: 900, height: 30 }}>wide row</div></div>
    </SwipePage>}
    {popup && <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && setPopup(false)}>
      <SwipePage back={() => setPopup(false)} className="panel modal" role="dialog" aria-modal="true" aria-label="Info"><h2>Info</h2><p>Hello</p></SwipePage>
    </div>}
    <nav className="bottom-nav" aria-label="Main navigation"><button className="btn">Home</button></nav>
  </div>;
}
createRoot(document.getElementById('root')).render(<Fixture />);
