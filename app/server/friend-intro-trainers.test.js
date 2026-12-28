import test from "node:test";
import assert from "node:assert/strict";
import { battleRoomFixture } from "./test-support/battle-room-fixture.js";

const defaultLook = { style: "classic", background: "none" };
const looks = [
  { style: "ocean", background: "water" },
  { style: "crimson", background: "cave" },
  { style: "forest", background: "tall-grass" },
  defaultLook,
];

test("intro cards show only the public appearance of seated trainers in all formats", { timeout: 30000 }, async t => {
  const { call, ok, names } = await battleRoomFixture(fn => t.after(fn), {
    seedPlayer(p, i) {
      if (i > 0 && i < 4) p.friends = [p.friends[0]]; // Friends of the host, but not of one another.
      const look = looks[i] || { style: "not-for-display", background: "not-for-display" };
      p.avatar = ["red", "leaf", "red", "unrecognized", "leaf"][i];
      p.cosmetics = {
        owned: { styles: [look.style], backgrounds: [look.background], seals: ["basic"] },
        equipped: { ...look, seals: ["basic"] },
      };
    },
  });
  assert.deepEqual((await ok("friends", undefined, 1)).friends.map(f => f.name), [names[0]]);
  const expected = names.slice(0, 4).map((name, i) => ({ name, avatar: i === 1 ? "leaf" : "red", look: looks[i] }));
  for (const [format, count, size] of [["singles",2,3],["doubles",2,4],["ffa",3,3],["quads",4,3]]) {
    const room = await ok("battle-rooms", { format }, 0, 201);
    const path = `battle-rooms/${room.id}`;
    for (let i = 1; i < count; i++) await ok(`${path}/join`, { seat: i }, i);
    assert.equal((await ok("battle-rooms", undefined, 0))[0].introTrainers, undefined);
    for (let i = 1; i < count; i++) {
      const team = Array.from({ length: size }, (_, j) => `${names[i]}-${j}`);
      assert.equal((await ok(`${path}/ready`, { team, source: "collection" }, i)).room, undefined);
    }
    const team = Array.from({ length: size }, (_, j) => `${names[0]}-${j}`);
    const started = (await ok(`${path}/ready`, { team, source: "collection" }, 0)).room;
    assert.equal(started.battle.turn, 1);
    assert.deepEqual(started.battle.introTrainers, expected.slice(0, count));
    for (let i = 0; i < count; i++) {
      const view = (await ok("rooms", undefined, i)).find(r => r.id === room.id);
      assert.deepEqual(view.battle.introTrainers, expected.slice(0, count));
    }
    assert.equal((await call("rooms/join", { code: room.id }, 4)).status, 404);
    assert.ok(!(await ok("rooms", undefined, 4)).some(view => view.id === room.id));
    await ok(`rooms/${room.id}/cancel`, {}, 0);
  }
});

test("AI seats have default public cards without looking up unrelated user accounts", { timeout: 30000 }, async t => {
  const { ok, names } = await battleRoomFixture(fn => t.after(fn));
  const room = await ok("quads", { opponents: ["ai", "ai", "ai"], mode: "rental" }, 0);
  assert.equal(room.battle.format, "quads");
  assert.equal(room.battle.introTrainers[0].name, names[0]);
  assert.deepEqual(room.battle.introTrainers.map(t => t.name), room.battle.seats.map(t => t.trainer));
  assert.deepEqual(room.battle.introTrainers.slice(1).map(t => t.look), [defaultLook, defaultLook, defaultLook]);
});
