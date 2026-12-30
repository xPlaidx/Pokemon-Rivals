import { ordinaryFrontierBestInfo } from "./frontier-records.js";

export const FRONTIER_FRIEND_RANKINGS_VERSION=1;
export const FRIEND_RANK_FACILITIES=[
  {id:"tower",name:"Battle Tower",formats:["singles","doubles"],metric:"wins"},
  {id:"pyramid",name:"Battle Pyramid",formats:[],metric:"floors"},
  {id:"factory",name:"Battle Factory",formats:["singles","doubles"],metric:"wins"},
  {id:"hall",name:"Battle Hall",formats:["singles"],metric:"wins"},
  {id:"castle",name:"Battle Castle",formats:["singles","doubles"],metric:"wins"},
  {id:"arcade",name:"Battle Arcade",formats:["singles","doubles"],metric:"wins"},
];
export const friendRankBoard=(id,format="singles")=>id==="pyramid"?id:id+":"+format;
export function parseFriendRankBoard(board) {
  const [id,format,extra]=String(board||"").split(":");
  const facility=FRIEND_RANK_FACILITIES.find(f=>f.id===id);
  if(!facility||extra!==undefined||(facility.formats.length? !facility.formats.includes(format) : format!==undefined))return null;
  return {facility,format,board:friendRankBoard(id,format)};
}
function lifetimePyramidBest(p){
  const state=p.tower?.pyramid;
  const floor=n=>Number.isSafeInteger(n)&&n>0?Math.min(30,n):0;
  return Math.max(floor(state?.best),floor(state?.run?.cleared));
}

// Called with the authenticated trainer and currently accepted reciprocal
// friends only. Do not serialize the underlying profile or battle records.
export function frontierFriendRankRows(players,board,self){
  const parsed=parseFriendRankBoard(board);
  if(!parsed)throw Error("Unknown Frontier board.");
  const {facility,format}=parsed;
  const rows=players.map(p=>{
    const record=facility.id==="pyramid"?{score:lifetimePyramidBest(p),ceiling:0}:ordinaryFrontierBestInfo(p,facility.id,format);
    return {name:p.name,avatar:p.avatar,score:record.score,rank:null,you:p.name===self,...(record.ceiling?{incompleteHistory:true}:{})};
  }).sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name));
  let rank=0,lastScore=null;
  for(const [index,row] of rows.entries()){
    if(!row.score)continue;
    if(row.score!==lastScore){rank=index+1;lastScore=row.score;}
    row.rank=rank;
  }
  return rows;
}
