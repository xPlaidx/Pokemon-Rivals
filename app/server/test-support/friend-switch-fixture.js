export function switchSeed(p,i){
  if(i>1)return;
  const teams=i===0?["Exeggutor","Tyranitar","Drifblim","Pidgey","Eevee","Oddish","Bulbasaur"]:["Umbreon","Gliscor","Pikachu","Pidgey","Caterpie","Eevee","Oddish"];
  p.party.forEach((c,j)=>Object.assign(c,{species:teams[j],nickname:i===0?["Exeggutor","Tyranitar","Drifblim"][j]||null:null,level:50,nature:"Hardy",abilitySlot:0,heldItem:null,moveIds:i===0?(j===0?["psychic","synthesis"]:["protect","tackle"]):(j===0?["taunt","meanlook","tackle"]:["protect","tackle"]),ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31},evs:{hp:0,atk:0,def:0,spa:0,spd:0,spe:0}}));
}
export async function startSwitchRoom(fixture,format){
  const {ok,names}=fixture, capability={teamPreview:true,fullTeamRooms:true,rivalries:true};
  const r=await ok("battle-rooms",{format,...capability},0,201), path="battle-rooms/"+r.id;
  const roster=i=>Array.from({length:6},(_,j)=>names[i]+"-"+j),count=format==="singles"?3:format==="doubles"?4:6;
  await ok(path+"/preview",{roster:roster(0)},0);
  await ok(path+"/join",{seat:1,...capability},1);
  const ready=await ok(path+"/preview",{roster:roster(1)},1);
  for(let i=0;i<2;i++)await ok(path+"/ready",{team:roster(i).slice(0,count),source:"collection",revision:ready.lobby.revision},i);
  return {path:"rooms/"+r.id+"/move",id:r.id,view:async i=>(await ok("rooms",undefined,i)).find(room=>room.id===r.id).battle};
}

