import { gameDay } from "../shared/reset-clock.js";
import test from 'node:test';
import assert from 'node:assert/strict';
import {Dex} from '@pkmn/sim';
import {healAtCenter,conditionNow,centerFreeToday} from '../shared/condition.js';
import {createGuestClient,GUEST_KEY} from '../src/guest.js';
const dex=Dex.mod('gen3'),now=Date.now();
const mon=(id)=>({id,species:'Pikachu',level:12,moveIds:['thundershock'],ivs:{},evs:{},cond:{hp:0,maxhp:35,pp:{thundershock:0},status:'par',statusUntil:now+900000,at:now}});
// Today's free visit is already used in these fixtures, so a heal costs tickets as before.
const player=()=>({tickets:5,party:[mon('a'),mon('b'),mon('box')],teamIds:['a','b'],centerFree:{day:gameDay()}});
test('Center spends exactly one ticket, revives and fully restores active party only',()=>{
 const p=player(),box=structuredClone(p.party[2]);healAtCenter(p,dex,now);assert.equal(p.tickets,4);
 for(const c of p.party.slice(0,2)){const st=conditionNow(c,now,dex);assert.equal(st.hp,st.maxhp);assert.equal(st.status,null);assert.deepEqual(st.pp,st.ppMax);}
 assert.deepEqual(p.party[2],box);assert.throws(()=>healAtCenter(p,dex,now),/full strength/);assert.equal(p.tickets,4);
});
test('Center never spends on insufficient tickets and leaves away party unchanged',()=>{
 const p=player();p.tickets=0;const before=structuredClone(p);assert.throws(()=>healAtCenter(p,dex,now),/1 expedition/);assert.deepEqual(p,before);
 p.tickets=5;p.idleExpedition={away:['b']};const away=structuredClone(p.party[1]);healAtCenter(p,dex,now);assert.deepEqual(p.party[1],away);assert.equal(p.tickets,4);
 p.idleExpedition.away=['a','b'];assert.throws(()=>healAtCenter(p,dex,now),/available/);assert.equal(p.tickets,4);
});
test('Guest Center persists ticket deduction and healing',()=>{
 const m=new Map(),storage={getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v)};const client=createGuestClient(storage);client.start('Bulbasaur');const save=JSON.parse(m.get(GUEST_KEY));Object.assign(save.player,player());m.set(GUEST_KEY,JSON.stringify(save));
 const healed=client.api('center/heal',{});assert.equal(healed.tickets,4);assert.equal(JSON.parse(m.get(GUEST_KEY)).player.party[0].cond,undefined);
});

test("account Center uses server tickets and rejects repeat heals without spending", async (t) => {
  const { spawn } = await import("node:child_process");
  const { DatabaseSync } = await import("node:sqlite");
  const { mkdtemp, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { once } = await import("node:events");
  const dir = await mkdtemp(join(tmpdir(), "rivals-center-"));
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
      name: "CenterQA",
      email: "center@example.test",
      password: "testing-password-123",
      register: true,
    })
  ).data.token;
  assert.ok(token);
  const db = new DatabaseSync(join(dir, "game.sqlite"));
  t.after(() => db.close());
  const stored = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get("CenterQA").data);
  Object.assign(stored, player(), {starterPending:false, rivalPending:false});
  db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(stored), "CenterQA");
  const healed = await call("center/heal", {cost:0, tickets:999});
  assert.equal(healed.status,200);assert.equal(healed.data.tickets,4);
  assert.equal(healed.data.party[0].condition.hp,healed.data.party[0].condition.maxhp);
  assert.equal((await call("center/heal", {})).status,400);
  assert.equal((await call("me")).data.tickets,4);
});

test('legacy all-party expeditions and simulated saves never spend tickets',()=>{
 const p=player();p.idleExpedition={};assert.throws(()=>healAtCenter(p,dex,now),/available/);assert.equal(p.tickets,5);
 delete p.idleExpedition;p.simulated=true;assert.throws(()=>healAtCenter(p,dex,now),/full strength/);assert.equal(p.tickets,5);
});

test('the first Center visit of each UTC day is free and later ones cost one ticket',()=>{
 const p=player();delete p.centerFree;p.tickets=0;
 assert.equal(centerFreeToday(p,now),true);
 healAtCenter(p,dex,now);assert.equal(p.tickets,0,'free: no tickets needed or spent');
 assert.equal(centerFreeToday(p,now),false);
 p.party[0].cond={hp:0,maxhp:35,pp:{thundershock:0},status:null,at:now};
 assert.throws(()=>healAtCenter(p,dex,now),/1 expedition/);
 p.tickets=1;healAtCenter(p,dex,now);assert.equal(p.tickets,0);
 assert.equal(centerFreeToday(p,now+86400000),true,'free again the next day');
});
