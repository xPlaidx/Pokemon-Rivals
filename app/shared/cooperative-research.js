import {gameWeek} from "./reset-clock.js";
const tiers=[
 {id:"standard",label:"Standard",weight:50,rp:[100,250,400]},
 {id:"advanced",label:"Advanced",weight:35,rp:[150,350,600]},
 {id:"master",label:"Master",weight:15,rp:[250,450,800]},
];
const objectives=[
 {id:"catch",label:"Wildlife survey",art:"Pidgey",tag:"Fieldwork",unit:"catches",singular:"catch",perMember:[30,45,60],task:n=>`Catch ${n} wild Pokémon together.`,note:"Wild and idle catches count automatically."},
 {id:"water",label:"Water fieldwork",art:"Lapras",tag:"Water",unit:"catches",singular:"catch",perMember:[30,45,60],task:n=>`Catch ${n} Water-type Pokémon together.`,note:"Wild and idle catches count automatically."},
 {id:"grass",label:"Grass survey",art:"Sceptile",tag:"Grass",unit:"catches",singular:"catch",perMember:[30,45,60],task:n=>`Catch ${n} Grass-type Pokémon together.`,note:"Wild and idle catches count automatically."},
 {id:"electric",label:"Electric discoveries",art:"Ampharos",tag:"Electric",unit:"catches",singular:"catch",perMember:[30,45,60],task:n=>`Catch ${n} Electric-type Pokémon together.`,note:"Wild and idle catches count automatically."},
 {id:"frontier",label:"Frontier circuit",icon:"battle",tag:"Frontier",unit:"wins",singular:"win",perMember:[8,12,20],task:n=>`Win ${n} Battle Frontier matches together.`,note:"Completed Frontier wins count automatically."},
 {id:"idle",label:"Expedition survey",icon:"explore",tag:"Fieldwork",unit:"trips",singular:"trip",perMember:[4,6,8],task:n=>`Complete ${n} idle expeditions together.`,note:"Completed idle expeditions count automatically."}
];
const rewardPools={
 standard:[
  [{great:5},{ultra:3},{items:{hyperpotion:3}}],
  [{items:{rarecandy:2}},{egg:"uncommon"},{ultra:5}],
  [{tickets:1},{items:{rarecandy:4}},{egg:"uncommon",ultra:3}]
 ],
 advanced:[
  [{ultra:8},{great:12},{items:{maxrevive:2}}],
  [{items:{rarecandy:3}},{egg:"uncommon",ultra:4},{items:{rarecandy:2,hyperpotion:4}}],
  [{tickets:2},{items:{rarecandy:7}},{egg:"rare"}]
 ],
 master:[
  [{ultra:10},{items:{maxrevive:4}},{great:15,ultra:4}],
  [{items:{rarecandy:5}},{egg:"rare"},{items:{rarecandy:3,maxrevive:3}}],
  [{items:{bottlecap:1}},{items:{abilitypill:1}},{items:{naturemint:1}},{tickets:2,items:{rarecandy:5}}]
 ]
};
function seeded(key){
 let h=2166136261;for(let i=0;i<key.length;i++){h=Math.imul(h^key.charCodeAt(i),16777619)}
 return ()=>{h|=0;h=h+0x6D2B79F5|0;let t=Math.imul(h^h>>>15,1|h);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296};
}
const pick=(rand,list)=>list[Math.floor(rand()*list.length)];
export function rollResearchWeek({group="fieldwork-crew",week=gameWeek(),enrolled=3,available=objectives.map(o=>o.id)}={}){
 const rand=seeded(`rivals-coop-v1:${group}:${week}`);
 let chance=rand()*100, idx=0;
 for(let i=0;i<tiers.length;i++){chance-=tiers[i].weight;if(chance<0){idx=i;break;}}
 const tier=tiers[idx], objective=pick(rand,objectives.filter(o=>available.includes(o.id)));
 const goal=objective.perMember[idx]*enrolled, need=Math.ceil(goal*.10);
 const milestones=[1/3,2/3,1].map((fraction,i)=>({
  target:Math.ceil(goal*fraction),
  title:["First milestone","Field report","Research complete"][i],
  reward:{research:tier.rp[i],...pick(rand,rewardPools[tier.id][i])}
 }));
 return {week,tier:{id:tier.id,label:tier.label},objective:{...objective,task:objective.task(goal)},goal,need,milestones};
}

// Counters are persisted atomically with the gameplay itself, never accepted from
// the API body. Source event timestamps are used for delayed idle settlement.
export const shiftWeek=(week,days)=>new Date(Date.parse(week+"T00:00:00Z")+days*86400000).toISOString().slice(0,10);
export const coopCounter=(p,week,key)=> Math.max(0,Number.isSafeInteger(p?.cooperativeResearch?.[week]?.[key])?p.cooperativeResearch[week][key]:0);
export function noteCoopCounter(p,key,n=1,at=Date.now()){
 if(p.simulated || !objectives.some(o=>o.id===key) || !Number.isSafeInteger(n)|| n<1 || !Number.isFinite(at))return;
 const week=gameWeek(at);p.cooperativeResearch??={};
 const row=p.cooperativeResearch[week]??={};
 row[key]=Math.min(Number.MAX_SAFE_INTEGER,coopCounter(p,week,key)+n);
 // A midweek member's personal qualification starts at actual enrollment, not
 // at the beginning of the counter week. Source timestamps (including idle
 // catches settled later) must be at/after their enrollment.
 for(const joined of [p.cooperativeResearchJoin,...Object.values(p.cooperativeResearchJoinHistory||{})]){
  if(joined?.week!==week||!(at>=joined.at)||!Number.isFinite(joined.at)||(joined.until!=null&&at>=joined.until))continue;
  const counts=joined.counters??={};
  counts[key]=Math.min(Number.MAX_SAFE_INTEGER,(Number.isSafeInteger(counts[key])?counts[key]:0)+n);
 }
 const keep=Object.keys(p.cooperativeResearch).sort().slice(-3);
 for(const old of Object.keys(p.cooperativeResearch))if(!keep.includes(old))delete p.cooperativeResearch[old];
}
export function noteCoopCatch(p,types,at){
 noteCoopCounter(p,"catch",1,at);
 for(const type of new Set(types||[]))noteCoopCounter(p,String(type).toLowerCase(),1,at);
}
