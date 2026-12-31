import test from "node:test";
import assert from "node:assert/strict";
import { battleRoomFixture } from "./test-support/battle-room-fixture.js";
import { battleDecisionKey } from "../src/battle-target-stability.js";

test("older servers ignore polls and target-list ordering, but invalidate replaced or fainted occupants", () => {
  const b = { turn: 1, request: { active: [{ moves: [{ id: "tackle" }] }] }, seats: [
    { side: "p1", self: true, active: {species: "Pikachu", hp: 100} },
    { side: "p2", active: {species: "Eevee", hp: 100} },
    { side: "p3", active: {species: "Pidgey", hp: 100} },
  ], foes: [{side:"p3",loc:2}, {side:"p2",loc:1}] };
  const k = battleDecisionKey(b,"room");
  b.foes.reverse(); b.seats.reverse(); b.seats[0].active.hp = 70; b.seats[0].ready = true;
  assert.equal(battleDecisionKey(b,"room"), k);
  b.seats[0].active = {species: "Clefairy", hp:100};
  assert.notEqual(battleDecisionKey(b,"room"), k);
  const k2 = battleDecisionKey(b,"room");
  b.seats[0].active.fainted = true;
  assert.notEqual(battleDecisionKey(b,"room"), k2);
});

test("authenticated matches reject stale choices in every format and accept stable polls and legacy clients", {timeout:60000}, async t => {
  const { call, ok, names } = await battleRoomFixture(fn => t.after(fn));
  for (const [format,count,size] of [["singles",2,3],["doubles",2,4],["ffa",3,3],["quads",4,3]]) {
    const room = await ok("battle-rooms",{format},0,201);
    const path = "battle-rooms/"+room.id;
    const action = "rooms/"+room.id+"/move";
    for (let i=1;i<count;i++) await ok(path+"/join",{seat:i},i);
    for (let i=0;i<count;i++) await ok(path+"/ready",{team:Array.from({length:size},(_,j)=>names[i]+"-"+j),source:"collection"},i);
    const view = async i => (await ok("rooms",undefined,i)).find(r=>r.id===room.id).battle;
    const choice = b => format==="doubles" ? "move 1 1, move 1 2" : ["ffa","quads"].includes(format) ? "move 1 "+b.foes[0].loc : "move 1";
    const first=await view(0);
    assert.match(first.choiceVersion,/^[a-f0-9]{64}$/);
    assert.equal((await view(0)).choiceVersion,first.choiceVersion);
    assert.equal((await call(action,{choice:choice(first),choiceVersion:"stale"},0)).status,409);
    assert.equal((await view(0)).waiting,false);
    for(let i=1;i<count;i++){
      const other=await view(i);
      const result=await call(action,{choice:choice(other),choiceVersion:other.choiceVersion},i);
      assert.equal(result.status,200,JSON.stringify(result.data));
    }
    assert.equal((await view(0)).choiceVersion,first.choiceVersion,"others locking choices does not invalidate the target picker");
    await ok(action,{choice:choice(first),choiceVersion:first.choiceVersion},0);
    const second=await view(0);
    assert.notEqual(second.choiceVersion,first.choiceVersion);
    assert.equal((await call(action,{choice:choice(second),choiceVersion:first.choiceVersion},0)).status,409);
    assert.equal((await view(0)).waiting,false);
    // old app clients can submit without the new capability.
    await ok(action,{choice:choice(second)},0);
    await ok("rooms/"+room.id+"/cancel",{},0);
  }
});
