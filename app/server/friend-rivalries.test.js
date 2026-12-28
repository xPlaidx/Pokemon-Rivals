import test from "node:test";
import assert from "node:assert/strict";
import { battleRoomFixture } from "./test-support/battle-room-fixture.js";
import { friendBattleStats, recordBattleStat, forgetBattleOpponent } from "./friend-battle-stats.js";

const list = "battle-rooms?teamPreview=1&rivalries=1";
const matches = async (ok, player, id) => (await ok("rooms", undefined, player)).find(room => room.id === id);
function setupTools(ok, names) {
  const roster = (player, start = 0) => Array.from({length:6}, (_, j) => `${names[player]}-${j + start}`);
  const ready = async (id, players, size, {revision = 0, shift = 0} = {}) => {
    let result;
    for (let i = 0; i < players; ++i)
      result = await ok(`battle-rooms/${id}/ready`, { team: roster(i).slice(shift, shift + size), revision, source: "collection" }, i);
    assert.ok(result.room?.battle);
    return result.room;
  };
  const prepare = async (id, players, size) => {
    for (let i = 0; i < players; ++i) {
      if (i) await ok(`battle-rooms/${id}/join`, { seat: i, teamPreview: true, rivalries: true }, i);
      await ok(`battle-rooms/${id}/preview`, { roster: roster(i) }, i);
    }
    return ready(id, players, size);
  };
  const rematch = (id, player, accept = true) => ok(`rooms/${id}/rematch`, { accept }, player);
  return { roster, ready, prepare, rematch };
}

