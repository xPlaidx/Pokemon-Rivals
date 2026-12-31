import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
const qa=process.env.RIVALS_MESSAGES_QA;
const nav=page=>page.getByRole("navigation",{name:"Main navigation"});
async function enter(page,home=false,{sendDelay=0,includeGroup=false,manyFriends=false,unreadCount=2}={}) {
 const {store,client}=setup(), save=JSON.parse(store.getItem(GUEST_KEY)),p=save.player;
 Object.assign(p,{name:"PreviewTrainer",trainerId:"qa-message-swipe",currentRegion:"kanto",regionsOpen:["johto"],regionChampions:["kanto"],teamIds:p.party.slice(0,6).map(c=>c.id),balls:50,great:80,ultra:90,tower:{bp:57,best:29,symbols:{},run:null}});
 p.trainerBattles.rival.done=["champion"];p.party.forEach(c=>c.heldItem=null);
 store.setItem(GUEST_KEY,JSON.stringify(save));
 const state=home?{player:client.api("me"),battle:null}:client.api("tower/start",{ids:p.teamIds.slice(0,3),format:"singles"});
 await page.clock.setFixedTime(new Date("2026-12-15T15:00:00Z"));
 await page.emulateMedia({colorScheme:"dark",reducedMotion:"no-preference"});
 await page.addInitScript(()=>{
   localStorage.setItem("rivals.token","qa-message-swipe");
   localStorage.setItem("rivals.token.server","");
   localStorage.setItem("rivals.whats-changed.v1","999.9.9");
   localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","journal","quests","research","friends","daycare","gym","trainers","idle"]));
   localStorage.setItem("rivals.homeLayout.v1",JSON.stringify({order:["world-events","ready","next","party","idle","messages","research","journal","goals"],added:["messages"],hidden:[]}));
   const vv=new EventTarget();
   window.chatMock={height:null,top:0};
   Object.defineProperties(vv,{
     height:{get:()=>window.chatMock.height??window.innerHeight},
     width:{get:()=>window.innerWidth},
     offsetTop:{get:()=>window.chatMock.top},offsetLeft:{get:()=>0},
     scale:{get:()=>1},
     pageTop:{get:()=>window.scrollY+window.chatMock.top},
   });
   Object.defineProperty(window,"visualViewport",{value:vv,configurable:true});
 });
 const messages=Array.from({length:36},(_,i)=>({id:i+1,sender:i%2?"PreviewTrainer":"Trainer Friend",text:"Practice conversation "+(i+1),sentAt:Date.now()+i*1000}));
 const writes=[],sendBodies=[];
 let nextMessageId=37;
 const group={id:"qa-group",name:"QA Group",members:["PreviewTrainer","Trainer Friend"],unread:0,last:messages.at(-1)};
 await page.route("**/api/**",async route=>{
   const req=route.request(),endpoint=new URL(req.url()).pathname.slice(5);
   if(req.method()==="POST") writes.push(endpoint);
   if(["messages/send","groups/send"].includes(endpoint)&&req.method()==="POST"){
     const body=req.postDataJSON();
     sendBodies.push({endpoint,...body});
     if(sendDelay)await new Promise(resolve=>setTimeout(resolve,sendDelay));
     return route.fulfill({json:{message:{id:nextMessageId++,sender:"PreviewTrainer",text:body.text,sentAt:Date.now()}}});
   }
   const data={health:{ok:true,apiVersion:1,battleRoomPreview:1,friendRivalries:1,frontierExpansion:1,frontierSeasons:1,parallelIdleVersion:1,idleSpecialBallsVersion:1,messagesInbox:1},
     me:state.player,battle:state.battle??null,rooms:[],"battle-rooms":[],
     friends:{friends:[{name:"Trainer Friend",online:true},{name:"Second Friend",online:false},...(manyFriends?Array.from({length:30},(_,i)=>({name:"Trainer "+String(i).padStart(2,"0"),online:false})):[])],incoming:[],outgoing:[],loaded:true},
     alerts:{requests:[],outgoing:[],friends:[],challenges:[],messages:[{friend:"Trainer Friend",count:unreadCount,lastId:36}],groupMessages:[]},
     "messages/inbox":{direct:[{name:"Trainer Friend",unread:unreadCount,last:messages.at(-1)}],groups:includeGroup?[group]:[],mutes:[]},
     messages:{messages,hasOlder:false,typing:false},"groups/messages":{messages,hasOlder:false,typing:false},"groups/read":{},"messages/mutes":{mutes:[]},"messages/read":{},groups:{groups:includeGroup?[group]:[]},trades:{trades:[]},"rivals/stats":{}};
   return route.fulfill({json:Object.hasOwn(data,endpoint)?data[endpoint]:{}});
 });
 await page.goto("/");
 await expect(nav(page)).toBeVisible();
 await expect(page.locator(".opening-animation")).toHaveCount(0);
 if(home){await expect(page.locator(".page-home .topbar")).toBeVisible();return {writes,sendBodies,dialog:page.getByRole("dialog",{name:"Messages",exact:true})};}
 await page.evaluate(()=>window.dispatchEvent(new Event("rivals:open-battle")));
 await expect(page.locator(".battle-layout")).toBeVisible();
 const move=page.locator(".battle-move").first();
 await expect(move).toHaveAttribute("aria-disabled","false");
 const moveLabel=await move.getAttribute("aria-label");
 await page.locator(".battle-heading-actions").getByRole("button",{name:/^Messages/}).click();
 return {writes,sendBodies,move,moveLabel,dialog:page.getByRole("dialog",{name:"Messages",exact:true})};
}
async function keyboard(page,height,top,state="up") {
 await page.evaluate(({height,top,state})=>{
   window.chatMock.height=height;window.chatMock.top=top;
   document.documentElement.dataset.rivalsNativeKeyboard=state;
   window.dispatchEvent(new Event("rivals:native-keyboard"));
   window.visualViewport.dispatchEvent(new Event("resize"));
   window.visualViewport.dispatchEvent(new Event("scroll"));
 },{height,top,state});
}
async function openChat(dialog) {
 await dialog.getByRole("button",{name:/Open conversation with Trainer Friend/}).click();
 await expect(dialog.getByText("Practice conversation 36",{exact:true})).toBeVisible();
}
async function checkCover(page,dialog,height,top,full) {
 await expect.poll(async()=>Math.round((await dialog.boundingBox())?.y??-1)).toBe(top);
 await expect.poll(async()=>Math.round((await dialog.boundingBox())?.height??-1)).toBe(height);
 const geometry=await page.evaluate(({height,top,full})=>{
   const outer=document.querySelector(".messages-screen"),r=outer.getBoundingClientRect();
   const gap=document.elementFromPoint(8,Math.min(full-3,top+height+15));
   return {cover:r.top<=0&&r.bottom>=full-1,gap:outer.contains(gap),background:getComputedStyle(outer).backgroundColor!=="rgba(0, 0, 0, 0)"};
 },{height,top,full});
 expect(geometry).toEqual({cover:true,gap:true,background:true});
}
async function edge(page,top,distance) {
 await page.mouse.move(5,top+70);await page.mouse.down();await page.mouse.move(5+distance,top+70,{steps:6});await page.mouse.up();
}
async function touchEdge(page,top,distance,cancel=false,x=5,y=top+70) {
 const cdp=await page.context().newCDPSession(page);
 await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});
 for(let i=1;i<=5;i++) await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x+distance*i/5,y}]});
 await cdp.send("Input.dispatchTouchEvent",{type:cancel?"touchCancel":"touchEnd",touchPoints:[]});
 await cdp.detach();

}
for (const {width,height,keyboardHeight,top} of [{width:393,height:852,keyboardHeight:336,top:76},{width:852,height:393,keyboardHeight:192,top:30}]) test(`message keyboard cover, edge commit and cancel ${width}×${height}`,async({page})=>{
 await page.setViewportSize({width,height});
 const {writes,move,moveLabel,dialog}=await enter(page);
 await openChat(dialog);
 const compose=dialog.getByRole("textbox",{name:"Message",exact:true});
 await compose.fill("Draft retained");
 await compose.focus();
 await keyboard(page,keyboardHeight,top);
 await checkCover(page,dialog,keyboardHeight,top,height);
 const list=dialog.getByRole("log",{name:"Conversation"});
 await expect.poll(()=>list.evaluate(el=>Math.abs(el.scrollHeight-el.clientHeight-el.scrollTop))).toBeLessThan(3);
 const send=await dialog.getByRole("button",{name:"Send",exact:true}).boundingBox();
 expect(send.y+send.height).toBeLessThanOrEqual(top+keyboardHeight);
 if(qa)await page.screenshot({path:`${qa}/keyboard-${width}.png`,scale:"css",animations:"disabled"});
 // A real short/cancelled touch never goes back or leaves a transform.
 await touchEdge(page,top,60,true);
 await expect(compose).toBeVisible();
 await expect.poll(()=>dialog.evaluate(el=>getComputedStyle(el).transform)).toBe("none");
 // This committed edge gesture immediately returns to the live inbox
 // without dropping the keyboard or the conversation's draft.
 await touchEdge(page,top,160,false,Math.floor(width*.36),top+80);
 const search=dialog.getByRole("searchbox",{name:"Search conversations"});
 await expect(search).toBeVisible();
 await expect(search).toBeFocused();
 await expect(search).toHaveValue("");
 await checkCover(page,dialog,keyboardHeight,top,height);
 await expect.poll(()=>dialog.evaluate(el=>getComputedStyle(el).transform)).toBe("none");
 await expect(page.locator(".swipe-peek")).toHaveCount(0);
 if(qa)await page.screenshot({path:`${qa}/swipe-inbox-${width}.png`,scale:"css",animations:"disabled"});
 await search.fill("Trainer");
 await expect(dialog.getByRole("button",{name:/Open conversation with Second Friend/})).toHaveCount(0);
 await dialog.getByRole("button",{name:/Open conversation with Trainer Friend/}).click();
 // Navigating into a conversation is still an intentional exit from search.
 await keyboard(page,keyboardHeight,top,"down");
 await page.waitForTimeout(150);
 await expect(search).toBeVisible();
 await keyboard(page,null,0,"down");
 await expect(compose).toBeVisible();
 await expect(compose).toHaveValue("Draft retained");
 await expect(compose).not.toBeFocused();
 // Normal button back then a real committed touch swipe with no keyboard.
 await dialog.getByRole("button",{name:"Back to conversations"}).click();
 await expect(dialog.getByRole("searchbox",{name:"Search conversations"})).toBeVisible();
 await openChat(dialog);
 await touchEdge(page,0,170);
 await expect(dialog.getByRole("searchbox",{name:"Search conversations"})).toBeVisible();
 await expect.poll(()=>dialog.evaluate(el=>getComputedStyle(el).transform)).toBe("none");
 // A focused close retains the opaque cover until native says down.
 await openChat(dialog);
 await compose.focus();
 await keyboard(page,keyboardHeight,top,"up");
 await dialog.getByRole("button",{name:"Back to conversations",exact:true}).click();
 await expect(dialog).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>document.activeElement?.matches("input,textarea"))).toBe(false);
 await keyboard(page,null,0,"down");
 await expect(dialog.getByRole("searchbox",{name:"Search conversations"})).toBeVisible();
 await dialog.getByRole("button",{name:"Back",exact:true}).click();
 await expect(dialog).toHaveCount(0);
 await expect(move).toHaveAttribute("aria-label",moveLabel);
 // A second full-screen edge gesture on the inbox returns to the still-live
 // battle and may not propagate through to underlying move/navigation buttons.
 await page.locator(".battle-heading-actions").getByRole("button",{name:/^Messages/}).click();
 await expect(dialog.getByRole("searchbox",{name:"Search conversations"})).toBeVisible();
 await touchEdge(page,0,170);
 await expect(dialog).toHaveCount(0);
 await expect(move).toHaveAttribute("aria-label",moveLabel);
 expect(writes.filter(path=>/^(battle|tower\/move|tower\/next|expedition|flee)$/.test(path))).toEqual([]);
});

