import test from "node:test";
import assert from "node:assert/strict";
import { Dex } from "@pkmn/sim";
import { centerPayment, healAtCenter, healOutsideBattle, heldByNurse } from "../shared/condition.js";
import { gameDay } from "../shared/reset-clock.js";

const dex = Dex.mod("gen3"), now = Date.now();
const hurt = () => ({ hp: 0, maxhp: 35, pp: { thundershock: 0 }, status: "par", statusUntil: now + 900000, at: now });
const player = (vouchers) => ({
  tickets: 5,
  items: { centervoucher: vouchers },
  party: [{ id: "a", species: "Pikachu", level: 12, moveIds: ["thundershock"], ivs: {}, evs: {}, cond: hurt() }],
  teamIds: ["a"],
});
const injure = (p) => (p.party[0].cond = hurt());

test("the Center uses the free visit first, then vouchers, then tickets", () => {
  const p = player(2);
  const order = [];
  for (let n = 0; n < 4; n++) {
    injure(p);
    order.push(centerPayment(p, now));
    healAtCenter(p, dex, now);
    assert.equal(p.party[0].cond, undefined);
  }
  assert.deepEqual(order, ["free", "voucher", "voucher", "ticket"]);
  assert.equal(p.items.centervoucher, 0);
  assert.equal(p.tickets, 4);
});

test("a voucher pays for a visit with no tickets left, and a refused visit spends nothing", () => {
  const p = player(1);
  p.centerFree = { day: gameDay(now) };
  p.tickets = 0;
  healAtCenter(p, dex, now);
  assert.equal(p.items.centervoucher, 0);
  assert.equal(p.tickets, 0);
  assert.throws(() => healAtCenter(p, dex, now), /1 expedition/);
  const full = player(1);
  full.centerFree = { day: gameDay(now) };
  delete full.party[0].cond;
  assert.throws(() => healAtCenter(full, dex, now), /full strength/);
  assert.equal(full.items.centervoucher, 1);
});

test("Nurse Joy holds vouchers: none can be used from the Bag, or while the Center is closed", () => {
  assert.equal(heldByNurse("centervoucher"), true);
  assert.equal(heldByNurse("potion"), false);
  for (const gymRun of [undefined, { active: true }]) {
    const p = { ...player(2), gymRun };
    assert.throws(() => healOutsideBattle(p, { item: "centervoucher" }, dex, now), /Nurse Joy/);
    assert.equal(p.items.centervoucher, 2);
  }
  const closed = { ...player(2), gymRun: { active: true } };
  assert.throws(() => healAtCenter(closed, dex, now), /Gym run/);
  assert.equal(closed.items.centervoucher, 2);
});
