import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {createPyramidCoopPreview} from "./pyramid-coop-preview.js";

const player=(name,friends)=>({name,friends,regionChampions:["kanto","johto","hoenn","sinnoh"],tower:{bp:13,pyramid:{best:4,run:{id:"untouched-solo"},collection:{}}},tickets:5,money:100,party:[],builds:[]});
const starters=["Charmander","Squirtle","Bulbasaur"];
test("co-op preview persists mutual invite, independent starter loadouts, consensus route and protected two-player combat without a user mutation",()=>{
 const a=player("Alice",["Bob"]),b=player("Bob",["Alice"]),eve=player("Eve",[]),players={Alice:a,Bob:b,Eve:eve};
 const before=structuredClone(players),db=new DatabaseSync(":memory:");
 let svc=createPyramidCoopPreview(db,n=>players[n],{seedGenerator:()=>1337});
 const room=svc.action(a,{action:"invite",friend:"Bob"}),id=room.id,act=(p,action,extra={})=>svc.action(p,{id,action,...extra});
 assert.equal(room.phase,"invite");assert.equal(svc.get(eve),null);
 assert.throws(()=>act(eve,"accept"),/not available/);
 assert.throws(()=>act(a,"accept"),/Only the invited/);
 assert.equal(act(b,"accept").phase,"setup");
 assert.throws(()=>act(a,"roster",{species:["Mewtwo","Squirtle","Bulbasaur"]}),/unlocked/);
 for(const p of [a,b]){
  const r=act(p,"roster",{species:starters});
  assert.equal(r.ownTeam.length,3);assert.equal(r.ownTeam[0].level,5);
  act(p,"boon",{boonId:r.boonOffers[0].id});
 }
 let r=svc.get(a);assert.equal(r.phase,"route");assert.ok(r.route.length>0);
 const nodeId=r.route[0].id;assert.equal(act(a,"route",{nodeId}).phase,"route");
 assert.equal(act(b,"route",{nodeId}).phase,"battle");
 r=svc.get(a);
 assert.equal(r.battle.format,"quads");assert.equal(r.battle.side,"p1");
 assert.equal(svc.get(b).battle.side,"p3");assert.equal(r.battle.seats.filter(s=>s.team==="mine"&&!s.ai).length,2);
 const version=r.battle.choiceVersion;
 const choose=(view)=>{const m=view.battle.request.active[0].moves.findIndex(x=>x.pp>0&&!x.disabled);return `move ${m+1}${view.battle.foes.length?` ${view.battle.foes[0].loc}`:""}`;};
 let waiting=act(a,"move",{choice:choose(r),choiceVersion:version});
 assert.equal(waiting.battle.waiting,true);
 // Re-open the persistent service between trainer choices.
 svc=createPyramidCoopPreview(db,n=>players[n],{seedGenerator:()=>1337});
 assert.equal(svc.get(a).battle.waiting,true);
 assert.throws(()=>act(a,"move",{choice:choose(r),choiceVersion:version}),/locked/);
 assert.throws(()=>act(eve,"move",{choice:"move 1",choiceVersion:version}),/not available/);
 const p3=svc.get(b),next=act(b,"move",{choice:choose(p3),choiceVersion:version});
 assert.ok(next.battle.turn>r.battle.turn||next.battle.choiceVersion>version);
 assert.throws(()=>act(a,"move",{choice:"move 1",choiceVersion:version}),/changed/);
 assert.deepEqual(players,before);
 assert.equal(act(a,"abandon").phase,"battle");
 assert.equal(act(b,"abandon").phase,"cancelled");
 assert.equal(svc.get(a),null);assert.deepEqual(players,before);db.close();
});

