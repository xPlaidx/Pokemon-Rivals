import React from "react";
import {createRoot} from "react-dom/client";
import {FriendsPanel} from "../../src/Friends.jsx";
import "../../src/style.css";import "../../src/modern.css";import "../../src/atlas.css";
document.documentElement.dataset.palette="rivals";document.documentElement.dataset.theme="dark";
localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["friends"]));
const spectatorApi=async(path,payload)=>{
  if(path.startsWith("spectate/"))return structuredClone(window.spectatorSnapshot);
  window.spectatorChatRequests ||= [];
  window.spectatorChatRequests.push({path,payload});
  if(path==="groups")return {groups:structuredClone(window.spectatorChatGroups||[])};
  if(path==="messages/mutes")return {mutes:[]};
  if(path.startsWith("groups/messages?"))return {messages:structuredClone(window.spectatorChatMessages||[]),hasOlder:false};
  if(path==="groups/read")return {ok:true};
  if(path==="groups/send"){
    const m={id:Date.now(),sender:"Viewer",text:payload.text,sentAt:Date.now()};
    window.spectatorChatMessages.push(m);return {message:m};
  }
  throw Error("Unexpected chat request "+path);
};
const friends=[{name:"Avery",online:true,avatar:"brendan"},{name:"Riley",online:true,avatar:"red"}];
createRoot(document.getElementById("root")).render(<main className="app" style={{maxWidth:640,margin:"auto",padding:16}}><h1>Friends</h1><FriendsPanel myName="Viewer" data={{friends,incoming:[],outgoing:[],loaded:true,liveBattles:[{id:"test",trainers:["Avery","Riley"]}]}} spectatorApi={spectatorApi} busy={false} canChallenge unread={[]} /></main>);
