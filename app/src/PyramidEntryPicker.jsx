import React, {useEffect,useMemo,useRef,useState} from "react";
import {createPortal} from "react-dom";
import PyramidCoopPreview from "./PyramidCoopPreview";
import {frontierGuideSeen,readFrontierGuide} from "./FrontierGuide";
import {Icon,Sprite} from "./art";
import {AppSelect} from "./ui";
import {speciesLabel,speciesData,catalog} from "../shared/game-data.js";
import {ItemIcon} from "./item-art";
import {buildTintOf} from "./Builds";
import {moveRosterSlot,swapRosterSlots} from "./RosterOrder";
import {PyramidRarity,pyramidRarityOf} from "./PyramidRewardDraft";
import {natureEffect} from "../shared/natures.js";
import PyramidStartingLoadout,{StartingMoveOverview,equippedStartingMoves} from "./PyramidStartingLoadout";
import {PYRAMID_STARTER_TECHNIQUE_REQUIREMENT as starterTechniqueRequirement} from "../shared/pyramid-starter-techniques.js";
import {PYRAMID_ASCENSION_VERSION,MAX_PYRAMID_ASCENSION,pyramidTrioAscension,pyramidAscensionPotential,pyramidAscensionRank,pyramidAscensionEV,pyramidAscensionLevelBonus,pyramidSummitBonus} from "../shared/pyramid-ascension.js";
import {gameDay,nextReset} from "../shared/reset-clock.js";
import {pyramidDailySeedLabel,pyramidClimbDate as climbDate} from "./pyramid-daily-label.js";
import {pyramidLegendaryStarter,pyramidRankedStarterProblem,PYRAMID_RELICS,PYRAMID_MASTERY_THRESHOLDS,pyramidContributionRanks} from "../shared/battle-pyramid.js";
import {PyramidDailyEntry,PyramidKitContents,hasPyramidDaily,pyramidDailyAvailable} from "./BattlePyramid";

