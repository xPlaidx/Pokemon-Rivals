import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Dex} from '@pkmn/sim';
import {createRequire} from 'node:module';
import {catalog} from '../shared/game-data.js';
import {applyMoveSplitTo} from '../shared/move-split.js';
import {catchChance} from '../shared/economy.js';
import {ballMultiplier,caughtSpeciesBefore} from '../shared/balls.js';
import {readCollectionBox,writeCollectionBox} from '../src/collection-position.js';
import {readyLongTermGoals,readyOakRequests} from '../src/quest-ready.js';
import {setup} from './test-support/hoenn-journey.js';
import {GUEST_KEY} from '../src/guest.js';
import {ensureOakRequests,simulateOakRequests} from '../shared/oak-requests.js';
const require=createRequire(import.meta.url);
test('all 354 move types and categories agree with both Gen III battle engines',()=>{
 applyMoveSplitTo(require('pokemon-showdown').Dex);
 assert.equal(Object.keys(catalog.moves).length,354);
 for(const dex of [Dex.mod('gen3'),require('pokemon-showdown').Dex.mod('gen3')])for(const m of Object.values(catalog.moves)) {
  const engine=dex.moves.get(m.id);assert.equal(m.type,engine.type,m.id);assert.equal(m.category,engine.category,m.id);
 }
 assert.equal(catalog.moves.bite.category,'Physical');
});
test('capture probabilities match Emerald integer arithmetic for every species, HP, status and ball boundary',()=>{
 const sqrt=n=>{let lo=0,hi=n;while(lo<hi){const mid=Math.floor((lo+hi+1)/2);if(mid*mid<=n)lo=mid;else hi=mid-1;}return lo;};
 for(const s of Object.values(catalog.pokemon))for(const hp of [1,35,100])for(const status of ['', 'slp','frz','psn','tox','brn','par'])for(const mult of [10,15,20,30,35,39,40]) {
  let a=Math.trunc(Math.trunc(s.catchRate*mult/10)*(300-2*hp)/300);
  if(['slp','frz'].includes(status))a*=2;
  if(['psn','tox','brn','par'].includes(status))a=Math.trunc(a*3/2);
  const b=a>254?65536:a?Math.trunc(1048560/sqrt(sqrt(Math.trunc(16711680/a)))):0;
  const expected=(b/65536)**4;
  assert.equal(catchChance(s.name,{hp,maxhp:100,status},'basic',false,mult),expected,s.name);
  assert.equal(catchChance(s.name,{hp,maxhp:100,status},'basic',true,mult),Math.min(1,expected*2),s.name);
 }
 assert.equal(catchChance('Mewtwo',{hp:100,maxhp:100},'master'),1);
});
test('specialty balls retain their real bonuses, including both Nidoran identities and Dive',()=>{
 const p={pokedex:{caught:['nidoranf','nidoranm']}};
 for(const species of ['Nidoran♀','Nidoran♂','Nidoran-F','Nidoran-M']) {
  assert.ok(caughtSpeciesBefore(p,species));assert.equal(ballMultiplier('repeatball',{caughtBefore:caughtSpeciesBefore(p,species)}),30);
 }
 assert.equal(caughtSpeciesBefore(p,'Pikachu'),false);
 for(const method of ['dive','surf','old-rod','good-rod','super-rod'])assert.equal(ballMultiplier('diveball',{method}),35);
 assert.equal(ballMultiplier('timerball',{turns:0}),10);assert.equal(ballMultiplier('timerball',{turns:30}),40);
});
test('last box persists per trainer and mode with safe corrupt/out-of-range defaults',()=>{
 const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 const p={name:'A',guest:true,party:[],teamIds:[]};
 writeCollectionBox(p,12,storage);assert.equal(readCollectionBox(p,storage),12);
 assert.equal(readCollectionBox({...p,name:'B'},storage),0);assert.equal(readCollectionBox({...p,guest:false},storage),0);assert.equal(readCollectionBox({...p,simulated:true},storage),0);
 writeCollectionBox(p,900,storage);assert.equal(readCollectionBox(p,storage),29);
 for(const key of data.keys())data.set(key,'"broken"');assert.equal(readCollectionBox(p,storage),0);
});
test('ready Field Research and Oak requests are read-only, staged and disappear when claimed',()=>{
 const {store}=setup();const p=JSON.parse(store.getItem(GUEST_KEY)).player;
 p.areaQuests={version:2,legacyRods:[],baitCatches:['a','b','c'],catches:Array.from({length:10},(_,i)=>i),superCatches:[],claimed:{},eeveeExpedition:'done'};
 let before=JSON.stringify(p);let rows=readyLongTermGoals(p).filter(r=>r.key.startsWith('field:'));assert.equal(JSON.stringify(p),before);
 assert.deepEqual(rows.map(r=>r.goal.id),['viridian-bait-study','celadon-eevee-team']);
 p.areaQuests.claimed['viridian-bait-study']=true;assert.ok(readyLongTermGoals(p).some(r=>r.goal.id==='vermilion-fisherman'));
 p.gifts={'celadon-eevee':true};assert.ok(!readyLongTermGoals(p).some(r=>r.goal.id==='celadon-eevee-team'));
 p.simulated=true;ensureOakRequests(p);simulateOakRequests(p);before=JSON.stringify(p);assert.equal(readyOakRequests(p).length,2);assert.equal(JSON.stringify(p),before);
 p.oakRequests.slots.forEach(r=>r.claimed=true);assert.equal(readyOakRequests(p).length,0);
});

test('Field Research alerts preserve their exact Goals destination',async()=>{
 const {noticeDestination}=await import('../src/notice-rules.js');
 assert.deepEqual(noticeDestination({page:'goals',goal:'viridian-bait-study'}),{page:'goals',goal:'viridian-bait-study'});
 assert.equal(noticeDestination({page:'unknown',goal:'bad'}),null);
});
