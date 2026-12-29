import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./art";
import { avatarPortrait } from "./avatar";
import BattleStage from "./BattleStage";
import DoublesStage from "./DoublesStage";
import "./spectator-battle.css";
import { FRIEND_BATTLE_SPEED_LABEL } from "./battle-playback-preferences.js";
import { spectatorPerspective } from "./spectator-perspective.js";

// The normal stages own animation pacing and queue newly resolved events. Joining
// mid-battle starts at the current state, never replays the whole fight.
function legacyPresentation(view) {
  const side = (i) => (view.sides?.[i] || []).map((m,j) => m ? { ...m, id: `spectator:${i}:${j}:${m.name}`, publicHp: true, trainer: view.trainers[i] } : null);
  const a=side(0), b=side(1), doubles = a.length > 1 || b.length > 1;
  return { spectator:true, side:"p1", kind:"friend", format:doubles?"doubles":"singles", self:a[0], opponent:b[0], selfActive:a, opponentActive:b, turn:view.turn, ended:view.ended, winner:view.winner, events:[] };
}
export default function SpectatorView({ id, api, onClose }) {
  const [view,setView]=useState(null), [error,setError]=useState(""), [presenting,setPresenting]=useState(false), [perspective,setPerspective]=useState(0);
  const [mode,setMode]=useState(()=>{try{return localStorage.getItem("rivals.spectator-mode.v1")==="cinematic"?"cinematic":"classic"}catch{return "classic"}});
  const [result,setResult]=useState(false), [review,setReview]=useState(false);
  const [requestedPerspective,setRequestedPerspective]=useState(null);
  const changeMode=next=>{setMode(next);try{localStorage.setItem("rivals.spectator-mode.v1",next)}catch{}};
  // Wait for the last public event to finish playing, rather than announcing the
  // winner when the faster participants submit their final turn.
  useEffect(()=>{
    if(!view?.ended || presenting){setResult(false);return;}
    const timer=setTimeout(()=>setResult(true),900);
    return ()=>clearTimeout(timer);
  },[view?.ended,presenting,id]);
  useEffect(()=>{
    if(!presenting && requestedPerspective!==null){
      if(!view?.ended)setPerspective(requestedPerspective);
      setRequestedPerspective(null);
    }
  },[presenting,requestedPerspective,view?.ended]);
  const apiRef=useRef(api);apiRef.current=api;
  const closeRef=useRef(onClose);closeRef.current=onClose;
  const closeButton=useRef(null), dialogRef=useRef(null);
  useEffect(()=>{
    let active=true, timer, finished=false;
    const poll=async()=>{
      if (!active || finished) return;
      if (!document.hidden) {
        try {
          const next=await apiRef.current(`spectate/${encodeURIComponent(id)}`);
          if(active){setView(next);setError("");finished=!!next.ended;}
        }catch (e) {
          if(active){finished=e?.status===404||e?.status===403;setError(finished?"This battle is no longer available.":"Unable to reconnect to the battle.");}
        }
      }
      if(active&&!finished)timer=setTimeout(poll,1500);
    };
    poll();
    const before=document.activeElement;
    const overflow=document.body.style.overflow;
    document.body.style.overflow="hidden";
    closeButton.current?.focus();
    const key=e=>{if(e.key==="Escape"){e.preventDefault();closeRef.current?.();}if(e.key==="Tab"){const buttons=[...dialogRef.current.querySelectorAll("button:not([disabled])")];e.preventDefault();const i=buttons.indexOf(document.activeElement);buttons[(i+buttons.length+(e.shiftKey?-1:1))%buttons.length]?.focus();}};
    document.addEventListener("keydown",key);
    return ()=>{active=false;clearTimeout(timer);document.body.style.overflow=overflow;document.removeEventListener("keydown",key);before?.focus?.();};
  },[id]);
  const publicBattle=view && spectatorPerspective(view.presentation || legacyPresentation(view),perspective);
  const battle=publicBattle&&{...publicBattle,spectatorNeutralReverse:perspective===1,selfTrainer:view.trainers[perspective],opponentTrainer:view.trainers[1-perspective]};
  const avatarOf=name=>name===battle?.self?.trainer?battle.selfAvatar:battle?.opponentAvatar;
  const status=result?(view.winner?`${view.winner} won!`:"Battle ended"):view?.ended?"Playing final turn":view?`Live · Turn ${view.turn}`:error?"Unavailable":"Connecting…";
  const cinematic=mode==="cinematic";
  const resultShowing=result&&!review;
  return createPortal(
    <div ref={dialogRef} className={`spectator-screen spectator-${mode}${resultShowing?" spectator-result-screen":""}`} role="dialog" aria-modal="true" aria-label="Watch friend battle">
      <header className="spectator-header">
        <div><span className="spectator-kicker"><Icon name="battle" size={18}/> Spectating</span><h2>{view ? view.trainers.join(" vs ") : "Watching battle"}</h2></div>
        <button type="button" ref={closeButton} className="icon-button" aria-label="Close spectator view" onClick={onClose}><Icon name="close" /></button>
      </header>
      <div className="spectator-content">
        <div className="spectator-status"><span className="spectator-format">{battle?.format==="doubles"?"Doubles":"Singles"} <span className="spectator-pace" title="Fixed spectator playback speed">{FRIEND_BATTLE_SPEED_LABEL}</span></span><span role="status" className="spectator-live"><i className={result?"finished":""}/>{status}</span></div>
        {error&&<p role="status" className="spectator-error">{error}</p>}
        {!battle&&!error&&<p className="muted">Preparing battlefield…</p>}
        {battle&&resultShowing&&<SpectatorResult view={view} onClose={onClose} onReview={()=>setReview(true)}/>}
        {battle&&!resultShowing&&<div className="spectator-mode-control" role="group" aria-label="Spectator viewing mode">
          <button type="button" aria-pressed={!cinematic} onClick={()=>changeMode("classic")}>Classic</button>
          <button type="button" aria-pressed={cinematic} onClick={()=>changeMode("cinematic")}>Cinematic</button>
        </div>}
        {battle&&<section className="spectator-field" aria-label="Live battlefield" hidden={resultShowing}>
          {battle.format==="doubles"?<DoublesStage key={`${id}:${perspective}`} battle={battle} playIntro={false} onPresentationChange={setPresenting} friendBalls avatarOf={avatarOf} cinematic={cinematic}/>:<BattleStage battleKey={`${id}:${perspective}`} battle={battle} playIntro={false} onPresentationChange={setPresenting} friendBalls cinematic={cinematic}/>}
        </section>}
        {battle&&!cinematic&&!resultShowing&&!result&&<section className="spectator-match panel" aria-label="Switch spectator viewpoint">
          <small className="spectator-viewpoint-label">View from</small>
          {view.trainers.map((name,i)=><button key={i} type="button" aria-label={`Watch from ${name}'s side`} aria-pressed={perspective===i}
            className={`spectator-viewpoint${perspective===i?" selected":""}`} onClick={()=>{if(i!==perspective){if(presenting)setRequestedPerspective(i);else setPerspective(i);}else setRequestedPerspective(null);}}>
            <strong>{name}</strong><small>{perspective===i?"Near side · Viewing":requestedPerspective===i?"Switching after playback":"Far side"}</small>
          </button>)}
        </section>}
        {view&&!view.presentation&&!resultShowing&&<p className="muted spectator-note">Live position and HP only until the server supports animations.</p>}
        {battle&&!resultShowing&&<p className="muted spectator-note">{result?<button type="button" className="btn secondary" onClick={()=>setReview(false)}>View result</button>:cinematic?"Neutral stadium · Live battle recreation":"Watching live. The trainers control their own Pokémon."}</p>}
      </div>
    </div>,document.body);
}

