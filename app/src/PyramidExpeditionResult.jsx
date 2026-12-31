import React, { useLayoutEffect, useEffect, useRef, useState } from "react";
import { FrontierBalance, ReceiptTransfer } from "./ConfirmedFeedback";
import { useRefreshedMotion } from "./refreshed-motion";
import { Icon, Sprite } from "./art";
import {ItemIcon} from "./item-art";
import { speciesLabel, speciesData, catalog } from "../shared/game-data.js";
import { formatMoney } from "../shared/money.js";

const count=n=>Number(n||0).toLocaleString();
const milestone=(n,singular,plural=singular+"s")=>n?count(n)+" "+(n===1?singular:plural):null;
const roman=["I","II","III"];
function MasteryRow({m,isMvp=false}){
 const stats=[m.bestFloor?"Floor "+m.bestFloor:null,milestone(m.damage,"damage","damage"),milestone(m.knockouts,"KO","KOs"),milestone(m.supportMoves,"support move")].filter(Boolean);
 const unlocks=[...(m.naturesUnlocked||[]).map(n=>"Nature · "+n),...(m.abilitiesUnlocked||[]).map(n=>"Ability · "+(speciesData(m.species)?.abilities?.[n]||"Lineage slot "+(n+1))),...(m.memoriesUnlocked||[]).map(n=>"Move · "+(catalog.moves[n]?.name||n))];
 return <li className="pyramid-receipt-master-row"><Sprite species={m.species} size={36}/><div><div className="pyramid-mastery-name"><strong>{speciesLabel(m.species)}</strong>{isMvp&&<span className="pyramid-mastery-mvp" aria-label="Mastery MVP"><Icon name="star" size={12}/> MVP</span>}</div><small>{stats.join(" · ")||"Progress saved"}</small>{!!unlocks.length&&<div className="pyramid-receipt-unlocks">{unlocks.map((u,i)=><span key={i}><Icon name="star" size={12}/>{u}</span>)}</div>}</div></li>;
}
// A confirmed server receipt, rather than a client-derived balance delta,
// is the sole trigger. The wallet is authoritative immediately; animation
// merely depicts its one completed transfer. Reloading never pays or replays it.
const seenTransfers=new Set();
function PyramidWalletReceipt({last,totalBP,owner}){
 const amount=last.bpTransfer?.amount||0, before=last.bpTransfer?.before,after=last.bpTransfer?.after;
 const source=useRef(null),[receipt,setReceipt]=useState(null),motion=useRefreshedMotion();
 useLayoutEffect(()=>{
  if(!amount||!Number.isFinite(before)||after!==before+amount||!Number.isFinite(totalBP))return;
  const account="rivals.pyramid.bp-transfer.v1:"+String(owner||"local"),id=String(last.id),key=account+":"+id;
  let seen=seenTransfers.has(key);
  try{seen=seen||localStorage.getItem(account)===id;}catch{}
  if(seen)return;
  seenTransfers.add(key);
  try{localStorage.setItem(account,id);}catch{}
  if(motion&&totalBP===after&&source.current)setReceipt({key,bp:amount,balance:after,from:source.current.getBoundingClientRect()});
 },[last.id,owner,amount,before,after,totalBP,motion]);
 useEffect(()=>{
  if(!receipt)return;
  const timer=setTimeout(()=>setReceipt(null),650);
  return ()=>clearTimeout(timer);
 },[receipt]);
 const active=motion&&receipt?.balance===totalBP?receipt:null;
 return <div className={"pyramid-receipt-bp"+(last.forfeitedBP>0?" has-loss":"")} aria-label="Run BP and main BP wallet">
  <span ref={source}><small>Run BP secured</small><b>{count(last.bankedBP)} BP</b>{last.summitBonusBP>0&&<small className="pyramid-summit-bonus">Summit bonus +{count(last.summitBonusBP)} BP</small>}{amount>0&&<span className="sr-only">{count(amount)} BP transferred to main wallet</span>}</span>
  {last.forfeitedBP>0&&<div className="pyramid-receipt-loss" aria-label="Unbanked BP forfeited"><small>Unbanked BP lost</small><strong>−{count(last.forfeitedBP)} BP</strong></div>}
  {Number.isFinite(totalBP)&&<span className="pyramid-receipt-wallet" role="status" aria-label={count(totalBP)+" BP total in main wallet"}>
   <small>Main BP wallet</small><strong className="pyramid-receipt-wallet-balance receipt-anchor"><FrontierBalance balance={totalBP} receipt={active}/>
   {active&&<ReceiptTransfer key={active.key} from={active.from} variant="frontier">+{amount} BP</ReceiptTransfer>}</strong>
  </span>}
  {last.cappedBP>0&&<div className="pyramid-receipt-cap"><small>{count(last.cappedBP)} BP exceeded the daily cap.</small></div>}
 </div>;
}
export function PyramidRunHero({last,compact=false}){
 const summit=last.reason==="victory",defeat=last.reason==="defeat",abandoned=last.reason==="abandoned",failed=defeat||abandoned;
 const cleared=Math.max(0,Math.min(30,last.cleared||0)),champions=last.champions||[],relics=last.relics||[],floor=last.endedFloor??(defeat?Math.min(30,cleared+1):cleared);
 return <header className={"pyramid-final-hero pyramid-journey "+(summit?"is-victory":failed?"is-defeat":"is-extracted")+(compact?" is-compact":"")}>
   <div className="pyramid-final-upper"><div className="pyramid-journey-kicker"><span className="pyramid-journey-emblem"><Icon name={summit?"crown":failed?"shield":"check"} size={23}/></span><small>{last.ascensionVersion===1?"ASCENSION "+last.ascension:"BATTLE PYRAMID"}</small></div><h2>{summit?"Summit conquered":defeat?"Expedition ended":abandoned?"Run abandoned":"Safe extraction"}</h2><p>{summit?"All three Acts cleared.":defeat?"Defeated on Floor "+floor:abandoned?"Expedition withdrawn.":"Returned safely from the Pyramid."}</p></div>
   <div className="pyramid-journey-depth">
    <div className="pyramid-final-depth"><div><strong>{cleared}<span className="pyramid-floor-total">/30</span></strong><span><Icon name="stairs" size={17} data-floor-glyph="true"/> Floors cleared</span></div>{last.newBest&&<span className="pyramid-final-best"><Icon name="star" size={13}/> New personal best <span className="sr-only">· Floor {cleared}</span></span>}</div>
    <div className="pyramid-receipt-acts pyramid-journey-acts" role="img" aria-label={cleared+" of 30 floors cleared; "+champions.length+" of 3 Champions defeated"}>{[0,1,2].map(i=><div key={i} className="pyramid-journey-tier" data-act={i+1} data-complete={cleared>=(i+1)*10}><span>ACT {roman[i]}</span><div className="pyramid-receipt-ticks">{Array.from({length:10},(_,j)=><i key={j} className={i*10+j<cleared?"done":""}/>)}</div></div>)}</div>
   </div>
   {!compact&&<dl className="pyramid-receipt-stats"><div><dt><Icon name="crown" size={14}/> Champions</dt><dd>{champions.length}<small>/3</small></dd></div><div><dt><Icon name="star" size={14}/> Relics</dt><dd>{relics.length}</dd></div><div><dt><Icon name="shiny" size={14}/> Boons</dt><dd>{(last.boons||[]).length}</dd></div></dl>}
 </header>;
}
export function PyramidFinalTeam({team}){
 if(!team?.length)return null;
 return <section className="pyramid-final-team" aria-label="Final expedition team"><h3>Final expedition team</h3><div>{team.map(m=><article key={m.id} className={m.hp===0?"is-fainted":""}><Sprite species={m.species} form={m.form} gender={m.gender} shiny={m.shiny} size={42}/><strong>{speciesLabel(m.species)}</strong><small>Lv. {m.level}</small>{m.hp===0?<small className="pyramid-final-fainted">Fainted</small>:<small>{m.hp}/{m.maxhp} HP</small>}</article>)}</div></section>;
}

