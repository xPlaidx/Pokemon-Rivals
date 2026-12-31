import {PYRAMID_BOON_ART,expandedBoonActive} from "../shared/pyramid-boons.js";
import "./pyramid-boons.css";
import {extractionBP} from "../shared/pyramid-refinements.js";
import "./pyramid-refinements.css";
import PyramidMoveCompare from "./PyramidMoveCompare";
import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon, Sprite, iconPaths } from "./art";
import MoveCardContent from "./MoveCardContent";
import {MoveInfoModal} from "./MoveManager";
import {holdTip} from "./Tips";
import { natureClass, NatureArrow, NatureLegend } from "./NatureMark";
import { MoneyPill, Stepper } from "./PokeMart";
import { formatMoney } from "../shared/money.js";
import { BackButton, SwipePage } from "./ui";
import { ItemIcon } from "./item-art";
import FrontierFacilityCard from "./FrontierFacilityCard";
import PyramidExpeditionResult, { PyramidRunHero, PyramidFinalTeam } from "./PyramidExpeditionResult";
import {draftRewardEffect} from "./pyramid-draft-effects";
import PyramidRewardDraft, {pendingDraft,PyramidRarity,pyramidRarityOf} from "./PyramidRewardDraft";
import PyramidEvolutionMoves,{pendingEvolutionMoves} from "./PyramidEvolutionMoves";
import PyramidRouteMap from "./PyramidRouteMap";
import PyramidDayCare from "./PyramidDayCare";
import PyramidExpeditionLog from "./PyramidExpeditionLog";
import PyramidRecruitCompare from "./PyramidRecruitCompare";
import BattleStage from "./BattleStage";
import { restoredPyramidCapture,pyramidStageBattle } from "./pyramid-capture-presentation";
import { speciesLabel, speciesData, catalog } from "../shared/game-data.js";
import { ITEMS } from "../shared/items.js";
import { PYRAMID_START_SUPPLIES, pyramidStarterKitLabel, pyramidBallCount, pyramidBallOptions, PYRAMID_BALL_TYPES, pyramidRoster, pyramidLineupReady, pyramidNextFloorNodes } from "../shared/battle-pyramid.js";
import { pyramidFloorBP,pyramidAscensionRank } from "../shared/pyramid-ascension.js";
import { nextReset } from "../shared/reset-clock.js";
import ActiveTraitDialog from "./ActiveTraitDialog.jsx";
import {PokemonIdentityHero,PokemonNicknameControl} from "./pokemon-values.jsx";
import "./battle-pyramid.css";
import "./pyramid-summary.css";

const FULL=30, ACT_LENGTH=10;
const ACT_ROMAN=["I","II","III"];
const ACT_NAMES=["The Sunken Halls","The Hidden Chambers","The Ancient Sanctum"];

const actOf=run=>run.act||Math.max(1,Math.min(3,Math.ceil((run.floor||1)/ACT_LENGTH)));
const actFloorOf=run=>run.actFloor||((run.floor-1)%ACT_LENGTH)+1;
const actLabel=act=>"Act "+(ACT_ROMAN[act-1]||act);
const isChampionFloor=run=>actFloorOf(run)===ACT_LENGTH;
const nextCheckpoint=cleared=>[3,6,10,13,16,20,23,26,30].find(n=>n>cleared);

