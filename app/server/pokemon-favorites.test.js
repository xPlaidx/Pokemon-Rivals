import test from 'node:test';
import assert from 'node:assert/strict';
import {favoritePokemon} from '../shared/pokemon-identity.js';
import {createGuestClient,GUEST_KEY} from '../src/guest.js';
const player=()=>({party:[{id:'a',species:'Pikachu',level:20},{id:'b',species:'Pikachu',level:20}],teamIds:['a']});
test('favorites mark individual owned Pokémon independently and preserve gameplay data',()=>{
 const p=player(),before=structuredClone(p.party[0]);favoritePokemon(p,'a',true);favoritePokemon(p,'a',true);
 assert.equal(p.party[0].favorite,true);assert.equal(p.party[1].favorite,undefined);
 favoritePokemon(p,'b',true);assert.equal(p.party[1].favorite,true);
 favoritePokemon(p,'a',false);assert.deepEqual(p.party[0],before);assert.deepEqual(p.teamIds,['a']);
});
test('invalid favorite requests do not mutate any Pokémon',()=>{
 const p=player(),before=structuredClone(p);assert.throws(()=>favoritePokemon(p,'foreign',true),/own/);
 for(const v of ['true',1,null,undefined])assert.throws(()=>favoritePokemon(p,'a',v),/setting/);
 assert.deepEqual(p,before);
});
test('Guest favorite persists across reopening and party membership changes',()=>{
 const m=new Map(),storage={getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v)};let client=createGuestClient(storage);client.start('Bulbasaur');const save=JSON.parse(m.get(GUEST_KEY));Object.assign(save.player,player());m.set(GUEST_KEY,JSON.stringify(save));
 assert.equal(client.api('pokemon/favorite',{id:'b',favorite:true}).party.find(c=>c.id==='b').favorite,true);
 client=createGuestClient(storage);assert.equal(client.api('me').party.find(c=>c.id==='b').favorite,true);
 client.api('party',{ids:['a','b']});assert.equal(client.api('me').party.find(c=>c.id==='b').favorite,true);
 client.api('pokemon/favorite',{id:'b',favorite:false});assert.equal(createGuestClient(storage).api('me').party.find(c=>c.id==='b').favorite,undefined);
});

test("account favorites persist and reject foreign IDs and non-boolean values", async (t) => {
  const { spawn } = await import("node:child_process");
  const { DatabaseSync } = await import("node:sqlite");
  const { mkdtemp, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { once } = await import("node:events");
  const dir = await mkdtemp(join(tmpdir(), "rivals-favorite-"));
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
      name: "FavoriteQA",
      email: "favorite@example.test",
      password: "testing-password-123",
      register: true,
    })
  ).data.token;
  assert.ok(token);
  const db = new DatabaseSync(join(dir, "game.sqlite"));t.after(() => db.close());
 const stored=JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get("FavoriteQA").data);
 Object.assign(stored,player());db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(stored),"FavoriteQA");
 let r=await call('pokemon/favorite',{id:'b',favorite:true});assert.equal(r.status,200);assert.equal(r.data.party.find(c=>c.id==='b').favorite,true);
 assert.equal((await call('pokemon/favorite',{id:'foreign',favorite:true})).status,400);
 assert.equal((await call('pokemon/favorite',{id:'b',favorite:'false'})).status,400);
 assert.equal((await call('me')).data.party.find(c=>c.id==='b').favorite,true);
 r=await call('pokemon/favorite',{id:'b',favorite:false});assert.equal(r.status,200);assert.equal(r.data.party.find(c=>c.id==='b').favorite,undefined);
});
