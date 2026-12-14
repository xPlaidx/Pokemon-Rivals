import test from "node:test";
import assert from "node:assert/strict";
import { battleRoomFixture } from "./test-support/battle-room-fixture.js";

test("friend Battle Rooms protect seats and start Singles, Doubles, Triples, and Quads only when full and ready", {timeout:60000}, async t => {
  const { call, ok, names } = await battleRoomFixture(fn => t.after(fn));
  for (const [format,count,size] of [["singles",2,3],["doubles",2,4],["ffa",3,3],["quads",4,3]]) {
    const browse = player => ok("battle-rooms",undefined,player);
    const team = player => ({team:Array.from({length:size},(_,j)=>`${names[player]}-${j}`),source:"collection"});
    const room = await ok("battle-rooms",{format},0,201);
    const path = `battle-rooms/${room.id}`;
    assert.equal(room.seats.length,count);
    assert.deepEqual(await browse(4),[]);
    assert.equal((await call(`${path}/join`,{seat:1},4)).status,404);
    assert.equal((await call("rooms/join",{code:room.id},4)).status,404);
    assert.equal((await call("battle-rooms",{format},0)).status,409);
    assert.equal((await call(`rooms/${room.id}/accept`,team(0),0)).status,409);
    const before = await ok(`${path}/ready`,team(0),0);
    assert.equal(before.lobby.seats[0].ready,true);
    assert.deepEqual(before.lobby.myTeam,team(0).team);
    const seen = (await browse(1))[0];
    assert.equal(seen.host,names[0]);
    assert.equal(seen.joined,false);
    assert.ok(!Object.hasOwn(seen,"myTeam"));
    assert.ok(!JSON.stringify(seen).includes(`${names[0]}-0`));
    const order = format === "quads" ? [2,1,3] : Array.from({length:count-1},(_,i)=>i+1);
    for (const i of order) {
      await ok(`${path}/join`,{seat:i},i);
      if (i === order[0]) assert.equal((await call(`${path}/join`,{seat:i},3 === i ? 2 : 3)).status,409);
    }
    assert.deepEqual(await browse(0).then(list=>list[0].seats.map(s=>s.name)),names.slice(0,count));
    assert.equal((await call(`${path}/close`,{},1)).status,403);
    assert.equal((await call(`${path}/ready`,team(0),4)).status,404);
    assert.equal((await call(`${path}/ready`,team(0),1)).status,400);
    const unready = await ok(`${path}/ready`,{ready:false},0);
    assert.equal(unready.lobby.seats[0].ready,false);
    for (let i=1; i<count; i++) {
      const ready = await ok(`${path}/ready`,team(i),i);
      assert.equal(ready.lobby.seats[i].ready,true,"a full room still waits on the unready host");
    }
    const started = (await ok(`${path}/ready`,team(0),0)).room;
    assert.equal(started.started,true);
    assert.equal(started.lobbyFormat,format);
    assert.ok(started.battle);
    if (format === "quads") assert.deepEqual(started.slots,names.slice(0,4));
    assert.deepEqual(await browse(0),[]);
    for (let i=0; i<count; i++) {
      const battle = (await ok("rooms",undefined,i)).find(r=>r.id===room.id);
      assert.ok(battle?.battle, "all joined trainers receive their existing match view");
    }
    assert.equal((await call(`${path}/leave`,{},1)).status,409,"a stale lobby Leave must not forfeit the battle");
    assert.equal((await call(`${path}/close`,{},0)).status,409,"a stale lobby Close must not cancel the battle");
    await ok(`rooms/${room.id}/cancel`,{},0);
  }
  const room = await ok("battle-rooms",{format:"quads"},0,201);
  const path = `battle-rooms/${room.id}`;
  await ok(`${path}/join`,{seat:2},2);
  await ok(`${path}/leave`,{},2);
  await ok(`${path}/join`,{seat:2},1);
  await ok(`${path}/close`,{},0);
  assert.equal((await call(`${path}/join`,{seat:1},2)).status,404);
  assert.deepEqual(await ok("battle-rooms",undefined,1),[]);
});
