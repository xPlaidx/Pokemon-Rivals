import {randomUUID} from "node:crypto";
import {gameWeek,nextWeekReset} from "../shared/reset-clock.js";
import {rollResearchWeek,shiftWeek,coopCounter} from "../shared/cooperative-research.js";
import {grantRewards,shownRewards} from "../shared/rewards.js";
import {towerOpen} from "../shared/battle-tower.js";
import {areasOf,tablesFor} from "../shared/expeditions.js";
import {areaUnlocked,unlockedMethods} from "../shared/trainer-progress.js";
import {speciesData} from "../shared/game-data.js";

const MAX=4, MIN=3, INVITE_MS=7*86400000;
const colors=["#9deaf2","#a5c4ff","#92d6b5","#e7b9f7"];
const bad=(message)=>{throw Error(message)};
function available(p){
 const result=new Set(["catch","idle"]);
 if(towerOpen(p))result.add("frontier");
 for(const region of ["kanto","johto","hoenn","sinnoh"]){
  for(const area of areasOf(region)){
   if(!areaUnlocked(p,area))continue;
   for(const method of unlockedMethods(area,p))for(const table of tablesFor(area.id,method,undefined,p))for(const slot of table.slots){
    for(const type of speciesData(slot.species)?.types||[])if(["Water","Grass","Electric"].includes(type))result.add(type.toLowerCase());
   }
   if(result.has("water")&&result.has("grass")&&result.has("electric"))return [...result];
  }
 }
 return [...result];
}
export function createCooperativeResearchStore(db,{readProfile,saveProfile,now=Date.now}){
 db.exec(`
 CREATE TABLE IF NOT EXISTS coop_groups(id TEXT PRIMARY KEY,name TEXT NOT NULL,leader TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS coop_memberships(id TEXT PRIMARY KEY,gid TEXT NOT NULL,trainer TEXT NOT NULL,start_week TEXT NOT NULL,end_week TEXT);
 CREATE INDEX IF NOT EXISTS coop_trainer ON coop_memberships(trainer,start_week,end_week);
 CREATE INDEX IF NOT EXISTS coop_group ON coop_memberships(gid,start_week,end_week);
 CREATE TABLE IF NOT EXISTS coop_optins(mid TEXT NOT NULL,week TEXT NOT NULL,enabled INTEGER NOT NULL,PRIMARY KEY(mid,week));
 CREATE TABLE IF NOT EXISTS coop_invites(gid TEXT NOT NULL,invitee TEXT NOT NULL,inviter TEXT NOT NULL,at INTEGER NOT NULL,PRIMARY KEY(gid,invitee));
 CREATE INDEX IF NOT EXISTS coop_invitee ON coop_invites(invitee);
 CREATE TABLE IF NOT EXISTS coop_weeks(gid TEXT NOT NULL,week TEXT NOT NULL,data TEXT NOT NULL,PRIMARY KEY(gid,week));
 CREATE TABLE IF NOT EXISTS coop_claims(gid TEXT NOT NULL,week TEXT NOT NULL,mid TEXT NOT NULL,target INTEGER NOT NULL,PRIMARY KEY(gid,week,mid,target));
 `);
 const get=(sql,...args)=>db.prepare(sql).get(...args), all=(sql,...args)=>db.prepare(sql).all(...args), run=(sql,...args)=>db.prepare(sql).run(...args);
 const weekNow=()=>gameWeek(now()), next=()=>shiftWeek(weekNow(),7), previous=()=>shiftWeek(weekNow(),-7);
 const membership=(trainer,week)=>get("SELECT * FROM coop_memberships WHERE trainer=? AND start_week<=? AND (end_week IS NULL OR end_week>?) ORDER BY start_week DESC LIMIT 1",trainer,week,week);
 const roster=(gid,week)=>all("SELECT * FROM coop_memberships WHERE gid=? AND start_week<=? AND (end_week IS NULL OR end_week>?) ORDER BY start_week,id",gid,week,week);
 const opted=(mid,week)=>!!(get("SELECT enabled FROM coop_optins WHERE mid=? AND week<=? ORDER BY week DESC LIMIT 1",mid,week)?.enabled??1);
 const group=gid=>get("SELECT * FROM coop_groups WHERE id=?",gid);
 const add=(gid,trainer,week)=>run("INSERT INTO coop_memberships(id,gid,trainer,start_week) VALUES(?,?,?,?)",randomUUID(),gid,trainer,week);
 const validInvites=gid=>all("SELECT * FROM coop_invites WHERE gid=? AND at>=? ORDER BY at",gid,now()-INVITE_MS);
 const profile=(trainer,p)=>trainer===p?.name?p:readProfile(trainer);
 const isFriend=(p,other)=>!!(p.friends?.includes(other)&&readProfile(other)?.friends?.includes(p.name));
 function leader(gid){
  const g=group(gid);if(!g)return null;
  const current=roster(gid,weekNow()), upcoming=roster(gid,next()), active=current.length?current:upcoming;
  const elected=active.find(m=>m.trainer===g.leader)||active[0];
  if(!elected)return null;
  if(elected.trainer!==g.leader){run("UPDATE coop_groups SET leader=? WHERE id=?",elected.trainer,gid);return {...g,leader:elected.trainer}}
  return g;
 }
 function snapshot(gid,week,p,create=false){
  const saved=get("SELECT data FROM coop_weeks WHERE gid=? AND week=?",gid,week);
  if(saved)return JSON.parse(saved.data);
  if(!create||week!==weekNow())return null;
  const enrolled=roster(gid,week).filter(m=>opted(m.id,week)&&profile(m.trainer,p));
  if(enrolled.length<MIN)return null;
  // Use objective access from actual game state when first opened/played this
  // week; once saved, immutable even if access, opt-in, or group roster changes.
  const pool=enrolled.map(m=>available(profile(m.trainer,p))).reduce((a,b)=>a.filter(x=>b.includes(x)));
  const roll=rollResearchWeek({group:gid,week,enrolled:enrolled.length,available:pool});
  const data={...roll,members:enrolled.map(m=>({id:m.id}))};
  run("INSERT OR IGNORE INTO coop_weeks VALUES(?,?,?)",gid,week,JSON.stringify(data));
  return JSON.parse(get("SELECT data FROM coop_weeks WHERE gid=? AND week=?",gid,week).data);
 }
 function sync(p){
  if(p?.simulated)return;
  const member=membership(p.name,weekNow());
  if(member)snapshot(member.gid,weekNow(),p,true);
 }
 function project(m,week,p,create=false){
  if(!m)return null;
  const s=snapshot(m.gid,week,p,create);
  if(!s?.members.some(x=>x.id===m.id))return null;
  const members=s.members.map((entry,i)=>{
   const active=get("SELECT trainer FROM coop_memberships WHERE id=?",entry.id);
   const q=active?profile(active.trainer,p):null,value=q?coopCounter(q,week,s.objective.id):(entry.departedValue||0);
   return {id:entry.id,name:active?.trainer||"Former trainer",avatar:q?.avatar||"red",value,color:colors[i],you:entry.id===m.id};
  });
  const total=members.reduce((n,x)=>n+x.value,0),mine=members.find(x=>x.you)?.value||0;
  const claims=new Set(all("SELECT target FROM coop_claims WHERE gid=? AND week=? AND mid=?",m.gid,week,m.id).map(x=>x.target));
  const {members:_raw,...roll}=s;
  return {...roll,members,total,mine,groupId:m.gid,milestones:s.milestones.map(x=>({...x,reward:shownRewards(p,x.reward),claimed:claims.has(x.target)}))};
 }
 function view(p){
  const current=weekNow(),following=next(),m=membership(p.name,current),upcoming=membership(p.name,following),own=m||upcoming;
  const g=own&&leader(own.gid);
  const incoming=all("SELECT * FROM coop_invites WHERE invitee=? AND at>=? ORDER BY at DESC",p.name,now()-INVITE_MS).flatMap(i=>{
   const from=group(i.gid);return from&&isFriend(p,i.inviter)?[{groupId:i.gid,name:from.name,inviter:i.inviter,avatar:readProfile(i.inviter)?.avatar||"red"}]:[];
  });
  const nextRoster=g?roster(g.id,following):[], currentRoster=g?roster(g.id,current):[];
  const joined=g?[...new Map([...currentRoster,...nextRoster].map(x=>[x.id,x])).values()].map(x=>({id:x.id,name:x.trainer,avatar:profile(x.trainer,p)?.avatar||"red",leader:g.leader===x.trainer,you:x.trainer===p.name,active:currentRoster.some(y=>y.id===x.id),next:nextRoster.some(y=>y.id===x.id)&&opted(x.id,following)})):[];
  const invites=g&&g.leader===p.name?validInvites(g.id).map(i=>({name:i.invitee,avatar:readProfile(i.invitee)?.avatar||"red"})):[];
  const candidates=g&&g.leader===p.name?(p.friends||[]).filter(x=>isFriend(p,x)&&!membership(x,current)&&!membership(x,following)&&!invites.some(i=>i.name===x)).map(name=>({name,avatar:readProfile(name)?.avatar||"red"})):[];
  return {week:current,resetAt:nextWeekReset(now()),group:g?{id:g.id,name:g.name,leader:g.leader,members:joined,capacity:MAX,nextSize:nextRoster.length,invites,candidates,canManage:g.leader===p.name,starts:own.start_week,leaving:!!m&&!upcoming,nextOptIn:!!upcoming&&opted(upcoming.id,following)}:null,incoming,project:project(m,current,p,true),previous:project(membership(p.name,previous()),previous(),p)};
 }
 function action(p,body={}){
  if(p.simulated)bad("Cooperative research requires an online trainer account.");
  const current=weekNow(),following=next();
  db.exec("BEGIN IMMEDIATE");
  let claimed=[];
  try{
   const m=membership(p.name,current), upcoming=membership(p.name,following),own=m||upcoming,g=own&&leader(own.gid);
   const needGroup=()=>{if(!g)bad("Join a group first.");return g};
   const needLeader=()=>{if(needGroup().leader!==p.name)bad("Only your group leader can manage invitations.");return g};
   const prune=()=>run("DELETE FROM coop_invites WHERE at<?",now()-INVITE_MS);
   switch(body.action){
    case "create":{
     if(own)bad("You already belong to a research group.");
     const name=typeof body.name==="string"?body.name.trim():"";if(!name||name.length>24||/[\u0000-\u001f\u007f]/.test(name))bad("Choose a group name of 1–24 characters.");
     const gid=randomUUID();run("INSERT INTO coop_groups VALUES(?,?,?)",gid,name,p.name);add(gid,p.name,following);
     run("DELETE FROM coop_invites WHERE invitee=?",p.name);break;
    }
    case "invite":{
     needLeader();prune();
     const name=body.name;if(typeof name!=="string"||name===p.name||!isFriend(p,name))bad("Invite an accepted friend.");
     if(membership(name,current)||membership(name,following))bad("That trainer already belongs to a research group.");
     if(get("SELECT 1 FROM coop_invites WHERE gid=? AND invitee=?",g.id,name))break;
     if(roster(g.id,following).length+validInvites(g.id).length>=MAX)bad("Your group's seats are already reserved.");
     run("INSERT INTO coop_invites VALUES(?,?,?,?)",g.id,name,p.name,now());break;
    }
    case "revoke":needLeader();run("DELETE FROM coop_invites WHERE gid=? AND invitee=?",g.id,body.name||"");break;
    case "decline":run("DELETE FROM coop_invites WHERE gid=? AND invitee=?",body.groupId||"",p.name);break;
    case "accept":{
     if(own)bad("Leave your current group first.");
     prune();const invite=get("SELECT * FROM coop_invites WHERE gid=? AND invitee=?",body.groupId||"",p.name);
     const invitedGroup=invite&&leader(invite.gid);
     if(!invite||!invitedGroup||!isFriend(p,invite.inviter))bad("That invitation is no longer available.");
     if(roster(invite.gid,following).length>=MAX)bad("That group is full.");
     add(invite.gid,p.name,following);run("DELETE FROM coop_invites WHERE invitee=?",p.name);break;
    }
    case "optIn":{
     needGroup();if(!upcoming||typeof body.enabled!=="boolean")bad("Your next-week membership is not active.");
     run("INSERT OR REPLACE INTO coop_optins VALUES(?,?,?)",upcoming.id,following,+body.enabled);break;
    }
    case "leave":{
     needGroup();if(!upcoming)break;
     // Pending joins can be withdrawn; active roster never changes midweek.
     run("UPDATE coop_memberships SET end_week=? WHERE id=?",following,upcoming.id);
     if(g.leader===p.name)run("DELETE FROM coop_invites WHERE gid=?",g.id);
     break;
    }
    case "stay":{
     needGroup();if(!m||upcoming)bad("You are not scheduled to leave.");
     if(roster(g.id,following).length+validInvites(g.id).length>=MAX)bad("The next week's group is full.");
     run("UPDATE coop_memberships SET end_week=NULL WHERE id=?",m.id);break;
    }
    case "claim":{
     const week=body.week;if(week!==current&&week!==previous())bad("Those weekly rewards have expired.");
     const member=membership(p.name,week);
     const pr=project(member,week,p,week===current);
     if(!pr||pr.mine<pr.need)bad("Your personal contribution is not yet eligible.");
     const s=snapshot(member.gid,week,p);
     for(const milestone of s.milestones){
      if(milestone.target>pr.total)continue;
      const receipt=run("INSERT OR IGNORE INTO coop_claims VALUES(?,?,?,?)",member.gid,week,member.id,milestone.target);
      if(receipt.changes)claimed.push(grantRewards(p,milestone.reward));
     }
     if(claimed.length)saveProfile(p);
     break;
    }
    default:bad("Choose a valid cooperative research action.");
   }
   const result=view(p);db.exec("COMMIT");return {view:result,claimed};
  }catch(error){db.exec("ROLLBACK");throw error}
 }
 function forget(name){
  // Preserve earned group progress while anonymizing the deleted account.
  const p=readProfile(name);
  for(const m of all("SELECT * FROM coop_memberships WHERE trainer=?",name)){
   for(const row of all("SELECT week,data FROM coop_weeks WHERE gid=? AND week>=?",m.gid,previous())){
    const snap=JSON.parse(row.data),entry=snap.members.find(x=>x.id===m.id);
    if(!entry)continue;
    entry.departedValue=coopCounter(p,row.week,snap.objective.id);delete entry.name;
    run("UPDATE coop_weeks SET data=? WHERE gid=? AND week=?",JSON.stringify(snap),m.gid,row.week);
   }
  }
  run("DELETE FROM coop_invites WHERE invitee=? OR inviter=?",name,name);
  run("DELETE FROM coop_optins WHERE mid IN (SELECT id FROM coop_memberships WHERE trainer=?)",name);
  run("DELETE FROM coop_claims WHERE mid IN (SELECT id FROM coop_memberships WHERE trainer=?)",name);
  run("DELETE FROM coop_memberships WHERE trainer=?",name);
  // Immutable snapshots keep their historical roster count; removed accounts
  // are anonymized by project(), and never re-inherit old rights on registration.
  for(const g of all("SELECT id FROM coop_groups WHERE leader=?",name))leader(g.id);
 }
 return {sync,view,action,forget};
}
