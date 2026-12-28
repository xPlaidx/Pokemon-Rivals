import { test } from "node:test";
import assert from "node:assert/strict";
import { fitMessageViewport } from "../src/message-screen-viewport.js";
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
