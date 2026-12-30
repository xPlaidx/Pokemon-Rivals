import React from "react";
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
export default function PyramidExpeditionResult({last,best,totalBP,onDone}){
 const practice=last.rewardEligible===false, summit=last.reason==="victory", failed=last.reason==="defeat"||last.reason==="abandoned";
 const cleared=Math.max(0,Math.min(30,last.cleared||0)),champions=last.champions||[],bestFloor=Math.max(best||0,cleared), mastery=(Array.isArray(last.mastery)?last.mastery:[]).filter(m=>m.runs||m.damage||m.bestFloor||m.eliteWins||m.championWins||m.knockouts||m.supportMoves||m.acts?.length||m.naturesUnlocked?.length||m.abilitiesUnlocked?.length||m.memoriesUnlocked?.length);
 const relics=last.relics||[], hasWallet=Number.isFinite(last.moneyEarned);
 return <section className={"panel pyramid-receipt"+(failed?" is-ended":summit?" is-summit":"")} aria-label="Pyramid expedition result">
  <header className="pyramid-receipt-hero">
   <div className="pyramid-receipt-emblem"><Icon name={failed?"close":summit?"star":"check"} size={30}/></div>
   <h2>{summit?"Summit conquered":last.reason==="defeat"?"Expedition ended":last.reason==="abandoned"?"Run abandoned":"Safe extraction"}</h2>
   <p>{practice?"Repeat climb":last.rewardEligible===true?"Daily climb":"Expedition"} <span aria-hidden="true">·</span> {summit?"All Acts cleared":failed?"Progress recorded":"Progress secured"}</p>
   <div className="pyramid-receipt-depth">
    <div><b>{cleared}</b><span> / 30 floors</span></div>
    <div className="pyramid-receipt-acts" role="img" aria-label={cleared+" of 30 floors cleared; "+champions.length+" of 3 Champions defeated"}>{roman.map((a,i)=><div key={a}><span>{a}</span><div className="pyramid-receipt-ticks">{Array.from({length:10},(_,j)=><i key={j} className={i*10+j<cleared?"done":""}/>)}</div></div>)}</div>
   </div>
  </header>
  <dl className="pyramid-receipt-stats"><div><dt>Best floor</dt><dd>{bestFloor}</dd></div><div><dt>Champions</dt><dd>{champions.length}<small>/3</small></dd></div><div><dt>Relics found</dt><dd>{relics.length}</dd></div></dl>
  <div className="pyramid-receipt-bp"><span><small>{practice?"BP earned":"BP secured"}</small><b>{practice?"No BP":count(last.bankedBP)+" BP"}</b></span>{!practice&&Number.isFinite(totalBP)&&<span className="pyramid-receipt-wallet">{count(totalBP)} BP total</span>}</div>
  {!!last.forfeitedBP&&!practice&&<p className="pyramid-receipt-loss">{count(last.forfeitedBP)} unbanked BP forfeited.</p>}
  {!!last.cappedBP&&!practice&&<p className="pyramid-receipt-loss">{count(last.cappedBP)} BP exceeded the daily cap.</p>}
  {!!mastery.length&&<section className="pyramid-receipt-section" aria-label="Mastery progress"><h3>Mastery progress <Icon name="star" size={17}/></h3><ul>{mastery.map(m=><MasteryRow key={m.species} m={m}/>)}</ul></section>}
  {(hasWallet||relics.length>0||champions.length>0)&&<details className="pyramid-receipt-details"><summary><strong>Run details</strong><span>{hasWallet?formatMoney(last.moneyEarned)+" earned":relics.length+" relics"} <Icon name="chevron" size={16}/></span></summary><div className="pyramid-receipt-detail-body">{hasWallet&&<dl><div><dt>Money earned</dt><dd>{formatMoney(last.moneyEarned)}</dd></div><div><dt>Spent</dt><dd>{formatMoney(last.moneySpent||0)}</dd></div><div><dt>Left behind</dt><dd>{formatMoney(last.moneyDiscarded||0)}</dd></div></dl>}{!!champions.length&&<p>{champions.map(a=>"Act "+(roman[a-1]||a)+" Champion").join(" · ")} defeated</p>}{!!relics.length&&<p>Relics: {relics.map(r=>r.label||r.name||r.id).join(", ")}</p>}</div></details>}
  <p className="pyramid-receipt-foot">Mastery and collection progress saved. Run-only items, money and team changes stay behind.</p>
  <button type="button" className="btn primary pyramid-receipt-done" onClick={onDone}>Return to Frontier <Icon name="chevron" size={18}/></button>
 </section>;
}
