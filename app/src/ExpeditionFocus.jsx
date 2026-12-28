import React, {useEffect,useState,useId} from "react";
import {Icon,Sprite,ShinyMark} from "./art";
import {ItemIcon} from "./item-art";
import {EggArt} from "./Eggs";
import FamilyCandy from "./FamilyCandy";
import {trainedEVs,trainingRoom} from "../shared/build-training.js";
import {FOCUS_RATES,FOCUS_STATS,FOCUS_LABELS} from "../shared/expedition-focus.js";
import {formatMoney} from "../shared/money.js";
import {ITEMS} from "../shared/items.js";
import {idleDefaultsKey} from "./idle-defaults";
import "./expedition-focus.css";
const modes=[["standard","Standard","explore","Normal rewards"],["training","Training","battle","EVs & candy"],["wildlife","Wildlife","search","Shinies, IVs, eggs"],["resources","Resources","bag","Money, RP, items"]];
const wildlife=["shiny","iv","egg"],resources=["rp","money","supplies"];
const modeOf=kind=>wildlife.includes(kind)?"wildlife":resources.includes(kind)?"resources":kind;
const collapseKey=p=>idleDefaultsKey(p)?.replace("rivals.idle.defaults.v1:","rivals.idle.focus-collapsed.v1:");
const readCollapsed=key=>{try{return !!key&&localStorage.getItem(key)==="1";}catch{return false;}};
const reward=(art,title,sub,key=title)=><div key={key} className="ix-focus-reward">{art}<span><strong>{title}</strong>{sub&&<small>{sub}</small>}</span></div>;
export function ExpeditionFocus({p,tier,goers,focus,onChange,targets,onTargets}){
 const key=collapseKey(p),id=useId(),[collapsed,setCollapsed]=useState(()=>readCollapsed(key));
 useEffect(()=>setCollapsed(readCollapsed(key)),[key]);
 const toggle=()=>{const next=!collapsed;setCollapsed(next);try{if(key)localStorage.setItem(key,next?"1":"0");}catch{}};
 const r=FOCUS_RATES[tier]||FOCUS_RATES.normal,mode=modeOf(focus);
 const target=mon=>Object.hasOwn(targets,mon.id)?targets[mon.id]:"spe";
 const gain=mon=>Math.min(trainingRoom(mon,target(mon)),r.ev*(mon.pokerus?2:1));
 const options=items=><div className="ix-focus-tabs" role="group" aria-label={mode==="wildlife"?"Wildlife objective":"Resource objective"}>{items.map(code=><button key={code} type="button" aria-pressed={focus===code} onClick={()=>onChange(code)}>{FOCUS_LABELS[code]}</button>)}</div>;
 return <section className="ix-elite ix-focus-preview" aria-label="Expedition focus">
 <h3><button className="ix-elite-fold" type="button" aria-expanded={!collapsed} aria-controls={id} onClick={toggle}><strong>Expedition Focus</strong>{collapsed&&<small>{FOCUS_LABELS[focus]||"Standard"}</small>}<span className="ix-elite-fold-chevron"><Icon name="chevron" size={18}/></span></button></h3>
 <div className="ix-focus-content" id={id} hidden={collapsed}>
 <div className="ix-focus-options" role="group" aria-label="Focus options">{modes.map(([code,title,icon,detail])=><button key={code} type="button" aria-pressed={code===mode} onClick={()=>onChange(code==="wildlife"?"shiny":code==="resources"?"rp":code)}><Icon name={icon} size={21}/><span><strong>{title}</strong><small>{detail}</small></span></button>)}</div>
 {focus==="standard"?<p className="ix-focus-note">Explore as usual. Choose a specialty to earn additional rewards at the same ticket cost.</p>:<>
 <div className="ix-focus-details">
 {focus==="training"&&<>
 <strong>Choose a training stat for each Pokémon</strong><small>Earn additional EVs and family candies. Preview shows the bonus only.</small>
 {goers.length?<div className="ix-focus-trainees">{goers.map(c=><div key={c.id} className="ix-focus-trainee"><Sprite species={c.species} shiny={c.shiny} form={c.form} size={36}/><span><strong>{c.nickname||c.species}</strong><small>{trainedEVs(c)[target(c)]} → {trainedEVs(c)[target(c)]+gain(c)} / 252 EVs</small></span><select aria-label={(c.nickname||c.species)+" training stat"} value={target(c)} onChange={e=>onTargets(prev=>({...prev,[c.id]:e.target.value}))}>{Object.entries(FOCUS_STATS).map(([code,name])=><option key={code} value={code}>{name}</option>)}</select></div>)}</div>:<small className="ix-focus-note">Choose your Expedition Party below to assign a stat.</small>}
 {reward(<Icon name="battle" size={23}/>,`+${r.ev} targeted EVs / Pokémon`,"Additional earned EVs; Pokérus doubles the gain.")}
 {reward(<FamilyCandy species={goers[0]?.species||"Garchomp"} size={26}/>,`+${r.candy} family candies / Pokémon`,"Matching Pokémon families.")}
 </>}
 {mode==="wildlife"&&<>
 {options(wildlife)}
 {focus==="shiny"&&reward(<ShinyMark size={29}/>,`${r.shiny}× shiny chance`,"Every normal encounter. Existing chain and charm apply; 1 in 25 ceiling.")}
 {focus==="iv"&&reward(<Icon name="collection" size={26}/>,`${r.iv} guaranteed perfect IV${r.iv===1?"":"s"}`,"Distinct random stats on each wild Pokémon; remaining IVs roll normally.")}
 {focus==="egg"&&reward(<EggArt tier="rare" size={35}/>,r.egg===100?"Guaranteed bonus Rare Egg":`${r.egg}% chance of a Rare Egg`,"One bonus egg roll at completion; normal hatch and shiny odds.")}
 </>}
 {mode==="resources"&&<>
 {options(resources)}
 {focus==="rp"&&reward(<Icon name="research" size={27}/>,`+${r.rp.toLocaleString()} RP`,"Guaranteed focus bonus at full completion.")}
 {focus==="money"&&reward(<span className="money-glyph">₽</span>,`+${r.money.toLocaleString()} Pokédollars`,"Guaranteed focus bonus at full completion.")}
 {focus==="supplies"&&<>{reward(<ItemIcon id="rarecandy" size={29}/>,`+${r.rare} Rare Candies`,"Guaranteed bonus supplies.")}{reward(<ItemIcon id="bottlecap" size={26}/>,`${r.cap}% chance · Silver Bottle Cap`,"One bonus item roll; no premium BP kits.")}</>}
 </>}
 </div>
 <p className="ix-focus-note">{["shiny","iv"].includes(focus)?"Applies to every encounter; caught Pokémon keep the rolled traits.":`Finish the trip with ${r.min}+ encounters for completion bonuses.`} Normal rewards and tier caches stay intact.</p>
 </>}
 </div>
 </section>;
}
export function ExpeditionFocusStatus({session,summary,player}){
 const f=session?.rules?.focus,b=summary?.focusBonus;
 if(f&&!summary){
   return <section className="ix-focus-status" aria-label="Active Expedition Focus"><header><Icon name="explore" size={20}/><strong>{FOCUS_LABELS[f.kind]} focus</strong></header>
     {f.kind==="training"?session.team.map(c=>reward(<Sprite species={c.species} shiny={c.shiny} size={28}/>,`${c.nickname||c.species} · ${FOCUS_STATS[f.targets[c.id]]}`,`+${f.rates.ev*(c.pokerus?2:1)} EVs and ${f.rates.candy} family candies on completion`,c.id)):
      <small>{f.kind==="shiny"?`${f.rates.shiny}× shiny chance`:f.kind==="iv"?`${f.rates.iv} guaranteed perfect IVs per encounter`:f.kind==="egg"?`${f.rates.egg}% bonus Rare Egg chance`:f.kind==="rp"?`+${f.rates.rp.toLocaleString()} RP`:f.kind==="money"?`+${formatMoney(f.rates.money)}`:`+${f.rates.rare} Rare Candies · ${f.rates.cap}% Silver Bottle Cap chance`}{!wildlife.slice(0,2).includes(f.kind)?" on full completion":""}</small>}
   </section>;
 }
 if(!b)return null;
 const given=b.given||{};
 return <section className="ix-focus-status" aria-label="Expedition focus results"><header><Icon name={b.completed?"check":"clock"} size={20}/><strong>{FOCUS_LABELS[b.kind]} focus {["shiny","iv"].includes(b.kind)?"applied":b.completed?"complete":"incomplete"}</strong></header>
 {!b.completed?<small>Finish the expedition and meet its encounter minimum to receive its focus bonus.</small>:<>
 {b.kind==="training"&&b.training?.map(c=>reward(<Sprite species={c.species} shiny={c.shiny} size={36}/>,`${c.species} · +${c.ev} ${FOCUS_STATS[c.stat]} EVs`,`${c.before} → ${c.after} earned · +${c.candies} family candies`,c.id))}
 {b.kind==="shiny"&&reward(<ShinyMark size={25}/>,`${b.multiplier}× shiny bonus applied`,`${b.encounters} encounters · normal catch rules`)}
 {b.kind==="iv"&&reward(<Icon name="collection" size={25}/>,`${b.perfectIVs} guaranteed perfect IVs`,`${b.encounters} encounters · caught specimens keep their traits`)}
 {b.kind==="egg"&&(b.egg?reward(<EggArt tier={b.egg} size={30}/>,"Bonus Rare Egg found","Added to your eggs."):<small>No bonus egg found this trip.</small>)}
 {given.research>0&&reward(<Icon name="research" size={25}/>,`+${given.research.toLocaleString()} RP`,"Included in reward totals.")}
 {given.money>0&&reward(<span className="money-glyph">₽</span>,`+${formatMoney(given.money)}`,"Included in reward totals.")}
 {Object.entries(given.items||{}).map(([id,n])=>reward(<ItemIcon id={id} size={27}/>,`+${n} ${ITEMS[id]?.name||id}`,"Included in item finds.",id))}
 {["money","rp","supplies"].includes(b.kind)&&!Object.keys(given).length&&<small>No room for additional rewards.</small>}
 </>}
 </section>;
}
