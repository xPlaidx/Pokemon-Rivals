import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon, Sprite } from "./art";
import MoveCardContent from "./MoveCardContent";
import {MoveInfoModal} from "./MoveManager";
import {holdTip} from "./Tips";
import { natureClass, NatureArrow, NatureLegend } from "./NatureMark";
import { MoneyPill, Stepper } from "./PokeMart";
import { formatMoney } from "../shared/money.js";
import { BackButton, SwipePage } from "./ui";
import { ItemIcon } from "./item-art";
import FrontierFacilityCard from "./FrontierFacilityCard";
import PyramidExpeditionResult from "./PyramidExpeditionResult";
import PyramidRewardDraft, {pendingDraft,PyramidRarity,pyramidRarityOf} from "./PyramidRewardDraft";
import PyramidEvolutionMoves,{pendingEvolutionMoves} from "./PyramidEvolutionMoves";
import PyramidRouteMap from "./PyramidRouteMap";
import BattleStage from "./BattleStage";
import { restoredPyramidCapture,pyramidStageBattle } from "./pyramid-capture-presentation";
import { speciesLabel, speciesData, catalog } from "../shared/game-data.js";
import { ITEMS } from "../shared/items.js";
import { PYRAMID_START_SUPPLIES, pyramidStarterKitLabel, pyramidBallCount, pyramidBallOptions, PYRAMID_BALL_TYPES } from "../shared/battle-pyramid.js";
import { nextReset } from "../shared/reset-clock.js";
import ActiveTraitDialog from "./ActiveTraitDialog.jsx";
import {PokemonIdentityHero,PokemonNicknameControl} from "./pokemon-values.jsx";
import "./battle-pyramid.css";
import "./pyramid-summary.css";

const FULL=30, ACT_LENGTH=10;
const ACT_ROMAN=["I","II","III"];
const ACT_NAMES=["The Sunken Halls","The Hidden Chambers","The Ancient Sanctum"];
const FLOOR_BP=[2,2,2,3,3,3,4,4,4,6,3,3,3,3,3,4,4,4,4,8,4,4,4,4,4,4,4,5,5,10];
const actOf=run=>run.act||Math.max(1,Math.min(3,Math.ceil((run.floor||1)/ACT_LENGTH)));
const actFloorOf=run=>run.actFloor||((run.floor-1)%ACT_LENGTH)+1;
const actLabel=act=>"Act "+(ACT_ROMAN[act-1]||act);
const isChampionFloor=run=>actFloorOf(run)===ACT_LENGTH;
const nextCheckpoint=cleared=>[3,6,10,13,16,20,23,26,30].find(n=>n>cleared);

