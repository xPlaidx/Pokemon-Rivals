import React,{useState} from "react";
import {createRoot} from "react-dom/client";
import {FrontierFacilities} from "../../src/BattleFrontier";
import {SeasonNotice} from "../../src/FrontierSeasons";
import {seasonView,acknowledgeSeasonAnnouncement} from "../../shared/frontier-seasons.js";
import fixture from "./frontier-seasons-player.json";
import MainTabs from "../../src/MainTabs";
import "../../src/style.css";import "../../src/modern.css";import "../../src/atlas.css";import "../../src/popups.css";import "../../src/frontier-expansion.css";
const query=new URLSearchParams(location.search), mode=query.get("mode")||"preview";
const t=mode==="preview"?Date.UTC(2026,11,25,7):mode==="feb"?Date.UTC(2027,0,28,7):Date.UTC(2027,0,1,7);
const p=structuredClone(fixture);Object.assign(p,{name:"Avery",frontierExpansion:1,frontierDoubles:1,simulated:false,trainerBattles:{rival:{done:["champion"]}},tower:{bp:240,best:51,highestFloor:52,symbols:{silver:true},doubles:{best:21}}});
if(mode==="feb")p.frontierSeasons={welcomed:{"2027-01":true},records:{}};
if(mode==="used")p.frontierSeasons={welcomed:{"2027-01":true},records:{"2027-01":{entryDay:"2027-01-01",boards:{featured:14},claimed:{0:{at:t}}}}};
p.seasonView=seasonView(p,t);
const noop=()=>{},ok=async()=>({ok:true});
function Fixture(){
 const [player,setPlayer]=useState(p),[open,setOpen]=useState(false);
 const seen=(key,preview)=>{const next=structuredClone(player);acknowledgeSeasonAnnouncement(next,key,t);next.seasonView=seasonView(next,t);setPlayer(next);if(preview)setOpen(player.seasonView.announcement.seasonId);};
 return <div className="app page-friends season-preview"><div className="main-shell"><main className="season-shell"><FrontierFacilities key={String(open)} initialSeason={open} player={player} onBack={noop} busy={false} onOpenRewards={noop} onOpenPassport={noop} onStart={noop} onNext={noop} onLeave={noop} onFactoryStart={noop} onFactoryPick={noop} onFactoryNext={noop} onFactoryLeave={noop} onHallStart={noop} onHallNext={noop} onHallLeave={noop} expansion={{onStart:noop,onNext:noop,onLeave:noop,onStop:noop,onService:noop}} seasonActions={{start:ok,claim:ok,ribbon:ok,ranks:async()=>({rows:[],friendRows:[],crowns:[]}),onClose:()=>setOpen(false)}}/></main></div><MainTabs tabs={[["home","Home"],["collection","My Pokémon"],["items","Bag"],["explore","Expeditions"],["friends","Battles"]]} active="friends" screen="frontier" onSelect={noop}/>{player.seasonView.announcement&&<SeasonNotice player={player} onClose={key=>seen(key,false)} onPreview={key=>seen(key,true)}/>}</div>
}
document.documentElement.dataset.theme="dark";document.documentElement.dataset.palette="ocean";document.documentElement.dataset.tint="sky";
createRoot(document.getElementById("root")).render(<Fixture/>);
