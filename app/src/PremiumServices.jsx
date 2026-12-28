import React,{useEffect,useId,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {PREMIUM_OFFERS,premiumUnlocked,premiumReason,premiumCamp,premiumOwned,premiumEquipped,campEligibility,premiumDelivery} from "../shared/premium-services.js";
import {formatMoney} from "../shared/money.js";
import {ownedCount,martPurchaseRoom} from "../shared/mart.js";
import {Icon,FitSprite} from "./art";
import {ItemIcon} from "./item-art";
import {BackButton,SwipePage} from "./ui";
import IdlePokemonPicker from "./IdlePokemonPicker";
import "./premium-services.css";

function ServiceArt({offer,size=38}){
  if(offer.id==="supply-crate")return <ItemIcon id="ultra" size={size} fitted/>;
  if(offer.id==="training-camp")return <FitSprite species="Lucario" size={size} pad={3}/>;
  if(offer.id==="legendary-gallery")return <FitSprite species="Dialga" size={size} pad={2}/>;
  return <span className={`premium-icon premium-icon-${offer.id}`}><Icon name={offer.id==="platinum-card"?"shield":"star"} size={size-7}/></span>;
}
function CampClock({endsAt,onReady}){
 const [now,setNow]=useState(Date.now());
 useEffect(()=>{
   const tick=()=>{const value=Date.now();setNow(value);if(value>=endsAt)onReady?.();};
   const timer=setInterval(tick,1000);tick();
   window.addEventListener("focus",tick);document.addEventListener("visibilitychange",tick);
   return()=>{clearInterval(timer);window.removeEventListener("focus",tick);document.removeEventListener("visibilitychange",tick);};
 },[endsAt]);
 const sec=Math.max(0,Math.ceil((endsAt-now)/1000));
 return <strong className="premium-camp-clock" role="timer" aria-live="off">{sec?"Returns in "+[Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60].map(n=>String(n).padStart(2,"0")).join(":"):"Ready to collect"}</strong>;
}
const itemNames={ultra:"Ultra Balls",hyperpotion:"Hyper Potions",revive:"Revives"};
export default function PremiumServices({player:p,busy,blocked,onBlocked,onAction,cosmeticsOnly=false}){
 const id=useId(),unlocked=premiumUnlocked(p),camp=cosmeticsOnly?null:premiumCamp(p);
 const [open,setOpen]=useState(false),[quote,setQuote]=useState(null),[target,setTarget]=useState(""),[picking,setPicking]=useState(false),[error,setError]=useState(""),[pending,setPending]=useState(false),[ready,setReady]=useState(()=>!!camp&&Date.now()>=camp.endsAt);
 const pendingRef=useRef(false);
 useEffect(()=>{
   if(!quote||(!cosmeticsOnly&&!picking))return;
   const key=e=>{if(e.key==="Escape"){e.preventDefault();e.stopImmediatePropagation();if(!pendingRef.current){setPicking(false);if(!picking||!target)setQuote(null);}}};
   window.addEventListener("keydown",key,true);
   return()=>window.removeEventListener("keydown",key,true);
 },[quote,cosmeticsOnly,picking,target]);
 useEffect(()=>setReady(!!camp&&Date.now()>=camp.endsAt),[camp?.id,camp?.endsAt]);
 if(!unlocked || !onAction || !(p.premiumServicesVersion>=1))return null;
 const offers=PREMIUM_OFFERS.filter(offer=>cosmeticsOnly?offer.kind==="cosmetic":offer.kind!=="cosmetic");
 const mon=camp&&p.party.find(c=>c.id===camp.pokemonId);
 const selected=quote?.offer, currentReason=selected?premiumReason(p,selected):"";
 const eligible=selected?.id==="training-camp"?p.party.filter(c=>!campEligibility(p,c)):[];
 const selectedPokemon=p.party.find(c=>c.id===target);
 const show=offer=>{if(blocked){if(cosmeticsOnly)setError("Finish your current battle before purchasing or equipping cosmetics.");else onBlocked?.();return;}setQuote({offer,requestId:crypto.randomUUID()});setTarget("");setPicking(offer.id==="training-camp");setError("");};
 const close=()=>{if(!pendingRef.current){setQuote(null);setPicking(false);}};
 const closePicker=()=>{if(pendingRef.current)return;setPicking(false);if(!target)close();};
 const selectPokemon=id=>{const c=p.party.find(m=>m.id===id);if(busy||pending||campEligibility(p,c))return;document.activeElement?.blur?.();setTarget(id);setPicking(false);};
 const act=async(body,closeOnSuccess=false)=>{
   if(pendingRef.current||busy)return;
   if(blocked){if(cosmeticsOnly)setError("Finish your current battle before purchasing or equipping cosmetics.");else onBlocked?.();return;}
   setError("");pendingRef.current=true;setPending(true);
   try{
     const result=await onAction(body);
     if(result?.ok===false)setError(result.error||"Review the latest quote and try again.");
     else if(closeOnSuccess)setQuote(null);
   }catch(e){setError(e.message||"Something went wrong. Please try again.");}
   finally{setPending(false);pendingRef.current=false;}
 };
 return <section className={`panel mart-special-orders premium-services${cosmeticsOnly?" trainer-premium-cosmetics":""}`} aria-label={cosmeticsOnly?"Cosmetics":"Premium Services"}>
   <button className="mart-special-header" type="button" aria-expanded={open} aria-controls={id} onClick={()=>{setOpen(v=>!v);setError("");}}>
     <Icon name={cosmeticsOnly?"palette":"star"} size={23}/><strong>{cosmeticsOnly?"Cosmetics":"Premium Services"}</strong><span className="mart-special-count">{cosmeticsOnly?`${offers.filter(o=>premiumOwned(p,o.id)).length} / ${offers.length} owned`:camp&&ready?"Camp ready":"Champion"}</span><span className="mart-special-caret"><Icon name="chevron" size={16}/></span>
   </button>
   <div id={id} hidden={!open} className="premium-content">
     <p className="small muted">{cosmeticsOnly?"Permanent appearance unlocks for Sinnoh Champions. No battle bonuses.":"Exclusive services unlocked as Sinnoh Champion."}</p>
     {camp&&<article className="panel premium-camp-active" aria-label="Training Camp reservation">
       <div><FitSprite species={mon?.species||"Lucario"} form={mon?.form} gender={mon?.gender} shiny={mon?.shiny} size={56} pad={4}/><span><strong>{mon?.nickname||mon?.species||"Your Pokémon"}</strong><small>Lv. {mon?.level||"?"} → Lv. 50</small></span><CampClock endsAt={camp.endsAt} onReady={()=>setReady(true)}/></div>
       <p className="small muted">Reserved until collected. IVs, EVs, nature and ability are preserved. Level-up move offers are retained.</p>
       <button className="btn primary" type="button" disabled={!ready||pending||busy} onClick={()=>act({action:"collect",campId:camp.id})}>Collect Pokémon</button>
     </article>}
     <div className="premium-offers">
       {offers.map(offer=>{
         const owned=premiumOwned(p,offer.id),equipped=premiumEquipped(p,offer.id),reason=premiumReason(p,offer);
         return <article className="premium-service-row" key={offer.id}>
           <span className="premium-service-art"><ServiceArt offer={offer}/></span>
           <span className="premium-service-copy"><strong>{offer.title}</strong><small>{offer.detail}</small>{!owned&&reason&&<small className="premium-service-reason">{reason}</small>}{owned&&<small className="premium-service-owned">{equipped?"Equipped":"Owned"}</small>}</span>
           {owned?<button type="button" className="btn secondary" disabled={busy||pending} aria-label={`${equipped?"Remove":"Equip"} ${offer.title}`} onClick={()=>act({action:"equip",id:offer.id,enabled:!equipped})}>{equipped?"Remove":"Equip"}</button>:
           <button className="btn secondary" type="button" disabled={busy||pending||!!reason} aria-label={`Review ${offer.title}, ${formatMoney(offer.price)}`} onClick={()=>show(offer)}>{formatMoney(offer.price)}</button>}
         </article>;
       })}
     </div>
     {error&&!quote&&<p className="small muted" role="alert">{error}</p>}
   </div>
   {quote&&picking&&createPortal(<div className="modal-backdrop camp-picker-backdrop" data-popup-standard="off">
     <SwipePage back={closePicker} swipeFullScreen className="camp-picker-page gift-collection" role="dialog" aria-modal="true" aria-label="Choose Training Camp Pokémon">
       <header className="subpage-heading camp-picker-heading">
         <BackButton label={target?"Back to Training Camp review":"Back to Pokémart"} onClick={closePicker}/>
         <h1 className="page-title"><Icon name="collection" size={26}/> Collection</h1>
       </header>
       <section className="panel gift-heading camp-picker-intro">
         <ServiceArt offer={selected} size={44}/>
         <div><strong>Training Camp</strong><p>Choose one boxed Pokémon below Lv. 50. Unavailable Pokémon are greyed out.</p></div>
       </section>
       <IdlePokemonPicker key={quote.requestId} player={p} source="collection" selected={target?[target]:[]} max={1} busy={busy||pending}
         fitArt replaceSelection canPick={c=>!campEligibility(p,c)} note={c=>campEligibility(p,c)||null} onToggle={selectPokemon}/>
     </SwipePage>
   </div>,document.body)}
   {quote&&!picking&&createPortal(<div className={`modal-backdrop${cosmeticsOnly?" trainer-premium-quote":""}`} onClick={e=>{e.stopPropagation();if(e.target===e.currentTarget)close();}}>
     <SwipePage back={close} className="panel modal buy-confirm mart-sheet premium-service-modal" role="dialog" aria-modal="true" aria-label="Review premium purchase">
       <div className="buy-confirm-item"><ServiceArt offer={selected} size={48}/><div><h2>{selected.title}</h2><p>{formatMoney(selected.price)}</p></div></div>
       {selected.items&&<div className="premium-crate-items" aria-label="Crate contents">{Object.entries(selected.items).map(([item,n])=><div key={item}><ItemIcon id={item} size={24} fitted/><span><strong>{itemNames[item]}</strong><small>{ownedCount(p,item)} owned · {martPurchaseRoom(p,item)} free</small></span><b>+{premiumDelivery(p,selected)[item]}</b></div>)}</div>}
       {selected.items && Object.entries(selected.items).some(([item,n])=>premiumDelivery(p,selected)[item]<n) && <p className="small muted" role="status">Items above the Bag limit will be lost. The full crate price is charged.</p>}
       {selected.id==="training-camp"&&<>
         <div className="premium-camp-target" aria-label="Selected Training Camp Pokémon">
           {selectedPokemon?<><FitSprite species={selectedPokemon.species} form={selectedPokemon.form} gender={selectedPokemon.gender} shiny={selectedPokemon.shiny} size={52} pad={3}/>
             <span><strong>{selectedPokemon.nickname||selectedPokemon.species}</strong><small>Lv. {selectedPokemon.level} → Lv. 50</small></span></>:<span><strong>Choose a Pokémon</strong></span>}
           <button type="button" className="btn secondary" disabled={busy||pending} onClick={()=>setPicking(true)}>{selectedPokemon?"Change":"Choose"}</button>
         </div>
         <p className="small muted">Returns after 8 hours. Unavailable for battles, expeditions and Day Care until collected. Level-up moves are offered normally; no automatic evolution or EV, IV, nature or ability changes.</p>
         {target&&!eligible.some(c=>c.id===target)&&<p className="small muted" role="alert">This Pokémon is no longer eligible. Choose another from your Collection.</p>}
       </>}
       {selected.kind==="cosmetic"&&<p>{selected.detail} Automatically equipped after purchase. You can remove or equip it again here anytime.</p>}
       <dl className="buy-confirm-balance"><div><dt>Your money</dt><dd>{formatMoney(p.money)}</dd></div><div><dt>After this</dt><dd>{formatMoney((p.money||0)-selected.price)}</dd></div></dl>
       {(error||currentReason)&&<p role="alert" className="small muted">{error||currentReason}</p>}
       <div className="button-row"><button type="button" className="btn secondary" disabled={pending} onClick={close}>Cancel</button><button type="button" className="btn primary" disabled={busy||pending||!!currentReason||(selected.id==="training-camp"&&!eligible.some(c=>c.id===target))} onClick={()=>act({action:"buy",id:selected.id,price:selected.price,target:target||null,requestId:quote.requestId},true)}>{pending?"Purchasing…":"Purchase"}</button></div>
     </SwipePage>
   </div>,document.body)}
 </section>;
}
