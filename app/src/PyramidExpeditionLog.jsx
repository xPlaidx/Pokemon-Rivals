import React,{useState} from "react";
import {Icon,Sprite} from "./art";
import {ItemIcon} from "./item-art";
import {catalog,speciesLabel} from "../shared/game-data.js";
import {formatMoney} from "../shared/money.js";
import {pyramidRoster,PYRAMID_RELICS} from "../shared/battle-pyramid.js";
import {PyramidRarity} from "./PyramidRewardDraft";
import {draftRewardEffect,draftMoveFacts} from "./pyramid-draft-effects";

const moveName=id=>catalog.moves[id]?.name||id;
const sprite=(m,size=28)=>m?.species&&<Sprite species={m.species} form={m.form} gender={m.gender} shiny={m.shiny} size={size}/>;

// Old saved histories retain all their recorded text. Only the current reward
// may be enriched from a legacy receipt; never invent missing past recipients.
export function expeditionLogGroups(run){
 const rows=(run.history||[]).map((r,i)=>typeof r==="string"?{text:r,index:i}:{...r,index:i});
 const claimed=run.reward?.draftClaimed;
 if(claimed&&!rows.some(r=>r.floor===run.floor&&r.room===run.room&&r.detail?.kind==="reward"&&r.detail.reward?.id===claimed.id)){
  const mon=pyramidRoster(run).find(m=>m.id===claimed.targetId);
  const detail={kind:"reward",reward:{...claimed,target:mon&&{species:mon.species,form:mon.form,gender:mon.gender,shiny:mon.shiny}}};
  const old=rows.findLast(r=>r.floor===run.floor&&r.room===run.room&&r.text===`Chose reward: ${claimed.label}.`);
  if(old)old.detail=detail;else rows.push({floor:run.floor,room:run.room,index:rows.length,text:`Chose reward: ${claimed.label}.`,detail});
 }
 // Relic acquisitions are retained as exact run snapshots, including old
 // versions of effects. Enrich legacy history without duplicating a receipt.
 for(const relic of run.relics||[]){
  const existing=rows.find(r=>r.floor===relic.floor&&(r.detail?.kind==="relic"&&r.detail.label===relic.label||r.text===`Gained Pyramid Relic: ${relic.label}.`));
  if(existing)existing.detail={kind:"relic",...existing.detail,...relic};
  else if(Number.isInteger(relic.floor)&&relic.floor>0)rows.push({floor:relic.floor,index:rows.length,text:`Gained Pyramid Relic: ${relic.label}.`,detail:{kind:"relic",...relic}});
 }
 const receipt=run.reward?.relicClaimed;
 if(receipt&&!rows.some(r=>r.floor===run.floor&&r.detail?.kind==="relic"&&r.detail.label===receipt.label))rows.push({floor:run.floor,room:run.room,index:rows.length,text:`Gained Pyramid Relic: ${receipt.label}.`,detail:{kind:"relic",...receipt}});
 const groups=new Map();
 for(const row of rows){
  const floor=Number.isInteger(row.floor)&&row.floor>=1&&row.floor<=30?row.floor:0;
  if(!groups.has(floor))groups.set(floor,[]);
  groups.get(floor).push(row);
 }
 return [...groups.entries()].sort((a,b)=>b[0]-a[0]).map(([floor,items])=>({floor,items:items.filter(r=>r.detail||!items.some(x=>x.room===r.room&&x.detail?.kind==="room"&&(/^(Found a Day Care\.|Found a Supply Shop\.|Mystery event:|Recovered )/.test(r.text||"")))).reverse()}));
}
function RewardEntry({d,row,itemLabel,itemSprite}){
 const r=d.reward,prefix=r.targetName?r.targetName+": ":"";let title=r.label||"Reward claimed",extra=null;
 switch(r.kind){
  case "move":title=prefix+"Learned "+moveName(r.move);if(r.replace)extra="Replaced "+moveName(r.replace);break;
  case "held":title=r.stashed?"Stored "+itemLabel(r.item)+" in Bag":prefix+"Equipped "+itemLabel(r.item);if(r.replacedItem)extra=itemLabel(r.replacedItem)+" returned to Bag";break;
  case "growth":title=prefix+(Number.isFinite(r.xpGained)?"+"+r.xpGained.toLocaleString()+" EXP":"Training received");extra=Number.isFinite(r.levelBefore)?`Lv. ${r.levelBefore} → ${r.levelAfter}`:null;break;
  case "teamHeal":
  case "heal":title=prefix+"Restored "+(Number.isFinite(r.hpRestored)?r.hpRestored+" HP":"HP");break;
  case "teamPP":
  case "pp":title=prefix+"Restored "+(Number.isFinite(r.ppRestored)?r.ppRestored+" PP":"move PP");break;
  case "cleanse":title=prefix+"Cured status · +"+r.hpRestored+" HP";break;
  case "mend":title=prefix+"Restored "+r.hpRestored+" HP · "+r.ppRestored+" PP";break;
  case "bundle":title=Object.entries(r.supplies||{}).map(([id,n])=>itemLabel(id)+" ×"+n).join(" · ");break;
  case "supply":title=itemLabel(r.item)+" ×"+r.quantity;break;
  case "money":title="+"+formatMoney(r.quantity);break;
 }
 const effect=["move","held"].includes(r.kind)?draftRewardEffect(r):null,facts=r.kind==="move"?draftMoveFacts(r.move):null;
 return <LogRow row={row} detail={<>{facts&&<span className="pyramid-log-pills"><span>{facts.type}</span><span>PWR {facts.power}</span><span>ACC {facts.accuracy}</span><span>PP {facts.pp}</span></span>}{effect&&<p>{effect}</p>}{r.statusCured>0&&<p>Status cured: {r.statusCured}</p>}</>} type="reward" icon={sprite(r.target)|| (r.item?<ItemIcon id={itemSprite(r.item)} size={25}/>:<Icon name="gift" size={18}/>)} title={title} label="Floor reward" trailing={r.target&&r.item?<ItemIcon id={itemSprite(r.item)} size={23}/>:null} extra={extra}/>;
}
function LogRow({row,type,icon,title,label,extra,trailing,children,detail}){
 const [open,setOpen]=useState(false);
 return <li className="pyramid-log-row" data-log-kind={type}><button type="button" className="pyramid-log-entry-toggle" aria-expanded={open} onClick={()=>setOpen(v=>!v)}><span className="pyramid-log-icon">{icon}</span><span className="pyramid-log-copy">{label&&<small className="pyramid-log-category">{label}</small>}<strong>{title}</strong>{extra&&<small>{extra}</small>}{children}</span>{trailing&&<span className="pyramid-log-trailing">{trailing}</span>}<Icon name="chevron" size={14} className="pyramid-log-chevron"/></button>{open&&<div className="pyramid-log-entry-detail" role="region" aria-label={title+" details"}>{detail}{row?.text&&row.text!==title&&<p>{row.text}</p>}{row?.floor>0&&<small>Floor {row.floor}{row.room!=null?" · Room "+row.room:""}</small>}{!detail&&!row?.text&&<p>{title}</p>}</div>}</li>;
}
function LogEntry({row,itemLabel,itemSprite}){
 const d=row.detail;
 if(d?.kind==="reward")return <RewardEntry row={row} d={d} itemLabel={itemLabel} itemSprite={itemSprite}/>;
 if(d?.kind==="battle")return <LogRow row={row} type="battle" icon={<Icon name="battle" size={18}/>} label={d.roomKind==="wild"?"Wild encounter":d.roomKind==="elite"?"Elite trainer":d.roomKind==="champion"?"Champion":"Trainer battle"} title={d.roomKind==="wild"?"Defeated "+speciesLabel(d.foes?.[0]?.species):"Defeated "+d.trainer}><span className="pyramid-log-foes">{(d.foes||[]).map((m,i)=><span key={i}>{sprite(m,23)}{speciesLabel(m.species)}</span>)}</span></LogRow>;
 if(d?.kind==="room"){const r=d.receipt;return <LogRow row={row} type="room" icon={<Icon name={r.kind==="supply"?"mart":r.kind==="daycare"?"heart":r.kind==="recovery"?"heart":"spark"} size={18}/>} title={r.title} label="Room cleared" detail={r.description&&<p>{r.description}</p>}><span className="pyramid-log-pills">{(r.supplies||[]).map(x=><span key={x.id}><ItemIcon id={itemSprite(x.id)} size={17}/>{itemLabel(x.id)} ×{x.quantity}</span>)}{[["HP restored",r.hpRestored],["HP lost",r.hpLost],["PP restored",r.ppRestored],["Status cured",r.statusCured]].filter(([,n])=>n>0).map(([label,n])=><span key={label}>{label} {label==="HP lost"?"−":"+"}{n}</span>)}{r.moneyEarned>0&&<span>+{formatMoney(r.moneyEarned)}</span>}{(r.revived||[]).map(m=><span key={m.id}>{sprite(m,18)}{m.name} revived</span>)}</span></LogRow>;}
 if(d?.kind==="championRecovery"){const r=d.receipt;return <LogRow row={row} type="room" icon={<Icon name="heart" size={18}/>} title="Party restored" label="Champion recovery" extra="All surviving Pokémon restored"><span className="pyramid-log-pills">{[["HP",r.hpRestored],["PP",r.ppRestored],["status cured",r.statusCured]].filter(([,n])=>n>0).map(([label,n])=><span key={label}>+{n} {label}</span>)}</span></LogRow>;}
 if(d?.kind==="evolution")return <LogRow row={row} type="evolution" icon={sprite(d.mon)} title={speciesLabel(d.from.species)+" → "+speciesLabel(d.mon.species)} label="Evolution"/>;
 if(d?.kind==="relic"){const ref=PYRAMID_RELICS.find(r=>r.id===d.id||r.label===d.label);return <LogRow row={row} type="relic" icon={<ItemIcon id={d.icon||ref?.icon} size={27}/>} title={d.label} label="Relic discovered" detail={<>{(d.rarity||ref?.rarity)&&<PyramidRarity value={d.rarity||ref.rarity}/>}<p>{d.description||ref?.description||"The original relic effect was not recorded."}</p>{d.source&&<small>Source: {d.source==="elite"?"Elite battle":d.source==="champion"?"Champion battle":d.source==="event"?"Mystery event":d.source==="supply"?"Supply shop":d.source}</small>}</>}/>;}
 if(d?.kind==="catch")return <LogRow row={row} type="catch" icon={sprite(d.mon)} title={"Caught "+speciesLabel(d.mon.species)} label="Capture" extra={d.unlock?"Unlocked "+speciesLabel(d.unlock):null}/>;
 if(d?.kind==="purchase")return <LogRow row={row} type="purchase" icon={<ItemIcon id={d.icon||itemSprite(d.item)} size={25}/>} title={d.service?d.target?.name+": "+d.label:d.label+" ×"+d.quantity} label="Shop purchase" extra={formatMoney(d.cost)}/>;
 if(d?.kind==="lineup")return <LogRow row={row} type="lineup" icon={sprite(d.mon)} title={(d.mon.name||speciesLabel(d.mon.species))} label="Lineup" extra={d.status}/>;
 if(d?.kind==="growth")return <LogRow row={row} type="growth" icon={sprite(d.mon)} title={(d.mon.name||speciesLabel(d.mon.species))+" · Lv. "+d.level} label="Growth" extra={"+"+d.xp.toLocaleString()+" EXP"}/>;
 if(d?.kind==="daycare"){const r=d.receipt;return <LogRow row={row} type="daycare" icon={sprite(d.mon)} label="Day Care" detail={r.kind==="teach"?<p>{draftRewardEffect({kind:"move",move:r.move})}</p>:null} title={r.name+": "+(r.kind==="teach"?"Learned "+moveName(r.move):r.kind==="train"?`Lv. ${r.levelBefore} → ${r.levelAfter}`:"Restored "+r.hp+" HP · "+r.pp+" PP")}/>;}
 const title=row.text||row.label||row.message||row.kind||"Expedition activity";
 const icon=/^Secured/.test(title)?"shield":/^Earned ₽/.test(title)?"bag":/Boon:/.test(title)?"star":/reward/i.test(title)?"gift":"journal";
 return <LogRow row={row} type="history" icon={<Icon name={icon} size={17}/>} title={title}/>;
}
export default function PyramidExpeditionLog({run,itemLabel,itemSprite}){
 const groups=expeditionLogGroups(run);
 if(!groups.length)return null;
 const floors=groups.filter(g=>g.floor>0).length;
 return <details className="panel pyramid-log" aria-label="Expedition log"><summary><span><Icon name="journal" size={19}/><strong>Expedition log</strong></span><span><small>{floors} {floors===1?"floor":"floors"}</small><Icon name="chevron" size={18}/></span></summary><div className="pyramid-log-floors">{groups.map((group,i)=><details key={group.floor} className="pyramid-log-floor" open={i===0}><summary><span><Icon name="stairs" size={15} data-floor-glyph="true"/><b>{group.floor?"Floor "+group.floor:"Earlier activity"}</b></span><span><small>{group.items.length} {group.items.length===1?"entry":"entries"}</small><Icon name="chevron" size={14}/></span></summary><ul>{group.items.map(row=><LogEntry key={row.index} row={row} itemLabel={itemLabel} itemSprite={itemSprite}/>)}</ul></details>)}</div></details>;
}
