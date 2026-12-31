// Presentation derives from public battle context and does not change battle mechanics.
import { leagueStepsOf, trainerDef } from "../shared/trainers.js";
import { regionChampion } from "../shared/region-content.js";
import { COSMETICS } from "../shared/cosmetics.js";
import { areaFor } from "../shared/expeditions.js";
import { speciesData } from "../shared/game-data.js";

const REGION = { kanto:"Kanto", johto:"Johto", hoenn:"Hoenn", sinnoh:"Sinnoh" };
const ELITE_TYPES = { kanto:["Ice","Fighting","Ghost","Dragon"], johto:["Psychic","Poison","Fighting","Dark"],
  hoenn:["Dark","Ghost","Ice","Dragon"], sinnoh:["Bug","Ground","Fire","Psychic"] };
const BRAINS = {
  "Factory Head Thorton": "Thorton",
  "Hall Matron Argenta": "Argenta",
  "Salon Maiden Anabel": "Anabel",
  "Castle Valet Darach": "Darach",
  "Arcade Star Dahlia": "Dahlia",
};
// Real display time, never multiplied or divided by the battle-speed setting.
export const battleIntroDuration = cue => cue?.kind === "legendary" ? 3200 :
  cue?.kind === "champion" && cue.first ? 3500 : 3000;
const FRIEND_FORMAT = { doubles: "Doubles", ffa: "Triples", quads: "Quads" };
const STYLES = new Set(COSMETICS.styles.map(x=>x.id));
const BACKGROUNDS = new Set(COSMETICS.backgrounds.map(x=>x.id));
export function battleIntroPresentation(battle, friend = false, { player, self, friends = [], names = [] } = {}) {
  if (!battle || battle.ended || battle.turn !== 1 || battle.waiting) return null;
  const trainer = battle.trainer;
  if (friend) {
    const format = (FRIEND_FORMAT[battle.format] || "Singles") + (["singles","doubles"].includes(battle.format) && battle.selfBalls?.length === 6 && battle.opponentBalls?.length === 6 ? " 6v6" : "");
    const grouped = ["ffa","quads"].includes(battle.format);
    const roster = [...new Set([self?.name || battle.self?.trainer,
      ...(grouped ? [...names, ...(battle.seats || []).map(seat=>seat.trainer || seat.name), ...(battle.introTrainers || []).map(row=>row.name)] : [battle.opponent?.trainer]),
    ].filter(Boolean))].slice(0,4);
    const cards = roster.map(name => {
      const buddy = friends.find(f=>f.name===name);
      const info = name === self?.name ? self : (battle.introTrainers || []).find(row=>row.name===name) || buddy;
      const look = info?.look || info?.card?.look;
      return { name, avatar: info?.avatar, style: STYLES.has(look?.style) ? look.style : "classic",
        background: BACKGROUNDS.has(look?.background) ? look.background : "none" };
    });
    return { kind:"friend", label:`Friend battle · ${format}`, name:grouped ? "Trainer showdown" : battle.opponent?.trainer || "Trainer showdown", cards };
  }
  if (battle.kind === "wild") {
    if (!player?.encounter?.legendaryQuest || !battle.environment) return null;
    const sky = /water/i.test(battle.environment.background) ? "water" :
      /cave|rock/i.test(battle.environment.background) ? "cave" :
      battle.environment.background === "building" ? "building" : "field";
    const area = areaFor(player.encounter.area);
    const element = battle.opponent?.species ? speciesData(battle.opponent.species)?.types?.[0]?.toLowerCase() : undefined;
    return {kind:"legendary", label:"Legendary encounter", name:battle.environment.location || "A rare presence",
      species:battle.opponent?.species, form:battle.opponent?.form, gender:battle.opponent?.gender, sky, scene:area?.id, element};
  }
  if(battle.tower?.facility==="pyramid"&&(trainer?.pyramidChampion===true||battle.tower.champion===true)){
    const act=trainer?.pyramidAct||battle.tower.act||Math.ceil((battle.tower.battle||10)/10);
    const roman=["I","II","III"][act-1]||act;
    const name=trainer?.name||"Act "+roman+" Champion";
    return {kind:"champion",label:"Battle Pyramid · Act "+roman+" Champion",name,pic:trainer?.pic,first:true,cards:[self,{name,pic:trainer?.pic}].filter(Boolean)};
  }
  if(battle.tower?.facility==="pyramid"&&trainer?.pyramidElite===true){
    return {kind:"elite",label:`Battle Pyramid · ${REGION[trainer.region]||"Regional"} Gym Leader`,
      name:trainer.name,pic:trainer.pic,specialty:trainer.specialty};
  }
  if (battle.kind !== "trainer") return null;
  if (battle.tower && Object.hasOwn(BRAINS, trainer?.name)) {
    const facility = { factory: "Battle Factory", hall: "Battle Hall", castle: "Battle Castle", arcade: "Battle Arcade" }[battle.tower.facility] || "Battle Tower";
    return { kind:"brain", label:`${facility} · Frontier Brain`, name:BRAINS[trainer.name], pic:trainer.pic, facility };
  }
  // A visiting player is an AI-controlled copy of an explicitly public
  // trainer identity. Normal generated NPCs keep their existing entrance.
  if (battle.tower && trainer?.visiting === true) {
    const name = trainer.name || "Visiting Trainer (AI)";
    return {kind:"visitor", label:"Battle Tower · Visiting Trainer", name,
      cards:[self,{ name, avatar:trainer.avatar || battle.opponentAvatar }].filter(Boolean)};
  }
  const def=trainerDef(trainer?.id);
  if (!def || !["rival","gym","elite","champion"].includes(def.kind)) return null;
  const region=def.region || "kanto", pic=trainer.pic || def.pic;
  const name = String(trainer.name || def.name || "Trainer").replace(/^(?:Champion|Gym Leader|Leader|Elite Four|Rival)\s+/i,"");
  const opponent = { name, pic };
  if (def.kind === "champion")
    return {kind:"champion", label:`${REGION[region]} Champion`, name, cards:[self,opponent].filter(Boolean),
      first:!regionChampion(player,region)};
  if (def.kind === "rival") return {kind:"rival", label:"Rival battle",name,cards:[self,opponent].filter(Boolean)};
  if (def.kind === "gym") return {kind:"gym", label:"Gym Leader",name,pic,badge:def.badge,earned:!!player?.badges?.includes(def.badge)};
  const specialty=ELITE_TYPES[region]?.[leagueStepsOf(region).filter(t=>t.kind==="elite").findIndex(t=>t.id===def.id)];
  return {kind:"elite", label:`${REGION[region]} Elite Four`, name, pic, specialty};
}