test("UIKit edge callbacks retarget active editing and stale native edges cannot navigate twice",async({page})=>{
 await page.setViewportSize({width:393,height:852});
 await page.addInitScript(()=>{
  window.nativeCalls=[];window.webkit={messageHandlers:{rivalsMessageEditor:{postMessage(body){
   window.nativeCalls.push(body);
   const root=document.documentElement;
   if(body.action==="open"||body.action==="transfer"){
    window.nativeEditorId=body.id;root.dataset.rivalsMessageEditor="active";
   }
   if(body.action==="close"){
    delete root.dataset.rivalsMessageEditor;
    window.dispatchEvent(new CustomEvent("rivals:message-editor",{detail:{id:body.id,type:"closed"}}));
   }
  }}}};
 });
 const {dialog}=await enter(page);
 await openChat(dialog);
 const composer=dialog.getByRole("textbox",{name:"Message",exact:true});
 await composer.tap();
 await expect(composer).toHaveAttribute("data-native-editing","true");
 await keyboard(page,460,0);
 const id=await page.evaluate(()=>window.nativeEditorId);
 const nativeEdge=id=>page.evaluate(id=>window.dispatchEvent(new CustomEvent("rivals:message-editor",{detail:{id,type:"edge-back"}})),id);
 await nativeEdge(id);
 const search=dialog.getByRole("searchbox",{name:"Search conversations"});
 await expect(search).toHaveAttribute("data-native-editing","true");
 await expect.poll(()=>page.evaluate(()=>window.nativeCalls.filter(x=>x.action==="transfer").length)).toBe(1);
 await nativeEdge(id);
 await expect(search).toBeVisible();
 await checkCover(page,dialog,460,0,852);
 if(qa)await page.screenshot({path:`${qa}/native-edge-search.png`,scale:"css",animations:"disabled"});
 await nativeEdge(await page.evaluate(()=>window.nativeEditorId));
 await expect(dialog).toBeVisible();
 await keyboard(page,null,0,"down");
 await expect(dialog).toHaveCount(0);
});

