// The neutral spectator renders the same authored cartridge/Platinum move
// timelines as the player arena. Positions are laid out on the neutral scene,
// while each sprite, frame, path, life and timing comes from the move recipe.
import emerald from "./move-animation-data.json";
import { entryFor, FRAME } from "./move-animation-player.js";
const tau=Math.PI*2;
const clamp=n=>Math.max(0,Math.min(1,n));
const lerp=(a,b,t)=>a+(b-a)*t;
const tri=t=>t<=1?t:Math.max(0,2-t);
export function filmPlan(cue,ghost=false){
  const entry=entryFor(cue.move,!!cue.damage);
  const version=cue.preparing&&entry.prepare?entry.prepare:ghost&&entry.ghost?entry.ghost:entry;
  const duration=cue.miss?Math.min(800,version.duration):version.duration;
  let steps=version.steps||[];
  if(cue.miss){
    // Match the outgoing-flight-only policy of the cartridge player: never
    // draw an impact at the target for a missed attack.
    const outgoing=steps.filter(s=>s.s&&s.p?.[0]===0&&s.q?.[0]===1&&s.d>0&&!s.hide&&!s.show);
    const first=Math.min(...outgoing.map(s=>s.t));
    steps=outgoing.filter(s=>s.t<=first+10).map(s=>({...s,t:4+s.t-first,l:Math.max(1,Math.min(s.l,(s.h||0)+s.d*.75,(duration-20)/FRAME-(4+s.t-first)))}));
  }
  return {entry,steps,duration:Math.max(300,duration||800),impact:cue.preparing?duration:cue.miss?Math.min(version.impact||300,300):version.impact||300};
}
function frameAt(table,f){
  if(!table)return [0,1,0];
  const [list,loop]=table, total=list.reduce((n,v)=>n+v[1],0);
  let at=loop?f%total:Math.min(f,total-.001);
  for(const v of list){if(at<v[1])return v;at-=v[1]}
  return list.at(-1)||[0,1,0];
}
function affineAt(table,f){
  if(!table)return [0,1,1,0];
  const [keys,loop]=table,end=keys.at(-1)[0],at=loop&&end?f%end:Math.min(f,end);
  for(let i=keys.length-1;i>=0;i--){
    const a=keys[i],b=keys[i+1];if(at<a[0])continue;
    if(!b||b[0]===a[0])return a;
    const u=(at-a[0])/(b[0]-a[0]);return [at,lerp(a[1],b[1],u),lerp(a[2],b[2],u),lerp(a[3],b[3],u)]
  }
  return keys[0];
}
export function filmParticles(step,frame,field,attacker,target,dir){
  const f=frame-step.t;if(!step.s||!step.p||f<0||f>=step.l)return null;
  const unit=Math.min(field.width/240,field.height/136);
  const centers=[attacker,target],anchor=(p,mix,nx,mir)=>{
    if(p[0]===2)return {x:(mir&&dir<0?240-p[1]:p[1])*field.width/240,y:p[2]*field.height/112};
    const a=centers[p[0]]||attacker,b=centers[1-p[0]]||target;
    const c=mix?{x:lerp(a.x,b.x,mix),y:lerp(a.y,b.y,mix)}:a;
    return {x:c.x+p[1]*unit*(nx?1:dir),y:c.y+p[2]*unit};
  };
  const p=anchor(step.p,step.mix,step.nx,step.mir),q=step.q&&anchor(step.q,step.mix,step.nx,step.mir);
  const xs=step.p[0]===2?(step.mir?dir:1):step.nx?1:dir;
  const whole=f/step.l;let x=p.x,y=p.y,u=whole,after=f;
  if(q&&step.d>0){const t=Math.max(0,f-(step.h||0))/step.d;u=step.ret?tri(t):Math.min(t,step.over||1);after=Math.max(0,f-(step.h||0)-step.d*(step.ret?2:1));x=lerp(p.x,q.x,u);y=lerp(p.y,q.y,u);if(step.arc)y+=Math.sin(Math.PI*clamp(u))*step.arc*unit;}
  if(step.sin)y+=Math.sin(tau*(step.sin[1]*u+step.sin[2]))*step.sin[0]*unit;
  if(step.sx)x+=Math.sin(tau*(step.sx[1]*u+step.sx[2]))*step.sx[0]*unit*xs;
  if(step.arcl)y+=Math.sin(Math.PI*whole)*step.arcl*unit;
  if(step.orb){const [r0,r1,turns,phase,squash]=step.orb,r=lerp(r0,r1,whole)*unit,t=tau*(turns*whole+phase);x+=Math.sin(t)*r*xs;y+=Math.cos(t)*r*squash}
  if(step.v){x+=step.v[0]*after*unit*xs;y+=(step.v[1]*after+.5*(step.gr||0)*after*after)*unit}
  if(step.tailv&&q){x+=step.tailv[0]*after*unit*xs;y+=step.tailv[1]*after*unit}
  const idx=step.a1!==undefined&&dir>0?step.a1:step.a,item=frameAt(emerald.anims[idx],f),aff=affineAt(emerald.affines[step.k],f);
  const angle=step.spin?whole*720:step.rot&&q?Math.atan2(q.y-p.y,q.x-p.x)*180/Math.PI+90:aff[3]*dir;
  if(step.fo&&Math.floor(f/step.fo)%2!==0)return null;
  return {key:`${step.s}:${item[0]}`,x,y,angle,scaleX:Math.max(.1,aff[1])*unit*1.28,scaleY:Math.max(.1,aff[2])*unit*1.28,flipX:!!step.fl!==!!item[2],flipY:!!step.vf,alpha:step.al??1,light:!!step.add};
}
// Common iconic attacks get an atmospheric highlight layered beneath their
// actual particle sprites. The exact move ID, not its elemental type, selects it.
export function filmSignature(move){
 const id=String(move||"").toLowerCase().replace(/[^a-z0-9]/g,"");
 const profiles={flamethrower:"flame-stream",fireblast:"fire-star",sacredfire:"flame-stream",thunderbolt:"lightning-strike",thunder:"lightning-strike",discharge:"electric-wave",iceshard:"ice-shard",icebeam:"ice-beam",blizzard:"snow-wave",shadowball:"shadow-orb",aurasphere:"aura-orb",energyball:"green-orb",solarbeam:"sun-beam",hyperbeam:"sun-beam",waterfall:"waterfall",surf:"surf",hydropump:"water-beam",earthquake:"earthquake",rockslide:"rockfall",stoneedge:"rockfall",protect:"protect",detect:"protect",psychic:"psychic",psychocut:"psychic-slash",closecombat:"contact-burst",leafblade:"leaf-slash",razorleaf:"leaf-volley"};
 return profiles[id]||"authored";
}
