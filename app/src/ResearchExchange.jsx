import React,{useState} from "react";
import ResearchContracts from "./ResearchContracts";
import {createPortal} from "react-dom";
import {researchExchangeView} from "../shared/research-exchange.js";
import {Icon, FitSprite} from "./art";
import FamilyCandy from "./FamilyCandy";
import {EggArt, IncubatorArt, IncubatorChoiceGrid} from "./Eggs";
import {ItemIcon} from "./item-art";
import LabFold from "./LabFold";
import {SwipePage} from "./ui";
import RarityPill from "./RarityPill";
import "./research-exchange.css";
const categories=[["eggs","Egg research"],["training","Focused training"],["supplies","Field supplies"],["battle","Battle points"]];
const title = id => id==="accelerator"?"Choose an incubating egg":"Choose a registered family";
const rp=n=>n.toLocaleString()+" RP";
function ExchangeArt({offer}) {
 if(offer.id==="family-candy") return <span className="research-exchange-mark"><FamilyCandy species="Eevee" size={30}/></span>;
 if(offer.id==="battle-points") return <span className="research-exchange-mark research-exchange-bp"><Icon name="battle" size={23}/></span>;
 if(offer.tier) return <span className="research-exchange-mark"><EggArt tier={offer.tier} size={28}/></span>;
 if(offer.id==="accelerator") return <span className="research-exchange-mark"><IncubatorArt egg={{tier:"rare"}} size={28}/></span>;
 if(offer.icon==="egg"||offer.icon==="research"||offer.icon==="explore"||offer.icon==="star")return <span className="research-exchange-mark"><Icon name={offer.icon==="egg"?"pokemon":offer.icon} size={23}/></span>;
 return <span className="research-exchange-mark"><ItemIcon id={offer.icon} size={30} fitted/></span>;
}
export default function ResearchExchange({player:p,busy,blocked,onBlocked,onExchange,onContract,standalone=false}) {
 const v=researchExchangeView(p);
 const [category,setCategory]=useState("eggs");
 const [quote,setQuote]=useState(null);
 const [target,setTarget]=useState("");
 const [query,setQuery]=useState("");
 const [error,setError]=useState("");
 const [pending,setPending]=useState(false);
 const options=quote?.id==="accelerator"?v.eggs:quote?.id==="family-candy"?v.families:null;
 const selected=options?.find(o=>o.id===target);
 const choose=o=>{if(blocked){onBlocked?.();return;}setTarget("");setQuery("");setError("");setQuote(o);};
 const close=()=>{if(!pending){setQuote(null);setError("");}};
 const buy=async()=>{
  if(pending||!quote||(options&&!selected))return;
  setPending(true);setError("");
  try{
   const result=await onExchange("lab/research-exchange",{id:quote.id,price:quote.price,...(selected?{target:selected.id}:{})});
   if(result?.ok!==false)setQuote(null);else setError(result.error||"The exchange changed. Review this offer.");
  }finally{setPending(false);}
 };
 const renderOffer=o=>{
      const unavailable=o.id==="ticket"?(!v.ticketsLeft||v.ticketFull):o.id==="accelerator"?v.eggs.length===0:o.id==="family-candy"?v.families.length===0:false;
      return <li key={o.id}><ExchangeArt offer={o}/><div className="research-exchange-copy"><strong>{o.name}</strong>{o.tier?<RarityPill tier={o.tier}/>:o.detail?<small>{o.detail}</small>:null}{o.id==="ticket"&&<small>{v.ticketFull?"Ticket storage full":v.ticketsLeft+" left today"}</small>}{o.id==="battle-points"&&<small>Current balance: {v.bp.toLocaleString()} BP</small>}</div>
      {<button type="button" className="btn secondary" aria-label={`Exchange for ${o.name}, ${rp(o.price)}`} disabled={busy||unavailable||(p.research||0)<o.price} onClick={()=>choose(o)}>{rp(o.price)}</button>}</li>;
 };
 return <LabFold id="research-exchange" title="Research Exchange" count={v.unlocked?"Available":"Locked"} closed={!v.unlocked} forceOpen={standalone} className="obj-section research-exchange">
  {!v.unlocked?<div className="research-exchange-locked"><Icon name="lock" size={24}/><div><strong>Complete Oak’s research</strong><p className="muted small">{v.done}/{v.total} projects · {v.regions}/4 regions open. Spend your surplus RP here when you finish.</p></div></div>:<>
    <div className="research-exchange-balance"><Icon name="research" size={20}/><strong>{rp(p.research||0)}</strong><small>Repeatable rewards</small></div>
    <div className="segmented research-exchange-tabs" role="tablist" aria-label="Research exchange categories">{categories.map(([id,label])=><button key={id} type="button" role="tab" className={category===id?"active":""} aria-selected={category===id} onClick={()=>setCategory(id)}>{label}</button>)}</div>
    <ul className="research-exchange-list">{v.offers.filter(o=>o.group===category&&o.id!=="accelerator").map(renderOffer)}<ResearchContracts key={category} player={p} category={category} busy={busy} blocked={blocked} onBlocked={onBlocked} onContract={onContract}/>{category==="eggs"&&v.offers.filter(o=>o.id==="accelerator").map(renderOffer)}</ul>
    {quote&&createPortal(<div className="modal-backdrop" onClick={e=>{if(e.target===e.currentTarget)close();}}><SwipePage back={close} className="panel modal buy-confirm mart-sheet research-exchange-sheet" role="dialog" aria-modal="true" aria-label="Confirm research exchange">
      <div className="buy-confirm-item"><ExchangeArt offer={quote}/><div><h2>{quote.name}</h2><p>{rp(quote.price)}</p></div></div>
      {quote.id==="family-candy"&&<div className="research-family-picker">
        <label htmlFor="rp-family-search">Choose a registered family</label>
        <input id="rp-family-search" type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search Pokémon families" autoComplete="off"/>
        <div className="research-family-list" role="listbox" aria-label="Registered families">{options.filter(o=>o.name.toLowerCase().includes(query.trim().toLowerCase())).map(o=><button type="button" key={o.id} role="option" aria-selected={target===o.id} className={target===o.id?"selected":""} onClick={()=>setTarget(o.id)}><FitSprite species={o.id} size={38} pad={3}/><span><strong>{o.name}</strong><small>{(p.pokemonCandies?.[o.id]||0).toLocaleString()} owned</small></span><FamilyCandy species={o.id} size={25}/></button>)}
          {!options.some(o=>o.name.toLowerCase().includes(query.trim().toLowerCase()))&&<p className="muted small">No matching families.</p>}
        </div>
        {selected&&<p className="research-family-selected"><FamilyCandy species={selected.id} size={24}/> <strong>+10 {selected.name} EV candies</strong></p>}
      </div>}
      {quote.id==="accelerator"&&<><div className="research-incubator-picker"><label>{title(quote.id)}</label><IncubatorChoiceGrid player={p} selectedSlot={selected?.slot} canChoose={(slot,egg)=>options.some(o=>o.id===egg?.id&&o.slot===slot)} onChoose={(slot,egg)=>setTarget(egg.id)} busy={pending||busy} label="Choose an incubating egg"/></div>{selected?.wins&&<p className="muted small">Adds {selected.wins} battles of hatch progress. Does not count as battle wins.</p>}</>}
      {quote.id==="battle-points"&&<p className="research-family-selected"><Icon name="battle" size={19}/> <strong>{v.bp.toLocaleString()} → {(v.bp+20).toLocaleString()} BP</strong></p>}
      {!options&&quote.tier&&<p className="muted small">Random eligible species; normal hatch time and shiny odds.</p>}
      <dl className="buy-confirm-balance"><div><dt>Your research</dt><dd>{rp(p.research||0)}</dd></div><div><dt>After this</dt><dd>{rp(Math.max(0,(p.research||0)-quote.price))}</dd></div></dl>
      {!!error&&<p role="alert">{error}</p>}
      <div className="button-row"><button type="button" className="btn secondary" onClick={close} disabled={pending}>Cancel</button><button type="button" className="btn primary" onClick={buy} disabled={busy||pending||(options&&!selected)||(p.research||0)<quote.price}>{pending?"Exchanging…":"Exchange"}</button></div>
    </SwipePage></div>,document.body)}
  </>}
 </LabFold>;
}
