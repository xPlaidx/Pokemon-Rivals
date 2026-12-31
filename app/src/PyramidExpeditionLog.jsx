import React from "react";
import {Icon,Sprite} from "./art";
import {ItemIcon} from "./item-art";
import {catalog,speciesLabel} from "../shared/game-data.js";
import {formatMoney} from "../shared/money.js";
import {pyramidRoster} from "../shared/battle-pyramid.js";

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
 const groups=new Map();
 for(const row of rows){
  const floor=Number.isInteger(row.floor)&&row.floor>=1&&row.floor<=30?row.floor:0;
  if(!groups.has(floor))groups.set(floor,[]);
  groups.get(floor).push(row);
 }
 return [...groups.entries()].sort((a,b)=>b[0]-a[0]).map(([floor,items])=>({floor,items:items.filter(r=>r.detail||!items.some(x=>x.room===r.room&&x.detail?.kind==="room"&&(/^(Found a Day Care\.|Found a Supply Shop\.|Mystery event:|Recovered )/.test(r.text||"")))).reverse()}));
}
function RewardEntry({d,itemLabel,itemSprite}){
 const r=d.reward,prefix=r.targetName?r.targetName+": ":"";let title=r.label||"Reward claimed",extra=null;
 switch(r.kind){
  case "move":title=prefix+"Learned "+moveName(r.move);if(r.replace)extra="Replaced "+moveName(r.replace);break;
  case "held":title=prefix+"Equipped "+itemLabel(r.item);break;
  case "growth":title=prefix+(Number.isFinite(r.xpGained)?"+"+r.xpGained.toLocaleString()+" EXP":"Training received");extra=Number.isFinite(r.levelBefore)?`Lv. ${r.levelBefore} → ${r.levelAfter}`:null;break;
  case "heal":title=prefix+"Restored "+(Number.isFinite(r.hpRestored)?r.hpRestored+" HP":"HP");break;
  case "pp":title=prefix+"Restored "+(Number.isFinite(r.ppRestored)?r.ppRestored+" PP":"move PP");break;
  case "supply":title=itemLabel(r.item)+" ×"+r.quantity;break;
  case "money":title="+"+formatMoney(r.quantity);break;
 }
 return <LogRow type="reward" icon={sprite(r.target)|| (r.item?<ItemIcon id={itemSprite(r.item)} size={25}/>:<Icon name="gift" size={18}/>)} title={title} label="Floor reward" trailing={r.target&&r.item?<ItemIcon id={itemSprite(r.item)} size={23}/>:null} extra={extra}/>;
}
function LogRow({type,icon,title,label,extra,trailing,children}){
 return <li className="pyramid-log-row" data-log-kind={type}><span className="pyramid-log-icon">{icon}</span><div className="pyramid-log-copy">{label&&<small className="pyramid-log-category">{label}</small>}<strong>{title}</strong>{extra&&<small>{extra}</small>}{children}</div>{trailing&&<span className="pyramid-log-trailing">{trailing}</span>}</li>;
}
function LogEntry({row,itemLabel,itemSprite}){
 const d=row.detail;
 if(d?.kind==="reward")return <RewardEntry d={d} itemLabel={itemLabel} itemSprite={itemSprite}/>;
 if(d?.kind==="battle")return <LogRow type="battle" icon={<Icon name="battle" size={18}/>} label={d.roomKind==="wild"?"Wild encounter":d.roomKind==="elite"?"Elite trainer":d.roomKind==="champion"?"Champion":"Trainer battle"} title={d.roomKind==="wild"?"Defeated "+speciesLabel(d.foes?.[0]?.species):"Defeated "+d.trainer}><span className="pyramid-log-foes">{(d.foes||[]).map((m,i)=><span key={i}>{sprite(m,23)}{speciesLabel(m.species)}</span>)}</span></LogRow>;
 if(d?.kind==="room"){const r=d.receipt;return <LogRow type="room" icon={<Icon name={r.kind==="supply"?"mart":r.kind==="daycare"?"heart":r.kind==="recovery"?"heart":"spark"} size={18}/>} title={r.title} label="Room cleared"><div className="pyramid-log-pills">{(r.supplies||[]).map(x=><span key={x.id}><ItemIcon id={itemSprite(x.id)} size={17}/>{itemLabel(x.id)} ×{x.quantity}</span>)}{[["HP restored",r.hpRestored],["HP lost",r.hpLost],["PP restored",r.ppRestored],["Status cured",r.statusCured]].filter(([,n])=>n>0).map(([label,n])=><span key={label}>{label} {label==="HP lost"?"−":"+"}{n}</span>)}{r.moneyEarned>0&&<span>+{formatMoney(r.moneyEarned)}</span>}{(r.revived||[]).map(m=><span key={m.id}>{sprite(m,18)}{m.name} revived</span>)}</div></LogRow>;}
 if(d?.kind==="evolution")return <LogRow type="evolution" icon={sprite(d.mon)} title={speciesLabel(d.from.species)+" → "+speciesLabel(d.mon.species)} label="Evolution"/>;
 if(d?.kind==="relic")return <LogRow type="relic" icon={<ItemIcon id={d.icon} size={27}/>} title={d.label} label="Relic discovered"/>;
 if(d?.kind==="catch")return <LogRow type="catch" icon={sprite(d.mon)} title={"Caught "+speciesLabel(d.mon.species)} label="Capture" extra={d.unlock?"Unlocked "+speciesLabel(d.unlock):null}/>;
 if(d?.kind==="purchase")return <LogRow type="purchase" icon={<ItemIcon id={d.icon||itemSprite(d.item)} size={25}/>} title={d.label+" ×"+d.quantity} label="Shop purchase" extra={formatMoney(d.cost)}/>;
 if(d?.kind==="lineup")return <LogRow type="lineup" icon={sprite(d.mon)} title={(d.mon.name||speciesLabel(d.mon.species))} label="Lineup" extra={d.status}/>;
 if(d?.kind==="growth")return <LogRow type="growth" icon={sprite(d.mon)} title={(d.mon.name||speciesLabel(d.mon.species))+" · Lv. "+d.level} label="Growth" extra={"+"+d.xp.toLocaleString()+" EXP"}/>;
 if(d?.kind==="daycare"){const r=d.receipt;return <LogRow type="daycare" icon={sprite(d.mon)} label="Day Care" title={r.name+": "+(r.kind==="teach"?"Learned "+moveName(r.move):r.kind==="train"?`Lv. ${r.levelBefore} → ${r.levelAfter}`:"Restored "+r.hp+" HP · "+r.pp+" PP")}/>;}
 const title=row.text||row.label||row.message||row.kind||"Expedition activity";
 const icon=/^Secured/.test(title)?"shield":/^Earned ₽/.test(title)?"bag":/Boon:/.test(title)?"star":/reward/i.test(title)?"gift":"journal";
 return <LogRow type="history" icon={<Icon name={icon} size={17}/>} title={title}/>;
}
export default function PyramidExpeditionLog({run,itemLabel,itemSprite}){
 const groups=expeditionLogGroups(run);
 if(!groups.length)return null;
 const floors=groups.filter(g=>g.floor>0).length;
 return <details className="panel pyramid-log" aria-label="Expedition log"><summary><span><Icon name="journal" size={19}/><strong>Expedition log</strong></span><span><small>{floors} {floors===1?"floor":"floors"}</small><Icon name="chevron" size={18}/></span></summary><div className="pyramid-log-floors">{groups.map((group,i)=><details key={group.floor} className="pyramid-log-floor" open={i===0}><summary><span><Icon name="stairs" size={15} data-floor-glyph="true"/><b>{group.floor?"Floor "+group.floor:"Earlier activity"}</b></span><span><small>{group.items.length} {group.items.length===1?"entry":"entries"}</small><Icon name="chevron" size={14}/></span></summary><ul>{group.items.map(row=><LogEntry key={row.index} row={row} itemLabel={itemLabel} itemSprite={itemSprite}/>)}</ul></details>)}</div></details>;
}
