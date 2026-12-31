import PyramidMoveCompare from "./PyramidMoveCompare";
import {pyramidRoster} from "../shared/battle-pyramid.js";
import React,{useState} from "react";
import {Icon, Sprite} from "./art";
import {ItemIcon} from "./item-art";
import {catalog,speciesLabel} from "../shared/game-data.js";
import {draftRewardEffect,draftMoveFacts} from "./pyramid-draft-effects";
import MoveCategory from "./MoveCategory";

const moveName=id=>catalog.moves[id]?.name||id;
const monName=m=>m?(m.nickname||speciesLabel(m.species)):"Pokémon";
const currentPP=mon=>(mon.moves||[]).reduce((n,m)=>n+(m.pp||0),0);
const maxPP=mon=>(mon.moves||[]).reduce((n,m)=>n+(m.maxpp||0),0);
const moveRecipient=(offer,team)=>offer.kind==="move"&&team.find(m=>m.id===offer.targetId);
const targeted=new Set(["held","growth","move","heal","pp","cleanse","mend"]);
function offerAction(offer,team){
 const recipient=moveRecipient(offer,team);
 return (targeted.has(offer.kind)?"Choose ":"Take ")+offer.label+(recipient?" for "+monName(recipient):"");
}
const rewardKindLabel=kind=>({move:"Move",held:"Held item",growth:"EXP",heal:"Recovery",pp:"Utility",supply:"Supplies",money:"Money",teamHeal:"Recovery",teamPP:"Utility",cleanse:"Recovery",mend:"Recovery",bundle:"Supplies"}[kind]||"Reward");
function RewardKind({kind}){return <span className="pyramid-draft-kind" data-kind={kind}>{rewardKindLabel(kind)}</span>;}
export const pyramidRarityOf=value=>["common","uncommon","rare"].includes(String(value??"").toLowerCase())?String(value).toLowerCase():"common";
export function PyramidRarity({value}){
 const rarity=pyramidRarityOf(value);
 return <span className="pyramid-rarity-pill" data-rarity={rarity}>{rarity[0].toUpperCase()+rarity.slice(1)}</span>;
}
export const pendingDraft=run=>Boolean(run?.phase==="reward"&&run.reward?.draftOffers?.length&&!run.reward.draftClaimed&&!run.reward.draftSkipped);

