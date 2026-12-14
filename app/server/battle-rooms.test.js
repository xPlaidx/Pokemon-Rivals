import test from "node:test";
import assert from "node:assert/strict";
import { battleRoomFixture } from "./test-support/battle-room-fixture.js";
import { checkRoomPreview } from "../shared/battle-rooms.js";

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

test("team preview reveals six species to seated trainers, but never exposes their locked lineups", {timeout:60000}, async t => {
  const { call, ok, names } = await battleRoomFixture(fn => t.after(fn));
  const rosterFor = i => Array.from({length:6},(_,j)=>`${names[i]}-${j}`);
  const browse = i => ok("battle-rooms?teamPreview=1",undefined,i);
  for (const [format,count,size] of [["singles",2,3],["doubles",2,4],["ffa",3,3],["quads",4,3]]) {
    const room = await ok("battle-rooms",{format,teamPreview:true},0,201);
    const path = `battle-rooms/${room.id}`;
    assert.equal(room.phase,"roster");
    assert.deepEqual(await ok("battle-rooms",undefined,1),[],"a legacy client can't join an unsupported room");
    assert.equal((await call(`${path}/join`,{seat:1},1)).status,404);
    assert.equal((await call(`${path}/preview`,{roster:rosterFor(4)},4)).status,404);
    const initial = await ok(`${path}/preview`,{roster:rosterFor(0)},0);
    assert.deepEqual(initial.lobby.myRoster,rosterFor(0));
    assert.equal(initial.lobby.seats[0].roster,undefined);
    assert.equal((await browse(1))[0].seats[0].roster,undefined);
    assert.equal((await call(`${path}/ready`,{team:rosterFor(0).slice(-size),source:"collection",revision:0},0)).status,409);
    for (let i=1;i<count;i++) {
      await ok(`${path}/join`,{seat:i,teamPreview:true},i);
      assert.equal((await browse(i))[0].seats[0].roster,undefined);
      const invalid = [...rosterFor(i).slice(0,5),rosterFor(0)[5]];
      assert.equal((await call(`${path}/preview`,{roster:invalid},i)).status,400);
      await ok(`${path}/preview`,{roster:rosterFor(i)},i);
    }
    const opened = (await browse(1))[0];
    assert.equal(opened.phase,"lineup");
    assert.deepEqual(opened.seats[0].roster.map(x=>x.species),["Bulbasaur","Squirtle","Pikachu","Pidgey","Caterpie","Eevee"]);
    assert.ok(opened.seats[0].roster.every(mon=>Object.keys(mon).every(key=>["species","form"].includes(key))));
    assert.equal((await call(`${path}/preview`,{roster:rosterFor(0)},0)).status,409);
    const choice = i => ({team:rosterFor(i).slice(-size).reverse(),source:"collection",revision:opened.revision});
    const outside = {...choice(0),team:[...choice(0).team.slice(1),`${names[0]}-6`]};
    assert.equal((await call(`${path}/ready`,outside,0)).status,400);
    assert.equal((await call(`${path}/ready`,{...choice(0),revision:opened.revision-1},0)).status,409);
    for(let i=0;i<count;i++) {
      const result = await ok(`${path}/ready`,choice(i),i);
      if(i < count-1) {
        assert.equal(result.room,undefined);
        assert.equal(result.lobby.seats[i].ready,true);
        for(const pathToCheck of ["battle-rooms?teamPreview=1", "rooms"]) {
          const other = await ok(pathToCheck,undefined,count-1);
          assert.ok(choice(i).team.every(id=>!JSON.stringify(other).includes(id)));
        }
      } else {
        assert.ok(result.room.battle);
        assert.equal(result.room.lobbyFormat,format);
      }
    }
    for(let i=0;i<count;i++) {
      const own = (await ok("rooms",undefined,i)).find(r=>r.id===room.id).battle.party;
      assert.deepEqual(own.map(mon=>mon.id),choice(i).team,"only the private lineup enters battle, in the chosen order");
    }
    await ok(`rooms/${room.id}/cancel`,{},0);
  }
});

