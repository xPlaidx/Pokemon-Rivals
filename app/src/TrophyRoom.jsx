import React from "react";
import {premiumEquipped} from "../shared/premium-services.js";
import {legendaryQuestsFor,hasCaughtLegend} from "../shared/research-quests.js";
import {speciesData} from "../shared/game-data.js";
import { readTrophyRoom, TROPHY_REGIONS } from "../shared/trophy-room.js";
import { BadgeIcon, Icon, Sprite } from "./art";
import "./trophy-room.css";

export function TrophyRoomIcon({size=22}) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 4.5h18v15H3zM3 15.5h18M9 8h6v2.5a3 3 0 0 1-6 0zM9 9H7.5v.5A2 2 0 0 0 9 11.4M15 9h1.5v.5A2 2 0 0 1 15 11.4M12 13.5v2" />
  </svg>;
}
const heading = "Trophy Room";
export const TROPHY_ROOM_TITLE = heading;
export function TrophyRoomLink({onClick}) {
  return <button type="button" aria-label={heading} className="panel held-item-link" onClick={onClick}>
    <TrophyRoomIcon size={28}/><span><strong>{heading}</strong><small>Your trophies, records, and keepsakes</small></span><Icon name="chevron"/>
  </button>;
}

function Shelf({title, icon, tone, children}) {
  return <section className="panel trophy-shelf" aria-label={title} data-tone={tone}>
    <header className="trophy-shelf-heading"><span className="trophy-mark">{icon}</span><h2>{title}</h2></header>
    {children}
  </section>;
}
function Row({icon, title, detail, action, extra}) {
  const content=<><span className="trophy-row-icon">{icon}</span><span><strong>{title}</strong>{detail&&<small>{detail}</small>}</span>{extra || (action && <Icon name="chevron" size={15}/>)}</>;
  return <li>{action ? <button type="button" className="trophy-row" onClick={action}>{content}</button> : <div className="trophy-row">{content}</div>}</li>;
}
const years = at => at && Number.isFinite(new Date(at).getTime()) ? new Date(at).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"}) : null;
export default function TrophyRoom({player,onNavigate}) {
  const {badges,trophies,certificates,frontier,keepsakes,medals,records,hall}=readTrophyRoom(player);
  const latestTeam = hall.find(row => row.team?.length);
  const legendaryGallery=premiumEquipped(player,"legendary-gallery");
  const hallTheme=premiumEquipped(player,"hall-of-legends");
  const caughtLegendary=legendaryGallery?legendaryQuestsFor(player).filter(l=>hasCaughtLegend(player,l.id)||(player.pokedex?.caught||[]).includes(speciesData(l.species,l.form)?.id)):[];
  const totals = [
    {label:"Badges",number:badges.reduce((n,group)=>n+group.earned.length,0)},
    {label:"Trophies",number:trophies.length},
    {label:"Symbols",number:frontier.reduce((n,row)=>n+row.symbols.length,0)},
  ];
  return <div className="legacy-panels trophy-room" data-premium-theme={hallTheme?"hall-of-legends":undefined}>
    <section className="panel trophy-hero" aria-label="Achievement totals">
      <div className="trophy-hero-copy"><TrophyRoomIcon size={38}/><div><span className="legacy-eyebrow">Trainer collection</span><h2>{hallTheme?"Hall of Legends":"Your adventure, on display"}</h2></div></div>
      <dl className="trophy-totals">{totals.map(({label,number})=><div key={label}><dt>{label}</dt><dd>{number}</dd></div>)}</dl>
    </section>

    {legendaryGallery&&<Shelf title="Legendary Gallery" icon={<Icon name="star"/>} tone="gold">
      <p className="premium-gallery-count">{caughtLegendary.length} legendary Pokémon registered</p>
      {caughtLegendary.length?<div className="premium-gallery-grid">{caughtLegendary.map(l=><div key={l.id}><Sprite species={l.species} form={l.form} size={46}/><small>{l.species}</small></div>)}</div>:<p>Caught legendary Pokémon will appear here.</p>}
    </Shelf>}
    <Shelf title="Regional Badges" icon={<Icon name="shield"/>} tone="mint">
      {badges.length ? <ul className="trophy-badge-groups">{badges.map(group=><li key={group.region}>
        <div className="trophy-badge-label"><strong>{TROPHY_REGIONS[group.region]}</strong><small>{group.earned.length} / {group.total}</small></div>
        <ul className="trophy-badge-icons">{group.earned.map(badge=><li key={badge.id} aria-label={badge.name} title={badge.name}><BadgeIcon id={badge.id} size={28}/></li>)}</ul>
      </li>)}</ul> : <p>Earn Gym badges to fill this shelf.</p>}
    </Shelf>

    <Shelf title="Champion Trophies" icon={<TrophyRoomIcon/>} tone="gold">
      {trophies.length ? <ul className="trophy-list">{trophies.map(row=><Row key={row.id} icon={<TrophyRoomIcon/>} title={row.name} detail={years(row.at)}
        action={row.clearId ? e=>onNavigate({type:"hall",clearId:row.clearId},e.currentTarget):null}/>)}</ul> : <p>Win a regional League or a Tournament Cup to earn a trophy.</p>}
    </Shelf>

    <Shelf title="Frontier Records" icon={<Icon name="battle"/>} tone="violet">
      {frontier.length ? <ul className="trophy-list">{frontier.map(row=><Row key={row.id} icon={<Icon name="battle" size={18}/>} title={`Battle ${row.name}`} detail={`Best ${row.id==="pyramid"?"floor":"streak"}: ${row.best}${row.id==="pyramid"?" · "+(row.champions||0)+"/3 Champions":""}`} extra={row.symbols.length>0 && <span className="trophy-foil" aria-label={row.symbols.map(x=>`${x} ${row.id==="pyramid"?"print":"symbol"}`).join(", ")}>{row.symbols.map(x=><span key={x} data-metal={x} title={`${x} ${row.id==="pyramid"?"print":"symbol"}`}><Icon name="star" size={14}/></span>)}</span>}/>)}</ul> : <p>Frontier streaks and earned Symbols appear here.</p>}
    </Shelf>

    <Shelf title="Pokédex Certificates" icon={<Icon name="journal"/>} tone="mint">
      {certificates.length ? <ul className="trophy-list">{certificates.map(row=><Row key={row.id} icon={<Icon name={row.shiny?"shiny":"journal"}/>} title={row.name} detail={`All ${row.total} entries registered`}/>)}</ul>
        : <p>Complete a regional Pokédex or Shiny Dex to earn a certificate.</p>}
    </Shelf>

    <Shelf title="Event Medals" icon={<Icon name="star"/>} tone="gold">
      {medals.length ? <ul className="trophy-list">{medals.map(row=><Row key={row.id} icon={<Icon name="star"/>} title={row.name} detail={`${row.season} season${years(row.at) ? ` · ${years(row.at)}` : ""}`}/>)}</ul>
        : <p>Finish a seasonal World Event challenge to display its medal here.</p>}
    </Shelf>

    <Shelf title="Rare Keepsakes" icon={<Icon name="shiny"/>} tone="violet">
      {keepsakes.length ? <ul className="trophy-list">{keepsakes.map(row=><Row key={row.id} icon={<Icon name={row.icon}/>} title={row.name} detail={row.detail}/>)}</ul> : <p>Shiny Charms and the Shiny Incubator appear here after you earn them.</p>}
    </Shelf>

    {records.length>0 && <Shelf title="Personal Records" icon={<Icon name="journal"/>} tone="mint">
      <ul className="trophy-list">{records.map(row=><Row key={row.id} icon={<Icon name={row.icon}/>} title={row.name} extra={<span className="trophy-record-value">{row.value.toLocaleString()}</span>}/>)}</ul>
    </Shelf>}

    <Shelf title="Hall of Fame Teams" icon={<TrophyRoomIcon/>} tone="gold">
      {latestTeam ? <><p>{latestTeam.title || `${TROPHY_REGIONS[latestTeam.region]} Champion`} · Latest recorded team</p>
        <div className="trophy-team" aria-label="Latest recorded winning team">{latestTeam.team.map((m,i)=><span key={m.id || i} title={m.nickname || m.species}><Sprite species={m.species} form={m.form} gender={m.gender} shiny={m.shiny} size={36} alt={m.nickname || m.species}/></span>)}</div></> : <p>{hall.length?"Past clears are listed in Hall of Fame; their teams weren’t recorded.":"Winning teams are saved when you clear a League."}</p>}
      <button type="button" className="trophy-hall-link" onClick={e=>onNavigate({type:"hall"},e.currentTarget)}>Open Hall of Fame <Icon name="chevron" size={17}/></button>
    </Shelf>
  </div>;
}
