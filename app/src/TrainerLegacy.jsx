import React, {useId, useLayoutEffect, useState} from "react";
import {BadgeIcon, Icon, Sprite, TrainerPortrait} from "./art";
import {BackButton, AppSelect, SwipePage} from "./ui";
import {areaFor} from "../shared/expeditions.js";
import {readTrainerLegacy, readPokemonLegacy} from "../shared/trainer-legacy.js";
import {readRibbonProgress} from "../shared/ribbon-progress.js";
import {speciesData} from "../shared/game-data.js";
import {hasForms, validForm} from "../shared/forms.js";
import {regionBadges} from "../shared/region-progress.js";
import {EggGlyph} from "./EggMark";
import {PokerusGlyph,PokerusMark} from "./PokerusMark";
import "./trainer-legacy.css";

export const legacyTitles = {hall:"Hall of Fame", adventure:"Adventure Log", memories:"Memories", ribbons:"Ribbons"};
const glyphs = {hall:"M7 4h10v7a5 5 0 0 1-10 0V4Zm0 2H4v2a4 4 0 0 0 3 4m10-6h3v2a4 4 0 0 1-3 4m-5 4v4m-4 0h8", adventure:"M5 4h11a2 2 0 0 1 2 2v14H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm0 12h13m-10-8h6m-6 4h4", ribbons:"M8 12l-3 8 4-1 2 2 1-8m3-1 4 8-4-1-2 2-1-8M12 3a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z"};
export function LegacyIcon({type,size=22}) {
  return glyphs[type] ? <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={glyphs[type]}/></svg> :
    <Icon size={size} name={type==="memories"?"clock":type}/>;
}
const region = (value="") => value ? value[0].toUpperCase()+value.slice(1) : "";
function date(value, year=false) {
  const d = new Date(value);
  return value && !Number.isNaN(+d) ? d.toLocaleDateString(undefined,{month:"short",day:"numeric",...(year?{year:"numeric"}:{})}) : "";
}
export function LegacyLink({type, caption, onClick}) {
  return <button type="button" className="panel held-item-link" onClick={onClick} aria-label={legacyTitles[type]}>
    <LegacyIcon type={type} size={28}/><span><strong>{legacyTitles[type]}</strong>{caption&&<small>{caption}</small>}</span><Icon name="chevron"/>
  </button>;
}
function EventArt({event:e}) {
  if (e.kind==="level") return <TrainerPortrait/>;
  const pokemon = ["catch","evolved","shiny","hatch","dex","gift","trade","pokerus"].includes(e.kind);
  if (pokemon && e.species && speciesData(e.species,e.form)) {
    const missingForm = hasForms(e.species) && !validForm(e.species,e.form);
    if (missingForm) {
      return <span className="legacy-reference-sprite" role="img" aria-label={`${e.species} species sprite; form not recorded`}>
        <span aria-hidden="true"><Sprite species={e.species} shiny={e.shiny} size={30}/></span>
      </span>;
    }
    return <Sprite species={e.species} form={e.form} gender={e.gender} shiny={e.shiny} size={30}/>;
  }
  if (e.kind==="badge") {
    const badge=regionBadges(e.region).find(b=>e.badgeId ? b.id===e.badgeId : b.name===e.label);
    if (badge) return <BadgeIcon id={badge.id} size={24}/>;
  }
  if (e.kind==="hatch") return <EggGlyph size={20}/>;
  const glyph=e.clearId || e.kind==="grand-champion" ? "hall" :
    ({catch:"ball",evolved:"shiny",shiny:"shiny",badge:"ribbons",ribbon:"ribbons",frontier:"battle",start:"journal",dex:"ball",gift:"ball",trade:"ball",pokerus:"shiny"}[e.kind] || "memories");
  return <LegacyIcon type={glyph}/>;
}

