import test from 'node:test';
import assert from 'node:assert/strict';
import {Battle,Dex} from '@pkmn/sim';
import {startIdle,settleIdle,IDLE_DURATION,IDLE_INTERVAL} from '../shared/idle.js';
import {discoverItem} from '../shared/items.js';
import {buyItem} from '../shared/mart.js';
import {createGuestClient,GUEST_KEY} from '../src/guest.js';
const engine={Battle,dex:Dex.mod('gen3')};
function player(){return {name:'RopeQA',tickets:7,balls:20,great:0,money:2000,party:[{id:'a',species:'Bulbasaur',level:10,xp:0,moveIds:['tackle']},{id:'b',species:'Pikachu',level:10,xp:0,moveIds:['thundershock']}],teamIds:['a','b'],items:{},badges:[],pokedex:{caught:[],seen:[]}};}
test('Escape Rope costs 500, is findable, and is consumed exactly once on early return',()=>{
 const p=player();buyItem(p,'escaperope',2);assert.equal(p.money,1000);assert.equal(p.items.escaperope,2);
 const found=discoverItem(p,n=>n===100?25:0,true);assert.equal(found,'escaperope');assert.equal(p.items.escaperope,3);
 startIdle(p,{region:'forest',team:['a'],balls:0},100,'rope',1234,engine.dex);
 assert.equal(settleIdle(p,engine,100+IDLE_INTERVAL,'Recalled'),true);assert.equal(p.items.escaperope,2);assert.equal(p.idleExpedition,null);assert.equal(p.tickets,6);
 assert.equal(settleIdle(p,engine,100+IDLE_INTERVAL,'Recalled'),false);assert.equal(p.items.escaperope,2);
});
test('ordinary end reasons cannot return a team early and completed timers never consume ropes',()=>{
 const p=player();startIdle(p,{region:'forest',team:['a'],balls:0},100,'wait',1234,engine.dex);
 const before=structuredClone(p);for(const reason of [null,'Party fainted','Location changed']){assert.equal(settleIdle(p,engine,101,reason),false);assert.deepEqual(p,before);}
 assert.throws(()=>settleIdle(p,engine,101,'Recalled'),/Escape Rope/);assert.deepEqual(p,before);
 p.items.escaperope=1;assert.equal(settleIdle(p,engine,100+IDLE_DURATION,'Recalled'),true);assert.equal(p.items.escaperope,1);
});
test('Guest rejects free recall, consumes a bought rope, and persists return through reload',()=>{
 const m=new Map(),storage={getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v)};let client=createGuestClient(storage);client.start('Bulbasaur');let s=JSON.parse(m.get(GUEST_KEY));Object.assign(s.player,player());m.set(GUEST_KEY,JSON.stringify(s));client.api('idle/start',{region:'forest',team:['a'],balls:0});
 assert.throws(()=>client.api('idle/recall',{}),/Escape Rope/);assert.ok(client.api('me').idleExpedition);
 client.api('mart/buy',{item:'escaperope',quantity:1});const result=client.api('idle/recall',{});assert.equal(result.items.escaperope,0);assert.equal(result.idleExpedition,null);assert.equal(result.money,1500);
 assert.equal(createGuestClient(storage).api('me').idleSummary.reason,'Recalled');
});

test("account Escape Rope purchase and recall validate price, stock and single consumption", async (t) => {
  const { spawn } = await import("node:child_process");
  const { DatabaseSync } = await import("node:sqlite");
  const { mkdtemp, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { once } = await import("node:events");
  const dir = await mkdtemp(join(tmpdir(), "rivals-rope-"));
  const child = spawn(process.execPath, ["server/index.js"], {
    env: {
      ...process.env,
      NODE_ENV: "test",
      PORT: "0",
      RIVALS_HOST: "127.0.0.1",
      RIVALS_DATA_DIR: dir,
      RIVALS_TRUSTED_PROXY_IPS: "",
      RIVALS_TEST_REGISTRATION: "1",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  t.after(async () => {
    if (child.exitCode === null) {
      child.kill();
      await once(child, "exit");
    }
    await rm(dir, { recursive: true, force: true });
  });
  const base = await new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(Error("Server startup timed out")),
      15000,
    );
    child.once("error", reject);
    child.stdout.on("data", (d) => {
      const m = String(d).match(/127\.0\.0\.1:(\d+)/);
      if (m) {
        clearTimeout(timer);
        resolve(`http://127.0.0.1:${m[1]}/api/`);
      }
    });
  });
  let token;
  const call = async (path, body) => {
    const r = await fetch(base + path, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: r.status, data: await r.json() };
  };
  token = (
    await call("auth", {
      name: "RopeQA",
      email: "rope@example.test",
      password: "testing-password-123",
      register: true,
    })
  ).data.token;
  assert.ok(token);
  const db = new DatabaseSync(join(dir, "game.sqlite"));t.after(() => db.close());
  const stored=JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get("RopeQA").data);
  Object.assign(stored,player(),{starterPending:false,rivalPending:false});db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(stored),"RopeQA");
  assert.equal((await call('idle/start',{region:'forest',team:['a'],balls:0})).status,200);
  assert.equal((await call('idle/recall',{item:'potion',cost:0})).status,400);
  assert.ok((await call('me')).data.idleExpedition);
  const bought=await call('mart/buy',{item:'escaperope',quantity:1,price:1});assert.equal(bought.status,200);assert.equal(bought.data.money,1500);
  const result=await call('idle/recall',{});assert.equal(result.status,200);assert.equal(result.data.items.escaperope,0);assert.equal(result.data.idleExpedition,null);assert.equal(result.data.tickets,6);
  assert.equal((await call('idle/recall',{})).status,400);assert.equal((await call('me')).data.items.escaperope,0);
});
