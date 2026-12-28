import assert from "node:assert/strict";
import test from "node:test";
import { setup } from "./test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { SPECIAL_ORDER_PERMIT } from "../shared/items.js";
import { specialOrdersView } from "../shared/special-orders.js";

test("the guest shop and fossil revival spend the same persisted ticket balance", () => {
  const { store, client } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player, {
    tickets: 10,
    research: 4000,
    oak: { projects: { [SPECIAL_ORDER_PERMIT]: 10000 }, bonuses: { [SPECIAL_ORDER_PERMIT]: true }, trades: {} },
    fossils: { found: ["helixfossil", "domefossil"], held: ["helixfossil", "domefossil"] },
  });
  store.setItem(GUEST_KEY, JSON.stringify(data));
  const initial = client.api("me");
  assert.equal(initial.specialOrdersVersion, 2);
  assert.equal(initial.fossilTicketsVersion, 1);
  const view = specialOrdersView(initial);
  assert.equal(view.offers.length, 3);
  const supply = view.offers.find(x => x.remaining);
  client.api("mart/special-order", { ...supply, day: view.day, catalogVersion: view.catalogVersion });
  const afterOrder = client.api("me");
  assert.equal(afterOrder.tickets, initial.tickets - supply.tickets);
  assert.equal(afterOrder.items[supply.item], (initial.items[supply.item] || 0) + supply.quantity);
  client.api("oak/fossil-start-ticket", { id: "helixfossil" });
  const afterRevival = client.api("me");
  assert.equal(afterRevival.tickets, initial.tickets - supply.tickets - 1);
  assert.equal(afterRevival.money, initial.money);
  assert.equal(afterRevival.research, initial.research);
  assert.equal(afterRevival.fossils.project.fossil, "helixfossil");
  assert.deepEqual(afterRevival.fossils.held, ["domefossil"]);
  assert.equal(specialOrdersView(afterRevival).offers.find(x => x.id === supply.id).remaining, 0);
  assert.equal(JSON.parse(store.getItem(GUEST_KEY)).player.tickets, afterRevival.tickets);
});