test("shared progression settles real simulator once, persists personal decisions and ascends together",async()=>{
 const {Battle}=await import("@pkmn/sim");
 const {armQuads,chooseQuadsAction,chooseQuadsSendOut}=await import("../shared/quads.js");
 const a=player("Alice",["Bob"]),b=player("Bob",["Alice"]),players={Alice:a,Bob:b};
 const before=structuredClone(players),db=new DatabaseSync(":memory:");
 let svc=createPyramidCoopPreview(db,n=>players[n],{seedGenerator:()=>1337});
 const id=svc.action(a,{action:"invite",friend:"Bob"}).id;
 const act=(p,action,extra={})=>svc.action(p,{id,action,...extra});
 act(b,"accept");
 for(const p of [a,b]){
  const r=act(p,"roster",{species:p===a?starters:[...starters].reverse()});
  act(p,"boon",{boonId:r.boonOffers[0].id});
 }
 // The explicit seed is a deterministic disposable test fixture only.
 const inspect=()=>JSON.parse(db.prepare("SELECT payload FROM pyramid_coop_preview WHERE id=?").get(id).payload);
 function playBattle(){
  for(let i=0;i<200&&svc.get(a).phase==="battle";i++){
   const snapshot=inspect(), battle=armQuads(Battle.fromJSON(snapshot.battleData));
   try{
    for(const [p,side] of [[a,"p1"],[b,"p3"]]){
      if(svc.get(a).phase!=="battle")break;
      const req=battle[side].activeRequest;
      if(!req||req.wait||battle[side].choice.actions.length||!battle[side].pokemonLeft)continue;
      const choice=req.forceSwitch?.some(Boolean)?`switch ${chooseQuadsSendOut(battle,side)}`:chooseQuadsAction(battle,side);
      if(choice)act(p,"move",{choice,choiceVersion:battle.rivalsQuads.commits});
    }
   }finally{battle.destroy();}
  }
 }
 const node=svc.get(a).route.find(n=>n.kind==="wild")||svc.get(a).route[0];
 act(a,"route",{nodeId:node.id});act(b,"route",{nodeId:node.id});playBattle();
 assert.equal(svc.get(a).phase,"reward");
 const afterBattle=inspect();
 assert.equal(afterBattle.rosters.Alice.run.cleared,1);
 assert.equal(afterBattle.rosters.Bob.run.cleared,1);
 for(const p of [a,b]){
   let r=svc.get(p);
   assert.ok(r.ownTeam.some(m=>m.level>5));
   assert.ok(r.money>0);
   assert.ok(r.ownTeam.some(m=>m.moves.some(x=>x.pp<x.maxpp)));
   assert.throws(()=>act(p,"move",{choice:"move 1",choiceVersion:0}),/No active/);
   for(const action of ["skipCatch","skipDraft","skipRelic","skipDaycare"]){
     const rew=r.reward;
     if(action==="skipCatch"&&!rew.draftPending||action==="skipDraft"&&!rew.draftOffers?.length||action==="skipRelic"&&!rew.relicOffers?.length||action==="skipDaycare"&&!rew.daycare)continue;
     const revision=r.personalRevision;
     r=act(p,"personal",{personalRevision:revision,choice:{action}});
     assert.throws(()=>act(p,"personal",{personalRevision:revision,choice:{action}}),/changed|locked/);
   }
   for(const o of r.reward.evolutionMoveOffers||[])r=act(p,"personal",{personalRevision:r.personalRevision,choice:{action:"skipEvolutionMove",offerId:o.id,targetId:o.targetId}});
   if(p===a)assert.equal(act(p,"ready",{personalRevision:r.personalRevision}).phase,"reward");
   else{
    svc=createPyramidCoopPreview(db,n=>players[n],{seedGenerator:()=>1337});
    assert.equal(svc.get(a).rosters.find(x=>x.name==="Alice").ready,true);
    assert.equal(act(p,"ready",{personalRevision:r.personalRevision}).phase,"route");
   }
 }
 assert.equal(svc.get(a).floor,2);assert.equal(svc.get(b).floor,2);
 const route=svc.get(a).route.find(n=>!["wild","trainer","elite","champion","guardian"].includes(n.kind))||svc.get(a).route.find(n=>n.kind==="wild")||svc.get(a).route[0];
 const before2=svc.get(a).ownTeam;
 act(a,"route",{nodeId:route.id});act(b,"route",{nodeId:route.id});
 if(svc.get(a).phase==="battle"){
   const current=svc.get(a).battle.party;
   for(const m of current){const old=before2.find(x=>x.id===m.id);assert.equal(m.hp,old.hp);for(const move of m.moves)assert.equal(move.pp,old.moves.find(x=>x.id===move.id)?.pp);}
   playBattle();
 }
 assert.equal(svc.get(a).phase,"reward");assert.equal(svc.get(b).floor,2);
 assert.equal(inspect().rosters.Alice.run.cleared,2);
 assert.equal(inspect().rosters.Bob.run.cleared,2);
 assert.deepEqual(players,before);
 db.close();
});

test("atomic entry rolls back both account writes and room when the second writer fails",()=>{
 const db=new DatabaseSync(":memory:");
 db.exec("CREATE TABLE users(name TEXT PRIMARY KEY,data TEXT NOT NULL)");
 const a=player("Alice",["Bob"]),b=player("Bob",["Alice"]);a.trainerId="alice-id";b.trainerId="bob-id";
 for(const p of [a,b])db.prepare("INSERT INTO users VALUES(?,?)").run(p.name,JSON.stringify(p));
 const readAccount=n=>JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get(n).data);
 let fail=false;const writeAccount=p=>{if(fail&&p.name==="Bob")throw Error("fixture write failure");db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(p),p.name);};
 const svc=createPyramidCoopPreview(db,readAccount,{readAccount,writeAccount,seedGenerator:()=>1337});
 const id=svc.action(a,{action:"invite",friend:b.name}).id;
 const act=(p,action,extra={})=>svc.action(p,{id,action,...extra});
 act(b,"accept");
 const ar=act(a,"roster",{species:starters}),br=act(b,"roster",{species:starters});
 act(a,"boon",{boonId:ar.boonOffers[0].id});fail=true;
 assert.throws(()=>act(b,"boon",{boonId:br.boonOffers[0].id}),/fixture write failure/);
 assert.equal(readAccount(a.name).tickets,a.tickets);assert.equal(readAccount(b.name).tickets,b.tickets);
 assert.equal(svc.get(b).phase,"setup");assert.equal(svc.get(b).boon,null);
 fail=false;assert.equal(act(b,"boon",{boonId:br.boonOffers[0].id}).phase,"route");
 assert.equal(readAccount(a.name).tickets,a.tickets-1);assert.equal(readAccount(b.name).tickets,b.tickets-1);
 // Recreated name does not inherit the original trainer identity or invitation.
 const replacement={...readAccount(a.name),trainerId:"new-alice"};writeAccount(replacement);
 assert.equal(svc.get(replacement),null);assert.throws(()=>svc.action(replacement,{id,action:"quit",confirm:true}),/not available/);
 // Survivor can exit a dead membership without writing to the replacement.
 const replacementBefore=readAccount(a.name);assert.equal(act(b,"quit",{confirm:true}).phase,"result");
 assert.deepEqual(readAccount(a.name),replacementBefore);
 db.close();
});
