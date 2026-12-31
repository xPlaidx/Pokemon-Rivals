import { PyramidTile } from "./BattlePyramid";
import { FrontierFormat,TeamLeadLabels } from "./FrontierFormat";
import { formatTeamSize } from "../shared/frontier-formats.js";
import FrontierFacilityCard from "./FrontierFacilityCard";
import "./frontier-facility-grid.css";
import {useFrontierGuide,FrontierGuideButton} from "./FrontierGuide";
import BattleItems, { battleChoices } from "./BattleItems";
import React, { useState } from "react";
import { frontierReservationReason } from "../shared/idle-sessions.js";
import { createPortal } from "react-dom";
import { Icon, Sprite, TrainerPic } from "./art";
import { BackButton } from "./ui";
import { ItemIcon } from "./item-art";
import { ITEMS } from "../shared/items.js";
import FrontierGoals from "./FrontierGoals";
import FrontierResultCard from "./FrontierResultCard";
import { TowerArt } from "./FrontierBanner";
import BattleVenue from "./BattleVenue";
import { SourceTabs, CompetitivePicker } from "./Builds";
import TeamPicker from "./TeamPicker";
import RosterOrder,{rosterMonView} from "./RosterOrder";
import { FactoryFacility, HallFacility, HallSetup } from "./FactoryHall";
import {SeasonTile,SeasonPage} from "./FrontierSeasons";
import {FrontierFriendRankingsTile} from "./FrontierFriendRankings";
import {rosterFacts,themedRosterProblem} from "../shared/frontier-seasons.js";
import { ExpansionFacility, FacilityMarks, FrontierPassport } from "./FrontierExpansion";
import { EXPANSION_FACILITIES, EXPANSION_NAMES, expansionEntryProblem, expansionFreeToday } from "../shared/frontier-expansion.js";
import { FACTORY_BRAIN_BP, HALL_BRAIN_BP } from "../shared/frontier-facilities.js";
import { speciesLabel } from "../shared/game-data.js";
import {
  towerOf, towerOpen, towerFreeToday, towerFloorProgress, towerEntryProblem, towerNext, towerRound, bpLeftToday, TOWER_SHOP, TOWER_TICKETS, CAPPED_MONEY_PER_WIN, CAPPED_MONEY_PER_ROUND, BP_PER_ROUND,
  TOWER_TEAM_SIZE, BATTLES_PER_ROUND, BRAIN_BATTLES,
} from "../shared/battle-tower.js";

const SYMBOLS = [["silver", "Silver Symbol", 35], ["gold", "Gold Symbol", 70]];

function Medal({ kind }) {
  return (
    <svg className="frontier-medal-art" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <path d="M20 3l14 7v13c0 8-6 12-14 15C12 35 6 31 6 23V10z" fill="currentColor" opacity={kind === "gold" ? 1 : 0.95} />
      <path d="m20 11 2.6 5.4 6 .8-4.3 4.2 1 5.9L20 24.4l-5.3 2.9 1-5.9-4.3-4.2 6-.8z" fill="var(--frontier-bg, #0b1218)" opacity=".55" />
    </svg>
  );
}

