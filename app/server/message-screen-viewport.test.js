import { test } from "node:test";
import assert from "node:assert/strict";
import { fitMessageViewport, messageKeyboardSettled, sampleMessageKeyboardMotion, retargetMessageKeyboardMotion } from "../src/message-screen-viewport.js";
test("message cover spans layout viewport while content follows panned keyboard",()=>{
  assert.deepEqual(fitMessageViewport({layoutHeight:852,baselineHeight:852,visualHeight:331,visualTop:74,nativeState:"up",editing:true}),{cover:852,top:74,height:331,keyboard:true});
  assert.deepEqual(fitMessageViewport({layoutHeight:393,baselineHeight:393,visualHeight:210,visualTop:37,nativeState:"up",editing:true}),{cover:393,top:37,height:210,keyboard:true});
});
test("stale visual offset is ignored after native keyboard dismissal",()=>{
  assert.deepEqual(fitMessageViewport({layoutHeight:852,baselineHeight:852,visualHeight:331,visualTop:74,nativeState:"down",previouslyOpen:true}),{cover:852,top:0,height:852,keyboard:false});
});
test("browser fallback stays latched until its viewport actually restores",()=>{
  assert.deepEqual(fitMessageViewport({layoutHeight:852,baselineHeight:852,visualHeight:331,visualTop:74,previouslyOpen:true}),{cover:852,top:74,height:331,keyboard:true});
  assert.deepEqual(fitMessageViewport({layoutHeight:852,baselineHeight:852,visualHeight:852,visualTop:74,previouslyOpen:true}),{cover:852,top:0,height:852,keyboard:false});
});

test("native UIKit responder supplies visible height even when WKWebView stays full size",()=>{
 const bounds=fitMessageViewport({layoutHeight:852,baselineHeight:852,visualHeight:852,nativeVisibleHeight:460,nativeState:"up"});
 assert.deepEqual(bounds,{cover:852,top:0,height:460,keyboard:true});
 assert.deepEqual(fitMessageViewport({layoutHeight:852,visualHeight:852,nativeVisibleHeight:460,nativeState:"down"}),{cover:852,top:0,height:852,keyboard:false});
});

test("native down does not reveal the destination until viewport and editor settle",()=>{
 const full={layoutHeight:852,restingHeight:852,visualHeight:852,visualTop:0,nativeState:"down"};
 assert.equal(messageKeyboardSettled({...full,visualHeight:460,visualTop:60}),false);
 assert.equal(messageKeyboardSettled({...full,nativeEditor:true}),false);
 assert.equal(messageKeyboardSettled({...full,nativeState:"up"}),false);
 assert.equal(messageKeyboardSettled({...full,visualTop:20}),false);
 assert.equal(messageKeyboardSettled(full),true);
 assert.equal(messageKeyboardSettled({...full,nativeState:undefined,domEditor:true}),false);
});

test("native keyboard interpolation opens and closes steadily, ignoring stale visual viewport",()=>{
 const open=retargetMessageKeyboardMotion(null,{height:460,open:true,duration:300,curve:7,phase:"will"},0,852);
 assert.equal(sampleMessageKeyboardMotion(open,0).height,852);
 const midway=sampleMessageKeyboardMotion(open,150);
 assert.equal(midway.height,656);
 assert.equal(midway.moving,true);
 assert.equal(retargetMessageKeyboardMotion(open,{height:460,open:true,duration:300,curve:7,phase:"will"},150,656),open);
 assert.deepEqual(fitMessageViewport({layoutHeight:852,visualHeight:331,visualTop:74,nativeState:"up",nativeFrame:midway}),{cover:852,top:0,height:656,keyboard:true});
 const close=retargetMessageKeyboardMotion(open,{height:852,open:false,duration:300,curve:7,phase:"will"},150,656);
 assert.equal(close.from,656);
 assert.equal(sampleMessageKeyboardMotion(close,300).height,754);
 const done=retargetMessageKeyboardMotion(close,{height:852,open:false,duration:0,phase:"did"},450,754);
 assert.deepEqual(fitMessageViewport({layoutHeight:852,visualHeight:331,visualTop:74,nativeState:"down",nativeFrame:sampleMessageKeyboardMotion(done,450)}),{cover:852,top:0,height:852,keyboard:false});
});

test("Reduce Motion skips interpolation, not the keyboard's final layout",()=>{
 const motion=retargetMessageKeyboardMotion(null,{height:460,open:true,duration:300,phase:"will"},100,852,true);
 assert.deepEqual(sampleMessageKeyboardMotion(motion,100),{height:460,open:true,moving:false});
});