test("best of three preserves a private locked six, scores games once, and rematches use new rooms", { timeout: 60_000 }, async t => {
  const {call, ok, names} = await battleRoomFixture(fn => t.after(fn));
  const {prepare, ready, roster, rematch} = setupTools(ok, names);
  assert.equal((await ok("health")).friendRivalries, 1);
  for (const input of [{format: "quads", teamPreview: true}, {format: "singles", teamPreview: false}])
    assert.equal((await call("battle-rooms", {...input,bestOf: 3}, 0)).status, 400);
  const {id:first} = await ok("battle-rooms", { format: "singles", teamPreview: true, bestOf: 3 }, 0, 201);
  assert.deepEqual(await ok("battle-rooms?teamPreview=1",undefined,1), []);
  assert.equal((await call(`battle-rooms/${first}/join`, {seat: 1, teamPreview:true}, 1)).status,404);
  await prepare(first, 2, 3);
  assert.equal((await call(`rooms/${first}/rematch`,{accept:true},0)).status,409);
  await ok(`rooms/${first}/leave`,{},1);
  const result1 = await matches(ok,0,first);
  assert.deepEqual(result1.series, {bestOf:3,game:1,wins:{[names[0]]:1,[names[1]]:0},complete:false,winner:null});
  assert.equal((await call(`rooms/${first}/rematch`,{accept:true},4)).status,404);
  assert.deepEqual((await rematch(first,0)).rematch.accepted,[names[0]]);
  assert.deepEqual((await rematch(first,0,false)).rematch.accepted,[]);
  assert.equal((await rematch(first,1)).rematch.nextRoomId,null);
  const second = (await rematch(first,0)).rematch.nextRoomId;
  assert.ok(second && second !== first);
  assert.equal((await rematch(first,1)).rematch.nextRoomId,second);
  const [again] = await ok(list,undefined,1);
  assert.equal(again.id,second);
  assert.equal(again.previousRoomId,first);
  assert.equal(again.series.game,2);
  assert.equal(again.phase,"lineup");
  assert.deepEqual(again.myRoster,roster(1));
  assert.deepEqual(again.myTeam,[]);
  assert.ok(!JSON.stringify(again).includes(roster(0)[0]));
  assert.ok(again.seats[0].roster.every(mon => Object.keys(mon).every(key => ["species","form","shiny"].includes(key))));
  assert.equal((await call(`battle-rooms/${second}/preview`,{roster:roster(0,1)},0)).status,409);
  assert.equal((await call(`battle-rooms/${second}/ready`,{team:[...roster(0).slice(0,2),`${names[0]}-6`],revision:0,source:"collection"},0)).status,400);
  assert.equal((await call(`rooms/${first}/move`,{choice:"move 1"},0)).status,400,"stale action can't apply to game two");
  await ready(second,2,3,{shift:3});
  await ok(`rooms/${second}/leave`,{},0);
  const result2 = await matches(ok,1,second);
  assert.deepEqual(result2.series, {bestOf:3,game:2,wins:{[names[0]]:1,[names[1]]:1},complete:false,winner:null});
  await rematch(second,1);
  const third = (await rematch(second,0)).rematch.nextRoomId;
  await ready(third,2,3);
  await ok(`rooms/${third}/leave`,{},1);
  await ok(`rooms/${third}/leave`,{},1); // retries are idempotent
  assert.deepEqual((await matches(ok,0,third)).series, {bestOf:3,game:3,wins:{[names[0]]:2,[names[1]]:1},complete:true,winner:names[0]});
  const stats = await ok("friend-battle-stats",undefined,0);
  assert.deepEqual(stats.games.map(r=>[r.id,r.outcome]),[[third,"win"],[second,"loss"],[first,"win"]]);
  assert.deepEqual(stats.series.map(r=>[r.id,r.outcome]),[[first,"win"]]);
  assert.deepEqual(stats.totals.games.singles,{wins:2,losses:1,draws:0});
  assert.deepEqual(stats.totals.opponents[names[1]].series.singles,{wins:1,losses:0,draws:0});
  assert.deepEqual((await ok("friend-battle-stats",undefined,4)).games,[]);
  assert.deepEqual(await ok("friend-battle-stats",undefined,0),stats,"fresh API reads the same stored record");
  await rematch(third,0);
  const fresh = (await rematch(third,1)).rematch.nextRoomId;
  assert.notEqual(fresh,third);
  const after = (await ok(list,undefined,1))[0];
  assert.equal(after.phase,"roster");
  assert.deepEqual(after.myRoster,[]);
  assert.deepEqual(after.series, {bestOf:3,game:1,wins:{[names[0]]:0,[names[1]]:0},complete:false,winner:null});
  assert.equal((await matches(ok,0,first)).series.game,1,"prior result remains an independent immutable snapshot");
  await ok(`battle-rooms/${fresh}/leave`, {}, 1);
  assert.deepEqual((await matches(ok,0,third)).rematch,{accepted:[],nextRoomId:null,closed:true});
  assert.equal((await rematch(third,0)).rematch.closed,true,"a canceled handoff cannot be resurrected");
  await ok("account/delete",{password:"testing-password-123"},1,204);
  const scrubbed = await ok("friend-battle-stats",undefined,0);
  assert.deepEqual(scrubbed.games,[]);
  assert.deepEqual(scrubbed.series,[]);
  assert.deepEqual(scrubbed.totals.opponents,{});
  assert.deepEqual(scrubbed.totals.games,stats.totals.games);
});

test("human Quads allows a fresh rematch and excludes partners from head-to-head", { timeout: 60_000 }, async t => {
  const {call, ok, names} = await battleRoomFixture(fn => t.after(fn));
  const {prepare, rematch} = setupTools(ok,names);
  const {id} = await ok("battle-rooms",{format:"quads",teamPreview:true},0,201);
  await prepare(id,4,3);
  await ok(`rooms/${id}/leave`,{},1);
  await ok(`rooms/${id}/leave`,{},3);
  const stats = await ok("friend-battle-stats",undefined,0);
  assert.equal(stats.games[0].outcome,"win");
  assert.deepEqual(stats.games[0].opponents,[names[1],names[3]]);
  assert.equal(stats.totals.opponents[names[2]], undefined);
  for(const i of [0,1,2]) assert.equal((await rematch(id,i)).rematch.nextRoomId,null);
  const next = (await rematch(id,3)).rematch.nextRoomId;
  assert.ok(next && next!==id);
  assert.deepEqual((await ok(list,undefined,2))[0].seats.map(seat => seat.name),names.slice(0,4));
  assert.equal((await call(`battle-rooms/${next}/join`,{seat:1,teamPreview:true},4)).status,404);
});

