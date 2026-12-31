import {test,expect} from "@playwright/test";
import {spawn} from "node:child_process";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {once} from "node:events";
test("real released web login uses compressed bundles and reuses them across fresh navigation",async({browser})=>{
 const dir=await mkdtemp(join(tmpdir(),"rivals-web-browser-"));
 const child=spawn(process.execPath,["server/index.js"],{env:{...process.env,RIVALS_NO_EVENTS:"1",NODE_ENV:"test",PORT:"0",RIVALS_HOST:"127.0.0.1",RIVALS_DATA_DIR:dir,RIVALS_TEST_REGISTRATION:"1",RIVALS_TRUSTED_PROXY_IPS:""},stdio:["ignore","pipe","pipe"]});
 const ctx=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true});
 try{
 const base=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error("startup timeout")),15000);child.once("error",reject);child.once("exit",code=>{clearTimeout(timer);reject(Error("exit "+code))});child.stdout.on("data",d=>{const m=String(d).match(/127\.0\.0\.1:(\d+)/);if(m){clearTimeout(timer);resolve("http://127.0.0.1:"+m[1])}})});
 const sizes=async page=>{
  await page.goto(base,{waitUntil:"load"});await expect(page.getByRole("button",{name:"Sign in",exact:true})).toBeVisible();
  return page.evaluate(()=>performance.getEntriesByType("resource").filter(e=>/\/assets\/index-[^/]+\.(js|css)$/.test(new URL(e.name).pathname)).map(e=>({file:new URL(e.name).pathname,transferred:e.transferSize,encoded:e.encodedBodySize,decoded:e.decodedBodySize})));
 };
 const p1=await ctx.newPage();const cold=await sizes(p1);await p1.close();
 expect(cold).toHaveLength(2);expect(cold.every(x=>x.transferred>0&&x.encoded<x.decoded*.25)).toBe(true);
 const p2=await ctx.newPage();const warm=await sizes(p2);expect(warm).toHaveLength(2);expect(warm.every(x=>x.transferred===0)).toBe(true);
 console.log("real cold",cold,"real warm",warm);
 }finally{await ctx.close();if(child.exitCode===null){child.kill();await once(child,"exit")}await rm(dir,{recursive:true,force:true})}
});