export function PyramidArt() {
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
const itemLabel=id=>id==="antidote"?"Status Cure":id==="natureMint"?"Nature Mint":id==="abilityPill"?"Ability Pill":id==="evolutionToken"?"Evolution shard":id==="ball"?"Poké Ball":id==="greatBall"?"Great Ball":id==="ultraBall"?"Ultra Ball":ITEMS[id]?.name||id;
const itemSprite=id=>id==="natureMint"?"naturemint":id==="abilityPill"?"abilitypill":id==="evolutionToken"?"linking_cord":id==="ball"?"basic":id==="greatBall"?"great":id==="ultraBall"?"ultra":id;
const kitSupplyOrder=["potion","superpotion","hyperpotion","maxpotion","ether","maxether","antidote","ball","greatBall","ultraBall","revive","maxrevive","evolutionToken","natureMint","abilityPill"];
const displaySupplies=supplies=>Object.entries(supplies||{}).filter(([,n])=>n>0).sort(([a],[b])=>kitSupplyOrder.indexOf(a)-kitSupplyOrder.indexOf(b));
export function PyramidKitContents({supplies=PYRAMID_START_SUPPLIES,showNames=false}={}){
 return <span className={showNames?"pyramid-kit-contents named":"pyramid-kit-contents"}>{displaySupplies(supplies).map(([id,n])=><span key={id} title={n+" "+itemLabel(id)+(n!==1?"s":"")}><ItemIcon id={itemSprite(id)} size={22}/>{showNames?<span>{n} {itemLabel(id)}{n!==1?"s":""}</span>:<><b aria-hidden="true">×{n}</b><span className="pyramid-kit-sr">{n} {itemLabel(id)}{n!==1?"s":""}</span></>}</span>)}</span>;
}
export function PyramidStarterSupplies({supplies=PYRAMID_START_SUPPLIES,compact=false}={}){
 if(compact)return <details className="pyramid-entry-kit" aria-label="Free starter supplies"><summary><strong>Starter kit</strong><span className="pyramid-kit-icons">{displaySupplies(supplies).map(([id,n])=><span key={id} title={n+" "+itemLabel(id)}><ItemIcon id={itemSprite(id)} size={20}/><b>×{n}</b></span>)}</span><Icon name="chevron" size={16}/></summary><div className="pyramid-kit-names">{Object.entries(supplies).filter(([,n])=>n>0).map(([id,n])=><span key={id}>{n} {itemLabel(id)}{n!==1?"s":""}</span>)}</div></details>;
 return <section className="pyramid-starter-pack" aria-label="Free starter supplies"><header><strong>Free starter pack</strong><small>Provided on entry</small></header><div>{Object.entries(supplies).filter(([,n])=>n>0).map(([id,n])=><span key={id}><ItemIcon id={itemSprite(id)} size={20}/>{n} {itemLabel(id)}{n!==1?"s":""}</span>)}</div></section>;
}
const moveLabel=id=>catalog.moves[id]?.name||id;
const monLabel=m=>m.nickname||speciesLabel(m.species);
const ppOf=m=>(m.moves||[]).reduce((sum,v)=>sum+Math.max(0,v.pp||0),0);
const maxPPOf=m=>(m.moves||[]).reduce((sum,v)=>sum+Math.max(0,v.maxpp||0),0);
const asTeam=run=>run?.team||[];
const nodeTypes={
 trainer:{icon:"battle",color:"red"}, wild:{icon:"battle",color:"purple"},
 elite:{icon:"battle",color:"amber"}, supply:{icon:"bag",color:"green"},
 event:{icon:"help",color:"purple"}, recovery:{icon:"bag",color:"green"}, guardian:{icon:"battle",color:"amber"}, champion:{icon:"battle",color:"amber"}
};

export const hasPyramidDaily=pyramid=>pyramid?.dailySeedVersion===1&&pyramid?.rewardDraftVersion===1;
export const pyramidDailyAvailable=pyramid=>Boolean(pyramid?.dailyEntry?.eligible&&!pyramid.dailyEntry.used);
function DailyTimer({entry}){
 const [now,setNow]=useState(Date.now);
 useEffect(()=>{const id=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(id)},[]);
 // Use the authoritative server reset if available. A stale/skewed client
 // must not advertise a multi-day timer; the server decides eligibility.
 const server=entry?.resetAt,expired=Number.isFinite(server)&&server<=now,reset=Number.isFinite(server)&&server-now<26*3600000?server:nextReset(now);
 const seconds=Math.max(0,Math.ceil((reset-now)/1000)),template=[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,"0")).join(":");
 return <span className="pyramid-daily-timer" role="timer" aria-live="off">{expired?"Refreshing climb…":<>Resets in <strong>{template}</strong></>}</span>;
}
export function PyramidDailyEntry({pyramid,legendaryCount=0,showLegendaryLimit=true,compact=false,showTimer=true}){
 if(!hasPyramidDaily(pyramid))return null;
 const eligible=pyramidDailyAvailable(pyramid),entryCost=(pyramid.entryTickets??(eligible?1:0))>0?"1 Ticket":"Free";
 if(compact)return <section className="pyramid-entry-eligibility" aria-label={eligible?"BP-eligible climb entry":"Repeat climb entry"}><span className="pyramid-entry-bp" data-eligible={eligible}>{entryCost}</span>{showTimer&&<DailyTimer entry={pyramid.dailyEntry}/>}</section>;
 return <section className="pyramid-daily-entry" aria-label={eligible?"BP-eligible climb entry":"Repeat climb entry"}>
   <header><strong>{eligible?"BP-eligible climb":"Repeat climb"}</strong><span className="pyramid-daily-mode" data-practice={!eligible}>{entryCost}</span></header>
   <p>{eligible?"The first daily climb costs one ticket and can earn BP.":"Subsequent climbs are free and have fresh routes."}</p>
   {eligible&&showLegendaryLimit&&<p role="status" className="small" style={{color:legendaryCount>1?"var(--danger, #f58a84)":undefined}}>Legendary / mythical starters: <strong>{legendaryCount}/1</strong></p>}
   <DailyTimer entry={pyramid.dailyEntry}/>
 </section>;
}
export function PyramidTile({busy,pyramid,onOpen}){
 const daily=hasPyramidDaily(pyramid),available=pyramidDailyAvailable(pyramid),collectionReady=pyramid.collectionVersion===1&&Array.isArray(pyramid.collection);
 return <FrontierFacilityCard facility="pyramid" name="Battle Pyramid" art={<PyramidArt/>} busy={busy||(!pyramid.unlocked&&!pyramid.run)} onOpen={onOpen}>
 <span className="frontier-facility-content">
   <span className="frontier-facility-heading"><span className="frontier-facility-title">Battle Pyramid</span><span className="frontier-facility-cost">{pyramid.run?"Resume":!pyramid.unlocked?"Locked":!collectionReady?"Update needed":daily?((pyramid.entryTickets??(available?1:0))>0?"1 Ticket":"Free"):pyramid.freeToday?"Free":"1 Ticket"}</span><Icon name="chevron" size={20} className="frontier-facility-chevron"/></span>
   {!pyramid.unlocked&&!pyramid.run&&<span className="frontier-facility-subtitle">Unlock after becoming Sinnoh Champion.</span>}
   <span className="frontier-facility-stats"><span data-primary="true"><small>Best floor</small><strong>{pyramid.best||"—"}</strong></span><span><small>Depth</small><strong>30 floors</strong></span><span><small>Acts</small><strong>{(pyramid.champions||[]).length||0}/3</strong></span></span>
 {["silver","gold"].some(m=>pyramid.symbols?.[m])&&<span className="frontier-passport-marks facility-earned-marks">{["silver","gold"].filter(m=>pyramid.symbols?.[m]).map(m=><span key={m} data-metal={m}>{m==="silver"?"Silver":"Gold"} Print</span>)}</span>}
 </span></FrontierFacilityCard>;
}
function FloorHero({run}){
 const act=actOf(run),offset=(act-1)*ACT_LENGTH,stage=actFloorOf(run),practice=run.rewardEligible===false,daily=typeof run.rewardEligible==="boolean";
 return <section className="panel pyramid-hero pyramid-hero-clean" data-act={act} data-daily={daily||undefined} aria-label={"Floor "+run.floor+" of "+FULL}><div className="pyramid-hero-art"><PyramidArt/></div>
 <div className="pyramid-hero-content"><div><span className="eyebrow">{actLabel(act)} · {ACT_NAMES[act-1]}</span><h2>Floor {run.floor}<small> / {FULL}</small></h2></div><span className="pyramid-run-wallet" aria-label={"Run-only balance "+formatMoney(run.money)}><small>Run money</small><MoneyPill money={run.money}/></span></div>
 <div className="pyramid-floor-track" aria-label={actLabel(act)+" floor progress"}>{Array.from({length:ACT_LENGTH},(_,i)=>{const floor=offset+i+1;return <i key={floor} className={(floor<=run.cleared?"done":floor===run.floor?"current":"")+(i===9?" champion-floor":"")} title={i===9?actLabel(act)+" Champion":"Floor "+floor}>{floor}</i>})}</div>
 <div className="pyramid-hero-foot"><strong>{run.cleared>=run.floor?"Cleared":isChampionFloor(run)?"Champion floor":practice?"Choose a path":"Floor reward"}{practice?"":" · "+(run.cleared>=run.floor?"+":"")+(FLOOR_BP[run.floor-1]||0)+" BP"}</strong>{!run.rewardDraft&&run.room!=null&&<small>Room {run.room}</small>}</div>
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
 return <section className="panel pyramid-relic-strip" aria-label="Active Pyramid Relics"><header><strong>Pyramid Relics</strong><small>Tap to inspect · {relics.length}</small></header><div className="pyramid-relic-icons">{relics.map(r=><button type="button" key={r.id} aria-label={"Inspect "+r.label} title={r.label+" · "+pyramidRarityOf(r.rarity)} data-rarity={pyramidRarityOf(r.rarity)} className="pyramid-rarity-card" onClick={()=>setSelected(r.id)}><ItemIcon fitted id={r.icon} size={30}/><small>{r.label}</small></button>)}</div>
 {relic&&createPortal(<div className="catch-summary-backdrop" onClick={e=>{if(e.target===e.currentTarget)setSelected(null);}}><section className="panel catch-summary pyramid-relic-popup" role="dialog" aria-modal="true" aria-label={relic.label}><header className="catch-summary-heading"><span className="eyebrow">PYRAMID RELIC</span><button className="icon-button" type="button" aria-label="Close relic" onClick={()=>setSelected(null)}><Icon name="close"/></button></header><div className="pyramid-relic-hero"><ItemIcon fitted id={relic.icon} size={64}/><div><h2>{relic.label}</h2><PyramidRarity value={relic.rarity}/><p>Acquired on Floor {relic.floor||"—"}</p></div></div><p>{relic.description}</p><small className="muted">Passive effects last for this expedition only.</small><button type="button" className="btn primary" onClick={()=>setSelected(null)}>Got it</button></section></div>,document.body)}
 </section>;
}
function RelicOffers({run,busy,onAction}){
 const offers=run.reward?.relicOffers||[],[selected,setSelected]=useState(null),choice=offers.find(x=>x.id===selected);
 if(!offers.length)return null;
 return <section className="pyramid-relic-offers" aria-label="Choose a Pyramid Relic"><header><span className="eyebrow">RELIC REWARD</span><h3>Pyramid Relics</h3><p>Choose one passive item for the rest of this expedition.</p></header>
 {offers.map(r=><button type="button" className="pyramid-boon-choice pyramid-relic-choice pyramid-rarity-card" data-rarity={pyramidRarityOf(r.rarity)} key={r.id} aria-pressed={selected===r.id} disabled={busy} onClick={()=>setSelected(r.id)}><span className="pyramid-boon-icon"><ItemIcon fitted id={r.icon} size={32}/></span><span><span className="pyramid-rarity-title"><strong>{r.label}</strong><PyramidRarity value={r.rarity}/></span><small>{r.description}</small></span><Icon name={selected===r.id?"check":"chevron"} size={17}/></button>)}
 <button className="btn primary" type="button" disabled={busy||!choice} onClick={()=>onAction("relic",{relicId:choice.id})}>{choice?"Take "+choice.label:"Select one relic"}</button></section>;
}
const STAT_LABELS={hp:"HP",atk:"Attack",def:"Defense",spa:"Sp. Attack",spd:"Sp. Defense",spe:"Speed"};
const pct=chance=>Number.isFinite(chance)?Math.round(chance>1?chance:chance*100):0;
function MonDetails({mon,run,busy,onAction,onClose,initialMode="details"}){
 const [mode,setMode]=useState(initialMode),[error,setError]=useState(""),[editingNickname,setEditingNickname]=useState(false),[moveInfo,setMoveInfo]=useState(null);
 const alternates=[...new Set(mon?.abilityOptions||[])].filter(a=>a!==mon?.ability);
 useEffect(()=>{
   const key=e=>{if(e.key==="Escape"&&moveInfo){setMoveInfo(null);return;}if(e.key==="Escape"&&!busy&&mode==="details")onClose()};
   window.addEventListener("keydown",key);return ()=>window.removeEventListener("keydown",key);
 },[busy,onClose,mode,moveInfo]);
 if(!mon)return null;
 const count=key=>run.supplies?.[key]||0,reference=speciesData(mon.species,mon.form),usable=run.phase!=="battle"&&!busy;
 const identity={...mon,number:reference?.number||0,types:reference?.types||[]};
 const startTrait=kind=>{setEditingNickname(false);setError("");setMode(kind);};
 const startNickname=()=>{setMode("details");setError("");setEditingNickname(v=>!v);};
 const validateNickname=value=>[...value.trim().normalize("NFC")].length>12||/[\p{Cc}\p{Cf}<>|]/u.test(value)?"Use a nickname of up to 12 characters.":"";
 const saveNickname=async nickname=>{
  if(!usable||validateNickname(nickname))return false;setError("");
  const result=await onAction("nickname",{targetId:mon.id,nickname});
  if(result?.ok===false){setError(result.error||"Nickname could not be saved.");return false;}
  return true;
 };
 const apply=async(kind,value)=>onAction("item",{item:mode,targetId:mon.id,[kind]:value});
 return createPortal(<div className="modal-backdrop pyramid-detail-backdrop" onClick={e=>{if(e.target===e.currentTarget&&!busy&&mode==="details")onClose();}}>
 <SwipePage back={()=>{if(!busy&&mode==="details")onClose();}} className="panel modal detail-modal pyramid-mon-details" role="dialog" aria-modal="true" aria-label={monLabel(mon)+" · Pyramid Pokémon"}>
 <div className="panel-heading"><h2>Pokémon details</h2><button className="icon-button" type="button" aria-label="Close Pokémon details" disabled={busy} onClick={onClose}><Icon name="close"/></button></div>
 <div className="pyramid-detail-scroll pokemon-values pokemon-detail-values">
 <PokemonIdentityHero pokemon={identity} className="pyramid-familiar-hero" spriteSize={132} levelCap={null} onEditNickname={startNickname} editingNickname={editingNickname} nicknameDisabled={!usable} afterLevel={mon.sourceBuildName&&<small className="muted">Source build: {mon.sourceBuildName}</small>}><div className="pyramid-detail-condition"><strong>{mon.hp}/{mon.maxhp} HP {mon.status?.toUpperCase()}</strong><div className="pyramid-hp"><i style={{width:(100*mon.hp/Math.max(1,mon.maxhp))+"%"}}/></div></div></PokemonIdentityHero>
 {editingNickname&&<PokemonNicknameControl pokemon={identity} className="pyramid-nickname-control" onNickname={saveNickname} busy={!usable} validate={validateNickname} error={error} onCloseNickname={()=>{setEditingNickname(false);setError("");}}/>}
 <dl className="pokemon-detail-facts pyramid-familiar-facts">
 <div data-fact="Nature"><dt>Nature</dt><dd><button type="button" className="ability-info-button" aria-label={"Choose nature: "+(mon.nature||"—")} aria-haspopup="dialog" onClick={()=>startTrait("natureMint")}>{mon.nature||"—"}</button></dd></div>
 <div data-fact="Ability"><dt>Ability</dt><dd><button type="button" className="ability-info-button" aria-label={"Choose ability: "+(mon.ability||"—")} aria-haspopup="dialog" onClick={()=>startTrait("abilityPill")}>{mon.ability||"—"}</button></dd></div>
 <div data-fact="Held item"><dt>Held item</dt><dd>{mon.item?<span><ItemIcon id={mon.item} size={18}/>{itemLabel(mon.item)}</span>:"None"}</dd></div>
 </dl>
 {mode!=="details"&&<ActiveTraitDialog key={mon.id+mode} pokemon={identity} kind={mode==="natureMint"?"nature":"ability"} busy={busy} blocked={!usable} pyramidRun={{stock:count(mode),initialSelection:initialMode==="abilityPill"&&mode==="abilityPill"?alternates[0]:null}} onSave={apply} onClose={()=>setMode("details")}/>}
 <section className="pyramid-familiar-stats" aria-label="Current run stats"><h3>Stats</h3><div className="stats-scroll"><table><thead><tr><th>Stat</th><th>Value</th><th>Base</th><th>IV</th><th>EV</th></tr></thead><tbody>{Object.entries(STAT_LABELS).map(([id,label])=><tr key={id}><th className={natureClass(mon.nature,id)}>{label}<NatureArrow nature={mon.nature} stat={id}/></th><td className={natureClass(mon.nature,id)}>{mon.stats?.[id]??(id==="hp"?mon.maxhp:"—")}</td><td>{reference?.baseStats?.[id]??"—"}</td><td>{mon.ivs?.[id]??"—"}</td><td>{mon.evs?.[id]??0}</td></tr>)}</tbody></table></div><NatureLegend nature={mon.nature} labels={STAT_LABELS}/></section>

 <section className="pyramid-familiar-moves" aria-label="Current moves"><h3>Moves</h3><div className="learned-moves detail-current-moves">{(mon.moves||[]).map(m=>{const info={...(catalog.moves[m.id]||{id:m.id,name:moveLabel(m.id),type:"Normal"}),currentPP:m.pp,maxPP:m.maxpp};return <button type="button" key={m.id} className={"detail-move-row move-card-surface "+(m.pp===0?"pyramid-move-empty":"")} aria-label={moveLabel(m.id)+", "+m.pp+"/"+m.maxpp+" PP"} aria-haspopup="dialog" {...holdTip(()=>setMoveInfo(info))} onClick={()=>setMoveInfo(info)}><MoveCardContent move={info}/><span className="move-card-info" aria-hidden="true"><Icon name="info" size={22}/></span><span className="sr-only">{m.pp}/{m.maxpp} PP</span></button>})}</div></section>
 {moveInfo&&<MoveInfoModal info={moveInfo} species={mon.species} onClose={()=>setMoveInfo(null)}/>}

 <p className="muted small">Run traits and supplies affect only this expedition. Your real Pokémon and Bag stay unchanged.</p>
 </div>
 </SwipePage></div>,document.body);
}
function PyramidTeam({run,lead,setLead,onDetails,busy,target,onTarget}){
 return <section className="panel pyramid-team-card" aria-label="Expedition team"><header className="pyramid-panel-heading"><h2>Expedition team</h2><span className="muted small">{target?"Tap again for details":"Tap to select"}</span></header>
 <div className="pyramid-team-grid">{asTeam(run).map(m=><div key={m.id} className="pyramid-team-member" data-lead={lead===m.id} data-target={target===m.id}>
 <button type="button" className="pyramid-team-mon" disabled={run.phase==="battle"||busy} aria-pressed={target===m.id} onClick={()=>target===m.id?onDetails(m.id):onTarget(m.id)} aria-label={target===m.id?"View "+monLabel(m)+" · Lv. "+m.level+" details":"Select "+monLabel(m)+" for items"}><div className="pyramid-team-sprite"><Sprite species={m.species} form={m.form} gender={m.gender} shiny={m.shiny} size={52}/>{target===m.id&&<span className="pyramid-target-mark" aria-hidden="true"><Icon name="check" size={12}/></span>}{m.status&&<span className="pyramid-status">{m.status.toUpperCase()}</span>}</div>
 <strong>{monLabel(m)}</strong><small className="pyramid-member-level">Lv. {m.level}</small><span className="pyramid-held-small">{m.item?<><ItemIcon id={m.item} size={15}/>{itemLabel(m.item)}</>:null}</span><div className={"pyramid-hp "+(m.hp/m.maxhp<.34?"low":m.hp/m.maxhp<.65?"mid":"")}><i style={{width:`${100*m.hp/Math.max(1,m.maxhp)}%`}}/></div><span className="pyramid-team-hp">{m.hp}/{m.maxhp} HP</span><span className="pyramid-team-pp">{ppOf(m)}/{maxPPOf(m)} PP</span></button>
 <button type="button" className="pyramid-lead-select" aria-pressed={lead===m.id} aria-label={lead===m.id?monLabel(m)+" is lead":"Set "+monLabel(m)+" as lead"} disabled={busy||m.hp<=0||run.phase==="battle"} onClick={()=>setLead(m.id)}>{lead===m.id?"✓ Lead":"Set lead"}</button>
 </div>)}</div></section>;
}
function PayoutStrip({run}){
 if(run.rewardEligible===false)return null;
 return <div className="pyramid-reward-strip"><span><small>Secured at checkpoint</small><b>{run.bankedBP||0} BP</b></span><span><small>At risk</small><b>{run.unbankedBP||0} BP</b></span><span><small>Next checkpoint</small><b>{run.cleared>=FULL?"Summit":"Floor "+nextCheckpoint(run.cleared)}</b></span></div>;
}
function Bag({run,busy,onAction,onDetails,target,onTarget}){
 const [open,setOpen]=useState(false),[ether,setEther]=useState(null);
 const team=asTeam(run),mon=team.find(m=>m.id===target),supplies=displaySupplies(run.supplies),usable=supplies.filter(([id])=>!["evolutionToken",...PYRAMID_BALL_TYPES.map(b=>b.id)].includes(id));
 useEffect(()=>setEther(null),[target]);
 const use=(item,move)=>mon&&onAction("item",{item,targetId:mon.id,...(move?{move}:{})});
 const cannotUse=(id,n)=>busy||!mon||!n||(["potion","superpotion","hyperpotion","maxpotion"].includes(id)&&(!mon.hp||mon.hp>=mon.maxhp))||(["revive","maxrevive"].includes(id)&&!!mon.hp)||(id==="antidote"&&!mon.status)||(["ether","maxether"].includes(id)&&(!mon.hp||!(mon.moves||[]).some(m=>m.pp<m.maxpp)))||(id==="abilityPill"&&!(mon.abilityOptions||[]).some(a=>a!==mon.ability));
 const apply=id=>["ether","maxether"].includes(id)?setEther(id):["natureMint","abilityPill"].includes(id)?onDetails(mon.id,id):use(id);
 const toggle=()=>{if(!open&&!mon&&team[0])onTarget(team[0].id);setOpen(v=>!v);setEther(null);};
 return <section className="panel pyramid-bag" aria-label="Pyramid run-only supplies"><header className="pyramid-panel-heading"><h2>Run-only supplies</h2>{usable.length>0&&<button type="button" className="btn secondary pyramid-bag-open" aria-expanded={open} onClick={toggle}>{open?"Close bag":"Open bag"}<Icon name={open?"down":"chevron"} size={15}/></button>}</header>
 {run.floor===1&&run.room===1&&run.phase==="boon"&&<p className="pyramid-start-note">Your free starter pack{run.starterKit?" · "+pyramidStarterKitLabel(run.starterKit):""}, provided on entry. Your personal Bag is untouched.</p>}
 {mon&&usable.length>0&&<p className="pyramid-bag-selection" aria-live="polite"><Icon name="check" size={14}/> Use on <strong>{monLabel(mon)}</strong></p>}
 {!supplies.length?<p className="pyramid-start-note">No supplies remaining. Find more in the Pyramid or buy them at Supply Shops.</p>:<div className="pyramid-supply-grid">{supplies.map(([id,n])=>{const content=<><ItemIcon id={itemSprite(id)} size={22}/><b>×{n}</b><small>{itemLabel(id)}</small></>;return !open&&mon&&usable.some(([k])=>k===id)?<button key={id} type="button" className="pyramid-supply-use" aria-label={"Use "+itemLabel(id)+" on "+monLabel(mon)} disabled={cannotUse(id,n)} onClick={()=>apply(id)}>{content}</button>:<span key={id} data-inapplicable={mon&&(!usable.some(([k])=>k===id)||cannotUse(id,n))||undefined} aria-label={mon&&!usable.some(([k])=>k===id)?itemLabel(id)+", "+n+", not usable on "+monLabel(mon):undefined}>{content}</span>;})}</div>}
 {open&&mon&&usable.length>0&&<div className="pyramid-event">
 {usable.map(([id,n])=><button key={id} className="btn secondary" disabled={cannotUse(id,n)} onClick={()=>apply(id)}><ItemIcon id={itemSprite(id)} size={24}/> Use {itemLabel(id)} · {n} left</button>)}

 <p className="muted small">Supplies are used only between battles and never affect your real Bag.</p></div>}
 {ether&&mon&&usable.some(([id])=>id===ether)&&createPortal(<div className="catch-summary-backdrop" onClick={e=>{if(e.target===e.currentTarget&&!busy)setEther(null);}}><section className="panel catch-summary pyramid-end-dialog pyramid-ether-dialog" role="dialog" aria-modal="true" aria-label={"Restore PP for "+monLabel(mon)}>
 <h2>{itemLabel(ether)}</h2><div className="pyramid-ether-target"><Sprite species={mon.species} form={mon.form} gender={mon.gender} shiny={mon.shiny} size={38}/><strong>{monLabel(mon)}</strong></div>
 <div className="pyramid-move-grid" aria-label="Choose a move">{(mon.moves||[]).map(m=><button type="button" className="btn secondary" key={m.id} disabled={busy||m.pp>=m.maxpp} onClick={async()=>{const r=await use(ether,m.id);if(r?.ok!==false)setEther(null);}}>{moveLabel(m.id)} · {m.pp}/{m.maxpp}</button>)}</div><button type="button" className="btn secondary" disabled={busy} onClick={()=>setEther(null)}>Cancel</button></section></div>,document.body)}
 </section>;
}
function Route({run,busy,onAction,lead}){
 if(run.rewardDraft&&run.map?.nodes?.length)return <PyramidRouteMap run={run} busy={busy} onChoose={nodeId=>onAction("choose",{nodeId,lead})}/>;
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
 <header className="pyramid-shop-heading"><span><small>Available supplies</small></span><MoneyPill money={money}/></header>
 <div className="compact-item-list pyramid-shop-list">{items.map(row=>{
   const isRelic=row.kind==="relic",owned=isRelic?((run.relics||[]).some(r=>r.id===row.id)?1:0):run.supplies?.[row.id]||0,max=maxFor(row),expanded=row.id===selected,qty=Math.max(1,Math.min(draft,max));
   const reason=!row.stock?"Sold out":isRelic&&owned?"Already owned":!isRelic&&owned>=9?"Run pouch full":max===0?"Not enough run money":"";
   return <div key={row.id} className="panel compact-item-row" data-item-id={row.id}>
    <button type="button" className="compact-item-summary" aria-label={(expanded?"Close ":"Select ")+row.label} aria-expanded={expanded} disabled={busy} onClick={()=>{setSelected(expanded?null:row.id);setDraft(1);setError("");setReceipt(null);}}>
     <span className="compact-item-face"><span className="compact-item-icon"><ItemIcon fitted id={row.icon||itemSprite(row.id)} size={27}/></span><span className="compact-item-name"><strong>{row.label}{isRelic&&<> <PyramidRarity value={row.rarity}/></>}</strong><small className="compact-item-caption">{isRelic?"Run-wide relic":"×"+owned+" owned"} · {row.stock?"Stock "+row.stock:"Sold out"}</small></span><span className={"compact-item-meta "+(!max?"is-short":"")}><span>{formatMoney(row.price)}</span><Icon name={expanded?"down":"chevron"} size={14}/></span></span>
    </button>
    {receipt?.id===row.id&&<div className="pyramid-shop-receipt" role="status"><span className="pyramid-room-pill"><ItemIcon id={row.icon||itemSprite(row.id)} size={22}/><span>{row.label}</span><b>×{receipt.n}</b><Icon name="check" size={15}/></span></div>}
    {expanded&&<section className="compact-item-detail mart-preview-inline pyramid-shop-item" aria-label={"Buy "+row.label}><p className="muted small">{isRelic?row.description:row.id==="natureMint"?"Choose a new Nature for a run Pokémon.":row.id==="abilityPill"?"Choose a different legal normal ability.":row.id==="evolutionToken"?"Unlock an eligible evolution during the run.":row.id==="antidote"?"Cure a run Pokémon’s status condition.":row.id==="ball"?"Attempt to recruit a defeated wild Pokémon.":ITEMS[row.id]?.text||"Run-only supply."}</p>
    {reason&&<p className="muted small" role="status">{reason}</p>}
    <div className="mart-preview-purchase">{!isRelic&&<div className="mart-preview-quantity"><Stepper name={row.label} value={qty} max={Math.max(1,max)} busy={busy||!max} onChange={setDraft}/>{max>1&&<button type="button" className="btn secondary" disabled={busy||qty>=max} onClick={()=>setDraft(max)}>Max</button>}</div>}<button type="button" className="btn primary" disabled={busy||!max} aria-label={"Buy "+qty+" "+row.label+" for "+formatMoney(qty*row.price)} onClick={()=>buy(row,qty)}>Buy <span>{formatMoney(qty*row.price)}</span></button></div>
    {error&&<p role="alert" className="mart-preview-error">{error}</p>}</section>}
   </div>;
 })}</div>
 <p className="muted small">Stock is limited. Unspent money stays in this run; it never reaches your personal wallet.</p></section>;
}
// Capture is a post-defeat decision, never a path/reward-card action.
const pendingRecruit=run=>Boolean(run?.phase==="reward"&&(run.reward?.recruit||run.reward?.catch&&pyramidBallCount(run)>0));
function PyramidRecruit({run,busy,onAction}){
 const reward=run?.reward||{},team=asTeam(run),recruit=reward.recruit,offer=reward.catch,balls=pyramidBallCount(run),unlock=reward.collectionUnlock?.new?reward.collectionUnlock:null;
 const options=pyramidBallOptions(run),[chosen,setChosen]=useState(null),selected=options.find(b=>b.id===chosen)||options[0];
 if(recruit)return <section className="pyramid-recruit-result pyramid-caught-result" aria-label="Caught wild Pokémon">
   <div className="pyramid-recruit-hero"><Sprite species={recruit.species} form={recruit.form} shiny={recruit.shiny} size={50}/><div><strong>{monLabel(recruit)} · Lv. {recruit.level}</strong><small className="pyramid-caught-label">Caught!</small></div></div>
   {unlock&&<div className="pyramid-unlock-inline" role="status" aria-label="Permanent Pyramid collection unlock"><Icon name="check" size={17}/><div><strong>{speciesLabel(unlock.species)} unlocked permanently</strong><small>Available in future climbs, even if you keep your current team.</small></div></div>}
   <h4 className="pyramid-swap-heading">Swap into your team?</h4>
   <div className="pyramid-recruit-swap">{team.map(m=><button type="button" key={m.id} className="pyramid-cache-option" disabled={busy||team.some(other=>other.id!==m.id&&other.species===recruit.species)} onClick={()=>onAction("recruit",{targetId:m.id})}><Sprite species={m.species} form={m.form} shiny={m.shiny} size={32}/><span><strong>Replace {monLabel(m)}</strong><small>Lv. {m.level} · {m.hp}/{m.maxhp} HP</small></span><Icon name="chevron" size={16}/></button>)}</div>
   <button type="button" className="btn secondary pyramid-keep-team" disabled={busy} onClick={()=>onAction("skipCatch")}>Keep current team</button>
 </section>;
 if(offer&&balls>0)return <section className="pyramid-recruit-result" aria-label="Recruit defeated wild Pokémon">
  <div className="pyramid-recruit-hero"><Sprite species={offer.species} form={offer.form} shiny={offer.shiny} size={50}/><div><strong>{speciesLabel(offer.species)} · Lv. {offer.level}</strong><small aria-live="polite">{offer.attempts?"Broke free!":"Ready to catch"}</small></div><span className="pyramid-ball-count"><ItemIcon id={itemSprite(selected.id)} size={20}/> ×{selected.count}</span></div>
  {options.length>1&&<div className="pyramid-ball-options" aria-label="Choose run Poké Ball">{options.map(b=><button key={b.id} type="button" className="btn secondary" aria-pressed={b.id===selected.id} disabled={busy} onClick={()=>setChosen(b.id)}><ItemIcon id={itemSprite(b.id)} size={22}/><span>{b.name} ×{b.count}<small>{pct(b.chance)}%</small></span></button>)}</div>}
  <div className="pyramid-recruit-odds"><span>Catch <b>{pct(selected.chance)}%</b></span><span>Flee on break <b>{pct(offer.fleeChance??.15)}%</b></span></div>
  <div className="pyramid-recruit-actions"><button type="button" className="btn primary" disabled={busy} onClick={()=>onAction("catch",selected.id==="ball"?{}:{ball:selected.id})}><ItemIcon id={itemSprite(selected.id)} size={20}/>{offer.attempts&&selected.id==="ball"?"Throw again":"Throw "+selected.name}</button><button type="button" className="btn secondary" disabled={busy} onClick={()=>onAction("skipCatch")}>Leave wild Pokémon</button></div>
 </section>;
 if(["fled","exhausted","left","caught"].includes(reward.catchOutcome))return <p className="pyramid-recruit-outcome" role="status">{reward.catchOutcome==="fled"?"The wild Pokémon fled.":reward.catchOutcome==="exhausted"?"No Poké Balls remain.":reward.catchOutcome==="left"?(reward.collectionUnlock?"Current expedition team unchanged.":"You left the wild Pokémon."):"Wild Pokémon caught for this expedition."}</p>;
 return null;
}
function PyramidRewardPicker({run,busy,error,onAction,onDone}){
 const draft=pendingDraft(run),evolution=pendingEvolutionMoves(run),finished=useRef(false);
 useEffect(()=>{if(!draft&&!evolution&&!busy&&!run?.reward?.draftPending&&!finished.current){finished.current=true;onDone();}},[draft,evolution,busy,run?.reward?.draftPending,onDone]);
 return createPortal(<div className="catch-summary-backdrop pyramid-reward-picker-backdrop"><section className="panel catch-summary pyramid-reward-picker" role="dialog" aria-modal="true" aria-label={draft?"Encounter reward":"Evolution move choice"}>
  <header className="pyramid-reward-picker-head"><h2>{draft?"Floor "+run?.floor:"Evolution Moves"}</h2></header>
  {draft?<PyramidRewardDraft run={run} busy={busy} onAction={onAction} itemLabel={itemLabel} itemSprite={itemSprite}/>:<PyramidEvolutionMoves run={run} busy={busy} onAction={onAction}/>} 
  {error&&<p role="alert" className="muted small">{error}</p>}
 </section></div>,document.body);
}
export function PyramidBattleResult({result,run,busy,error,onAction,onDone}){
 const [pickerOpen,setPickerOpen]=useState(false);
 const summaryRef=useRef(null),recruiting=Boolean(run?.reward?.recruit);
 useLayoutEffect(()=>{const controls=summaryRef.current?.closest(".battle-controls");if(controls){controls.scrollTop=0;const inner=summaryRef.current?.closest(".battle-post-turn");if(inner)inner.scrollTop=0;}},[recruiting]);
 const newDraft=Boolean(run?.rewardDraft),needsPicker=pendingDraft(run)||pendingEvolutionMoves(run),capturePending=pendingRecruit(run)||Boolean(run?.reward?.draftPending);
 const summary=run?.reward?.summary||result?.summary;
 const mode=run?.rewardEligible??result?.rewardEligible??summary?.rewardEligible,practice=mode===false;
 const won=summary?.won??!result?.lost,lost=!won;
 const floor=summary?.floor??result?.floor??run?.floor??0,room=summary?.room??result?.room??run?.room;
 const champion=summary?.kind==="champion"||result?.champion,floorCleared=won&&(summary?.kind==="guardian"||champion||floor>0&&(result?.cleared??run?.cleared??0)>=floor);
 // The Guardian/Champion can supply authoritative whole-floor combat totals.
 // Older runs with no complete ledger deliberately retain the single battle.
 const tally=floorCleared&&summary?.floorTotals?summary.floorTotals:summary;
 const floorTotals=Boolean(floorCleared&&summary?.floorTotals&&summary.floorTotals.battles>1);
 const money=tally?.moneyEarned??result?.runMoneyEarned??run?.reward?.moneyEarned??0,earnedBP=tally?.bpEarned??0,securedBP=tally?.bpSecured??result?.bp??0;
 const team=tally?.team||[],xp=team.reduce((sum,m)=>sum+(m.xpGained||0),0);
 const supplies=tally?.supplies||[],held=summary?.heldItems||[],moves=summary?.moves||[],evolutions=summary?.evolutions||[],relics=summary?.relicOffers||[];
 const title=lost?"Expedition ended":champion?actLabel(Math.ceil(floor/10))+" Champion defeated":floorCleared?"Floor "+floor+" complete":"Battle complete";
 return <section ref={summaryRef} className="pyramid-battle-result pyramid-summary-flat" aria-label="Pyramid battle result">
   <header className="pyramid-result-head"><Icon name={lost?"shield":"check"} size={24}/><div><h3>{title}</h3>{floorTotals&&<small>{tally.battles} battles</small>}{!floorCleared&&!lost&&room&&!run?.rewardDraft&&<small>Floor {floor} · Room {room}</small>}</div></header>
   {!lost&&<>{(money>0||xp>0||earnedBP>0||securedBP>0)&&<div className="pyramid-result-gains" aria-label="Battle rewards">
    {money>0&&<span><strong>+{formatMoney(money)}</strong><small>Run money</small></span>}
    {xp>0&&<span><strong>+{xp.toLocaleString()}</strong><small>Team EXP</small></span>}
    {!practice&&earnedBP>0&&<span className="pyramid-summary-bp" aria-label="Battle Points earned"><strong>+{earnedBP} BP</strong><small>Floor reward</small></span>}
    {!practice&&securedBP>0&&<span><strong>{securedBP} BP</strong><small>Secured now</small></span>}
   </div>}
   {!practice&&tally?.bpCapped>0&&<small className="pyramid-result-cap">{tally.bpCapped} BP exceeded today's cap.</small>}
   {!recruiting&&run?.reward?.collectionUnlock?.new&&<div className="pyramid-unlock-inline" role="status" aria-label="Permanent Pyramid collection unlock"><Icon name="check" size={17}/><div><strong>{speciesLabel(run.reward.collectionUnlock.species)} unlocked permanently</strong><small>Available for future Pyramid teams.</small></div></div>}
   <MasteryUnlocks reward={run?.reward}/>
   {!!tally?.evolutionReceipts?.length&&<section className="pyramid-evolved-list" aria-label="Pokémon evolved">{tally.evolutionReceipts.map((e,i)=><div key={e.id+":"+i} className="pyramid-evolved-row"><Sprite species={e.from} form={e.fromForm} gender={e.gender} shiny={e.shiny} size={32}/><span className="pyramid-evolved-arrow" aria-hidden="true">→</span><Sprite species={e.to} form={e.form} gender={e.gender} shiny={e.shiny} size={36}/><div><strong>{speciesLabel(e.from)} → {speciesLabel(e.to)}</strong><small>{Object.entries(e.stats||{}).filter(([,v])=>v!==0).map(([key,v])=>({hp:"HP",atk:"Atk",def:"Def",spa:"SpA",spd:"SpD",spe:"Spe"}[key]||key)+" "+(v>0?"+":"")+v).join(" · ")||"New form"}</small></div></div>)}</section>}
   <PyramidRecruit run={run} busy={busy} onAction={onAction}/>
   {!!team.length&&<section className="pyramid-result-team" aria-label="Pokémon growth"><h4>{floorTotals?"Floor growth":"Team growth"}</h4><div>{team.map(m=><span key={m.id}><Sprite species={m.species} form={m.form} gender={m.gender} shiny={m.shiny} size={32}/><strong>{speciesLabel(m.species)}</strong><small>{m.levelBefore!==m.levelAfter?<>Lv. {m.levelBefore} <b>→ {m.levelAfter}</b></>:"Lv. "+m.levelAfter}</small>{m.xpGained>0&&<small className="pyramid-xp">+{m.xpGained.toLocaleString()} EXP</small>}</span>)}</div></section>}
   {run?.reward?.memoryOffers?.length>0&&<p className="pyramid-result-cap">Remembered move ready after the encounter reward.</p>}
   {(supplies.length>0||held.length>0||moves.length>0||evolutions.length>0||relics.length>0)&&<div className="pyramid-result-loot" aria-label="Loot and choices"><h4>Loot & growth choices</h4><div>{supplies.map(v=><span key={v.id}><ItemIcon id={itemSprite(v.id)} size={21}/> {itemLabel(v.id)} ×{v.quantity}</span>)}{held.map(id=><span key={id}><ItemIcon id={id} size={20}/> {itemLabel(id)}</span>)}{moves.length>0&&<span>{moves.length} new {moves.length===1?"move":"moves"}</span>}{evolutions.length>0&&<span>{evolutions.length} {evolutions.length===1?"evolution":"evolutions"}</span>}{relics.length>0&&<span><Icon name="star" size={16}/> Relic choice</span>}</div></div>}
   </>}
   {lost&&<p className="muted">{practice?"Mastery and collection progress saved.":(result?.bankedBP||summary?.bankedBP||0)+" BP secured."+(result?.forfeitedBP>0?" "+result.forfeitedBP+" unbanked BP forfeited.":"")}</p>}
   {error&&<p role="alert" className="muted small">{error}</p>}
   <button type="button" className="btn primary pyramid-result-done" disabled={busy||capturePending} onClick={()=>needsPicker?setPickerOpen(true):onDone()}>{needsPicker||newDraft&&capturePending?"Continue":"Continue to Pyramid"}</button>
   {pickerOpen&&<PyramidRewardPicker run={run} busy={busy} error={error} onAction={onAction} onDone={onDone}/>}
 </section>;
}
function EvolutionMovePicker({run,busy,onAction}){
 if(!pendingEvolutionMoves(run)||pendingDraft(run)||pendingRecruit(run)||run.reward?.draftPending)return null;
 return createPortal(<div className="catch-summary-backdrop pyramid-reward-picker-backdrop"><section className="panel catch-summary pyramid-reward-picker" role="dialog" aria-modal="true" aria-label="Evolution move choice"><header className="pyramid-reward-picker-head"><h2>Evolution Moves</h2></header><PyramidEvolutionMoves run={run} busy={busy} onAction={onAction}/></section></div>,document.body);
}
function MemoryOffers({run,busy,onAction}){
 const offers=run?.reward?.memoryOffers||[],team=asTeam(run),[selected,setSelected]=useState(null);
 const offer=offers.find(v=>v.id===selected?.id&&v.move===selected?.move),mon=team.find(m=>m.id===offer?.id);
 if(!offers.length)return null;
 return <section className="pyramid-growth-choice pyramid-memory-offers" aria-label="Remembered move offers">
 <small className="eyebrow">REMEMBERED MOVES</small><p className="muted small">Your starter's remembered move is ready to learn. Optional, for this expedition only.</p>
 {offers.map(v=>{const m=team.find(m=>m.id===v.id);return m&&<button key={v.id+v.move} type="button" className="pyramid-cache-option" aria-pressed={offer===v} disabled={busy} onClick={()=>setSelected(v)}><Sprite species={m.species} size={36}/><span><strong>{moveLabel(v.move)}</strong><small>{monLabel(m)} · {catalog.moves[v.move]?.type}</small></span><Icon name="chevron" size={18}/></button>})}
 {offer&&mon&&<div className="pyramid-move-new"><b>{monLabel(mon)} · {moveLabel(offer.move)}</b><span>{catalog.moves[offer.move]?.type} · {catalog.moves[offer.move]?.power||"—"} PWR · {catalog.moves[offer.move]?.pp||"—"} PP</span>{(mon.moves||[]).length<4?<button className="btn primary" disabled={busy} onClick={()=>onAction("learnMemory",{targetId:mon.id,move:offer.move})}>Learn remembered move</button>:<><small>Replace a move:</small><div className="pyramid-move-grid">{mon.moves.map(v=><button key={v.id} className="btn secondary" disabled={busy} aria-label={"Replace "+moveLabel(v.id)+" with "+moveLabel(offer.move)} onClick={()=>onAction("learnMemory",{targetId:mon.id,move:offer.move,replace:v.id})}>{moveLabel(v.id)}</button>)}</div></>}</div>}
 </section>;
}
function MasteryUnlocks({reward}){
 const unlocks=reward?.masteryUnlocks||[];
 return unlocks.length>0&&<section className="pyramid-mastery-unlocks" aria-label="Permanent mastery unlocks">{unlocks.map((u,i)=><div className="pyramid-collection-unlock" key={u.species+u.kind+u.value+i}><Sprite species={u.species} size={42}/><div><strong>{speciesLabel(u.species)} · {u.kind==="nature"?u.value+" nature":(u.label?u.label+" ability":"Ability unlocked")}</strong><small>Permanent mastery unlock · Available for future Pyramid starters when legal.</small></div></div>)}</section>;
}
function RoomReceipt({run}){
 const reward=run.reward||{},r=reward.roomReceipt,kind=run.selected?.kind;
 const award=reward.floorAward,eligible=run.rewardEligible!==false;
 const log=(run.history||[]).filter(x=>x.floor===run.floor&&x.room===run.room&&/^(An ancient shrine|Found 2 Poké Balls|An ancient trap|Recovered |Found a Supply Shop)/.test(x.text||"")).at(-1)?.text;
 const oldCache=!r&&log?.startsWith("Found 2 Poké Balls"),oldTrap=!r&&log?.startsWith("An ancient trap"),oldShrine=!r&&log?.startsWith("An ancient shrine");
 const title=r?.title||(oldCache?"Hidden cache":oldTrap?"Ancient trap":kind==="event"?"Ancient shrine":kind==="recovery"?"Recovery room":kind==="supply"?"Supply Shop":"Room rewards");
 const description=r?.description||(oldCache?"An abandoned satchel holds useful supplies.":oldTrap?"A crumbling floor gives way, but you discover a Revive.":oldShrine?"A glowing stone rests on an old altar.":log)||(kind==="recovery"?"Your team rested in a peaceful chamber.":kind==="supply"?"A traveling merchant offers supplies for your climb.":"The chamber has been cleared.");
 const pills=[];
 const oldContents=oldCache?[{id:"ball",quantity:2},{id:"potion",quantity:1}]:oldTrap?[{id:"revive",quantity:1}]:oldShrine?[{id:"evolutionToken",quantity:1}]:[];
 for(const v of r?.supplies||oldContents)pills.push({key:v.id,icon:<ItemIcon id={itemSprite(v.id)} size={23}/>,label:itemLabel(v.id),amount:"×"+v.quantity});
 if(r?.moneyEarned>0)pills.push({key:"money",icon:<Icon name="bag" size={17}/>,label:"Run money",amount:"+"+formatMoney(r.moneyEarned)});
 if(r?.hpRestored>0)pills.push({key:"hp",icon:<Icon name="heart" size={17}/>,label:"HP restored",amount:"+"+r.hpRestored});
 if(r?.hpLost>0)pills.push({key:"hpLoss",icon:<Icon name="heart" size={17}/>,label:"HP lost",amount:"−"+r.hpLost,tone:"loss"});
 if(r?.ppRestored>0)pills.push({key:"pp",icon:<Icon name="battle" size={17}/>,label:"PP restored",amount:"+"+r.ppRestored});
 if(r?.statusCured>0)pills.push({key:"status",icon:<ItemIcon id={itemSprite("antidote")} size={22}/>,label:"Status cured",amount:r.statusCured>1?"×"+r.statusCured:null});
 for(const m of r?.revived||[])pills.push({key:"revive:"+m.id,icon:<Sprite species={m.species} size={25}/>,label:m.name+" revived",amount:null});
 if(eligible&&award?.bpEarned>0)pills.push({key:"bp",icon:<Icon name="star" size={17}/>,label:"Earned",amount:"+"+award.bpEarned+" BP"});
 if(eligible&&award?.bpSecured>0)pills.push({key:"secure",icon:<Icon name="shield" size={17}/>,label:"Secured",amount:"+"+award.bpSecured+" BP"});
 return <section className="pyramid-room-receipt" aria-label="Floor rewards">
 <header><div><h2>{title}</h2><p>{description}</p></div>{award&&<span className="pyramid-room-cleared"><Icon name="check" size={14}/> Floor {run.floor} complete</span>}</header>
 {!!pills.length&&<div className="pyramid-room-pills" aria-label={r?"Rewards received":oldContents.length?"Items found":"Floor rewards"}>{pills.map(p=><span key={p.key} className="pyramid-room-pill" data-tone={p.tone}>{p.icon}<span>{p.label}</span>{p.amount&&<b>{p.amount}</b>}</span>)}</div>}
 {eligible&&award?.bpCapped>0&&<small className="muted">{award.bpCapped} BP exceeded today's cap.</small>}
 </section>
}
function Reward({run,busy,onAction}){
 const reward=run.reward||{},team=asTeam(run);
 const [moveOffer,setMoveOffer]=useState(null),[itemOffer,setItemOffer]=useState(null),[target,setTarget]=useState(null);
 const offer=(reward.moves||[]).find(v=>v.id===moveOffer?.id&&v.move===moveOffer?.move);
 const mon=team.find(m=>m.id===offer?.id),equipping=(reward.items||[]).includes(itemOffer);
 const isBattleReward=Boolean(reward.summary?.kind&&["wild","trainer","elite","guardian","champion"].includes(reward.summary.kind)||["wild","trainer","elite","guardian","champion"].includes(run.selected?.kind));
 const growthChoices=Boolean(pendingEvolutionMoves(run)||reward.moves?.length||reward.evolutions?.length||reward.items?.length||reward.relicOffers?.length||reward.memoryOffers?.length||(!isBattleReward&&reward.masteryUnlocks?.length));
 const learnedEvolution=(reward.evolutionMoveReceipts||[]).filter(x=>!x.skipped&&x.move);
 if(isBattleReward&&!growthChoices&&!reward.draftClaimed&&!reward.relicClaimed&&!learnedEvolution.length)return null;
 return <section className="panel pyramid-event pyramid-growth" aria-label="Growth rewards">
 {isBattleReward?(growthChoices&&<header><h2>Growth choices</h2></header>):<RoomReceipt run={run}/>}
 {reward.draftClaimed&&<PyramidRewardDraft run={run} busy={busy} onAction={onAction} itemLabel={itemLabel} itemSprite={itemSprite}/>}
 {learnedEvolution.length>0&&<section className="pyramid-draft-claimed" aria-label="Evolution moves learned"><strong><Icon name="check" size={17}/> Evolution moves learned</strong><div className="pyramid-room-pills">{learnedEvolution.map(v=><span key={v.id} className="pyramid-room-pill"><Sprite species={v.to} size={24}/><span>{v.name||speciesLabel(v.to)}</span><b>{moveLabel(v.move)}</b></span>)}</div></section>}
 {reward.relicClaimed&&<section className="pyramid-draft-claimed" aria-label="Relic received"><strong><Icon name="check" size={17}/> Relic received</strong><p className="muted small">{reward.relicClaimed.description}</p><div className="pyramid-room-pills"><span className="pyramid-room-pill"><ItemIcon id={reward.relicClaimed.icon} size={23}/><b>{reward.relicClaimed.label}</b><PyramidRarity value={reward.relicClaimed.rarity}/></span></div></section>}
 {reward.shop&&<SupplyShop run={run} busy={busy} onAction={onAction}/>}
 <RelicOffers run={run} busy={busy} onAction={onAction}/>
 {!isBattleReward&&<MasteryUnlocks reward={reward}/>}
 <MemoryOffers run={run} busy={busy} onAction={onAction}/>
 <EvolutionMovePicker run={run} busy={busy} onAction={onAction}/>
 {(reward.evolutions||[]).map(e=>{const m=team.find(m=>m.id===e.id);if(!m)return null;return <div key={e.id} className="pyramid-growth-choice"><small className="eyebrow">EVOLUTION AVAILABLE</small>{e.targets.map(species=><button key={species} className="pyramid-cache-option" disabled={busy||(e.costs?.[species]||0)>(run.supplies?.evolutionToken||0)} onClick={()=>onAction("evolve",{targetId:e.id,species})}><Sprite species={species} shiny={m.shiny} size={40}/><span><strong>{monLabel(m)} → {speciesLabel(species)}</strong><small>{e.costs?.[species]?"1 evolution shard":"Free evolution"} · Run-only stats</small></span><Icon name="chevron" size={18}/></button>)}</div>})}
 {!!reward.moves?.length&&<div className="pyramid-growth-choice"><small className="eyebrow">NEW MOVES</small>{reward.moves.map(v=>{const m=team.find(m=>m.id===v.id);return m&&<button key={v.id+v.move} type="button" className="pyramid-cache-option" aria-pressed={offer?.id===v.id&&offer?.move===v.move} disabled={busy} onClick={()=>{setMoveOffer(v);setItemOffer(null);}}><Sprite species={m.species} shiny={m.shiny} size={34}/><span><strong>{moveLabel(v.move)}</strong><small>{monLabel(m)} · {catalog.moves[v.move]?.type}</small></span></button>})}
 {offer&&mon&&<div className="pyramid-move-new"><b>{moveLabel(offer.move)}</b><span>{catalog.moves[offer.move]?.type} · {catalog.moves[offer.move]?.power||"—"} PWR · {catalog.moves[offer.move]?.pp} PP</span>{(mon.moves||[]).length<4?<button className="btn primary" disabled={busy} onClick={()=>onAction("learn",{targetId:mon.id,move:offer.move})}>Learn in empty slot</button>:<><small>Replace a move:</small><div className="pyramid-move-grid">{mon.moves.map(v=><button key={v.id} className="btn secondary" disabled={busy} onClick={()=>onAction("learn",{targetId:mon.id,move:offer.move,replace:v.id})}>{moveLabel(v.id)}</button>)}</div></>}</div>}</div>}
 {!!reward.items?.length&&<div className="pyramid-growth-choice"><small className="eyebrow">HELD ITEM CACHE</small>{reward.items.map(id=><button key={id} type="button" className="pyramid-cache-option" aria-pressed={itemOffer===id} disabled={busy} onClick={()=>{setItemOffer(id);setMoveOffer(null);setTarget(team[0]?.id)}}><ItemIcon id={id} size={32}/><span><strong>{itemLabel(id)}</strong><small>{ITEMS[id]?.text||"Run-only held item"}</small></span></button>)}{equipping&&<><div className="pyramid-bag-targets">{team.map(m=><button key={m.id} className="btn secondary" aria-pressed={m.id===target} onClick={()=>setTarget(m.id)}><Sprite species={m.species} shiny={m.shiny} size={32}/>{monLabel(m)}</button>)}</div><button className="btn primary" disabled={busy||!target} onClick={()=>onAction("loot",{item:itemOffer,targetId:target})}>Equip {itemLabel(itemOffer)}</button></>}</div>}
 </section>;
}
function remainingRewards(run){
 const r=run.reward||{},labels=[];
 if(pendingDraft(run))labels.push("encounter reward");
 if(r.catch&&pyramidBallCount(run)>0)labels.push("wild Pokémon recruitment");
 if(r.recruit)labels.push("caught Pokémon swap");
 if(r.moves?.length)labels.push("new moves");
 if(r.memoryOffers?.length)labels.push("remembered moves");
 if(r.evolutions?.length)labels.push("evolutions");
 if(pendingEvolutionMoves(run))labels.push("evolution moves");
 if(r.items?.length)labels.push("held-item rewards");
 if(r.relicOffers?.length)labels.push("Pyramid Relic");
 return labels;
}
function canSafelyEnd(run){
 if(!run||pendingDraft(run)||pendingRecruit(run)||run.reward?.draftPending)return false;
 return (run.phase==="reward"&&(run.rewardDraft||run.room===3)&&run.cleared===run.floor)||
  (["route","boon"].includes(run.phase)&&run.room===1&&run.cleared>0&&run.cleared===run.floor-1);
}
function EndRunDialog({run,busy,action,onAction,onClose}){
 const practice=run.rewardEligible===false,extract=action==="extract",finish=action==="descend";
 const remaining=remainingRewards(run),safe=extract||finish;
 return createPortal(<div className="catch-summary-backdrop" onClick={e=>{if(e.target===e.currentTarget&&!busy)onClose();}}>
 <section className="panel catch-summary pyramid-skip-modal pyramid-end-dialog" role="dialog" aria-modal="true" aria-label={extract?"Confirm extraction":finish?"Finish expedition?":"Confirm abandonment"}>
 <span className={"pyramid-end-icon "+(safe?"safe":"unsafe")}><Icon name={safe?"check":"close"} size={25}/></span>
 <h2>{finish?"Summit conquered":extract?"End run?":"Abandon run?"}</h2>
 {safe?<p>{practice?"Finish this climb and keep permanent mastery progress.":"Keep BP already secured. Any unbanked BP is awarded at extraction, subject to the daily cap."}</p>:<p>{practice?"End this climb early. Permanent mastery and collection progress are kept.":"Keep secured BP only. All unbanked BP is forfeited."}</p>}
 <div className="pyramid-end-glance" data-single={practice||undefined}><span><small>Floors cleared</small><strong>{run.cleared}/30</strong></span>{!practice&&<span><small>{safe?"BP secured / at risk":"BP forfeited"}</small><strong>{safe?(run.bankedBP||0)+" / "+(run.unbankedBP||0):(run.unbankedBP||0)}</strong></span>}</div>
 <p className="pyramid-end-disclaimer">Run-only supplies, money and team changes stay behind.</p>
 {!!remaining.length&&<p className="pyramid-end-disclaimer">Unclaimed choices: {remaining.join(", ")}.</p>}
 <button type="button" className={"btn "+(safe?"primary":"danger")} disabled={busy} onClick={async()=>{const response=await onAction(action);if(response?.ok!==false)onClose();}}>{finish?"Finish expedition":extract?practice?"End run":"Extract":"Abandon expedition"}</button>
 <button type="button" className="btn secondary" disabled={busy} onClick={onClose}>Stay here</button>
 </section></div>,document.body);
}
function ProgressActions({run,busy,onAction}){
 const [confirm,setConfirm]=useState(false);
 const floorClear=run.cleared>=run.floor;
 const canContinue=run.phase==="reward"||run.phase==="cleared";
 const unresolved=remainingRewards(run),nextAct=actLabel(actOf(run)+1);
 if(!canContinue)return null;
 const blocked=busy||pendingDraft(run)||pendingRecruit(run)||run.reward?.draftPending||pendingEvolutionMoves(run);
 const label=floorClear?(run.cleared===FULL?"Finish expedition":isChampionFloor(run)?"Continue to "+nextAct:"Descend to Floor "+(run.floor+1)):"Continue to Room "+((run.room||1)+1);
 const note=!floorClear?(run.reward?.shop?"Continuing closes the shop.":"Unchosen rewards are left behind."):run.cleared===FULL?"All Acts completed.":null;
 return <section className="pyramid-progress-actions" aria-label="Expedition progression" data-shop={!!run.reward?.shop}>
 <button type="button" className="btn primary pyramid-continue" disabled={blocked} onClick={()=>run.cleared===FULL?setConfirm(true):onAction("descend")}>{label}{unresolved.length>0&&!pendingDraft(run)&&!pendingRecruit(run)&&!run.reward?.draftPending?" · Skip choices":""}<Icon name="chevron" size={18}/></button>
 {(note||unresolved.length>0)&&<p className="pyramid-progress-note">{note}{note&&unresolved.length>0?" ":""}{unresolved.length>0&&unresolved.length+" optional reward "+(unresolved.length===1?"type":"types")+" left."}</p>}
 {confirm&&<EndRunDialog run={run} busy={busy} action="descend" onAction={onAction} onClose={()=>setConfirm(false)}/>}
 </section>;
}
function SavedPyramidCapture({player,run,children}){
 const capture=restoredPyramidCapture(run,player.name);
 const [playing,setPlaying]=useState(!!capture);
 return <>{capture&&<div className="pyramid-saved-capture-stage"><BattleStage battleKey={run.id+":"+run.floor+":capture"} battle={pyramidStageBattle(capture,run)} playIntro={false} onPresentationChange={setPlaying}/></div>}{children(!!capture&&playing)}</>;
}
export default function BattlePyramid({player,pyramid,busy,error,onAction,onBack,onResume,resumeSummary=false,onSummaryDone}){
 const run=pyramid?.run,last=pyramid?.lastRun;
 const [leadId,setLeadId]=useState(null),[confirm,setConfirm]=useState(false),[detail,setDetail]=useState(null),[itemTarget,setItemTarget]=useState(null);
 useEffect(()=>setItemTarget(null),[run?.id]);
 const summaryKey=run?.phase==="reward"?run.id+":"+run.floor+":"+run.room:null;
 const [resumeResult,setResumeResult]=useState(()=>pendingDraft(run)||pendingRecruit(run)||resumeSummary?summaryKey:null);
 useEffect(()=>{if(summaryKey&&(pendingDraft(run)||pendingRecruit(run)||resumeSummary))setResumeResult(summaryKey);},[summaryKey,run?.reward?.draftOffers,run?.reward?.catch,run?.reward?.recruit,resumeSummary]);
 const resultVisible=!!summaryKey&&resumeResult===summaryKey;
 const pageRef=useRef(null);
 // A new room or reward is a new page state. Restore its top position before
 // painting instead of inheriting the previous map or shop scrolling offset.
 useLayoutEffect(()=>{
  const page=pageRef.current;if(!page)return;
  for(let el=page.parentElement;el;el=el.parentElement){
   if(/auto|scroll/.test(getComputedStyle(el).overflowY)&&el.scrollHeight>el.clientHeight){el.scrollTop=0;return;}
  }
  if(document.scrollingElement)document.scrollingElement.scrollTop=0;
 },[run?.id,run?.floor,run?.room,run?.phase,resultVisible]);
 const doneSummary=()=>{setResumeResult(null);onSummaryDone?.();};
 const showDetails=(id,mode="details")=>setDetail({id,mode});
 const detailMon=run?.team?.find(m=>m.id===detail?.id);
 const lead=run?.team?.find(m=>m.id===leadId&&m.hp>0)?.id||run?.team?.find(m=>m.hp>0)?.id;
 const safeEnd=canSafelyEnd(run),summit=run?.cleared===FULL&&safeEnd;
 const target=run?.team?.some(m=>m.id===itemTarget)?itemTarget:null;
 return <section ref={pageRef} className="region-browser pyramid-page"><header className="subpage-heading pyramid-page-heading"><BackButton label="Back to Battle Frontier" onClick={onBack}/><h1 className="page-title"><Icon name="battle" size={24}/> Battle Pyramid</h1></header>
 {error&&<p role="alert" className="battle-action-error">{error}</p>}
 {!run?last?<PyramidExpeditionResult last={last} best={pyramid.best} totalBP={player.tower?.bp} onDone={onBack}/>:<section className="panel pyramid-event"><h2>No expedition active</h2><button className="btn primary" onClick={onBack}>Back to Frontier</button></section>:<>
 {resultVisible?<section className="pyramid-saved-summary" aria-label="Saved battle summary"><SavedPyramidCapture key={summaryKey} player={player} run={run}>{playing=><PyramidBattleResult run={run} busy={busy||playing} error={error} onAction={onAction} onDone={doneSummary}/>}</SavedPyramidCapture></section>:<>
 <FloorHero run={run}/><ProgressActions key={run.floor+":"+run.room+":"+run.phase} run={run} busy={busy} onAction={onAction}/><div className="pyramid-content-grid"><div className="pyramid-main-column">
 {run.phase==="boon"&&<BoonSelect key={actOf(run)} run={run} busy={busy} onAction={onAction}/>}
 {run.phase==="route"&&<Route run={run} busy={busy} onAction={onAction} lead={lead}/>}
 {run.phase==="battle"&&<section className="panel pyramid-event"><h2>Battle in progress</h2><p>Your battle is saved. Resume from where you stopped.</p><button className="btn primary" disabled={busy} onClick={onResume}>Resume battle</button></section>}
 {run.phase==="reward"&&<Reward key={run.floor+":"+run.room} run={run} busy={busy} onAction={onAction}/>}

 <PayoutStrip run={run}/></div><div className="pyramid-side-column"><PyramidTeam run={run} lead={lead} setLead={setLeadId} onDetails={showDetails} busy={busy} target={target} onTarget={setItemTarget}/>{run.phase!=="battle"&&<Bag key={run.floor} run={run} busy={busy} onAction={onAction} onDetails={showDetails} target={target} onTarget={setItemTarget}/>}</div></div>
 <details className="panel pyramid-run-detail" aria-label="Expedition details"><summary><span><strong>Expedition details</strong><small>{(run.boons||[]).length} {(run.boons||[]).length===1?"boon":"boons"} · {(run.relics||[]).length} {(run.relics||[]).length===1?"relic":"relics"} · Log</small></span><Icon name="chevron" size={18}/></summary><div className="pyramid-run-detail-body"><ActiveBoons run={run}/><RelicStrip run={run}/>{!!run.history?.length&&<details className="panel pyramid-history"><summary>Expedition log</summary>{run.history.slice(-8).reverse().map((row,i)=><p key={i}>{typeof row==="string"?row:row.text||row.label||row.message||row.kind}</p>)}</details>}</div></details>
 {detailMon&&<MonDetails key={detail.id+":"+detail.mode} mon={detailMon} run={run} busy={busy} onAction={onAction} onClose={()=>setDetail(null)} initialMode={detail.mode}/>}
 </>}
 <div className={"pyramid-run-actions"+(summit?" single":"")}><button className="btn secondary pyramid-pause" disabled={busy} onClick={onBack}>Save &amp; pause</button>
 {!summit&&<button className="btn ghost pyramid-pause" disabled={busy} onClick={()=>setConfirm(true)}>{safeEnd?"End run":"Abandon run"}</button>}</div>{confirm&&run&&<EndRunDialog run={run} busy={busy} action={safeEnd?"extract":"abandon"} onAction={onAction} onClose={()=>setConfirm(false)}/>}</>}

 </section>;
}
