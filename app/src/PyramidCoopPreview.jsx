// Co-op controller: all run choices go through the shared authoritative room.
// Uses the ordinary Pyramid picker/map/rewards/bag and doubles simulator UI.
import React,{useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {Icon,Sprite} from "./art";
import DoublesStage from "./DoublesStage";
import PyramidCoopRun from "./PyramidCoopRun";
import PyramidEntryPicker from "./PyramidEntryPicker";
import PyramidExpeditionResult from "./PyramidExpeditionResult";
import FfaControls from "./FfaControls";
import {quadsAsDoubles} from "./quads-view.js";
import "./pyramid-coop-preview.css";

const endpoint="pyramid/coop";
export default function PyramidCoopPreview({api,me,account,pyramid,onSaveMoves,onClose}){
 const [data,setData]=useState(null),[room,setRoom]=useState(null),[friend,setFriend]=useState(""),[picker,setPicker]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(""),[presenting,setPresenting]=useState(false),[confirm,setConfirm]=useState(false),[review,setReview]=useState(null);
 const busyNow=useRef(false),mounted=useRef(true),mutation=useRef(0),contentRef=useRef(null);
 useEffect(()=>{
   mounted.current=true;let loading=false;
   const poll=async()=>{
     if(loading||busyNow.current||document.hidden)return;
     loading=true;const version=mutation.current;
     try{const next=await api(endpoint);if(mounted.current&&!busyNow.current&&mutation.current===version){setData(next);setRoom(prev=>next.room&&prev?.id===next.room.id&&prev.revision>next.room.revision?prev:next.room);}}
     catch(e){if(mounted.current)setError(e.message);}
     finally{loading=false;}
   };
   poll();const timer=setInterval(poll,1500);
   document.addEventListener("visibilitychange",poll);
   return()=>{mounted.current=false;clearInterval(timer);document.removeEventListener("visibilitychange",poll);};
 },[api]);
 useEffect(()=>{if(contentRef.current)contentRef.current.scrollTop=0;},[room?.id,room?.phase,room?.floor,review]);
 async function action(action,extra={}){
   if(busyNow.current)return {ok:false,error:"Another action is in progress."};
   busyNow.current=true;mutation.current++;setBusy(true);setError("");
   try{const result=await api(endpoint,{action,...(room?{id:room.id}:{}),...extra});if(mounted.current)setRoom(result.room);return {ok:true};}
   catch(e){if(mounted.current)setError(e.message);return {ok:false,error:e.message};}
   finally{busyNow.current=false;mutation.current++;if(mounted.current)setBusy(false);}
 }
 const selected=room?.rosters?.find(r=>r.name===me);
 const battle=room?.battle&&review!==room.floor&&!(room.phase==="reward"&&selected?.ready)?room.battle:null;
 const close=async()=>{if(room?.accountMode&&room.committed&&room.phase!=="result"){if((await action("pause")).ok)onClose();}else onClose();};
 const entryPyramid={...pyramid,...data?.pyramid,ascensionVersion:undefined};
 if(picker&&room?.phase==="setup"&&!selected?.team.length)return <PyramidEntryPicker pyramid={entryPyramid} busy={busy} onSaveMoves={onSaveMoves} onClose={()=>setPicker(false)} onConfirm={async(species,choices)=>{const result=await action("roster",{species,choices});if(result.ok)setPicker(false);return result;}}/>;
 const actionable=room&&["setup","route","reward"].includes(room.phase)&&room.personalRun;
 const active=!!battle||!!actionable;
 const trainerCards=room&&room.phase!=="result"&&<section className={"coop-pyramid-members"+(actionable?" is-compact":"")} aria-label="Co-op trainers">
   {room.rosters.map(r=><article key={r.name} data-ready={!!r.ready}><div className="coop-member-status"><strong title={r.name}>{r.name===me?"You":r.name}</strong><small>{r.ready?"Ready":room.phase==="invite"?"Invited":room.phase==="setup"?(r.team.length?"Choosing boon":"Choosing team"):room.phase==="reward"?"Choosing rewards":"Choosing path"}</small></div><div className="coop-pyramid-sprites">{r.team.map(m=><span title={m.name} key={m.species}><Sprite species={m.species} size={actionable?21:30}/></span>)}</div></article>)}
 </section>;
 const label="Battle Pyramid Doubles";
 return createPortal(<div className={`catch-summary-backdrop pyramid-mastery-backdrop coop-pyramid-backdrop${battle?" is-battle":active?" is-run":""}`} data-pyramid-entry-flow="true"><section className={`panel catch-summary pyramid-mastery-dialog coop-pyramid-dialog${battle?" is-battle":active?" is-run":""}`} role="dialog" aria-modal="true" aria-label={label}>
  <header className="coop-pyramid-header"><div><small>CO-OP · {room?"FLOOR "+room.floor:"2 TRAINERS"}</small><h2>Battle Pyramid Doubles</h2></div><button type="button" className="icon-button" aria-label="Save and close co-op" disabled={busy} onClick={close}><Icon name="close" size={20}/></button></header>
  <div ref={contentRef} className="pyramid-mastery-scroll coop-pyramid-content">
    {error&&<p role="alert" className="battle-action-error">{error}</p>}
    {room?.accountMode&&room.committed&&room.phase!=="result"&&<>
      {room.paused?.[me]&&<button className="btn primary" disabled={busy} onClick={()=>action("resume")}>Resume shared climb</button>}
      {room.paused?.[room.partner]&&<p className="coop-route-consensus" role="status">{room.partner} paused the climb. No automatic moves.</p>}
    </>}
    {!data?<p>Loading shared expedition…</p>:!room?<>
      <h3>Invite a friend</h3>
      <p className="muted small">Three Pokémon each. One shared path. Each trainer controls their own battler.</p>
      <section className="panel pyramid-event"><p className="small">Your first daily Pyramid climb costs 1 ticket; later climbs are free. Each trainer keeps their own resources and eligible BP.</p></section>
      <div className="coop-pyramid-choices">{data.friends.map(name=><button className="btn secondary" type="button" key={name} aria-pressed={friend===name} onClick={()=>setFriend(name)}><Icon name="friends" size={18}/>{name}</button>)}</div>
      <button type="button" className="btn primary" disabled={busy||!friend} onClick={()=>action("invite",{friend})}>Invite {friend||"friend"}</button>
    </>:<>
      {!battle&&!actionable&&trainerCards}
      {room.phase==="invite"?(room.guest===me?<><p>{room.host} invited you to a co-op climb.</p><button className="btn primary" disabled={busy} onClick={()=>action("accept")}>Accept invitation</button></>:<p role="status">Waiting for {room.guest} to accept…</p>):null}
      {room.phase==="setup"&&!selected?.team.length&&<section className="panel pyramid-event"><h3>Choose your three starters</h3><p className="muted small">Your permanent Pyramid builds are used. Co-op is Ascension 0.</p><button className="btn primary" disabled={busy} onClick={()=>setPicker(true)}>Select team</button></section>}
      {battle&&<section className="coop-pyramid-battle" aria-label="Co-op Pyramid battle">
        <DoublesStage key={room.id+":"+room.floor} battle={quadsAsDoubles(battle)} friendBalls youSlot={0} playIntro={false} onPresentationChange={setPresenting}/>
        {battle.ended&&presenting?<p role="status">Finishing the battle…</p>:<FfaControls battle={battle} busy={busy||!!room.paused?.[me]} presenting={presenting} error={error} onChoose={choice=>action("move",{choice,choiceVersion:battle.choiceVersion})} onForfeit={()=>setConfirm(true)} onDone={()=>battle.ended?setReview(room.floor):close()} resultActions={<button className="btn primary" disabled={busy} onClick={()=>setReview(room.floor)}>Review floor results</button>}/>}
      </section>}
      {!battle&&actionable&&<PyramidCoopRun key={room.id+":"+room.phase+":"+room.floor+":"+room.personalRun.phase} room={room} account={account} busy={busy} error={error} summary={review===room.floor} trainerCards={trainerCards} onPersonal={choice=>action("personal",{choice,personalRevision:room.personalRevision})} onBoon={boonId=>action("boon",{boonId})} onRoute={(nodeId,lead)=>action("route",{nodeId,lead})} onReady={(nodeId,lead)=>action("ready",{personalRevision:room.personalRevision,nodeId,lead})}/>}
      {!battle&&room.phase==="result"&&(room.lastRun?<PyramidExpeditionResult showFinalTeam last={room.lastRun} best={room.lastRun.cleared} totalBP={room.walletBP} owner={account.trainerId||me} onDone={()=>action("close")}/>:<><h3>{room.won?"Shared summit reached":"Expedition ended"}</h3><button className="btn primary" disabled={busy} onClick={()=>action("close")}>Done</button></>)}
      {!battle&&["invite","setup","route","reward"].includes(room.phase)&&<button className="btn ghost" disabled={busy} onClick={()=>room.committed?setConfirm(true):room.floor===1&&["invite","setup"].includes(room.phase)?action("close"):setConfirm(true)}>{room.committed?"Quit shared expedition":room.floor===1&&["invite","setup"].includes(room.phase)?"Cancel invitation":"Quit shared expedition"}</button>}
    </>}
  </div>
  <footer className="coop-pyramid-footer"><button type="button" className="btn secondary" disabled={busy} onClick={close}>{room?"Save & pause":"Back"}</button></footer>
  {confirm&&createPortal(<div className="catch-summary-backdrop"><section className="panel catch-summary pyramid-end-dialog" role="dialog" aria-modal="true" aria-label="Confirm ending shared climb"><span className="pyramid-end-icon unsafe"><Icon name="close" size={25}/></span><h2>End the shared climb?</h2><p>Both trainers will leave the expedition. Each keeps secured BP and loses BP still at risk. This cannot be undone.</p><button className="btn danger" disabled={busy} onClick={async()=>{const result=await action(room.accountMode?"quit":"abandon",room.accountMode?{confirm:true}:{});if(result.ok)setConfirm(false);}}>End climb for both</button><button className="btn secondary" disabled={busy} onClick={()=>setConfirm(false)}>Keep playing</button></section></div>,document.body)}
 </section></div>,document.body);
}
