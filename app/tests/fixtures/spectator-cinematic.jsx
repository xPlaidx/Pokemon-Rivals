import React from "react";
import {createRoot} from "react-dom/client";
import {FriendsPanel} from "../../src/Friends.jsx";
import "../../src/style.css";import "../../src/modern.css";import "../../src/atlas.css";
document.documentElement.dataset.palette="rivals";document.documentElement.dataset.theme="dark";
localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["friends"]));
const friends=[{name:"Avery",online:true,avatar:"brendan"},{name:"Riley",online:true,avatar:"red"}];
createRoot(document.getElementById("root")).render(<main className="app" style={{maxWidth:640,margin:"auto",padding:16}}><h1>Friends</h1><FriendsPanel myName="Viewer" data={{friends,incoming:[],outgoing:[],loaded:true,liveBattles:[{id:"test",trainers:["Avery","Riley"]}]}} spectatorApi={async()=>structuredClone(window.spectatorSnapshot)} busy={false} canChallenge unread={[]} /></main>);
