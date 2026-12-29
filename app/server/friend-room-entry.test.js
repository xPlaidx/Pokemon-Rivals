import test from "node:test";
import assert from "node:assert/strict";
import {awaitingFriendRoom,liveReadyRoom,friendEntryDisposition} from "../src/friend-room-entry.js";
test("only live room starts and real acknowledged lineup waits",()=>{
 const old={lobbyFormat:"singles",id:"old",started:true,battle:{ended:true}};
 const live={...old,battle:{ended:false}};
 assert.equal(liveReadyRoom(old),false);
 assert.equal(liveReadyRoom({...live,cancelled:true}),false);
 assert.equal(liveReadyRoom(live),true);
 assert.equal(awaitingFriendRoom({...old,started:false,consent:["Host"]},"Host"),true);
 assert.equal(awaitingFriendRoom({...old,started:false,consent:[]},"Host"),false);
 assert.equal(awaitingFriendRoom({...old,started:false,consent:["Other"]},"Host"),false);
 assert.equal(awaitingFriendRoom({...old,started:false,consent:["Host"],cancelled:true},"Host"),false);
});
test("safe ready disposition never interrupts battle, hidden tab, modal, or busy action",()=>{
 const base={ready:true,page:"friends",overlay:false,hidden:false,busy:false,occupied:false,prompted:false};
 assert.equal(friendEntryDisposition(base),"enter");
 assert.equal(friendEntryDisposition({...base,page:"home"}),"offer");
 assert.equal(friendEntryDisposition({...base,prompted:true}),"offer");
 for(const key of ["overlay","hidden","busy","occupied"])assert.equal(friendEntryDisposition({...base,[key]:true}),"wait");
 assert.equal(friendEntryDisposition({...base,ready:false}),"wait");
});