function Rows({events, onNavigate, adventure=false}) {
  return <ul className="legacy-events">{events.map((e,i)=>{
    const content = <><span className={`legacy-glyph${!adventure && ["pokerus","pokerus-cured"].includes(e.kind)?" pokerus-legacy-glyph":""}`} data-pokerus={!adventure && ["pokerus","pokerus-cured"].includes(e.kind)?e.kind==="pokerus-cured"?"cured":"active":undefined}>{!adventure && ["pokerus","pokerus-cured"].includes(e.kind)?<PokerusGlyph state={e.kind==="pokerus-cured"?"cured":"active"} size={22}/>:adventure ? <EventArt event={e}/> : <LegacyIcon type={e.clearId ? "hall" : ({catch:"ball",evolved:"shiny",shiny:"shiny",hatch:"ball"}[e.kind] || "memories")}/>}</span><span><strong>{e.title}</strong>{e.detail&&<small>{e.detail}</small>}{adventure && e.species && hasForms(e.species) && !validForm(e.species,e.form) && <small>Form not recorded</small>}{e.at&&e.showDate!==false&&<time>{date(e.at,true)}</time>}</span>{e.target&&<Icon name="chevron"/>}</>;
    return <li key={e.id || i}>{e.target ? <button type="button" className="legacy-event" onClick={event=>onNavigate(e.target,event.currentTarget)}>{content}</button> : <div className="legacy-event">{content}</div>}</li>;
  })}</ul>;
}
const monLabel=m=>m?.nickname || m?.species || "Pokémon";
function ribbonTone(id = "") {
  if (id.startsWith("frontier")) return "gold";
  if (id === "expedition") return "green";
  if (id === "friendship") return "rose";
  if (id === "survivor") return "amber";
  if (id === "battle-master") return "blue";
  if (id === "veteran") return "violet";
  return "gold";
}

function RibbonMark({id}) {
  return <span className="ribbon-case-medal" data-tone={ribbonTone(id)} aria-hidden="true"><LegacyIcon type="ribbons" size={24}/></span>;
}

function RibbonCase({ribbons, goals, trackingAvailable, onNavigate}) {
  const [showGoals,setShowGoals] = useState(false);
  const goalListId = useId();
  return <>
    <section className="panel ribbon-case" aria-labelledby="ribbon-case-title">
      <div className="legacy-title-row">
        <h2 id="ribbon-case-title">Ribbon collection</h2><span>{ribbons.length} earned</span>
      </div>
      {ribbons.length ? <ol className="ribbon-case-list">{ribbons.map(r=><li key={r.id}>
        <div className="ribbon-case-row">
          <RibbonMark id={r.id}/>
          <div className="ribbon-case-text">
            <h3>{r.title}</h3><p>{r.detail}</p>
            {r.at && <small>Earned {date(r.at,true)}</small>}
          </div>
        </div>
        {r.target && <button className="ribbon-case-link" type="button" onClick={e=>onNavigate(r.target,e.currentTarget)}>
          <span>View winning team</span><Icon name="chevron" size={16}/>
        </button>}
      </li>)}</ol> : <p>{trackingAvailable ? "No ribbons yet. See how to earn your first below." : "No ribbons earned yet."}</p>}
    </section>
    {!trackingAvailable && <section className="panel"><p>This server does not track expanded ribbon goals yet.</p></section>}
    {!!goals.length && <section className="panel ribbon-case ribbon-goals" aria-label="Ribbon goals">
      <h2><button className="ribbon-goals-toggle" type="button" aria-expanded={showGoals} aria-controls={goalListId} onClick={()=>setShowGoals(open=>!open)}>
        <span>Ribbon goals</span><small>{goals.length} to earn</small><Icon name="chevron" size={16}/>
      </button></h2>
      <ol id={goalListId} className="ribbon-case-list" hidden={!showGoals}>{goals.map(r=><li className="ribbon-case-row" key={r.id}>
        <RibbonMark id={r.id}/>
        <div className="ribbon-case-text">
          <h3>{r.title}</h3><p>{r.detail}</p>
          {r.target > 1 && <div className="ribbon-goal-track">
            <progress aria-label={r.title+" progress"} max={r.target} value={r.value}/>
            <small>{r.progressLabel || `${r.value}/${r.target}`}</small>
          </div>}
        </div>
      </li>)}</ol>
    </section>}
  </>;
}


