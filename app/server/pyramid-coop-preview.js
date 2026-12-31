// Isolated, server-authoritative first slice of a co-operative Pyramid. This
// module is test-environment gated. It never saves a user, touches ordinary
// rooms/battles, awards account progression, or charges any ticket.
import {randomUUID,randomInt} from "node:crypto";
import {Battle} from "@pkmn/sim";
import {startPyramid,pyramidAction,pyramidBattleSetup,pyramidCollectionView,pyramidAccess,PYRAMID_ENVIRONMENT,pyramidNextFloorNodes,pyramidUnlocked,pyramidRoster,pyramidLineupReady,applyPyramidConditions,syncPyramidConditions,settlePyramidBattle,pyramidDailyEntry,markPyramidDailyEntry,pyramidRankedStarterProblem,abandonPyramid} from "../shared/battle-pyramid.js";
import {PYRAMID_STARTING_LOADOUT_VERSION} from "../shared/pyramid-starting-loadout.js";
import {createQuadsBattle,armQuads,quadsSnapshot,advanceQuadsAI,playQuadsTurn,winnerSeats} from "../shared/quads.js";
import {armBattleBreakdown} from "../shared/battle-breakdown.js";
import {mergeCoopAccounting,coopRecords} from "./pyramid-coop-account-preview.js";
import {validBattleChoice} from "../shared/battle-choice.js";
import {gameDay} from "../shared/reset-clock.js";

const combatKinds=new Set(["wild","trainer","elite","champion","guardian"]);
const clone=structuredClone;
const activePhases=new Set(["invite","setup","route","battle","reward","result"]);
const live=room=>activePhases.has(room.phase);
const sideOf=(room,name)=>name===room.host?"p1":"p3";
const members=room=>[room.host,room.guest];
const starterView=m=>({id:m.id,species:m.species,name:m.name,level:m.level,hp:m.hp,maxhp:m.maxhp,status:m.status,item:m.item,moves:m.moves?.map(({id,pp,maxpp})=>({id,pp,maxpp}))});