function SpectatorResult({view,onClose,onReview}) {
  const winnerIndex=view.trainers.indexOf(view.winner);
  const avatars=[view.presentation?.selfAvatar||"red",view.presentation?.opponentAvatar||"red"];
  const balls=[view.presentation?.selfBalls,view.presentation?.opponentBalls];
  const status=i=>winnerIndex<0?"Draw":i===winnerIndex?"Winner":"Runner-up";
  return <section className="spectator-result" aria-label="Battle result">
    <div className="spectator-result-hero">
      <div className="spectator-result-kicker"><i/> FINAL RESULT <i/></div>
      {winnerIndex>=0?<><div className="spectator-winner-art"><div className="winner-halo"/><img src={avatarPortrait(avatars[winnerIndex])} alt=""/></div>
      <span className="spectator-winner-label">VICTORY</span><h2>{view.winner}</h2><p>Won the battle!</p></>:<><div className="spectator-draw-art"><Icon name="battle" size={58}/></div><h2>Draw</h2><p>Neither trainer won.</p></>}
      <span className="spectator-result-turns">{view.turn} {view.turn===1?"turn":"turns"} · Friend battle</span>
    </div>
    <div className="spectator-results-teams">
      {view.trainers.map((name,i)=><article key={i} className={`spectator-result-team${i===winnerIndex?" winning":""}`}><div><img src={avatarPortrait(avatars[i])} alt=""/><strong>{name}</strong><small>{status(i)}</small></div>
        {balls[i]?.length>0&&<p>{balls[i].filter(b=>b!=="fainted").length}/{balls[i].length} Pokémon remaining</p>}
      </article>)}
    </div>
    <div className="spectator-result-actions"><button className="btn secondary" type="button" onClick={onReview}>Final battlefield</button><button className="btn primary" type="button" onClick={onClose}>Done</button></div>
  </section>;
}