test("native UIKit keeps its responder through the inbox swipe, retargets Search and retains the final draft",async({page})=>{
 await page.setViewportSize({width:393,height:852});
 await page.addInitScript(()=>{
  window.nativeCalls=[];window.webkit={messageHandlers:{rivalsMessageEditor:{postMessage(body){
   window.nativeCalls.push(body);
   if(body.action==="open"){
    window.nativeEditorId=body.id;document.documentElement.dataset.rivalsMessageEditor="active";
   }
   if(body.action==="transfer"){
    const from=window.nativeEditorId;
    if(body.previousId!==from)throw Error("Wrong native session");
    window.nativeEditorId=body.id;
    window.dispatchEvent(new CustomEvent("rivals:message-editor",{detail:{id:from,type:"transferred",text:"Native draft retained, final composition"}}));
   }
   if(body.action==="close"){
    delete document.documentElement.dataset.rivalsMessageEditor;
    window.dispatchEvent(new CustomEvent("rivals:message-editor",{detail:{id:body.id,type:"closed"}}));
   }
  }}}};
 });
 const {dialog}=await enter(page);await openChat(dialog);
 const compose=dialog.getByRole("textbox",{name:"Message",exact:true});
 await compose.tap();
 await expect(compose).toHaveAttribute("data-native-editing","true");
 await expect.poll(()=>page.evaluate(()=>window.nativeCalls.filter(x=>x.action==="open"&&x.multiline).length)).toBe(1);
 await page.evaluate(()=>{
  document.documentElement.dataset.rivalsNativeKeyboardHeight="460";
  document.documentElement.dataset.rivalsNativeKeyboard="up";
  window.dispatchEvent(new Event("rivals:native-keyboard"));
  window.dispatchEvent(new CustomEvent("rivals:message-editor",{detail:{id:window.nativeEditorId,type:"text",text:"Native draft retained"}}));
 });
 await expect(compose).toHaveValue("Native draft retained");
 await dialog.getByRole("button",{name:"Send",exact:true}).click();
 await expect(compose).toHaveValue("");
 await expect(compose).toHaveAttribute("data-native-editing","true");
 await expect.poll(()=>page.evaluate(()=>window.nativeCalls.some(x=>x.action==="value"&&x.text===""))).toBe(true);
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent("rivals:message-editor",{detail:{id:window.nativeEditorId,type:"text",text:"Native draft retained"}})));
 await expect(compose).toHaveValue("Native draft retained");
 await checkCover(page,dialog,460,0,852);
 await expect.poll(()=>page.evaluate(()=>window.nativeCalls.filter(x=>x.action==="layout").at(-1)?.y||0)).toBeGreaterThan(300);
 await touchEdge(page,0,60,true);
 await expect(compose).toHaveAttribute("data-native-editing","true");
 expect(await page.evaluate(()=>window.nativeCalls.filter(x=>x.action==="transfer").length)).toBe(0);
 await touchEdge(page,0,170,false,125,165);
 const search=dialog.getByRole("searchbox",{name:"Search conversations"});
 await expect(search).toHaveAttribute("data-native-editing","true");
 await expect(search).toHaveValue("");
 await checkCover(page,dialog,460,0,852);
 const transfer=await page.evaluate(()=>window.nativeCalls.find(x=>x.action==="transfer"));
 expect(transfer).toMatchObject({text:"",multiline:false,maxLength:250});
 expect(transfer.sendButton).toBeUndefined();
 const box=await search.boundingBox();
 expect(Math.abs(transfer.y-box.y)).toBeLessThanOrEqual(2);
 expect(await page.evaluate(()=>window.nativeCalls.filter(x=>["open","close","transfer"].includes(x.action)).map(x=>x.action))).toEqual(["open","transfer"]);
 await page.evaluate(({previousId,id})=>{
  // Late callbacks from the departed composer cannot populate the inbox.
  window.dispatchEvent(new CustomEvent("rivals:message-editor",{detail:{id:previousId,type:"text",text:"stale old draft"}}));
  window.dispatchEvent(new CustomEvent("rivals:message-editor",{detail:{id,type:"text",text:"Trainer"}}));
 },transfer);
 await expect(search).toHaveValue("Trainer");
 await expect(dialog.getByRole("button",{name:/Open conversation with Second Friend/})).toHaveCount(0);
 if(qa)await page.screenshot({path:`${qa}/native-search-retained.png`,scale:"css",animations:"disabled"});
 await dialog.getByRole("button",{name:/Open conversation with Trainer Friend/}).click();
 await expect.poll(()=>page.evaluate(()=>window.nativeCalls.some(x=>x.action==="close"&&x.id===window.nativeEditorId))).toBe(true);
 await keyboard(page,null,0,"down");
 await expect(compose).toHaveValue("Native draft retained, final composition");
 // No keyboard: swipe shows the actual inbox, never an empty underlay.
 await page.mouse.move(5,70);await page.mouse.down();await page.mouse.move(105,70,{steps:6});
 await expect(page.locator(".message-inbox-peek")).toHaveCSS("visibility","visible");
 await expect.poll(async()=>Math.round((await dialog.boundingBox()).x)).toBe(100);
 await expect(dialog).toHaveCSS("opacity","1");
 await expect(dialog).toHaveCSS("animation-name","none");
 if(qa)await page.screenshot({path:`${qa}/interactive-back-swipe.png`,scale:"css"});
 await page.mouse.up();
 await expect(dialog.getByRole("searchbox",{name:"Search conversations"})).toBeVisible();
 await expect.poll(()=>dialog.evaluate(el=>getComputedStyle(el).transform)).toBe("none");
});


