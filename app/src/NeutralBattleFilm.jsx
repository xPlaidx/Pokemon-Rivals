import { FRIEND_BATTLE_PACING, FRIEND_BATTLE_SPEED_LABEL } from "./battle-playback-preferences.js";
import FilmMoveEffects from "./FilmMoveEffects";
import {filmPlan} from "./film-move-effects";
import React, {useEffect,useRef,useState} from "react";
import {spriteName,spriteUrl,spriteKey,spriteStyleFor} from "./sprites";
import {avatarPortrait} from "./avatar";
import {catalog} from "../shared/game-data.js";
import bounds from "./sprite-bounds.json";

const types = {electric:"#ffe66d",fire:"#ff8d50",water:"#62d4ff",ice:"#b8f6ff",grass:"#a5e975",psychic:"#fa9cdd",ghost:"#ad93ff",dark:"#a19cce",dragon:"#b69bff",fighting:"#ffbc97",rock:"#dcc29b",ground:"#f6d3a1",poison:"#d28bf2",steel:"#c6e7ee",bug:"#bdde82",flying:"#c2e6fc",normal:"#e9f2f9"};
const canon=s=>String(s||"").toLowerCase().replace(/[^a-z0-9]/g,"");
const moves=new Map(Object.values(catalog.moves).map(m=>[canon(m.name),m]));
const point=(side,slot,doubles)=>doubles
  ? {x:side==="left"?(slot===0?23:36):(slot===0?77:64),y:slot===0?66:88}
  : {x:side==="left"?28:72,y:76};
const alive=m=>m&&!m.fainted;

function FilmSprite({mon,doll,name}){
  const species=spriteName(mon,true),style=spriteStyleFor(species,"gen4");
  const key=spriteKey(species,{style}).split("/")[1];
  const bb=bounds[(style==="gen4"?"4":"")+(mon.shiny?"s":"n")+":"+key]||[8,8,88,88];
  const frame=style==="gen4"?80:64;
  const mid=(bb[0]+bb[2])/2;
  return doll?<img className="film-sprite" src={import.meta.env.BASE_URL+"emerald/battle/substitute/front.png"} alt={name+"’s substitute"} draggable={false}/>:<svg className="film-sprite" viewBox={`${mid-frame/2} ${bb[3]-frame+2} ${frame} ${frame}`} preserveAspectRatio="xMidYMax meet" role="img" aria-label={name}><image href={spriteUrl(species,{shiny:mon.shiny,style})} width="96" height="96"/></svg>;
}

function Fighter({mon,side,slot,doubles,acting,sequence,doll}) {
  const [hit,setHit]=useState(0);
  const last=useRef(mon);
  useEffect(()=>{
    if(mon&&last.current?.id===mon.id&&last.current?.species===mon.species&&mon.hp<last.current.hp) setHit(n=>n+1);
    last.current=mon;
  },[mon]);
  if(!mon)return null;
  const p=point(side,slot,doubles);
  const name=mon.name||mon.species;
  return <div className="film-fighter" data-side={side} data-slot={slot} data-fainted={!alive(mon)} data-charging={!!mon.hiddenWhileCharging&&!acting} data-doll={doll} style={{"--x":p.x+"%","--y":p.y+"%"}}>
    <div className="film-shadow"/>
    <div className="film-body" key={(mon.id||name)+":"+mon.species}>
      <div className="film-lunge" key={acting?sequence:"rest"} data-acting={acting}>
        <div className="film-damage" key={hit} data-hit={hit>0}>
          <FilmSprite mon={mon} doll={doll} name={name}/>
        </div>
      </div>
      {mon.shiny&&!doll&&<span className="film-shiny" aria-label="Shiny">✧</span>}
    </div>
    <span className="film-name">{name}</span>
  </div>;
}

