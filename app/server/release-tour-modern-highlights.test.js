import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {getReleaseTour} from "../src/release-tour-data.js";
import {verifyReleaseTour} from "../scripts/verify-release-tour.mjs";
const recent=["5.5.5","5.5.6",...Array.from({length:11},(_,i)=>`5.6.${i}`)];
test("all 81 recent walkthroughs use measured rectangles in the exact PNG coordinate space",()=>{
 let count=0;
 for(const version of recent){
  const steps=getReleaseTour(version);assert.ok(steps?.length,version);
  for(const step of steps){const {width,height,rect,rects}=step.highlight;const data=readFileSync(new URL(`../public${step.image}`,import.meta.url));assert.equal(width,data.readUInt32BE(16));assert.equal(height,data.readUInt32BE(20));assert.ok((rects||[rect]).every(([l,t,r,b])=>l>=0&&t>=0&&r>l&&b>t&&r<=width&&b<=height));count++;}
  if(version.startsWith("5.6."))assert.doesNotThrow(()=>verifyReleaseTour(version));
 }
 assert.equal(count,81);
});
test("a modern release cannot build when a highlight is missing, invalid, or cropped away",()=>{
 const step=getReleaseTour("5.6.10")[0],original=step.highlight;
 try{delete step.highlight;assert.throws(()=>verifyReleaseTour("5.6.10"),/missing calibrated highlight/);
 step.highlight={...original,rects:[[0,0,9999,40]]};assert.throws(()=>verifyReleaseTour("5.6.10"),/invalid walkthrough highlight/);
 step.highlight={...original,crop:[0,5]};assert.throws(()=>verifyReleaseTour("5.6.10"),/invalid walkthrough highlight crop/);
 }finally{step.highlight=original;}
 assert.doesNotThrow(()=>verifyReleaseTour("5.6.10"));
});