export function createPyramidCoopPreview(db,load,{seedGenerator=()=>randomInt(0x100000000),dailySeedGenerator=seedGenerator,readAccount=null,writeAccount=null,canEnter=()=>true,now=Date.now,production=false}={}) {
 const accountMode=!!readAccount&&!!writeAccount;
 const table=production?"pyramid_coop_runs":accountMode?"pyramid_coop_account_preview":"pyramid_coop_preview";
 const identity=p=>accountMode?p?.trainerId:p?.name;
 db.exec(`CREATE TABLE IF NOT EXISTS ${table} (
   id TEXT PRIMARY KEY, host TEXT NOT NULL, guest TEXT NOT NULL,
   phase TEXT NOT NULL, updated_at INTEGER NOT NULL, payload TEXT NOT NULL);
   CREATE INDEX IF NOT EXISTS ${table}_host ON ${table}(host,updated_at);
   CREATE INDEX IF NOT EXISTS ${table}_guest ON ${table}(guest,updated_at);`);
 if(accountMode)db.exec(`CREATE TABLE IF NOT EXISTS ${table}_members (
  trainer_id TEXT PRIMARY KEY, room_id TEXT NOT NULL, phase TEXT NOT NULL, floor INTEGER NOT NULL, partner TEXT NOT NULL,
  incoming INTEGER NOT NULL, paused INTEGER NOT NULL);`);
 const membership=p=>accountMode&&identity(p)?db.prepare(`SELECT * FROM ${table}_members WHERE trainer_id=?`).get(identity(p)):null;
 const viewRow=row=>{
   if(!row)return null;
   const room=JSON.parse(row.payload);
   for(const entry of Object.values(room.rosters)){entry.state??={run:entry.run,symbols:{},collection:{}};entry.state.run=entry.run;}
   return room;
 };
 const find=id=>viewRow(db.prepare(`SELECT payload FROM ${table} WHERE id=?`).get(id));
 const current=p=>{
   if(!p)return null;
   if(accountMode){const member=membership(p);return member?find(member.room_id):null;}
   const rows=db.prepare(`SELECT payload FROM ${table} WHERE (host=? OR guest=?) AND phase NOT IN ('closed','cancelled') ORDER BY updated_at DESC`).all(p.name,p.name);
   return rows.map(viewRow).find(r=>!r.dismissed?.includes(p.name)&&(!accountMode||r.identities?.[p.name]===identity(p)))||null;
 };
 const persist=room=>{
  room.updatedAt=Date.now();room.revision=(room.revision||0)+1;
  db.prepare(`INSERT INTO ${table}(id,host,guest,phase,updated_at,payload)
    VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET phase=excluded.phase,updated_at=excluded.updated_at,payload=excluded.payload`)
    .run(room.id,room.host,room.guest,room.phase,room.updatedAt,JSON.stringify(room));
  if(accountMode)for(const name of members(room)){
    const key=room.identities?.[name];
    if(!key)throw Error("Trainer identity missing.");
    if(!live(room)||room.dismissed?.includes(name)){
      db.prepare(`DELETE FROM ${table}_members WHERE trainer_id=? AND room_id=?`).run(key,room.id);
    }else{
      const prior=db.prepare(`SELECT room_id FROM ${table}_members WHERE trainer_id=?`).get(key);
      if(prior&&prior.room_id!==room.id)throw Error("That trainer is already in a shared expedition.");
      db.prepare(`INSERT INTO ${table}_members(trainer_id,room_id,phase,floor,partner,incoming,paused)
        VALUES(?,?,?,?,?,?,?) ON CONFLICT(trainer_id) DO UPDATE SET phase=excluded.phase,floor=excluded.floor,partner=excluded.partner,incoming=excluded.incoming,paused=excluded.paused`)
      .run(key,room.id,room.phase,room.floor||1,members(room).find(n=>n!==name),room.phase==="invite"&&room.guest===name?1:0,room.paused?.[name]?1:0);
    }
  }
 };
 // Older versions stored a single shared mark. Recover its actual co-op
 // provenance from this trainer's committed room/receipt, not from a guess
 // about the current partner. No migration writes occur on GET or invite.
 function legacyDoublesDay(p){
   const state=p?.tower?.pyramid,day=state?.dailyEntry?.day;
   if(!accountMode||!day||state.dailyEntries?.version===1&&[state.dailyEntries.solo?.day,state.dailyEntries.doubles?.day].includes(day))return undefined;
   if(state.coopRecords?.lastRun?.entryDay===day&&state.coopRecords.lastRun.rewardEligible===true)return day;
   const after=Date.parse(day+"T00:00:00Z");
   if(!Number.isFinite(after))return undefined;
   const rows=db.prepare(`SELECT payload FROM ${table} WHERE (host=? OR guest=?) AND updated_at>=?`).all(p.name,p.name,after);
   for(const row of rows){
     const room=JSON.parse(row.payload),entry=room.rosters?.[p.name];
     if(room.committedAt&&gameDay(room.committedAt)===day&&entry?.identity===identity(p)&&entry.accountCommitted&&
       (entry.run?.rewardEligible===true||entry.state?.lastRun?.rewardEligible===true))return day;
   }
   return undefined;
 }
 const dailyEntry=(p,at=now())=>pyramidDailyEntry(p,at,"doubles",legacyDoublesDay(p));
 const restore=room=>armBattleBreakdown(armQuads(Battle.fromJSON(clone(room.battleData))),{restore:true});
 const saveBattle=(room,b)=>{room.battleData=JSON.parse(JSON.stringify(b.toJSON()));};
 const isMember=(room,name,p)=>!!room&&members(room).includes(name)&&(!accountMode||room.identities?.[name]===identity(p||readAccount(name)));
 const eligible=p=>p&&identity(p)&&pyramidUnlocked(p)&&!p.simulated;
 const requireFriends=(p,other)=>{
  if(!eligible(p)||!eligible(other)||other.name===p.name||!p.friends?.includes(other.name)||!other.friends?.includes(p.name))
    throw Error("Both trainers must be accepted friends with Battle Pyramid unlocked.");
 };
 function virtualPlayer(name,entry){
   const actual=accountMode&&entry.accountCommitted?readAccount(name):null;
   if(accountMode&&entry.accountCommitted&&identity(actual)!==entry.identity)throw Error("A participant account is no longer available.");
   return {name,simulated:!actual,tower:{pyramid:entry.state,bp:actual?.tower?.bp||0,daily:clone(actual?.tower?.daily)},pyramidPrivate:entry.private,
      ...(actual?{actual,accountBaseline:clone(entry.state)}:{})};
 }
 function updateEntry(entry,p){
   entry.state=p.tower.pyramid;entry.run=entry.state.run;entry.private=p.pyramidPrivate;
   if(p.actual){mergeCoopAccounting(p.actual,p.accountBaseline,entry.state,p);writeAccount(p.actual);}
 }
 function ownAction(room,name,body,{common=false}={}){
   const entry=room.rosters[name],p=virtualPlayer(name,entry),run=entry.run;
   const seed=entry.private.seed;
   if(!common&&name===room.guest)entry.private.seed=(seed^0x9f3878ab)>>>0;
   pyramidAction(p,{...body,id:run.id,revision:run.revision,expeditionVersion:1},now());
   if(p.actual&&body.action==="nickname"){
     const family=pyramidRoster(run).find(m=>m.id===body.targetId)?.masterySpecies;
     const current=p.actual.tower.pyramid.collection?.[family];
     if(current){const nick=entry.state.collection?.[family]?.nickname;if(nick)current.nickname=nick;else delete current.nickname;}
   }
   if(p.pyramidPrivate)p.pyramidPrivate.seed=seed;
   updateEntry(entry,p);
 }
 function ownStarter(p,room,body){
  // Run the existing validation and loadout builder on a throwaway player.
  // Solo runs, daily entry, wallet, mastery and every real save stay untouched.
  const copy=clone(p);
  copy.simulated=true;copy.encounter=null;copy.gymRun=null;copy.leagueRun=null;
  if(copy.tournament)copy.tournament.run=null;
  copy.tower??={};copy.tower.pyramid??={};copy.tower.pyramid.run=null;
  const run=startPyramid(copy,{collectionSpecies:body.species,starterChoices:body.choices||{},rewardDraft:1,expeditionVersion:1,lootVersion:1,ascensionVersion:1,ascension:0,startingLoadoutVersion:PYRAMID_STARTING_LOADOUT_VERSION},room.seed,now(),{mode:"doubles",legacyDoublesDay:legacyDoublesDay(p)});
  run.coopMode=1;run.rewardEligible=false; // disposable personal state; never reserve or pay actual BP.
  const state=copy.tower.pyramid;
  const previous=accountMode?p.tower?.pyramid?.coopRecords:null;
  run.previousBest=previous?.best||0;
  return {identity:identity(p),run,state:{run,collection:state.collection,best:previous?.best||0,bestAct:previous?.bestAct||0,champions:previous?.champions||[],symbols:{},relicJournal:state.relicJournal,relicQualifiedClimbs:state.relicQualifiedClimbs},private:copy.pyramidPrivate};
 }
 function routeChoices(room){return room.rosters[room.host]?.run?.nodes||[];}
 function buildBattle(room,nodeId){
  const setups=members(room).map((name,i)=>{
    const entry=room.rosters[name],p=virtualPlayer(name,entry);
    // The common map was generated first with the shared seed. Give the
    // second foe its own deterministic stream instead of cloning one foe.
    const seed=p.pyramidPrivate.seed;
    if(i===1)p.pyramidPrivate.seed=(seed^0x9f3878ab)>>>0;
    const setup=pyramidBattleSetup(p,entry.run,nodeId,room.leads?.[name]||entry.run.team[0]?.id,now());
    p.pyramidPrivate.seed=seed;updateEntry(entry,p);return setup;
  });
  room.nodeId=nodeId;room.proposals={};room.nextProposals={};room.leads={};room.ready={};room.battleData=null;
  if(!setups[0]&&!setups[1]){room.phase="reward";return;}
  if(!setups[0]||!setups[1])throw Error("Shared route is out of sync.");
  const trainer=(setup,index)=>({name:`${setup.trainer.name} (${index+1})`,ai:setup.ai,team:setup.opponentTeam});
  const b=createQuadsBattle([{name:room.host,team:setups[0].playerTeam},trainer(setups[0],0),{name:room.guest,team:setups[1].playerTeam},trainer(setups[1],1)],{hpUnit:"hp",trackSuccessfulMoves:true,pve:true,seed:[room.seed&65535,room.seed>>>16,(room.seed^0x8ace^room.floor)&65535,room.seed>>>16^0x273c]});
  try{applyPyramidConditions(b,room.rosters[room.host].run,"p1");applyPyramidConditions(b,room.rosters[room.guest].run,"p3");advanceQuadsAI(b);saveBattle(room,b);room.phase="battle";room.nodeId=nodeId;}
  finally{b.destroy();}
 }
 function settleSharedBattle(room,b){
  const won=winnerSeats(b).includes("p1");
  for(const [index,name] of members(room).entries()){
    const entry=room.rosters[name],p=virtualPlayer(name,entry);
    const seed=p.pyramidPrivate.seed;
    if(index)p.pyramidPrivate.seed=(seed^0x9f3878ab)>>>0;
    if(!settlePyramidBattle(p,{battle:b},now(),{side:index?"p3":"p1",foeSide:index?"p4":"p2",sharedWin:won}))throw Error("Shared battle settlement failed.");
    if(p.pyramidPrivate)p.pyramidPrivate.seed=seed;updateEntry(entry,p);
  }
  room.phase=won?"reward":"result";room.won=won;room.ready={};
 }
 const pending=run=>!!(run.reward?.draftOffers?.length||run.reward?.draftPending||run.reward?.relicOffers?.length||run.reward?.evolutionMoveOffers?.some(o=>o.moves?.length)||(run.reward?.daycare&&!run.reward.daycare.claimed&&!run.reward.daycare.skipped));
 function advanceFloor(room){
  const nextProposals=room.nextProposals||{},leads=room.leads||{};
  for(const name of members(room))ownAction(room,name,{action:"descend"},{common:true});
  room.battleData=null;room.ready={};room.proposals={};room.nextProposals={};room.leads={};
  const hosts=room.rosters[room.host],guest=room.rosters[room.guest];
  if(!hosts.run&&!guest.run){room.phase="result";room.won=true;return;}
  if(hosts.run?.floor!==guest.run?.floor||hosts.run?.phase!==guest.run?.phase)throw Error("Shared floor is out of sync.");
  room.floor=hosts.run.floor;room.phase=hosts.run.phase==="boon"?"setup":"route";
  if(room.phase==="route"){
    room.proposals=nextProposals;room.leads=leads;
    const nodeId=nextProposals[room.host];
    if(nodeId&&members(room).every(n=>nextProposals[n]===nodeId)&&(!accountMode||members(room).every(n=>canEnter(readAccount(n))&&!room.paused?.[n])))buildBattle(room,nodeId);
  }
 }
 function commitEntry(room){
   if(!accountMode||room.committedAt)return;
   const [a,b]=members(room).map(readAccount);
   requireFriends(a,b);
   if(identity(a)!==room.identities[a.name]||identity(b)!==room.identities[b.name])throw Error("Trainer identity changed.");
   const at=now();
   if(room.seedPolicyVersion===1&&room.seedDay!==gameDay(at))throw Error("The daily Doubles seed changed. Cancel this unstarted invitation and create a new one.");
   const days=new Map([a,b].map(p=>[p.name,dailyEntry(p,at)]));
   if(room.seedPolicyVersion===1&&room.seedKind!==([...days.values()].some(day=>day.eligible)?"daily":"repeat"))throw Error("Doubles daily eligibility changed. Cancel this unstarted invitation and create a new one.");
   for(const p of [a,b]){
     if(!canEnter(p))throw Error("Finish or pause your other active battle first.");
     const entry=room.rosters[p.name],day=days.get(p.name);
     if(day.eligible&&p.tickets<1)throw Error(p.name+" needs 1 ticket for today's first Doubles climb.");
     if(day.eligible){const problem=pyramidRankedStarterProblem(entry.run.team);if(problem)throw Error(problem);}
   }
   for(const p of [a,b]){
     p.tower??={};p.tower.pyramid??={best:0,bestAct:0,champions:[],symbols:{},run:null};
     if(!Number.isSafeInteger(p.tower.pyramid.relicQualifiedClimbs))p.tower.pyramid.relicQualifiedClimbs=Math.max(0,...Object.values(p.tower.pyramid.collection||{}).map(row=>Math.max(0,Math.min(Number.MAX_SAFE_INTEGER,Math.floor(Number(row.runs)||0)))));
     const entry=room.rosters[p.name],day=days.get(p.name);
     if(day.eligible){p.tickets--;markPyramidDailyEntry(p,"doubles",at,legacyDoublesDay(p));}
     entry.accountCommitted=true;entry.run.coopMode=1;entry.run.entryDay=day.day;entry.run.rewardEligible=day.eligible;
     entry.run.startedAt=at;entry.run.previousBest=p.tower.pyramid.coopRecords?.best||0;
     writeAccount(p);
   }
   room.committedAt=at;
 }
 function endClimb(room,reason){
   if(room.committedAt){
     if(room.phase==="battle"&&room.battleData){
       const b=restore(room);
       try{for(const name of members(room))syncPyramidConditions(room.rosters[name].run,b,sideOf(room,name));}finally{b.destroy();}
     }
     for(const name of members(room)){
       const entry=room.rosters[name];if(!entry.run)continue;
       if(accountMode&&identity(readAccount(name))!==entry.identity){entry.run=null;entry.state.run=null;entry.private=null;continue;}
       const p=virtualPlayer(name,entry);
       abandonPyramid(p,now());
       updateEntry(entry,p);
     }
     room.phase="result";room.won=false;room.battleData=null;room.endReason=reason;
   }else room.phase="cancelled";
 }
 function publicView(room,name){
  if(!isMember(room,name))return null;
  const self=room.rosters[name],partner=members(room).find(n=>n!==name);
  const run=self?.run;
  const result={...(room.seedPolicyVersion===1?{dailySeed:{day:room.seedDay,kind:room.seedKind,mode:"doubles"}}:{}),id:room.id,phase:room.phase,revision:room.revision,host:room.host,guest:room.guest,partner,floor:room.floor||1,won:room.won,accountMode,committed:!!room.committedAt,rewardEligible:run?.rewardEligible??self?.state?.lastRun?.rewardEligible,bpSecured:run?.bankedBP||0,bpAtRisk:run?.unbankedBP||0,paused:room.paused||{},endReason:room.endReason,
    rosters:members(room).map(n=>({name:n,ready:room.phase==="setup"?room.rosters[n]?.run?.phase==="route":!!room.ready?.[n],team:pyramidRoster(room.rosters[n]?.run).map(m=>({species:m.species,name:m.name,level:m.level}))})),
    ownTeam:pyramidRoster(run).map(starterView),personalRevision:run?.revision,personalRun:run?clone(run):null,boonOffers:run?.boonOffers||[],boons:run?.boons||[],boon:run?.boons?.at(-1)||null,
    reward:run?.reward||null,supplies:run?.supplies||{},money:run?.money||0,relics:run?.relics||[],lastRun:self?.state?.lastRun||null,
    route:room.phase==="route"?routeChoices(room).map(({id,label,kind,description})=>({id,label,kind,description})):[],
    proposals:room.phase==="route"?clone(room.proposals):room.phase==="reward"?clone(room.nextProposals||{}):{},walletBP:accountMode?(readAccount(name)?.tower?.bp||0):0,abandonVotes:room.abandonVotes||[],previewOnly:!production};
  if(room.battleData){
    const b=restore(room);
    try{
      result.battle={...quadsSnapshot(b,sideOf(room,name)),kind:"friend",coopMode:1,environment:PYRAMID_ENVIRONMENT,fixedMatchPacing:true,choiceVersion:b.rivalsQuads.commits};
    } finally {b.destroy();}
  }
  return result;
 }
 function action(p,body={}){
  if(accountMode){const actorId=identity(p);p=readAccount(p.name);if(identity(p)!==actorId||!eligible(p))throw Error("Trainer account is not available.");}
  const name=p.name;
  if(body.action==="invite"){
    const other=(accountMode?readAccount:load)(String(body.friend||""));
    requireFriends(p,other);
    const existing=current(p);
    if(existing&&live(existing)){
      if(existing.host===name&&existing.guest===other.name&&existing.phase==="invite")return publicView(existing,name);
      throw Error("Finish or close your other shared expedition first.");
    }
    if(current(other)&&live(current(other)))throw Error("That friend already has a shared expedition.");
    const at=now(),day=gameDay(at),ranked=accountMode&&(dailyEntry(p,at).eligible||dailyEntry(other,at).eligible);
    const room={id:randomUUID(),host:name,guest:other.name,phase:"invite",floor:1,ready:{},paused:{},identities:{[name]:identity(p),[other.name]:identity(other)},seed:(ranked?dailySeedGenerator(at):seedGenerator())>>>0,...(accountMode?{seedPolicyVersion:1,seedDay:day,seedKind:ranked?"daily":"repeat"}:{}),rosters:{},proposals:{},dismissed:[]};
    persist(room);return publicView(room,name);
  }
  const room=find(body.id);
  if(!isMember(room,name,p)||!live(room)||room.dismissed?.includes(name))throw Error("Shared expedition not available.");
  if(body.action==="close"){
    if(["battle","reward","route"].includes(room.phase)||room.floor>1&&room.phase==="setup")throw Error("Agree to abandon the climb first.");
    if(room.phase==="result"){
      if(!room.dismissed.includes(name))room.dismissed.push(name);
      if(room.dismissed.length===2)room.phase="closed";
    }else room.phase="cancelled";
    persist(room);return null;
  }
  if(body.action==="accept"){
    if(room.phase!=="invite"||name!==room.guest)throw Error("Only the invited trainer can accept.");
    const host=(accountMode?readAccount:load)(room.host);requireFriends(p,host);if(accountMode&&identity(host)!==room.identities[room.host])throw Error("Original inviting trainer is unavailable.");room.phase="setup";
  }else if(body.action==="roster"){
    if(room.phase!=="setup"||room.rosters[name]?.run?.boons?.length||room.floor!==1)throw Error("Your starters are locked.");
    room.rosters[name]=ownStarter(p,room,body);
  }else if(body.action==="boon"){
    const entry=room.rosters[name];
    if(room.phase!=="setup"||!entry||entry.run.phase!=="boon")throw Error("Choose your starters first.");
    ownAction(room,name,{action:"boon",boonId:body.boonId},{common:true});
    if(members(room).every(n=>room.rosters[n]?.run.phase==="route")){commitEntry(room);room.phase="route";}
  }else if(body.action==="route"){
    if(room.phase!=="route"||!routeChoices(room).some(n=>n.id===body.nodeId))throw Error("Choose an available shared room.");
    const chosen=room.rosters[name].run.team.find(m=>m.id===body.lead&&m.hp>0);
    if(body.lead!=null&&!chosen)throw Error("Choose a living partner from your own team.");
    room.leads??={};room.leads[name]=chosen?.id||room.rosters[name].run.team.find(m=>m.hp>0)?.id;
    room.proposals[name]=body.nodeId;
    if(members(room).every(n=>room.proposals[n]===body.nodeId)){
      if(accountMode&&members(room).some(n=>!canEnter(readAccount(n))||room.paused?.[n]))throw Error("Both trainers must return to the climb before entering a room.");
      buildBattle(room,body.nodeId);
    }
  }else if(body.action==="move"){
    if(room.phase!=="battle")throw Error("No active co-op battle.");
    if(accountMode&&(room.paused?.[name]||!canEnter(p)))throw Error("Resume the shared climb first.");
    const b=restore(room),side=sideOf(room,name);
    try{
      // Stable persisted round number, not a transient in-memory object ID.
      // The other human may submit in either order; the locked seat cannot
      // submit again, and an old round can never advance the next one.
      if(body.choiceVersion!==b.rivalsQuads.commits||b.ended||!b[side].pokemonLeft||b[side].choice?.actions?.length)
        throw Error("The battlefield changed or your choice is locked.");
      if(!validBattleChoice(body.choice,false)||!b[side].choose(body.choice))throw Error("Choose a legal action for your own battler.");
      playQuadsTurn(b);
      saveBattle(room,b);
      if(b.ended)settleSharedBattle(room,b);
    }finally{b.destroy();}
  }else if(body.action==="personal"){
    if(!["reward","route","setup"].includes(room.phase)||accountMode&&!room.committedAt)throw Error("No personal action is available.");
    const entry=room.rosters[name];
    if(!entry?.run||body.personalRevision!==entry.run.revision||room.ready[name])throw Error("Your reward changed or is locked.");
    const choice=body.choice||{};
    if(!["item","skipCatch","catch","recruit","draft","skipDraft","relic","skipRelic","daycare","skipDaycare","buy","learnEvolutionMove","skipEvolutionMove","evolve","roster","heldEquip","heldUnequip","heldTransfer","learnMemory","learn","loot","nickname"].includes(choice.action))throw Error("Choose an available personal action.");
    if(choice.action==="recruit"&&choice.targetId==null&&pyramidRoster(entry.run).length>=3)throw Error("Replace a personal team member.");
    if(room.phase!=="reward"&&!["item","roster","heldEquip","heldUnequip","heldTransfer","nickname"].includes(choice.action))throw Error("Choose a reward after clearing the floor.");
    // A changed lead/roster or item during route invalidates that trainer's previous path consent.
    if(room.phase==="route"){delete room.proposals[name];if(room.leads)delete room.leads[name];}
    ownAction(room,name,choice);
   }else if(body.action==="ready"){
    if(room.phase!=="reward")throw Error("No reward to finish.");
    const entry=room.rosters[name],run=entry.run;
    if(body.personalRevision!==run.revision)throw Error("Your reward changed.");
    if(pending(run))throw Error("Resolve or explicitly skip your offers first.");
    if(room.floor<30&&!pyramidLineupReady(run))throw Error("Choose healthy Pokémon or revive one before ascending.");
    if(body.nodeId!=null){
      if(!pyramidNextFloorNodes(run).some(n=>n.id===body.nodeId))throw Error("Choose a connected next floor.");
      if(body.lead!=null&&!run.team.some(m=>m.id===body.lead&&m.hp>0))throw Error("Choose your own living lead.");
      room.nextProposals??={};room.nextProposals[name]=body.nodeId;
      room.leads??={};room.leads[name]=body.lead||run.team.find(m=>m.hp>0)?.id;
    }
    room.ready[name]=true;
    if(members(room).every(n=>room.ready[n]))advanceFloor(room);
   }else if(body.action==="abandon"){
    if(!["battle","reward","route","setup"].includes(room.phase))throw Error("No active climb to abandon.");
    room.abandonVotes??=[];
    if(!room.abandonVotes.includes(name))room.abandonVotes.push(name);
    if(room.abandonVotes.length===2)endClimb(room,"abandoned");
  }else if(body.action==="quit"){
    if(!room.committedAt||room.phase==="result")throw Error("No active shared expedition.");
    if(body.confirm!==true)throw Error("Confirm that the shared climb will end for both trainers.");
    endClimb(room,"quit");
   }else if(body.action==="pause"||body.action==="resume"){
    if(!accountMode)throw Error("Account preview is disabled.");
    if(body.action==="resume"&&!canEnter(p))throw Error("Finish or pause your current battle first.");
    room.paused??={};room.paused[name]=body.action==="pause";
   }else throw Error("Unknown shared expedition action.");
  persist(room);
  return publicView(room,name);
 }
 return {
   get(p){const room=current(p);return room?.dismissed?.includes(p.name)?null:publicView(room,p.name);},
   action(p,body){
     db.exec("BEGIN IMMEDIATE");
     try{const result=action(p,body);db.exec("COMMIT");return result;}
     catch(e){db.exec("ROLLBACK");throw e;}
   },
   forget(p){
      if(!accountMode)return;
      const room=current(p);if(!room||room.phase==="result")return;
      endClimb(room,"accountDeleted");room.dismissed.push(p.name);persist(room);
   },
   status(p){
      if(accountMode){const m=membership(p);return m?{id:m.room_id,phase:m.phase,floor:m.floor,partner:m.partner,incoming:!!m.incoming}:null;}
      const r=current(p);if(!r)return null;
      return {id:r.id,phase:r.phase,floor:r.floor||1,partner:members(r).find(n=>n!==p.name),incoming:r.phase==="invite"&&r.guest===p.name};
   },
   entry(p){const {run,...access}=pyramidAccess(p,now(),{mode:"doubles",legacyDoublesDay:legacyDoublesDay(p)});return {...access,ascensionVersion:undefined};},
   legacyDoublesDay,
   activeBattle(p){const m=membership(p);return !!(m?.phase==="battle"&&!m.paused);},
   collection(p){return pyramidCollectionView(p).map(({species,startingMoves,startingLoadout})=>({species,startingMoves:startingLoadout||startingMoves}));},
 };
}
