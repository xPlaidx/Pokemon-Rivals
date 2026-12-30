import React,{useState} from "react";
import {Icon, Sprite} from "./art";
import {ItemIcon} from "./item-art";
import {catalog,speciesLabel} from "../shared/game-data.js";

const moveName=id=>catalog.moves[id]?.name||id;
const monName=m=>m?(m.nickname||speciesLabel(m.species)):"Pokémon";
const currentPP=mon=>(mon.moves||[]).reduce((n,m)=>n+(m.pp||0),0);
const maxPP=mon=>(mon.moves||[]).reduce((n,m)=>n+(m.maxpp||0),0);
const targeted=new Set(["held","growth","move","heal","pp"]);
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
 return <Icon name={offer.kind==="growth"?"star":offer.kind==="heal"?"heart":offer.kind==="pp"?"battle":offer.kind==="money"?"bag":"gift"} size={25}/>;
}
function DraftReceipt({reward,team,itemLabel,itemSprite}){
 if(reward?.draftSkipped)return <p className="pyramid-draft-receipt" role="status"><Icon name="check" size={17}/> Reward skipped</p>;
 const chosen=reward?.draftClaimed;
 if(!chosen)return null;
 const name=chosen.targetName||team.find(m=>m.id===chosen.targetId)&&monName(team.find(m=>m.id===chosen.targetId));
 const effect=chosen.kind==="growth"&&Number.isFinite(chosen.xpGained)?`+${chosen.xpGained.toLocaleString()} EXP · Lv. ${chosen.levelBefore} → ${chosen.levelAfter}`:chosen.kind==="move"&&chosen.replace?`Replaced ${moveName(chosen.replace)}`:chosen.kind==="heal"&&Number.isFinite(chosen.hpRestored)?`+${chosen.hpRestored} HP`:chosen.kind==="pp"&&Number.isFinite(chosen.ppRestored)?`+${chosen.ppRestored} PP`:null;
 const detail={supply:"Added to your run pouch.",held:"Equipped for this climb.",growth:"Bonus training earned.",move:"New move learned.",heal:"Health recovered.",pp:"Move PP restored.",money:"Added to your run wallet."}[chosen.kind];
 return <section className="pyramid-draft-claimed" role="status"><strong><Icon name="check" size={17}/> Reward received</strong>{detail&&<p className="muted small">{detail}</p>}<div className="pyramid-room-pills"><span className="pyramid-room-pill">{chosen.item&&<ItemIcon id={itemSprite(chosen.item)} size={23}/>}<b>{chosen.label||itemLabel(chosen.item||chosen.kind)}</b><PyramidRarity value={chosen.rarity}/></span>{name&&<span className="pyramid-room-pill">{name}</span>}{effect&&<span className="pyramid-room-pill"><b>{effect}</b></span>}</div></section>;
}
function TargetPrompt({offer,team,busy,itemLabel,onApply,onCancel}){
 const options=(offer.targets||[]).map(t=>typeof t==="string"?{id:t}:t);
 const isMove=offer.kind==="move",mon=team.find(m=>m.id===offer.targetId),needsReplace=isMove&&(mon?.moves?.length||0)>=4;
 const verb={held:"Equip",growth:"Train",heal:"Heal",pp:"Restore"}[offer.kind]||"Take";
 const detail=m=>{
  if(offer.kind==="held")return m.item?`Replaces ${itemLabel(m.item)}`:"No held item";
  if(offer.kind==="growth"){const t=options.find(x=>x.id===m.id);return t?`Lv. ${m.level} → ${t.levelAfter} · +${(t.xp||0).toLocaleString()} EXP`:`Lv. ${m.level}`;}
  if(offer.kind==="heal")return `${m.hp}/${m.maxhp} HP`;
  if(offer.kind==="pp")return `${currentPP(m)}/${maxPP(m)} PP`;
  return `Lv. ${m.level}`;
 };
 return <section className="pyramid-draft-target" aria-label={"Choose target for "+offer.label}>
  {isMove?<><div className="pyramid-draft-move-preview">
   {mon&&<><Sprite species={mon.species} form={mon.form} shiny={mon.shiny} size={42}/><div><b>{monName(mon)} · {moveName(offer.move)}</b><small>{catalog.moves[offer.move]?.type||""} · {catalog.moves[offer.move]?.power||"—"} power · {catalog.moves[offer.move]?.pp||"—"} PP</small></div></>}
  </div>
  {needsReplace?<><strong>Replace one move</strong><div className="pyramid-draft-replace-grid">{mon.moves.map(m=><button key={m.id} type="button" className="btn secondary" disabled={busy} aria-label={"Replace "+moveName(m.id)+" with "+moveName(offer.move)} onClick={()=>onApply(offer,{targetId:mon.id,replace:m.id})}><span>{moveName(m.id)}</span><small>{m.pp}/{m.maxpp} PP · Replace</small></button>)}</div></>:<button className="btn primary" type="button" disabled={busy||!mon} onClick={()=>onApply(offer,{targetId:mon.id})}>Learn {moveName(offer.move)}</button>}
  </>:<>
   <strong>Choose a Pokémon</strong>
   <div className="pyramid-draft-target-list">{options.map(t=>{const m=team.find(v=>v.id===t.id);return m&&<button type="button" key={t.id} className="pyramid-draft-target-row" aria-label={verb+" "+monName(m)+": "+detail(m)} disabled={busy} onClick={()=>onApply(offer,{targetId:m.id})}><Sprite species={m.species} form={m.form} shiny={m.shiny} size={36}/><span><strong>{monName(m)}</strong><small>{detail(m)}</small></span><span className="pyramid-draft-target-action">{verb}</span></button>})}</div>
  </>}
  <button type="button" className="btn ghost" disabled={busy} onClick={onCancel}>Back to rewards</button>
 </section>;
}
/** Authoritative one-of-three room reward. A simple card commits once; a
 * targeted card expands into a concrete, legal target and replacement. */