export default function PyramidExpeditionResult({last,best,totalBP,owner,onDone,showFinalTeam=false}){
 const practice=last.rewardEligible===false, summit=last.reason==="victory", failed=last.reason==="defeat"||last.reason==="abandoned";
 const cleared=Math.max(0,Math.min(30,last.cleared||0)),champions=last.champions||[],bestFloor=Math.max(best||0,cleared), mastery=(Array.isArray(last.mastery)?last.mastery:[]).filter(m=>m.runs||m.damage||m.bestFloor||m.eliteWins||m.championWins||m.knockouts||m.supportMoves||m.acts?.length||m.naturesUnlocked?.length||m.abilitiesUnlocked?.length||m.memoriesUnlocked?.length);
 const relics=last.relics||[], hasWallet=Number.isFinite(last.moneyEarned);
 const impact=m=>(m.damage||0)+50*(m.knockouts||0)+25*(m.supportMoves||0);
 const mvp=mastery.filter(m=>impact(m)>0).sort((a,b)=>impact(b)-impact(a))[0];
 const active=relics.filter(r=>r.activations>0);
 return <section className={"pyramid-receipt"+(failed?" is-ended":summit?" is-summit":"")} aria-label="Pyramid expedition result">
  <PyramidRunHero last={last}/>
  {last.ascensionUnlock&&<div className="pyramid-ascension-unlock" role="status"><Icon name="up" size={21}/><div><strong>{last.ascensionUnlock.next===null?"Ascension 10 conquered":"Ascension "+last.ascensionUnlock.next+" unlocked"}</strong><small>{last.startingFamilies.map(name=>speciesLabel(name)).join(" · ")}</small></div></div>}
  {!practice&&<section className="pyramid-report-section pyramid-payout-section" aria-label="Battle Point payout"><h3>Battle Points</h3><PyramidWalletReceipt key={last.id} last={last} totalBP={totalBP} owner={owner}/></section>}
  {!last.newBest&&<p className="pyramid-final-record">Personal best <strong>Floor {bestFloor}</strong></p>}
  {/* Extraction, abandonment and co-op may have no separate terminal battle summary. */}
  {(showFinalTeam||!["defeat","victory"].includes(last.reason))&&<PyramidFinalTeam team={last.finalTeam}/>}
  {!!last.relicUnlocks?.length&&<section className="pyramid-receipt-section pyramid-new-relic-drops" aria-label="New relic drops unlocked"><h3><Icon name="crown" size={20} data-relic-unlock-crown="true"/> New relic drops unlocked</h3><p className="muted small">{last.relicUnlocks.length} added to the drop pool for future climbs</p><div className="pyramid-relic-milestone-rewards">{last.relicUnlocks.map(r=><span key={r.id}>{r.icon&&<ItemIcon id={r.icon} fitted size={22}/>}<span>{r.label}</span></span>)}</div></section>}
  {!!mastery.length&&<section className="pyramid-receipt-section" aria-label="Mastery progress"><h3>Mastery progress</h3><ul>{mastery.map(m=><MasteryRow key={m.species} m={m} isMvp={m.species===mvp?.species}/>)}</ul></section>}
  {(hasWallet||relics.length>0||champions.length>0)&&<details className="pyramid-receipt-details"><summary><strong>Run details</strong><span>{hasWallet?formatMoney(last.moneyEarned)+" earned":relics.length+" relics"} <Icon name="chevron" size={16}/></span></summary><div className="pyramid-receipt-detail-body">{hasWallet&&<dl><div><dt>Money earned</dt><dd>{formatMoney(last.moneyEarned)}</dd></div><div><dt>Spent</dt><dd>{formatMoney(last.moneySpent||0)}</dd></div><div><dt>Left behind</dt><dd>{formatMoney(last.moneyDiscarded||0)}</dd></div></dl>}{!!champions.length&&<p>{champions.map(a=>"Act "+(roman[a-1]||a)+" Champion").join(" · ")} defeated</p>}{!!relics.length&&<p>Relics: {relics.map(r=>r.label||r.name||r.id).join(", ")}</p>}{active.length>0&&<p>Relic activations: {active.map(r=>r.label+" ×"+r.activations).join(" · ")}</p>}</div></details>}
  <p className="pyramid-receipt-foot">Mastery and collection progress saved. Run-only items, money and team changes stay behind.</p>
  <button type="button" className="btn primary pyramid-receipt-done" onClick={onDone}>Return to Frontier <Icon name="chevron" size={18}/></button>
 </section>;
}
