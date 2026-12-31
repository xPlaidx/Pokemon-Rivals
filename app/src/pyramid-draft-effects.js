import {Dex} from "@pkmn/sim";
import {ITEMS} from "../shared/items.js";
import {catalog} from "../shared/game-data.js";
import {battleMoveStats} from "./battle-move-stats.js";

// Match the Generation IV battle simulator. The regular Bag catalog still
// includes some older generation effect text (e.g. type-boosting held items).
const gen4=Dex.forGen(4);
const relic=(run,id)=>run?.relics?.some(r=>r.id===id);
const supplyEffect=(item,run)=>{
 switch(item){
  case "greatBall":return "Higher capture chance than a Poké Ball.";
  case "ultraBall":return "Higher capture chance than a Great Ball.";
  case "superpotion":return "Restores at least 50 HP or 50% max HP, whichever is greater.";
  case "hyperpotion":return "Restores at least 120 HP or 75% max HP, whichever is greater.";
  case "maxpotion":return "Fully restores HP.";
  case "maxether":return "Fully restores PP on one move.";
  case "ball":return "Attempt to recruit a defeated wild Pokémon.";
  case "potion":return "Restores at least 20 HP or "+(relic(run,"relic-medicBadge")?"40":"30")+"% of max HP, whichever is greater.";
  case "ether":return "Restores up to "+(relic(run,"relic-reserveCapsule")?15:10)+" PP to one move.";
  case "revive":return "Revives a fainted Pokémon with "+(relic(run,"relic-firstAidBadge")?"75":"50")+"% of max HP.";
  case "antidote":return "Cures any status condition."+ (relic(run,"relic-purifyCharm")?" Also restores 10% max HP.":"");
  case "evolutionToken":return "Enables an eligible shard-based evolution during this climb.";
  case "natureMint":return "Choose a different nature for a run Pokémon.";
  case "abilityPill":return "Choose a different legal normal ability for a run Pokémon.";
  default:return null;
 }
};
export function draftRewardEffect(offer,run){
 if(!offer)return "";
 if(offer.kind==="held"){const item=gen4.items.get(offer.item);return item.exists&&item.shortDesc||ITEMS[offer.item]?.text||offer.description;}
 if(offer.kind==="move"){const move=gen4.moves.get(offer.move);return move.exists&&move.shortDesc||offer.description;}
 if(offer.kind==="supply")return supplyEffect(offer.item,run)||offer.description||ITEMS[offer.item]?.text;
 return offer.description;
}
export function draftMoveFacts(id){
 const move=catalog.moves[id];
 if(!move)return null;
 const stats=battleMoveStats(move);
 return {...stats,type:move.type,category:move.category,pp:move.pp};
}