// The Battle Frontier card on the Battle tab: the Tower streak, Battle Points and the BP shop.
export default function BattleFrontier({ player: p, busy, onStart, onNext, onLeave, onBuy, overview = false, onOpen }) {
  const [picking, setPicking] = useState(false);
  const [shop, setShop] = useState(false);
  if (!p || !towerOpen(p)) return overview ? <h2 className="battles-venue-heading">Battle venues</h2> : null;
  const t = towerOf({ ...p, tower: p.tower });
  const run = t.run;
  const next = run ? towerNext(run) : null;
  const free = towerFreeToday(p);
  const balance = (
    <span className="frontier-head-right">
      <span className="frontier-symbols" role="group" aria-label="Frontier Symbols, earned by beating Frontier Brain Anabel">
        {SYMBOLS.map(([id, name, wins]) => (
          <span key={id} className={`frontier-symbol ${id}${t.symbols?.[id] ? " earned" : ""}`} title={t.symbols?.[id] ? `${name}: earned` : `${name}: beat Anabel at ${wins} wins`} aria-label={`${name}, ${t.symbols?.[id] ? "earned" : `beat Anabel at ${wins} wins`}`}>
            <Medal kind={id} />
          </span>
        ))}
      </span>
      <span className="status-chip frontier-bp" title="Battle Points"><b>{t.bp || 0}</b> BP</span>
    </span>
  );
  const shopPopup = shop && <TowerShop player={p} busy={busy} onClose={() => setShop(false)} onBuy={onBuy} />;
  if (overview) return <>
    <section className="panel battle-bp-wallet" aria-label="Battle Points wallet">
      <h2>Battle Points</h2>
      <span className="battle-bp-balance" aria-label={`${t.bp||0} Battle Points`}><b>{t.bp||0}</b> BP</span>
      <button type="button" className="btn secondary battle-bp-shop" onClick={()=>setShop(true)}><Icon name="bag" size={19}/> BP Shop</button>
      {shopPopup}
    </section>
    <h2 className="battles-venue-heading">Battle venues</h2>
    <BattleVenue kind="frontier" title="Battle Frontier" glyph="shield" artwork={<TowerArt/>} label="Explore the Frontier" onOpen={onOpen}/>
  </>;
  return (
    <section className="panel frontier-card" aria-label="Battle Tower">
      <TowerArt />
      <header className="frontier-head">
        <span className="eyebrow">BATTLE FRONTIER</span>
        <h3>Battle Tower</h3>
        {balance}
      </header>
      <div className="frontier-body">
        <div className="frontier-stats">
          <span><small><Icon name="star" size={12} /> Best streak</small><strong>{t.best || 0}</strong></span>
          <span><small><Icon name="battle" size={12} /> Today</small><strong>{p.simulated || free ? "Free run" : `${TOWER_TICKETS} ticket`}</strong></span>
        </div>
        {run ? (
          <div className="frontier-run">
            <div className="frontier-streak" aria-hidden="true"><b>{run.wins}</b><span>win streak</span></div>
            <p>
              <strong>Battle Tower streak: {run.wins} win{run.wins === 1 ? "" : "s"}</strong>
              <small>Round {next.round}, battle {next.inRound} of {BATTLES_PER_ROUND}{BRAIN_BATTLES[next.battle] ? " · Frontier Brain" : ""}</small>
            </p>
            <ul className="frontier-team" aria-label="Your Tower team">
              {run.team.map((m) => {
                const c = p.party.find((x) => x.id === m.id);
                const hp = m.state ? Math.max(0, Math.round((m.state.hp / Math.max(1, m.state.maxhp || 1)) * 100)) : 100;
                return c ? (
                  <li key={m.id} className={m.state && m.state.hp <= 0 ? "down" : ""}>
                    <Sprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={40} />
                    <span className="frontier-hp" aria-hidden="true"><i style={{ width: m.state ? (m.state.hp <= 0 ? "0%" : `${Math.min(100, hp)}%`) : "100%" }} /></span>
                  </li>
                ) : null;
              })}
            </ul>
            <div className="frontier-actions">
              <button type="button" className="btn primary" disabled={busy} onClick={onNext}>Next battle</button>
              <button type="button" className="btn secondary" disabled={busy} onClick={onLeave}>Retire</button>
            </div>
          </div>
        ) : (
          <>
            <p className="muted small">Win 7 battles in a row at Lv. 50 with three of your Pokémon. Your team is fully restored between battles. Earn Battle Points for the shop.</p>
            <div className="frontier-actions">
              <button type="button" className="btn primary" disabled={busy} onClick={() => setPicking(true)}>Enter the Tower</button>
              <button type="button" className="btn secondary" onClick={() => setShop(true)}><Icon name="bag" size={16} /> BP shop</button>
            </div>
          </>
        )}
        {run && (
          <div className="frontier-actions frontier-shop-row">
            <button type="button" className="btn ghost" onClick={() => setShop(true)}><Icon name="bag" size={16} /> BP shop</button>
          </div>
        )}
      </div>
      {picking && <TowerSetup player={p} busy={busy} onClose={() => setPicking(false)} onConfirm={(ids, builds,format) => { setPicking(false); onStart(ids, builds,format); }} />}
      {shopPopup}
    </section>
  );
}