test("scrolled Home header stays put when Messages clips away, then unlocks",async({page})=>{
 await page.setViewportSize({width:393,height:852});
 const {dialog}=await enter(page,true);
 const button=page.locator(".home-messages");await button.scrollIntoViewIfNeeded();
 const header=page.locator(".page-home .topbar");
 await expect(header).toBeVisible();
 const before=await header.boundingBox(),scroll=await page.evaluate(()=>scrollY);
 await button.tap();await expect(dialog).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>document.documentElement.hasAttribute("data-popup"))).toBe(true);
 await page.mouse.move(5,80);await page.mouse.down();await page.mouse.move(140,80,{steps:5});
 const mid=await header.boundingBox();
 expect(Math.abs(mid.y-before.y)).toBeLessThanOrEqual(1);expect(Math.abs(mid.width-before.width)).toBeLessThanOrEqual(1);
 const geometry=await page.locator(".messages-screen").evaluate(el=>({x:el.getBoundingClientRect().x,transform:getComputedStyle(el).transform,clip:getComputedStyle(el).clipPath}));
 expect(geometry.x).toBe(0);expect(geometry.transform).toBe("none");expect(geometry.clip).toContain("inset");
 if(qa)await page.screenshot({path:`${qa}/home-back-swipe.png`,scale:"css"});
 await page.mouse.up();await expect(dialog).toHaveCount(0);
 await expect.poll(()=>page.evaluate(()=>document.documentElement.hasAttribute("data-popup"))).toBe(false);
 let after=await header.boundingBox();expect(Math.abs(after.y-before.y)).toBeLessThanOrEqual(1);expect(Math.abs(after.width-before.width)).toBeLessThanOrEqual(1);
 expect(await page.evaluate(()=>scrollY)).toBe(scroll);
 await expect(header).not.toHaveAttribute("inert","");
 if(qa)await page.screenshot({path:`${qa}/home-header-restored.png`,scale:"css"});
});


test("a seasonal event stays on Home without interrupting Messages and opens on demand",async({page})=>{
 await page.setViewportSize({width:393,height:852});
 const {dialog}=await enter(page,true);
 await page.locator(".home-messages").tap();await expect(dialog).toBeVisible();await openChat(dialog);
 // Winter Festival begins on Dec 18. Move the synthetic clock across the
 // event boundary *while* Messages is open, then let Home's notice delay run.
 await page.clock.setFixedTime(new Date("2026-12-19T15:00:00Z"));
 await page.evaluate(()=>document.dispatchEvent(new Event("visibilitychange")));
 await expect(page.locator(".world-events")).toContainText("Winter Festival");
 await page.waitForTimeout(700);
 await expect(page.locator("dialog.world-event-announcement[open]")).toHaveCount(0);
 await expect(dialog.getByRole("textbox",{name:"Message",exact:true})).toBeVisible();
 await dialog.getByRole("button",{name:"Back to conversations",exact:true}).click();
 await dialog.getByRole("button",{name:"Back",exact:true}).click();
 await expect(dialog).toHaveCount(0);
 // The current release intentionally keeps seasonal notices on Home
 // instead of opening interruptive popups after Messages closes.
 await expect(page.locator("dialog.world-event-announcement[open]")).toHaveCount(0);
 const events=page.getByRole("region",{name:"World Events"});
 await events.getByRole("button",{name:/Winter Festival/}).click();
 await expect(events.getByRole("heading",{name:"Winter Festival"})).toBeVisible();
 await expect(events.getByText("How it works",{exact:true})).toBeVisible();
 await events.getByRole("button",{name:"Back to events"}).click();
});


