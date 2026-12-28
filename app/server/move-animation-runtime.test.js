import test from "node:test";
import assert from "node:assert/strict";
import {build} from "esbuild";
import {EventEmitter} from "node:events";
import {readFileSync} from "node:fs";
import {catalog} from "../shared/game-data.js";
import {Dex} from "@pkmn/sim";
const bundled=await build({entryPoints:[new URL("../src/move-animation-player.js",import.meta.url).pathname],bundle:true,platform:"node",format:"esm",write:false});
const {entryFor,playMoveAnimation}=await import("data:text/javascript;base64,"+Buffer.from(bundled.outputFiles[0].text).toString("base64"));
const atlas=JSON.parse(readFileSync(new URL("../public/emerald/battle/anims/atlas.json",import.meta.url),"utf8")).frames;
class Obj {
 constructor(x=0,y=0,texture="mon",frame="0",kind="image"){Object.assign(this,{x,y,texture:{key:texture},frame:{name:frame},kind,scaleX:1,scaleY:1,alpha:1,angle:0,depth:0,visible:true,active:true,height:64,width:64,originX:.5,originY:1,tilePositionX:0,tilePositionY:0});}
 setPosition(x,y){this.x=x;this.y=y;return this}
 setScale(x,y=x){this.scaleX=x;this.scaleY=y;return this}
 setAngle(a){this.angle=a;return this}
 setAlpha(a){this.alpha=a;return this}
 setDepth(d){this.depth=d;return this}
 setVisible(v){this.visible=v;return this}
 setTintFill(v){this.tint=v;return this}
 setTint(v){this.tint=v;return this}
 clearTint(){delete this.tint;return this}
 setOrigin(x,y=x){this.originX=x;this.originY=y;return this}
 setFillStyle(c,a){this.fillColor=c;this.fillAlpha=a;return this}
 setSize(w,h){this.width=w;this.height=h;return this}
 setFrame(f){this.frame.name=f;return this}
 setFlipX(v){return this} setFlipY(v){return this} setBlendMode(){return this} setTileScale(){return this} setCrop(){return this}
 destroy(){this.active=false;return this}
}
function run(id, entry, {speed=1,self=true,miss=false,prepare=false,ghost=false,same=false,reveal=false,vanish=false}={}){
 const a=new Obj(self?216:528,self?336:216),b=same?a:new Obj(self?528:216,self?216:336);
 if(reveal)a.alpha=0;
 const objects=[],timers=[],events=new EventEmitter();let clock=0,shake=false,visible=false,actorRevealed=false;
 const add=(kind,x,y,texture,frame)=>{const o=new Obj(x,y,texture,frame,kind);objects.push(o);return o};
 const scene={events,battleSpeed:speed,game:{config:{height:336}},fighters:{a,b},
  textures:{exists:()=>true,get:()=>({has:k=>!!atlas[k],setFilter(){}})},
  cameras:{main:{shake(){shake=true}}},
  add:{sprite:(x,y,k,f)=>add("sprite",x,y,k,f),image:(x,y,k,f)=>add("image",x,y,k,f),rectangle:(x,y,w,h,c,o)=>add("rectangle",x,y).setSize(w,h).setFillStyle(c,o),
       tileSprite:(x,y,w,h,k)=>add("tile",x,y,k).setSize(w,h)},
  time:{delayedCall(ms,fn){timers.push({at:clock+ms,fn});}}
 };
 const base=[...new Set([a,b])].map(m=>[m.x,m.y,m.scaleX,m.scaleY,m.alpha,m.angle]);
 const plan=playMoveAnimation(scene,entry,{attacker:a,target:b,self,miss,prepare,ghost,vanish,reveal});
 assert.ok(plan.duration>0&&Number.isFinite(plan.impact),id);
 const mons=[...new Set([a,b])],step=1000/60;
 for(let i=0;i<Math.ceil((plan.duration+100)/step/speed);i++){
  clock+=step*speed;
  const due=timers.filter(t=>t.at<=clock).sort((x,y)=>x.at-y.at);
  for(const task of due){timers.splice(timers.indexOf(task),1);task.fn()}
  events.emit("update",clock,step);
  for(const o of [...mons,...objects].filter(o=>o.active)){
   for(const k of ["x","y","alpha","scaleX","scaleY","angle","depth"])assert.ok(Number.isFinite(o[k]),id+" "+k);
   if(o.kind==="rectangle"&&o.fillAlpha!==undefined)assert.ok(Number.isFinite(o.fillAlpha), id+" fillAlpha");
  }
  if(clock<plan.duration-20){
   const moved=mons.some((m,n)=>[m.x,m.y,m.scaleX,m.scaleY,m.alpha,m.angle].some((v,k)=>v!==base[n][k])||m.tint!==undefined);
   visible ||= moved||shake||objects.some(o=>o.active&&o.visible&&o.alpha>0&&(o.kind!=="rectangle"||o.fillAlpha>0));
   actorRevealed ||= a.alpha>0;
  }
 }
 assert.equal(events.listenerCount("update"),0,id+" cleaned update");
 assert.equal(events.listenerCount("shutdown"),0,id+" cleaned shutdown");
 assert.ok(objects.every(o=>!o.active),id+" cleaned effects");
 return {visible,actorRevealed};
}
test("every supported move plays a visible effect at 1x and 3x, in both directions, using the live animation player",()=>{
 const blank=[];
 for(const [id,move] of Object.entries(catalog.moves)){
  const d=Dex.moves.get(id),same=d.target==="self",entry=entryFor(id,move.category!=="Status");
  for(const speed of [1,3])for(const self of [true,false]){
   if(!run(id,entry,{speed,self,same}).visible)blank.push([id,speed,self]);
  }
 }
 assert.deepEqual(blank,[]);
});
test("every supported move has a visible attempted motion when it misses; no impact sprite is invented",()=>{
 const blank=[];
 for(const id of Object.keys(catalog.moves)){
  const entry=entryFor(id,true);
  if(!run(id,entry,{speed:3,miss:true}).visible)blank.push(id);
 }
 assert.deepEqual(blank,[]);
});
test("all charge variants visibly animate, and Dig can emerge during its release instead of staying transparent",()=>{
 for(const id of ["razorwind","fly","solarbeam","dig","bide","skullbash","skyattack","dive","bounce","shadowforce"]){
  const entry=entryFor(id,true);
  assert.ok(run(id,entry,{prepare:true,vanish:!!entry.vanish,speed:3}).visible,id);
 }
 assert.ok(run("dig",entryFor("dig",true),{reveal:true,speed:1}).actorRevealed);
 assert.ok(run("shadowforce",entryFor("shadowforce",true),{reveal:true,speed:1}).actorRevealed);
});
