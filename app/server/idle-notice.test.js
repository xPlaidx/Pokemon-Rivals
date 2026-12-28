import test from 'node:test';
import assert from 'node:assert/strict';
import { idleCompletionNotice } from '../src/idle-notice.js';
const player = (reason = 'Time completed') => ({name:'Trainer',trainerId:'trainer-a',idleSummary:{id:'run-a',region:'forest',reason,acknowledged:false}});
function storage() { const map = new Map(); return {getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v)}; }
test('every idle ending has an actionable mandatory notice, including timer, faint and recall', () => {
 for (const reason of ['Time completed','Party fainted','Recalled']) {
  const notice=idleCompletionNotice(player(reason),'guest',storage(),new Set());
  assert.equal(notice.options.action,'idle');
  assert.equal(notice.options.category,'unlock');
  assert.match(notice.text,/Viridian Forest/);
  if(reason==='Party fainted')assert.match(notice.text,/fainted/);
  if(reason==='Recalled')assert.match(notice.text,/early/);
 }
});
test('completion notice survives polling/reloads without repeating and remains separate per profile/mode', () => {
 const store=storage(),p=player(),seen=new Set();
 assert.ok(idleCompletionNotice(p,'guest',store,seen));
 assert.equal(idleCompletionNotice(p,'guest',store,seen),null);
 assert.equal(idleCompletionNotice(p,'guest',store,new Set()),null);
 assert.ok(idleCompletionNotice(p,'account',store,new Set()));
 assert.ok(idleCompletionNotice({...p,trainerId:'trainer-b'},'guest',store,new Set()));
 assert.ok(idleCompletionNotice({...p,idleSummary:{...p.idleSummary,id:'run-b'}},'guest',store,seen));
 assert.equal(idleCompletionNotice({...p,idleSummary:{...p.idleSummary,acknowledged:true}},'guest',store,seen),null);
});
test('blocked storage still announces once during the session', () => {
 const store={getItem(){throw Error('blocked');},setItem(){throw Error('blocked');}},seen=new Set();
 assert.ok(idleCompletionNotice(player(),'guest',store,seen));
 assert.equal(idleCompletionNotice(player(),'guest',store,seen),null);
});