for(const {group,width,height,visibleHeight} of [
 {group:false,width:393,height:852,visibleHeight:460},
 {group:true,width:852,height:393,visibleHeight:200},
])test(`native Send preserves keyboard and exact draft across repeated ${group?"group":"direct"} sends (${width})`,async({page})=>{
 await page.setViewportSize({width,height});
 await page.addInitScript(()=>{
  window.nativeCalls=[];
  window.webkit={messageHandlers:{rivalsMessageEditor:{postMessage(body){
   window.nativeCalls.push(body);
   if(body.action==="open"){
    window.nativeEditorId=body.id;document.documentElement.dataset.rivalsMessageEditor="active";
   }
   if(body.action==="close"){
    delete document.documentElement.dataset.rivalsMessageEditor;
    window.dispatchEvent(new CustomEvent("rivals:message-editor",{detail:{id:body.id,type:"closed"}}));
   }
  }}}};
 });
 const {dialog,sendBodies}=await enter(page,false,{includeGroup:group,sendDelay:250});
 if(group){
  await dialog.getByRole("button",{name:/Open conversation with QA Group/}).click();
  await expect(dialog.getByText("Practice conversation 36",{exact:true})).toBeVisible();
 }else await openChat(dialog);
 const compose=dialog.getByRole("textbox",{name:"Message",exact:true});
 await compose.tap();
 await expect(compose).toHaveAttribute("data-native-editing","true");
 await page.evaluate(visibleHeight=>{
  document.documentElement.dataset.rivalsNativeKeyboardHeight=String(visibleHeight);
  document.documentElement.dataset.rivalsNativeKeyboard="up";
  window.dispatchEvent(new Event("rivals:native-keyboard"));
 },visibleHeight);
 const emit=(type,text)=>page.evaluate(({type,text})=>window.dispatchEvent(new CustomEvent("rivals:message-editor",{detail:{id:window.nativeEditorId,type,text}})),{type,text});
 await emit("text","First draft");
 await expect(compose).toHaveValue("First draft");
 await checkCover(page,dialog,visibleHeight,0,height);
 const send=dialog.getByRole("button",{name:"Send",exact:true});
 const latest=()=>page.evaluate(()=>window.nativeCalls.filter(x=>x.action==="layout").at(-1)?.sendButton);
 await expect.poll(async()=>!!(await latest())?.enabled).toBe(true);
 const overlay=await latest(), box=await send.boundingBox();
 for(const [key,value] of Object.entries(box))expect(Math.abs(overlay[key]-value)).toBeLessThan(2);
 // Native Send carries the final current text even if the last UIKit edit
 // has not yet arrived in React. It does not create a synthetic blur/click.
 await emit("send","First draft committed");
 await expect.poll(()=>sendBodies.length).toBe(1);
 expect(sendBodies[0].text).toBe("First draft committed");
 expect(sendBodies[0].endpoint).toBe(group?"groups/send":"messages/send");
 // Sending once should not consume a second edit while the response waits.
 await emit("text","Second draft");
 await expect(dialog.getByText("First draft committed",{exact:true})).toBeVisible();
 await expect(compose).toHaveValue("Second draft");
 await expect.poll(async()=>!!(await latest())?.enabled).toBe(true);
 await emit("send","Second draft");
 await expect(dialog.getByText("Second draft",{exact:true})).toBeVisible();
 await expect(compose).toHaveValue("");
 await expect.poll(async()=>!!(await latest())?.enabled).toBe(false);
 expect(sendBodies.map(x=>x.text)).toEqual(["First draft committed","Second draft"]);
 await expect(compose).toHaveAttribute("data-native-editing","true");
 await checkCover(page,dialog,visibleHeight,0,height);
 expect(await page.evaluate(()=>window.nativeCalls.filter(x=>["open","close"].includes(x.action)).map(x=>x.action))).toEqual(["open"]);
 const log=dialog.getByRole("log",{name:"Conversation"});
 await expect.poll(()=>log.evaluate(el=>Math.abs(el.scrollHeight-el.clientHeight-el.scrollTop))).toBeLessThan(3);
 if(qa)await page.screenshot({path:`${qa}/native-send-retained-${width}.png`,scale:"css",animations:"disabled"});
 await dialog.getByRole("button",{name:"Back to conversations"}).click();
 await keyboard(page,null,0,"down");
 await expect(dialog.getByRole("searchbox",{name:"Search conversations"})).toBeVisible();
});

test("Web composer also keeps focus and stays at the latest message after Send",async({page})=>{
 const {dialog,sendBodies}=await enter(page);await openChat(dialog);
 const compose=dialog.getByRole("textbox",{name:"Message",exact:true});
 await compose.fill("Web fallback");
 await compose.focus();
 await keyboard(page,460,0);
 await dialog.getByRole("button",{name:"Send",exact:true}).click();
 await expect(dialog.getByText("Web fallback",{exact:true})).toBeVisible();
 await expect(compose).toHaveValue("");
 await expect(compose).toBeFocused();
 expect(sendBodies.map(x=>x.text)).toEqual(["Web fallback"]);
 await checkCover(page,dialog,460,0,852);
});


