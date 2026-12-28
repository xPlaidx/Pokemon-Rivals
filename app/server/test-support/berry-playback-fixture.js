import { Battle } from "@pkmn/sim";
import { snapshot } from "../../shared/battle.js";
import { spectatorBattle } from "../../shared/spectator-battle.js";
import { createFfaBattle, ffaSnapshot, foeTargets, commitFfa } from "../../shared/ffa.js";
import { createQuadsBattle, quadsSnapshot, targetsFor } from "../../shared/quads.js";

const mon = (species, moves, item) => ({species, name:species, rivalsId:species, level:50, moves, ...(item?{item}:{})});
export function berryPlaybackFixture(format="singles", viewer="p1", item="Sitrus Berry", kind="practice", multiHit=false) {
  const attacker = multiHit ? mon("Persian",["furyswipes"]) : mon("Pikachu",["thunderbolt"]);
  const target = mon(item==="Wacan Berry"?"Gyarados":"Snorlax",["splash"],item);
  const splash = mon("Magikarp",["splash"]), other = mon("Feebas",["splash"]);
  let battle, view, turn;
  const seed=multiHit?[1,2,3,1]:[3,14,15,92];
  if(format==="ffa"){
    battle=createFfaBattle([{name:"A",team:[attacker]},{name:"B",team:[target]},{name:"C",team:[splash]}],{seed});
    view=()=>ffaSnapshot(battle,viewer);
    turn=()=>{battle.p1.choose("move 1 "+foeTargets(battle,"p1").find(x=>x.side==="p2").loc);battle.p2.choose("move 1");battle.p3.choose("move 1");commitFfa(battle);};
  }else if(format==="quads"){
    battle=createQuadsBattle([{name:"A",team:[attacker]},{name:"B",team:[target]},{name:"C",team:[splash]},{name:"D",team:[other]}],{seed});
    view=()=>quadsSnapshot(battle,viewer);
    turn=()=>{battle.p1.choose("move 1 "+targetsFor(battle,"p1").foes.find(x=>x.side==="p2").loc);for(const side of ["p2","p3","p4"])battle[side].choose("move 1");battle.commitChoices();};
  }else{
    const doubles=format==="doubles";
    battle=new Battle({formatid:doubles?"gen4doublescustomgame":"gen4customgame",seed});
    battle.setPlayer("p1",{name:"A",team:doubles?[attacker,splash]:[attacker]});
    battle.setPlayer("p2",{name:"B",team:doubles?[target,other]:[target]});
    view=()=>viewer==="spectator"?spectatorBattle(battle,["A","B"]).presentation:snapshot(battle,viewer);
    turn=()=>{battle.p1.choose(doubles?"move 1 1, move 1":"move 1");battle.p2.choose(doubles?"move 1, move 1":"move 1");battle.commitChoices();};
  }
  if(item!=="Wacan Berry") battle.p2.active[0].hp=Math.floor(battle.p2.active[0].maxhp*(multiHit?.52:.56));
  const initial=view(), last=initial.events.at(-1)?.id??-1;
  turn();
  const next=view(), rawLog=battle.log.slice();
  battle.destroy();
  const environment={background:"tall-grass"};
  return {initial:{...initial,kind,environment,events:[]},next:{...next,kind,environment,events:next.events.filter(e=>e.id>last)},rawLog};
}