test("keeps lifetime totals and isolates historical untyped wins", () => {
  const p = { friendRecords: { Rival: { wins: 7, losses: 4, last: 1 } } };
  assert.deepEqual(friendBattleStats(p).games,[]);
  for (let n = 1; n <= 70; n++) recordBattleStat(p,"games",{id:`g${n}`,format:"singles",opponents:["Rival"],outcome:"win",versus:{Rival:"win"},at:n});
  p.friendRecords.Rival.wins++;
  const stats = friendBattleStats(p);
  assert.deepEqual(stats.legacy,{Rival:{wins:7,losses:4}});
  assert.equal(stats.games.length,60);
  assert.equal(stats.totals.games.singles.wins,70);
  assert.equal(stats.totals.opponents.Rival.games.singles.wins,70);
  assert.equal(forgetBattleOpponent(p,"Rival"),true);
  assert.deepEqual(stats.games,[]);
  assert.deepEqual(stats.legacy,{});
  assert.deepEqual(stats.totals.opponents,{});
  assert.equal(stats.totals.games.singles.wins,70,"anonymous lifetime totals remain unchanged");
});

test("changing an unused revealed Pokémon closes a negotiated continuation without completing the series", { timeout: 60_000 }, async t => {
  const {call, ok, names} = await battleRoomFixture(fn => t.after(fn));
  const {prepare, rematch, roster} = setupTools(ok,names);
  const {id} = await ok("battle-rooms",{format:"doubles",teamPreview:true,bestOf:3},0,201);
  await prepare(id,2,4);
  await ok(`rooms/${id}/leave`,{},1);
  await rematch(id,1);
  const next = (await rematch(id,0)).rematch.nextRoomId;
  assert.equal((await ok(list,undefined,1))[0].phase,"lineup");
  await ok("pokemon/release", {ids:[roster(1)[5]]}, 1);
  for (const i of [0,1]) {
    const ready = await call(`battle-rooms/${next}/ready`, {team: roster(i).slice(0,4), revision:0, source:"collection"}, i);
    assert.equal(ready.status, i ? 409 : 200);
    if(i) assert.match(ready.data.error,/locked roster changed/);
  }
  assert.deepEqual((await matches(ok,0,id)).rematch,{accepted:[],nextRoomId:null,closed:true});
  const stats = await ok("friend-battle-stats",undefined,0);
  assert.equal(stats.games.length,1);
  assert.equal(stats.series.length,0);
  assert.deepEqual(await ok(list,undefined,0),[]);
});

test("a Gen IV double knockout is recorded as a draw and repeats the same series game", { timeout: 60_000 }, async t => {
  const {ok, names} = await battleRoomFixture(fn => t.after(fn), {seedPlayer(p, i) {
    if (i > 1) return;
    for (const c of p.party) {
      c.species = i ? "Caterpie" : "Golem";
      c.moveIds = [i ? "tackle" : "explosion"];
    }
  }});
  const {prepare, rematch} = setupTools(ok,names);
  const {id} = await ok("battle-rooms",{format:"singles",teamPreview:true,bestOf:3},0,201);
  await prepare(id,2,3);
  for (let i = 1; i <= 3; ++i) {
    await ok(`rooms/${id}/move`,{choice:"move 1"},0);
    await ok(`rooms/${id}/move`,{choice:"move 1"},1);
    if (i < 3) {
      await ok(`rooms/${id}/move`,{choice:`switch ${i+1}`},0);
      await ok(`rooms/${id}/move`,{choice:`switch ${i+1}`},1);
    }
  }
  const result = await matches(ok,0,id);
  assert.equal(result.battle.ended,true);
  assert.deepEqual(result.series,{bestOf:3,game:1,wins:{[names[0]]:0,[names[1]]:0},complete:false,winner:null});
  assert.deepEqual((await ok("friend-battle-stats",undefined,0)).totals.games.singles,{wins:0,losses:0,draws:1});
  await rematch(id,0);
  await rematch(id,1);
  assert.equal((await ok(list,undefined,0))[0].series.game,1);
});
