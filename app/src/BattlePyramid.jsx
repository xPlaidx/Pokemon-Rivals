import React, { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { Icon, Sprite, ShinyMark } from "./art";
import GenderIcon from "./GenderIcon";
import MoveCardContent from "./MoveCardContent";
import { natureClass, NatureArrow, NatureLegend } from "./NatureMark";
import { MoneyPill, Stepper } from "./PokeMart";
import { formatMoney } from "../shared/money.js";
import { BackButton, AppSelect } from "./ui";
import { ItemIcon } from "./item-art";
import FrontierFacilityCard from "./FrontierFacilityCard";
import FrontierResultCard from "./FrontierResultCard";
import { speciesLabel, speciesData, catalog } from "../shared/game-data.js";
import { ITEMS } from "../shared/items.js";
import { NATURE_NAMES, natureEffect } from "../shared/natures.js";
import "./battle-pyramid.css";

const FULL=30, ACT_LENGTH=10;
const ACT_ROMAN=["I","II","III"];
const ACT_NAMES=["The Sunken Halls","The Hidden Chambers","The Ancient Sanctum"];
const FLOOR_BP=[2,2,2,3,3,3,4,4,4,6,3,3,3,3,3,4,4,4,4,8,4,4,4,4,4,4,4,5,5,10];
const actOf=run=>run.act||Math.max(1,Math.min(3,Math.ceil((run.floor||1)/ACT_LENGTH)));
const actFloorOf=run=>run.actFloor||((run.floor-1)%ACT_LENGTH)+1;
const actLabel=act=>"Act "+(ACT_ROMAN[act-1]||act);
const isChampionFloor=run=>actFloorOf(run)===ACT_LENGTH;
const nextCheckpoint=cleared=>[3,6,10,13,16,20,23,26,30].find(n=>n>cleared);

export function pyramidBase(species) {
 let current=species==="Shedinja"?"Nincada":species, seen=new Set();
 while(current&&!seen.has(current)){
  seen.add(current);
  const parent=Object.values(catalog.pokemon).find(d=>d.evolutions?.some(e=>e.target===current));
  if(!parent)break;current=parent.name;
 }
 return current;
}
function PyramidArt() {
  const uid=useId(), url=name=>`url(#${uid}-${name})`;
  return <svg className="frontier-art pyramid-art" viewBox="0 0 360 190" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id={uid+"-sky"} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#1b2547"/><stop offset="1" stopColor="#c57b4c"/></linearGradient>
      <linearGradient id={uid+"-sand"} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#e8ac61"/><stop offset="1" stopColor="#87613d"/></linearGradient>
      <linearGradient id={uid+"-shade"}><stop stopColor="#27223b"/><stop offset="1" stopColor="#74513e"/></linearGradient>
    </defs>
    <rect width="360" height="190" fill={url("sky")}/>
    <circle cx="303" cy="55" r="29" fill="#ffcd79" opacity=".7"/>
    <path d="M0 152l38-14 28 7 47-22 35 4 43-10 52 15 37-11 80 16V190H0Z" fill="#625445"/>
    <path d="M173 161l93-109 92 109z" fill={url("sand")} stroke="#b48e61" strokeWidth="1.7"/>
    <path d="M266 52l-7 109h99z" fill={url("shade")} opacity=".8"/>
    <path d="M194 136h143m-118-29h94m-69-30h44M171 162h189" stroke="#f2cb91" strokeOpacity=".38" strokeWidth="1.8"/>
    <path d="M247 157v-28h27v28zm9-28v-6h9v6" fill="#24253b" stroke="#ffce7d" strokeOpacity=".7"/>
    <path d="M260 163l-25 27m30-27 28 27" stroke="#e0b077" strokeOpacity=".36" strokeWidth="2"/>
    <path d="M235 190h58M242 181h43M249 172h28" stroke="#f0c78c" strokeOpacity=".25" />
    <g fill="#fff0c5" opacity=".35">{[[205,25],[244,19],[337,29],[179,45]].map(([x,y])=><circle key={x} cx={x} cy={y} r="1.3"/>)}</g>
  </svg>;
}
const itemLabel=id=>id==="antidote"?"Status Cure":id==="natureMint"?"Nature Mint":id==="abilityPill"?"Ability Pill":id==="evolutionToken"?"Evolution shard":id==="ball"?"Poké Ball":ITEMS[id]?.name||id;
const itemSprite=id=>id==="natureMint"?"naturemint":id==="abilityPill"?"abilitypill":id==="evolutionToken"?"linking_cord":id==="ball"?"basic":id;
const moveLabel=id=>catalog.moves[id]?.name||id;
const monLabel=m=>speciesLabel(m.species);
const ppOf=m=>(m.moves||[]).reduce((sum,v)=>sum+Math.max(0,v.pp||0),0);
const maxPPOf=m=>(m.moves||[]).reduce((sum,v)=>sum+Math.max(0,v.maxpp||0),0);
const asTeam=run=>run?.team||[];
const nodeTypes={
 trainer:{icon:"battle",color:"red"}, wild:{icon:"battle",color:"purple"},
 elite:{icon:"battle",color:"amber"}, supply:{icon:"bag",color:"green"},
 event:{icon:"help",color:"purple"}, recovery:{icon:"bag",color:"green"}, guardian:{icon:"battle",color:"amber"}, champion:{icon:"battle",color:"amber"}
};

export function PyramidTile({busy,pyramid,onOpen}){
 return <FrontierFacilityCard facility="pyramid" name="Battle Pyramid" art={<PyramidArt/>} busy={busy||(!pyramid.unlocked&&!pyramid.run)} onOpen={onOpen}>
 <span className="frontier-facility-content">
   <span className="frontier-facility-heading"><span className="frontier-facility-title">Battle Pyramid</span><span className="frontier-facility-cost">{pyramid.run?"Resume":!pyramid.unlocked?"Locked":pyramid.freeToday?"Free run":"1 ticket"}</span><Icon name="chevron" size={20} className="frontier-facility-chevron"/></span>
   <span className="frontier-facility-subtitle">{pyramid.unlocked?"Three Acts. Grow stronger and defeat each Champion.":"Unlock after Sinnoh Champion and a Silver Frontier mark."}</span>
   <span className="frontier-facility-stats"><span><small>Best floor</small><strong>{pyramid.best||"—"}</strong></span><span><small>Depth</small><strong>30 floors</strong></span><span><small>Acts</small><strong>{(pyramid.champions||[]).length||0}/3</strong></span></span>
 {["silver","gold"].some(m=>pyramid.symbols?.[m])&&<span className="frontier-passport-marks facility-earned-marks">{["silver","gold"].filter(m=>pyramid.symbols?.[m]).map(m=><span key={m} data-metal={m}>{m==="silver"?"Silver":"Gold"} Print</span>)}</span>}
 </span></FrontierFacilityCard>;
}
function FloorHero({run}){
 const act=actOf(run),offset=(act-1)*ACT_LENGTH,stage=actFloorOf(run);
 return <section className="panel pyramid-hero" data-act={act} aria-label={"Floor "+run.floor+" of "+FULL}><div className="pyramid-hero-art"><PyramidArt/></div>
 <div className="pyramid-hero-content"><div><span className="eyebrow">{actLabel(act)} · {ACT_NAMES[act-1]}</span><h2>Floor {run.floor}<small> / {FULL}</small></h2><p>{actLabel(act)} · {stage} of 10{run.room!=null?" · Room "+run.room:""}</p></div><div className="pyramid-hero-metrics"><div className="pyramid-next-bp"><span>Run team</span><b>Lv. {Math.max(5,...asTeam(run).map(m=>m.level))}</b></div><span className="pyramid-run-wallet" aria-label={"Run-only balance "+formatMoney(run.money)}><small>Run money</small><MoneyPill money={run.money}/></span></div></div>
 <div className="pyramid-act-track" aria-label="Act progress">{ACT_ROMAN.map((roman,i)=><span key={roman} className={(i+1)<act||(run.champions||[]).includes(i+1)?"done":i+1===act?"current":""}>{(i+1)<act||(run.champions||[]).includes(i+1)?"✓ ":""}Act {roman}</span>)}</div>
 <div className="pyramid-floor-track" aria-label={actLabel(act)+" floor progress"}>{Array.from({length:ACT_LENGTH},(_,i)=>{const floor=offset+i+1;return <i key={floor} className={(floor<=run.cleared?"done":floor===run.floor?"current":"")+(i===9?" champion-floor":"")} title={i===9?actLabel(act)+" Champion":"Floor "+floor}>{floor}</i>})}</div>
 <div className="pyramid-floor-reward"><span>{isChampionFloor(run)?<><Icon name="battle" size={15}/> {actLabel(act)} Champion {run.cleared>=run.floor?"defeated":"awaits"}</>:null}</span><strong>Floor clear · +{FLOOR_BP[run.floor-1]||0} BP</strong></div>
 </section>;
}
function BoonSelect({run,busy,onAction}){
 const [selected,setSelected]=useState(null),offers=run.boonOffers||[],choice=offers.find(b=>b.id===selected);
 return <section className="panel pyramid-boons-offered" aria-label="Choose your boon"><header><span className="eyebrow">{actLabel(actOf(run))} · BLESSING</span><h2>Choose your boon</h2><p>Keep one powerful benefit for the rest of this run.</p></header>
 {offers.map((boon,i)=><button type="button" className="pyramid-boon-choice" key={boon.id} aria-pressed={boon.id===selected} disabled={busy} onClick={()=>setSelected(boon.id)}><span className="pyramid-boon-icon"><Icon name={["star","shield","battle"][i%3]} size={25}/></span><span><strong>{boon.label}</strong><small>{boon.description}</small></span><Icon name={selected===boon.id?"check":"chevron"} size={17}/></button>)}
 <button type="button" className="btn primary" disabled={busy||!choice} onClick={()=>onAction("boon",{boonId:choice.id})}>{choice?"Choose "+choice.label:"Select one boon"}</button>
 </section>;
}
function ActiveBoons({run}){
 const boons=run.boons||[];
 if(!boons.length)return null;
 return <details className="panel pyramid-active-boons" aria-label="Active boons"><summary><span><Icon name="star" size={17}/> <strong>Active boons</strong></span><span className="pyramid-boon-count">{boons.length}/3 <Icon name="chevron" size={15}/></span></summary><div>{boons.map((b,i)=><article key={b.id+":"+i}><small>{actLabel(b.act||i+1)}</small><strong>{b.label}</strong><p>{b.description}</p></article>)}</div></details>;
}
function RelicStrip({run}){
 const relics=run.relics||[],[selected,setSelected]=useState(null),relic=relics.find(x=>x.id===selected);
 if(!relics.length)return null;
 return <section className="panel pyramid-relic-strip" aria-label="Active Pyramid Relics"><header><strong>Pyramid Relics</strong><small>Tap to inspect · {relics.length}</small></header><div className="pyramid-relic-icons">{relics.map(r=><button type="button" key={r.id} aria-label={"Inspect "+r.label} title={r.label} onClick={()=>setSelected(r.id)}><ItemIcon fitted id={r.icon} size={30}/><small>{r.label}</small></button>)}</div>
 {relic&&createPortal(<div className="catch-summary-backdrop" onClick={e=>{if(e.target===e.currentTarget)setSelected(null);}}><section className="panel catch-summary pyramid-relic-popup" role="dialog" aria-modal="true" aria-label={relic.label}><header className="catch-summary-heading"><span className="eyebrow">PYRAMID RELIC</span><button className="icon-button" type="button" aria-label="Close relic" onClick={()=>setSelected(null)}><Icon name="close"/></button></header><div className="pyramid-relic-hero"><ItemIcon fitted id={relic.icon} size={64}/><div><h2>{relic.label}</h2><p>Acquired on Floor {relic.floor||"—"}</p></div></div><p>{relic.description}</p><small className="muted">Passive effects last for this expedition only.</small><button type="button" className="btn primary" onClick={()=>setSelected(null)}>Got it</button></section></div>,document.body)}
 </section>;
}
function RelicOffers({run,busy,onAction}){
 const offers=run.reward?.relicOffers||[],[selected,setSelected]=useState(null),choice=offers.find(x=>x.id===selected);
 if(!offers.length)return null;
 return <section className="pyramid-relic-offers" aria-label="Choose a Pyramid Relic"><header><span className="eyebrow">RARE RUN REWARD</span><h3>Pyramid Relics</h3><p>Choose one passive item for the rest of this expedition.</p></header>
 {offers.map(r=><button type="button" className="pyramid-boon-choice pyramid-relic-choice" key={r.id} aria-pressed={selected===r.id} disabled={busy} onClick={()=>setSelected(r.id)}><span className="pyramid-boon-icon"><ItemIcon fitted id={r.icon} size={32}/></span><span><strong>{r.label}</strong><small>{r.description}</small></span><Icon name={selected===r.id?"check":"chevron"} size={17}/></button>)}
 <button className="btn primary" type="button" disabled={busy||!choice} onClick={()=>onAction("relic",{relicId:choice.id})}>{choice?"Take "+choice.label:"Select one relic"}</button></section>;
}
const STAT_LABELS={hp:"HP",atk:"Attack",def:"Defense",spa:"Sp. Attack",spd:"Sp. Defense",spe:"Speed"};
const pct=chance=>Number.isFinite(chance)?Math.round(chance>1?chance:chance*100):0;
const natureLabel=n=>{const {plus,minus}=natureEffect(n);return plus?n+" · +"+STAT_LABELS[plus]+" / −"+STAT_LABELS[minus]:n+" · Neutral"};
function MonDetails({mon,run,busy,onAction,onClose,initialMode="details"}){
 const [mode,setMode]=useState(initialMode),[nature,setNature]=useState(""),[ability,setAbility]=useState(()=>initialMode==="abilityPill"?(mon?.abilityOptions||[]).find(a=>a!==mon.ability)||"":"");
 const [error,setError]=useState("");
 const alternates=[...new Set(mon?.abilityOptions||[])].filter(a=>a!==mon?.ability);
 useEffect(()=>{
   const key=e=>{if(e.key==="Escape"&&!busy)onClose()};
   window.addEventListener("keydown",key);return ()=>window.removeEventListener("keydown",key);
 },[busy,onClose]);
 if(!mon)return null;
 const count=key=>run.supplies?.[key]||0;
 const reference=speciesData(mon.species,mon.form);
 const usable=run.phase!=="battle"&&!busy;
 const apply=async()=>{
  setError("");
  const details=mode==="natureMint"?{nature}:{ability};
  const result=await onAction("item",{item:mode,targetId:mon.id,...details});
  if(result?.ok===false)setError(result.error||"Item could not be used.");
  else {setMode("details");setNature("");setAbility("");}
 };
 return createPortal(<div className="catch-summary-backdrop pyramid-detail-backdrop" onClick={e=>{if(e.target===e.currentTarget&&!busy)onClose();}}>
 <section className="panel catch-summary pyramid-mon-details" role="dialog" aria-modal="true" aria-label={monLabel(mon)+" · Pyramid Pokémon"}>
 <header className="catch-summary-heading"><span className="eyebrow">BATTLE PYRAMID · RUN COPY</span><button className="icon-button" type="button" aria-label="Close Pokémon details" disabled={busy} onClick={onClose}><Icon name="close"/></button></header>
 <div className="pyramid-detail-scroll pokemon-values pokemon-detail-values">
 <div className="values-hero pyramid-familiar-hero"><Sprite species={mon.species} form={mon.form} gender={mon.gender} shiny={mon.shiny} size={112}/><div><h2>{monLabel(mon)} <span className="pokemon-identity-marks"><GenderIcon gender={mon.gender}/>{mon.shiny&&<ShinyMark title="Shiny Pokémon"/>}</span></h2><p>#{String(reference?.number||0).padStart(3,"0")} · Level {mon.level}</p><div className="type-list">{(reference?.types||[]).map(t=><span key={t} className={"type "+t.toLowerCase()}>{t}</span>)}</div><div className="pyramid-detail-condition"><strong>{mon.hp}/{mon.maxhp} HP {mon.status?.toUpperCase()}</strong><div className="pyramid-hp"><i style={{width:(100*mon.hp/Math.max(1,mon.maxhp))+"%"}}/></div></div></div></div>
 <dl className="pokemon-detail-facts pyramid-familiar-facts">
 <div data-fact="Nature"><dt>Nature</dt><dd>{mon.nature||"—"}</dd><button type="button" className="btn secondary" disabled={!usable||!count("natureMint")} onClick={()=>{setNature("");setMode("natureMint");}}><ItemIcon id="naturemint" size={18}/> Mint ×{count("natureMint")}</button></div>
 <div data-fact="Ability"><dt>Ability</dt><dd>{mon.ability||"—"}</dd><button type="button" className="btn secondary" disabled={!usable||!count("abilityPill")||!alternates.length} onClick={()=>{setAbility(alternates.length===1?alternates[0]:"");setMode("abilityPill");}}><ItemIcon id="abilitypill" size={18}/> Pill ×{count("abilityPill")}</button></div>
 <div data-fact="Held item"><dt>Held item</dt><dd>{mon.item?<span><ItemIcon id={mon.item} size={18}/>{itemLabel(mon.item)}</span>:"None"}</dd></div>
 </dl>
 <section className="pyramid-familiar-stats" aria-label="Current run stats"><h3>Stats</h3><div className="stats-scroll"><table><thead><tr><th>Stat</th><th>Value</th><th>Base</th><th>IV</th><th>EV</th></tr></thead><tbody>{Object.entries(STAT_LABELS).map(([id,label])=><tr key={id}><th className={natureClass(mon.nature,id)}>{label}<NatureArrow nature={mon.nature} stat={id}/></th><td className={natureClass(mon.nature,id)}>{mon.stats?.[id]??(id==="hp"?mon.maxhp:"—")}</td><td>{reference?.baseStats?.[id]??"—"}</td><td>{mon.ivs?.[id]??"—"}</td><td>{mon.evs?.[id]??0}</td></tr>)}</tbody></table></div><NatureLegend nature={mon.nature} labels={STAT_LABELS}/></section>
 {mode!=="details"&&<div className="pyramid-detail-action" aria-label={itemLabel(mode)+" choices"}><h3>{itemLabel(mode)}</h3><p>{mode==="natureMint"?"Choose a different Nature. Its stat effects apply immediately for this expedition.":"Choose a different legal normal ability for this run."}</p>
 {mode==="natureMint"?<AppSelect label="New nature" value={nature} onChange={e=>setNature(e.target.value)}><option value="">Select nature</option>{NATURE_NAMES.filter(n=>n!==mon.nature).map(n=><option value={n} key={n}>{natureLabel(n)}</option>)}</AppSelect>:<div className="pyramid-ability-options">{alternates.map(a=><button type="button" key={a} className="btn secondary" aria-pressed={ability===a} onClick={()=>setAbility(a)}>{a}</button>)}</div>}
 {error&&<p role="alert">{error}</p>}<button type="button" className="btn primary" disabled={!usable||!count(mode)||(mode==="natureMint"?!nature||nature===mon.nature:!alternates.includes(ability))} onClick={apply}>Use {itemLabel(mode)}</button><button type="button" className="btn ghost" disabled={busy} onClick={()=>setMode("details")}>Cancel</button></div>}
 <section className="pyramid-familiar-moves" aria-label="Current moves"><h3>Moves</h3><div className="learned-moves detail-current-moves">{(mon.moves||[]).map(m=><div key={m.id} className={"detail-move-row move-card-surface "+(m.pp===0?"pyramid-move-empty":"")} aria-label={moveLabel(m.id)+", "+m.pp+"/"+m.maxpp+" PP"}><MoveCardContent move={{...(catalog.moves[m.id]||{name:moveLabel(m.id),type:"Normal"}),currentPP:m.pp,maxPP:m.maxpp}}/><span className="sr-only">{m.pp}/{m.maxpp} PP</span></div>)}</div></section>
 <p className="muted small">Changes affect only this expedition. Your real Pokémon and Bag stay unchanged.</p>
 </div>
 </section></div>,document.body);
}
function PyramidTeam({run,lead,setLead,onDetails,busy}){
 return <section className="panel pyramid-team-card" aria-label="Expedition team"><header className="pyramid-panel-heading"><h2>Expedition team</h2><span className="muted small">Tap for details</span></header>
 <div className="pyramid-team-grid">{asTeam(run).map(m=><div key={m.id} className="pyramid-team-member" data-lead={lead===m.id}>
 <button type="button" className="pyramid-team-mon" disabled={run.phase==="battle"} onClick={()=>onDetails(m.id)} aria-label={"View "+monLabel(m)+" · Lv. "+m.level+" details"}><div className="pyramid-team-sprite"><Sprite species={m.species} form={m.form} gender={m.gender} shiny={m.shiny} size={52}/>{m.status&&<span className="pyramid-status">{m.status.toUpperCase()}</span>}</div>
 <strong>{monLabel(m)}</strong><small className="pyramid-member-level">Lv. {m.level}</small><span className="pyramid-held-small">{m.item?<><ItemIcon id={m.item} size={15}/>{itemLabel(m.item)}</>:"No held item"}</span><div className={"pyramid-hp "+(m.hp/m.maxhp<.34?"low":m.hp/m.maxhp<.65?"mid":"")}><i style={{width:`${100*m.hp/Math.max(1,m.maxhp)}%`}}/></div><span className="pyramid-team-hp">{m.hp}/{m.maxhp} HP</span><span className="pyramid-team-pp">{ppOf(m)}/{maxPPOf(m)} PP</span></button>
 <button type="button" className="pyramid-lead-select" aria-pressed={lead===m.id} aria-label={lead===m.id?monLabel(m)+" is lead":"Set "+monLabel(m)+" as lead"} disabled={busy||m.hp<=0||run.phase==="battle"} onClick={()=>setLead(m.id)}>{lead===m.id?"✓ Lead":"Set lead"}</button>
 </div>)}</div></section>;
}
function PayoutStrip({run}){
 return <div className="pyramid-reward-strip"><span><small>Secured at checkpoint</small><b>{run.bankedBP||0} BP</b></span><span><small>At risk</small><b>{run.unbankedBP||0} BP</b></span><span><small>Next checkpoint</small><b>{run.cleared>=FULL?"Summit":"Floor "+nextCheckpoint(run.cleared)}</b></span></div>;
}
function Bag({run,busy,onAction,onDetails}){
 const [open,setOpen]=useState(false),[target,setTarget]=useState(null),[ether,setEther]=useState(false);
 const team=asTeam(run),mon=team.find(m=>m.id===target)||team[0],supplies=run.supplies||{};
 const use=(item,move)=>onAction("item",{item,targetId:mon.id,...(move?{move}:{})});
 return <section className="panel pyramid-bag" aria-label="Pyramid run-only supplies"><header className="pyramid-panel-heading"><h2>Run-only supplies</h2><button type="button" className="btn ghost pyramid-bag-open" onClick={()=>setOpen(v=>!v)}>{open?"Close bag":"Open bag"}<Icon name="chevron" size={14}/></button></header>
 <div className="pyramid-supply-grid">{Object.entries(supplies).map(([id,n])=><span key={id}><ItemIcon id={itemSprite(id)} size={22}/><b>×{n}</b><small>{itemLabel(id)}</small></span>)}</div>
 {open&&mon&&<div className="pyramid-event">
 <div className="pyramid-bag-targets">{team.map(m=><button className="btn secondary" key={m.id} aria-pressed={m.id===mon.id} onClick={()=>{setTarget(m.id);setEther(false);}}><Sprite species={m.species} shiny={m.shiny} size={32}/>{monLabel(m)}</button>)}</div>
 {Object.entries(supplies).filter(([id])=>!["ball","evolutionToken"].includes(id)).map(([id,n])=><button key={id} className="btn secondary" disabled={busy||!n||(id==="potion"&&(!mon.hp||mon.hp>=mon.maxhp))||(id==="revive"&&!!mon.hp)||(id==="antidote"&&!mon.status)||(id==="ether"&&(!mon.hp||!(mon.moves||[]).some(m=>m.pp<m.maxpp)))||(id==="abilityPill"&&!(mon.abilityOptions||[]).some(a=>a!==mon.ability))} onClick={()=>id==="ether"?setEther(true):["natureMint","abilityPill"].includes(id)?onDetails(mon.id,id):use(id)}><ItemIcon id={itemSprite(id)} size={24}/> Use {itemLabel(id)} · {n} left</button>)}
 {ether&&<div className="pyramid-move-grid">{(mon.moves||[]).map(m=><button className="btn secondary" key={m.id} disabled={busy||m.pp>=m.maxpp} onClick={()=>{setEther(false);use("ether",m.id);}}>{moveLabel(m.id)} · {m.pp}/{m.maxpp}</button>)}</div>}
 <p className="muted small">Supplies are used only between battles and never affect your real Bag.</p></div>}
 </section>;
}
function Route({run,busy,onAction,lead}){
 const nodes=run.nodes||[];
 return <section className="panel pyramid-route" aria-label="Choose your next room"><header className="pyramid-panel-heading"><h2>{nodes.length===1&&nodes[0].kind==="champion"?actLabel(actOf(run))+" Champion":nodes.length===1&&nodes[0].kind==="guardian"?"The floor guardian":"Choose your path"}</h2><span className="muted small">{nodes.length===1?"Required room":"Pick one room"}</span></header>
 <div className="pyramid-path-map" aria-hidden="true"><span className="pyramid-path-start">{run.room>1?`Room ${run.room-1} complete`:"Entry"}</span><svg viewBox="0 0 300 22" preserveAspectRatio="none"><path d={nodes.length===1?"M150 0v22":nodes.length===2?"M150 0v7H75v15m75-15h75v15":"M150 0v7H50v15m100-15h100v15M150 7v15"} fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 2"/></svg></div>
 <div className={`pyramid-path-choices ${nodes.length===1?"single":nodes.length===2?"double":""}`}>{nodes.map(n=>{const t=nodeTypes[n.kind]||nodeTypes.event;return <button type="button" key={n.id} className={`pyramid-room-choice ${t.color}${n.kind==="champion"?" pyramid-champion-node":""}`} disabled={busy} onClick={()=>onAction("choose",{nodeId:n.id,lead})}><span className="pyramid-node-icon">{n.kind==="event"?<span className="pyramid-question">?</span>:<Icon name={t.icon} size={22}/>}</span><strong>{n.label}</strong><span>{n.description}</span></button>;})}</div>
 <div className="pyramid-path-footer">{nodes.length===1&&nodes[0].kind==="champion"?"Defeat the Champion to finish this Act.":nodes.length===1?"This battle is required to clear the floor.":"Unchosen rooms are skipped."}</div></section>;
}
function SupplyShop({run,busy,onAction}){
 const [selected,setSelected]=useState(null),[draft,setDraft]=useState(1),[error,setError]=useState(""),[receipt,setReceipt]=useState(null);
 const items=run.reward?.shop?.items||[],money=run.money||0;
 const maxFor=row=>Math.max(0,Math.min(row.stock||0,row.kind==="relic"?((run.relics||[]).some(r=>r.id===row.id)?0:1):9-(run.supplies?.[row.id]||0),row.price>0?Math.floor(money/row.price):0));
 const buy=async(row,count)=>{
   setError("");setReceipt(null);
   const response=await onAction("buy",{item:row.id,quantity:count});
   if(response?.ok===false){setError(response.error||"Purchase could not be completed.");return;}
   setReceipt({id:row.id,n:count});setDraft(1);
 };
 return <section className="pyramid-shop" aria-label="Supply Shop">
 <header className="pyramid-shop-heading"><span><h3>Supply Shop</h3><small>Spend money earned in this run.</small></span><MoneyPill money={money}/></header>
 <div className="compact-item-list pyramid-shop-list">{items.map(row=>{
   const isRelic=row.kind==="relic",owned=isRelic?((run.relics||[]).some(r=>r.id===row.id)?1:0):run.supplies?.[row.id]||0,max=maxFor(row),expanded=row.id===selected,qty=Math.max(1,Math.min(draft,max));
   const reason=!row.stock?"Sold out":isRelic&&owned?"Already owned":!isRelic&&owned>=9?"Run pouch full":max===0?"Not enough run money":"";
   return <div key={row.id} className="panel compact-item-row" data-item-id={row.id}>
    <button type="button" className="compact-item-summary" aria-label={(expanded?"Close ":"Select ")+row.label} aria-expanded={expanded} disabled={busy} onClick={()=>{setSelected(expanded?null:row.id);setDraft(1);setError("");setReceipt(null);}}>
     <span className="compact-item-face"><span className="compact-item-icon"><ItemIcon fitted id={row.icon||itemSprite(row.id)} size={27}/></span><span className="compact-item-name"><strong>{row.label}</strong><small className="compact-item-caption">{isRelic?"Run-wide relic":"×"+owned+" owned"} · {row.stock?"Stock "+row.stock:"Sold out"}{receipt?.id===row.id&&<span role="status" className="trade-receipt"> ✓ +{receipt.n}</span>}</small></span><span className={"compact-item-meta "+(!max?"is-short":"")}><span>{formatMoney(row.price)}</span><Icon name={expanded?"down":"chevron"} size={14}/></span></span>
    </button>
    {expanded&&<section className="compact-item-detail mart-preview-inline pyramid-shop-item" aria-label={"Buy "+row.label}><p className="muted small">{isRelic?row.description:row.id==="natureMint"?"Choose a new Nature for a run Pokémon.":row.id==="abilityPill"?"Choose a different legal normal ability.":row.id==="evolutionToken"?"Unlock an eligible evolution during the run.":row.id==="antidote"?"Cure a run Pokémon’s status condition.":row.id==="ball"?"Attempt to recruit a defeated wild Pokémon.":ITEMS[row.id]?.text||"Run-only supply."}</p>
    {reason&&<p className="muted small" role="status">{reason}</p>}
    <div className="mart-preview-purchase">{!isRelic&&<div className="mart-preview-quantity"><Stepper name={row.label} value={qty} max={Math.max(1,max)} busy={busy||!max} onChange={setDraft}/>{max>1&&<button type="button" className="btn secondary" disabled={busy||qty>=max} onClick={()=>setDraft(max)}>Max</button>}</div>}<button type="button" className="btn primary" disabled={busy||!max} aria-label={"Buy "+qty+" "+row.label+" for "+formatMoney(qty*row.price)} onClick={()=>buy(row,qty)}>Buy <span>{formatMoney(qty*row.price)}</span></button></div>
    {error&&<p role="alert" className="mart-preview-error">{error}</p>}</section>}
   </div>;
 })}</div>
 <p className="muted small">Stock is limited. Unspent money stays in this run; it never reaches your personal wallet.</p></section>;
}
function Reward({run,busy,onAction}){
 const reward=run.reward||{},team=asTeam(run);
 const [moveOffer,setMoveOffer]=useState(null),[itemOffer,setItemOffer]=useState(null),[target,setTarget]=useState(null);
 const offer=(reward.moves||[]).find(v=>v.id===moveOffer?.id&&v.move===moveOffer?.move);
 const mon=team.find(m=>m.id===offer?.id),equipping=(reward.items||[]).includes(itemOffer);
 const recruit=reward.recruit,catchOffer=reward.catch;
 return <section className="panel pyramid-event pyramid-growth" aria-label="Growth rewards">
 <header><span className="eyebrow">FLOOR {run.floor} · RUN REWARDS</span>{!reward.shop&&<h2>{run.selected?.kind==="supply"?"Supply Shop":run.selected?.kind==="event"?"Ancient shrine":run.selected?.kind==="recovery"?"Recovery room":"Grow your team"}</h2>}{!reward.shop&&<p>All growth stays inside the Pyramid.</p>}</header>
 {reward.moneyEarned>0&&<div className="pyramid-money-earned"><Icon name="bag" size={18}/><strong>+{formatMoney(reward.moneyEarned)} earned</strong><small>Run money</small></div>}
 {reward.shop&&<SupplyShop run={run} busy={busy} onAction={onAction}/>}
 <RelicOffers run={run} busy={busy} onAction={onAction}/>
 {!reward.shop&&(run.history||[]).filter(row=>row.floor===run.floor&&row.room===run.room).slice(-5).map((row,i)=><p className="pyramid-growth-log" key={i}>{row.text}</p>)}
 {recruit?<><div className="pyramid-wild-hero"><Sprite species={recruit.species} form={recruit.form} shiny={recruit.shiny} size={72}/><span><small>RECRUIT SUCCESSFUL</small><h2>{monLabel(recruit)} · Lv. {recruit.level}</h2><small>{recruit.hp}/{recruit.maxhp} HP · No held item</small></span></div><h2>Swap a team member</h2><p>Replaced Pokémon cannot return to this run.</p>{team.map(m=><button key={m.id} className="pyramid-cache-option" disabled={busy||team.some(other=>other.id!==m.id&&other.species===recruit.species)} onClick={()=>onAction("recruit",{targetId:m.id})}><Sprite species={m.species} shiny={m.shiny} size={34}/><span><strong>Replace {monLabel(m)}</strong><small>Lv. {m.level} · {m.hp}/{m.maxhp} HP</small></span><Icon name="chevron" size={18}/></button>)}<button className="btn ghost" disabled={busy} onClick={()=>onAction("skipCatch")}>Keep current team</button></>:
 catchOffer?<><div className="pyramid-wild-hero"><Sprite species={catchOffer.species} shiny={catchOffer.shiny} size={72}/><span><small>WILD POKÉMON DEFEATED</small><h2>{speciesLabel(catchOffer.species)} · Lv. {catchOffer.level}</h2><small>{catchOffer.attempts?catchOffer.attempts+" "+(catchOffer.attempts===1?"throw":"throws")+" attempted":"Ready to recruit"}</small></span></div>
 <div className="pyramid-catch-odds"><span><small>Catch chance</small><b>{pct(catchOffer.chance)}%</b></span><span><small>Flee if failed</small><b>{pct(catchOffer.fleeChance??.15)}%</b></span><span><small>Poké Balls</small><b>{run.supplies?.ball||0}</b></span></div>
 {catchOffer.attempts>0&&<p role="status">The Pokémon broke free! It is still here.</p>}
 <p>{run.supplies?.ball?"Throw again if it stays. The flee chance increases after each failed throw.":"No Poké Balls remain. Leave this Pokémon to continue."}</p>
 <button className="btn primary" disabled={busy||!run.supplies?.ball} onClick={()=>onAction("catch")}><ItemIcon id="basic" size={26}/> {catchOffer.attempts?"Throw another Poké Ball":"Throw Poké Ball"}</button><button className="btn ghost" disabled={busy} onClick={()=>onAction("skipCatch")}>Leave wild Pokémon</button></>:["fled","exhausted","left","caught"].includes(reward.catchOutcome)&&<p className="pyramid-recruit-outcome" role="status">{reward.catchOutcome==="fled"?"The wild Pokémon fled.":reward.catchOutcome==="exhausted"?"No Poké Balls remain.":reward.catchOutcome==="left"?"You left the wild Pokémon.":reward.catchOutcome==="caught"?"Wild Pokémon caught for this expedition.":""}</p>}

 {(reward.evolutions||[]).map(e=>{const m=team.find(m=>m.id===e.id);if(!m)return null;return <div key={e.id} className="pyramid-growth-choice"><small className="eyebrow">EVOLUTION AVAILABLE</small>{e.targets.map(species=><button key={species} className="pyramid-cache-option" disabled={busy||(e.costs?.[species]||0)>(run.supplies?.evolutionToken||0)} onClick={()=>onAction("evolve",{targetId:e.id,species})}><Sprite species={species} shiny={m.shiny} size={40}/><span><strong>{monLabel(m)} → {speciesLabel(species)}</strong><small>{e.costs?.[species]?"1 evolution shard":"Free evolution"} · Run-only stats</small></span><Icon name="chevron" size={18}/></button>)}</div>})}
 {!!reward.moves?.length&&<div className="pyramid-growth-choice"><small className="eyebrow">NEW MOVES</small>{reward.moves.map(v=>{const m=team.find(m=>m.id===v.id);return m&&<button key={v.id+v.move} type="button" className="pyramid-cache-option" aria-pressed={offer?.id===v.id&&offer?.move===v.move} disabled={busy} onClick={()=>{setMoveOffer(v);setItemOffer(null);}}><Sprite species={m.species} shiny={m.shiny} size={34}/><span><strong>{moveLabel(v.move)}</strong><small>{monLabel(m)} · {catalog.moves[v.move]?.type}</small></span></button>})}
 {offer&&mon&&<div className="pyramid-move-new"><b>{moveLabel(offer.move)}</b><span>{catalog.moves[offer.move]?.type} · {catalog.moves[offer.move]?.power||"—"} PWR · {catalog.moves[offer.move]?.pp} PP</span>{(mon.moves||[]).length<4?<button className="btn primary" disabled={busy} onClick={()=>onAction("learn",{targetId:mon.id,move:offer.move})}>Learn in empty slot</button>:<><small>Replace a move:</small><div className="pyramid-move-grid">{mon.moves.map(v=><button key={v.id} className="btn secondary" disabled={busy} onClick={()=>onAction("learn",{targetId:mon.id,move:offer.move,replace:v.id})}>{moveLabel(v.id)}</button>)}</div></>}</div>}</div>}
 {!!reward.items?.length&&<div className="pyramid-growth-choice"><small className="eyebrow">HELD ITEM CACHE</small>{reward.items.map(id=><button key={id} type="button" className="pyramid-cache-option" aria-pressed={itemOffer===id} disabled={busy} onClick={()=>{setItemOffer(id);setMoveOffer(null);setTarget(team[0]?.id)}}><ItemIcon id={id} size={32}/><span><strong>{itemLabel(id)}</strong><small>{ITEMS[id]?.text||"Run-only held item"}</small></span></button>)}{equipping&&<><div className="pyramid-bag-targets">{team.map(m=><button key={m.id} className="btn secondary" aria-pressed={m.id===target} onClick={()=>setTarget(m.id)}><Sprite species={m.species} shiny={m.shiny} size={32}/>{monLabel(m)}</button>)}</div><button className="btn primary" disabled={busy||!target} onClick={()=>onAction("loot",{item:itemOffer,targetId:target})}>Equip {itemLabel(itemOffer)}</button></>}</div>}
 <p className="muted small">{reward.shop?"Continuing leaves the shop and its remaining stock behind.":"Unchosen rewards are left behind when you continue or extract."}</p>
 </section>;
}
function remainingRewards(run){
 const r=run.reward||{},labels=[];
 if(r.catch&&(run.supplies?.ball||0)>0)labels.push("wild Pokémon recruitment");
 if(r.recruit)labels.push("caught Pokémon swap");
 if(r.moves?.length)labels.push("new moves");
 if(r.evolutions?.length)labels.push("evolutions");
 if(r.items?.length)labels.push("held-item rewards");
 if(r.relicOffers?.length)labels.push("Pyramid Relic");
 return labels;
}
function ProgressActions({run,busy,onAction}){
 const [confirm,setConfirm]=useState(null);
 const floorClear=run.cleared>=run.floor,amount=(run.bankedBP||0)+(run.unbankedBP||0);
 const routeExtract=(run.phase==="route"||run.phase==="boon")&&run.room===1&&run.cleared>0&&run.cleared===run.floor-1;
 const canContinue=run.phase==="reward"||run.phase==="cleared",canExtract=floorClear&&canContinue||routeExtract;
 const unresolved=remainingRewards(run),nextAct=actLabel(actOf(run)+1);
 if(!canContinue&&!canExtract)return null;
 const label=floorClear?(run.cleared===FULL?"Finish expedition":isChampionFloor(run)?"Continue to "+nextAct:"Descend to Floor "+(run.floor+1)):"Continue to Room "+((run.room||1)+1);
 const go=action=>{if(action==="extract"||unresolved.length){setConfirm(action);}else onAction(action);};
 return <section className="pyramid-progress-actions" aria-label="Expedition progression">
 {canContinue&&<button type="button" className="btn primary pyramid-continue" disabled={busy} onClick={()=>go("descend")}>{label}<Icon name="chevron" size={18}/></button>}
 {canExtract&&<button type="button" className="btn secondary pyramid-extract" disabled={busy} onClick={()=>go("extract")}>Extract · +{amount} BP</button>}
 {canContinue&&<p className="pyramid-progress-note">{floorClear?(run.cleared===FULL?"All Acts completed. Finalize secured rewards.":"HP, PP and status carry forward. A loss forfeits unbanked BP."):run.reward?.shop?"Continuing closes the shop.":"Unchosen rewards are left behind."}{unresolved.length>0&&" "+unresolved.length+" optional reward "+(unresolved.length===1?"type":"types")+" left."}</p>}
 {confirm&&createPortal(<div className="catch-summary-backdrop" onClick={e=>{if(e.target===e.currentTarget&&!busy)setConfirm(null);}}><section className="panel catch-summary pyramid-skip-modal" role="dialog" aria-modal="true" aria-label={confirm==="extract"?"Confirm extraction":"Continue without rewards?"}>
 <h2>{confirm==="extract"?"Extract now?":"Continue without rewards?"}</h2>
 <p className="muted">{confirm==="extract"?"Leave the expedition with "+amount+" BP. Your run-team progress, supplies and money are discarded.":"These optional choices will be lost when you continue:"}</p>
 {unresolved.length>0&&<ul>{unresolved.map(x=><li key={x}>{x}</li>)}</ul>}
 <button type="button" className="btn primary" disabled={busy} onClick={async()=>{const response=await onAction(confirm);if(response?.ok!==false)setConfirm(null);}}>{confirm==="extract"?"Extract":"Continue anyway"}</button>
 <button type="button" className="btn secondary" disabled={busy} onClick={()=>setConfirm(null)}>Stay here</button></section></div>,document.body)}
 </section>;
}
export default function BattlePyramid({player,pyramid,busy,error,onAction,onBack,onResume}){
 const run=pyramid?.run,last=pyramid?.lastRun;
 const [leadId,setLeadId]=useState(null),[confirm,setConfirm]=useState(false),[detail,setDetail]=useState(null);
 const showDetails=(id,mode="details")=>setDetail({id,mode});
 const detailMon=run?.team?.find(m=>m.id===detail?.id);
 const lead=run?.team?.find(m=>m.id===leadId&&m.hp>0)?.id||run?.team?.find(m=>m.hp>0)?.id;
 return <section className="region-browser pyramid-page"><header className="subpage-heading pyramid-page-heading"><BackButton label="Back to Battle Frontier" onClick={onBack}/><h1 className="page-title"><Icon name="battle" size={24}/> Battle Pyramid</h1></header>
 {error&&<p role="alert" className="battle-action-error">{error}</p>}
 {!run?last?<FrontierResultCard label="Pyramid expedition result" title={last.reason==="defeat"||last.reason==="abandoned"?"Expedition ended":last.reason==="victory"?"Summit conquered":"Safe extraction"} subtitle={"Completed "+last.cleared+" floors · "+(last.champions||[]).length+"/3 Champions"} bp={last.bankedBP||0} total={player.tower?.bp} progress={{total:3,done:(last.champions||[]).length,text:last.cleared+" of "+FULL+" floors cleared"}} streak={last.cleared} best={pyramid.best||last.cleared} statsLabels={["Floors cleared","Best floor"]} notes={[...((last.relics||[]).length?["Relics discovered: "+last.relics.length]:[]),...((last.champions||[]).length?[(last.champions||[]).map(a=>actLabel(a)+" Champion").join(" • ")+" defeated"]:[]),...(last.forfeitedBP?[`${last.forfeitedBP} unbanked BP forfeited`]:[]),...(last.cappedBP?[`${last.cappedBP} BP exceeded the daily cap` ]:[]),...(Number.isFinite(last.moneyEarned)?["Run money earned "+formatMoney(last.moneyEarned)+" · spent "+formatMoney(last.moneySpent)]:[]),...(last.moneyDiscarded?["Unspent "+formatMoney(last.moneyDiscarded)+" left behind"]:[])]} footnote="Your Pokémon, personal Bag and wallet are unchanged. Remaining Pyramid supplies and money stay behind." onDone={onBack} doneLabel="Return to Frontier"/>:<section className="panel pyramid-event"><h2>No expedition active</h2><button className="btn primary" onClick={onBack}>Back to Frontier</button></section>:<>
 <FloorHero run={run}/><ProgressActions key={run.floor+":"+run.room+":"+run.phase} run={run} busy={busy} onAction={onAction}/><RelicStrip run={run}/><div className="pyramid-content-grid"><div className="pyramid-main-column">
 {run.phase==="boon"&&<BoonSelect key={actOf(run)} run={run} busy={busy} onAction={onAction}/>}
 {run.phase==="route"&&<Route run={run} busy={busy} onAction={onAction} lead={lead}/>}
 {run.phase==="battle"&&<section className="panel pyramid-event"><h2>Battle in progress</h2><p>Your battle is saved. Resume from where you stopped.</p><button className="btn primary" disabled={busy} onClick={onResume}>Resume battle</button></section>}
 {run.phase==="reward"&&<Reward key={run.floor+":"+run.room} run={run} busy={busy} onAction={onAction}/>}

 {!!run.history?.length&&<details className="panel pyramid-history"><summary>Expedition log</summary>{run.history.slice(-8).reverse().map((row,i)=><p key={i}>{typeof row==="string"?row:row.text||row.label||row.message||row.kind}</p>)}</details>}
 <PayoutStrip run={run}/><ActiveBoons run={run}/></div><div className="pyramid-side-column"><PyramidTeam run={run} lead={lead} setLead={setLeadId} onDetails={showDetails} busy={busy}/>{run.phase!=="battle"&&<Bag key={run.floor} run={run} busy={busy} onAction={onAction} onDetails={showDetails}/>}</div></div>
 {detailMon&&<MonDetails key={detail.id+":"+detail.mode} mon={detailMon} run={run} busy={busy} onAction={onAction} onClose={()=>setDetail(null)} initialMode={detail.mode}/>}
 <button className="btn ghost pyramid-pause" disabled={busy} onClick={onBack}>Save & pause</button>
 <button className="btn ghost pyramid-pause" disabled={busy} onClick={()=>setConfirm(v=>!v)}>Abandon run</button>{confirm&&<section className="panel pyramid-event"><p>Abandon this expedition? Keep secured BP only; all unbanked BP is forfeited.</p><button className="btn danger" disabled={busy} onClick={()=>onAction("abandon")}>Abandon expedition</button><button className="btn ghost" onClick={()=>setConfirm(false)}>Cancel</button></section>}</>}
 </section>;
}
