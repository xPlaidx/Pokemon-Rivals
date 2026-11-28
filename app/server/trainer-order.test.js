import test from 'node:test';
import assert from 'node:assert/strict';
import {sortTrainerList} from '../shared/trainers.js';
import {MART} from '../shared/mart-data.js';
import {TOWER_SHOP,buyTowerItem} from '../shared/battle-tower.js';

test('unbeaten trainers precede defeated trainers and rematches without disturbing gym order',()=>{
 const rows=[{id:'route-done',kind:'route',state:'cooldown',wins:1},{id:'gym-done',kind:'gymtrainer',state:'done',wins:1},{id:'gym-next',kind:'gymtrainer',state:'ready',wins:1},{id:'gym-leader',kind:'gym',state:'locked'},{id:'unbeaten',kind:'route',state:'ready'},{id:'rematch',kind:'route',state:'ready',rematch:true,wins:3},{id:'locked-rematch',kind:'route',state:'locked',wins:2}];
 assert.deepEqual(sortTrainerList(rows).map(t=>t.id),['gym-next','gym-leader','unbeaten','route-done','gym-done','rematch','locked-rematch']);
 assert.equal(rows[0].id,'route-done');
});
test('Ability Pills are bought with BP, not sold in the Poké Mart',()=>{
 assert.equal(MART.abilitypill,undefined);assert.equal(TOWER_SHOP.abilitypill.bp,60);
 const p={simulated:true,tower:{bp:60},items:{}};buyTowerItem(p,'abilitypill');assert.equal(p.items.abilitypill,1);assert.equal(p.tower.bp,0);
});