test("direct invites reserve seats, support AI partners and invalidate old private picks after a leave", async t => {
  const { call, ok, names } = await battleRoomFixture(fn => t.after(fn));
  const roster = i => Array.from({length:6},(_,j)=>`${names[i]}-${j}`);
  const room = await ok("battle-rooms",{format:"quads",teamPreview:true,invite:[names[1],"ai",names[3]],roster:roster(0)},0,201);
  const path = `battle-rooms/${room.id}`;
  assert.deepEqual(await ok("battle-rooms?teamPreview=1",undefined,2),[]);
  assert.equal((await call(`${path}/join`,{seat:1,teamPreview:true},2)).status,404);
  assert.equal((await call(`${path}/join`,{seat:3,teamPreview:true},1)).status,409);
  for(const i of [1,3]) {
    await ok(`${path}/join`,{seat:i,teamPreview:true},i);
    await ok(`${path}/preview`,{roster:roster(i)},i);
  }
  const first = (await ok("battle-rooms?teamPreview=1",undefined,0))[0];
  assert.equal(first.phase,"lineup");
  const choose = (i, revision) => ({team:roster(i).slice(0,3),source:"collection",revision});
  await ok(`${path}/ready`,choose(0,first.revision),0);
  await ok(`${path}/leave`,{},3);
  const reopened = (await ok("battle-rooms?teamPreview=1",undefined,1))[0];
  assert.equal(reopened.phase,"roster");
  assert.equal(reopened.seats[0].ready,false);
  assert.equal(reopened.seats[0].roster,undefined);
  assert.equal((await call(`${path}/ready`,choose(1,first.revision),1)).status,409);
  await ok(`${path}/join`,{seat:3,teamPreview:true},3);
  const second = (await ok(`${path}/preview`,{roster:roster(3)},3)).lobby;
  assert.ok(second.revision>first.revision);
  for(const i of [0,1,3]) {
    const out = await ok(`${path}/ready`,choose(i,second.revision),i);
    if (i===3) {
      assert.deepEqual(out.room.slots,[names[0],names[1],"ai",names[3]]);
      assert.ok(out.room.battle);
    }
  }
});

test("small collections can use preview without pretending to have six Pokémon", () => {
  const player = { party: Array.from({length:5},(_,id)=>({id:String(id),species:"Pikachu"})) };
  assert.equal(checkRoomPreview(player,["0","1","2","3","4"],"doubles").length,5);
  assert.throws(()=>checkRoomPreview(player,["0","1","2","3"],"doubles"),/Choose 5/);
  assert.throws(()=>checkRoomPreview({party:player.party.slice(0,3)},["0","1","2"],"doubles"),/at least 4/);
});

test("declining an invited multiplayer seat fills it with an AI, without showing any unsubmitted roster", async t => {
  const { call, ok, names } = await battleRoomFixture(fn => t.after(fn));
  const roster = i => Array.from({length:6},(_,j)=>`${names[i]}-${j}`);
  const room = await ok("battle-rooms",{format:"ffa",teamPreview:true,invite:[names[1],names[2]],roster:roster(0)},0,201);
  const path = `battle-rooms/${room.id}`;
  assert.equal((await call(`${path}/decline`,{},3)).status,404);
  await ok(`${path}/decline`,{},2,204);
  await ok(`${path}/join`,{seat:1,teamPreview:true},1);
  const before = (await ok("battle-rooms?teamPreview=1",undefined,1))[0];
  assert.equal(before.phase,"roster");
  assert.equal(before.seats[0].roster,undefined);
  assert.equal(before.seats[2].name,"Trainer AI");
  const after = (await ok(`${path}/preview`,{roster:roster(1)},1)).lobby;
  assert.equal(after.phase,"lineup");
  const choose = i => ({team:roster(i).slice(0,3),source:"collection",revision:after.revision});
  await ok(`${path}/ready`,choose(0),0);
  const started = (await ok(`${path}/ready`,choose(1),1)).room;
  assert.ok(started.battle);
  assert.equal(started.aiNames.length,1);
});