// No private battle information: this scene consumes the exact same presented
// public battlers, move calls and HP updates as the cartridge playback. It has
// its own neutral camera and artwork, not a mirrored player screen.
export default function NeutralBattleFilm({battle,self,opponent,cue,text}){
  const reverse=!!battle.spectatorNeutralReverse;
  const left=reverse?opponent:self,right=reverse?self:opponent;
  const doubles=battle.format==="doubles";
  const mapSide=side=>(side==="self")!==reverse?"left":"right";
  const actor=cue?mapSide(cue.side):null;
  const from=cue?point(actor,cue.slot||0,doubles):null;
  const targets=cue?[{tSide:cue.tSide,tSlot:cue.tSlot},...(cue.otherHits||[])]:[];
  const data=cue?moves.get(canon(cue.move)):null;
  const type=String(data?.type||"normal").toLowerCase();
  const ghost=!!cue&&/^(gastly|haunter|gengar)$/i.test((actor==="left"?left:right)[cue.slot||0]?.species||"");
  const effectPlan=cue?filmPlan(cue,ghost):null;
  // A cue is emitted by the actual move animator, not from the newest server
  // snapshot. Do not play an old attack over a later dialogue/idle line.
  const [active,setActive]=useState(false);
  const [phase,setPhase]=useState("wide");
  const film=useRef(null);
  const [dolls,setDolls]=useState(null);
  useEffect(()=>{
    const stage=film.current?.closest(".cinematic-cartridge");
    if(!stage)return;
    const sync=()=>{
      const canvas=stage.querySelector(".battle-canvas");
      if(!canvas)return;
      const {dolls,dollSelf,dollOpponent}=canvas.dataset;
      if(doubles&&dolls!==undefined)setDolls(dolls.split(" "));
      else if(!doubles&&dollSelf!==undefined)setDolls([...(dollSelf==="true"?["self0"]:[]),...(dollOpponent==="true"?["opponent0"]:[])]);
    };
    const observer=new MutationObserver(sync);
    observer.observe(stage,{subtree:true,childList:true,attributes:true,attributeFilter:["data-dolls","data-doll-self","data-doll-opponent"]});
    sync();
    return ()=>observer.disconnect();
  },[doubles]);
  useEffect(()=>{
    if(!cue){setActive(false);setPhase("wide");return;}
    const speed=FRIEND_BATTLE_PACING.battleSpeed;
    const elapsed=Math.max(0,Date.now()-cue.at), duration=(effectPlan?.duration||800)/speed, cutAt=Math.max(160/speed,Math.min(duration-90/speed,(effectPlan?.impact||390)/speed)), remaining=duration-elapsed;
    if(remaining<=0){setActive(false);setPhase("wide");return;}
    setActive(true);
    setPhase(elapsed>=cutAt?"impact":"windup");
    const cut=elapsed<cutAt?setTimeout(()=>setPhase("impact"),cutAt-elapsed):null;
    const t=setTimeout(()=>{setActive(false);setPhase("wide");},remaining);
    return ()=>{clearTimeout(cut);clearTimeout(t);};
  },[cue?.seq]);
  const targetSide=cue?.tSide?mapSide(cue.tSide):actor;
  const line=String(text||"").trim().toLowerCase();
  const narratedSide=/\b(used|fainted|is gathering|is charging|fell)\b/i.test(line)
    ? [["left",left],["right",right]].find(([,mons])=>mons.some(m=>m&&[m.name,m.species].filter(Boolean).some(n=>line.startsWith(String(n).toLowerCase()+" "))))?.[0] : null;
  // Camera follows the narrated action during its existing dialogue window.
  // It never advances the battle event or adds a playback delay.
  const shot=active&&cue?(phase==="impact"&&cue.damage&&!cue.miss&&targets.length===1?targetSide:actor):narratedSide||"wide";
  const cameraPhase=active?phase:narratedSide?"anticipate":"wide";
  return <div ref={film} className="film-stage film-director" data-shot={shot} data-phase={cameraPhase} data-spread={active&&targets.length>1} data-format={battle.format} aria-label="Neutral stadium battlefield" style={{"--film-playback-rate":1/FRIEND_BATTLE_PACING.battleSpeed}}>
    <div className="film-scene">
      <div className="film-sky"/><div className="film-stands"/><div className="film-upper-deck"/><div className="film-lights film-lights-left"/><div className="film-lights film-lights-right"/>
      <div className="film-beam beam-left"/><div className="film-beam beam-right"/><div className="film-haze"/>
      <div className="film-crowd-flashes" aria-hidden="true">{Array.from({length:14},(_,i)=><i key={i} style={{left:(11+(i*19)%81)+"%",top:(12+(i*7)%23)+"%","--delay":(i*.73)+"s"}}/>)}</div>
      <div className="film-floor"><div className="film-court-grid"/><div className="film-ring"><div className="film-center"/></div></div>
      <div className="film-team-flag left"/><div className="film-team-flag right"/>
      {[["left",left],["right",right]].map(([side,mons],i)=><React.Fragment key={side}>
        <div className={`film-trainer ${side}`}><img src={avatarPortrait((i===0)!==reverse?battle.selfAvatar||"red":battle.opponentAvatar||"red")} alt=""/></div>
        {mons.map((m,slot)=><Fighter key={slot} mon={m} side={side} slot={slot} doubles={doubles} acting={active&&actor===side&&(cue?.slot||0)===slot} sequence={cue?.seq} doll={dolls===null?!!m?.sub:dolls.includes(((side==="left")!==reverse?"self":"opponent")+slot)}/>)}
      </React.Fragment>)}
      <FilmMoveEffects cue={cue} from={from} targets={targets.filter(t=>!!t.tSide).map(t=>point(mapSide(t.tSide),t.tSlot||0,doubles))} color={types[type]||types.normal} actor={actor} ghost={ghost}/>
    </div>
    <div className="film-vignette"/><div className="film-grain" aria-hidden="true"/>
    <div className="film-shot-label"><i/>{active&&cue?String(cue.move||"").toUpperCase():narratedSide?"ACTION CAMERA":"WIDE SHOT"}</div>
    <div className="film-camera-mark">◉ LIVE · {FRIEND_BATTLE_SPEED_LABEL}</div>
  </div>;
}
