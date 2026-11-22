import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {FriendsPanel} from '../../src/Friends.jsx';
import '../../src/style.css';import '../../src/modern.css';import '../../src/atlas.css';
localStorage.setItem('rivals.tipsSeen.v1',JSON.stringify(['friends']));
function Fixture(){
 const [result,setResult]=useState(''),[waiting,setWaiting]=useState(null);
 const [friends,setFriends]=useState([{name:'Boss',online:true,avatar:'red'},{name:'Grant',online:false,lastSeen:Date.now()-240000,avatar:'leaf'},{name:'A trainer with a longer name',online:false,avatar:'brendan',record:{wins:12,losses:4}}]);
 const [incoming,setIncoming]=useState(['Maya']),[outgoing,setOutgoing]=useState(['Ethan']);
 return <main style={{maxWidth:600,margin:'auto',padding:16}}><h1>Battles</h1><FriendsPanel myName="Tester" data={{friends,incoming,outgoing,loaded:true}} busy={false} canChallenge openChallengeWith={waiting} unread={[{friend:'Boss',count:2}]} onMessage={name=>setResult(`Message ${name}`)} onChallenge={name=>{setWaiting(name);setResult(`Battle ${name}`)}} onTrade={name=>setResult(`Trade ${name}`)} onRequest={name=>setResult(`Request ${name}`)} onRespond={(name,accept)=>{setIncoming([]);setResult(`${accept?'Accept':'Decline'} ${name}`)}} onCancel={name=>{setOutgoing([]);setResult(`Cancel ${name}`)}} onRemove={name=>setFriends(friends.filter(f=>f.name!==name))} onCopyName={name=>setResult(`Copy ${name}`)} /><output aria-label="Last local action">{result}</output></main>;
}
createRoot(document.getElementById('root')).render(<Fixture/>);