test("native keyboard animation follows one monotonic height path and keeps the portrait header stable",async({page})=>{
 await page.setViewportSize({width:393,height:852});
 await page.addInitScript(()=>{
  window.nativeCalls=[];
  window.webkit={messageHandlers:{rivalsMessageEditor:{postMessage(body){
   window.nativeCalls.push(body);
   if(body.action==="open"){
    window.nativeEditorId=body.id;
    document.documentElement.dataset.rivalsMessageEditor="active";
   }
   if(body.action==="close"){
    delete document.documentElement.dataset.rivalsMessageEditor;
    window.dispatchEvent(new CustomEvent("rivals:message-editor",{detail:{id:body.id,type:"closed"}}));
   }
  }}}};
 });
 const {dialog}=await enter(page);await openChat(dialog);
 const compose=dialog.getByRole("textbox",{name:"Message",exact:true});
 const avatar=dialog.locator(".message-conversation-header .friend-avatar");
 const header=dialog.locator(".message-conversation-header");
 const before=await header.boundingBox(),avatarBefore=await avatar.boundingBox();
 await compose.tap();
 await expect(compose).toHaveAttribute("data-native-editing","true");
 const motion=(height,open,duration=450,phase="will",viewportWidth)=>page.evaluate(({height,open,duration,phase,viewportWidth})=>{
  const root=document.documentElement;
  if(open || phase==="did"){
   root.dataset.rivalsNativeKeyboardHeight=String(height);
   root.dataset.rivalsNativeKeyboard=open?"up":"down";
  }
  window.dispatchEvent(new CustomEvent("rivals:message-keyboard-motion",{detail:{height,open,duration,curve:7,phase,viewportWidth:viewportWidth??root.clientWidth}}));
  window.dispatchEvent(new Event("rivals:native-keyboard"));
 },{height,open,duration,phase,viewportWidth});
 const sample=()=>page.evaluate(async()=>{
  const el=document.querySelector(".messages-screen .friend-messages[role=dialog]");
  const rects=[];const start=performance.now();
  await new Promise(resolve=>{const tick=()=>{const r=el.getBoundingClientRect();rects.push({height:r.height,top:r.top});if(performance.now()-start<600)requestAnimationFrame(tick);else resolve();};requestAnimationFrame(tick);});
  return rects;
 });
 await motion(460,true);
 const openFrames=await sample();
 expect(openFrames.length).toBeGreaterThan(10);
 expect(openFrames[0].height).toBeGreaterThan(750);
 expect(openFrames.some(x=>x.height>500&&x.height<800)).toBe(true);
 expect(openFrames.at(-1).height).toBe(460);
 expect(openFrames.every((x,i)=>i===0||x.height<=openFrames[i-1].height+1)).toBe(true);
 await motion(460,true,0,"did");
 await checkCover(page,dialog,460,0,852);
 for(const [a,b] of [[before,await header.boundingBox()],[avatarBefore,await avatar.boundingBox()]]){
  expect(Math.abs(a.y-b.y)).toBeLessThanOrEqual(1);
  expect(Math.abs(a.height-b.height)).toBeLessThanOrEqual(1);
 }
 // Native editor geometry stays aligned with the actual composer after motion.
 const editorFrame=await page.evaluate(()=>window.nativeCalls.filter(x=>x.action==="layout").at(-1));
 const field=await compose.boundingBox();
 expect(Math.abs(editorFrame.y-field.y)).toBeLessThanOrEqual(2);
 if(qa)await page.screenshot({path:`${qa}/native-motion-open.png`,scale:"css",animations:"disabled"});
 // Native keyboard hides, but its root dataset intentionally remains "up"
 // until the OS completes. The chat follows the actual animation target.
 await motion(852,false);
 const closeFrames=await sample();
 expect(closeFrames[0].height).toBeLessThan(560);
 expect(closeFrames.some(x=>x.height>500&&x.height<800)).toBe(true);
 expect(closeFrames.at(-1).height).toBe(852);
 expect(closeFrames.every((x,i)=>i===0||x.height>=closeFrames[i-1].height-1)).toBe(true);
 await motion(852,false,0,"did");
 await expect.poll(async()=>Math.round((await dialog.boundingBox()).height)).toBe(852);
 if(qa)await page.screenshot({path:`${qa}/native-motion-closed.png`,scale:"css",animations:"disabled"});
 // A rapid keyboard reversal starts from the current rendered height,
 // not the former full height or the first target.
 await motion(460,true,500);
 await page.waitForTimeout(170);
 const interrupted=(await dialog.boundingBox()).height;
 expect(interrupted).toBeGreaterThan(500);
 expect(interrupted).toBeLessThan(850);
 await motion(852,false,400);
 await page.waitForTimeout(50);
 expect((await dialog.boundingBox()).height).toBeGreaterThanOrEqual(interrupted-25);
 await expect.poll(async()=>Math.round((await dialog.boundingBox()).height)).toBe(852);
 await motion(852,false,0,"did");
 // Rotate, then ignore the delayed old portrait target rather than
 // applying its keyboard height to the new horizontal screen.
 await page.setViewportSize({width:852,height:393});
 await motion(200,true,0,"did",852);
 await checkCover(page,dialog,200,0,393);
 await motion(460,true,0,"did",393);
 await page.waitForTimeout(100);
 await checkCover(page,dialog,200,0,393);
 if(qa)await page.screenshot({path:`${qa}/native-motion-landscape.png`,scale:"css",animations:"disabled"});
});

test("keyboard beginning mid-swipe restores opaque navigation and remains latched",async({page})=>{
 await page.setViewportSize({width:393,height:852});
 const {dialog}=await enter(page,true);
 await page.locator(".home-messages").tap();await openChat(dialog);
 const outer=page.locator(".messages-screen"),peek=outer.locator(".message-inbox-peek");
 await page.mouse.move(5,70);await page.mouse.down();await page.mouse.move(115,70,{steps:6});
 await expect(dialog).toHaveCSS("transform","matrix(1, 0, 0, 1, 110, 0)");
 await expect(peek).toHaveCSS("visibility","visible");
 await keyboard(page,460,0,"up");
 await expect(dialog).toHaveCSS("transform","none");
 await expect(peek).toHaveCSS("visibility","hidden");
 await checkCover(page,dialog,460,0,852);
 if(qa)await page.screenshot({path:`${qa}/keyboard-interrupted-swipe.png`,scale:"css"});
 // Keyboard closes before the finger lifts, but the original edge gesture
 // must remain opaque instead of translating a moving viewport.
 await keyboard(page,null,0,"down");
 await page.mouse.move(175,70,{steps:5});
 await expect(dialog).toHaveCSS("transform","none");
 await page.mouse.up();
 await expect(dialog.getByRole("searchbox",{name:"Search conversations"})).toBeVisible();
 await checkCover(page,dialog,852,0,852);
 await expect(outer).not.toHaveAttribute("data-chat-dragging","true");
 // Repeat directly from inbox while it is about to uncover the game.
 await page.mouse.move(5,70);await page.mouse.down();await page.mouse.move(115,70,{steps:6});
 await expect(outer).not.toHaveCSS("clip-path","none");
 await keyboard(page,460,0,"up");
 await expect(outer).toHaveCSS("clip-path","none");
 await checkCover(page,dialog,460,0,852);
 await page.mouse.move(175,70,{steps:5});await page.mouse.up();
 await expect(dialog).toBeVisible();
 await keyboard(page,null,0,"down");
 await expect(dialog).toHaveCount(0);
 if(qa)await page.screenshot({path:`${qa}/keyboard-interrupted-home-restored.png`,scale:"css"});
});

