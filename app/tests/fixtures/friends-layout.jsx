import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {FriendsPanel,MessageButton} from '../../src/Friends.jsx';
import '../../src/style.css';import '../../src/modern.css';import '../../src/atlas.css';
localStorage.setItem('rivals.tipsSeen.v1',JSON.stringify(['friends']));
const spectatorApi=async()=>({trainers:['Quinn','Riley'],turn:4,ended:false,winner:null,sides:[[{name:'Pikachu',species:'Pikachu',hp:75,maxhp:100,level:50}], [{name:'Bulbasaur',species:'Bulbasaur',hp:60,maxhp:100,level:50}]],log:['|turn|4','|move|p1a: Pikachu|Thunderbolt']});
function Fixture(){
 const [result,setResult]=useState(''),[waiting,setWaiting]=useState(null);
 const [friends,setFriends]=useState([{name:'Quinn',online:true,avatar:'red'},{name:'Riley',online:false,lastSeen:Date.now()-240000,avatar:'leaf'},{name:'A trainer with a longer name',online:false,avatar:'brendan',record:{wins:12,losses:4}}]);
 const [incoming,setIncoming]=useState(['Maya']),[outgoing,setOutgoing]=useState(['Ethan']);
 return <main style={{maxWidth:600,margin:'auto',padding:16}}><header className="section-heading battles-heading"><h1>Battles</h1><MessageButton label="Messages and groups" count={2} icon="mail" className="btn icon-button battles-messages-button" onClick={()=>setResult("Messages")} /></header><FriendsPanel myName="Tester" data={{friends,incoming,outgoing,tradeWishlist:["sudowoodo","eevee"],loaded:true,liveBattles:[{id:'test',trainers:['Quinn','Riley']}]}} spectatorApi={spectatorApi} busy={false} canChallenge openChallengeWith={waiting} unread={[{friend:'Quinn',count:2}]} onSaveWishlist={async()=>setResult("Wishlist")} onMessage={name=>setResult(`Message ${name}`)} onChallenge={name=>{setWaiting(name);setResult(`Battle ${name}`)}} onTrade={name=>setResult(`Trade ${name}`)} onRequest={name=>setResult(`Request ${name}`)} onRespond={(name,accept)=>{setIncoming([]);setResult(`${accept?'Accept':'Decline'} ${name}`)}} onCancel={name=>{setOutgoing([]);setResult(`Cancel ${name}`)}} onRemove={name=>setFriends(friends.filter(f=>f.name!==name))} onCopyName={name=>setResult(`Copy ${name}`)} /><output aria-label="Last local action">{result}</output></main>;
}
createRoot(document.getElementById('root')).render(<Fixture/>);
