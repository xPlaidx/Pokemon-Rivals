import React,{useMemo,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {researchContractsView} from "../shared/research-contracts.js";
import {areaFor,METHOD_NAMES} from "../shared/expeditions.js";
import {speciesLabel} from "../shared/game-data.js";
import {Icon,FitSprite} from "./art";
import {EggArt} from "./Eggs";
import {AppSelect,SwipePage} from "./ui";
import RarityPill from "./RarityPill";
import "./research-contracts.css";

const rp=n=>(Number(n)||0).toLocaleString("en-US")+" RP";
const regionName=r=>(r||"kanto")[0].toUpperCase()+(r||"kanto").slice(1);
function art(o){return o.tier?<EggArt tier={o.tier} size={42}/>:<Icon name="explore" size={29}/>;}
const statusName={used:"Used on expedition",expired:"Expired",completed:"Completed"};
function recordDetail(r) {
 const t=r.target||{};
 if(r.id==="habitat-scanner")return `${speciesLabel(t.species)} · ${areaFor(t.area)?.name||t.area} · ${METHOD_NAMES[t.method]||t.method}`;
 if(r.id==="targeted-rare-egg")return `${t.type}-type Rare Egg`;
 return `${regionName(t.region)} · Legendary Egg`;
}

export default function ResearchContracts({player:p,category,busy,blocked,onBlocked,onContract}) {
 const [quote,setQuote]=useState(null),[species,setSpecies]=useState(""),[location,setLocation]=useState(""),[target,setTarget]=useState(""),[query,setQuery]=useState(""),[error,setError]=useState(""),[pending,setPending]=useState(false);
 const sending=useRef(false);
 // Repeatable offers have no reset clock or stale-period quote.
 const v=useMemo(()=>p.researchContractsVersion===1&&onContract&&["eggs","supplies"].includes(category)?researchContractsView(p):null,[p,onContract,category]);
 if(!v)return null;
 const scanner=quote?.id==="habitat-scanner", rare=quote?.id==="targeted-rare-egg";
 const speciesRow=v.scannerOptions.find(o=>o.species===species);
 const loc=speciesRow?.locations.find(l=>`${l.area}|${l.method}`===location);
 const choices=rare?v.targetTypes:v.targetRegions;
 const chosen=choices.find(o=>o.id===target);
 const selected=!!(scanner?speciesRow&&loc:chosen);
 const current=v.offers.find(o=>o.id===quote?.id);
 const replay=v.receipts.some(r=>r.requestId===quote?.requestId);
 const stillCurrent=!!current&&current.price===quote?.price&&(!scanner||!v.pendingScanner||replay);
 const choose=o=>{
  if(blocked){onBlocked?.();return;}
  setQuote({...o,requestId:globalThis.crypto?.randomUUID?.()||`contract-${Date.now()}-${Math.random().toString(36).slice(2)}`});
  setSpecies("");setLocation("");setTarget("");setQuery("");setError("");
 };
 const close=()=>{if(!sending.current){setQuote(null);setError("");}};
 const confirm=async()=>{
  if(sending.current||busy||!quote||!selected||!stillCurrent)return;
  sending.current=true;setPending(true);setError("");
  try{
   const result=await onContract({id:quote.id,price:quote.price,requestId:quote.requestId,...(scanner?{species,area:loc.area,method:loc.method}:rare?{type:target}:{region:target})});
   if(result?.ok===false)setError(result.error||"Review the updated exchange offer.");
   else setQuote(null);
  }catch(e){setError(e.message||"Try again.");}
  finally{sending.current=false;setPending(false);}
 };
 const offers=v.offers.filter(o=>category==="supplies"?o.id==="habitat-scanner":!!o.tier);
 const disabledActivity=blocked||p.gymRun?.active||p.leagueRun?.active||p.safari;
 const records=v.receipts.filter(r=>r.status!=="pending"&&offers.some(o=>o.id===r.id));
 const reason=o=>o.id==="habitat-scanner"?(v.pendingScanner?"Scanner active":!v.scannerOptions.length?"No eligible sightings":""):
  o.id==="targeted-rare-egg"&&!v.targetTypes.length?"No eligible Rare species":o.id==="regional-legendary-egg"&&!v.targetRegions.length?"Catch a Legendary first":"";
 return <>
  {category==="supplies"&&v.pendingScanner&&<li className="rc-exchange-pending"><article className="rc-pending">
    <div className="rc-title"><FitSprite species={v.pendingScanner.species} size={46} pad={4}/><div><h3>{speciesLabel(v.pendingScanner.species)} scanner active</h3><p>{areaFor(v.pendingScanner.area)?.name} · {METHOD_NAMES[v.pendingScanner.method]}</p></div><span className="rc-limit rc-active">Pending</span></div>
    <p>Applies to your next matching idle departure. Remains active until used.</p>
  </article></li>}
  {offers.map(o=>{
   const unavailable=!v.unlocked?(!v.champion?"Become Sinnoh Champion":"Complete Oak’s regular research projects"):reason(o);
   return <li key={o.id}><span className="research-exchange-mark">{o.tier?<EggArt tier={o.tier} size={28}/>:<Icon name="explore" size={23}/>}</span>
     <div className="research-exchange-copy"><strong>{o.name}</strong>{o.tier&&<RarityPill tier={o.tier}/>}<small>{o.id==="habitat-scanner"?"2× encounter weight on your next matching idle":o.tier==="rare"?"Choose a Pokémon type":"Choose a region · previously caught species"}</small>{!!unavailable&&<small>{unavailable}</small>}</div>
     <button className="btn secondary" disabled={busy||!!unavailable||!!disabledActivity||(p.research||0)<o.price} onClick={()=>choose(o)} aria-label={`Exchange for ${o.name}, ${rp(o.price)}`}>{rp(o.price)}</button>
   </li>;
  })}
  {records.length>0&&<li className="rc-exchange-history"><details className="goals-completed-fold rc-completed">
    <summary className="goals-completed-toggle"><Icon name="check" size={17}/><span>Completed purchases</span><small>{records.length}</small><Icon name="chevron" size={15}/></summary>
    <div className="goals-completed-list">{records.map(r=><article className="goals-completed-row" key={r.requestId}><div><strong>{r.name}</strong><small>{recordDetail(r)} · {rp(r.price)}</small><small>{statusName[r.status]||r.status}</small></div><Icon name={r.status==="expired"?"clock":"check"} size={18}/></article>)}</div>
  </details></li>}
  {quote&&createPortal(<div className="modal-backdrop" onClick={e=>{if(e.target===e.currentTarget)close();}}><SwipePage back={close} className="panel modal buy-confirm mart-sheet rc-sheet" role="dialog" aria-modal="true" aria-label="Confirm research exchange">
    <div className="buy-confirm-item"><span className="rc-art">{art(quote)}</span><div><h2>{quote.name}</h2><p>{rp(quote.price)}</p></div></div>
    {scanner?<>
      <label className="rc-target-label" htmlFor="rc-species-search">Previously seen Pokémon</label><input id="rc-species-search" type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search Pokémon" autoComplete="off"/>
      <div className="research-family-list rc-family-list" role="listbox" aria-label="Seen species">{v.scannerOptions.filter(o=>o.name.toLowerCase().includes(query.trim().toLowerCase())).map(o=><button type="button" key={o.species} role="option" aria-selected={species===o.species} className={species===o.species?"selected":""} onClick={()=>{setSpecies(o.species);setLocation("");}}><FitSprite species={o.species} size={34} pad={4}/><span><strong>{o.name}</strong><small>{o.locations.length} location choices</small></span></button>)}</div>
      {speciesRow&&<AppSelect label="Expedition location and method" value={location} onChange={e=>setLocation(e.target.value)}><option value="">Choose location</option>{speciesRow.locations.map(l=><option key={`${l.area}|${l.method}`} value={`${l.area}|${l.method}`}>{regionName(l.region)} · {l.name} · {l.methodName}{l.times?.length&&l.times.length<3?` · ${l.times.join("/")}`:""}</option>)}</AppSelect>}
      <p className="muted small">Doubles the target’s native slot weight, not the catch or shiny odds. Normal time-of-day, weather, swarms and events still apply. It remains active until a matching departure with eligible encounter times.</p>
    </>:<>
      <AppSelect label={rare?"Pokémon type":"Region"} value={target} onChange={e=>setTarget(e.target.value)}><option value="">{rare?"Choose type":"Choose region"}</option>{choices.map(o=><option key={o.id} value={o.id}>{o.name} · {o.count} eligible</option>)}</AppSelect>
      <p className="muted small">{rare?"The hidden species is drawn from existing Rare-tier eligible species that have the chosen type.":"The hidden species is drawn from previously caught Legendary and Mythical Pokémon native to the chosen region."} Normal hatch time and shiny odds. Eggs are not guaranteed shiny.</p>
    </>}
    <dl className="buy-confirm-balance"><div><dt>Current RP</dt><dd>{rp(p.research)}</dd></div><div><dt>Cost</dt><dd>{rp(quote.price)}</dd></div><div><dt>After this</dt><dd>{rp(Math.max(0,(p.research||0)-quote.price))}</dd></div></dl>
    {!stillCurrent&&<p role="alert">This offer is no longer available. Close and review the current offers.</p>}
    {!!error&&<p role="alert">{error}</p>}
    <div className="button-row"><button className="btn secondary" disabled={pending} onClick={close}>Cancel</button><button className="btn primary" disabled={pending||busy||!selected||!stillCurrent||(p.research||0)<quote.price} onClick={confirm}>{pending?"Exchanging…":"Exchange"}</button></div>
  </SwipePage></div>,document.body)}
 </>;
}
