import test from "node:test";
import assert from "node:assert/strict";
import {buyTowerItem,TOWER_SHOP,BP_DAILY_CAP} from "../shared/battle-tower.js";

const expected={bottlecap:25,goldbottlecap:100,naturemint:40,abilitypill:40,machobrace:15,rustybottlecap:35,mastertrainingcandy:150,competitivetrainingkit:350};
test("BP price rebalance charges exactly the advertised amount and preserves other policies",()=>{
 assert.equal(BP_DAILY_CAP,120);
 assert.equal(Object.keys(TOWER_SHOP).length,17);
 for(const [id,cost] of Object.entries(expected)){
  assert.equal(TOWER_SHOP[id].bp,cost);
  const p={simulated:true,tower:{bp:cost-1},items:{}};
  assert.throws(()=>buyTowerItem(p,id),/Battle Points/);
  assert.equal(p.tower.bp,cost-1);assert.equal(p.items[id],undefined);
  p.tower.bp=cost*2;
  buyTowerItem(p,id,2);assert.equal(p.tower.bp,0);assert.equal(p.items[id],2);
 }
 for(const [id,e] of Object.entries(TOWER_SHOP))if(e.group==="Berries")assert.equal(e.bp,3,id);
});
