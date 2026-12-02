import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import BuildsPage, { BuildsCard, handleBuildsBack } from '../../src/Builds.jsx';
import BattleSetup from '../../src/BattleSetup.jsx';
import { PopupStandard } from '../../src/popup-standard.jsx';
import { saveBuild, saveBuildTeam, deleteBuild, deleteBuildTeam } from '../../shared/builds.js';
import '../../src/style.css'; import '../../src/modern.css'; import '../../src/atlas.css'; import '../../src/popups.css';
const mon = (id, species, level, moveIds, heldItem = null) => ({ id, species, level, moveIds, learnedMoveIds: moveIds, heldItem, nature: 'Calm', stats: { hp: 50, atk: 40, def: 40, spa: 40, spd: 40, spe: 40 } });
const base = () => ({
  party: [mon('a', 'Charizard', 50, ['flamethrower', 'slash', 'earthquake', 'ember'], 'leftovers'), mon('b', 'Blastoise', 50, ['surf', 'icebeam', 'tackle'], 'sitrusberry'), mon('c', 'Pikachu', 40, ['thunderbolt', 'quickattack']), mon('d', 'Gengar', 45, ['shadowball', 'lick']), mon('e', 'Snorlax', 45, ['bodyslam', 'rest'])],
  teamIds: ['a', 'b', 'c', 'd', 'e'], items: { leftovers: 1, sitrusberry: 1, choiceband: 1 }, badges: [], builds: [], buildTeams: [],
});
const seeded = () => { const p = base(); saveBuild(p, { pokemonId: 'a', name: 'Sweeper', item: 'leftovers', moves: ['flamethrower', 'slash', 'earthquake', 'ember'] }); saveBuild(p, { pokemonId: 'b', name: 'Wall', item: 'sitrusberry', moves: ['surf', 'icebeam'] }); saveBuildTeam(p, { name: 'Quad Squad', slots: ['a', 'b', 'c', 'd'].map((id, i) => ({ pokemonId: id, buildId: i < 2 ? p.builds[i].id : null })) }); return p; };
const empty = new URLSearchParams(location.search).has('empty');
function Fixture() {
  const [p, setP] = useState(() => (empty ? base() : seeded()));
  const [page, setPage] = useState('battles');
  const [out, setOut] = useState('');
  const act = (fn) => async (arg) => { const next = structuredClone(p); try { fn(next, arg); setP(next); } catch (e) { alert(e.message); } };
  // Same wiring as the app's page Back (swipe back): a layer closes first, otherwise the page goes back to Battles.
  window.__pageBack = () => { if (page === 'builds' && !handleBuildsBack()) setPage('battles'); };
  return <main>
    <PopupStandard />
    {page === 'battles' && <><section className="panel" style={{ margin: '0 0 16px' }}>Battle Frontier</section><BuildsCard player={p} onOpen={() => setPage('builds')} /><section className="panel">Friends</section>
      <output aria-label="Result">{out}</output>
      {new URLSearchParams(location.search).has('setup') && <BattleSetup title="Battle Grant" player={p} busy={false} onConfirm={(c) => setOut(JSON.stringify({ team: c.team, builds: c.builds }))} onClose={() => {}} />}</>}
    {page === 'builds' && <BuildsPage player={p} busy={false} onBack={() => setPage('battles')} onSaveBuild={act(saveBuild)} onDeleteBuild={act(deleteBuild)} onSaveTeam={act(saveBuildTeam)} onDeleteTeam={act(deleteBuildTeam)} />}
  </main>;
}
document.documentElement.dataset.theme = 'dark'; document.documentElement.dataset.palette = 'ocean';
createRoot(document.getElementById('root')).render(<Fixture />);