// Frontier destinations use the same wide, scenic cards as region selection.
export function FrontierFacilities({ player: p, onBack, onStart, onNext, onLeave, busy, onOpenRewards, onOpenPassport, onOpenRankings, onFactoryStart, onFactoryPick, onFactoryNext, onFactoryLeave, onHallStart, onHallNext, onHallLeave, expansion, seasonCard = null, seasonActions=null, initialSeason=false, pyramidActions=null }) {
  const [picking, setPicking] = useState(null);
  const guide=useFrontierGuide(p);
  const pyramid=p.tower?.pyramid;
  const [seasonOpen,setSeasonOpen]=useState(initialSeason),[ranked,setRanked]=useState(null),[resumeFacility,setResumeFacility]=useState(null);
  const t = towerOf({ ...p, tower: p.tower });
  const highest = towerFloorProgress(t.run?.format==="doubles"?{...t.doubles,run:t.run}:t);
  const closeSeason=()=>{setSeasonOpen(false);seasonActions?.onClose?.();if(!towerOpen(p))onBack();};
  const enterRanked=async(s,resume)=>{
    if(resume){setResumeFacility(s.facility);closeSeason();if(s.facility==="tower")onNext();return;}
    guide.request(s.facility,false,()=>setRanked(s));
  };
  async function confirmRanked(ids,builds,format,type){
    const response=await seasonActions.start(ranked,ids,builds,format,type);
    if(response?.ok){setResumeFacility(ranked.facility);setRanked(null);closeSeason();}
  }

  const openSeasonPyramid=()=>pyramidActions?.hub(true);
  if(seasonOpen&&seasonActions&&p.seasonView)return <>
    <SeasonPage player={p} initialSeasonId={typeof initialSeason==="string"?initialSeason:null} onBack={closeSeason} onEnter={enterRanked} onClaim={seasonActions.claim} onRibbon={seasonActions.ribbon} loadRanks={seasonActions.ranks} busy={busy} onPyramid={pyramidActions?openSeasonPyramid:undefined} />
    {guide.modal}
    {ranked?.facility==="factory"?createPortal(<div className="catch-summary-backdrop" data-frontier-entry-surface="true" data-gesture-lock><section className="panel catch-summary" data-refreshed-arrival="local" role="dialog" aria-modal="true" aria-label="Ranked rental entry"><div className="frontier-active-help"><span className="eyebrow">RANKED ENTRY</span><FrontierGuideButton facility="factory" account={p} busy={busy}/></div><h2>{ranked.title}</h2><p>Choose three from today's six seeded rentals. Confirming uses today's free ranked entry.</p><button className="btn primary" disabled={busy} onClick={()=>confirmRanked([],{},"singles")}>Choose rentals · Free entry</button><button className="btn secondary" onClick={()=>setRanked(null)}>Cancel</button></section></div>,document.body):ranked?.facility==="hall"?<HallSetup player={p} busy={busy} ranked onClose={()=>setRanked(null)} onConfirm={(id,builds)=>confirmRanked([id],builds,"singles")}/>:ranked&&<TowerSetup player={p} facility={ranked.facility} busy={busy} ranked={ranked} onClose={()=>setRanked(null)} onConfirm={confirmRanked}/>}
  </>;
  return (
    <section className="region-browser frontier-facilities">
      <header className="subpage-heading">
        <BackButton label="Back to Battles" onClick={onBack} />
        <h1 className="page-title"><Icon name="battle" size={26} /> Battle Frontier</h1>
        <span className="status-chip frontier-facility-bp" aria-label={`${t.bp || 0} Battle Points`}>{t.bp || 0} BP</span>
      </header>
      {expansion && p.frontierExpansion === 1 ? <div className="frontier-shortcuts">
        <FrontierGoals player={p} onOpen={onOpenRewards} compact />
        <FrontierPassport player={p} onOpen={onOpenPassport} />
      </div> : <FrontierGoals player={p} onOpen={onOpenRewards} />}
      {onOpenRankings&&<FrontierFriendRankingsTile onOpen={onOpenRankings}/>}
      {seasonCard||seasonActions&&<SeasonTile player={p} onOpen={()=>setSeasonOpen(true)}/>}
      <FrontierFacilityCard facility="tower" name="Battle Tower" art={<TowerArt />} busy={busy} onOpen={() => guide.request("tower",!!t.run,()=>t.run ? onNext() : setPicking("tower"))} retire={t.run ? onLeave : null} format={t.run?.format} activeHelp={t.run&&<FrontierGuideButton facility="tower" account={p} busy={busy}/>}>
        <span className="frontier-facility-content">
          <span className="frontier-facility-heading">
            <span className="frontier-facility-title">Battle Tower{t.run?.format==="doubles"&&<span className="frontier-hidden-format"> · Doubles</span>}</span>
            <span className="frontier-facility-cost">{t.run?"Resume":p.simulated || towerFreeToday(p) ? "Free" : `${TOWER_TICKETS} Ticket${TOWER_TICKETS === 1 ? "" : "s"}`}</span>
            <Icon name="chevron" size={20} className="frontier-facility-chevron" />
          </span>
          <span className="frontier-facility-stats">
            <span><small>Current streak</small><strong>{t.run?.wins || 0}</strong></span>
            <span data-primary="true"><small>Best streak</small><strong>{t.run?.format==="doubles"?(t.doubles?.best||0):(t.best || 0)}</strong></span>
            <span><small>Highest floor</small><strong aria-label={highest.floor ? `${highest.minimum ? "At least " : ""}${highest.floor}` : "None yet"}>{highest.floor ? `${highest.minimum ? "≥" : ""}${highest.floor}` : "—"}</strong></span>
          </span>
          {p.frontierExpansion === 1 && <FacilityMarks symbols={t.run?.format==="doubles"?t.doubles?.symbols:t.symbols} facility="tower"/>}
        </span>
      </FrontierFacilityCard>
      {pyramidActions&&pyramid&&<PyramidTile busy={busy} pyramid={pyramid} onOpen={()=>pyramidActions.hub(false)}/>}
      {onFactoryStart && <FactoryFacility requestGuide={guide.request} player={p} busy={busy} autoOpen={resumeFacility==="factory"} onAutoOpen={()=>setResumeFacility(null)} onStart={onFactoryStart} onPick={onFactoryPick} onNext={onFactoryNext} onLeave={onFactoryLeave} />}
      {onHallStart && <HallFacility requestGuide={guide.request} player={p} busy={busy} autoOpen={resumeFacility==="hall"} onAutoOpen={()=>setResumeFacility(null)} onStart={onHallStart} onNext={onHallNext} onLeave={onHallLeave} />}
      {expansion && p.frontierExpansion === 1 && EXPANSION_FACILITIES.map(facility => <ExpansionFacility key={facility} facility={facility} player={p} busy={busy}
        onRequestTeam={facility=>guide.request(facility,false,()=>setPicking(facility))} onNext={expansion.onNext} onLeave={expansion.onLeave} onStop={expansion.onStop} onService={expansion.onService} />)}
      {guide.modal}
      {picking && <TowerSetup facility={picking} player={p} busy={busy} onClose={() => setPicking(null)} onConfirm={async(ids, builds,format) => {
        if (picking === "tower") onStart(ids, builds,format); else expansion.onStart(picking, ids, builds,format);
        setPicking(null);
      }} />}
    </section>
  );
}

