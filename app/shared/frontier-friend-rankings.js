import { ordinaryFrontierBestInfo, ordinaryFrontierCareerInfo } from "./frontier-records.js";

import {MAX_PYRAMID_ASCENSION,pyramidTrioKey} from "./pyramid-ascension.js";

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

// Extra boards are opt-in so installed clients retain the original response.
const HALL_RANK_TYPES=["Normal","Fire","Water","Electric","Grass","Ice","Fighting","Poison","Ground","Flying","Psychic","Bug","Rock","Ghost","Dragon","Dark","Steel"];
const rankInteger=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max?n:null;
function highestPyramidAscension(p){
  const state=p.tower?.pyramid;
  const values=Object.entries(state?.ascensions||{}).filter(([key,n])=>pyramidTrioKey(key.split("|"))===key&&rankInteger(n,MAX_PYRAMID_ASCENSION)!==null).map(([,n])=>n);
  // A0 is a real summit clear. Neither an unlocked A1 nor an active A1
  // expedition means A1 was cleared. Co-op does not write trio ascensions.
  return values.length?Math.max(...values):null;
}
function hallOrdinaryRanks(p){
  const h=p.tower?.hall,run=h?.run?.season?.ranked?null:h?.run;
  return HALL_RANK_TYPES.map(type=>Math.max(rankInteger(h?.bestTypeRanks?.[type],10)||0,rankInteger(run?.ranks?.[type],10)||0));
}
export function friendRankMetricBoards(players,board,self){
  const parsed=parseFriendRankBoard(board);
  if(!parsed)throw Error("Unknown Frontier board.");
  const {facility,format}=parsed;
  const pyramid=facility.id==="pyramid";
  const primary={id:pyramid?"floor":"streak",title:pyramid?"Highest floor cleared":"Best streak",metric:facility.metric,rows:frontierFriendRankRows(players,board,self)};
  const definitions=pyramid?[
    {id:"ascension",title:"Highest Ascension cleared",metric:"ascension",value:p=>({score:highestPyramidAscension(p)})}
  ]:[
    {id:"career",title:"Career wins",metric:"wins",value:p=>ordinaryFrontierCareerInfo(p,facility.id,format)},
    ...(facility.id==="hall"?[
      {id:"type-rank",title:"Highest type rank",metric:"ranks",value:p=>({score:Math.max(...hallOrdinaryRanks(p))})},
      {id:"types",title:"Types defeated",metric:"types",value:p=>({score:hallOrdinaryRanks(p).filter(n=>n>0).length})}
    ]:[])
  ];
  return [primary,...definitions.map(({value,...def})=>{
    const rows=players.map(p=>{
      const record=value(p);
      return {name:p.name,avatar:p.avatar,score:record.score,rank:null,you:p.name===self,...(record.incomplete?{incompleteHistory:true}:{})};
    }).sort((a,b)=>(b.score??-1)-(a.score??-1)||a.name.localeCompare(b.name));
    let rank=0,last=null;
    for(const [index,row] of rows.entries()){
      if(row.score==null||(!row.score&&def.metric!=="ascension"))continue;
      if(row.score!==last){rank=index+1;last=row.score;}
      row.rank=rank;
    }
    return {...def,rows};
  })];
}
