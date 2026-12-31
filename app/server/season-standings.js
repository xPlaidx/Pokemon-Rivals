import {SEASONS,rankRows,seasonCrowns,seasonsEnabled} from "../shared/frontier-seasons.js";
import {gameDay} from "../shared/reset-clock.js";
const BOARDS=["featured","pyramid",...["tower","factory","castle","arcade"].flatMap(f=>[f+":singles",f+":doubles"]),"hall:singles"];
export function seasonStandings(db,players,now=Date.now()){
 const ended=SEASONS.filter(s=>s.end<=gameDay(now));
 if(!seasonsEnabled()||!ended.length)return {};
 const snapshots={};
 for(const s of ended){
  let stored=db.prepare("SELECT data FROM frontier_season_final WHERE id=?").get(s.id);
  if(!stored){
   const snapshot={boards:Object.fromEntries(BOARDS.map(b=>[b,rankRows(players,s.id,b)])),crowns:seasonCrowns(players,s.id,now)};
   db.prepare("INSERT OR IGNORE INTO frontier_season_final(id,data) VALUES(?,?)").run(s.id,JSON.stringify(snapshot));
   stored=db.prepare("SELECT data FROM frontier_season_final WHERE id=?").get(s.id);
  }
  snapshots[s.id]=JSON.parse(stored.data);
 }
 return snapshots;
}
export function annualFromFinal(snapshots,players){
 const points=new Map();
 for(const [id,snap] of Object.entries(snapshots)){
  const s=SEASONS.find(x=>x.id===id);
  if(!s||!snap.crowns.length)continue;
  for(const r of snap.boards.featured)if(r.rank<=3&&r.score>=s.targets[0]){
   const scores=points.get(r.name)||[];scores.push(4-r.rank);points.set(r.name,scores);
  }
 }
 const rows=[...points].map(([name,values])=>({name,avatar:players.find(p=>p.name===name)?.avatar||"red",score:values.sort((a,b)=>b-a).slice(0,8).reduce((a,b)=>a+b,0)})).sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name));
 return rows.map(r=>({...r,rank:rows.findIndex(x=>x.score===r.score)+1}));
}
