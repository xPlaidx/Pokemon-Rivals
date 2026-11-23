import test from 'node:test';import assert from 'node:assert/strict';
import {setup} from './test-support/hoenn-journey.js';import {GUEST_KEY} from '../src/guest.js';
import {PROJECTS,projectReady} from '../shared/items.js';import {MART,TM_LEVELS,TMS,tmId} from '../shared/mart-data.js';import {martLock,buyItem} from '../shared/mart.js';import {trainerThreshold} from '../shared/trainer-progress.js';import {catalog} from '../shared/game-data.js';
test('completed TM Research III retains staged stock: Flamethrower opens exactly at Trainer 34',()=>{
 const p=JSON.parse(setup().store.getItem(GUEST_KEY)).player;p.trainer.xp=trainerThreshold(33);p.pokedex.caught=Object.keys(catalog.pokemon).slice(0,80);p.oak.projects=Object.fromEntries(PROJECTS.map(g=>[g.id,g.cost]));
 assert.ok(projectReady(p,'tm3'));assert.equal(TM_LEVELS.tm35,34);assert.equal(MART.tm35.project,'tm3');assert.equal(martLock(p,'tm35'),'Trainer Lv. 34');assert.throws(()=>buyItem(p,'tm35',1),/Trainer Lv. 34/);
 p.trainer.xp=trainerThreshold(34);assert.equal(martLock(p,'tm35'),null);const money=p.money;buyItem(p,'tm35',1);assert.equal(p.items.tm35,1);assert.equal(p.money,money-3000);
 assert.match(PROJECTS.find(g=>g.id==='tm3').text,/Flamethrower.*Lv\. 34/);
 assert.equal(TMS.filter(t=>t[3]==='tm3').length,10);for(const [n,,,project] of TMS)assert.equal(MART[tmId(n)].level,TM_LEVELS[tmId(n)],project);
});