test("returning from scrolled searched inbox preserves the actual destination and header",async({page})=>{
 await page.setViewportSize({width:393,height:852});
 const {dialog}=await enter(page,true,{manyFriends:true});
 await page.locator(".home-messages").tap();
 const search=dialog.getByRole("searchbox",{name:"Search conversations"});
 await search.fill("Trainer");await search.blur();
 const list=dialog.locator(".message-inbox-list");
 await list.evaluate(el=>el.scrollTop=1100);
 const original=await list.evaluate(el=>el.scrollTop);expect(original).toBeGreaterThan(500);
 const row=dialog.getByRole("button",{name:/Open conversation with Trainer 1[456]/}).first();
 await row.scrollIntoViewIfNeeded();
 const scroll=await list.evaluate(el=>el.scrollTop);
 await row.click();
 await expect(dialog.getByText("Practice conversation 36",{exact:true})).toBeVisible();
 await page.mouse.move(5,70);await page.mouse.down();await page.mouse.move(160,70,{steps:6});
 const peek=page.locator(".message-inbox-peek");
 await expect(peek).toHaveCSS("visibility","visible");
 await expect(peek.locator("input")).toHaveValue("Trainer");
 await expect.poll(()=>peek.locator(".message-inbox-list").evaluate(el=>el.scrollTop)).toBe(scroll);
 await expect(peek.locator(".message-header-actions button")).toHaveCount(1);
 if(qa)await page.screenshot({path:`${qa}/scrolled-inbox-preview.png`,scale:"css"});
 await page.mouse.up();
 await expect(search).toBeVisible();await expect(search).toHaveValue("Trainer");
 await expect.poll(()=>list.evaluate(el=>el.scrollTop)).toBe(scroll);
 if(qa)await page.screenshot({path:`${qa}/scrolled-inbox-restored.png`,scale:"css"});
});


// Real app paths rather than the component fixture: the Battles tab and
// in-battle header sit near the native safe-area edge. Keep the badge's
// full painted outline within the header without moving its tap target.
async function assertHeaderBadge(page,button,count,{minimum=44}={}) {
 await expect(button).toBeVisible();
 const badge=button.locator(".message-count-badge"), icon=button.locator("svg").first();
 await expect(badge).toHaveText(count>99?"99+":String(count));
 const [b,r,i]=await Promise.all([button,badge,icon].map(el=>el.boundingBox()));
 expect(b.width).toBeGreaterThanOrEqual(minimum);
 expect(b.height).toBeGreaterThanOrEqual(minimum);
 expect(r.height).toBe(18);
 expect(r.y-2).toBeGreaterThanOrEqual(b.y-0.5);
 expect(r.x-2).toBeGreaterThanOrEqual(0);
 expect(r.x+r.width+2).toBeLessThanOrEqual(await page.evaluate(()=>innerWidth));
 expect(Math.abs(i.x+i.width/2-b.x-b.width/2)).toBeLessThan(1.5);
 expect(Math.abs(i.y+i.height/2-b.y-b.height/2)).toBeLessThan(1.5);
 // Hit test the formerly clipped upper edge as well as the center.
 expect(await badge.evaluate(el=>{
   const r=el.getBoundingClientRect(),x=r.x+r.width/2;
   return [1,3,9,16].every(y=>document.elementFromPoint(x,r.y+y)===el);
 })).toBe(true);
 const next=await button.evaluate(el=>{
   const sibling=el.nextElementSibling??el.parentElement.nextElementSibling;
   return sibling?.getBoundingClientRect()?.left??null;
 });
 if(next!==null&&next>b.x)expect(r.x+r.width+2).toBeLessThanOrEqual(next+1);
}
for(const unreadCount of [1,106])test(`Friends card header badge ${unreadCount} stays entirely inside the safe header at every size`,async({page})=>{
 await page.setViewportSize({width:393,height:852});
 await enter(page,true,{unreadCount});
 await nav(page).getByRole("button",{name:/^Battles/}).click();
 const heading=page.locator(".friends-heading");
 const button=heading.getByRole("button",{name:`Messages and groups, ${unreadCount} unread`});
 for(const {width,height} of [{width:320,height:650},{width:393,height:852},{width:852,height:393}]){
  await page.setViewportSize({width,height});
  await button.scrollIntoViewIfNeeded();
  await assertHeaderBadge(page,button,unreadCount);
  if(qa)await page.screenshot({path:`${qa}/battles-${unreadCount}-${width}.png`,scale:"css",animations:"disabled"});
 }
 await button.click();
 await expect(page.getByRole("dialog",{name:"Messages",exact:true})).toBeVisible();
});

for(const unreadCount of [1,106])test(`active Battle Tower header badge ${unreadCount} keeps its top edge and existing envelope size`,async({page})=>{
 await page.setViewportSize({width:393,height:852});
 const {dialog,move,moveLabel}=await enter(page,false,{unreadCount});
 await dialog.getByRole("button",{name:"Back",exact:true}).click();
 await expect(dialog).toHaveCount(0);
 const button=page.locator(".battle-heading-actions").getByRole("button",{name:`Messages, ${unreadCount} unread`});
 for(const {width,height,minimum} of [{width:320,height:650,minimum:36},{width:393,height:852,minimum:44},{width:852,height:393,minimum:44}]){
  await page.setViewportSize({width,height});
  await assertHeaderBadge(page,button,unreadCount,{minimum});
  if(qa)await page.screenshot({path:`${qa}/active-battle-${unreadCount}-${width}.png`,scale:"css",animations:"disabled"});
 }
 await button.click();
 await expect(dialog).toBeVisible();
 await dialog.getByRole("button",{name:"Back",exact:true}).click();
 await expect(dialog).toHaveCount(0);
 await expect(move).toHaveAttribute("aria-label",moveLabel);
});


