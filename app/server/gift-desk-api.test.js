import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("the owner previews and sends once; existing signed-in accounts get the gift on sync", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-gift-desk-"));
  const pushLog = join(dir,"gift-push.jsonl");
  await writeFile(pushLog, "");
  const child = spawn(process.execPath, ["server/index.js"], {env: {...process.env, NODE_ENV:"test", PORT:"0", RIVALS_HOST:"127.0.0.1", RIVALS_DATA_DIR:dir, RIVALS_TEST_REGISTRATION:"1", RIVALS_TRUSTED_PROXY_IPS:"", RIVALS_BETA_CODE:"local-test-beta", RIVALS_APNS_FAKE:pushLog}});
  t.after(async () => { if (child.exitCode === null) { const done = once(child,"exit"); child.kill(); await done; } await rm(dir,{recursive:true,force:true}); });
  const url = await new Promise((resolve,reject) => {
    const timer = setTimeout(() => reject(Error("Test server did not start")), 12_000);
    child.once("exit", (code) => { clearTimeout(timer); reject(Error("Server exit " + code)); });
    child.stdout.on("data", chunk => { const port=String(chunk).match(/127\.0\.0\.1:(\d+)/)?.[1]; if(port){clearTimeout(timer);resolve("http://127.0.0.1:"+port);} });
    child.stderr.on("data", chunk => { if(String(chunk).includes("Error")) t.diagnostic(String(chunk)); });
  });
  const key = "a".repeat(64);
  async function call(path, data, token) {
    const res = await fetch(url + path, { method: data ? "POST" : "GET", headers: { ...(data ? {"Content-Type":"application/json"} : {}), ...(token ? {Authorization:"Bearer "+token} : {}) }, body: data ? JSON.stringify(data) : undefined });
    return { status: res.status, body: res.status === 204 ? null : await res.json() };
  }
  const register = (name) => call("/api/auth", { name, email:name.toLowerCase()+"@example.test", password:"test-password-123", starter:"Bulbasaur",register:true });
  const { body: alice, status } = await register("Alice");
  assert.equal(status,200);
  assert.equal((await call("/gift-desk/options",null,key)).status,503);
  await writeFile(join(dir,"gift-desk-admin.sha256"),createHash("sha256").update(key).digest("hex"));
  const payload = {title:"A gift from Jared",message:"Thanks for playing!",gift:{kind:"shiny-egg"}};
  assert.equal((await call("/gift-desk/preview",payload,alice.token)).status,403);
  assert.equal((await call("/gift-desk/preview",payload)).status,403);
  const {body:draft,status:prepared} = await call("/gift-desk/preview",payload,key);
  assert.equal(prepared,200); assert.equal(draft.recipients,1);
  assert.equal((await call("/gift-desk/send",{id:draft.id},key)).status,400);
  let first=(await call("/api/me",null,alice.token)).body;
  assert.equal(first.giftDeskReceipts,undefined);
  const {body:bob}=await register("Bob");
  const send=()=>call("/gift-desk/send",{id:draft.id,confirm:true},key);
  assert.equal((await send()).status,200); assert.equal((await send()).status,200);
  first=(await call("/api/me",null,alice.token)).body;
  assert.equal(first.eggs.list.length,1); assert.equal(first.eggs.list[0].guaranteedShiny,true);
  assert.equal(first.giftDeskReceipts[draft.id].title,payload.title);
  assert.equal((await call("/api/gift-desk/seen",{id:draft.id},bob.token)).status,404);
  assert.equal((await call("/api/me",null,bob.token)).body.giftDeskReceipts,undefined);
  const seen=(await call("/api/gift-desk/seen",{id:draft.id},alice.token)).body;
  assert.equal(seen.giftDeskReceipts[draft.id].seen,true);
  assert.equal((await call("/api/me",null,alice.token)).body.eggs.list.length,1);

  assert.equal((await call("/api/gift-desk/channel",{channel:"main"},bob.token)).status,200);
  assert.equal((await call("/api/gift-desk/channel",{channel:"beta",betaToken:"fake"},bob.token)).status,403);
  const {body:access}=await call("/app-update/beta/access",{code:"local-test-beta"});
  assert.ok(access.token);
  assert.equal((await call("/api/gift-desk/channel",{channel:"beta",betaToken:access.token},alice.token)).status,200);
  const {body:charlie}=await register("Charlie");
  const yes = "e".repeat(64), no = "f".repeat(64), other = "9".repeat(64);
  assert.equal((await call("/api/push/register",{token:yes,gifts:true},alice.token)).status,204);
  assert.equal((await call("/api/push/register",{token:no,gifts:false},alice.token)).status,204);
  assert.equal((await call("/api/push/register",{token:other,gifts:true},bob.token)).status,204);
  const moneyOf=async (token)=>(await call("/api/me",null,token)).body.money || 0;
  const baseline=await Promise.all([alice,bob,charlie].map(v=>moneyOf(v.token)));
  const {body:moneyDraft}=await call("/gift-desk/preview",{audience:"beta",title:"Free Gift Test",gift:{kind:"money",amount:1}},key);
  assert.equal(moneyDraft.audience,"beta");
  assert.equal(moneyDraft.recipients,1);
  const {body:mainDraft}=await call("/gift-desk/preview",{audience:"main",gift:{kind:"money",amount:1}},key);
  assert.equal(mainDraft.audience,"main"); assert.equal(mainDraft.recipients,1);
  assert.equal(await moneyOf(alice.token),baseline[0]); // preview grants nothing
  // Switching after preview does not swap the approved recipient set.
  assert.equal((await call("/api/gift-desk/channel",{channel:"main"},alice.token)).status,200);
  assert.equal((await call("/gift-desk/send",{id:moneyDraft.id,confirm:true},key)).status,200);
  assert.equal((await call("/gift-desk/send",{id:moneyDraft.id,confirm:true},key)).status,200);
  const pushes = (await readFile(pushLog,"utf8")).trim().split("\n").map(JSON.parse);
  assert.equal(pushes.length,1);
  assert.equal(pushes[0].token,yes);
  assert.equal(pushes[0].screen,"gift");
  assert.equal(pushes[0].kind,"gift");
  assert.equal(pushes[0].collapseId,"gift-"+moneyDraft.id);
  assert.equal((await call("/api/alerts",null,alice.token)).body.giftPending,moneyDraft.id);
  assert.equal((await call("/api/alerts",null,bob.token)).body.giftPending,null);
  assert.deepEqual(await Promise.all([alice,bob,charlie].map(v=>moneyOf(v.token))),[baseline[0]+1,baseline[1],baseline[2]]);
  assert.equal(await moneyOf(alice.token),baseline[0]+1);
});