export default function TrainerLegacyPage({view, player, onBack, onNavigate, depth, embedded = false}) {
  const {type, pokemonId, clearId} = view;
  const mon = player.party?.find(m=>m.id===pokemonId);
  const playerData = readTrainerLegacy(player), pokemonData = pokemonId ? readPokemonLegacy(player, pokemonId) : {memories:[],ribbons:[]};
  const hallById = new Map(playerData.hall.map(clear=>[clear.id,clear]));
  const normalize = e => {
    const clear = hallById.get(e.hallId);
    const name=monLabel(player.party?.find(m=>m.id===e.monId) || e);
    const title=e.kind==="champion" ? pokemonId ? "Entered the Hall of Fame" : `Became ${region(e.region)} Champion` :
      e.kind==="catch" ? `Caught ${e.shiny ? "a shiny " : ""}${e.species || name}` :
      e.kind==="hatch" ? `Hatched ${e.shiny ? "a shiny " : ""}${e.species || name}` :
      e.kind==="evolution" ? `${e.previousSpecies || name} evolved into ${e.species || name}` :
      e.kind==="dex" ? `Registered ${e.species}` :
      e.kind==="gift" ? `Received ${e.species}` :
      e.kind==="trade" ? `Traded ${e.gave} for ${e.got}` :
      e.kind==="pokerus" ? pokemonId ? e.date ? "Contracted Pokérus" : "Previously contracted Pokérus" : `${e.species} caught Pokérus` :
      e.kind==="pokerus-cured" ? "Pokérus cured" :
      e.label || (e.kind==="badge"?"Earned a Badge":"Frontier milestone");
    return {...e,kind:e.kind==="catch"&&e.shiny?"shiny":e.kind==="evolution"?"evolved":e.kind, title, at:e.date,
      detail:pokemonId && e.kind==="pokerus" ? e.date ? "Permanently doubles EV gains" : "Original infection date not recorded · Double EVs" : pokemonId && e.kind==="pokerus-cured" ? "No longer spreads · Double EVs retained" : e.kind==="champion" ? pokemonId ? `${region(e.region)} League` : !clear?.team?.length ? "Team not recorded for this clear" : "Open your winning team" : e.kind==="dex" && e.number ? `Pokédex entry ${e.number}` : e.kind==="trade" && e.evolved ? `Evolved into ${e.evolved}` : [e.kind==="catch"||e.kind==="hatch" ? (areaFor(e.label)?.name || e.label?.split("-").map(word=>region(word)).join(" ")) : null,region(e.region)].filter(Boolean).join(" · "),
      clearId:e.hallId,target:clear?{type:"hall",clearId:clear.id}:e.monId&&!pokemonId&&player.party?.some(m=>m.id===e.monId)?{type:"memories",pokemonId:e.monId}:null};
  };
  const data = {clears:playerData.hall.map(c=>({...c,at:c.date})),log:playerData.events.map(normalize),
    memories:pokemonData.memories.map(normalize),ribbons:pokemonData.ribbons.map(r=>({...r,at:r.date,title:r.title || `${region(r.region)} Champion Ribbon`,detail:r.detail || "Won the League with this Pokémon on the team.",clearId:r.hallId,target:r.hallId ? {type:"hall",clearId:r.hallId} : null}))};
  const clears = data.clears;
  const selected = clearId ? clears.filter(c=>c.id===clearId) : clears;
  const [filterRegion,setRegion]=useState(""), [filterKind,setKind]=useState("");
  useLayoutEffect(()=>{ if (!embedded) window.scrollTo(0,0); },[type,pokemonId,clearId,embedded]);
  const kindNames={champion:"League clears",badge:"Badges",hatch:"Hatches",level:"Trainer levels","grand-champion":"Grand Champion",shiny:"Shiny catches",evolved:"Evolutions",frontier:"Frontier",ribbon:"Ribbons",start:"Adventure start",dex:"Pokédex",gift:"Gifts",trade:"Trades",pokerus:"Pokérus"};
  const availableRegions=[...new Set(data.log.map(e=>e.region).filter(Boolean))].sort();
  const kinds=[...new Set(data.log.map(e=>e.kind).filter(Boolean))];
  const groups=new Map();
  for(const event of data.log) {
    if(filterRegion && event.region!==filterRegion || filterKind && event.kind!==filterKind) continue;
    const group=date(event.at,true)||"Date not recorded";
    if(!groups.has(group)) groups.set(group,[]);
    groups.get(group).push({...event,showDate:false});
  }
  const memories=data.memories;
  const trackRibbons = player.ribbonProgress === 1;
  const ribbonProgress = type === "ribbons" && mon && trackRibbons ? readRibbonProgress(player, mon.id) : [];
  const ribbons=data.ribbons;
  const content = <div className="legacy-panels">
    {mon && ["memories","ribbons"].includes(type) && <section className="panel legacy-mon">
      <Sprite species={mon.species} form={mon.form} gender={mon.gender} shiny={mon.shiny} size={56}/>
      <div><span className="legacy-eyebrow">{mon.species}</span><h2>{monLabel(mon)}</h2><p>Lv. {mon.level}{mon.region ? ` · ${region(mon.region)}` : ""}</p>{type==="memories"&&<PokerusMark mon={mon}/>}</div>
    </section>}
    {type==="hall" && (selected.length ? selected.map((clear)=><section className="panel" key={clear.id}>
      <div className="legacy-feature"><span className="legacy-glyph"><LegacyIcon type="hall" size={25}/></span><div><span className="legacy-eyebrow">{clear.team?.length ? (clear.kind === "tournament" ? "Tournament title" : clear.first ? "First League clear":"League clear") : "Past clear"}</span>
      <h2>{clear.title || `${region(clear.region)} Champion`}</h2>{clear.at&&<p>{date(clear.at,true)}</p>}</div></div>
      {clear.team?.length ? <><div className="legacy-snapshot">{clear.team.map((member,i)=><div className="legacy-slot" key={i}><Sprite species={member.species} form={member.form} gender={member.gender} shiny={member.shiny} size={52}/><strong>{monLabel(member)}</strong><small>Lv. {member.level} at clear</small></div>)}</div><p>Saved as they were when you won.</p></> : <p>Team not recorded for this clear.</p>}
    </section>) : <section className="panel"><p>Winning teams will appear here after you clear a League.</p></section>)}
    {type==="memories" && <section className="panel"><div className="legacy-title-row"><h2>{mon?monLabel(mon)+"’s timeline":"Pokémon timeline"}</h2><span>{memories.length} {memories.length===1?"memory":"memories"}</span></div>
      {memories.length ? <Rows events={memories} onNavigate={onNavigate}/> : <p>No memories recorded yet. Milestones will appear here as you play.</p>}
    </section>}
    {type==="ribbons" && <RibbonCase ribbons={ribbons} trackingAvailable={trackRibbons} goals={ribbonProgress.filter(r=>!r.earned)} onNavigate={onNavigate}/>}
    {type==="adventure" && <>
      <div className="legacy-filters">
        <AppSelect label="Region" hideLabel value={filterRegion} onChange={e=>setRegion(e.target.value)}><option value="">All regions</option>{availableRegions.map(r=><option value={r} key={r}>{region(r)}</option>)}</AppSelect>
        <AppSelect label="Milestone" hideLabel value={filterKind} onChange={e=>setKind(e.target.value)}><option value="">All milestones</option>{kinds.map(k=><option value={k} key={k}>{kindNames[k]||region(k)}</option>)}</AppSelect>
      </div>
      {[...groups].map(([day,events])=><section className="panel" key={day}><h2 className="legacy-eyebrow">{day}</h2><Rows events={events} onNavigate={onNavigate} adventure/></section>)}
      {!groups.size&&<section className="panel"><p>{filterKind||filterRegion?"No milestones match these filters.":"Your badges, League clears, and other big milestones will appear here."}</p></section>}
    </>}
    </div>;
  if (embedded) return content;
  return <SwipePage back={onBack} className="trainer-legacy-page" gestureKey={`${type}:${pokemonId||clearId||""}`} depth={depth}>
    <header className="subpage-heading"><BackButton onClick={onBack}/><h1 className="page-title"><LegacyIcon type={type} size={26}/>{legacyTitles[type]}</h1></header>
    {content}
  </SwipePage>;
}