function TowerSetup({ player: p, facility = "tower", busy, onClose, onConfirm, ranked=null }) {
  const name = EXPANSION_NAMES[facility] || "Battle Tower";
  const isTower = facility === "tower";
  const free = !!ranked || (isTower ? towerFreeToday(p) || p.simulated : expansionFreeToday(p, facility));
  const [picked, setPicked] = useState([]);
  const [format,setFormat]=useState(ranked?.battleFormat||"singles");
  const [type,setType]=useState("");
  const size=formatTeamSize(format);
  const enabled=p.frontierDoubles===1;
  const record=(isTower?p.tower:p.tower?.[facility]);
  const selectedRecord=format==="doubles"?record?.doubles:record;
  const [items, setItems] = useState({});
  const [builds, setBuilds] = useState({}); // { pokemonId: buildId }: only worn in the Tower, never saved on the Pokémon
  const [tab, setTab] = useState("collection");
  const toggle = (id) => {
    setItems((now) => { const { [id]: _, ...rest } = now; return rest; });
    setBuilds((now) => { const { [id]: _, ...rest } = now; return rest; });
    setPicked((now) => (now.includes(id) ? now.filter((x) => x !== id) : now.length >= size ? now : [...now, id]));
  };
  const worn = battleChoices(picked, builds, items);
  const problem = picked.length === size ? ((isTower ? towerEntryProblem(p,picked,Date.now(),worn,format,!!ranked) : expansionEntryProblem(p,facility,picked,Date.now(),format,!!ranked)) || (ranked?themedRosterProblem(ranked,rosterFacts(p,picked,worn),type):null)) : `Choose ${size} Pokémon (${picked.length} chosen).`;
  return createPortal(
    <div className="catch-summary-backdrop" data-frontier-entry-surface="true" data-gesture-lock onClick={onClose}>
      <div className="panel catch-summary battle-setup tower-setup frontier-team-picker" data-popup-layout="framed" data-refreshed-arrival="local" role="dialog" aria-modal="true" aria-label={`Enter the ${name}`} onClick={(e) => e.stopPropagation()}>
        <div className="catch-summary-heading">
          <span className="eyebrow">{name.toUpperCase()}</span>
          <div className="frontier-guide-controls"><FrontierGuideButton facility={facility} account={p} busy={busy}/><button type="button" className="icon-button" onClick={onClose} aria-label="Close"><Icon name="close" /></button></div>
        </div>
        <div className="tower-setup-scroll">
          <h2>Pick your team</h2>
          {ranked&&<><p className="muted small">{ranked.title} · {ranked.format} · Free ranked entry</p><p className="muted small">{ranked.rule}</p>{ranked.n===4&&<select aria-label="Shared battle type" value={type} onChange={e=>setType(e.target.value)}><option value="">Choose a shared type</option>{["Normal","Fire","Water","Electric","Grass","Ice","Fighting","Poison","Ground","Flying","Psychic","Bug","Rock","Ghost","Dragon","Dark","Steel"].map(x=><option key={x}>{x}</option>)}</select>}</>}
          {enabled && !ranked && <><FrontierFormat value={format} disabled={busy} onChange={f=>{setFormat(f);setPicked([]);setItems({});setBuilds({})}}/><small className="frontier-format-summary">{format==="doubles"?"Doubles":"Singles"} best streak: {selectedRecord?.best||0} · {free?"Free run":"1 ticket"}</small></>}
          <p className="muted small">{format==="doubles"?"Four Pokémon at Lv. 50. First two lead together;":"Three Pokémon, all at Lv. 50,"} No two of the same species or holding the same item. No Bag items. {facility === "castle" ? "HP and PP carry over between battles." : "Your team is fully restored between battles."}</p>
          {format==="doubles"&&<TeamLeadLabels/>}
          <div className={`ix-strip tower-strip ${format==="doubles"?"doubles-slots":""}`} aria-label={`Your ${name} team`}>
            {Array.from({ length: size }, (_, i) => {
              const c = p.party.find((x) => x.id === picked[i]);
              const shown=c;
              return c ? (
                <button key={c.id} type="button" className="ix-slot on" aria-label={`Remove ${c.nickname || speciesLabel(c.species)}`} onClick={() => toggle(c.id)}>
                  <Sprite species={shown.species} form={shown.form} gender={shown.gender} shiny={shown.shiny} size={40} />
                </button>
              ) : (
                <span key={i} className="ix-slot" aria-hidden="true">+</span>
              );
            })}
          </div>
          {picked.length>=2&&<div className="roster-order-action"><small>{picked.length}/{size} selected</small><RosterOrder ids={picked} getMon={id=>rosterMonView(p,id,{builds,items})} onOrder={setPicked} busy={busy} leadCount={format==="doubles"?2:1}/></div>}
          <SourceTabs value={tab} onChange={setTab} />
          <BattleItems player={p} picked={picked} builds={builds} items={items} onChange={setItems} searchable /> 
          {tab === "collection" ? (
            <TeamPicker player={p} selected={picked} max={size} busy={busy} onToggle={toggle} canPick={c=>!frontierReservationReason(p,c.id,facility)} note={c=>frontierReservationReason(p,c.id,facility)}/>
          ) : (
            <CompetitivePicker player={p} max={size} picked={picked} builds={builds} busy={busy} canPick={c=>!frontierReservationReason(p,c.id,facility)} note={c=>frontierReservationReason(p,c.id,facility)} onChange={(ids, b) => { setPicked(ids); setBuilds(b); setItems(current => Object.fromEntries(Object.entries(current).filter(([id]) => ids.includes(id)))); }} />
          )}
        </div>
        <div className="tower-setup-footer">
          {problem && <p className="small frontier-problem" role="status">{problem}</p>}
          <button type="button" className="btn primary" disabled={busy || !!problem} onClick={() => onConfirm(picked,worn,format,type)}>
            {`Start ${free ? "(free run)" : `(${TOWER_TICKETS} ticket)`}`}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

const SHOP_COLLAPSED_KEY = "rivals.bpShop.collapsed.v1";
const readCollapsedGroups = () => { try { const v = JSON.parse(localStorage.getItem(SHOP_COLLAPSED_KEY) || "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch { return []; } };

function TowerShop({ player: p, busy, onClose, onBuy }) {
  const [showBPInfo, setShowBPInfo] = useState(false);
  const [expanded, setExpanded] = useState(null);
  const [pending, setPending] = useState(null);
  const [collapsed, setCollapsed] = useState(readCollapsedGroups);
  const toggleGroup = (group) => setCollapsed((now) => {
    const next = now.includes(group) ? now.filter((g) => g !== group) : [...now, group];
    try { localStorage.setItem(SHOP_COLLAPSED_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
    return next;
  });
  const t = towerOf({ ...p, tower: p.tower });
  const left = bpLeftToday(p);
  return createPortal(
    <>
    <div className="catch-summary-backdrop" onClick={onClose}>
      <div className="panel catch-summary battle-setup frontier-shop" role="dialog" aria-modal="true" aria-label="Battle Points shop" onClick={(e) => e.stopPropagation()}>
        <div className="catch-summary-heading">
          <span className="eyebrow">BP SHOP</span>
          <div className="frontier-shop-header-actions">
            <button type="button" className="icon-button" aria-label="How Battle Points work" aria-expanded={showBPInfo} aria-controls="frontier-bp-info" onClick={() => setShowBPInfo(v => !v)}><Icon name="info" size={22}/></button>
            <button type="button" className="icon-button" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
          </div>
        </div>
        <h2 className="frontier-shop-balance" aria-label={`${t.bp || 0} Battle Points`}><span className="status-chip frontier-bp">{(t.bp || 0).toLocaleString()} BP</span></h2>
        <section id="frontier-bp-info" className="frontier-bp-info panel" aria-label="Battle Points rules" hidden={!showBPInfo}><strong>How Battle Points work</strong><p className="muted small">Earn Battle Points in the Battle Frontier. The Tower pays 1 for each win, {BP_PER_ROUND} extra for finishing a round and 10 for beating the Frontier Brain; the Factory and the Hall pay when you finish a round ({FACTORY_BRAIN_BP} for Thorton, {HALL_BRAIN_BP} for Argenta). {p.frontierExpansion === 1 && `Castle and Arcade pay 1 BP per win plus ${BP_PER_ROUND} for a round clear. `}You can earn {left} more today. After that, Tower wins pay ₽{CAPPED_MONEY_PER_WIN} each, plus ₽{CAPPED_MONEY_PER_ROUND.toLocaleString()} every 7th win, and Factory and Hall rounds pay Pokédollars too.</p></section>
        {[...new Set(Object.values(TOWER_SHOP).map((e) => e.group))].map((group) => {
          const open = !collapsed.includes(group);
          return (
          <section key={group} className="frontier-shop-group" aria-label={group}>
            <h3>
              <button type="button" className="frontier-shop-group-toggle" aria-expanded={open} onClick={() => toggleGroup(group)}>
                <span>{group}</span>
                <Icon name="chevron" size={16} className={open ? "frontier-shop-chevron open" : "frontier-shop-chevron"} />
              </button>
            </h3>
            {open && <ul className="frontier-shop-list">
              {Object.entries(TOWER_SHOP).filter(([, e]) => e.group === group).map(([id, e]) => {
                const afford = (n) => (t.bp || 0) >= e.bp * n;
                return (
                  <li key={id}>
                    <button type="button" className="frontier-shop-item" aria-expanded={expanded === id} onClick={() => setExpanded(expanded === id ? null : id)}>
                      <ItemIcon id={id} size={32} />
                    <span>
                      <strong>{ITEMS[id]?.name || id}</strong>
                      <small>{p.items?.[id] ? `You have ${p.items[id]}` : "None yet"}</small>
                    </span>
                    </button>
                    <span className="frontier-buy">
                      <button type="button" className="btn secondary" disabled={busy || !afford(1)} onClick={() => setPending({ id, quantity: 1, cost: e.bp })}>{e.bp} BP</button>
                    </span>
                    {expanded === id && <p className="frontier-shop-description">{ITEMS[id]?.text || "No description available."}</p>}
                  </li>
                );
              })}
            </ul>}
          </section>
          );
        })}
      </div>
    </div>
      {pending && (
        <div className="modal-backdrop bp-confirm-backdrop" onClick={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) setPending(null); }}>
          <div className="panel modal buy-confirm bp-confirm" role="dialog" aria-modal="true" aria-labelledby="bp-confirm-title" onClick={(e) => e.stopPropagation()}>
            <div className="buy-confirm-item">
              <ItemIcon id={pending.id} size={48} />
              <div>
                <h2 id="bp-confirm-title">Buy {ITEMS[pending.id]?.name || pending.id}?</h2>
                <p className="muted">{ITEMS[pending.id]?.text || ""}</p>
              </div>
            </div>
            <dl className="buy-confirm-balance">
              <div><dt>Cost</dt><dd>{(pending.cost * pending.quantity).toLocaleString()} BP</dd></div>
              <div><dt>Your Battle Points</dt><dd>{(t.bp || 0).toLocaleString()} BP</dd></div>
              <div><dt>After this</dt><dd>{((t.bp || 0) - pending.cost * pending.quantity).toLocaleString()} BP</dd></div>
            </dl>
            <div className="button-row">
              <button type="button" className="btn secondary" onClick={() => setPending(null)}>Cancel</button>
              <button type="button" className="btn primary" autoFocus disabled={busy || (t.bp || 0) < pending.cost * pending.quantity} onClick={() => { const b = pending; setPending(null); onBuy(b.id, b.quantity); }}>Confirm</button>
            </div>
          </div>
        </div>
      )}
    </>,
    document.body,
  );
}

// Shown after each Tower battle instead of the usual rewards card.
export function TowerResult({ result, trainer, totalBp, busy, error, onNext, onDone }) {
  if (!result) return null;
  const inRound = ((result.wins - 1) % BATTLES_PER_ROUND) + 1;
  const round = towerRound(result.wins - 1);
  const newBest = !result.lost && result.best === result.wins && result.wins > 1;
  return (
    <FrontierResultCard
      label="Battle Tower result"
      lost={result.lost}
      trainer={trainer}
      title={result.lost ? "Streak over" : result.roundDone ? `Round ${round} complete!` : `Battle ${result.battle} won!`}
      subtitle={result.lost
        ? `You won ${result.wins} in a row. Best streak: ${result.best}.`
        : result.symbol
          ? `You beat the Frontier Brain and earned the ${result.symbol === "gold" ? "Gold" : "Silver"} Symbol!`
          : `${trainer?.name ? `Defeated ${trainer.name}.` : ""}`.trim() || `${result.wins} in a row.`}
      bp={result.bp}
      total={totalBp}
      moneyNote={result.money > 0 ? { amount: `₽${result.money.toLocaleString()}` } : null}
      progress={{ done: result.roundDone ? BATTLES_PER_ROUND : inRound, total: BATTLES_PER_ROUND, text: result.roundDone ? `Round ${round} cleared` : `Round ${round} · ${inRound} of ${BATTLES_PER_ROUND} battles` }}
      streak={result.wins}
      best={result.best}
      newBest={newBest}
      busy={busy}
      error={error}
      onNext={onNext}
      onDone={onDone}
    />
  );
}
