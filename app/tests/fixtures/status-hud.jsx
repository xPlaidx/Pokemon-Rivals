import {loadArt, drawHealth} from '../../src/CartridgeBattleArt.jsx';
const themes=['emerald','johto','sinnoh'];
const statuses=['','psn','tox','par','slp','frz','brn','BRN'];
const root=document.getElementById('root');
await Promise.all(themes.map(async theme=>{
 const assets=await loadArt(theme==='emerald'?null:theme);
 for(const doubles of [false,true])for(const opponent of [true,false])for(const status of statuses) {
  const wrapper=document.createElement('div');wrapper.textContent=`${theme} ${doubles?'multi':'single'} ${opponent?'foe':'ally'} ${status||'healthy'}`;
  const canvas=document.createElement('canvas');canvas.width=128;canvas.height=doubles?(theme==='sinnoh'?40:28):opponent?40:48;canvas.style.cssText='display:block;width:512px;image-rendering:pixelated';
  canvas.dataset.theme=theme;canvas.dataset.mode=doubles?'multi':'single';canvas.dataset.side=opponent?'foe':'ally';canvas.dataset.status=status||'healthy';
  drawHealth(canvas.getContext('2d'),assets,{mon:{species:'Heracross',name:'Queen Beetle',gender:'F',hp:90,maxhp:100,status},opponent,hp:90,level:50,progress:50,owned:false,doubles});
  wrapper.append(canvas);root.append(wrapper);
 }
}));
root.dataset.ready='true';