function OfferIcon({offer,team,itemSprite}){
 if(offer.kind==="supply"||offer.kind==="held")return <ItemIcon id={itemSprite(offer.item)} fitted size={32}/>;
 const mon=team.find(m=>m.id===offer.targetId);
 if(offer.kind==="move"&&mon)return <Sprite species={mon.species} form={mon.form} shiny={mon.shiny} size={36}/>;
 return <Icon name={offer.kind==="growth"?"star":["heal","teamHeal","cleanse","mend"].includes(offer.kind)?"heart":["pp","teamPP"].includes(offer.kind)?"battle":offer.kind==="money"?"bag":"gift"} size={25}/>;
}
function OfferCopy({offer,run,team}){
 const facts=offer.kind==="move"&&draftMoveFacts(offer.move),recipient=moveRecipient(offer,team);
 const type=offer.kind==="held"&&({blackbelt:"Fighting",charcoal:"Fire",mysticwater:"Water",magnet:"Electric",miracleseed:"Grass",sharpbeak:"Flying",silkscarf:"Normal",hardstone:"Rock",nevermeltice:"Ice"}[offer.item]);
 const match=type&&team.find(m=>m.hp>0&&m.item!==offer.item&&m.moves.some(x=>catalog.moves[x.id]?.type===type&&catalog.moves[x.id]?.power));
 const fit=match?"Boosts "+monName(match)+"’s "+type+" moves":null;
 return <span className="pyramid-draft-copy"><span className="pyramid-rarity-title"><strong>{recipient?monName(recipient)+": Learn "+moveName(offer.move):offer.label}</strong><span className="pyramid-draft-tags"><RewardKind kind={offer.kind}/><PyramidRarity value={offer.rarity}/></span></span>{facts&&<span className="pyramid-draft-facts"><span className={"type "+facts.type.toLowerCase()}>{facts.type}</span><MoveCategory category={facts.category} size={16}/>{facts.power!=="—"&&<span>PWR <b>{facts.power}</b></span>}<span>ACC <b>{facts.accuracy}</b></span><span>PP <b>{facts.pp}</b></span></span>}<small className="pyramid-draft-effect">{draftRewardEffect(offer,run)}</small>{fit&&<small className="pyr-highlight">{fit}</small>}</span>;
}
function TargetPrompt({offer,team,busy,itemLabel,onApply,onCancel,stashSupported}){
 const options=(offer.targets||[]).map(t=>typeof t==="string"?{id:t}:t);
 const isMove=offer.kind==="move",mon=team.find(m=>m.id===offer.targetId),needsReplace=isMove&&(mon?.moves?.length||0)>=4;
 const verb={held:"Equip",growth:"Train",heal:"Heal",pp:"Restore",cleanse:"Treat",mend:"Restore"}[offer.kind]||"Take";
 const detail=m=>{
  if(offer.kind==="held")return m.item?(stashSupported?`${itemLabel(m.item)} returns to Bag`:`Replaces ${itemLabel(m.item)}`):"No held item";
  if(offer.kind==="growth"){const t=options.find(x=>x.id===m.id);return t?`Lv. ${m.level} → ${t.levelAfter} · +${(t.xp||0).toLocaleString()} EXP`:`Lv. ${m.level}`;}
  if(offer.kind==="cleanse")return m.status?.toUpperCase()+" · +"+Math.min(m.maxhp-m.hp,Math.ceil(m.maxhp*offer.percent/100))+" HP";
  if(offer.kind==="mend")return "+"+Math.min(m.maxhp-m.hp,Math.ceil(m.maxhp*offer.percent/100))+" HP · +"+m.moves.reduce((n,x)=>n+Math.min(x.maxpp-x.pp,offer.quantity),0)+" PP";
  if(offer.kind==="heal")return `${m.hp}/${m.maxhp} HP · +${Math.min(m.maxhp-m.hp,Math.ceil(m.maxhp*offer.percent/100))} HP`;
  if(offer.kind==="pp")return `${currentPP(m)}/${maxPP(m)} PP · +${(m.moves||[]).reduce((n,x)=>n+Math.min(x.maxpp-x.pp,offer.quantity),0)} PP`;
  return `Lv. ${m.level}`;
 };
 return <section className="pyramid-draft-target" aria-label={"Choose target for "+offer.label}>
  {isMove?<>
  {needsReplace?<PyramidMoveCompare title={monName(mon)+": Learn "+moveName(offer.move)} mon={mon} move={offer.move} busy={busy} onReplace={replace=>onApply(offer,{targetId:mon.id,replace})}/>:<button className="btn primary" type="button" disabled={busy||!mon} onClick={()=>onApply(offer,{targetId:mon.id})}>Learn {moveName(offer.move)}</button>}
  </>:<>
   {offer.kind==="held"&&stashSupported&&<button type="button" className="btn secondary pyramid-draft-stash" disabled={busy} onClick={()=>onApply(offer,{stash:true})}><Icon name="bag" size={20}/> Save to Bag</button>}
   <strong>Choose a Pokémon</strong>
   <div className="pyramid-draft-target-list">{options.map(t=>{const m=team.find(v=>v.id===t.id);return m&&<button type="button" key={t.id} className="pyramid-draft-target-row" aria-label={verb+" "+monName(m)+": "+detail(m)} disabled={busy} onClick={()=>onApply(offer,{targetId:m.id})}><Sprite species={m.species} form={m.form} shiny={m.shiny} size={36}/><span><strong>{monName(m)}</strong><small>{detail(m)}</small></span><span className="pyramid-draft-target-action">{verb}</span></button>})}</div>
  </>}
  <button type="button" className="btn ghost" disabled={busy} onClick={onCancel}>Back to rewards</button>
 </section>;
}
/** Authoritative one-of-three room reward. A simple card commits once; a
 * targeted card expands into a concrete, legal target and replacement. */
export default function PyramidRewardDraft({run,busy,onAction,itemLabel,itemSprite}){
 const reward=run?.reward,offers=reward?.draftOffers||[],team=pyramidRoster(run);
 const [selected,setSelected]=useState(null),chosen=offers.find(x=>x.id===selected);
 if(!pendingDraft(run))return null;
 const apply=(offer,extra={})=>onAction("draft",{offerId:offer.id,...extra});
 return <section className="pyramid-draft" aria-label="Choose one encounter reward">
  <header><h4>Choose One Reward</h4></header>
  {!chosen&&<div className="pyramid-draft-offers">{offers.map(offer=><button type="button" key={offer.id} className="pyramid-draft-offer pyramid-rarity-card" data-rarity={pyramidRarityOf(offer.rarity)} aria-label={offerAction(offer,team)} disabled={busy} onClick={()=>targeted.has(offer.kind)?setSelected(offer.id):apply(offer)}>
   <span className="pyramid-draft-icon" data-kind={offer.kind}><OfferIcon offer={offer} team={team} itemSprite={itemSprite}/></span><OfferCopy offer={offer} run={run} team={team}/><span className="pyramid-draft-cta">{targeted.has(offer.kind)?<Icon name="chevron" size={17}/>:"Take"}</span></button>)}</div>}
  {chosen&&<>{!(chosen.kind==="move" && team.find(m=>m.id===chosen.targetId)?.moves?.length>=4)&&<div className="pyramid-draft-offer pyramid-draft-selected pyramid-rarity-card" data-rarity={pyramidRarityOf(chosen.rarity)}><span className="pyramid-draft-icon" data-kind={chosen.kind}><OfferIcon offer={chosen} team={team} itemSprite={itemSprite}/></span><OfferCopy offer={chosen} run={run} team={team}/><Icon name="check" size={18}/></div>}<TargetPrompt key={chosen.id} offer={chosen} team={team} busy={busy} itemLabel={itemLabel} onApply={apply} onCancel={()=>setSelected(null)} stashSupported={run.heldStash!==undefined}/></>}
  {!chosen&&<button className="btn ghost pyramid-draft-skip" type="button" disabled={busy} onClick={()=>onAction("skipDraft")}>Skip this reward</button>}
 </section>;
}
