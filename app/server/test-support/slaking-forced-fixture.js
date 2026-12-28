export function forcedSeed(p,i){
 const own=["Magikarp","Caterpie","Slaking","Snorlax","Pikachu","Shuckle","Eevee"],opp=["Garchomp","Gengar","Shuckle","Snorlax","Pikachu","Eevee","Oddish"];
 p.party.forEach((c,j)=>{
 const species=(i===0?own:opp)[j];
 Object.assign(c,{species,nickname:null,level:50,abilitySlot:0,heldItem:i!==0&&j===0?"choiceband":null,moveIds:species==="Slaking"?["scratch","yawn","encore","slackoff"]:i!==0&&j===0?["earthquake"]:["protect"],
 ivs:Object.fromEntries(["hp","atk","def","spa","spd","spe"].map(k=>[k,i===0&&j<2?0:31])),
 evs:{hp:0,atk:252,def:0,spa:0,spd:4,spe:252},nature:"Adamant"});
 if(i===0&&j<2)c.moveIds=["splash"];
 });
 p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.regionsOpen=["johto","hoenn","sinnoh"];p.trainerBattles={rival:{done:[]}};p.trainerBattles.rival.done=["champion","champion-johto","champion-hoenn","champion-sinnoh"];
}
