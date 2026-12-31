import {createRequire} from "node:module";
import {applyCustomSimItemsTo} from "../../shared/custom-sim-items.js";
import {snapshot,useBasePP} from "../../shared/battle.js";
import {spectatorBattle} from "../../shared/spectator-battle.js";
import {createFfaBattle,ffaSnapshot,foeTargets,commitFfa} from "../../shared/ffa.js";
import {createQuadsBattle,quadsSnapshot,targetsFor} from "../../shared/quads.js";

// The same two engine implementations used by server/index.js. Normal Wild,
// Trainer, Pyramid, Tower, Factory/Hall/Castle/Arcade, solo competition and
// conventional friend/spectator battles use Showdown; FFA/Quads use @pkmn/sim.
const {Battle,Dex}=createRequire(import.meta.url)("pokemon-showdown");
applyCustomSimItemsTo(Dex);
const config={
  "Sitrus Berry":{item:"Sitrus Berry",hp:.56},
  "Oran Berry":{item:"Oran Berry",hp:.51},
  "Fiwapa Berry":{item:"Fiwapa Berry",hp:.56},
  "Wacan Berry":{item:"Wacan Berry",target:"Gyarados"},
  "Lum Berry":{item:"Lum Berry",move:"thunderwave"},
  "Leftovers":{item:"Leftovers",hp:.6},
  "Shell Bell":{item:"Shell Bell",self:true,hp:.55},
  "Life Orb":{item:"Life Orb",self:true},
  "Black Sludge":{item:"Black Sludge"},
  "Sticky Barb":{item:"Sticky Barb",self:true,move:"thunderbolt"},
  "Focus Sash":{item:"Focus Sash",attacker:"Mewtwo",target:"Magikarp",move:"hyperbeam"},
  "Power Herb":{item:"Power Herb",attacker:"Bulbasaur",self:true,move:"solarbeam"},
  "White Herb":{item:"White Herb",move:"growl"},
  "Leppa Berry":{item:"Leppa Berry",self:true,pp:1},
  "Custap Berry":{item:"Custap Berry",self:true,hp:.2},
  "Liechi Berry":{item:"Liechi Berry",self:true,hp:.2},
  "Toxic Orb":{item:"Toxic Orb",self:true},
  "Flame Orb":{item:"Flame Orb",self:true},
  "Mental Herb":{item:"Mental Herb",move:"attract"},
  "Jaboca Berry":{item:"Jaboca Berry",move:"tackle"},
  "Choice Band":{item:"Choice Band",self:true,move:"tackle"},
};
const mon=(species,moves,item,gender)=>({species,name:species,rivalsId:species,level:50,moves,gender,...(item?{item}:{})});
export function heldItemDialogueFixture(format="singles",viewer="p1",item="Leftovers",kind="tower") {
  const c=config[item];if(!c)throw Error("Unknown item fixture: "+item);
  const attacker=mon(c.attacker||"Pikachu",[c.move||"thunderbolt"],c.self?c.item:null,"M"),target=mon(c.target||"Snorlax",["splash"],c.self?null:c.item,"F");
  const splash=mon("Feebas",["splash"],null,"M"),other=mon("Bidoof",["splash"],null,"F"),seed=[3,14,15,92];
  let b,view,turn;
  if(format==="ffa"){
    b=createFfaBattle([{name:"A",team:[attacker]},{name:"B",team:[target]},{name:"C",team:[splash]}],{seed});
    view=()=>ffaSnapshot(b,viewer);
    turn=()=>{b.p1.choose("move 1 "+(b.dex.moves.get(c.move||"thunderbolt").target==="normal"?foeTargets(b,"p1").find(v=>v.side==="p2").loc:""));b.p2.choose("move 1");b.p3.choose("move 1");commitFfa(b);};
  }else if(format==="quads"){
    b=createQuadsBattle([{name:"A",team:[attacker]},{name:"B",team:[target]},{name:"C",team:[splash]},{name:"D",team:[other]}],{seed});
    view=()=>quadsSnapshot(b,viewer);
    turn=()=>{b.p1.choose("move 1 "+(b.dex.moves.get(c.move||"thunderbolt").target==="normal"?targetsFor(b,"p1").foes.find(v=>v.side==="p2").loc:""));for(const side of ["p2","p3","p4"])b[side].choose("move 1");b.commitChoices();};
  }else{
    const doubles=format==="doubles";
    b=new Battle({formatid:doubles?"gen4doublescustomgame":"gen4customgame",seed});
    b.setPlayer("p1",{name:"A",team:doubles?[attacker,splash]:[attacker]});
    b.setPlayer("p2",{name:"B",team:doubles?[target,other]:[target]});
    view=()=>viewer==="spectator"?spectatorBattle(b,["A","B"]).presentation:snapshot(b,viewer);
    turn=()=>{b.p1.choose(doubles?"move 1"+(b.dex.moves.get(c.move||"thunderbolt").target==="normal"?" 1":"")+", move 1":"move 1");b.p2.choose(doubles?"move 1, move 1":"move 1");b.commitChoices();};
  }
  const holder=b[c.self?"p1":"p2"].active[0];
  if(c.hp)holder.hp=Math.floor(holder.maxhp*c.hp);
  useBasePP(b);
  if(c.pp){holder.moveSlots[0].pp=c.pp;if(b.requestState&&!b.ended)b.makeRequest(b.requestState);}
  const initial=view(),last=initial.events.at(-1)?.id??-1,start=b.log.length;
  turn();const next=view(),rawLog=b.log.slice(start);b.destroy();
  const extra={kind,environment:{background:"tall-grass"},...(kind==="tower"?{tower:{facility:"pyramid"}}:{})};
  return {initial:{...initial,...extra,events:[]},next:{...next,...extra,events:next.events.filter(e=>e.id>last)},rawLog,holder:c.self?"p1":"p2"};
}
