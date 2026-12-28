import test from "node:test";
import assert from "node:assert/strict";
import { battleRoomFixture } from "./test-support/battle-room-fixture.js";
import { setup } from "./test-support/hoenn-journey.js";
import { createGuestClient, GUEST_KEY } from "../src/guest.js";
import { day } from "../shared/economy.js";

const seed = (p, tickets) => {
  p.day = day();
  p.tickets = tickets;
  p.research = 900;
  p.money = 700;
  p.fossils = { found:["helixfossil","domefossil"], held:["helixfossil","domefossil"], revived:[], project:null };
};
const checkTicket = p => {
  assert.equal(p.tickets, 0);
  assert.equal(p.research, 900);
  assert.equal(p.money, 700);
  assert.equal(p.itemUsage.ticket, 1);
  assert.deepEqual(p.fossils.held, ["domefossil"]);
  assert.equal(p.fossils.project.fossil, "helixfossil");
};

test("guest ticket revival works offline and persists through reload", () => {
  const { store } = setup();
  const save = JSON.parse(store.getItem(GUEST_KEY));
  seed(save.player, 1);
  store.setItem(GUEST_KEY, JSON.stringify(save));
  const local = createGuestClient(store);
  assert.equal(local.api("me").fossilTicketsVersion, 1);
  checkTicket(local.api("oak/fossil-start-ticket", { id:"helixfossil" }));
  assert.throws(() => local.api("oak/fossil-start-ticket", { id:"domefossil" }), /already working/);
  checkTicket(createGuestClient(store).api("me"));
});

test("signed-in ticket revival enforces balance; legacy clients can still start and collect", async t => {
  const fixture = await battleRoomFixture(fn => t.after(fn), { seedPlayer(p, i) {
    seed(p, i === 1 ? 0 : 1);
    if (i === 3) {
      p.fossils.held.shift();
      p.fossils.project = { fossil:"helixfossil", startedAt:0, endsAt:21600000 };
    }
  }});
  assert.equal((await fixture.ok("health")).fossilTickets, 1);
  assert.equal((await fixture.ok("me", undefined, 0)).fossilTicketsVersion, 1);
  const replies = await Promise.all(["helixfossil","domefossil"].map(id => fixture.call("oak/fossil-start-ticket", { id }, 0)));
  assert.deepEqual(replies.map(r => r.status).sort(), [200, 400]);
  const p = await fixture.ok("me", undefined, 0);
  assert.equal(p.tickets, 0);
  assert.equal(p.itemUsage.ticket, 1);
  assert.equal(p.fossils.held.length, 1);
  assert.equal(p.research, 900);
  assert.equal(p.money, 700);
  const empty = await fixture.call("oak/fossil-start-ticket", { id:"helixfossil" }, 1);
  assert.equal(empty.status, 400);
  assert.match(JSON.stringify(empty.data), /Expedition Ticket/);
  assert.equal((await fixture.ok("me", undefined, 1)).fossils.held.length, 2);
  const legacy = await fixture.ok("oak/fossil-start", { id:"helixfossil" }, 2);
  assert.equal(legacy.research, 400);
  assert.equal(legacy.tickets, 1);
  const existing = await fixture.ok("oak/fossil-collect", {}, 3);
  assert.equal(existing.fossils.project, null);
  assert.deepEqual(existing.fossils.revived, ["helixfossil"]);
  assert.equal(existing.tickets, 1);
  assert.equal(existing.research, 900);
});
