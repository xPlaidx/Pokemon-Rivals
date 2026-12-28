import test from 'node:test';
import assert from 'node:assert/strict';
import {areasOf} from '../shared/expeditions.js';
import {regionBadges} from '../shared/region-progress.js';
import {areaUnlocked,assertApproach,badgeCountIn,hasAllBadges} from '../shared/trainer-progress.js';
const player=badges=>({badges,regionsOpen:['johto','hoenn'],trainer:{xp:0}});
test('duplicate and foreign-region badges never satisfy regional travel counts',()=>{
 assert.equal(badgeCountIn(player(['boulder','boulder','cascade'])),2);
 assert.equal(areaUnlocked(player(['boulder','boulder']),'vermilion-gym'),false);
 assert.equal(areaUnlocked(player(['stone','knuckle']),'route-3'),false);
 assert.equal(hasAllBadges(player(Array(8).fill('boulder'))),false);
 assert.equal(hasAllBadges(player(regionBadges('johto').map(b=>b.id))),false);
});
test('every count-only travel gate requires each preceding named regional Gym win',()=>{
 for(const region of ['kanto','johto','hoenn']){
  const badges=regionBadges(region).map(b=>b.id);
  for(const area of areasOf(region).filter(a=>a.badges>0&&!a.requiredBadges?.length&&!a.requiresChampion)){
   for(const missing of badges.slice(0,area.badges)){
    const p=player(badges.filter(id=>id!==missing));
    assert.equal(areaUnlocked(p,area),false,`${area.id} missing ${missing}`);
    assert.throws(()=>assertApproach(p,area.id,'land'),undefined,area.id);
   }
   assert.equal(areaUnlocked(player(badges.slice(0,area.badges)),area),true,area.id);
  }
 }
});
test('named optional field branches and testing bypass remain explicit',()=>{
 assert.equal(areaUnlocked(player(['boulder','cascade','soul']),'route-19'),true);
 assert.equal(areaUnlocked(player(['boulder','thunder','rainbow']),'route-19'),false);
 assert.equal(areaUnlocked({...player([]),simulated:true},'route-3'),true);
});

test('Guest active and idle paths reject a substituted Gym badge without spending resources',async()=>{
 const {createGuestClient,GUEST_KEY}=await import('../src/guest.js');const m=new Map(),store={getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v)};const client=createGuestClient(store);client.start('Bulbasaur');const save=JSON.parse(m.get(GUEST_KEY));save.player.badges=['cascade'];store.setItem(GUEST_KEY,JSON.stringify(save));
 for(const path of ['expedition','idle/start'])assert.throws(()=>client.api(path,{region:'route-3',balls:0}),/Brock/);
 assert.equal(client.api('me').tickets,save.player.tickets);
 assert.equal(areaUnlocked(player(['boulder','cascade']),'saffron-gym'),true,'badge-only access preserves optional cartridge branches');
});