const starterOrder=["Charmander","Squirtle","Bulbasaur"];
const rankOf=row=>Math.max(0,Math.min(10,Number(row?.rank)||0));
const ivOf=row=>Number.isFinite(row?.iv)?row.iv:11+2*rankOf(row);
const thresholds=PYRAMID_MASTERY_THRESHOLDS;
const clampProgress=(v,max)=>Math.min(100,Math.max(0,(Number(v)||0)*100/max));
const nextTier=(value,levels)=>levels.findIndex(n=>Number(value||0)<n);
const nextContribution=row=>pyramidContributionRanks(row).findIndex(earned=>!earned);
function nearestMilestone(row){
 const candidates=[];
 const runs=nextTier(row.runs,thresholds.runs),floor=nextTier(row.bestFloor,thresholds.bestFloor),contribution=nextContribution(row);
 if(runs>=0)candidates.push({label:"Complete "+thresholds.runs[runs]+" expeditions",detail:formatNumber(row.runs)+" / "+thresholds.runs[runs],progress:clampProgress(row.runs,thresholds.runs[runs])});
 if(floor>=0)candidates.push({label:"Clear Floor "+thresholds.bestFloor[floor],detail:formatNumber(row.bestFloor)+" / "+thresholds.bestFloor[floor],progress:clampProgress(row.bestFloor,thresholds.bestFloor[floor])});
 if(contribution>=0){
  const d=thresholds.damage[contribution],q=thresholds.supportMoves[contribution],damage=clampProgress(row.damage,d),support=clampProgress(row.supportMoves,q);
  candidates.push(damage>=support?{label:"Deal "+formatNumber(d)+" damage",detail:formatNumber(row.damage)+" / "+formatNumber(d),progress:damage}:{label:"Use "+formatNumber(q)+" support actions",detail:formatNumber(row.supportMoves)+" / "+formatNumber(q),progress:support});
 }
 return candidates.sort((a,b)=>b.progress-a.progress)[0];
}
const hasLoadout=row=>Array.isArray(row?.natures)&&Array.isArray(row?.abilities)&&Array.isArray(row?.memories);
const moveName=move=>catalog.moves[move]?.name||move;
const formatNumber=value=>Math.max(0,Number(value)||0).toLocaleString();
const statName={hp:"HP",atk:"Attack",def:"Defense",spa:"Sp. Attack",spd:"Sp. Defense",spe:"Speed"};
function memoryGate(row,species){
 const base=row.learnableBy?.find(m=>m.species===species);
 const floor=row.minFloor!=null?"Floor "+row.minFloor:null;
 const level=base?"Lv. "+Math.max(row.level||1,base.level):row.learnableBy?.length?"Eligible evolved form":row.level!=null?"Lv. "+row.level:null;
 return [level,floor].filter(Boolean).join(" + ")||"When eligible during the expedition";
}
// Shared dialog chrome for the Pyramid entry, mastery/loadout, journal and
// swap sheets. It follows the Builds modal's one close target and footer.
function PyramidDialogHeader({title,subtitle,children,onClose,closeLabel="Close",busy=false}){
 return <header className="catch-summary-heading pyramid-dialog-heading"><div className="pyramid-dialog-title"><h2>{title}</h2>{subtitle&&<small>{subtitle}</small>}</div>{children}<button type="button" className="icon-button" disabled={busy} onClick={onClose} aria-label={closeLabel}><Icon name="close"/></button></header>;
}
function StarterTechniques({row,choice={},onChange,onConfigure}){
 const techniques=row.starterTechniques||[],progress=row.starterTechniqueProgress,q=starterTechniqueRequirement,unlocked=!!progress?.unlocked,selected=techniques.find(m=>m.move===choice.starterMove&&m.unlocked),full=(row.startingMoves||[]).length>=4;
 if(!techniques.length)return null;
 const choose=move=>onChange({...choice,starterMove:move||null,starterReplace:null,...(choice.memoryMove===move?{memoryMove:null}:{})});
 return <section className="pyramid-starter-techniques pyramid-loadout-card" aria-label="Starter techniques"><header><strong>Starter techniques</strong><span data-unlocked={unlocked}>{unlocked?"Unlocked":"Locked"}</span></header>
 <small>Choose one early attack to know at Lv. 5 on future climbs.</small>
 {!unlocked&&<div className="pyramid-technique-progress"><small>Clear Floor {q.floor} · <b>{progress?.floor||0}/{q.floor}</b></small><small>Deal {q.damage} damage or use {q.support} support actions · <b>{progress?.damage||0}/{q.damage} damage · {progress?.support||0}/{q.support} support</b></small></div>}
 <div className="pyramid-technique-list">{techniques.map(m=><span key={m.move}><b>{m.name}</b><span className={"type "+m.type.toLowerCase()}>{m.type}</span><small>{m.power} PWR</small></span>)}</div>
 {unlocked&&onConfigure&&<button type="button" className="btn secondary" onClick={onConfigure}>Configure starting move</button>}
 {unlocked&&onChange&&<><label><strong>Starting move</strong><select value={selected?.move||""} aria-label="Starting move" onChange={event=>choose(event.target.value)}><option value="">Default moves</option>{techniques.filter(m=>m.unlocked).map(m=><option key={m.move} value={m.move}>{m.name}</option>)}</select></label>{selected&&full&&<label><strong>Replace move</strong><select aria-label="Replace starting move" value={choice.starterReplace||""} onChange={event=>onChange({...choice,starterReplace:event.target.value||null})}><option value="">Select a move</option>{row.startingMoves.map(m=><option key={m} value={m}>{moveName(m)}</option>)}</select></label>}</>}
 </section>;
}
function StarterLoadout({row,choice,onChange,onSaveMoves,busy,initialSlot=null}){
 const fullLoadout=!!row.startingLoadoutVersion&&!!onSaveMoves,entryMoves=fullLoadout?equippedStartingMoves(row,choice):[choice?.starterMove];
 const natures=row.natures||["Hardy"],allAbilities=row.abilities||[],abilities=allAbilities.filter(a=>a.available!==false),memories=row.memories||[],unlocked=memories.filter(m=>m.unlocked);
 const nature=choice?.nature&&natures.includes(choice.nature)?choice.nature:"Hardy",ability=abilities.find(a=>a.slot===choice?.abilitySlot)||abilities[0],memory=unlocked.find(m=>m.move===choice?.memoryMove&&!entryMoves.includes(m.move));
 const effect=natureEffect(nature);
 const update=(key,value)=>onChange({...choice,[key]:value});
 return <section className="pyramid-starter-loadout" aria-label="Starter loadout">
  
  {fullLoadout?<PyramidStartingLoadout row={row} choice={choice} busy={busy} onSaveMoves={onSaveMoves} initialSlot={initialSlot}/>:<StarterTechniques row={row} choice={choice} onChange={onChange}/>}
  <section className="pyramid-loadout-card pyramid-traits-card" aria-label="Starting traits"><header><strong>Traits</strong><small>Next climb</small></header><div className="pyramid-trait-grid">  <div className="pyramid-trait-field"><label><strong>Nature</strong><select aria-label="Starting nature" value={nature} onChange={event=>update("nature",event.target.value)}>{natures.map(n=><option key={n} value={n}>{n}</option>)}</select></label>
   <small>{effect?.plus&&effect?.minus?<><span className="pyramid-nature-up">↑ {statName[effect.plus]||effect.plus}</span> · <span className="pyramid-nature-down">↓ {statName[effect.minus]||effect.minus}</span></>:"Neutral nature"}</small>
   
  </div>
  <div className="pyramid-trait-field"><label><strong>Ability</strong><select aria-label="Starting ability" value={ability?.slot??0} onChange={event=>update("abilitySlot",Number(event.target.value))}>{abilities.length?abilities.map(a=><option key={a.slot} value={a.slot}>{a.name}</option>):<option value={0}>Default ability</option>}</select></label>{allAbilities.some(a=>a.available===false)&&<small>Some abilities require evolution.</small>}</div>
</div>  <div className="pyramid-trait-memory"><label><strong>Remembered move</strong><select aria-label="Remembered move" value={memory?.move||""} onChange={event=>update("memoryMove",event.target.value||null)}><option value="">None</option>{unlocked.filter(m=>!entryMoves.includes(m.move)).map(m=><option key={m.move} value={m.move}>{m.name||moveName(m.move)}</option>)}</select></label>
   {memory&&<><small className="pyramid-memory-gate">Offered later · {memoryGate(memory,row.species)}</small>{memory.learnableBy?.length>0&&<small>Learnable forms: {memory.learnableBy.map(v=>speciesLabel(v.species)+" (Lv. "+v.level+")").join(", ")}</small>}</>}
   
  </div>
</section>
  <details className="pyramid-trait-help"><summary>Trait &amp; move unlocks</summary><p>Use a Nature Mint or Ability Pill, then clear the next checkpoint. Starting moves unlock as this family reaches deeper floors, mastery ranks and contribution goals. Separately, acquired moves become remembered after successful use in five different battles and can be offered at their eligible level during future climbs.</p></details>
  <details className="pyramid-memory-disclosure"><summary><strong>Move memories</strong><small>{unlocked.length}/{memories.length} unlocked</small><Icon name="chevron" size={15}/></summary>
  {!memories.length?<p className="muted small">Use an acquired move in 5 battles to remember it.</p>:<div className="pyramid-memory-list">{memories.map(m=><div key={m.move} className="pyramid-memory-row"><div><strong>{m.name||moveName(m.move)}</strong><small>{m.unlocked?memoryGate(m,row.species):formatNumber(m.uses)+" / 5 battles"}</small>{!m.unlocked&&<div className="pyramid-mastery-track-meter"><i style={{width:Math.min(100,20*(Number(m.uses)||0))+"%"}}/></div>}</div><span data-unlocked={!!m.unlocked}>{m.unlocked?"Unlocked":"In progress"}</span></div>)}</div>}</details>
 </section>;
}
function CareerMastery({row}){
 const acts=row.acts||[];
 return <section className="pyramid-career-mastery" aria-label="Family expedition records">
  <h3>Family records</h3><div className="pyramid-career-grid">{[["Elite wins",row.eliteWins],["Champion wins",row.championWins],["Knockouts",row.knockouts],["Support moves",row.supportMoves]].map(([label,n])=><div key={label}><strong>{formatNumber(n)}</strong><small>{label}</small></div>)}</div>
  <h3>Act badges</h3><div className="pyramid-act-badges">{["I","II","III"].map((name,index)=><span key={name} data-earned={acts.includes(index+1)}><Icon name={acts.includes(index+1)?"check":"shield"} size={20}/>Act {name}</span>)}</div>
  <p className="muted small">Full clears · <strong>{formatNumber(row.fullClears)}</strong></p>
 </section>;
}
function RelicJournal({rows,kits=[],current,locked=false,milestones=[],dropCount=PYRAMID_RELICS.length}){
 const discovered=new Map(rows.map(row=>[row.id,row])),[section,setSection]=useState("relics");
 const unlockInfo=new Map(milestones.flatMap(m=>m.relics.map(r=>[r.id,{...r,requirement:m.label,progress:m.progress,goal:m.goal}])));
 const relics=[...PYRAMID_RELICS].sort((a,b)=>Number(discovered.has(b.id))-Number(discovered.has(a.id))||Number(unlockInfo.get(a.id)?.unlocked===false)-Number(unlockInfo.get(b.id)?.unlocked===false));
 return <section className="pyramid-relic-catalog pyramid-hub-journal" aria-label="Pyramid relic journal">
  <header className="pyramid-dashboard-heading"><Icon name="journal" size={21}/><h2>Relic Journal</h2><span>{rows.length} / {PYRAMID_RELICS.length} discovered</span></header>
  {current&&<div className="pyramid-mastery-tabs pyramid-journal-sections" role="tablist" aria-label="Pyramid journal sections">{[["relics","Relics"],["kit","Starter kit"]].map(([id,label])=><button type="button" key={id} role="tab" aria-selected={section===id} onClick={()=>setSection(id)}>{label}</button>)}</div>}
  {section==="kit"&&current?<KitDetails kits={kits} current={current} locked={locked}/>:<>
  <div className="pyramid-inline-journal-content">
  {milestones.length>0&&<section className="pyramid-relic-unlock-section" aria-label="Relic drop unlocks"><header><strong>Drop pool</strong><b>{dropCount}/{PYRAMID_RELICS.length}</b></header><small>Complete milestones to unlock future drops. Discover relics separately during climbs.</small><div className="pyramid-relic-milestone-list">{milestones.map(m=><details key={m.id} className="pyramid-relic-milestone" data-unlocked={m.relics.every(r=>r.unlocked)}><summary><span><Icon name={m.relics.every(r=>r.unlocked)?"check":"lock"} size={17}/><strong>{m.label}</strong></span><b>{m.progress}/{m.goal}</b></summary><div className="pyramid-relic-milestone-rewards">{m.relics.map(r=><span key={r.id}><ItemIcon id={r.icon} size={19}/>{r.label}<Icon name={r.unlocked?"check":"lock"} size={13}/></span>)}</div></details>)}</div></section>}
  <div className="pyramid-journal-list pyramid-journal-catalog-grid">{relics.map(relic=>{const owned=discovered.get(relic.id);const gate=unlockInfo.get(relic.id),isLocked=gate?.unlocked===false;return owned?<div key={relic.id} data-discovered="true" className="pyramid-rarity-card" data-rarity={pyramidRarityOf(owned?.rarity??relic.rarity)}><ItemIcon id={owned.icon} size={38}/><div><span className="pyramid-rarity-title"><strong>{owned.label}</strong><PyramidRarity value={owned?.rarity??relic.rarity}/></span><small>{owned.description}</small><span>{relic.category||"Relic"} · Discovered ×{formatNumber(owned.discoveries)}</span></div></div>:<div key={relic.id} data-discovered="false" data-drop-locked={isLocked} className="pyramid-rarity-card" data-rarity={pyramidRarityOf(relic.rarity)}><span className="pyramid-relic-silhouette" aria-hidden="true"><ItemIcon id={relic.icon} size={28}/></span><div><strong>{isLocked?relic.label:relic.category||"Relic"}</strong><PyramidRarity value={relic.rarity}/>{isLocked&&<small>Milestone locked</small>}</div><Icon name={isLocked?"lock":"info"} size={15}/></div>})}</div>
  </div></>}
 </section>;
}
function MilestoneTrack({label,value,levels,description}){
 const next=nextTier(value,levels),complete=next<0,target=complete?levels.at(-1):levels[next];
 return <section className="pyramid-mastery-track"><header><strong>{label}</strong><small>{complete?"Complete":formatNumber(value)+" / "+formatNumber(target)}</small></header>
 <div className="pyramid-mastery-track-meter"><i style={{width:clampProgress(value,target)+"%"}}/></div>
 <div className="pyramid-mastery-milestones">{levels.map(n=><span key={n} data-earned={Number(value||0)>=n}>{Number(value||0)>=n?"✓ ":""}{formatNumber(n)}</span>)}</div>
 {description&&<small>{description}</small>}</section>;
}
function ContributionTrack({row}){
 const earned=pyramidContributionRanks(row),next=earned.findIndex(x=>!x),complete=next<0,index=complete?earned.length-1:next,d=thresholds.damage[index],q=thresholds.supportMoves[index];
 return <section className="pyramid-mastery-track pyramid-contribution-track" aria-label="Combat contribution"><header><strong>Combat contribution</strong><small>{earned.filter(Boolean).length}/3 tiers</small></header>
 <div className="pyramid-contribution-meter"><span>Damage dealt</span><b>{formatNumber(row.damage)} / {formatNumber(d)}</b><div className="pyramid-mastery-track-meter"><i style={{width:clampProgress(row.damage,d)+"%"}}/></div></div>
 <div className="pyramid-contribution-meter"><span>Support actions</span><b>{formatNumber(row.supportMoves)} / {formatNumber(q)}</b><div className="pyramid-mastery-track-meter"><i style={{width:clampProgress(row.supportMoves,q)+"%"}}/></div></div>
 <div className="pyramid-contribution-tiers">{earned.map((yes,i)=><span key={i} data-earned={yes}>{yes?"✓ ":""}{formatNumber(thresholds.damage[i])} dmg <small>or</small> {thresholds.supportMoves[i]} support</span>)}</div>
 <small>Damage or support · each tier counts once</small></section>;
}
function MasteryDetail({row,onClose,choice,onChange,onSaveMoves,busy,initialTab="mastery"}){
 const rank=rankOf(row),iv=ivOf(row),expanded=hasLoadout(row),next=nearestMilestone(row);const [tab,setTab]=useState(expanded&&initialTab==="loadout"?"loadout":"mastery");const [moveTarget,setMoveTarget]=useState(null);const editLoadout=(slot=null)=>{setMoveTarget(typeof slot==="number"?slot:null);setTab("loadout");};
 return createPortal(<div className="catch-summary-backdrop pyramid-mastery-backdrop" onClick={e=>{if(e.target===e.currentTarget)onClose()}}>
  <section className="panel catch-summary pyramid-mastery-dialog pyramid-mastery-redesign" data-popup-layout="framed" role="dialog" aria-modal="true" aria-label={speciesLabel(row.species)+" Pyramid mastery"}>
   <PyramidDialogHeader title="Pyramid Mastery" closeLabel="Close mastery details" onClose={onClose} busy={busy}/>
   <div className="pyramid-mastery-hero"><Sprite species={row.species} size={62}/><div><h2>{speciesLabel(row.species)}</h2><strong>Rank {rank} / 10</strong></div><div className="pyramid-mastery-iv-pill"><strong>{iv}/31</strong><small>Starting IVs</small></div></div>
   <div className="pyramid-mastery-meter" aria-label={"Rank "+rank+" of 10"}>{Array.from({length:10},(_,i)=><i key={i} data-earned={i<rank}/>)}</div>
   {expanded&&<div className="pyramid-mastery-tabs" role="tablist" aria-label="Pyramid mastery sections"><button type="button" role="tab" aria-selected={tab==="mastery"} onClick={()=>setTab("mastery")}>Mastery</button><button type="button" role="tab" aria-selected={tab==="loadout"} onClick={()=>editLoadout()}>Loadout</button><button type="button" role="tab" aria-selected={tab==="records"} onClick={()=>setTab("records")}>Records</button></div>}
   <div className="pyramid-mastery-scroll">
   {tab==="loadout"?<StarterLoadout row={row} choice={choice} onChange={onChange} busy={busy} onSaveMoves={onSaveMoves} initialSlot={moveTarget}/>:tab==="records"?<CareerMastery row={row}/>:<>
   <section className="pyramid-next-rank" aria-label="Next mastery rank">{next&&rank<10?<><header><strong>Next rank</strong><span>+2 IVs</span></header><b>{next.label}</b><div><div className="pyramid-mastery-track-meter"><i style={{width:next.progress+"%"}}/></div><small>{next.detail}</small></div></>:<strong>Maximum mastery · Perfect starting IVs</strong>}</section>
   {row.startingLoadoutVersion&&onSaveMoves?<StartingMoveOverview row={row} choice={choice} onConfigure={editLoadout}/>:<StarterTechniques row={row} choice={choice} onConfigure={editLoadout}/>}
   <h3>Milestones</h3>
   <div className="pyramid-mastery-tracks"><MilestoneTrack label="Expeditions" value={row.runs} levels={thresholds.runs} description="Floor 3+ checkpoints"/><ContributionTrack row={row}/><MilestoneTrack label="Deepest floor" value={row.bestFloor} levels={thresholds.bestFloor} /></div>
</>}
   </div><div className="pyramid-dialog-footer"><button type="button" className="btn primary" onClick={onClose} disabled={busy}>Done</button></div>
  </section>
 </div>,document.body);
}
function EntryCard({row,index=-1,disabled,toggle,inspect,configured}){
 const selected=index>=0,name=speciesLabel(row.species),types=speciesData(row.species)?.types||[];
 if(!toggle)return <article className="ct-build-pick pyramid-collection-mon pyramid-build-card pyramid-browse-card" style={{"--tint":buildTintOf({species:row.species})}} data-selected="false">
  <button type="button" className="pyramid-collection-select" aria-label={"Inspect "+name} onClick={inspect}><Sprite species={row.species} size={42}/><span className="pyramid-build-copy"><strong title={name}>{row.nickname||name}</strong>{types.length>0&&<span className="ct-types pyramid-card-types" aria-label={types.join(" and ")+" type"}>{types.map(type=><span key={type} className={`type ${type.toLowerCase()}`}>{type}</span>)}</span>}<small className="pyramid-browse-rank">Rank {rankOf(row)}{configured&&<i className="pyramid-loadout-dot" title="Starter loadout selected"/>}</small></span><Icon name="chevron" size={16}/></button>
 </article>;
 return <article className="ct-build-pick pyramid-collection-mon pyramid-build-card" style={{"--tint":buildTintOf({species:row.species})}} data-selected={selected}>
  <button type="button" className="pyramid-collection-select" aria-label={toggle?(selected?"Remove ":"Select ")+name+" from Pyramid team":"Inspect "+name} aria-pressed={toggle?selected:undefined} disabled={disabled} onClick={toggle||inspect}>
   <Sprite species={row.species} size={37}/><span className="pyramid-build-copy"><strong title={name}>{row.nickname||name}</strong>{types.length?<span className="ct-types pyramid-card-types" aria-label={types.join(" and ")+" type"}>{types.map(type=><span key={type} className={`type ${type.toLowerCase()}`}>{type}</span>)}</span>:<small>Lv. 5</small>}</span>{selected&&<span className="team-picked-order pyramid-collection-order" aria-hidden="true">{index+1}</span>}
  </button>
  <button type="button" className="pyramid-collection-rank" onClick={inspect} aria-label={"View "+name+" mastery, Rank "+rankOf(row)+", "+ivOf(row)+" IVs"}><span>Rank {rankOf(row)}{configured&&<i className="pyramid-loadout-dot" title="Starter loadout selected"/>}</span><Icon name="chevron" size={17}/></button>
 </article>;
}
const collectionSupported=pyramid=>pyramid?.collectionVersion===1&&Array.isArray(pyramid.collection)&&hasPyramidDaily(pyramid);
function savedStarterTeam(pyramid){
 const names=pyramid?.lastStarterTeam?.species;
 return Array.isArray(names)&&names.length===3&&new Set(names).size===3&&names.every(name=>pyramid.collection?.some(row=>row.species===name))?names:null;
}
function defaultStarterTeam(pyramid){
 return savedStarterTeam(pyramid)||starterOrder.filter(name=>pyramid?.collection?.some(row=>row.species===name));
}
function usePyramidRoster(pyramid){
 const supported=collectionSupported(pyramid),preferred=defaultStarterTeam(pyramid);
 return useMemo(()=>supported?[...pyramid.collection].sort((a,b)=>{const x=preferred.indexOf(a.species),y=preferred.indexOf(b.species);return (x<0?3:x)-(y<0?3:y)||speciesLabel(a.species).localeCompare(speciesLabel(b.species));}):[],[supported,pyramid?.collection,preferred.join("|")]);
}
function isConfigured(choices,row){const c=choices[row.species];return !!(row.startingLoadout?.length||row.legacyStartingLoadout?.length||c&&(c.nature&&c.nature!=="Hardy"||c.abilitySlot>0||c.memoryMove||c.starterMove));}
function PyramidCollection({roster,choices,names=[],toggle,inspect,busy=false,showHeading=true,inline=false}){
 const [query,setQuery]=useState(""),[type,setType]=useState(""),[rank,setRank]=useState(""),[limit,setLimit]=useState(6);
 const browse=!toggle;
 const types=useMemo(()=>[...new Set(roster.flatMap(row=>speciesData(row.species)?.types||[]))].sort(),[roster]);
 const ranks=useMemo(()=>[...new Set(roster.map(rankOf))].sort((a,b)=>a-b),[roster]);
 const normalize=v=>String(v??"").normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase();
 const terms=normalize(query).trim().split(/\s+/).filter(Boolean);
 const active=!!terms.length||!!type||!!rank;
 const filtered=roster.filter(row=>{
  const identity=speciesLabel(row.species)+" "+(row.nickname||"");
  return (browse?terms.every(term=>normalize(identity).includes(term)):identity.toLowerCase().includes(query.trim().toLowerCase()))&&(!type||(speciesData(row.species)?.types||[]).includes(type))&&(!browse||rank===""||rankOf(row)===Number(rank));
 });
 const reset=()=>{setQuery("");setType("");setRank("");setLimit(6);};
 return <section className="pyramid-roster" aria-label="Pyramid collection">
  {showHeading&&<header><div><h3>Collection</h3><small>{roster.length} unlocked</small></div></header>}
  {browse?<div className="pyramid-browse-filters" aria-label="Collection filters">
   <label className="pyramid-roster-search"><Icon name="search" size={18}/><input type="search" value={query} onChange={e=>{setQuery(e.target.value);setLimit(6)}} placeholder="Search Pokémon" aria-label="Search Pyramid collection"/></label>
   <div className="pyramid-browse-filter-row">
    <AppSelect hideLabel label="Filter Pyramid collection by type" value={type} onChange={e=>setType(e.target.value)}><option value="">All types</option>{types.map(t=><option key={t} value={t}>{t}</option>)}</AppSelect>
    <AppSelect hideLabel label="Filter Pyramid collection by rank" value={rank} onChange={e=>setRank(e.target.value)}><option value="">All ranks</option>{ranks.map(r=><option key={r} value={String(r)}>Rank {r}</option>)}</AppSelect>
   </div>
   {active&&<div className="pyramid-browse-filter-summary"><small role="status">{filtered.length} of {roster.length} Pokémon</small><button type="button" className="btn secondary" onClick={reset}>Reset filters</button></div>}
  </div>:roster.length>3&&<div className="pyramid-roster-filters"><label className="pyramid-roster-search"><Icon name="search" size={18}/><input type="search" value={query} onChange={e=>{setQuery(e.target.value);setLimit(6)}} placeholder="Search Pokémon" aria-label="Search Pyramid collection"/></label><select aria-label="Filter Pyramid collection by type" value={type} onChange={e=>{setType(e.target.value);setLimit(6)}}><option value="">All types</option>{types.map(t=><option key={t} value={t}>{t}</option>)}</select></div>}
  <div className="pyramid-roster-scroll" aria-label="Scrollable Pyramid roster"><div className="pyramid-roster-grid" data-small={roster.length<=3}>{(inline?filtered.slice(0,limit):filtered).map(row=><EntryCard key={row.species} row={row} index={names.indexOf(row.species)} disabled={busy} toggle={toggle?()=>toggle(row.species):undefined} inspect={()=>inspect(row.species)} configured={isConfigured(choices,row)}/>)}</div>{!filtered.length&&<p className="muted small pyramid-browse-empty">No unlocked Pokémon match.</p>}</div>
  {inline&&filtered.length>limit&&<button type="button" className="btn secondary pyramid-inline-more" onClick={()=>setLimit(n=>n+12)}>Show more Pokémon · {limit}/{filtered.length}</button>}
 </section>;
}
const guideSections=[
 ["clock","Daily BP runs","One solo climb and one Doubles climb per player each day cost 1 ticket each and can earn BP within the same daily cap. Repeated climbs are free. Both daily seeds reset at midnight Central time."],
 ["collection","Choose three starters","Pick 3 from your Pyramid Collection at Lv. 5. At most one legendary or mythical on BP-eligible climbs."],
 ["explore","Climb 30 floors","Choose a connected path, one boon per Act and one of three battle rewards. Champions wait on floors 10, 20 and 30."],
 ["bag","Supplies & relics","Your starter kit upgrades automatically with permanent progress. Use run money and catch defeated wild Pokémon before rewards. Relic discoveries are permanent; supplies, boons and relic effects reset each climb."],
 ["star","Build permanent mastery","Catches unlock base forms. Mastery earns starting IVs, traits and move memories. Your normal Collection and Bag are unchanged."],
 ["shield","Bank BP & resume","Checkpoint BP is safe; defeat or abandonment forfeits unbanked BP. Pause and resume the same climb, even after midnight."]
];
const expeditionGuideSections=[
 guideSections[0],
 ["star","Relic rewards","Elite victories offer two relics, Champion victories offer three, and every Mystery Event has a small chance to offer relics. Choose one; relics last for this climb, and discoveries stay in your Journal."],
 ["collection","Six Pokémon, three battlers","Start with three Lv. 5 Pokémon from your Pyramid Collection. Catch up to three more during the climb. Choose three living battlers before combat; reserves usually earn half EXP but no battle mastery."],
 guideSections[2],
 ["bag","Recruit and compare","Caught Pokémon join at your team's level with full HP and PP, useful legal moves, and a permanent base-family unlock. Compare them to your roster before adding or replacing."],
 ["shield","Fainting matters","All three active battlers fainting ends the climb, even with reserves. Revivals are very rare and only work between battles."],
 ["home","Day Care","Optional Day Care rooms let you train a living reserve, teach one legal move or restore one living Pokémon's HP and PP. Choose one service each visit."],
 ["star","Build permanent mastery","Active battlers earn mastery and new starting moves. Your regular Collection, money and Bag remain separate. Relic discoveries and starter kit upgrades persist."],
 guideSections[5]
];
function PyramidGuide({first,onClose,onContinue,expedition=false,separateDaily=false}){
 return createPortal(<div className="catch-summary-backdrop pyramid-mastery-backdrop" data-pyramid-entry-flow="true" onClick={e=>{if(e.target===e.currentTarget)onClose()}}><section className="panel catch-summary pyramid-mastery-dialog pyramid-climb-guide" data-popup-layout="framed" data-refreshed-arrival="local" role="dialog" aria-modal="true" aria-label="How to climb the Pyramid">
  <PyramidDialogHeader title="How to climb" subtitle={first?"Your first climb":"Battle Pyramid"} onClose={onClose} closeLabel="Close climb guide"/>
  <div className="pyramid-mastery-scroll pyramid-guide-scroll">{(expedition?expeditionGuideSections:guideSections).map(([icon,title,copy])=>!separateDaily&&icon==="clock"?[icon,"One BP run per day","The first valid climb each day costs 1 ticket and can earn BP and Season credit. Further climbs are free. The shared map resets at midnight Central time."]:[icon,title,copy]).map(([icon,title,copy])=><div className="pyramid-guide-row" key={title}><span className="pyramid-guide-icon"><Icon name={icon} size={22}/></span><div><strong>{title}</strong><p>{copy}</p></div></div>)}</div>
  <div className="pyramid-dialog-footer"><button className="btn primary" type="button" onClick={onContinue}>{first?"Choose team":"Done"}</button></div>
 </section></div>,document.body);
}
function LastClimb({last}){
 if(!last)return null;
 const date=climbDate(last.entryDay)||climbDate(Number.isFinite(last.at)?gameDay(last.at):null);
 const cleared=Math.max(0,Math.min(30,Number(last.cleared)||0)),summit=cleared===30;
 return <section className="pyramid-last-climb" aria-label="Last climb"><div><small>Last climb{date?" · "+date:""}{last.ascensionVersion===1?" · A"+last.ascension:""}</small><strong>{summit?"Summit conquered":cleared===0?"No floors cleared":cleared+" floor"+(cleared===1?"":"s")+" cleared"}</strong></div>{last.rewardEligible!==false&&<span>{(Number(last.bankedBP)||0)+" BP secured"}</span>}</section>;
}
function KitDetails({kits,current,locked}){
 return <div className="pyramid-mastery-scroll pyramid-kit-list pyramid-journal-kit" aria-label="Starter kit details"><div className="pyramid-kit-current"><strong>{current.label} · {locked?"Locked for this climb":"Current starter kit"}</strong></div><p className="muted small">Complete every milestone and previous tier to upgrade permanently. Your highest tier is provided automatically on the next climb.</p>
   {kits.map(k=><section className="pyramid-kit-option" data-unlocked={k.unlocked} key={k.id} data-current={current.id===k.id}>
    <div className="pyramid-kit-option-heading"><span className="pyramid-kit-icon"><Icon name={k.tier===1?"bag":k.tier===4?"star":"up"} size={24}/></span><span><strong>{k.label}{current.id===k.id?" · Current":""}</strong><small>{k.description}</small></span>{!k.unlocked?<Icon name="lock" size={19}/>:<Icon name="check" size={20}/>}</div>
    <PyramidKitContents supplies={k.supplies} showNames/>
    {!k.unlocked&&<div className="pyramid-upgrade-requirements">{k.requirements.map(req=><div key={req.kind} className="pyramid-kit-lock-progress" data-met={req.met}><span>{req.met?"✓ ":""}{req.label}</span><b>{req.progress}/{req.goal}</b><div className="pyramid-mastery-track-meter" aria-label={"Unlock progress "+req.progress+" of "+req.goal}><i style={{width:clampProgress(req.progress,req.goal)+"%"}}/></div></div>)}{kits.find(prev=>prev.tier===k.tier-1&&!prev.unlocked)&&<small className="muted">Requires previous tier.</small>}</div>}
   </section>)}
  </div>;
}
function FeaturedTeam({rows,inspect,lastUsed,choices}){
 return <div className="pyramid-featured-team" aria-label={lastUsed?"Last used team":"Starter team"}>
 <div className="pyramid-featured-team-label"><span><Icon name="battle" size={15}/>{lastUsed?"Last used team":"Starter team"}</span><small>Tap to edit build</small></div>
 <div className="pyramid-featured-team-grid">{rows.map((row,index)=><button type="button" key={row.species} aria-label={"Inspect "+speciesLabel(row.species)} onClick={()=>inspect(row.species)}><Sprite species={row.species} size={40}/><span className="pyramid-featured-identity"><strong title={speciesLabel(row.species)}>{row.nickname||speciesLabel(row.species)}</strong><span className="ct-types">{(speciesData(row.species)?.types||[]).map(t=><span key={t} className={"type "+t.toLowerCase()}>{t}</span>)}</span></span><span className="pyramid-featured-rank"><span className="pyramid-featured-order" data-lead={index===0}>{index===0?"Lead":"#"+(index+1)}</span><small>Rank {rankOf(row)}{isConfigured(choices,row)&&" · ✦"}</small></span></button>)}</div>
 </div>;
}
export function PyramidHub({pyramid,account,busy,onBack,onStart,onResume,onSaveMoves,fromSeason=false,coopApi=null,initialCoop=false}){
 const roster=usePyramidRoster(pyramid),supported=collectionSupported(pyramid),[screen,setScreen]=useState(initialCoop&&coopApi?"coop":"overview"),[detail,setDetail]=useState(null),[choices,setChoices]=useState(()=>pyramid?.lastStarterTeam?.choices||{}),[guideRead,setGuideRead]=useState(()=>frontierGuideSeen("pyramid",account));
 const row=roster.find(r=>r.species===detail),run=pyramid?.run;
 const expedition=run?run.expeditionVersion===1:account?.pyramidExpeditionVersion===1;
 const rows=(expedition?pyramid?.expeditionRelicJournal:null)||pyramid?.relicJournal||[];
 const kits=pyramid?.starterKitVersion===2?(expedition?pyramid.expeditionStarterKits:null)||pyramid.starterKits||[]:[];
 const selectedKit=run?kits.find(k=>k.id===(run.starterKit||"tier1"))||kits[0]:pyramid?.starterKitVersion===2?(expedition?pyramid.expeditionStarterKit:null)||pyramid.starterKit:null;
 // Prefer the server's civil day; only advance locally once its published
 // reset boundary has passed. Update while the hub stays open, including
 // after an app foreground/visibility change. No RNG is read or altered.
 const [clockDay,setClockDay]=useState(()=>gameDay());
 useEffect(()=>{
  let timer;const refresh=()=>{clearTimeout(timer);setClockDay(gameDay());timer=setTimeout(refresh,Math.max(25,nextReset()-Date.now()+25));};
  refresh();document.addEventListener("visibilitychange",refresh);window.addEventListener("focus",refresh);
  return ()=>{clearTimeout(timer);document.removeEventListener("visibilitychange",refresh);window.removeEventListener("focus",refresh);};
 },[]);
 const serverDay=pyramid?.dailyEntry?.day,serverReset=pyramid?.dailyEntry?.resetAt;
 const dailyDay=serverDay&&(!Number.isFinite(serverReset)||Date.now()<serverReset||clockDay<=serverDay)?serverDay:clockDay;
 const seedLabel=pyramidDailySeedLabel(dailyDay);
 const date=climbDate(run?.entryDay)||climbDate(dailyDay),lastUsed=!!savedStarterTeam(pyramid);
 const firstClimb=supported&&!run&&!guideRead;
 const ascensionSupported=pyramid?.ascensionVersion===PYRAMID_ASCENSION_VERSION;
 const featuredAscension=pyramidTrioAscension(pyramid?.ascensions,roster.slice(0,3).map(row=>row.species));
 const overview=()=>setScreen("overview");
 const saveMoves=onSaveMoves&& (async(species,moves,revision)=>{const result=await onSaveMoves(species,moves,revision);if(result?.ok)setChoices(old=>{const c={...old[species]};delete c.starterMove;delete c.starterReplace;if(moves.includes(c.memoryMove))delete c.memoryMove;return {...old,[species]:c};});return result;});
 const begin=()=>{if(run)return onResume();setScreen(firstClimb?"first":"picker");};
 if(screen==="coop"&&coopApi)return <PyramidCoopPreview api={coopApi} me={account.name} account={account} pyramid={pyramid} onClose={overview} onSaveMoves={saveMoves}/>;
 if(screen==="picker")return <PyramidEntryPicker pyramid={pyramid} busy={busy} selectedKit={selectedKit} choices={choices} setChoices={setChoices} onSaveMoves={saveMoves} onClose={overview} onConfirm={async(species,starterChoices,ascension)=>{const result=await onStart(species,starterChoices,ascension);if(result?.ok)overview();return result;}}/>;
 if(screen==="first"||screen==="manual")return <PyramidGuide expedition={expedition} separateDaily={pyramid?.dailyModesVersion===1} first={screen==="first"} onClose={overview} onContinue={()=>{readFrontierGuide("pyramid",account);setGuideRead(true);setScreen(screen==="first"?"picker":"overview")}}/>;
 if(screen==="collection")return createPortal(<div className="catch-summary-backdrop pyramid-mastery-backdrop" data-pyramid-entry-flow="true" onClick={e=>{if(e.target===e.currentTarget)overview()}}><section className="panel catch-summary pyramid-mastery-dialog pyramid-entry-redesign pyramid-browse-popup" data-popup-layout="framed" data-refreshed-arrival="local" data-large={roster.length>3} role="dialog" aria-modal="true" aria-label="Browse Pyramid Collection">
  <PyramidDialogHeader title="Pyramid Collection" subtitle={roster.length+" unlocked"} onClose={overview} closeLabel="Close Pyramid Collection"/>
  <PyramidCollection roster={roster} choices={choices} inspect={setDetail} showHeading={false}/>
  <div className="pyramid-dialog-footer"><button type="button" className="btn primary" onClick={overview}>Done</button></div>
  {row&&<MasteryDetail row={row} busy={busy} onSaveMoves={saveMoves} choice={choices[row.species]||{}} onChange={choice=>setChoices(old=>({...old,[row.species]:choice}))} onClose={()=>setDetail(null)}/>}
 </section></div>,document.body);
 if(screen==="journal")return createPortal(<div className="catch-summary-backdrop pyramid-mastery-backdrop" data-pyramid-entry-flow="true" onClick={e=>{if(e.target===e.currentTarget)overview()}}><section className="panel catch-summary pyramid-mastery-dialog pyramid-journal-popup" data-popup-layout="framed" data-refreshed-arrival="local" role="dialog" aria-modal="true" aria-label="Relic Journal">
  <PyramidDialogHeader title="Relic Journal" subtitle={rows.length+" / "+PYRAMID_RELICS.length+" discovered"} onClose={overview} closeLabel="Close relic journal"/>
  <div className="pyramid-mastery-scroll"><RelicJournal rows={rows} kits={kits} current={selectedKit} locked={!!run} milestones={pyramid.relicMilestones} dropCount={pyramid.relicDropCount}/></div>
  <div className="pyramid-dialog-footer"><button className="btn primary" onClick={overview}>Done</button></div>
 </section></div>,document.body);
 return createPortal(<div className="catch-summary-backdrop pyramid-mastery-backdrop" data-pyramid-entry-flow="true" onClick={e=>{if(e.target===e.currentTarget&&!busy)onBack()}}><section className="panel catch-summary pyramid-mastery-dialog pyramid-hub-popup" data-popup-layout="framed" data-refreshed-arrival="local" role="dialog" aria-modal="true" aria-label="Battle Pyramid hub">
  <PyramidDialogHeader title="Battle Pyramid" busy={busy} onClose={onBack} closeLabel={fromSeason?"Back to Frontier Seasons":"Back to Battle Frontier"}><button className="icon-button pyramid-guide-button" type="button" aria-label="How to climb the Pyramid" onClick={()=>setScreen("manual")}><Icon name="info" size={22}/></button></PyramidDialogHeader>
  <div className="pyramid-mastery-scroll pyramid-hub-popup-content">
   <div className="pyramid-atlas-entry-head">{run?<div><small>{"SAVED CLIMB · "+date}</small><h2><Icon name="stairs" size={18} data-floor-glyph="true" className="pyramid-floor-title-glyph"/>Floor {run.floor}</h2></div>:<div className="pyramid-daily-date"><h2>{!supported?"Update needed":date}</h2><small>{seedLabel}</small></div>}{supported&&!run&&<PyramidDailyEntry pyramid={pyramid} compact showCap/>}{run&&typeof run.rewardEligible==="boolean"&&<span className="pyramid-entry-bp" data-eligible={run.rewardEligible}>{"Resume"}</span>}</div>
   {!supported&&!run&&<p className="muted small">Update the game server to start a new climb.</p>}
   {supported&&<>
    <button type="button" className="btn secondary pyramid-hub-collection-action" aria-label="Pyramid Collection" onClick={()=>setScreen("collection")}>
     <span className="pyramid-collection-action-icon"><Icon name="collection" size={22}/></span>
     <span className="pyramid-collection-action-copy"><strong>Pyramid Collection</strong></span>
     <span className="pyramid-collection-action-count"><b>{roster.length}</b><small>unlocked</small></span><Icon name="chevron" size={17}/>
    </button>
    <section className="pyramid-popup-team" aria-label="Pyramid starter preview"><FeaturedTeam rows={roster.slice(0,3)} inspect={setDetail} lastUsed={lastUsed} choices={choices}/></section>
    {ascensionSupported&&<section className="pyramid-ascension-hub" aria-label="Trio ascension progress"><div className="pyramid-ascension-hub-heading"><strong>Ascension</strong><span className="pyramid-ascension-hub-rank" aria-label={run?"Ascension "+pyramidAscensionRank(run.ascension)+" active":"Ascension "+featuredAscension.unlocked+" unlocked"}>A{run?pyramidAscensionRank(run.ascension):featuredAscension.unlocked} {run?"· Active":featuredAscension.unlocked===0?"· Normal":"· Unlocked"}</span></div><small>{run?"Difficulty locked for this climb":featuredAscension.highest===null?"Reach the summit with this trio to unlock A1.":featuredAscension.highest===MAX_PYRAMID_ASCENSION?"All ascensions cleared.":"Highest cleared A"+featuredAscension.highest+" · Choose difficulty in Select Team"}</small></section>}
    <div className="pyramid-hub-secondary">
     {selectedKit&&<div className="panel pyramid-atlas-kit" aria-label="Free starter supplies"><div><Icon name="bag" size={19}/><strong>Starter kit</strong><small>{selectedKit.label}</small></div><PyramidKitContents supplies={selectedKit.supplies}/></div>}
     <button type="button" className="btn secondary pyramid-journal-link" onClick={()=>setScreen("journal")}><Icon name="journal" size={19}/><strong>Relic Journal</strong><small className="pyramid-journal-count">{rows.length}/{PYRAMID_RELICS.length}</small><Icon name="chevron" size={16}/></button>
    </div>
    {!run&&<LastClimb last={pyramid?.lastRun}/>}
    {coopApi&&!fromSeason&&<button type="button" className="btn secondary pyramid-hub-coop-action" onClick={()=>setScreen("coop")}><Icon name="friends" size={18}/> {account?.pyramidCoopStatus?.incoming?"Co-op invitation":account?.pyramidCoopStatus?"Resume Doubles co-op":"Doubles co-op"}</button>}
   </>}
  </div>
  <div className="pyramid-dialog-footer"><button type="button" className="btn primary pyramid-atlas-start" disabled={busy||!supported&&!run} onClick={begin}>{run?"Resume Climb":supported?"Select Team":"Update needed"}<Icon name="chevron" size={18}/></button></div>
  {row&&<MasteryDetail row={row} initialTab="loadout" busy={busy} onSaveMoves={saveMoves} choice={choices[row.species]||{}} onChange={choice=>setChoices(old=>({...old,[row.species]:choice}))} onClose={()=>setDetail(null)}/>}
 </section></div>,document.body);
}
// The selected cards are their own drag targets: moving a card only changes the
// order of the current draft. The separate X is the only removal action here.
function SelectedPyramidTeam({chosen,onOrder,onRemove,busy}){
 const list=useRef(null),pointer=useRef(null),suppressClick=useRef(false);
 const [drag,setDrag]=useState(null),[armed,setArmed]=useState(null),[status,setStatus]=useState("");
 const ids=chosen.map(row=>row.species),signature=JSON.stringify(ids),blocked=busy||ids.length<2;
 const targetAt=(x,y)=>{
  const slots=list.current?.querySelectorAll("[data-team-index]")||[];
  for(const el of slots){const b=el.getBoundingClientRect();if(x>=b.left&&x<=b.right&&y>=b.top&&y<=b.bottom)return Number(el.dataset.teamIndex);}
  return null;
 };
 const apply=(from,to,swap=false)=>{
  if(blocked||to==null||from===to)return;
  onOrder((swap?swapRosterSlots:moveRosterSlot)(ids,from,to));
  setStatus(speciesLabel(ids[from])+" moved to slot "+(to+1)+".");
  setArmed(null);
 };
 const clear=()=>{pointer.current=null;setDrag(null);};
 const down=(e,index)=>{
  if(blocked||pointer.current||(e.pointerType==="mouse"&&e.button!==0))return;
  suppressClick.current=false;pointer.current={id:e.pointerId,index,x:e.clientX,y:e.clientY,moved:false,signature};
  try{e.currentTarget.setPointerCapture(e.pointerId);}catch{}
 };
 const move=e=>{
  const p=pointer.current;if(!p||p.id!==e.pointerId||blocked)return;
  const dx=e.clientX-p.x,dy=e.clientY-p.y;
  if(!p.moved&&Math.hypot(dx,dy)<6)return;
  p.moved=true;setArmed(null);setDrag({from:p.index,to:targetAt(e.clientX,e.clientY),dx,dy});
 };
 const finish=(e,cancel=false)=>{
  const p=pointer.current;if(!p||p.id!==e.pointerId)return;
  clear();
  try{if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);}catch{}
  if(p.moved){suppressClick.current=true;if(!cancel&&p.signature===signature)apply(p.index,targetAt(e.clientX,e.clientY));}
 };
 const click=index=>{
  if(suppressClick.current){suppressClick.current=false;return;}
  if(blocked)return;
  if(armed===null){setArmed(ids[index]);setStatus("Choose another card to swap.");return;}
  const from=ids.indexOf(armed);
  if(from===index||from<0){setArmed(null);return;}
  apply(from,index,true);
 };
 return <div className="pyramid-direct-team" ref={list} aria-label="Selected Pokémon order">
  {Array.from({length:3},(_,i)=>{const row=chosen[i];return row?<div key={row.species} className="pyramid-collection-slot pyramid-direct-slot" data-team-index={i} data-dragged={drag?.from===i} data-drop={drag?.to===i&&drag?.from!==i} data-armed={armed===row.species}>
   <button type="button" className="pyramid-drag-card" disabled={busy} aria-label={"Move "+speciesLabel(row.species)+", "+(i===0?"Lead":"Slot "+(i+1))} aria-pressed={armed===row.species} title="Drag to reorder or tap two cards to swap" onPointerDown={e=>down(e,i)} onPointerMove={move} onPointerUp={e=>finish(e)} onPointerCancel={e=>finish(e,true)} onLostPointerCapture={e=>finish(e,true)} onClick={()=>click(i)} onKeyDown={e=>{if(e.key==="Escape"){setArmed(null);return;}if(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key)){e.preventDefault();const to=i+(["ArrowLeft","ArrowUp"].includes(e.key)?-1:1);if(to>=0&&to<ids.length)apply(i,to);}}} style={drag?.from===i?{transform:"translate("+drag.dx+"px,"+drag.dy+"px) scale(1.04)"}:undefined}>
    <Sprite species={row.species} size={34}/><span className="pyramid-selected-name">{speciesLabel(row.species)}</span><small>{i===0?"Lead":i+1}</small>
   </button><button type="button" className="pyramid-selected-remove" aria-label={"Remove "+speciesLabel(row.species)+" from selected team"} disabled={busy} onClick={()=>{setArmed(null);onRemove(row.species)}}><Icon name="close" size={13}/></button>
  </div>:<div key={"empty-"+i} className="pyramid-collection-slot empty"><Icon name="plus" size={18}/><small>Slot {i+1}</small></div>})}
  <span className="sr-only" role="status">{status}</span>
 </div>;
}
export default function PyramidEntryPicker({pyramid,busy,onClose,onConfirm,selectedKit,choices:controlledChoices,setChoices:controlledSetChoices,onSaveMoves}){
 const supported=collectionSupported(pyramid);
 const [picked,setPicked]=useState(()=>supported?defaultStarterTeam(pyramid):[]),[detail,setDetail]=useState(null),[startError,setStartError]=useState(""),[localChoices,setLocalChoices]=useState(()=>pyramid?.lastStarterTeam?.choices||{}),[replaceWith,setReplaceWith]=useState(null);
 const choices=controlledChoices||localChoices,setChoices=controlledSetChoices||setLocalChoices;
 const roster=usePyramidRoster(pyramid),byName=useMemo(()=>new Map(roster.map(row=>[row.species,row])),[roster]);
 const chosen=picked.map(id=>byName.get(id)).filter(Boolean),names=chosen.map(row=>row.species),daily=pyramidDailyAvailable(pyramid),legendaryCount=chosen.filter(pyramidLegendaryStarter).length;
 const ascensionSupported=pyramid?.ascensionVersion===PYRAMID_ASCENSION_VERSION;
 const trio=pyramidTrioAscension(pyramid?.ascensions,names);
 const [ascensionChoice,setAscensionChoice]=useState({key:null,rank:0});
 const [ascensionInfo,setAscensionInfo]=useState(false);
 const [ascensionExpanded,setAscensionExpanded]=useState(false);
 useEffect(()=>setAscensionChoice(old=>old.key===trio.key?old:{key:trio.key,rank:0}),[trio.key]);
 const ascension=ascensionChoice.key===trio.key&&ascensionChoice.rank<=trio.unlocked?ascensionChoice.rank:0;
 const unfinished=chosen.find(row=>!row.startingLoadout&&!row.legacyStartingLoadout&&choices[row.species]?.starterMove&&row.startingMoves?.length>=4&&!row.startingMoves.includes(choices[row.species]?.starterReplace));
 const problem=(daily?pyramidRankedStarterProblem(chosen):null)||(unfinished?"Choose a move to replace in "+speciesLabel(unfinished.species)+"’s mastery loadout.":null),limit=3,affordable=pyramid.canAffordEntry!==false,canStart=supported&&chosen.length===limit&&!problem&&affordable;
 const toggle=id=>{if(names.includes(id)){setPicked(now=>now.filter(v=>v!==id));return;}if(names.length>=limit){setReplaceWith(id);return;}setPicked(now=>[...now,id]);};
 const currentDetail=byName.get(detail);
 const configured=row=>isConfigured(choices,row);
 const starterChoices=Object.fromEntries(chosen.filter(configured).map(row=>{
   const c=choices[row.species]||{},out={};
   if(c.nature&&c.nature!=="Hardy"&&row.natures?.includes(c.nature))out.nature=c.nature;
   if(c.abilitySlot>0&&row.abilities?.some(a=>a.slot===c.abilitySlot&&a.available!==false))out.abilitySlot=c.abilitySlot;
   if(c.memoryMove&&row.memories?.some(m=>m.move===c.memoryMove&&m.unlocked)&&c.memoryMove!==c.starterMove&&!row.startingLoadout?.includes(c.memoryMove)&&!row.legacyStartingLoadout?.includes(c.memoryMove))out.memoryMove=c.memoryMove;
   if(!row.startingLoadout&&!row.legacyStartingLoadout&&c.starterMove&&row.starterTechniques?.some(m=>m.move===c.starterMove&&m.unlocked)){out.starterMove=c.starterMove;if(row.startingMoves?.length>=4&&row.startingMoves.includes(c.starterReplace))out.starterReplace=c.starterReplace;}
   return [row.species,out];
 }).filter(([,c])=>Object.keys(c).length));
 return createPortal(<div className="catch-summary-backdrop pyramid-entry-backdrop" data-pyramid-entry-flow="true" onClick={e=>{if(e.target===e.currentTarget&&!busy)onClose()}}>
  <section className={"panel catch-summary battle-setup tower-setup frontier-team-picker pyramid-collection-picker pyramid-entry-redesign"+(!supported?" pyramid-entry-unsupported":"")} data-popup-layout="framed" data-refreshed-arrival="local" data-large={roster.length>3} role="dialog" aria-modal="true" aria-label="Enter the Battle Pyramid">
   <PyramidDialogHeader title="Select team" subtitle={selectedKit?"Lv. 5 · "+selectedKit.label+" kit":"Lv. 5 starters"} busy={busy} onClose={onClose}>{supported&&<PyramidDailyEntry pyramid={pyramid} compact showTimer={false}/>}</PyramidDialogHeader>
   {!supported?<><div className="tower-setup-scroll"><h2>Update needed</h2><p>The updated Pyramid collection requires the latest game server. Your saved expeditions can still be resumed.</p></div><div className="tower-setup-footer"><button type="button" className="btn primary" onClick={onClose}>Back to Pyramid</button></div></>:<>
    <div className={"pyramid-entry-body"+(ascensionSupported?" has-ascension-picker":"")}>
     <div className="pyramid-entry-side">
      <section className="pyramid-collection-selected" data-small={roster.length<=3} aria-label="Your Pyramid team">
       <div className="pyramid-roster-order-strip"><header><strong>Team</strong><small>{chosen.length}/3 selected{roster.length<=3&&chosen[0]?" · "+speciesLabel(chosen[0].species)+" leads":""}{daily&&roster.some(pyramidLegendaryStarter)&&<span className="pyramid-legendary-limit" aria-label={"Legendary / mythical starters: "+legendaryCount+"/1"} data-over={legendaryCount>1}> · {legendaryCount}/1 legendary</span>}</small></header><small className="pyramid-drag-hint">Drag to reorder</small></div>
       <SelectedPyramidTeam chosen={chosen} onOrder={setPicked} onRemove={toggle} busy={busy}/>

      </section>
      {ascensionSupported&&<section className="pyramid-ascension-picker" aria-label="Ascension difficulty">
       <header className="pyramid-ascension-header" onClick={e=>{if(!e.target.closest("button")){setAscensionExpanded(v=>!v);setAscensionInfo(false);}}}><strong>Ascension</strong><button type="button" className="pyramid-ascension-info-button" aria-label="Ascension and BP rules" aria-expanded={ascensionInfo} aria-controls="pyramid-ascension-rules" onClick={()=>setAscensionInfo(v=>!v)}><Icon name="info" size={16}/></button><button type="button" className="pyramid-ascension-disclosure" aria-label={"Ascension A"+ascension} aria-expanded={ascensionExpanded} aria-controls="pyramid-ascension-details" onClick={()=>{setAscensionExpanded(v=>!v);setAscensionInfo(false);}}><span className="pyramid-ascension-disclosure-rank">A{ascension}<Icon name="chevron" size={17}/></span></button></header>
       <div id="pyramid-ascension-rules" className="pyramid-ascension-rules" hidden={!ascensionInfo}><strong>Ascension &amp; BP rules</strong><p>{pyramid.dailyModesVersion===1?"Your first solo climb and first Doubles climb each day can earn BP, within the shared 120 daily floor BP cap.":"Only the first daily climb earns BP, with a shared 120 daily floor BP cap."} The summit bonus is extra on eligible clears. Only A0 counts for daily rankings and seasonal Pyramid goals. Higher ascensions strengthen trainer Pokémon, not wild recruits.</p>{!daily&&<p><strong>Today’s repeat climb does not earn BP.</strong></p>}</div>
       <div className="pyramid-ascension-details" id="pyramid-ascension-details" hidden={!ascensionExpanded}>
        <div className="pyramid-ascension-heading"><div className="pyramid-ascension-difficulty"><div className="pyramid-ascension-title"><small>Trainer opponents</small></div><strong>{ascension===0?"Normal strength":"+"+pyramidAscensionLevelBonus(ascension,30)+" level"+(pyramidAscensionLevelBonus(ascension,30)===1?"":"s")+" (max) · +"+pyramidAscensionEV(ascension)+" EV per stat"}</strong></div><AppSelect hideLabel fitContent label="Select ascension" value={String(ascension)} disabled={busy||!trio.key} onChange={e=>setAscensionChoice({key:trio.key,rank:Number(e.target.value)})}>{Array.from({length:MAX_PYRAMID_ASCENSION+1},(_,rank)=><option key={rank} value={String(rank)} disabled={rank>trio.unlocked}>{rank===0?"A0 · Normal":"A"+rank+(rank>trio.unlocked?" · Locked":"")}</option>)}</AppSelect></div>
       <div className="pyramid-ascension-rewards" aria-label="Potential BP rewards"><div><small>Floor BP potential</small><strong>{pyramidAscensionPotential(ascension)} BP</strong></div><div className="pyramid-ascension-reward-bonus"><small>Summit bonus</small><strong>+{pyramidSummitBonus(ascension)} BP</strong></div></div>
       <small className="pyramid-ascension-progress">{!trio.key?"Select a trio to see its ranks.":trio.highest===null?"Reach the summit with this trio to unlock A1.":trio.highest===MAX_PYRAMID_ASCENSION?"All ascensions cleared.":"A"+trio.highest+" cleared · A"+trio.unlocked+" unlocked for this trio"}</small>
       </div>
      </section>}
     </div>
     <PyramidCollection roster={roster} choices={choices} names={names} toggle={toggle} inspect={setDetail} busy={busy} showHeading={false}/>
    </div>
    <div className="tower-setup-footer pyramid-entry-footer pyramid-dialog-footer">
     {problem&&<p className="small frontier-problem" role="status">{problem}</p>}
     {!problem&&chosen.length!==limit&&<p className="small frontier-problem" role="status">Choose three Pokémon.</p>}
     {!affordable&&<p className="small frontier-problem" role="status">You need 1 expedition ticket for today’s first climb.</p>}
     {startError&&<p className="small frontier-problem" role="alert">{startError}</p>}
     <button className="btn primary" type="button" disabled={busy||!canStart} onClick={async()=>{setStartError("");const result=await onConfirm(names,starterChoices,ascensionSupported?ascension:undefined);if(result?.ok===false)setStartError(result.error||"Could not start the expedition.");}}>Start Climb</button>
    </div>
   </>}
  </section>
  {replaceWith&&<div className="catch-summary-backdrop pyramid-mastery-backdrop" onClick={e=>{if(e.target===e.currentTarget)setReplaceWith(null)}}><section className="panel catch-summary pyramid-replace-sheet" data-popup-layout="framed" role="dialog" aria-modal="true" aria-label="Replace Pyramid team member"><PyramidDialogHeader title="Replace Team Member" subtitle={"Add "+speciesLabel(replaceWith)} onClose={()=>setReplaceWith(null)} closeLabel="Close replacement" busy={busy}/><div className="pyramid-replace-scroll">{chosen.map((row,index)=><button className="pyramid-cache-option" key={row.species} type="button" disabled={busy} onClick={()=>{setPicked(now=>now.map(id=>id===row.species?replaceWith:id));setReplaceWith(null);}}><Sprite species={row.species} size={38}/><span><strong>Replace {speciesLabel(row.species)}</strong><small>{index===0?"Lead":"Slot "+(index+1)}</small></span><Icon name="chevron" size={18}/></button>)}</div><div className="pyramid-dialog-footer"><button type="button" className="btn secondary" onClick={()=>setReplaceWith(null)}>Cancel</button></div></section></div>}
  {currentDetail&&<MasteryDetail row={currentDetail} busy={busy} onSaveMoves={onSaveMoves} choice={choices[currentDetail.species]||{}} onChange={choice=>setChoices(old=>({...old,[currentDetail.species]:choice}))} onClose={()=>setDetail(null)}/>}
 </div>,document.body);
}