export function PyramidArt({showDoor=true}={}) {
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
    {showDoor&&<path data-pyramid-door="true" d="M247 157v-28h27v28zm9-28v-6h9v6" fill="#24253b" stroke="#ffce7d" strokeOpacity=".7"/>}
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
const asTeam=pyramidRoster;
const nodeTypes={
 trainer:{icon:"battle",color:"red"}, wild:{icon:"battle",color:"purple"},
 elite:{icon:"battle",color:"amber"}, supply:{icon:"bag",color:"green"},
 event:{icon:"help",color:"purple"}, recovery:{icon:"bag",color:"green"}, daycare:{icon:"home",color:"green"}, guardian:{icon:"battle",color:"amber"}, champion:{icon:"battle",color:"amber"}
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
export function PyramidDailyEntry({pyramid,legendaryCount=0,showLegendaryLimit=true,compact=false,showTimer=true,showCap=false}){
 if(!hasPyramidDaily(pyramid))return null;
 const eligible=pyramidDailyAvailable(pyramid),mode=pyramid.dailyModesVersion===1?(pyramid.dailyMode==="doubles"?"Doubles":"solo"):null,entryCost=(pyramid.entryTickets??(eligible?1:0))>0?"1 Ticket":"Free";
 if(compact)return <section className="pyramid-entry-eligibility" aria-label={eligible?"BP-eligible climb entry":"Repeat climb entry"}><span className="pyramid-entry-bp" data-eligible={eligible}>{entryCost}</span>{showTimer&&<DailyTimer entry={pyramid.dailyEntry}/>} {showCap&&pyramid.dailyModesVersion===1&&Number.isFinite(pyramid.bpLeft)&&<small className="pyramid-entry-cap">{pyramid.bpLeft} BP left · Shared cap</small>}</section>;
 return <section className="pyramid-daily-entry" aria-label={eligible?"BP-eligible climb entry":"Repeat climb entry"}>
   <header><strong>{eligible?"BP-eligible climb":"Repeat climb"}</strong><span className="pyramid-daily-mode" data-practice={!eligible}>{entryCost}</span></header>
   <p>{eligible?(mode?"Your first "+mode+" climb each day costs one ticket and can earn BP within the shared cap.":"The first daily climb costs one ticket and can earn BP."):"Subsequent climbs are free and have fresh routes."}</p>
   {eligible&&showLegendaryLimit&&<p role="status" className="small" style={{color:legendaryCount>1?"var(--danger, #f58a84)":undefined}}>Legendary / mythical starters: <strong>{legendaryCount}/1</strong></p>}
   <DailyTimer entry={pyramid.dailyEntry}/>
 </section>;
}
export function PyramidTile({busy,pyramid,onOpen}){
 const daily=hasPyramidDaily(pyramid),available=pyramidDailyAvailable(pyramid),collectionReady=pyramid.collectionVersion===1&&Array.isArray(pyramid.collection);
 return <FrontierFacilityCard facility="pyramid" name="Battle Pyramid" active={!!pyramid.run} art={<PyramidArt/>} busy={busy||(!pyramid.unlocked&&!pyramid.run)} onOpen={onOpen}>
 <span className="frontier-facility-content">
   <span className="frontier-facility-heading"><span className="frontier-facility-title">Battle Pyramid</span><span className="frontier-facility-cost">{pyramid.run?"Resume":!pyramid.unlocked?"Locked":!collectionReady?"Update needed":daily?((pyramid.entryTickets??(available?1:0))>0?"1 Ticket":"Free"):pyramid.freeToday?"Free":"1 Ticket"}</span><Icon name="chevron" size={20} className="frontier-facility-chevron"/></span>
   {!pyramid.unlocked&&!pyramid.run&&<span className="frontier-facility-subtitle">Unlock after becoming Sinnoh Champion.</span>}
   <span className="frontier-facility-stats"><span data-primary="true"><small className="pyramid-floor-inline"><Icon name="stairs" size={12} data-floor-glyph="true"/> Best floor</small><strong>{pyramid.best||"—"}</strong></span><span><small>Depth</small><strong>30 floors</strong></span><span><small>Acts</small><strong>{(pyramid.champions||[]).length||0}/3</strong></span></span>
 {["silver","gold"].some(m=>pyramid.symbols?.[m])&&<span className="frontier-passport-marks facility-earned-marks">{["silver","gold"].filter(m=>pyramid.symbols?.[m]).map(m=><span key={m} data-metal={m}>{m==="silver"?"Silver":"Gold"} Print</span>)}</span>}
 </span></FrontierFacilityCard>;
}
function FloorHero({run}){
 const act=actOf(run),offset=(act-1)*ACT_LENGTH,stage=actFloorOf(run),practice=run.rewardEligible===false,daily=typeof run.rewardEligible==="boolean";
 return <section className="panel pyramid-hero pyramid-hero-clean" data-act={act} data-daily={daily||undefined} aria-label={"Floor "+run.floor+" of "+FULL}><div className="pyramid-hero-art"><PyramidArt showDoor={false}/></div>
 <div className="pyramid-hero-content"><div className="pyramid-hero-floor"><span className="eyebrow">{actLabel(act)} · {ACT_NAMES[act-1]}</span><h2><Icon name="stairs" size={21} data-floor-glyph="true" className="pyramid-floor-title-glyph"/>Floor {run.floor}<small> / {FULL}</small></h2></div><div className="pyramid-hero-wallet-stack">{run.ascensionVersion===1&&<span className="pyramid-ascension-run-pill">Ascension {pyramidAscensionRank(run.ascension)}</span>}<span className="pyramid-run-wallet" aria-label={"Run-only balance "+formatMoney(run.money)}><small>Run money</small><MoneyPill money={run.money}/></span></div></div>
 <div className="pyramid-floor-track" aria-label={actLabel(act)+" floor progress"}>{Array.from({length:ACT_LENGTH},(_,i)=>{const floor=offset+i+1;return <i key={floor} className={(floor<=run.cleared?"done":floor===run.floor?"current":"")+(i===9?" champion-floor":"")} title={i===9?actLabel(act)+" Champion":"Floor "+floor}>{floor}</i>})}</div>
 {(run.cleared<run.floor||(!run.rewardDraft&&run.room!=null))&&<div className="pyramid-hero-foot">{run.cleared<run.floor&&<strong>{isChampionFloor(run)?"Champion floor":practice?"Choose a path":"Floor reward"}{practice?"":" · "+pyramidFloorBP(run.floor,run.ascension)+" BP"}</strong>}{!run.rewardDraft&&run.room!=null&&<small>Room {run.room}</small>}</div>}
 {!practice&&run.reward?.floorAward?.bpCapped>0&&<small className="pyramid-hero-cap" role="status">{run.reward.floorAward.bpCapped} BP exceeded today’s cap.</small>}
 </section>;
}
// Stable per-boon glyphs are separate from collectible relic art.
function BoonGlyph({id}){
 const [glyph,tone]=PYRAMID_BOON_ART[id]||["star","exploration"];
 return <span className="pyramid-boon-icon pyramid-boon-glyph" data-boon-id={id} data-boon-glyph={glyph} data-boon-tone={tone}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={iconPaths[glyph]||iconPaths.star}/></svg></span>;
}
function BoonSelect({run,busy,onAction}){
 const [selected,setSelected]=useState(null),offers=run.boonOffers||[],choice=offers.find(b=>b.id===selected);
 return <section className="panel pyramid-boons-offered" aria-label="Choose your boon"><header><span className="eyebrow">{actLabel(actOf(run))} · BLESSING</span><h2>Choose your boon</h2><p>Keep one powerful benefit for the rest of this run.</p></header>
 {offers.map(boon=><button type="button" className="pyramid-boon-choice" key={boon.id} aria-pressed={boon.id===selected} disabled={busy} onClick={()=>setSelected(boon.id)}><BoonGlyph id={boon.id}/><span><strong>{boon.label}</strong><small>{boon.description}</small></span><Icon name={selected===boon.id?"check":"chevron"} size={17}/></button>)}
 <button type="button" className="btn primary" disabled={busy||!choice} onClick={()=>onAction("boon",{boonId:choice.id})}>{choice?"Choose "+choice.label:"Select one boon"}</button>
 </section>;
}
function ActiveBoons({run}){
 const boons=run.boons||[];
 if(!boons.length)return null;
 return <details className="panel pyramid-active-boons" aria-label="Active boons"><summary><span><Icon name="star" size={17}/> <strong>Active boons</strong></span><span className="pyramid-boon-count">{boons.length}/3 <Icon name="chevron" size={15}/></span></summary><div>{boons.map((b,i)=><article key={b.id+":"+i}><BoonGlyph id={b.id}/><div><small>{actLabel(b.act||i+1)}</small><strong>{b.label}</strong><p>{b.description}</p></div></article>)}</div></details>;
}
function RelicStrip({run}){
 const relics=run.relics||[],[selected,setSelected]=useState(null),relic=relics.find(x=>x.id===selected);
 if(!relics.length)return null;
 return <section className="panel pyramid-relic-strip" aria-label="Active Pyramid Relics"><header><strong>Pyramid Relics</strong><small>Tap to inspect · {relics.length}</small></header><div className="pyramid-relic-icons">{relics.map(r=><button type="button" key={r.id} aria-label={"Inspect "+r.label} title={r.label+" · "+pyramidRarityOf(r.rarity)} data-rarity={pyramidRarityOf(r.rarity)} className="pyramid-rarity-card" onClick={()=>setSelected(r.id)}><ItemIcon fitted id={r.icon} size={30}/><small>{r.label}</small></button>)}</div>
 {relic&&createPortal(<div className="catch-summary-backdrop" onClick={e=>{if(e.target===e.currentTarget)setSelected(null);}}><section className="panel catch-summary pyramid-relic-popup" role="dialog" aria-modal="true" aria-label={relic.label}><header className="catch-summary-heading"><span className="eyebrow">PYRAMID RELIC</span><button className="icon-button" type="button" aria-label="Close relic" onClick={()=>setSelected(null)}><Icon name="close"/></button></header><div className="pyramid-relic-hero"><ItemIcon fitted id={relic.icon} size={64}/><div><h2>{relic.label}</h2><PyramidRarity value={relic.rarity}/><p>Acquired on Floor {relic.floor||"—"}</p></div></div><p>{relic.description}</p><small className="muted">Passive effects last for this expedition only.</small><button type="button" className="btn primary" onClick={()=>setSelected(null)}>Got it</button></section></div>,document.body)}
 </section>;
}
function CurrentRelicsButton({run}){
 const [open,setOpen]=useState(false),dialog=useRef(null),button=useRef(null),relics=run.relics||[];
 useEffect(()=>{
  if(!open)return;
  const el=dialog.current;el.showModal();
  return ()=>{if(el.open)el.close();};
 },[open]);
 const close=()=>{setOpen(false);requestAnimationFrame(()=>button.current?.focus({preventScroll:true}));};
 return <><button ref={button} type="button" className="btn secondary pyramid-current-relic-button" onClick={()=>setOpen(true)} aria-haspopup="dialog" aria-expanded={open} aria-label={"Current relics · "+relics.length}><Icon name="star" size={17}/><span>Relics</span><b>{relics.length}</b></button>
 {open&&createPortal(<dialog ref={dialog} className="panel pyramid-current-relic-dialog" aria-label="Current Pyramid relics" onCancel={e=>{e.preventDefault();close();}} onClick={e=>{if(e.target===e.currentTarget){const b=e.currentTarget.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)close();}}}>
 <header className="pyramid-current-relic-heading"><div><h2>Current relics</h2><small>{relics.length} active</small></div><button type="button" className="btn ghost" aria-label="Close current relics" onClick={close}><Icon name="close" size={21}/></button></header>
 <div className="pyramid-current-relic-scroll">{relics.length?relics.map(r=><article key={r.id} className="pyramid-current-relic-row pyramid-rarity-card" data-rarity={pyramidRarityOf(r.rarity)}><ItemIcon id={r.icon} fitted size={38}/><div><header><strong>{r.label}</strong><PyramidRarity value={r.rarity}/></header><p>{r.description}</p>{r.floor>0&&<small className="pyramid-floor-inline"><Icon name="stairs" size={12}/> Floor {r.floor}</small>}</div></article>):<p className="pyramid-current-relic-empty">No relics acquired yet.</p>}</div>
 <button type="button" className="btn secondary" onClick={close}>Done</button></dialog>,document.body)}</>;
}
const pendingRelic=run=>Boolean(run?.phase==="reward"&&run.reward?.relicOffers?.length);
function RelicOffers({run,busy,onAction}){
 const offers=run.reward?.relicOffers||[],[selected,setSelected]=useState(null),choice=offers.find(x=>x.id===selected);
 if(!offers.length)return null;
 return <section className="pyramid-relic-offers" aria-label="Choose a Pyramid Relic"><header className="pyramid-relic-choice-header"><span className="pyramid-relic-medallion" aria-hidden="true"><Icon name="star" size={25}/></span><h2>Choose One Relic</h2><span className="pyramid-relic-origin"><Icon name="stairs" size={13} data-floor-glyph="true"/> Floor {run.floor}{run.reward?.relicSource==="elite"?" · Elite reward":run.reward?.relicSource==="champion"?" · Champion reward":""}</span><small>Passive bonus for the rest of this run</small>{run.floor===30&&run.reward?.relicSource==="champion"&&<p>Discover one relic in your Journal before finishing the expedition.</p>}</header>
 {offers.map(r=><button type="button" className="pyramid-boon-choice pyramid-relic-choice pyramid-rarity-card" data-rarity={pyramidRarityOf(r.rarity)} key={r.id} aria-pressed={selected===r.id} disabled={busy} onClick={()=>setSelected(r.id)}><span className="pyramid-boon-icon"><ItemIcon fitted id={r.icon} size={32}/></span><span><span className="pyramid-rarity-title"><strong>{r.label}</strong><PyramidRarity value={r.rarity}/></span><small>{r.description}</small></span><Icon name={selected===r.id?"check":"chevron"} size={17}/></button>)}
 <button className="btn primary" type="button" disabled={busy||!choice} onClick={()=>onAction("relic",{relicId:choice.id})}>{choice?"Take "+choice.label:"Select one relic"}</button>
 <button className="btn secondary" type="button" disabled={busy} onClick={()=>onAction("skipRelic")}>Skip this relic</button></section>;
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
 <div data-fact="Held item"><dt>Held item</dt><dd>{mon.item?<><span><ItemIcon id={mon.item} size={18}/>{itemLabel(mon.item)}</span>{run.heldStash!==undefined&&<button type="button" className="btn secondary pyramid-held-unequip" disabled={!usable||pendingDraft(run)||pendingRecruit(run)||run.reward?.draftPending} onClick={()=>onAction("heldUnequip",{targetId:mon.id})}>Unequip</button>}</>:"None"}</dd></div>
 </dl>
 {mode!=="details"&&<ActiveTraitDialog key={mon.id+mode} pokemon={identity} kind={mode==="natureMint"?"nature":"ability"} busy={busy} blocked={!usable} pyramidRun={{stock:count(mode),initialSelection:initialMode==="abilityPill"&&mode==="abilityPill"?alternates[0]:null}} onSave={apply} onClose={()=>setMode("details")}/>}
 <section className="pyramid-familiar-stats" aria-label="Current run stats"><h3>Stats</h3><div className="stats-scroll"><table><thead><tr><th>Stat</th><th>Value</th><th>Base</th><th>IV</th><th>EV</th></tr></thead><tbody>{Object.entries(STAT_LABELS).map(([id,label])=><tr key={id}><th className={natureClass(mon.nature,id)}>{label}<NatureArrow nature={mon.nature} stat={id}/></th><td className={natureClass(mon.nature,id)}>{mon.stats?.[id]??(id==="hp"?mon.maxhp:"—")}</td><td>{reference?.baseStats?.[id]??"—"}</td><td>{mon.ivs?.[id]??"—"}</td><td>{mon.evs?.[id]??0}</td></tr>)}</tbody></table></div><NatureLegend nature={mon.nature} labels={STAT_LABELS}/></section>

 <section className="pyramid-familiar-moves" aria-label="Current moves"><h3>Moves</h3><div className="learned-moves detail-current-moves">{(mon.moves||[]).map(m=>{const info={...(catalog.moves[m.id]||{id:m.id,name:moveLabel(m.id),type:"Normal"}),currentPP:m.pp,maxPP:m.maxpp};return <button type="button" key={m.id} className={"detail-move-row move-card-surface "+(m.pp===0?"pyramid-move-empty":"")} aria-label={moveLabel(m.id)+", "+m.pp+"/"+m.maxpp+" PP"} aria-haspopup="dialog" {...holdTip(()=>setMoveInfo(info))} onClick={()=>setMoveInfo(info)}><MoveCardContent move={info}/><span className="move-card-info" aria-hidden="true"><Icon name="info" size={22}/></span><span className="sr-only">{m.pp}/{m.maxpp} PP</span></button>})}</div></section>
 {moveInfo&&<MoveInfoModal info={moveInfo} species={mon.species} onClose={()=>setMoveInfo(null)}/>}

 <p className="muted small">Run traits and supplies affect only this expedition. Your real Pokémon and Bag stay unchanged.</p>
 </div>
 </SwipePage></div>,document.body);
}
function PyramidTeam({run,lead,setLead,onDetails,busy,target,onTarget,onRoster}){
 const locked=busy||run.phase==="battle";
 function row(m,reserve=false){
  const selected=target===m.id,fainted=m.hp<=0;
  return <div key={m.id} className="pyramid-team-member pyramid-horizontal-member" data-lead={!reserve&&lead===m.id} data-target={selected} data-fainted={fainted} data-reserve={reserve}>
   <button type="button" className={"pyramid-team-mon"+(reserve?" pyramid-reserve-member":"")} disabled={locked} aria-pressed={selected} onClick={()=>selected?onDetails(m.id):onTarget(m.id)} aria-label={selected?"View "+monLabel(m)+" · Lv. "+m.level+" details":"Select "+monLabel(m)+" for items"}>
    <div className="pyramid-team-sprite"><Sprite species={m.species} form={m.form} gender={m.gender} shiny={m.shiny} size={46}/>{selected&&<span className="pyramid-target-mark" aria-hidden="true"><Icon name="check" size={12}/></span>}</div>
    <div className="pyramid-horizontal-info"><div className="pyramid-horizontal-identity"><strong>{monLabel(m)}</strong><small className="pyramid-member-level">Lv. {m.level}</small></div>
     <div className="pyramid-horizontal-vitals"><span className="pyramid-team-hp">{m.hp}/{m.maxhp} HP</span><span className="pyramid-team-pp">{ppOf(m)}/{maxPPOf(m)} PP</span></div>
     <div className={"pyramid-hp "+(m.hp/m.maxhp<.34?"low":m.hp/m.maxhp<.65?"mid":"")}><i style={{width:`${100*m.hp/Math.max(1,m.maxhp)}%`}}/></div>
     {(fainted||m.status||m.item)&&<div className="pyramid-horizontal-traits">{fainted?<span className="pyramid-status pyramid-fainted-status">Fainted</span>:m.status&&<span className="pyramid-status">{m.status.toUpperCase()}</span>}{m.item&&<span className="pyramid-held-small"><ItemIcon id={m.item} size={15}/>{itemLabel(m.item)}</span>}</div>}
    </div>
   </button>
   {!reserve&&<button type="button" className="pyramid-lead-select" aria-pressed={lead===m.id} aria-label={lead===m.id?monLabel(m)+" is lead":"Set "+monLabel(m)+" as lead"} disabled={locked||fainted} onClick={()=>setLead(m.id)}>{lead===m.id?"✓ Lead":"Set lead"}</button>}
  </div>;
 }
 return <section className="panel pyramid-team-card pyramid-horizontal-roster" aria-label="Expedition team"><header className={"pyramid-panel-heading"+(run.expeditionVersion===1?" pyramid-active-roster-heading":"")}>{run.expeditionVersion===1?<><div className="pyramid-active-roster-title"><h2>Active battlers</h2><span className="muted small">{target?"Tap again for details":"Tap to select"}</span></div><button type="button" className="btn secondary pyramid-roster-edit" disabled={locked} onClick={onRoster}>Edit lineup</button></>:<><h2>Expedition team</h2><span className="muted small">{target?"Tap again for details":"Tap to select"}</span></>}</header>
 <div className="pyramid-team-grid pyramid-horizontal-list">{run.team.map(m=>row(m))}</div>
 {run.expeditionVersion===1&&<><header className="pyramid-panel-heading pyramid-reserve-heading"><h3>Reserve · {(run.reserve||[]).length}</h3></header>{run.reserve?.length?<div className="pyramid-reserve-grid pyramid-horizontal-list">{run.reserve.map(m=>row(m,true))}</div>:<small className="muted">{run.coopMode?"Replace a roster member when catching another Pokémon.":"Recruit wild Pokémon to expand your roster to six."}</small>}</>}</section>;
}
function RosterPicker({run,busy,onAction,onClose,onSaved}){
 const roster=asTeam(run),required=Math.min(3,roster.filter(m=>m.hp>0).length);
 const [ids,setIds]=useState(()=>run.team.filter(m=>m.hp>0).map(m=>m.id));
 const toggle=id=>setIds(prev=>prev.includes(id)?prev.filter(x=>x!==id):prev.length<required?[...prev,id]:prev);
 const save=async()=>{const result=await onAction("roster",{activeIds:ids});if(result?.ok){onSaved(ids[0]);onClose();}};
 return createPortal(<div className="catch-summary-backdrop"><section className="pyramid-roster-dialog" role="dialog" aria-modal="true" aria-label="Edit expedition lineup"><header><h2>Choose active battlers</h2><button type="button" className="btn secondary" aria-label="Close lineup" onClick={onClose} disabled={busy}>×</button></header><p className="muted small">Select {required} living Pokémon. The first leads; reserves earn {expandedBoonActive(run,"reserveTutor")?"65%":"half"} EXP.</p><div className="pyramid-lineup-cards">{roster.map(m=>{const i=ids.indexOf(m.id);return <div className="pyramid-lineup-row" key={m.id} data-selected={i>=0}><button type="button" disabled={busy||m.hp<=0||i<0&&ids.length>=required} aria-pressed={i>=0} className="pyramid-lineup-mon" onClick={()=>toggle(m.id)} aria-label={monLabel(m)+(i>=0?", selected":", reserve")}><Sprite species={m.species} form={m.form} gender={m.gender} shiny={m.shiny} size={44}/><span><strong>{monLabel(m)}</strong><small>Lv. {m.level} · {m.hp}/{m.maxhp} HP{m.hp<=0?" · Fainted":""}</small></span><b>{i>=0?i===0?"Lead":i+1:m.hp<=0?"–":"+"}</b></button>{i>0&&<button type="button" className="btn secondary pyramid-lineup-lead" disabled={busy} onClick={()=>setIds(prev=>[m.id,...prev.filter(x=>x!==m.id)])}>Set lead</button>}</div>;})}</div><button type="button" className="btn primary" disabled={busy||ids.length!==required||!required} onClick={save}>Save lineup · {ids.length}/{required}</button></section></div>,document.body);
}
const needsReserveChoice=run=>Boolean(run?.expeditionVersion===1&&run.phase!=="battle"&&run.cleared<FULL&&!pyramidLineupReady(run)&&(run.reserve||[]).some(m=>m.hp>0));
function ReserveChoice({run,busy,onAction}){
 const active=run.team.filter(m=>m.hp>0),options=(run.reserve||[]).filter(m=>m.hp>0),required=Math.min(3-active.length,options.length);
 const [selected,setSelected]=useState([]);
 const ids=selected.filter(id=>options.some(m=>m.id===id)).slice(0,required);
 const toggle=id=>setSelected(prev=>prev.includes(id)?prev.filter(x=>x!==id):ids.length<required?[...ids,id]:ids);
 const save=()=>onAction("roster",{activeIds:[...active.map(m=>m.id),...ids]});
 if(required<=0)return null;
 return <section className="pyramid-reserve-choice" aria-label="Choose active reserves"><header><h4>Choose {required===1?"a reserve":required+" reserves"}</h4><small>Fill {required===1?"the open active slot":required+" open active slots"}.</small></header><div className="pyramid-reserve-options">{options.map(m=><button type="button" className="pyramid-lineup-mon" key={m.id} aria-label={"Choose "+monLabel(m)} aria-pressed={ids.includes(m.id)} disabled={busy||(!ids.includes(m.id)&&ids.length>=required)} onClick={()=>toggle(m.id)}><Sprite species={m.species} form={m.form} gender={m.gender} shiny={m.shiny} size={36}/><span><strong>{monLabel(m)}</strong><small>Lv. {m.level} · {m.hp}/{m.maxhp} HP · {ppOf(m)}/{maxPPOf(m)} PP</small></span><Icon name={ids.includes(m.id)?"check":"plus"} size={18}/></button>)}</div><button type="button" className="btn primary" disabled={busy||ids.length!==required} onClick={save}>Confirm lineup · {ids.length}/{required}</button></section>;
}
function PayoutStrip({run}){
 if(run.rewardEligible===false)return null;
 const earned=run.cleared>=run.floor?(run.reward?.floorAward?.bpEarned??pyramidFloorBP(run.floor,run.ascension)):0;
 return <div className="pyramid-reward-strip" aria-label="Floor BP progress"><span><small>Earned</small><b>{earned>0?"+":""}{earned} BP</b></span><span><small>At risk</small><b>{run.unbankedBP||0} BP</b></span><span className="pyramid-secured-bp" aria-label={(run.bankedBP||0)+" BP secured in this run"}><small>Secured</small><b>{run.bankedBP||0} BP</b></span><span><small>Next checkpoint</small><b className="pyramid-floor-inline"><Icon name="stairs" size={13} data-floor-glyph="true"/>{run.cleared>=FULL?"Summit":"Floor "+nextCheckpoint(run.cleared)}</b></span></div>;
}
function Bag({run,busy,onAction,onDetails,target,onTarget}){
 const [picker,setPicker]=useState(null),[ether,setEther]=useState(null);
 const team=asTeam(run),mon=team.find(m=>m.id===target),supplies=displaySupplies(run.supplies),stashSupported=run.heldStash!==undefined;
 const usable=supplies.filter(([id])=>!["evolutionToken",...PYRAMID_BALL_TYPES.map(b=>b.id)].includes(id));
 const stash=Object.entries(run.heldStash||{}).filter(([id,n])=>ITEMS[id]?.kind==="held"&&n>0),holders=team.filter(m=>m.item);
 const blocked=busy||pendingDraft(run)||pendingRecruit(run)||run.reward?.draftPending;
 const etherMon=team.find(m=>m.id===ether?.targetId);
 const cannotUse=(id,m)=>!m||(["potion","superpotion","hyperpotion","maxpotion"].includes(id)&&(!m.hp||m.hp>=m.maxhp))||(["revive","maxrevive"].includes(id)&&!!m.hp)||(id==="antidote"&&(!m.hp||!m.status))||(["ether","maxether"].includes(id)&&(!m.hp||!(m.moves||[]).some(v=>v.pp<v.maxpp)))||(id==="abilityPill"&&!(m.abilityOptions||[]).some(a=>a!==m.ability));
 const use=(item,m,move)=>onAction("item",{item,targetId:m.id,...(move?{move}:{})});
 const applySupply=(id,m)=>["ether","maxether"].includes(id)?setEther({item:id,targetId:m.id}):["natureMint","abilityPill"].includes(id)?onDetails(m.id,id):use(id,m);
 const canTarget=(choice,m)=>{
  if(choice.kind==="supply")return !cannotUse(choice.item,m);
  if(choice.kind==="held")return m.item!==choice.item;
  return m.id!==choice.sourceId&&m.item!==choice.item;
 };
 const applyChoice=async(choice,m)=>{
  if(choice.kind==="supply")return applySupply(choice.item,m);
  if(choice.kind==="held")return onAction("heldEquip",{item:choice.item,targetId:m.id});
  return onAction("heldTransfer",{item:choice.item,sourceId:choice.sourceId,targetId:m.id});
 };
 const chooseTarget=async m=>{
  const choice=picker;if(!choice||blocked||!canTarget(choice,m))return;
  onTarget(m.id);setPicker(null);await applyChoice(choice,m);
 };
 const request=choice=>{
  if(blocked)return;
  if(mon&&choice.kind==="transfer"&&choice.sourceId===mon.id)return onAction("heldUnequip",{targetId:mon.id});
  if(mon&&canTarget(choice,mon))return applyChoice(choice,mon);
  setPicker(choice);
 };
 const eligible=choice=>team.some(m=>canTarget(choice,m));
 const supplyCard=(id,n)=>{
  const choice={kind:"supply",item:id},content=<><ItemIcon id={itemSprite(id)} size={22}/><b>×{n}</b><small>{itemLabel(id)}</small></>;
  const actionable=usable.some(([k])=>k===id);
  return actionable?<button key={id} type="button" className="pyramid-supply-use" title={ITEMS[id]?.text} aria-label={"Use "+itemLabel(id)+(mon?" on "+monLabel(mon):"")} disabled={blocked||(mon?cannotUse(id,mon):!eligible(choice))} onClick={()=>request(choice)}>{content}</button>:<span key={id} data-inapplicable={mon?true:undefined} aria-label={itemLabel(id)+", "+n+(mon?", not usable on "+monLabel(mon):"")}>{content}</span>;
 };
 const heldCard=(id,n,holder)=>{
  const choice=holder?{kind:"transfer",item:id,sourceId:holder.id}:{kind:"held",item:id};
  const own=holder&&mon?.id===holder.id;
  const label=own?"Unequip "+itemLabel(id)+" from "+monLabel(holder):holder?"Transfer "+itemLabel(id)+" from "+monLabel(holder)+(mon?" to "+monLabel(mon):""):"Equip "+itemLabel(id)+(mon?" on "+monLabel(mon):"");
  const disabled=blocked||(!holder&&(mon?!canTarget(choice,mon):!eligible(choice)))||(holder&&!own&&mon&&!canTarget(choice,mon));
  return <button key={holder?holder.id:id} type="button" className="pyramid-supply-use pyramid-held-tile" data-equipped={!!holder} title={ITEMS[id]?.text} aria-label={label} disabled={disabled} onClick={()=>request(choice)}><ItemIcon id={id} size={24}/>{holder?<Sprite species={holder.species} form={holder.form} gender={holder.gender} shiny={holder.shiny} size={22}/>:<b>×{n}</b>}<small>{itemLabel(id)}</small>{holder&&<small className="pyramid-held-holder">{monLabel(holder)} · {own?"Unequip":"Held"}</small>}</button>;
 };
 return <section className="panel pyramid-bag" aria-label="Pyramid run-only supplies"><header className="pyramid-panel-heading"><h2>Run Bag</h2></header>
 {run.floor===1&&run.room===1&&run.phase==="boon"&&<p className="pyramid-start-note">Your free starter pack{run.starterKit?" · "+pyramidStarterKitLabel(run.starterKit):""}, provided on entry. Your personal Bag is untouched.</p>}
 {mon?<p className="pyramid-bag-selection" aria-live="polite"><Icon name="check" size={14}/> Use on <strong>{monLabel(mon)}</strong></p>:<p className="pyramid-bag-selection">Tap an item to choose a Pokémon.</p>}
 {!supplies.length?<p className="pyramid-start-note">No supplies remaining. Find more in the Pyramid or buy them at Supply Shops.</p>:<div className="pyramid-supply-grid" aria-label="Supplies">{supplies.map(([id,n])=>supplyCard(id,n))}</div>}
 {stashSupported&&<section className="pyramid-held-stash" aria-label="Run held items"><header className="pyramid-panel-heading"><h3>Held items</h3><small>{stash.reduce((n,[,qty])=>n+qty,0)} stored</small></header>
 {!stash.length&&!holders.length?<p className="pyramid-start-note">Held rewards and unequipped items appear here.</p>:<div className="pyramid-supply-grid">{stash.map(([id,n])=>heldCard(id,n))}{holders.map(m=>heldCard(m.item,1,m))}</div>}</section>}
 {picker&&createPortal(<div className="catch-summary-backdrop" onClick={e=>{if(e.target===e.currentTarget&&!busy)setPicker(null);}}><section className="panel catch-summary pyramid-end-dialog pyramid-bag-picker" role="dialog" aria-modal="true" aria-label={"Choose a Pokémon for "+itemLabel(picker.item)}>
 <div className="pyramid-bag-picker-heading"><ItemIcon id={itemSprite(picker.item)} size={34}/><h2>{itemLabel(picker.item)}</h2></div>{picker.kind!=="supply"&&<p className="muted small">{ITEMS[picker.item]?.text}</p>}
 {picker.kind==="transfer"&&<button type="button" className="btn secondary" disabled={blocked} onClick={async()=>{const r=await onAction("heldUnequip",{targetId:picker.sourceId});if(r?.ok!==false)setPicker(null);}}>Return to Bag</button>}
 <div className="pyramid-draft-target-list">{team.filter(m=>canTarget(picker,m)).map(m=><button type="button" key={m.id} className="pyramid-draft-target-row" disabled={blocked} aria-label={monLabel(m)} onClick={()=>chooseTarget(m)}><Sprite species={m.species} form={m.form} gender={m.gender} shiny={m.shiny} size={36}/><span><strong>{monLabel(m)}</strong><small>{picker.kind==="supply"?m.hp+"/"+m.maxhp+" HP · "+ppOf(m)+"/"+maxPPOf(m)+" PP":m.item?itemLabel(m.item)+" returns to Bag":"No held item"}</small></span><Icon name="chevron" size={18}/></button>)}</div><button type="button" className="btn secondary" disabled={busy} onClick={()=>setPicker(null)}>Cancel</button></section></div>,document.body)}
 {ether&&etherMon&&usable.some(([id])=>id===ether.item)&&createPortal(<div className="catch-summary-backdrop" onClick={e=>{if(e.target===e.currentTarget&&!busy)setEther(null);}}><section className="panel catch-summary pyramid-end-dialog pyramid-ether-dialog" role="dialog" aria-modal="true" aria-label={"Restore PP for "+monLabel(etherMon)}>
 <h2>{itemLabel(ether.item)}</h2><div className="pyramid-ether-target"><Sprite species={etherMon.species} form={etherMon.form} gender={etherMon.gender} shiny={etherMon.shiny} size={38}/><strong>{monLabel(etherMon)}</strong></div>
 <div className="pyramid-move-grid" aria-label="Choose a move">{(etherMon.moves||[]).map(m=><button type="button" className="btn secondary" key={m.id} disabled={blocked||m.pp>=m.maxpp} onClick={async()=>{const r=await use(ether.item,etherMon,m.id);if(r?.ok!==false)setEther(null);}}>{moveLabel(m.id)} · {m.pp}/{m.maxpp}</button>)}</div><button type="button" className="btn secondary" disabled={busy} onClick={()=>setEther(null)}>Cancel</button></section></div>,document.body)}
 </section>;
}
function Route({run,busy,onAction,lead}){
 if(run.rewardDraft&&run.map?.nodes?.length)return <PyramidRouteMap run={run} busy={busy} battleBlocked={!pyramidLineupReady(run)} onChoose={nodeId=>onAction("choose",{nodeId,lead})}/>;
 const nodes=run.nodes||[];
 return <section className="panel pyramid-route" aria-label="Choose your next room"><header className="pyramid-panel-heading"><h2>{nodes.length===1&&nodes[0].kind==="champion"?actLabel(actOf(run))+" Champion":nodes.length===1&&nodes[0].kind==="guardian"?"The floor guardian":"Choose your path"}</h2><span className="muted small">{nodes.length===1?"Required room":"Pick one room"}</span></header>
 <div className="pyramid-path-map" aria-hidden="true"><span className="pyramid-path-start">{run.room>1?`Room ${run.room-1} complete`:"Entry"}</span><svg viewBox="0 0 300 22" preserveAspectRatio="none"><path d={nodes.length===1?"M150 0v22":nodes.length===2?"M150 0v7H75v15m75-15h75v15":"M150 0v7H50v15m100-15h100v15M150 7v15"} fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 2"/></svg></div>
 <div className={`pyramid-path-choices ${nodes.length===1?"single":nodes.length===2?"double":""}`}>{nodes.map(n=>{const t=nodeTypes[n.kind]||nodeTypes.event;return <button type="button" key={n.id} className={`pyramid-room-choice ${t.color}${n.kind==="champion"?" pyramid-champion-node":""}`} disabled={busy} onClick={()=>onAction("choose",{nodeId:n.id,lead})}><span className="pyramid-node-icon">{n.kind==="event"?<span className="pyramid-question">?</span>:<Icon name={t.icon} size={22}/>}</span><strong>{n.label}</strong><span>{n.description}</span></button>;})}</div>
 <div className="pyramid-path-footer">{nodes.length===1&&nodes[0].kind==="champion"?"Defeat the Champion to finish this Act.":nodes.length===1?"This battle is required to clear the floor.":"Unchosen rooms are skipped."}</div></section>;
}
function SupplyShop({run,busy,onAction}){
 const [selected,setSelected]=useState(null),[draft,setDraft]=useState(1),[error,setError]=useState(""),[receipt,setReceipt]=useState(null),[targetId,setTargetId]=useState(null),[move,setMove]=useState(null),[moveInfo,setMoveInfo]=useState(null);
 const items=run.reward?.shop?.items||[],money=run.money||0;
 const service=row=>["training","tutor"].includes(row.kind);
 const eligible=row=>(row.targets||[]).filter(t=>asTeam(run).some(m=>m.id===t.id&&m.hp>0&&(row.kind==="training"?m.level===t.levelBefore:t.moves?.some(id=>!m.moves.some(x=>x.id===id)))));
 const maxFor=row=>Math.max(0,Math.min(row.stock||0,row.kind==="relic"?((run.relics||[]).some(r=>r.id===row.id)?0:1):row.kind==="held"?1:service(row)?(eligible(row).length?1:0):9-(run.supplies?.[row.id]||0),row.price>0?Math.floor(money/row.price):0));
 const buy=async(row,count,extra={})=>{
   setError("");setReceipt(null);
   const response=await onAction("buy",{item:row.id,quantity:count,...(service(row)?{targetId,move,...extra}:{})});
   if(response?.ok===false){setError(response.error||"Purchase could not be completed.");return;}
   setReceipt({id:row.id,n:count});setDraft(1);setTargetId(null);setMove(null);
 };
 const picture=(row,size)=>service(row)?<Icon name={row.kind==="training"?"star":"battle"} size={size}/>:<ItemIcon fitted id={row.icon||itemSprite(row.id)} size={size}/>;
 return <section className="pyramid-shop" aria-label="Supply Shop">
 <header className="pyramid-shop-heading"><span><small>Supplies &amp; services</small></span><MoneyPill money={money}/></header>
 <div className="compact-item-list pyramid-shop-list">{items.map(row=>{
   const isRelic=row.kind==="relic",isHeld=row.kind==="held",isService=service(row),owned=isRelic?((run.relics||[]).some(r=>r.id===row.id)?1:0):isHeld?(run.heldStash?.[row.id]||0):run.supplies?.[row.id]||0,max=maxFor(row),expanded=row.id===selected,qty=Math.max(1,Math.min(draft,max));
   const targets=eligible(row),target=asTeam(run).find(m=>m.id===targetId),targetOffer=targets.find(t=>t.id===targetId);
   const reason=!row.stock?"Sold out":isRelic&&owned?"Already owned":isService&&!targets.length?"No eligible Pokémon":!isRelic&&!isHeld&&!isService&&owned>=9?"Run pouch full":max===0?"Not enough run money":"";
   const needsReplace=row.kind==="tutor"&&move&&target?.moves.length>=4;
   return <div key={row.id} className="panel compact-item-row" data-item-id={row.id}>
    <button type="button" className="compact-item-summary" aria-label={(expanded?"Close ":"Select ")+row.label} aria-expanded={expanded} disabled={busy} onClick={()=>{setSelected(expanded?null:row.id);setDraft(1);setTargetId(null);setMove(null);setError("");setReceipt(null);}}>
     <span className="compact-item-face"><span className="compact-item-icon">{picture(row,27)}</span><span className="compact-item-name"><strong>{row.label}{(isRelic||isHeld)&&<> <PyramidRarity value={row.rarity}/></>}</strong><small className="compact-item-caption">{isRelic?"Run-wide relic":isHeld?"Held item · ×"+owned+" in stash":isService?"Service":"×"+owned+" owned"} · {row.stock?"Stock "+row.stock:"Sold out"}</small></span><span className={"compact-item-meta "+(!max?"is-short":"")}><span>{formatMoney(row.price)}</span><Icon name={expanded?"down":"chevron"} size={14}/></span></span>
    </button>
    {receipt?.id===row.id&&<div className="pyramid-shop-receipt" role="status"><span className="pyramid-room-pill">{picture(row,22)}<span>{isHeld?"Added to held-item stash":row.label}</span>{!isService&&!isHeld&&<b>×{receipt.n}</b>}<Icon name="check" size={15}/></span></div>}
    {expanded&&<section className="compact-item-detail mart-preview-inline pyramid-shop-item" aria-label={"Buy "+row.label}><p className="muted small">{isRelic||isService?row.description:draftRewardEffect({kind:isHeld?"held":"supply",item:row.id,description:ITEMS[row.id]?.text||"Run-only supply."},run)}</p>
    {isHeld&&<small className="muted">Adds this item to your run-only held-item stash. Equip it from your bag.</small>}
    {reason&&<p className="muted small" role="status">{reason}</p>}
    {isService&&max>0&&<div className="pyramid-draft-target-list"><strong>Choose a Pokémon</strong>{targets.map(t=>{const m=asTeam(run).find(x=>x.id===t.id);return <button key={t.id} type="button" className="pyramid-draft-target-row" aria-pressed={targetId===m.id} onClick={()=>{setTargetId(m.id);setMove(null);}} disabled={busy}><Sprite species={m.species} form={m.form} shiny={m.shiny} size={32}/><span><strong>{monLabel(m)}</strong><small>{row.kind==="training"?"Lv. "+t.levelBefore+" → "+t.levelAfter:"Choose from "+t.moves.length+" legal moves"}</small></span>{targetId===m.id?<Icon name="check" size={17}/>:<Icon name="chevron" size={16}/>}</button>})}</div>}
    {row.kind==="tutor"&&targetOffer&&max>0&&<div className="pyramid-daycare-moves" role="group" aria-label="Choose move lesson"><strong>Choose a move</strong>{targetOffer.moves.filter(id=>!target.moves.some(x=>x.id===id)).map(id=>{const data=catalog.moves[id];return <div key={id} className="pyramid-daycare-move-card" data-selected={move===id}><button type="button" className="pyramid-daycare-move-option move-card-surface" aria-label={"Choose "+moveLabel(id)} aria-pressed={move===id} disabled={busy} {...holdTip(()=>setMoveInfo(data))} onClick={()=>setMove(id)}><MoveCardContent move={data}/></button><button type="button" className="pyramid-daycare-move-info" aria-label={"About "+moveLabel(id)} onClick={()=>setMoveInfo(data)} disabled={busy}><Icon name="info" size={23}/></button></div>})}</div>}
    {needsReplace&&<PyramidMoveCompare title={monLabel(target)+": Learn "+moveLabel(move)+" · "+formatMoney(row.price)} mon={target} move={move} busy={busy||!max} onReplace={replace=>buy(row,1,{replace})}/>}
    {!needsReplace&&<div className="mart-preview-purchase">{!isRelic&&!isHeld&&!isService&&<div className="mart-preview-quantity"><Stepper name={row.label} value={qty} max={Math.max(1,max)} busy={busy||!max} onChange={setDraft}/>{max>1&&<button type="button" className="btn secondary" disabled={busy||qty>=max} onClick={()=>setDraft(max)}>Max</button>}</div>}<button type="button" className="btn primary" disabled={busy||!max||isService&&!targetOffer||row.kind==="tutor"&&!move} aria-label={"Buy "+qty+" "+row.label+" for "+formatMoney(qty*row.price)} onClick={()=>buy(row,qty)}>Buy <span>{formatMoney(qty*row.price)}</span></button></div>}
    {error&&<p role="alert" className="mart-preview-error">{error}</p>}</section>}
   </div>;
 })}</div>
 {moveInfo&&<MoveInfoModal info={moveInfo} species={asTeam(run).find(m=>m.id===targetId)?.species} onClose={()=>setMoveInfo(null)}/>}
 </section>;
}
// Capture is a post-defeat decision, never a path/reward-card action.
const pendingRecruit=run=>Boolean(run?.phase==="reward"&&(run.reward?.recruit||run.reward?.catch&&pyramidBallCount(run)>0));
function PyramidRecruit({run,busy,onAction}){
 const reward=run?.reward||{},team=asTeam(run),recruit=reward.recruit,offer=reward.catch,balls=pyramidBallCount(run),unlock=reward.collectionUnlock?.new?reward.collectionUnlock:null;
 const rosterLimit=run?.coopMode?3:6;
 const reserveOpen=run?.expeditionVersion===1&&team.length<rosterLimit&&!team.some(m=>m.species===recruit?.species);
 const options=pyramidBallOptions(run),[chosen,setChosen]=useState(null),[compare,setCompare]=useState(false),selected=options.find(b=>b.id===chosen)||options[0];
 if(recruit)return <section className="pyramid-recruit-result pyramid-caught-result" aria-label="Caught wild Pokémon">
   <div className="pyramid-recruit-hero"><Sprite species={recruit.species} form={recruit.form} shiny={recruit.shiny} size={50}/><div><strong>{monLabel(recruit)} · Lv. {recruit.level}</strong><small className="pyramid-caught-label">{run.expeditionVersion===1?"Caught · Full HP & PP":"Caught!"}</small></div>{run.expeditionVersion===1&&<button type="button" className="btn secondary pyramid-recruit-compare-open" disabled={busy} onClick={()=>setCompare(true)}>Compare</button>}</div>
   {compare&&<PyramidRecruitCompare recruit={recruit} team={team} activeIds={run.team.map(m=>m.id)} onClose={()=>setCompare(false)}/>}
   {unlock&&<div className="pyramid-unlock-inline" role="status" aria-label="Permanent Pyramid collection unlock"><Icon name="check" size={17}/><div><strong>{speciesLabel(unlock.species)} unlocked permanently</strong></div></div>}
   <h4 className="pyramid-swap-heading">{run.expeditionVersion===1?(reserveOpen?"Expedition roster · "+team.length+"/"+rosterLimit:"Replace a roster member"):"Swap into your team?"}</h4>{reserveOpen&&<button className="btn primary pyramid-keep-team" disabled={busy} onClick={()=>onAction("recruit")}>Add to reserves</button>}
   {!reserveOpen&&<div className="pyramid-recruit-swap">{team.map(m=><button type="button" key={m.id} className="pyramid-cache-option" disabled={busy||team.some(other=>other.id!==m.id&&other.species===recruit.species)} onClick={()=>onAction("recruit",{targetId:m.id})}><Sprite species={m.species} form={m.form} shiny={m.shiny} size={32}/><span><strong>Replace {monLabel(m)}</strong><small>Lv. {m.level} · {m.hp}/{m.maxhp} HP{run.expeditionVersion===1?(run.team.includes(m)?" · Active":" · Reserve"):""}</small></span><Icon name="chevron" size={16}/></button>)}</div>}
   <button type="button" className="btn secondary pyramid-keep-team" disabled={busy} onClick={()=>onAction("skipCatch")}>{run.expeditionVersion===1?"Collection only":"Keep current team"}</button>
 </section>;
 if(offer&&balls>0)return <section className="pyramid-recruit-result" aria-label="Recruit defeated wild Pokémon">
  <div className="pyramid-recruit-hero"><Sprite species={offer.species} form={offer.form} shiny={offer.shiny} size={50}/><div><strong>{speciesLabel(offer.species)} · Lv. {offer.level}</strong><small aria-live="polite">{offer.attempts?"Broke free!":"Ready to catch"}</small></div>{options.length===1&&<span className="pyramid-ball-count"><ItemIcon id={itemSprite(selected.id)} size={20}/> ×{selected.count}</span>}</div>
  {offer.recruitLevel&&<p className="muted small">Joins at Lv. {offer.recruitLevel} · Full HP &amp; PP</p>}
  {options.length>1&&<div className="pyramid-ball-options" aria-label="Choose run Poké Ball">{options.map(b=><button key={b.id} type="button" className="btn secondary" aria-label={b.name+" ×"+b.count+", "+pct(b.chance)+"% catch chance"} aria-pressed={b.id===selected.id} disabled={busy} onClick={()=>setChosen(b.id)}><span className="pyramid-ball-choice-top"><ItemIcon id={itemSprite(b.id)} size={27}/><b>×{b.count}</b></span></button>)}</div>}
  <div className="pyramid-recruit-odds"><span>Catch <b>{pct(selected.chance)}%</b></span><span>Flee on break <b>{pct(offer.fleeChance??.15)}%</b></span></div>
  <div className="pyramid-recruit-actions"><button type="button" className="btn primary" aria-label={offer.attempts&&selected.id==="ball"?"Throw again":"Throw "+selected.name} disabled={busy} onClick={()=>onAction("catch",selected.id==="ball"?{}:{ball:selected.id})}><ItemIcon id={itemSprite(selected.id)} size={22}/>{offer.attempts?"Throw again":"Throw"}</button><button type="button" className="btn secondary" disabled={busy} onClick={()=>onAction("skipCatch")}>Leave wild Pokémon</button></div>
 </section>;
 if(["fled","exhausted","left","caught"].includes(reward.catchOutcome))return <p className="pyramid-recruit-outcome" role="status">{reward.catchOutcome==="fled"?"The wild Pokémon fled.":reward.catchOutcome==="exhausted"?"No Poké Balls remain.":reward.catchOutcome==="left"?(reward.collectionUnlock?"Current expedition team unchanged.":"You left the wild Pokémon."):"Wild Pokémon caught for this expedition."}</p>;
 return null;
}
function PyramidRewardPicker({run,busy,error,onAction,onDone}){
 const draft=pendingDraft(run),evolution=pendingEvolutionMoves(run),relic=pendingRelic(run),finished=useRef(false);
 useEffect(()=>{if(!draft&&!evolution&&!relic&&!busy&&!run?.reward?.draftPending&&!finished.current){finished.current=true;onDone?.();}},[draft,evolution,relic,busy,run?.reward?.draftPending,onDone]);
 if(!draft&&!evolution&&!relic)return null;
 return createPortal(<div className="catch-summary-backdrop pyramid-reward-picker-backdrop"><section className={"panel catch-summary pyramid-reward-picker"+(!draft&&!evolution&&relic?" pyramid-relic-reward-picker":"")} role="dialog" aria-modal="true" aria-label={draft?"Encounter reward":evolution?"Evolution move choice":"Relic reward"}>
  {(draft||evolution)&&<header className="pyramid-reward-picker-head"><h2>{evolution&&!draft?"Evolution Moves":<><Icon name="stairs" size={18} data-floor-glyph="true" className="pyramid-floor-title-glyph"/>Floor {run?.floor}</>}</h2></header>}
  {draft?<PyramidRewardDraft run={run} busy={busy} onAction={onAction} itemLabel={itemLabel} itemSprite={itemSprite}/>:evolution?<PyramidEvolutionMoves run={run} busy={busy} onAction={onAction}/>:<RelicOffers run={run} busy={busy} onAction={onAction}/>} 
  {error&&<p role="alert" className="muted small">{error}</p>}
 </section></div>,document.body);
}
export function PyramidBattleResult({result,run,last,busy,error,onAction,onDone}){
 const [pickerOpen,setPickerOpen]=useState(false);
 const summaryRef=useRef(null),recruiting=Boolean(run?.reward?.recruit);
 useLayoutEffect(()=>{const controls=summaryRef.current?.closest(".battle-controls");if(controls){controls.scrollTop=0;const inner=summaryRef.current?.closest(".battle-post-turn");if(inner)inner.scrollTop=0;}},[recruiting]);
 const newDraft=Boolean(run?.rewardDraft),needsPicker=pendingDraft(run)||pendingEvolutionMoves(run)||pendingRelic(run),capturePending=pendingRecruit(run)||Boolean(run?.reward?.draftPending);
 const reserveChoice=needsReserveChoice(run)&&!capturePending&&!needsPicker;
 const summary=run?.reward?.summary||result?.summary;
 const mode=run?.rewardEligible??result?.rewardEligible??summary?.rewardEligible,practice=mode===false;
 const won=summary?.won??!result?.lost,lost=!won;
 const floor=summary?.floor??result?.floor??run?.floor??0,room=summary?.room??result?.room??run?.room;
 const champion=summary?.kind==="champion"||result?.champion,floorCleared=won&&(summary?.kind==="guardian"||champion||floor>0&&(result?.cleared??run?.cleared??0)>=floor);
 // The Guardian/Champion can supply authoritative whole-floor combat totals.
 // Older runs with no complete ledger deliberately retain the single battle.
 const tally=floorCleared&&summary?.floorTotals?summary.floorTotals:summary;
 const floorTotals=Boolean(floorCleared&&summary?.floorTotals&&summary.floorTotals.battles>1);
 const money=tally?.moneyEarned??result?.runMoneyEarned??run?.reward?.moneyEarned??0,earnedBP=tally?.bpEarned??0;
 const team=tally?.team||[],xp=team.reduce((sum,m)=>sum+(m.xpGained||0),0);
 const terminal=lost?{...last,reason:"defeat",cleared:last?.cleared??result?.cleared??0,champions:last?.champions??result?.champions??[]}:run?.reward?.summit?{...run,reason:"victory",newBest:run.cleared>run.previousBest,finalTeam:asTeam(run)}:null;
 if(terminal)return <section ref={summaryRef} className="pyramid-battle-result pyramid-summary-flat pyramid-final-battle" aria-label="Pyramid battle result">
   <PyramidRunHero last={terminal} compact/>
   <PyramidFinalTeam team={terminal.finalTeam}/>
   {error&&<p role="alert" className="muted small">{error}</p>}
   <button type="button" className="btn primary pyramid-result-done" disabled={busy} onClick={onDone}>{lost?"View expedition recap":"Continue to Pyramid"} <Icon name="chevron" size={16}/></button>
 </section>;
 const title=run?.reward?.summit?"Summit conquered!":lost?"Expedition ended":champion?actLabel(Math.ceil(floor/10))+" Champion defeated":floorCleared?"Floor "+floor+" complete":"Battle complete";
 return <section ref={summaryRef} className="pyramid-battle-result pyramid-summary-flat" aria-label="Pyramid battle result">
   {run?.reward?.summit&&<div className="pyr-summit"><span>30 FLOORS · 3 CHAMPIONS</span><div>{run.team.map(m=><Sprite key={m.id} species={m.species} form={m.form} shiny={m.shiny} size={60}/>)}</div></div>}
   <header className="pyramid-result-head"><Icon name={lost?"shield":floorCleared||champion||run?.reward?.summit?"stairs":"check"} size={24} data-floor-glyph={!lost&&(floorCleared||champion||run?.reward?.summit)?true:undefined}/><div><h3>{title}</h3>{floorTotals&&<small>{tally.battles} battles</small>}{!floorCleared&&!lost&&room&&!run?.rewardDraft&&<small>Floor {floor} · Room {room}</small>}</div></header>
   {!!summary?.relicFeedback?.length&&<div className="pyr-impact" aria-label="Relic effects">{summary.relicFeedback.map((r,i)=><span key={i}>{r.label} · {r.detail}</span>)}</div>}
   {!lost&&<>{(money>0||xp>0||earnedBP>0||floorCleared)&&<div className="pyramid-result-gains" aria-label="Battle rewards">
    {money>0&&<span data-reward-tone="money"><strong>+{formatMoney(money)}</strong><small>Run money</small></span>}
    {xp>0&&<span data-reward-tone="experience"><strong>+{xp.toLocaleString()}</strong><small>Team EXP</small></span>}
    {(floorCleared||!practice&&earnedBP>0)&&<span className="pyramid-summary-bp" data-reward-tone={!practice&&earnedBP>0?"points":"none"} aria-label="Battle Points earned"><strong>{!practice&&earnedBP>0?"+"+earnedBP+" BP":"-"}</strong><small>BP earned</small></span>}
   </div>}
   {!practice&&tally?.bpCapped>0&&<small className="pyramid-result-cap">{tally.bpCapped} BP exceeded today's cap.</small>}
   {!recruiting&&run?.reward?.collectionUnlock?.new&&<div className="pyramid-unlock-inline" role="status" aria-label="Permanent Pyramid collection unlock"><Icon name="check" size={17}/><div><strong>{speciesLabel(run.reward.collectionUnlock.species)} unlocked permanently</strong></div></div>}
   {summary?.championRecovery&&<section className="pyramid-champion-recovery" aria-label="Champion recovery">
    <div><Icon name="heart" size={21}/><span><strong>Party restored</strong><small>All surviving Pokémon · Full HP &amp; PP · Status cleared</small></span></div>
    <div className="pyramid-champion-recovery-gains">{summary.championRecovery.hpRestored>0&&<span>+{summary.championRecovery.hpRestored} HP</span>}{summary.championRecovery.ppRestored>0&&<span>+{summary.championRecovery.ppRestored} PP</span>}{summary.championRecovery.statusCured>0&&<span>{summary.championRecovery.statusCured} cured</span>}</div>
   </section>}
   <MasteryUnlocks reward={run?.reward}/>
   {!!tally?.evolutionReceipts?.length&&<section className="pyramid-evolved-list" aria-label="Pokémon evolved">{tally.evolutionReceipts.map((e,i)=><div key={e.id+":"+i} className="pyramid-evolved-row"><Sprite species={e.from} form={e.fromForm} gender={e.gender} shiny={e.shiny} size={32}/><span className="pyramid-evolved-arrow" aria-hidden="true">→</span><Sprite species={e.to} form={e.form} gender={e.gender} shiny={e.shiny} size={36}/><div><strong>{speciesLabel(e.from)} → {speciesLabel(e.to)}</strong></div><div className="pyramid-evolved-stats" aria-label="Stat increases">{Object.entries(e.stats||{}).filter(([,v])=>v!==0).map(([key,v])=><span key={key}><small>{{hp:"HP",atk:"Atk",def:"Def",spa:"SpA",spd:"SpD",spe:"Spe"}[key]||key}</small><b data-negative={v<0||undefined}>{v>0?"+":""}{v}</b></span>)}</div></div>)}</section>}
   <PyramidRecruit run={run} busy={busy} onAction={onAction}/>
   {!!team.length&&<section className="pyramid-result-team" aria-label="Pokémon growth"><h4>{floorTotals?"Floor growth":"Team growth"}</h4><div>{team.map(m=><span key={m.id}><Sprite species={m.species} form={m.form} gender={m.gender} shiny={m.shiny} size={32}/><strong>{speciesLabel(m.species)}</strong>{m.reserve&&<small className="pyramid-growth-reserve">Reserve</small>}<small>{m.levelBefore!==m.levelAfter?<>Lv. {m.levelBefore} <b>→ {m.levelAfter}</b></>:"Lv. "+m.levelAfter}</small>{m.xpGained>0&&<small className="pyramid-xp">+{m.xpGained.toLocaleString()} EXP</small>}</span>)}</div></section>}
   {reserveChoice&&<ReserveChoice key={run.id+":"+run.floor+":"+run.room} run={run} busy={busy} onAction={onAction}/>}
   </>}
   {error&&<p role="alert" className="muted small">{error}</p>}
   <button type="button" className="btn primary pyramid-result-done" disabled={busy||capturePending||reserveChoice} onClick={()=>needsPicker?setPickerOpen(true):onDone()}>{needsPicker||newDraft&&capturePending?"Continue":"Continue to Pyramid"}</button>
   {pickerOpen&&<PyramidRewardPicker run={run} busy={busy} error={error} onAction={onAction} onDone={()=>{if(needsReserveChoice(run))setPickerOpen(false);else onDone();}}/>}
 </section>;
}
function OfferedMove({mon,move,busy,action,onAction}){
 const learn=replace=>onAction(action,{targetId:mon.id,move,...(replace?{replace}:{})});
 const data=catalog.moves[move];
 return <div className="pyramid-move-new">
  {mon.moves.length<4?<>
   <b>{monLabel(mon)} · {moveLabel(move)}</b>
   <span>{data?.type} · {data?.power||"—"} PWR · {data?.pp||"—"} PP</span>
   <button className="btn primary" disabled={busy} onClick={()=>learn()}>{action==="learnMemory"?"Learn remembered move":"Learn in empty slot"}</button>
  </>:<PyramidMoveCompare title={monLabel(mon)+": Learn "+moveLabel(move)} mon={mon} move={move} busy={busy} onReplace={learn}/>}
 </div>;
}
function MemoryOffers({run,busy,onAction}){
 const offers=run?.reward?.memoryOffers||[],team=asTeam(run),[selected,setSelected]=useState(null);
 const offer=offers.find(v=>v.id===selected?.id&&v.move===selected?.move),mon=team.find(m=>m.id===offer?.id);
 if(!offers.length)return null;
 return <section className="pyramid-growth-choice pyramid-memory-offers" aria-label="Remembered move offers">
 <small className="eyebrow">REMEMBERED MOVES</small><p className="muted small">Your starter's remembered move is ready to learn. Optional, for this expedition only.</p>
 {offers.map(v=>{const m=team.find(m=>m.id===v.id);return m&&<button key={v.id+v.move} type="button" className="pyramid-cache-option" aria-pressed={offer===v} disabled={busy} onClick={()=>setSelected(v)}><Sprite species={m.species} size={36}/><span><strong>{moveLabel(v.move)}</strong><small>{monLabel(m)} · {catalog.moves[v.move]?.type}</small></span><Icon name="chevron" size={18}/></button>})}
 {offer&&mon&&<OfferedMove key={mon.id+":"+offer.move} mon={mon} move={offer.move} busy={busy} action="learnMemory" onAction={onAction}/>}
 </section>;
}
function MasteryUnlocks({reward}){
 const unlocks=[...(reward?.masteryUnlocks||[]),...(reward?.starterTechniqueUnlocks||[])];
 return unlocks.length>0&&<section className="pyramid-mastery-unlocks" aria-label="Permanent mastery unlocks">{unlocks.map((u,i)=><div className="pyramid-collection-unlock" key={u.species+u.kind+u.value+i}><Sprite species={u.species} size={42}/><div><strong>{speciesLabel(u.species)} · {u.kind==="starterTechnique"?"Starting moves unlocked":u.kind==="nature"?u.value+" nature":(u.label?u.label+" ability":"Ability unlocked")}</strong><small>{u.kind==="starterTechnique"?u.label:"Permanent mastery unlock · Available for future Pyramid starters when legal."}</small></div></div>)}</section>;
}
function RoomReceipt({run}){
 const reward=run.reward||{},r=reward.roomReceipt,kind=run.selected?.kind;
 const award=reward.floorAward;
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
 return <section className="pyramid-room-receipt" aria-label="Floor rewards">
 <header><div className="pyramid-room-heading"><h2>{title}</h2>{award&&<span className="pyramid-room-cleared"><Icon name="stairs" size={14} data-floor-glyph="true"/> Floor {run.floor} complete</span>}</div><p>{description}</p></header>
 {!!run.relicFeedback?.length&&<div className="pyr-impact">{run.relicFeedback.map((r,i)=><span key={i}>{r.label} · {r.detail}</span>)}</div>}
 {!!pills.length&&<div className="pyramid-room-pills" aria-label={r?"Rewards received":oldContents.length?"Items found":"Floor rewards"}>{pills.map(p=><span key={p.key} className="pyramid-room-pill" data-tone={p.tone}>{p.icon}<span>{p.label}</span>{p.amount&&<b>{p.amount}</b>}</span>)}</div>}
 </section>
}
function PriorityDayCare({run,busy,onAction}){
 const care=run.reward?.daycare;
 if(!care)return null;
 const finished=!!(care.claimed||care.skipped);
 return <section className={"panel pyramid-event pyramid-daycare-priority"+(finished?" is-complete":"")} aria-label="Day Care">
  {!finished&&<RoomReceipt run={run}/>}
  <PyramidDayCare key={run.id+":"+run.floor+":"+run.room} run={run} busy={busy} onAction={onAction}/>
 </section>;
}
function growthActionPending(run){
 const r=run?.reward;
 return !!(r&&(r.moves?.length||r.evolutions?.length||r.items?.length||r.memoryOffers?.length));
}
function Reward({run,busy,onAction,priority=false,onShopDone,onRoomDone}){
 const reward=run.reward||{},team=asTeam(run);
 const [moveOffer,setMoveOffer]=useState(null),[itemOffer,setItemOffer]=useState(null),[target,setTarget]=useState(null);
 const offer=(reward.moves||[]).find(v=>v.id===moveOffer?.id&&v.move===moveOffer?.move);
 const mon=team.find(m=>m.id===offer?.id),equipping=(reward.items||[]).includes(itemOffer);
 const isBattleReward=Boolean(reward.summary?.kind&&["wild","trainer","elite","guardian","champion"].includes(reward.summary.kind)||["wild","trainer","elite","guardian","champion"].includes(run.selected?.kind));
 const growthChoices=growthActionPending(run),roomReceipt=!isBattleReward&&!reward.daycare;
 const hasMastery=!isBattleReward&&!reward.shop&&!!(reward.masteryUnlocks?.length||reward.starterTechniqueUnlocks?.length);
 const learnedEvolution=(reward.evolutionMoveReceipts||[]).filter(x=>!x.skipped&&x.move);
 if(priority&&!growthChoices)return null;
 if(!priority&&!roomReceipt&&!reward.shop&&!learnedEvolution.length&&!hasMastery)return null;
 return <section className="panel pyramid-event pyramid-growth" aria-label={priority||!growthChoices?"Growth rewards":"Floor receipts"} data-priority-action={priority||undefined}>
 {priority?<header><h2>Growth choices</h2></header>:<>
 {roomReceipt&&<RoomReceipt run={run}/>}
 {learnedEvolution.length>0&&<section className="pyramid-draft-claimed" aria-label="Evolution moves learned"><strong><Icon name="check" size={17}/> Evolution moves learned</strong><div className="pyramid-room-pills">{learnedEvolution.map(v=><span key={v.id} className="pyramid-room-pill"><Sprite species={v.to} size={24}/><span>{v.name||speciesLabel(v.to)}</span><b>{moveLabel(v.move)}</b></span>)}</div></section>}
 {reward.shop&&<><SupplyShop run={run} busy={busy} onAction={onAction}/>{onShopDone&&<button type="button" className="btn secondary pyramid-shop-done" disabled={busy} onClick={onShopDone}>Done shopping <Icon name="check" size={17}/></button>}</>}
 {hasMastery&&<MasteryUnlocks reward={reward}/>}
 {onRoomDone&&<button type="button" className="btn secondary pyramid-shop-done" disabled={busy} onClick={onRoomDone}>Done <Icon name="check" size={17}/></button>}
 </>}
 {priority&&<>
 <MemoryOffers run={run} busy={busy} onAction={onAction}/>
 {(reward.evolutions||[]).map(e=>{const m=team.find(m=>m.id===e.id);if(!m)return null;return <div key={e.id} className="pyramid-growth-choice"><small className="eyebrow">EVOLUTION AVAILABLE</small>{e.targets.map(species=><button key={species} className="pyramid-cache-option" disabled={busy||(e.costs?.[species]||0)>(run.supplies?.evolutionToken||0)} onClick={()=>onAction("evolve",{targetId:e.id,species})}><Sprite species={species} shiny={m.shiny} size={40}/><span><strong>{monLabel(m)} → {speciesLabel(species)}</strong><small>{e.costs?.[species]?"1 evolution shard":"Free evolution"} · Run-only stats</small></span><Icon name="chevron" size={18}/></button>)}</div>})}
 {!!reward.moves?.length&&<div className="pyramid-growth-choice"><small className="eyebrow">NEW MOVES</small>{reward.moves.map(v=>{const m=team.find(m=>m.id===v.id);return m&&<button key={v.id+v.move} type="button" className="pyramid-cache-option" aria-pressed={offer?.id===v.id&&offer?.move===v.move} disabled={busy} onClick={()=>{setMoveOffer(v);setItemOffer(null);}}><Sprite species={m.species} shiny={m.shiny} size={34}/><span><strong>{moveLabel(v.move)}</strong><small>{monLabel(m)} · {catalog.moves[v.move]?.type}</small></span></button>})}
 {offer&&mon&&<OfferedMove key={mon.id+":"+offer.move} mon={mon} move={offer.move} busy={busy} action="learn" onAction={onAction}/>}</div>}
 {!!reward.items?.length&&<div className="pyramid-growth-choice"><small className="eyebrow">HELD ITEM CACHE</small>{reward.items.map(id=><button key={id} type="button" className="pyramid-cache-option" aria-pressed={itemOffer===id} disabled={busy} onClick={()=>{setItemOffer(id);setMoveOffer(null);setTarget(team[0]?.id)}}><ItemIcon id={id} size={32}/><span><strong>{itemLabel(id)}</strong><small>{ITEMS[id]?.text||"Run-only held item"}</small></span></button>)}{equipping&&<>{run.heldStash!==undefined&&<button type="button" className="btn secondary" disabled={busy} onClick={()=>onAction("loot",{item:itemOffer,stash:true})}>Save {itemLabel(itemOffer)} to Bag</button>}<div className="pyramid-bag-targets">{team.map(m=><button key={m.id} className="btn secondary" aria-pressed={m.id===target} onClick={()=>setTarget(m.id)}><Sprite species={m.species} shiny={m.shiny} size={32}/>{monLabel(m)}</button>)}</div><button className="btn primary" disabled={busy||!target||team.find(m=>m.id===target)?.item===itemOffer} onClick={()=>onAction("loot",{item:itemOffer,targetId:target})}>Equip {itemLabel(itemOffer)}</button></>}</div>}
 </>}
 </section>;
}
function priorityRoomKind(run){
 if(run?.phase!=="reward")return null;
 if(run.reward?.shop)return "supply";
 const kind=run.reward?.roomReceipt?.kind||run.selected?.kind;
 return ["event","recovery"].includes(kind)?kind:null;
}
function ReopenShop({run,busy,onOpen}){
 const kind=priorityRoomKind(run),shop=kind==="supply",title=shop?"Supply Shop":run.reward?.roomReceipt?.title||(kind==="event"?"Mystery event":"Recovery room");
 return <button type="button" className="panel pyramid-shop-reopen" disabled={busy} onClick={onOpen}><span><Icon name={shop?"mart":kind==="recovery"?"heart":"spark"} size={20}/> <strong>{title}</strong></span><span>{shop?"Reopen":"View result"} <Icon name="chevron" size={16}/></span></button>;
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
 if(r.daycare&&!r.daycare.claimed&&!r.daycare.skipped&&["train","teach","heal"].some(k=>r.daycare[k]?.length))labels.push("Day Care service");
 return labels;
}
function canSafelyEnd(run){
 if(!run||pendingDraft(run)||pendingRecruit(run)||run.reward?.draftPending)return false;
 return (run.phase==="reward"&&(run.rewardDraft||run.room===3)&&run.cleared===run.floor)||
  (["route","boon"].includes(run.phase)&&run.room===1&&run.cleared>0&&run.cleared===run.floor-1);
}
function EndRunDialog({bpLeft,run,busy,action,onAction,onClose}){
 const practice=run.rewardEligible===false,extract=action==="extract",finish=action==="descend";
 const payout=extractionBP(run,bpLeft);
 const remaining=remainingRewards(run),safe=extract||finish;
 return createPortal(<div className="catch-summary-backdrop" onClick={e=>{if(e.target===e.currentTarget&&!busy)onClose();}}>
 <section className="panel catch-summary pyramid-skip-modal pyramid-end-dialog" role="dialog" aria-modal="true" aria-label={extract?"Confirm extraction":finish?"Finish expedition?":"Confirm abandonment"}>
 <span className={"pyramid-end-icon "+(safe?"safe":"unsafe")}><Icon name={safe?"check":"close"} size={25}/></span>
 <h2>{finish?"Summit conquered":extract?"End run?":"Abandon run?"}</h2>
 {safe?<p>{practice?"Finish this climb and keep permanent mastery progress.":"Keep BP already secured. Any unbanked BP is awarded at extraction, subject to the daily cap."}</p>:<p>{practice?"End this climb early. Permanent mastery and collection progress are kept.":"Keep secured BP only. All unbanked BP is forfeited."}</p>}
 {extract&&!practice&&bpLeft!=null&&<div className="pyr-impact" aria-live="polite"><strong>+{(run.pendingSecuredBP||0)+payout.paid} BP on extraction · {payout.total} BP this run</strong>{payout.capped>0&&<small>{payout.capped} BP over today’s limit</small>}</div>}
 <div className="pyramid-end-glance" data-single={practice||undefined}><span><small className="pyramid-floor-inline"><Icon name="stairs" size={13} data-floor-glyph="true"/> Floors cleared</small><strong>{run.cleared}/30</strong></span>{!practice&&<span><small>{safe?"BP secured / at risk":"BP forfeited"}</small><strong>{safe?(run.bankedBP||0)+" / "+(run.unbankedBP||0):(run.unbankedBP||0)}</strong></span>}</div>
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
 const blocked=busy||pendingDraft(run)||pendingRecruit(run)||run.reward?.draftPending||pendingEvolutionMoves(run)||pendingRelic(run)||needsReserveChoice(run);
 const label=floorClear?(run.cleared===FULL?"Finish expedition":isChampionFloor(run)?"Continue to "+nextAct:"Ascend to Floor "+(run.floor+1)):"Continue to Room "+((run.room||1)+1);
 const note=!floorClear?(run.reward?.shop?"Continuing closes the shop.":"Unchosen rewards are left behind."):run.cleared===FULL?"All Acts completed.":null;
 return <section className="pyramid-progress-actions" aria-label="Expedition progression" data-shop={!!run.reward?.shop}>
 <button type="button" className="btn primary pyramid-continue" disabled={blocked} onClick={()=>run.cleared===FULL?setConfirm(true):onAction("descend")}>{floorClear&&<Icon name="stairs" size={17} data-floor-glyph="true"/>}{label}{unresolved.length>0&&!pendingDraft(run)&&!pendingRecruit(run)&&!run.reward?.draftPending?" · Skip choices":""}<Icon name="chevron" size={18}/></button>
 {note&&<p className="pyramid-progress-note">{note}</p>}
 {confirm&&<EndRunDialog run={run} busy={busy} action="descend" onAction={onAction} onClose={()=>setConfirm(false)}/>}
 </section>;
}
function SavedPyramidCapture({player,run,children}){
 const capture=restoredPyramidCapture(run,player.name);
 const [playing,setPlaying]=useState(!!capture);
 return <>{capture&&<div className="pyramid-saved-capture-stage"><BattleStage battleKey={run.id+":"+run.floor+":capture"} battle={pyramidStageBattle(capture,run)} playIntro={false} onPresentationChange={setPlaying}/></div>}{children(!!capture&&playing&&!(run.expeditionVersion===1&&run.reward?.recruit))}</>;
}
export default function BattlePyramid({player,pyramid,busy,error,onAction,onBack,onResume,resumeSummary=false,onSummaryDone}){
 const run=pyramid?.run,last=pyramid?.lastRun;
 const [leadId,setLeadId]=useState(null),[confirm,setConfirm]=useState(false),[detail,setDetail]=useState(null),[itemTarget,setItemTarget]=useState(null),[rosterOpen,setRosterOpen]=useState(false),[closedShopAt,setClosedShopAt]=useState(null);
 useEffect(()=>setItemTarget(null),[run?.id]);
 const summaryKey=run?.phase==="reward"?run.id+":"+run.floor+":"+run.room:null;
 const [resumeResult,setResumeResult]=useState(()=>pendingDraft(run)||pendingRecruit(run)||resumeSummary||needsReserveChoice(run)&&run?.reward?.summary?summaryKey:null);
 useEffect(()=>{if(summaryKey&&(pendingDraft(run)||pendingRecruit(run)||resumeSummary||needsReserveChoice(run)&&run?.reward?.summary))setResumeResult(summaryKey);},[summaryKey,run?.reward?.draftOffers,run?.reward?.catch,run?.reward?.recruit,resumeSummary]);
 const resultVisible=!!summaryKey&&resumeResult===summaryKey;
 const dayCareFinished=!!(run?.reward?.daycare?.claimed||run?.reward?.daycare?.skipped);
 const priorityGrowth=run?.phase==="reward"&&growthActionPending(run),priorityReserve=needsReserveChoice(run);
 const priorityKind=priorityRoomKind(run),shopKey=priorityKind?run.id+":"+run.floor+":"+run.room:null,shopClosed=!!shopKey&&closedShopAt===shopKey;
 const pageRef=useRef(null);
 // A new room or reward is a new page state. Restore its top position before
 // painting instead of inheriting the previous map or shop scrolling offset.
 useLayoutEffect(()=>{
  const page=pageRef.current;if(!page)return;
  for(let el=page.parentElement;el;el=el.parentElement){
   if(/auto|scroll/.test(getComputedStyle(el).overflowY)&&el.scrollHeight>el.clientHeight){el.scrollTop=0;return;}
  }
  if(document.scrollingElement)document.scrollingElement.scrollTop=0;
 },[run?.id,run?.floor,run?.room,run?.phase,resultVisible,dayCareFinished,priorityGrowth,priorityReserve,shopClosed]);
 const doneSummary=()=>{setResumeResult(null);onSummaryDone?.();};
 const showDetails=(id,mode="details")=>setDetail({id,mode});
 const detailMon=asTeam(run).find(m=>m.id===detail?.id);
 const lead=run?.team?.find(m=>m.id===leadId&&m.hp>0)?.id||run?.team?.find(m=>m.hp>0)?.id;
 const safeEnd=canSafelyEnd(run),summit=run?.cleared===FULL&&safeEnd;
 const target=asTeam(run).some(m=>m.id===itemTarget)?itemTarget:null;
 const connectedAdvance=player.pyramidNextFloorVersion===1?pyramidNextFloorNodes(run):[];
 const advanceBlocked=pendingDraft(run)||pendingRecruit(run)||run?.reward?.draftPending||pendingEvolutionMoves(run)||pendingRelic(run)||needsReserveChoice(run);
 const readOnlyMap=player.pyramidNextFloorVersion===1&&run?.rewardDraft&&run.map?.nodes?.length&&!connectedAdvance.length&&["reward","boon"].includes(run.phase);
 return <section ref={pageRef} className="region-browser pyramid-page" data-phase={run?.phase}><header className="subpage-heading pyramid-page-heading"><BackButton label="Back to Battle Frontier" onClick={onBack}/><h1 className="page-title"><Icon name="battle" size={24}/> Battle Pyramid</h1>{run&&<CurrentRelicsButton key={run.id} run={run}/>}</header>
 {error&&<p role="alert" className="battle-action-error">{error}</p>}
 {!run?last?<PyramidExpeditionResult last={last} best={pyramid.best} totalBP={player.tower?.bp} owner={player.trainerId||player.name} onDone={onBack}/>:<section className="panel pyramid-event"><h2>No expedition active</h2><button className="btn primary" onClick={onBack}>Back to Frontier</button></section>:<>
 {resultVisible?<section className="pyramid-saved-summary" aria-label="Saved battle summary"><SavedPyramidCapture key={summaryKey} player={player} run={run}>{playing=><PyramidBattleResult run={run} busy={busy||playing} error={error} onAction={onAction} onDone={doneSummary}/>}</SavedPyramidCapture></section>:<>
 <FloorHero run={run}/>
 <PayoutStrip run={run}/>
 <div className="pyramid-content-grid"><div className="pyramid-main-column">
 {run.phase==="boon"&&<BoonSelect key={actOf(run)} run={run} busy={busy} onAction={onAction}/>}
 {run.phase==="reward"&&run.reward?.daycare&&!dayCareFinished&&<PriorityDayCare run={run} busy={busy} onAction={onAction}/>}
 {run.phase==="reward"&&!pendingDraft(run)&&!pendingRecruit(run)&&!run.reward?.draftPending&&(pendingEvolutionMoves(run)||pendingRelic(run))&&<PyramidRewardPicker key={run.id+":"+run.floor+":"+run.room+":standalone"} run={run} busy={busy} error={error} onAction={onAction}/>}
 {priorityGrowth&&<Reward key={run.floor+":"+run.room+":action"} run={run} busy={busy} onAction={onAction} priority/>}
 {priorityReserve&&<section className="panel pyramid-event" data-priority-action="true"><ReserveChoice key={run.id+":"+run.floor+":"+run.room} run={run} busy={busy} onAction={onAction}/></section>}
 {shopKey&&!shopClosed&&<Reward key={shopKey} run={run} busy={busy} onAction={onAction} onShopDone={priorityKind==="supply"?()=>setClosedShopAt(shopKey):undefined} onRoomDone={priorityKind!=="supply"?()=>setClosedShopAt(shopKey):undefined}/>}
 {connectedAdvance.length?<PyramidRouteMap key={run.id+":"+run.floor+":next"} run={run} busy={busy} nextChoices={connectedAdvance} battleBlocked={!pyramidLineupReady(run)} actionBlocked={advanceBlocked} skipChoices={remainingRewards(run).length>0&&!advanceBlocked} onChoose={nodeId=>onAction("ascend",{nodeId,lead})}/>:<ProgressActions key={run.floor+":"+run.room+":"+run.phase} run={run} busy={busy} onAction={onAction}/>}
 {readOnlyMap&&run.phase!=="boon"&&<PyramidRouteMap run={run} busy={busy} readOnly/>}
 {run.phase==="route"&&<Route run={run} busy={busy} onAction={onAction} lead={lead}/>}
 {run.phase==="battle"&&<section className="panel pyramid-event"><h2>Battle in progress</h2><p>Your battle is saved. Resume from where you stopped.</p><button className="btn primary" disabled={busy} onClick={onResume}>Resume battle</button></section>}
 {run.phase==="reward"&&run.reward?.daycare&&dayCareFinished&&<PriorityDayCare run={run} busy={busy} onAction={onAction}/>}
 {shopKey&&shopClosed&&<ReopenShop run={run} busy={busy} onOpen={()=>setClosedShopAt(null)}/>}
 {run.phase==="reward"&&!shopKey&&<Reward key={run.floor+":"+run.room} run={run} busy={busy} onAction={onAction}/>}

 </div><div className="pyramid-side-column">{readOnlyMap&&run.phase==="boon"&&<PyramidRouteMap run={run} busy={busy} readOnly/>}<PyramidTeam run={run} lead={lead} setLead={setLeadId} onDetails={showDetails} busy={busy} target={target} onTarget={setItemTarget} onRoster={()=>setRosterOpen(true)}/>{run.phase!=="battle"&&<Bag key={run.floor} run={run} busy={busy} onAction={onAction} onDetails={showDetails} target={target} onTarget={setItemTarget}/>}</div></div>
 <details className="panel pyramid-run-detail" aria-label="Expedition details"><summary><span><strong>Expedition details</strong><small>{(run.boons||[]).length} {(run.boons||[]).length===1?"boon":"boons"} · {(run.relics||[]).length} {(run.relics||[]).length===1?"relic":"relics"}</small></span><Icon name="chevron" size={18}/></summary><div className="pyramid-run-detail-body"><ActiveBoons run={run}/><RelicStrip run={run}/></div></details>
 <PyramidExpeditionLog run={run} itemLabel={itemLabel} itemSprite={itemSprite}/>
 {rosterOpen&&run.expeditionVersion===1&&<RosterPicker run={run} busy={busy} onAction={onAction} onSaved={setLeadId} onClose={()=>setRosterOpen(false)}/>}
 {detailMon&&<MonDetails key={detail.id+":"+detail.mode} mon={detailMon} run={run} busy={busy} onAction={onAction} onClose={()=>setDetail(null)} initialMode={detail.mode}/>}
 </>}
 <div className={"pyramid-run-actions"+(summit?" single":"")}><button className="btn secondary pyramid-pause" disabled={busy} onClick={onBack}>Save &amp; pause</button>
 {!summit&&<button className="btn ghost pyramid-pause" disabled={busy} onClick={()=>setConfirm(true)}>{safeEnd?"End run":"Abandon run"}</button>}</div>{confirm&&run&&<EndRunDialog bpLeft={player?.simulated?Infinity:pyramid.bpLeft} run={run} busy={busy} action={safeEnd?"extract":"abandon"} onAction={onAction} onClose={()=>setConfirm(false)}/>}</>}

 </section>;
}

export {FloorHero,BoonSelect,CurrentRelicsButton,PyramidTeam,RosterPicker,MonDetails,Bag,PriorityDayCare,PyramidRewardPicker,Reward,ReserveChoice,needsReserveChoice,pendingRecruit,pendingRelic,PyramidRecruit,RelicOffers,ActiveBoons,RelicStrip,PayoutStrip,itemLabel,itemSprite,growthActionPending,SavedPyramidCapture,ReopenShop,priorityRoomKind};