async function touchPath(page,x,y,dx,dy,{cancel=false,hold=0}={}){
 const cdp=await page.context().newCDPSession(page);
 await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});
 if(hold)await page.waitForTimeout(hold);
 for(let n=1;n<=6;n++)await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x+dx*n/6,y:y+dy*n/6}]});
 await cdp.send("Input.dispatchTouchEvent",{type:cancel?"touchCancel":"touchEnd",touchPoints:[]});
 await cdp.detach();
}

test("interior back swipes preserve scrolling, taps, editing, cancelled gestures and header hierarchy",async({page})=>{
 await page.setViewportSize({width:393,height:852});
 const {dialog}=await enter(page,true);
 await page.locator(".home-messages").tap();
 const inboxBack=dialog.getByRole("button",{name:"Back",exact:true});
 await expect(inboxBack).toBeVisible();
 await expect(dialog.getByRole("button",{name:"Close messages"})).toHaveCount(0);
 if(qa)await page.screenshot({path:`${qa}/inbox-back-arrow.png`,scale:"css",animations:"disabled"});
 await openChat(dialog);
 const compose=dialog.getByRole("textbox",{name:"Message",exact:true});
 const list=dialog.getByRole("log",{name:"Conversation"});
 await expect(compose).toBeVisible();
 await expect(dialog.getByRole("button",{name:"Close messages"})).toHaveCount(0);
 await expect(dialog.getByRole("button",{name:"Back to conversations"})).toBeVisible();
 if(qa)await page.screenshot({path:`${qa}/conversation-back-arrow.png`,scale:"css",animations:"disabled"});
 const scroll=await list.evaluate(el=>el.scrollTop);
 await touchPath(page,155,235,5,170);
 await expect(compose).toBeVisible();
 await expect.poll(()=>list.evaluate(el=>el.scrollTop)).toBeLessThan(scroll);
 // Intentional leftward or short rightward swipes never navigate.
 await touchPath(page,260,235,-150,0);
 await expect(compose).toBeVisible();
 await touchPath(page,120,235,49,0);
 await expect(compose).toBeVisible();
 await touchPath(page,120,235,160,0,{cancel:true});
 await expect(compose).toBeVisible();
 // Inputs own their touch gestures, so selecting or editing a draft is safe.
 await compose.fill("Safe draft");
 const box=await compose.boundingBox();
 await touchPath(page,box.x+20,box.y+box.height/2,Math.min(130,box.width-30),0);
 await expect(compose).toHaveValue("Safe draft");
 await expect(compose).toBeVisible();
 await compose.blur();
 // Mouse text selection does not unintentionally navigate.
 const message=list.locator(".friend-message p").last();
 await message.scrollIntoViewIfNeeded();
 const textBox=await message.boundingBox();
 await page.mouse.move(textBox.x+6,textBox.y+8);await page.mouse.down();
 await page.mouse.move(textBox.x+Math.min(120,textBox.width-4),textBox.y+8,{steps:6});await page.mouse.up();
 await expect(compose).toBeVisible();
 await page.evaluate(()=>window.getSelection()?.removeAllRanges());
 // A real swipe from the message transcript, not a screen edge, reveals inbox.
 await touchPath(page,122,230,175,0);
 await expect(inboxBack).toBeVisible();
 await expect(dialog.getByRole("searchbox",{name:"Search conversations"})).toBeVisible();
 await openChat(dialog);
 await expect(compose).toHaveValue("Safe draft");
 await dialog.getByRole("button",{name:"Back to conversations"}).click();
 await expect(inboxBack).toBeVisible();
 // A real swipe from the middle of an inbox row returns to Home without opening the row.
 const row=dialog.getByRole("button",{name:/Open conversation with Trainer Friend/});
 const r=await row.boundingBox();
 await touchPath(page,r.x+110,r.y+r.height/2,165,0);
 await expect(dialog).toHaveCount(0);
 await expect(page.locator(".page-home .topbar")).toBeVisible();
 await page.locator(".home-messages").tap();
 await expect(inboxBack).toBeVisible();await inboxBack.click();
 await expect(dialog).toHaveCount(0);
});

test("long-press message actions and reaction taps win over an interior back swipe",async({page})=>{
 const {dialog}=await enter(page,false,{includeGroup:true});
 await dialog.getByRole("button",{name:/Open conversation with QA Group/}).click();
 const bubble=dialog.getByText("Practice conversation 36",{exact:true});
 await expect(bubble).toBeVisible();
 const b=await bubble.boundingBox();
 const x=b.x+Math.min(20,b.width/2), y=b.y+b.height/2;
 // Hold to open the real group reaction tray. A later horizontal movement
 // is reserved for this held gesture, not interpreted as a back swipe.
 await touchPath(page,x,y,0,0,{hold:530});
 const actions=dialog.getByRole("group",{name:"Message actions"});
 await expect(actions).toBeVisible();
 const target=actions.getByRole("button",{name:/^React /}).first();
 await target.scrollIntoViewIfNeeded();
 await expect(target).toBeInViewport();
 await expect.poll(()=>target.evaluate(el=>{const r=el.getBoundingClientRect();return !!document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest("[data-gesture-lock]");})).toBe(true);
 const a=await target.boundingBox();
 await touchPath(page,a.x+a.width/2,a.y+a.height/2,105,0);
 await expect(dialog.getByRole("textbox",{name:"Message",exact:true})).toBeVisible();
 await expect(actions).toBeVisible();
 await target.tap();
 await expect(actions).toHaveCount(0);
 await expect(dialog.getByRole("textbox",{name:"Message",exact:true})).toBeVisible();
});
