import React, { useLayoutEffect, useEffect, useRef, useState } from "react";
import { FrontierBalance, ReceiptTransfer } from "./ConfirmedFeedback";
import { useRefreshedMotion } from "./refreshed-motion";
import { Icon, Sprite } from "./art";
import { speciesLabel, speciesData, catalog } from "../shared/game-data.js";
import { formatMoney } from "../shared/money.js";

const count=n=>Number(n||0).toLocaleString();
const milestone=(n,singular,plural=singular+"s")=>n?count(n)+" "+(n===1?singular:plural):null;
const roman=["I","II","III"];
function MasteryRow({m}){
 const stats=[milestone(m.runs,"expedition"),milestone(m.damage,"damage","damage"),m.bestFloor?"Floor "+m.bestFloor:null,milestone(m.knockouts,"KO","KOs"),milestone(m.eliteWins,"Elite win"),milestone(m.championWins,"Champion win"),milestone(m.supportMoves,"support move"),m.acts?.length?"Act "+m.acts.map(a=>roman[a-1]||a).join(", "):null].filter(Boolean);
 const unlocks=[...(m.naturesUnlocked||[]).map(n=>"Nature · "+n),...(m.abilitiesUnlocked||[]).map(n=>"Ability · "+(speciesData(m.species)?.abilities?.[n]||"Lineage slot "+(n+1))),...(m.memoriesUnlocked||[]).map(n=>"Move · "+(catalog.moves[n]?.name||n))];
 return <li className="pyramid-receipt-master-row"><Sprite species={m.species} size={36}/><div><strong>{speciesLabel(m.species)}</strong><small>{stats.join(" · ")||"Mastery updated"}</small>{!!unlocks.length&&<div className="pyramid-receipt-unlocks">{unlocks.map((u,i)=><span key={i}><Icon name="star" size={12}/>{u}</span>)}</div>}</div></li>;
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
 return <div className="pyramid-receipt-bp" aria-label="Run BP and main BP wallet">
  <span ref={source}><small>Run BP secured</small><b>{count(last.bankedBP)} BP</b>{amount>0&&<span className="sr-only">{count(amount)} BP transferred to main wallet</span>}</span>
  {Number.isFinite(totalBP)&&<span className="pyramid-receipt-wallet" role="status" aria-label={count(totalBP)+" BP total in main wallet"}>
   <small>Main BP wallet</small><strong className="pyramid-receipt-wallet-balance receipt-anchor"><FrontierBalance balance={totalBP} receipt={active}/>
   {active&&<ReceiptTransfer key={active.key} from={active.from} variant="frontier">+{amount} BP</ReceiptTransfer>}</strong>
  </span>}
 </div>;
}
export function PyramidRunHero({last,compact=false}){
 const summit=last.reason==="victory",defeat=last.reason==="defeat",abandoned=last.reason==="abandoned",failed=defeat||abandoned;
 const cleared=Math.max(0,Math.min(30,last.cleared||0)),champions=last.champions||[],relics=last.relics||[],floor=last.endedFloor??(defeat?Math.min(30,cleared+1):cleared);
 return <header className={"pyramid-final-hero "+(summit?"is-victory":failed?"is-defeat":"is-extracted")+(compact?" is-compact":"")}>
   <div className="pyramid-final-upper"><div className="pyramid-final-medallion"><Icon name={summit?"star":failed?"shield":"check"} size={26}/></div><div><small>BATTLE PYRAMID · EXPEDITION RESULT</small><h2>{summit?"Summit conquered":defeat?"Expedition ended":abandoned?"Run abandoned":"Safe extraction"}</h2><p>{summit?"All three Acts cleared.":defeat?"Defeated on Floor "+floor:abandoned?"Expedition withdrawn.":"Returned safely from the Pyramid."}</p></div></div>
   <div className="pyramid-final-depth"><div><Icon name="stairs" size={22} data-floor-glyph="true"/><strong>{cleared}<small>/30</small></strong><span>Floors cleared</span></div>{last.newBest&&<span className="pyramid-final-best"><Icon name="star" size={13}/> New personal best · Floor {cleared}</span>}</div>
   <div className="pyramid-receipt-acts" role="img" aria-label={cleared+" of 30 floors cleared; "+champions.length+" of 3 Champions defeated"}>{roman.map((a,i)=><div key={a}><span>ACT {a}</span><div className="pyramid-receipt-ticks">{Array.from({length:10},(_,j)=><i key={j} className={i*10+j<cleared?"done":""}/>)}</div></div>)}</div>
   <dl className="pyramid-receipt-stats"><div><dt>Champions</dt><dd>{champions.length}<small>/3</small></dd></div><div><dt>Relics</dt><dd>{relics.length}</dd></div><div><dt>Boons</dt><dd>{(last.boons||[]).length}</dd></div></dl>
 </header>;
}
export function PyramidFinalTeam({team}){
 if(!team?.length)return null;
 return <section className="pyramid-final-team" aria-label="Final expedition team"><h3>Final expedition team</h3><div>{team.map(m=><article key={m.id} className={m.hp===0?"is-fainted":""}><Sprite species={m.species} form={m.form} gender={m.gender} shiny={m.shiny} size={42}/><strong>{speciesLabel(m.species)}</strong><small>Lv. {m.level}</small>{m.hp===0?<small className="pyramid-final-fainted">Fainted</small>:<small>{m.hp}/{m.maxhp} HP</small>}</article>)}</div></section>;
}

