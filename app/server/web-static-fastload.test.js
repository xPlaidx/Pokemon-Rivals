import {test} from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {request} from "node:http";
import {gunzipSync,brotliDecompressSync} from "node:zlib";
import {createHash} from "node:crypto";
import {mkdtemp,readFile,rm} from "node:fs/promises";
import {once} from "node:events";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {performance} from "node:perf_hooks";
const hash=b=>createHash("sha256").update(b).digest("hex");
test("released web JS/CSS negotiate safe immutable cache and compression; auth and HTML remain no-store",async t=>{
 const dir=await mkdtemp(join(tmpdir(),"rivals-web-fastload-"));
 const child=spawn(process.execPath,["server/index.js"],{env:{...process.env,RIVALS_NO_EVENTS:"1",NODE_ENV:"test",PORT:"0",RIVALS_HOST:"127.0.0.1",RIVALS_DATA_DIR:dir,RIVALS_TEST_REGISTRATION:"1",RIVALS_TRUSTED_PROXY_IPS:""},stdio:["ignore","pipe","pipe"]});
 t.after(async()=>{if(child.exitCode===null){child.kill();await once(child,"exit")}await rm(dir,{recursive:true,force:true})});
 const base=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error("startup timeout")),15000);child.once("error",reject);child.once("exit",code=>{clearTimeout(timer);reject(Error("exit "+code))});child.stdout.on("data",d=>{const m=String(d).match(/127\.0\.0\.1:(\d+)/);if(m){clearTimeout(timer);resolve("http://127.0.0.1:"+m[1])}})});
 const get=(path,encoding="identity",headers={})=>new Promise((resolve,reject)=>{const start=performance.now(),r=request(base+path,{headers:{"Accept-Encoding":encoding,...headers}},res=>{const chunks=[];res.on("data",c=>chunks.push(c));res.on("end",()=>resolve({status:res.statusCode,headers:res.headers,raw:Buffer.concat(chunks),ms:performance.now()-start}))});r.on("error",reject);r.end()});
 const index=await get("/");assert.equal(index.status,200);assert.equal(index.headers["cache-control"],"no-store");
 const assets=[...index.raw.toString().matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(m=>m[1]);assert.equal(assets.length,2);
 for(const path of assets){
  const expected=await readFile("dist"+path),identity=await get(path),gzip=await get(path,"gzip"),br=await get(path,"br");
  for(const r of [identity,gzip,br]){assert.equal(r.status,200);assert.equal(r.headers["cache-control"],"public, max-age=31536000, immutable");assert.match(r.headers.vary,/Accept-Encoding/i)}
  assert.equal(identity.headers["content-encoding"],undefined);assert.equal(gzip.headers["content-encoding"],"gzip");assert.equal(br.headers["content-encoding"],"br");
  assert.equal(hash(identity.raw),hash(expected));assert.equal(hash(gunzipSync(gzip.raw)),hash(expected));assert.equal(hash(brotliDecompressSync(br.raw)),hash(expected));
  assert.ok(gzip.raw.length<identity.raw.length*.25);assert.ok(br.raw.length<identity.raw.length*.25);
  const range=await get(path,"gzip",{Range:"bytes=0-99"});assert.equal(range.status,206);assert.equal(range.headers["content-encoding"],undefined);assert.deepEqual(range.raw,expected.subarray(0,100));
  console.log(path,identity.raw.length,"plain",gzip.raw.length,"gzip",br.raw.length,"br",Math.round(gzip.ms),"ms gzip local");
 }
 const health=await get("/api/health","gzip");assert.equal(health.headers["cache-control"],"no-store");
 const privateNoAuth=await get("/api/me","gzip");assert.equal(privateNoAuth.status,401);assert.equal(privateNoAuth.headers["cache-control"],"no-store");
 const asset=await get("/app-icons/rivals.png","gzip");assert.equal(asset.headers["cache-control"],"no-store");
 const nonexistent=await get("/assets/does-not-exist-ABCDEFGH.js","gzip");assert.equal(nonexistent.status,404);assert.equal(nonexistent.headers["cache-control"],"no-store");
});
