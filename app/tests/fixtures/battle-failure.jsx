import React,{useState} from "react";
import {createRoot} from "react-dom/client";
import BattleStage from "../../src/BattleStage.jsx";
import DoublesStage from "../../src/DoublesStage.jsx";
import FfaStage from "../../src/FfaStage.jsx";
import "../../src/style.css";
import "../../src/modern.css";
import "../../src/atlas.css";
localStorage.setItem("rivals.game-preferences.v1",JSON.stringify({textSpeed:"instant",battleSpeed:3}));
window.__rivalsTrace=[];
function Fixture({initial}) {
  const [battle,setBattle]=useState(initial),[presenting,setPresenting]=useState(false);
  window.playTurn=next=>setBattle(next);
  const Stage=battle.format==="doubles"?DoublesStage:battle.format==="ffa"?FfaStage:BattleStage;
  return <div className="app page-battle has-battle"><div className="main-shell"><main data-presenting={presenting}><div className="battle-layout"><Stage battle={battle} onPresentationChange={setPresenting}/></div></main></div></div>;
}
const root=createRoot(document.querySelector("#root"));
window.mountBattle=initial=>root.render(<Fixture initial={initial}/>);
