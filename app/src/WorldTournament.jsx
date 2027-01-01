import { competitiveUnavailable, competitiveUnavailableReason } from "../shared/friend-battle.js";
import { FrontierFormat,TeamLeadLabels } from "./FrontierFormat";
import { formatOf,formatTeamSize } from "../shared/frontier-formats.js";
import { cupClears } from "../shared/world-tournament.js";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon, Sprite, TrainerPic } from "./art";
import { AppSelect, BackButton } from "./ui";
import TeamPicker from "./TeamPicker";
import RosterOrder,{rosterMonView} from "./RosterOrder";
import BattleItems, { battleChoices } from "./BattleItems";
import { CompetitivePicker, SourceTabs } from "./Builds";
import { cupLabel, cupOpen, CUP_ROUNDS, REGIONAL_CUPS, tournamentOpponents, tournamentTeam, isCompetitiveWorld, TOURNAMENT_COMPETITIVE_RULES } from "../shared/world-tournament.js";
import { tournamentStrategy } from "../shared/tournament-competitive-rosters.js";
import "./world-tournament.css";
import BattleVenue from "./BattleVenue";
import {FrontierGuide,FrontierGuideButton,frontierGuideSeen,readFrontierGuide} from "./FrontierGuide";

export function WorldTournamentCard({ busy, invites, onOpen }) {
  return <BattleVenue kind="tournament" title="World Tournament" glyph="crown" artwork={<span className="tournament-orbit"><Icon name="battle" size={82}/></span>} label="View tournaments" disabled={busy} invites={invites} onOpen={onOpen}/>;
}
function TournamentTeamPicker({ player, busy, onClose, onPick, size:initialSize = 3,cup=null,lockedFormat=null }) {
  const canChoose=player.frontierDoubles===1&&lockedFormat==null;
  const [format,setFormat]=useState(lockedFormat||(cup==="world"&&!cupOpen(player,cup)&&cupOpen(player,cup,"doubles")?"doubles":"singles"));
  const size=initialSize===6?6:formatTeamSize(format);
  const [ids,setIds] = useState([]);
  const [builds,setBuilds] = useState({});
  const [items,setItems] = useState({});
  const [source,setSource] = useState("collection");
  const toggle = id => {
    setItems(prev => Object.fromEntries(Object.entries(prev).filter(([key])=>key !== id)));
    setBuilds(prev => Object.fromEntries(Object.entries(prev).filter(([key])=>key !== id)));
    setIds(prev => prev.includes(id) ? prev.filter(key=>key !== id) : prev.length < size ? [...prev,id] : prev);
  };
  const worn = battleChoices(ids,builds,items);
  let problem;
  try { if(cup&&!cupOpen(player,cup,format))throw Error("Win all four regional cups in this format first."); if(ids.length!==size&&player.frontierDoubles===1)throw Error(`Choose ${size} Pokémon (${ids.length} chosen).`); tournamentTeam(player,ids,worn,size); } catch(error) { problem = error.message; }
  return createPortal(<div className="catch-summary-backdrop" onClick={onClose}>
    <div className="panel catch-summary battle-setup tower-setup frontier-team-picker" role="dialog" aria-modal="true" aria-label="Choose a tournament team" onClick={e=>e.stopPropagation()}>
      <div className="catch-summary-heading"><span className="eyebrow">{cup ? cupLabel(cup).toUpperCase() : "WORLD TOURNAMENT"}</span><div className="frontier-guide-controls"><FrontierGuideButton facility={cup?"tournament-solo":"tournament-friends"} account={player} busy={busy}/><button type="button" className="icon-button" onClick={onClose} aria-label="Close team picker"><Icon name="close" /></button></div></div>
      <div className="tower-setup-scroll">
        <h2>{size === 6 ? "Register your six" : "Choose your team"}</h2>
        {canChoose&&<><FrontierFormat value={format} disabled={busy} singlesLocked={cup==="world"&&!cupOpen(player,cup)} doublesLocked={cup==="world"&&!cupOpen(player,cup,"doubles")} onChange={f=>{setFormat(f);setIds([]);setBuilds({});setItems({})}}/><small className="frontier-format-summary">{cup==="world"?(format==="doubles"?"Doubles championship":"Singles championship"):`${format==="doubles"?"Doubles":"Singles"} clears: ${cupClears(player,format)[cup]?.wins||0}`}</small></>}
        {lockedFormat&&<small className="frontier-format-summary">{format==="doubles"?"Doubles":"Singles"} bracket</small>}
        <p className="muted small frontier-picker-limits">{size} different Pokémon · Lv. 50 · Unique held items{size===6?` · Bring ${formatTeamSize(format)} per match`:""}</p>
        {size===4&&<TeamLeadLabels/>}
        <div className={`ix-strip tower-strip${size === 6 ? " world-register-strip" : size===4?" doubles-slots":""}`}>{Array.from({length:size},(_,i)=>{
          const mon = player.party.find(p => p.id === ids[i]);
          return mon ? <button type="button" key={i} className="ix-slot on" aria-label={`Remove ${mon.nickname || mon.species}`} onClick={()=>toggle(mon.id)}><Sprite species={mon.species} shiny={mon.shiny} form={mon.form} gender={mon.gender} size={38}/></button>
            : <span className="ix-slot" key={i} aria-hidden="true">+</span>;
        })}</div>
        {ids.length>=2&&<div className="roster-order-action"><small>{ids.length}/{size} selected</small><RosterOrder ids={ids} getMon={id=>rosterMonView(player,id,{builds,items})} onOrder={setIds} busy={busy} leadCount={size===6?0:format==="doubles"?2:1}/></div>}
        <SourceTabs value={source} onChange={setSource} />
        <BattleItems player={player} picked={ids} builds={builds} items={items} onChange={setItems} searchable />
        {source === "collection" ? <TeamPicker player={player} selected={ids} max={size} onToggle={toggle} busy={busy} canPick={mon=>!competitiveUnavailable(player, mon.id)}/>
          : <CompetitivePicker player={player} max={size} picked={ids} builds={builds} busy={busy} previewRoster={size === 6} onChange={(next,worn)=>{setIds(next);setBuilds(worn);setItems(prev=>Object.fromEntries(Object.entries(prev).filter(([id])=>next.includes(id))));}} />}
      </div>
      <div className="tower-setup-footer">{problem && <p className="small frontier-problem" role="status">{problem}</p>}<button className="btn primary" disabled={busy || !!problem} onClick={()=>onPick(ids,worn,format)}>{size === 6 ? "Register roster" : "Lock team"}</button></div>
    </div>
  </div>,document.body);
}
const roundName = (cup,i) => cup === "world" ? ["Opening round","Quarterfinal","Semifinal","Final"][i] : CUP_ROUNDS[i];
const cupMotif = { kanto:"01", johto:"02", hoenn:"03", sinnoh:"04", world:"★" };
function CupGlyph({ size }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 3h10v7a5 5 0 0 1-10 0V3ZM7 5H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4m-5 4v5m-4 1h8"/>
  </svg>;
}
function CupRound({ trainer, label, state, strategy }) {
  return <li className="cup-round" data-state={state || undefined} aria-current={state === "Up next" ? "step" : undefined}>
    <span className="cup-round-node" aria-hidden="true">{state === "Won" ? "✓" : state === "Up next" ? "◆" : "◇"}</span>
    <div className="cup-round-card"><TrainerPic pic={trainer.pic} size={44}/><div><small>{label}</small><strong>{trainer.name}</strong>{strategy && <small className="cup-round-strategy">{strategy}</small>}</div>
      {state && <span className="cup-round-state">{state}</span>}
    </div>
  </li>;
}
const niceOutcome = (result,player) => result.reason === "cancelled" ? "Invitation closed" : result.reason === "expired" ? "Bracket expired" : result.reason === "cpu" ? "A CPU trainer won" : result.winner === player.name ? "You won" : result.winner ? `${result.winner} won` : "Draw";
function TournamentBracket({ b, name, busy, onAction, onPlay, onRoom }) {
  const invited = !b.joined;
  return <section className="panel tournament-bracket cup-friend-detail" aria-label={`Bracket hosted by ${b.host}`}>
    <header><h3>{name === b.host ? "Your bracket" : `${b.host}’s bracket`}</h3><span className="status-chip">{b.result ? "Complete" : formatOf(b)==="doubles"?"Private · Doubles":"Private"}</span></header>
    {(b.result||!b.accepted)&&<p>{b.result ? niceOutcome(b.result,{name}) : invited ? `${b.host} invited you to a four-trainer bracket.` : "Waiting for friends to accept."}</p>}
    {!b.result && <ol className="tournament-match-list">
      {b.matches.map((match,i)=><li key={i}><div><small>{match.final ? "Final" : `Semifinal ${i+1}`}</small><strong>{match.seats.map(seat=>seat.cpu ? `${seat.label} (CPU)` : seat.label === name ? "You" : seat.label).join(" vs. ")}</strong></div>
        {match.done && <small className="tournament-qualified">{match.winner === name ? "You won" : match.winner || "Draw"}</small>}
      </li>)}
    </ol>}
    {!b.result && b.joined && !b.readyToPlay && <p className="muted small">{b.players.filter(p=>p.ready).length}/{b.players.length} teams ready</p>}
    {!b.result && <div className="tournament-buttons">
      {invited && <button className="btn primary" disabled={busy} onClick={()=>onAction("join",b)}>Accept invitation</button>}
      {b.joined && !b.ready && <button className="btn primary" disabled={busy} onClick={()=>onAction("pick",b)}>Choose team</button>}
      {b.readyToPlay && b.match?.cpu && <button className="btn primary" disabled={busy} onClick={()=>onPlay("tournament/friends/next",{id:b.id})}>{b.match.final ? "Play CPU final" : "Play semifinal"}</button>}
      {b.readyToPlay && b.match && !b.match.cpu && !b.match.room && <button className="btn primary" disabled={busy || b.queued} onClick={()=>onAction("final",b)}>{b.queued ? "Waiting for your opponent" : b.match.final ? "Ready for the final" : "Ready for the semifinal"}</button>}
      {b.match?.room && <button className="btn primary" disabled={busy} onClick={()=>onRoom(b.match.room)}>{b.match.final ? "Enter final" : "Enter semifinal"}</button>}
      {!b.match?.room && (!b.accepted || b.match) && <button className="btn secondary" disabled={busy} onClick={()=>onAction("leave",b)}>{invited ? "Decline" : b.accepted ? "Withdraw" : "Cancel invite"}</button>}
    </div>}
  </section>;
}
function WorldLineupPicker({ player, run, preview, busy, onClose, onPlay }) {
  const [ids,setIds] = useState([]);
  const size=formatTeamSize(formatOf(run)),doubles=size===4;
  const selection = ids.map(id=>run.team.find(mon=>mon.id===id));
  const pool = run.team.map(row=>player.party.find(mon=>mon.id===row.id)).filter(Boolean);
  const heading = useRef(null);
  useEffect(()=>{
    const prev = document.activeElement;
    heading.current?.focus({ preventScroll:true });
    return ()=>{ if (prev?.isConnected) prev.focus({ preventScroll:true }); };
  },[]);
  return createPortal(<div className="catch-summary-backdrop" onClick={onClose}>
    <div className="panel catch-summary battle-setup tower-setup frontier-team-picker world-lineup-picker" role="dialog" aria-modal="true" aria-labelledby="world-lineup-title" onClick={e=>e.stopPropagation()} onKeyDown={e=>{if(e.key==="Escape" && !busy)onClose();}}>
      <div className="catch-summary-heading"><span className="eyebrow">WORLD CHAMPIONSHIP</span><div className="frontier-guide-controls"><FrontierGuideButton facility="tournament-solo" account={player} busy={busy}/><button type="button" className="icon-button" onClick={onClose} aria-label="Close team preview"><Icon name="close"/></button></div></div>
      <div className="tower-setup-scroll">
        <h2 id="world-lineup-title" tabIndex={-1} ref={heading}>Team preview</h2>
        <div className="world-lineup-trainer"><TrainerPic pic={preview.trainer.pic} size={44}/><span><small>{roundName("world",preview.match)}</small><strong>{preview.trainer.name}</strong></span></div>
        <ul className="world-lineup-grid" aria-label="Opponent’s six Pokémon">{preview.roster.map(({species})=><li key={species}><Sprite species={species} size={34}/><span>{species}</span></li>)}</ul>
        <div className="world-lineup-section"><h3>Choose your {doubles?"four":"three"}</h3><span className="status-chip">{ids.length}/{size}</span></div>
        <p className="muted small frontier-picker-limits">{doubles?"First two lead":"First pick leads"} · Opponent lineup locked</p>
        {ids.length>=2&&<div className="roster-order-action"><RosterOrder ids={ids} getMon={id=>{const choice=run.team.find(m=>m.id===id)?.build;return rosterMonView(player,id,{builds:{[id]:typeof choice==="string"?choice:choice?.buildId},items:choice&&typeof choice==="object"&&Object.hasOwn(choice,"item")?{[id]:choice.item}:{}});}} onOrder={setIds} busy={busy} leadCount={doubles?2:1}/></div>}
        <div className="world-lineup-grid" role="group" aria-label="Your registered Pokémon">{pool.map(mon=>{
          const i = ids.indexOf(mon.id);
          const label = mon.nickname || mon.species;
          const unavailable = competitiveUnavailable(player, mon.id);
          return <button key={mon.id} type="button" aria-pressed={i >= 0} aria-label={i >= 0 && i < (doubles?2:1) ? `${label}, lead` : i > 0 ? `${label}, slot ${i+1}` : label} disabled={busy || unavailable || (i < 0 && ids.length === size)} onClick={()=>setIds(old=>old.includes(mon.id) ? old.filter(id=>id !== mon.id) : [...old,mon.id].slice(0,size))}>
            {i >= 0 && <span className="world-lineup-order" aria-hidden="true">{i < (doubles?2:1) ? "Lead" : i+1}</span>}
            <Sprite species={mon.species} shiny={mon.shiny} form={mon.form} gender={mon.gender} size={34}/><span>{label}</span>{unavailable&&<small>{competitiveUnavailableReason(player,mon.id)}</small>}
          </button>;
        })}</div>
      </div>
      <div className="tower-setup-footer"><button className="btn primary" disabled={busy || selection.length !== size || run.team.some(m=>competitiveUnavailable(player,m.id))} onClick={()=>onPlay("tournament/solo/next",{ runId:run.id, match:preview.match, ids })}>Start match</button></div>
    </div>
  </div>,document.body);
}
export default function WorldTournament({ player, busy, signedIn, brackets, friends, onBack, onSetup, onPlay, onFriend, onRoom, initialMode }) {
  const [mode,setMode] = useState(initialMode || "solo");
  const [cup,setCup] = useState(null);
  const [picking,setPicking] = useState(null);
  const [invitees,setInvitees] = useState([]);
  const [inviteFormat,setInviteFormat]=useState("singles");
  const [checking,setChecking] = useState(false);
  const [showPreview,setShowPreview] = useState(false);
  const selectedCard = useRef(null);
  const pageRef=useRef(null);
  const [firstGuide,setFirstGuide]=useState(null);
  const guideFacility=mode==="solo"?"tournament-solo":"tournament-friends";
  useEffect(()=>{
    setFirstGuide(frontierGuideSeen(guideFacility,player)?null:guideFacility);
  },[guideFacility,player.trainerId,player.name]);
  const closeGuide=()=>{
    if(firstGuide)readFrontierGuide(firstGuide,player);
    setFirstGuide(null);
  };
  const run = player.tournament?.run;
  const selected = run?.cup || cup;
  const competitive = player.worldTournamentCompetitive === 1;
  const preview = player.tournamentMatchPreview;
  const activeFriends = brackets.filter(b=>!b.result);
  const pastFriends = brackets.filter(b=>b.result);
  useEffect(()=>{ setMode(initialMode || "solo"); },[initialMode]);
  useLayoutEffect(()=>{
    const card = selectedCard.current;
    if (mode !== "solo" || !card) return;
    // When an earlier card closes, keep the newly selected header out from
    // under the sticky page title. Otherwise leave the user's scroll alone.
    const frame = requestAnimationFrame(()=>{
      const header = card.closest(".tournament-page")?.querySelector(".subpage-heading");
      const top = card.getBoundingClientRect().top;
      if (top < (header?.getBoundingClientRect().bottom ?? 0) || top > window.innerHeight * .64) {
        card.scrollIntoView({block:"start",behavior:"instant"});
      }
    });
    return ()=>cancelAnimationFrame(frame);
  },[selected,mode]);
  const execute = async(fn) => {
    if (checking) return;
    setChecking(true);
    try { return await fn(); } finally { setChecking(false); }
  };
  return <section className="region-browser tournament-page" ref={pageRef}>
    <header className="subpage-heading tournament-heading"><BackButton label="Back to Battles" onClick={onBack}/><h1 className="page-title"><Icon name="battle" size={24}/> World Tournament</h1><FrontierGuideButton facility={guideFacility} account={player} busy={busy} pageUnderlay/></header>
    <div className="tournament-tabs" role="group" aria-label="Tournament mode">
      <button className={`btn ${mode === "solo" ? "primary" : "secondary"}`} aria-pressed={mode === "solo"} onClick={()=>setMode("solo")}>Solo cups</button>
      <button className={`btn ${mode === "friends" ? "primary" : "secondary"}`} aria-pressed={mode === "friends"} onClick={()=>setMode("friends")}>Friends</button>
    </div>
    {mode === "solo" ? <>
      <section className="panel tournament-hero cup-lobby-hero">
        <span className="cup-hero-mark" aria-hidden="true"><CupGlyph size={112}/></span>
        <span className="eyebrow">{player.frontierDoubles===1?"LEVEL 50":"LEVEL 50 · SINGLES"}</span><h2>Regional Cups</h2><p className="cup-qualification-summary">Worlds: win all 4 cups{player.frontierDoubles===1?" in one format":""}.</p>
        <div className="cup-qualifiers" aria-label="Regional qualification">{REGIONAL_CUPS.map((id,i)=><span key={id} className={player.tournament?.clears?.[id] ? "earned" : ""}>
          <span aria-hidden="true">{player.tournament?.clears?.[id] ? "✓" : String(i+1).padStart(2,"0")}</span>{cupLabel(id).split(" ")[0]}
        </span>)}</div>
      </section>
      {[...REGIONAL_CUPS,"world"].map(id=>{
        const expanded = id === selected;
        const unlocked = cupOpen(player,id) || (player.frontierDoubles===1&&cupOpen(player,id,"doubles"));
        const clears = cupClears(player,run?.cup===id?formatOf(run):"singles")[id]?.wins;
        const harder = run ? run.rules === TOURNAMENT_COMPETITIVE_RULES : competitive;
        const chooseLineup = isCompetitiveWorld(run) && run.phase !== "battle";
        const playNext = ()=>chooseLineup ? setShowPreview(true) : onPlay("tournament/solo/next",{});
        const titleId = `tournament-cup-${id}-title`, triggerId = `tournament-cup-${id}-trigger`, detailId = `tournament-cup-${id}-detail`;
        return <section key={id} ref={expanded ? selectedCard : null} data-cup={id}
          className="panel tournament-cup-shell" data-expanded={expanded}>
          <h3 className="tournament-cup-heading" aria-labelledby={titleId}>
            <button id={triggerId} type="button" className="tournament-cup" disabled={!!run}
              aria-labelledby={titleId} aria-describedby={`${titleId}-status`}
              aria-expanded={expanded} aria-controls={expanded ? detailId : undefined}
              onClick={()=>setCup(expanded ? null : id)}>
              <span className="cup-list-emblem" aria-hidden="true">{cupMotif[id]}</span>
              <span><strong id={titleId}>{cupLabel(id)}</strong>
                <small id={`${titleId}-status`}>{expanded && run ? (formatOf(run)==="doubles"?"Doubles · In progress":"In progress")
                  : clears ? `${clears} clear${clears === 1 ? "" : "s"}`
                  : unlocked ? "Ready to enter" : id === "world" ? "Win all four regional cups"
                    : `Become ${id[0].toUpperCase()}${id.slice(1)} Champion`}</small></span>
              <Icon name="chevron" size={16}/>
            </button>
          </h3>
          {expanded && <div id={detailId} className="cup-detail-content tournament-cup-detail" role="region" aria-labelledby={titleId}>
            {harder && <div className="cup-rules-notice"><strong>{id === "world" ? (run?(formatOf(run)==="doubles"?"Register 6 · Bring 4":"Register 6 · Bring 3"):player.frontierDoubles===1?"Register 6 · Bring 3 or 4":"Register 6 · Bring 3") : run?(formatOf(run)==="doubles"?"Competitive Doubles":"Competitive Singles"):player.frontierDoubles===1?"Competitive Singles or Doubles":"Competitive Singles"}</strong></div>}
            {player.frontierDoubles===1&&!run&&<p className="muted small">Singles: {cupClears(player)[id]?.wins||0} clears · Doubles: {cupClears(player,"doubles")[id]?.wins||0} clears</p>}
            <ol className="cup-rounds" aria-label="Match order">{tournamentOpponents(player,id).map((trainer,i)=><CupRound key={trainer.id} trainer={trainer} label={roundName(id,i)} strategy={harder && id !== "world" && formatOf(run)!=="doubles" ? tournamentStrategy(id,trainer.id) : null} state={run ? i < run.wins ? "Won" : i === run.wins ? "Up next" : "" : ""}/>)}</ol>
            <div className="cup-rewards" aria-label="Cup rewards">
              <div><CupGlyph size={19}/><span><small>FIRST CLEAR</small><strong>{id === "world" ? "World Champion title" : "Trainer ID title"}</strong><small>{id === "world" ? "Hall of Fame team entry" : "Ribbons for your team"}</small></span></div>
              <div><Icon name="star" size={19}/><span><small>REPEAT CLEAR</small><strong>Up to {id === "world" ? 12 : 5} BP</strong><small>Shared daily cap</small></span></div>
            </div>
            <div className="tournament-buttons">{run ? <><button className="btn primary" disabled={busy || (chooseLineup && !preview)} onClick={playNext}>{run.phase === "battle" ? "Resume match" : chooseLineup ? "Preview opponent" : `Play ${roundName(id,run.wins).toLowerCase()}`}</button><button className="btn secondary" disabled={busy} onClick={()=>onSetup("tournament/solo/leave",{})}>Withdraw</button></>
              : <><button className="btn primary" disabled={busy || !unlocked} onClick={()=>setPicking({ cup:id })}>Enter cup</button><button className="btn secondary" onClick={()=>{ setCup(null); document.getElementById(triggerId)?.focus(); }}>Close details</button></>}</div></div>}
        </section>;
      })}
    </> : <>
      <section className="panel tournament-hero cup-lobby-hero"><span className="cup-hero-mark" aria-hidden="true"><Icon name="battle" size={112}/></span><span className="eyebrow">PRIVATE · LEVEL 50</span><h2>Friends bracket</h2><p className="cup-qualification-summary">Invite 1–3 friends · No BP</p>
        {signedIn && !activeFriends.length && <>
          {!!friends.length ? <div className="tournament-invite">
            {player.frontierDoubles===1&&<FrontierFormat value={inviteFormat} onChange={setInviteFormat} disabled={busy||checking}/>}
            <AppSelect label="Add a friend" value="" onChange={e=>{const name=e.target.value;if(name)setInvitees(list=>list.includes(name)||list.length>=3?list:[...list,name]);}}><option value="">Choose a friend</option>{friends.filter(f=>!invitees.includes(f.name)).map(f=><option key={f.name} value={f.name} disabled={invitees.length>=3}>{f.name}</option>)}</AppSelect>
            {invitees.length>0 && <div className="tournament-buttons">{invitees.map(name=><button key={name} type="button" className="btn secondary" aria-label={`Remove ${name}`} onClick={()=>setInvitees(list=>list.filter(x=>x!==name))}>{name} ×</button>)}</div>}
            <button className="btn primary" onClick={()=>execute(async()=>{const response=await onFriend("invite",{friends:invitees,...(inviteFormat==="doubles"?{format:inviteFormat}:{})});if(response?.ok)setInvitees([]);})} disabled={!invitees.length || checking || busy}>Send invite{invitees.length>1 ? "s" : ""}</button>
          </div> : <p className="muted">Add a friend from Battles to open a bracket.</p>}
        </>}
        {!signedIn && <p className="muted">Sign in to play a private bracket with a friend.</p>}
      </section>
      {signedIn && activeFriends.map(b=><TournamentBracket key={b.id} b={b} name={player.name} busy={busy || checking}
        onAction={(action,row)=>action==="pick" ? setPicking({friend:row.id}) : execute(()=>onFriend(action,{id:row.id}))} onPlay={onPlay} onRoom={onRoom}/>)}
      {signedIn && !!(player.tournament?.friendResults?.length || pastFriends.length) && <section className="panel tournament-bracket"><h3>Recent brackets</h3><ol className="tournament-match-list">{(player.tournament?.friendResults || []).slice(0,7).map(row=><li key={row.id}><strong>{{win:"Win",loss:"Loss",draw:"Draw"}[row.outcome]}</strong><small>{new Date(row.at).toLocaleDateString()}</small></li>)}</ol></section>}
    </>}
    {firstGuide&&<FrontierGuide facility={firstGuide} first underlay={pageRef.current} origin={pageRef.current?.querySelector(".frontier-guide-button")} onClose={closeGuide} onContinue={closeGuide}/>}
    {showPreview && isCompetitiveWorld(run) && preview && <WorldLineupPicker key={`${run.id}:${preview.match}`} player={player} run={run} preview={preview} busy={busy} onClose={()=>!busy && setShowPreview(false)} onPlay={onPlay}/>}
    {picking && <TournamentTeamPicker player={player} cup={picking.cup} lockedFormat={picking.friend?formatOf(activeFriends.find(b=>b.id===picking.friend)):null} size={competitive && picking.cup === "world" ? 6 : 3} busy={busy || checking} onClose={()=>setPicking(null)} onPick={(ids,builds,format)=>execute(async()=>{
      const response = picking.friend ? await onFriend("pick",{id:picking.friend,ids,builds}) : await onSetup("tournament/solo/start",{cup:picking.cup,ids,builds,...(format==="doubles"?{format}:{}),...(competitive ? { rules:TOURNAMENT_COMPETITIVE_RULES } : {})});
      if (response?.ok) setPicking(null);
    })}/>}
  </section>;
}
export function WorldTournamentResult({ battle, busy, error, onContinue, onDone }) {
  const { cup,friend,final,result,rules } = battle.tournament;
  const worldPreviewNext = !friend && cup === "world" && rules === TOURNAMENT_COMPETITIVE_RULES && result?.won && !result?.clear;
  return <section className="panel battle-rewards-card frontier-result tournament-result" aria-label="Tournament result">
    <span className="eyebrow">{friend ? "FRIENDS BRACKET" : cupLabel(cup).toUpperCase()}</span>
    <h3>{result?.draw ? "Draw" : result?.clear ? (friend ? "Bracket won!" : `${cupLabel(cup)} won!`) : result?.won ? (friend ? "Semifinal won!" : "You advance!") : "Eliminated"}</h3>
    {result?.first && <p>{cup === "world" ? "World Champion title earned. Your team was added to the Hall of Fame." : "Trainer ID title and team ribbons earned."}</p>}
    {!!result?.bp && <p><strong>+{result.bp} BP earned</strong></p>}
    {friend && !final && result?.won && <p>Check the bracket for your final opponent.</p>}
    {error && <p className="battle-action-error" role="alert">{error}</p>}
    {worldPreviewNext && <p>Return to the tournament to preview your next opponent and choose a fresh lineup.</p>}
    <div className="tournament-buttons">
      {!friend && result?.won && !result?.clear && <button className="btn primary" disabled={busy} onClick={onContinue}>{worldPreviewNext ? "Back to tournament" : "Play next match"}</button>}
      {!worldPreviewNext && <button className={`btn ${!friend && result?.won && !result?.clear ? "secondary" : "primary"}`} disabled={busy} onClick={onDone}>Back to tournament</button>}
    </div>
  </section>;
}