export default function PyramidExpeditionResult({last,best,totalBP,owner,onDone}){
 const practice=last.rewardEligible===false, summit=last.reason==="victory", failed=last.reason==="defeat"||last.reason==="abandoned";
 const cleared=Math.max(0,Math.min(30,last.cleared||0)),champions=last.champions||[],bestFloor=Math.max(best||0,cleared), mastery=(Array.isArray(last.mastery)?last.mastery:[]).filter(m=>m.runs||m.damage||m.bestFloor||m.eliteWins||m.championWins||m.knockouts||m.supportMoves||m.acts?.length||m.naturesUnlocked?.length||m.abilitiesUnlocked?.length||m.memoriesUnlocked?.length);
 const relics=last.relics||[], hasWallet=Number.isFinite(last.moneyEarned);
 const impact=m=>(m.damage||0)+50*(m.knockouts||0)+25*(m.supportMoves||0);
 const mvp=mastery.filter(m=>impact(m)>0).sort((a,b)=>impact(b)-impact(a))[0];
 const active=relics.filter(r=>r.activations>0);
 return <section className={"panel pyramid-receipt"+(failed?" is-ended":summit?" is-summit":"")} aria-label="Pyramid expedition result">
  <PyramidRunHero last={last}/>
  <PyramidFinalTeam team={last.finalTeam}/>
  {(mvp||active.length>0)&&<div className="pyr-impact">
    {mvp&&<div className="pyr-mvp"><Sprite species={mvp.species} size={48}/><div><strong>Mastery MVP · {speciesLabel(mvp.species)}</strong><small>{count(mvp.damage)} damage · {count(mvp.knockouts)} KOs · {count(mvp.supportMoves)} support moves</small></div></div>}
    {active.length>0&&<small>{active.map(r=>r.label+" ×"+r.activations).join(" · ")}</small>}
  </div>}
  {!last.newBest&&<p className="pyramid-final-record">Personal best <strong>Floor {bestFloor}</strong></p>}
  {!practice&&<PyramidWalletReceipt key={last.id} last={last} totalBP={totalBP} owner={owner}/>}
  {!!last.forfeitedBP&&!practice&&<p className="pyramid-receipt-loss">{count(last.forfeitedBP)} unbanked BP forfeited.</p>}
  {!!last.cappedBP&&!practice&&<p className="pyramid-receipt-loss">{count(last.cappedBP)} BP exceeded the daily cap.</p>}
  {!!last.relicUnlocks?.length&&<section className="pyramid-receipt-section pyramid-new-relic-drops" aria-label="New relic drops unlocked"><h3><Icon name="check" size={18}/> New relic drops unlocked</h3><p className="muted small">These can appear in future climbs.</p><div className="pyramid-relic-milestone-rewards">{last.relicUnlocks.map(r=><span key={r.id}>{r.label}</span>)}</div></section>}
  {!!mastery.length&&<section className="pyramid-receipt-section" aria-label="Mastery progress"><h3>Mastery progress <Icon name="star" size={17}/></h3><ul>{mastery.map(m=><MasteryRow key={m.species} m={m}/>)}</ul></section>}
  {(hasWallet||relics.length>0||champions.length>0)&&<details className="pyramid-receipt-details"><summary><strong>Run details</strong><span>{hasWallet?formatMoney(last.moneyEarned)+" earned":relics.length+" relics"} <Icon name="chevron" size={16}/></span></summary><div className="pyramid-receipt-detail-body">{hasWallet&&<dl><div><dt>Money earned</dt><dd>{formatMoney(last.moneyEarned)}</dd></div><div><dt>Spent</dt><dd>{formatMoney(last.moneySpent||0)}</dd></div><div><dt>Left behind</dt><dd>{formatMoney(last.moneyDiscarded||0)}</dd></div></dl>}{!!champions.length&&<p>{champions.map(a=>"Act "+(roman[a-1]||a)+" Champion").join(" · ")} defeated</p>}{!!relics.length&&<p>Relics: {relics.map(r=>r.label||r.name||r.id).join(", ")}</p>}</div></details>}
  <p className="pyramid-receipt-foot">Mastery and collection progress saved. Run-only items, money and team changes stay behind.</p>
  <button type="button" className="btn primary pyramid-receipt-done" onClick={onDone}>Return to Frontier <Icon name="chevron" size={18}/></button>
 </section>;
}
