import test from 'node:test';
import assert from 'node:assert/strict';
import { safariReportRewards } from '../src/safari-report.js';
test('Safari rewards prefer exact granted amounts and skip legacy descriptions',()=>{
 assert.deepEqual(safariReportRewards({great:3,ultra:0,items:{rarecandy:1},research:450,money:200},['999 Ultra Balls']),[
 {id:'great',label:'Great Ball',kind:'item',amount:3},
 {id:'rarecandy',label:'Rare Candy',kind:'item',amount:1},
 {kind:'research',label:'Research points',amount:450},
 {kind:'money',label:'Pokédollars',amount:200}]);
});
test('Legacy Safari finds resolve sprites, combine counts and retain unknown text',()=>{
 const rows=safariReportRewards(null,['2 Great Balls','1 Great Ball','1 Rare Candy, 1,500 research points','A mysterious gift']);
 assert.equal(rows[0].amount,3);assert.equal(rows[0].id,'great');assert.equal(rows[1].id,'rarecandy');assert.equal(rows[2].amount,1500);assert.equal(rows[3].label,'A mysterious gift');
 assert.deepEqual(safariReportRewards(null,[]),[]);
});
