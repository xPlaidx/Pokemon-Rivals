import { FRIEND_BATTLE_PACING } from "./battle-playback-preferences.js";
import React,{useEffect,useMemo,useRef,useState} from "react";
import {FRAME} from "./move-animation-player";
import {filmPlan,filmParticles,filmSignature} from "./film-move-effects";
let atlasPromise;
const clamp=n=>Math.max(0,Math.min(1,n));
function loadAtlas(){
 if(!atlasPromise){
  const base=import.meta.env.BASE_URL+"emerald/battle/anims/";
  const image=new Image();image.src=base+"atlas.png";
  atlasPromise=Promise.all([image.decode().then(()=>image),fetch(base+"atlas.json").then(r=>{if(!r.ok)throw Error("Move atlas unavailable");return r.json()})]).then(([image,data])=>({image,frames:data.frames})).catch(error=>{atlasPromise=null;throw error});
 }
 return atlasPromise;
}
function ray(ctx,a,b,color,width,alpha=1){
 ctx.save();ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap="round";ctx.shadowBlur=14;ctx.shadowColor=color;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();ctx.restore();
}
function glow(ctx,x,y,r,color,a=.8){ctx.save();ctx.globalAlpha=a;const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(.44,color+"9a");g.addColorStop(1,color+"00");ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.restore();}
function signature(ctx,profile,a,b,u,hit,miss,field,color){
 const dx=b.x-a.x,dy=b.y-a.y,at=t=>({x:a.x+dx*t,y:a.y+dy*t}),p=at(Math.min(1,Math.max(0,u))),unit=Math.min(field.width/240,field.height/136);
 const intensity=Math.sin(Math.PI*Math.min(1,Math.max(0,u)));
 if(miss&&hit)return;
 ctx.save();ctx.globalCompositeOperation="screen";
 if(profile==="flame-stream"||profile==="water-beam"||profile==="ice-beam"||profile==="sun-beam"){
  const q=at(Math.min(1,u*1.65+.1));if(miss){q.x=a.x+dx*.78;q.y=a.y+dy*.78-15}
  ray(ctx,a,q,color,unit*(profile==="flame-stream"?15:profile==="sun-beam"?10:7),.12+intensity*.14);
  ray(ctx,a,q,color,unit*3.5,.28+intensity*.3);
  glow(ctx,a.x,a.y,unit*13,color,.33);
 }else if(profile==="lightning-strike"){
  if(!miss&&u>.12&&u<.94){
   const flicker=Math.sin(u*79);const x=b.x+flicker*unit*4,top=Math.max(0,b.y-field.height*.49);
   ctx.strokeStyle=color;ctx.lineWidth=unit*4;ctx.shadowBlur=18;ctx.shadowColor=color;ctx.globalAlpha=.55;ctx.beginPath();ctx.moveTo(x-unit*13,top);ctx.lineTo(x+unit*5,top+(b.y-top)*.22);ctx.lineTo(x-unit*8,top+(b.y-top)*.43);ctx.lineTo(x+unit*7,top+(b.y-top)*.63);ctx.lineTo(b.x,b.y);ctx.stroke();
  }
 }else if(profile.endsWith("-orb")){
  const q=at(Math.min(miss ? .78 : 1,u));glow(ctx,q.x,q.y,unit*(profile==="shadow-orb"?17:13),color,.72);
  ctx.globalAlpha=.7;ctx.strokeStyle=color;ctx.lineWidth=unit*1.4;ctx.beginPath();ctx.arc(q.x,q.y,unit*7,0,Math.PI*2);ctx.stroke();
 }else if(profile==="ice-shard"){
  const q=at(Math.min(miss ? .78 : 1,u));ctx.translate(q.x,q.y);ctx.rotate(Math.atan2(dy,dx));ctx.fillStyle="#d7fbff";ctx.shadowBlur=10;ctx.shadowColor=color;ctx.globalAlpha=.62;ctx.beginPath();ctx.moveTo(unit*12,0);ctx.lineTo(-unit*9,-unit*5);ctx.lineTo(-unit*4,unit*5);ctx.closePath();ctx.fill();
 }else if(profile==="protect"){
  ctx.strokeStyle=color;ctx.lineWidth=unit*2;ctx.globalAlpha=intensity*.65;ctx.shadowBlur=12;ctx.shadowColor=color;ctx.beginPath();ctx.ellipse(a.x,a.y,unit*21,unit*30,0,0,Math.PI*2);ctx.stroke();
 }else if(profile==="earthquake"||profile==="electric-wave"||profile==="psychic"){
  for(let i=0;i<3;i++){const r=unit*(7+55*((u+i/3)%1));ctx.strokeStyle=color;ctx.globalAlpha=(1-((u+i/3)%1))*.4;ctx.lineWidth=unit*1.2;ctx.beginPath();ctx.ellipse(profile==="earthquake"?field.width/2:a.x,profile==="earthquake"?field.height*.76:a.y,r,profile==="earthquake"?r*.27:r*.65,0,0,Math.PI*2);ctx.stroke()}
 }else if(profile==="surf"||profile==="snow-wave"||profile==="waterfall"){
  const q=profile==="waterfall"?b:p;glow(ctx,q.x,q.y,unit*35,color,intensity*.3);
 }
 ctx.restore();
}
export default function FilmMoveEffects({cue,from,targets,color,actor,ghost=false}){
 const ref=useRef(null),[atlas,setAtlas]=useState(null),plan=useMemo(()=>cue?filmPlan(cue,ghost):null,[cue?.seq,ghost]);
 useEffect(()=>{let live=true;loadAtlas().then(value=>{if(live)setAtlas(value)}).catch(()=>{});return()=>{live=false}},[]);
 useEffect(()=>{
  const el=ref.current;if(!el||!cue||!from||!plan||!atlas||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const context=el.getContext("2d");if(!context)return;
  let tick,ended=false,resize;let field={width:1,height:1};let ratio=1;
  const size=()=>{const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;ratio=Math.min(window.devicePixelRatio||1,2);field={width:w,height:h};el.width=Math.max(1,Math.round(w*ratio));el.height=Math.max(1,Math.round(h*ratio));};
  size();if(typeof ResizeObserver!=="undefined"){resize=new ResizeObserver(size);resize.observe(el)}
  const position=p=>({x:p.x*field.width/100,y:(p.y-17)*field.height/100}),dir=actor==="left"?1:-1;
  const profile=filmSignature(cue.move);
  const draw=()=>{
   if(ended)return;
   try {
   const elapsed=Math.max(0,Date.now()-cue.at)*FRIEND_BATTLE_PACING.battleSpeed;
   context.setTransform(ratio,0,0,ratio,0,0);context.clearRect(0,0,field.width,field.height);
   if(elapsed>=plan.duration+45)return;
   context.imageSmoothingEnabled=false;
   const f=elapsed/FRAME, a=position(from),hit=elapsed>=plan.impact;
   for(const target of targets.length?targets:[from]){
    const b=position(target);const u=clamp(elapsed/Math.max(100,plan.impact));
    signature(context,profile,a,b,u,hit,cue.miss,field,color);
    for(const step of plan.steps){
     const fx=filmParticles(step,f,field,a,b,dir);if(!fx)continue;
     const rect=atlas.frames[fx.key]?.frame||atlas.frames[step.s+":0"]?.frame;if(!rect)continue;
     const {x,y,w,h}=rect;
     context.save();context.translate(fx.x,fx.y);context.rotate(fx.angle*Math.PI/180);context.scale((fx.flipX?-1:1)*fx.scaleX,(fx.flipY?-1:1)*fx.scaleY);context.globalAlpha=Math.max(0,Math.min(1,fx.alpha));
     context.shadowColor=color;context.shadowBlur=fx.light?12:3;context.globalCompositeOperation=fx.light?"screen":"source-over";
     context.drawImage(atlas.image,x,y,w,h,-w/2,-h/2,w,h);context.restore();
    }
   }
   tick=requestAnimationFrame(draw);
   } catch(error) { // A decorative effects failure must never interrupt the battle.
     ended=true;context.setTransform(1,0,0,1,0,0);context.clearRect(0,0,el.width,el.height);
     console.warn("Cinematic move art skipped.",error);
   }
  };
  draw();
  return()=>{ended=true;cancelAnimationFrame(tick);resize?.disconnect();context.clearRect(0,0,el.width,el.height)};
 },[cue?.seq,atlas,plan,actor,from?.x,from?.y,color]);
 return <canvas ref={ref} className="film-authored-effects" aria-hidden="true" data-move={cue?.move||""} data-signature={cue?filmSignature(cue.move):undefined}/>;
}
