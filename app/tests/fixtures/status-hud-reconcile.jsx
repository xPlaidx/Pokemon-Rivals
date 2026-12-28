import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import BattleStage from '../../src/BattleStage.jsx';
import DoublesStage from '../../src/DoublesStage.jsx';
import FfaStage from '../../src/FfaStage.jsx';
import '../../src/atlas.css';
const mon=(species,id)=>({species,name:species,level:50,hp:100,maxhp:100,id,gender:'M',status:''});
const own=mon('Heracross','a'),friend=mon('Pikachu','b'),foe=mon('Vileplume','c'),foe2=mon('Gyarados','d');
const mode=new URLSearchParams(location.search).get('mode')||'singles';
const base={kind:'trainer',format:mode,side:'p1',turn:2,self:own,opponent:foe,selfActive:[own,friend],opponentActive:[foe,foe2],events:[],request:{},environment:{background:'building'},seats:[{side:'p1',trainer:'Me',active:own,self:true,balls:['ok']},{side:'p2',trainer:'Foe A',active:foe,balls:['ok']},{side:'p3',trainer:'Foe B',active:foe2,balls:['ok']}]};
function App(){
 const [b,setB]=useState(base);
 window.__updateStatus=(status)=>setB(old=>({...old,self:{...old.self,status},selfActive:old.selfActive.map((m,i)=>({...m,status:i===0?status:''})),seats:old.seats.map(s=>s.self?{...s,active:{...s.active,status}}:s)}));
 const shared={battle:b,playIntro:false,onPresentationChange(v){document.body.dataset.presenting=String(v);}};
 return mode==='doubles'?<DoublesStage {...shared}/>:mode==='ffa'?<FfaStage {...shared}/>:<BattleStage {...shared} battleKey="status-audit"/>;
}
createRoot(document.getElementById('root')).render(<App/>);
