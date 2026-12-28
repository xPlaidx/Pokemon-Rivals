import React, { useEffect, useId, useState } from "react";
import { ItemIcon } from "./item-art";
import { EggArt } from "./Eggs";
import { Icon } from "./art";
import { IDLE_TIERS, idleTierHours, hoursLabel, legendaryCacheAvailable, eliteNominalEncounters } from "../shared/elite-expeditions.js";
import { STACK_MAX } from "../shared/stack.js";
import { idleDefaultsKey } from "./idle-defaults";

const collapseKey = p => idleDefaultsKey(p)?.replace("rivals.idle.defaults.v1:", "rivals.idle.tier-collapsed.v1:");
const readCollapsed = key => { try { return !!key && localStorage.getItem(key) === "1"; } catch { return false; } };
export function IdleTierSelector({ p, tier, onChange, bike }) {
  const key=collapseKey(p), contentId=useId();
  const [collapsed,setCollapsed]=useState(()=>readCollapsed(key));
  useEffect(()=>setCollapsed(readCollapsed(key)),[key]);
  const toggle=()=>{
    const next=!collapsed; setCollapsed(next);
    try { if(key)localStorage.setItem(key,next?"1":"0"); } catch {}
  };
  return (
    <section className="ix-elite" aria-label="Expedition tier">
      <h3><button type="button" className="ix-elite-fold" aria-label="Expedition tier" aria-expanded={!collapsed} aria-controls={contentId} onClick={toggle}>
        <strong>Expedition tier</strong>
        {collapsed && <small>{IDLE_TIERS[tier].name}</small>}
        <span className="ix-elite-fold-chevron"><Icon name="chevron" size={18}/></span>
      </button></h3>
      <div className="ix-elite-content" id={contentId} hidden={collapsed}>
      <div className="ix-elite-grid" role="group" aria-label="Expedition tier options">
        {Object.entries(IDLE_TIERS).map(([id, t]) => (
          <button type="button" className={"ix-elite-option " + (tier === id ? "on" : "")} key={id} aria-pressed={tier===id} onClick={()=>onChange(id)}>
            <strong>{t.name}</strong>
            <span><ItemIcon id="ticket" size={17}/>{t.tickets}</span>
            <small>{hoursLabel(idleTierHours(id,bike))}</small>
            <small className="ix-elite-count">~{eliteNominalEncounters(id)} total</small>
          </button>
        ))}
      </div>
      {tier !== "normal" && <div className="ix-elite-details">
        <strong>{tier==="elite"?"Elite":"Master"} cache</strong>
        <small>About {eliteNominalEncounters(tier)} total encounters · approximately +{eliteNominalEncounters(tier)-eliteNominalEncounters("normal")} additional vs Standard (~{eliteNominalEncounters("normal")}). {tier==="elite"?"+25%":"+50%"} catch chance per throw vs Standard; shiny odds unchanged. Complete the full expedition with at least {IDLE_TIERS[tier].minimum} encounters to choose one bonus reward.</small>
        <div className="ix-elite-reward-preview">
          <span><Icon name="research" size={20}/>{IDLE_TIERS[tier].research.toLocaleString()} RP</span>
          <span><EggArt tier={IDLE_TIERS[tier].egg} size={22}/>{tier==="elite" ? "Rare" : "Legendary"} Egg</span>
          <span><ItemIcon id="rarecandy" size={22}/>{IDLE_TIERS[tier].candies} Rare Candy</span>
        </div>
        {tier==="master" && <small>Legendary cache egg: {legendaryCacheAvailable(p) ? "1 available" : "Already claimed"} this week. Resets Monday, Central time.</small>}
      </div>}
      {p.tickets < IDLE_TIERS[tier].tickets && <small role="status">You need {IDLE_TIERS[tier].tickets} tickets for this expedition.</small>}
      </div>
    </section>
  );
}
export function EliteCache({ p, record, summary, onClaim, busy, now }) {
  const [choice,setChoice] = useState(null);
  const t = IDLE_TIERS[summary.idleTier];
  if (!t || summary.idleTier==="normal") return null;
  const options = [
    { id:"research", label:t.research.toLocaleString()+" Research Points", icon:<Icon name="research" size={28}/> },
    { id:"egg", label:(t.egg === "rare" ? "Rare" : "Legendary")+" Egg", icon:<EggArt tier={t.egg} size={30}/>, blocked:t.egg==="legendary" && !legendaryCacheAvailable(p,now), hint:t.egg==="legendary" ? "Once per week · Monday reset" : "" },
    { id:"candies", label:t.candies+" Rare Candies", icon:<ItemIcon id="rarecandy" size={30}/>, blocked:(p.items?.rarecandy || 0) + t.candies > STACK_MAX },
  ];
  const claimed = record?.receipt && options.find(o=>o.id===record.receipt.choice);
  return (
    <section className="ix-elite ix-cache" aria-label={t.name+" expedition cache"}>
      <h3><Icon name="gift" size={21}/>{t.name} cache</h3>
      {claimed ? <div className="ix-cache-claimed">{claimed.icon}<span className="ix-cache-label"><strong>{claimed.label}</strong><small>Claimed</small></span><Icon name="check" size={22}/></div> : !record ? <p className="muted">Cache not earned. Complete the full expedition with {t.minimum} or more encounters. All your ordinary finds are retained.</p> : !onClaim ? <p>Cache ready. Open the completed expedition from Home to claim it.</p> : <>
        <p>Choose one bonus reward.</p>
        <div className="ix-cache-options" role="group" aria-label="Cache rewards">
          {options.map(o => <button key={o.id} type="button" aria-pressed={choice===o.id} disabled={busy || o.blocked} className={"ix-cache-option " + (choice===o.id?"on":"")} onClick={()=>setChoice(o.id)}>
            {o.icon}<span className="ix-cache-label"><strong>{o.label}</strong>{(o.hint || o.blocked) && <small>{o.blocked ? o.id === "egg" ? "Claimed this week" : "Not enough Bag room" : o.hint}</small>}</span>
          </button>)}
        </div>
        <button className="btn primary" type="button" disabled={busy || !choice || options.find(o=>o.id===choice)?.blocked} onClick={()=>onClaim(record.id,choice)}>Claim cache reward</button>
      </>}
    </section>
  );
}