export default function PyramidRewardDraft({run,busy,onAction,itemLabel,itemSprite}){
 const reward=run?.reward,offers=reward?.draftOffers||[],team=run?.team||[];
 const [selected,setSelected]=useState(null),chosen=offers.find(x=>x.id===selected);
 if(!pendingDraft(run))return <DraftReceipt reward={reward} team={team} itemLabel={itemLabel} itemSprite={itemSprite}/>;
 const apply=(offer,extra={})=>onAction("draft",{offerId:offer.id,...extra});
 return <section className="pyramid-draft" aria-label="Choose one encounter reward">
  <header><h4>Choose One Reward</h4></header>
  {!chosen&&<div className="pyramid-draft-offers">{offers.map(offer=><button type="button" key={offer.id} className="pyramid-draft-offer pyramid-rarity-card" data-rarity={pyramidRarityOf(offer.rarity)} aria-label={(targeted.has(offer.kind)?"Choose ":"Take ")+offer.label} disabled={busy} onClick={()=>targeted.has(offer.kind)?setSelected(offer.id):apply(offer)}>
   <span className="pyramid-draft-icon" data-kind={offer.kind}><OfferIcon offer={offer} team={team} itemSprite={itemSprite}/></span><span className="pyramid-draft-copy"><span className="pyramid-rarity-title"><strong>{offer.label}</strong><PyramidRarity value={offer.rarity}/></span><small>{offer.description}</small></span><span className="pyramid-draft-cta">{targeted.has(offer.kind)?<Icon name="chevron" size={17}/>:"Take"}</span></button>)}</div>}
  {chosen&&<><div className="pyramid-draft-offer pyramid-draft-selected pyramid-rarity-card" data-rarity={pyramidRarityOf(chosen.rarity)}><span className="pyramid-draft-icon" data-kind={chosen.kind}><OfferIcon offer={chosen} team={team} itemSprite={itemSprite}/></span><span className="pyramid-draft-copy"><span className="pyramid-rarity-title"><strong>{chosen.label}</strong><PyramidRarity value={chosen.rarity}/></span><small>{chosen.description}</small></span><Icon name="check" size={18}/></div><TargetPrompt key={chosen.id} offer={chosen} team={team} busy={busy} itemLabel={itemLabel} onApply={apply} onCancel={()=>setSelected(null)}/></>}
  {!chosen&&<button className="btn ghost pyramid-draft-skip" type="button" disabled={busy} onClick={()=>onAction("skipDraft")}>Skip this reward</button>}
 </section>;
}
