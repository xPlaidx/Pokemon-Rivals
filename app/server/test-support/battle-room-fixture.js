import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";

export async function battleRoomFixture(cleanup, { seedPlayer, processEnv } = {}) {
  const dir = await mkdtemp(join(tmpdir(), "rivals-battle-rooms-"));
  let child, base, nodeEnv="test",extraEnv={};
  async function stop(){
    if(child?.exitCode===null){const exited=once(child,"exit");child.kill();await exited;}
  }
  async function start(){
    child=spawn(process.execPath,["server/index.js"],{env:{...process.env,...(processEnv||{}),...extraEnv,
      NODE_ENV:nodeEnv,PORT:"0",RIVALS_HOST:"127.0.0.1",RIVALS_DATA_DIR:dir,
      RIVALS_TRUSTED_PROXY_IPS:"",RIVALS_TEST_REGISTRATION:"1",RIVALS_NO_EVENTS:"1",
    },stdio:["ignore","pipe","pipe"]});
    const errors=[];child.stderr.on("data",chunk=>errors.push(String(chunk)));
    base=await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error("Local account server timed out.")),15000);
      child.once("error",reject);
      child.once("exit",code=>{clearTimeout(timer);reject(Error(`Server exited: ${code} ${errors.join("")}`));});
      child.stdout.on("data",chunk=>{const m=String(chunk).match(/127\.0\.0\.1:(\d+)/);if(m){clearTimeout(timer);resolve(`http://127.0.0.1:${m[1]}/api/`);}});
    });
  }
  cleanup(async()=>{await stop();await rm(dir,{recursive:true,force:true});});
  await start();
  const names = ["LobbyHost","LobbyRival","LobbyPartner","LobbyFourth","LobbyStranger"];
  const tokens = [];
  const call = async (path, body, player, token = tokens[player]) => {
    const response = await fetch(base + path, {
      method: body === undefined ? "GET" : "POST", body: body === undefined ? undefined : JSON.stringify(body),
      headers: {"Content-Type":"application/json", ...(token ? {Authorization:`Bearer ${token}`} : {})},
      signal:AbortSignal.timeout(10000),
    });
    return {status:response.status, data:response.status === 204 ? null : await response.json()};
  };
  const ok = async (path, body, player, status = 200) => {
    const r = await call(path, body, player);
    assert.equal(r.status,status,`${path}: ${JSON.stringify(r.data)}`);
    return r.data;
  };
  for (const name of names)
    tokens.push((await ok("auth", {name,email:`${name}@example.test`,password:"testing-password-123",register:true})).token);
  const db = new DatabaseSync(join(dir,"game.sqlite"));
  for (const [i,name] of names.entries()) {
    const p = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get(name).data);
    p.friends = i < 4 ? names.slice(0,4).filter(n => n !== name) : [];
    p.starterPending = false;
    p.rivalPending = false;
    p.party = ["Bulbasaur","Squirtle","Pikachu","Pidgey","Caterpie","Eevee","Oddish"].map((species,j) => ({
      ...p.party[0], species, id:`${name}-${j}`, moveIds:["tackle"], level:50, growthVersion:1,
    }));
    p.items = { ...p.items, liechiberry: 1 };
    p.teamIds = p.party.slice(0,6).map(mon => mon.id);
    seedPlayer?.(p, i);
    db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(p),name);
  }
  db.close();
  return {call,ok,names,tokens,get base(){return base;},dataDir:dir,async restart(options={}){await stop();nodeEnv=options.nodeEnv||nodeEnv;extraEnv={...extraEnv,...options.env};await start();}};
}
