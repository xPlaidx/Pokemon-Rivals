import React from 'react';
import {createRoot} from 'react-dom/client';
import {loadArt, drawHealth} from '../../src/CartridgeBattleArt.jsx';
const themes=['emerald','johto'];
const statuses=['','psn','tox','par','slp','frz','brn'];
const root=document.getElementById('root');
await Promise.all(themes.map(async theme=>{
 const assets=await loadArt(theme==='johto'?theme:null);
 for(const opponent of [true,false]) for(const status of statuses) {
  const wrapper=document.createElement('div');wrapper.textContent=`${theme} ${opponent?'foe':'ally'} ${status||'healthy'}`;
  const canvas=document.createElement('canvas');canvas.width=128;canvas.height=opponent?40:48;canvas.style.cssText='display:block;width:512px;image-rendering:pixelated';
  const clean=document.createElement('canvas');clean.width=128;clean.height=48;const cleanCtx=clean.getContext('2d');cleanCtx.drawImage(opponent?assets.opponent:assets.player,0,0);canvas.dataset.expectedGap=JSON.stringify(Array.from(cleanCtx.getImageData(opponent?32:40,16,5,8).data));
  canvas.dataset.theme=theme;canvas.dataset.side=opponent?'foe':'ally';canvas.dataset.status=status||'healthy';
  drawHealth(canvas.getContext('2d'),assets,{mon:{species:'Machop',name:'Machop',gender:'M',hp:90,maxhp:100,status},opponent,hp:90,level:16,progress:50,owned:true});
  wrapper.append(canvas);root.append(wrapper);
 }
}));
root.dataset.ready='true';
