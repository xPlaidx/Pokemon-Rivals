import {readFile,writeFile} from 'node:fs/promises';
const h=JSON.parse(await readFile('shared/data/hoenn.json'));
const headers=await readFile('../../work/pokeemerald/src/data/trainers.h','utf8');
const blocks=new Map([...headers.matchAll(/\[TRAINER_(\w+)\]\s*=\s*\{([\s\S]*?)\n    \},/g)].map(m=>[m[1].toLowerCase(),m[2]]));
const id=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
function trainer(t,kind,constant=t.id){
 const body=blocks.get(constant.toLowerCase());if(!body)throw Error('Missing trainer '+constant);
 const pic=body.match(/trainerPic = TRAINER_PIC_(\w+)/)[1].toLowerCase();
 const items=[...(body.match(/\.items = \{([^}]*)\}/)?.[1] || '').matchAll(/ITEM_(\w+)/g)].map(m=>id(m[1])).filter(x=>x!=='none');
 return {...t,id:'hoenn-'+t.id,region:'hoenn',kind,pic:'hoenn_'+pic,sourcePic:pic,items,party:t.party.map(m=>({...m,...(m.moves?.length?{moveIds:m.moves.map(move => id(move) === 'faintattack' ? 'feintattack' : id(move))}:{}),...(m.item?{heldItem:id(m.item)}:{})}))};
}
const constants=['roxanne_1','brawly_1','wattson_1','flannery_1','norman_1','winona_1','tate_and_liza_1','juan_1'];
const gyms=h.gyms.map((g,i)=>({...trainer(g,'gym',constants[i]),id:g.id}));
const gymTrainers=Object.fromEntries(Object.entries(h.gymTrainers).map(([g,ts])=>[g,ts.map(t=>trainer(t,'gymtrainer'))]));
const stages=[['route_103','hoenn-route-103',0],['rustboro','hoenn-rustboro-city',0],['route_110','hoenn-route-110',2],['route_119','hoenn-route-119',5],['lilycove','hoenn-lilycove-city',6]];
const rivals=stages.map(([stage,area,minBadges],i)=>{
 const variants={};for(const starter of ['treecko','torchic','mudkip'])variants[starter]=trainer(h.rival.find(r=>r.id===`may_${stage}_${starter}`),'rival');
 return {...variants.treecko,id:`rival-hoenn-${i+1}`,area,minBadges,parties:Object.fromEntries(Object.entries(variants).map(([s,t])=>[s,t.party]))};
});
const wally=(key,area,minBadges)=>({...trainer(h.rival.find(r=>r.id===key),'rival'),area,minBadges});
const before=[rivals[0],rivals[1],wally('wally_mauville','hoenn-mauville-city',2),...rivals.slice(2),wally('wally_vr_1','hoenn-victory-road',8)];
const league=[...h.eliteFour.map(t=>trainer(t,'elite')),{...trainer(h.champion,'champion'),id:'champion-hoenn'}].map(t=>({...t,area:'hoenn-pokemon-league',minBadges:8}));
const steven={...trainer(h.steven,'rival'),area:'hoenn-meteor-falls',minBadges:8};
await writeFile('shared/data/hoenn-trainers.json',JSON.stringify({gyms,gymTrainers,rival:before,league,post:[steven]},null,2)+'\n');
