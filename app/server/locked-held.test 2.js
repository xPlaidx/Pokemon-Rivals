import test from "node:test";
import assert from "node:assert/strict";
import { itemUsable, itemAvailable, wildObtainable } from "../shared/region-content.js";
import { ensureItems, equipItem } from "../shared/items.js";

const mon = (id, extra = {}) => ({ id, species: "Cubone", level: 10, xp: 0, ...extra });
const player = (extra = {}) => ({ name: "T", items: {}, party: [mon("a")], teamIds: ["a"], regionsOpen: [], ...extra });

test("items a wild Pokémon can hold are usable in Kanto, other Johto items are not until Johto opens", () => {
  for (const id of ["thickclub", "luckyegg", "kingsrock", "lightball", "stick", "metalpowder", "dragonscale", "sun_stone"]) {
    assert.equal(wildObtainable(id), true, id);
    assert.equal(itemUsable(player(), id), true, id);
  }
  for (const id of ["amuletcoin", "soothebell", "upgrade", "luckypunch"]) {
    assert.equal(wildObtainable(id), false, id);
    assert.equal(itemUsable(player(), id), false, id);
    assert.equal(itemUsable(player({ regionsOpen: ["johto"] }), id), true, id);
  }
  assert.equal(itemAvailable(player(), "thickclub"), false, "the shop and rewards still wait for Johto");
});
test("a Thick Club found on a wild Cubone can be held in Kanto", () => {
  const p = player({ items: { thickclub: 1 } });
  equipItem(p, "a", "thickclub");
  assert.equal(p.party[0].heldItem, "thickclub");
  assert.equal(p.items.thickclub, 0);
  assert.throws(() => equipItem(player({ items: { amuletcoin: 1 } }), "a", "amuletcoin"), /region first/);
});
test("a locked Johto item that arrives on a traded Pokémon goes to the Bag and does not take effect", () => {
  const p = player({ party: [mon("a", { heldItem: "amuletcoin" }), mon("b", { heldItem: "thickclub" })], items: { amuletcoin: 1 } });
  ensureItems(p);
  assert.equal(p.party[0].heldItem, null);
  assert.equal(p.items.amuletcoin, 2);
  assert.equal(p.party[1].heldItem, "thickclub", "wild-obtainable items stay");
  const open = player({ regionsOpen: ["johto"], party: [mon("a", { heldItem: "amuletcoin" })] });
  ensureItems(open);
  assert.equal(open.party[0].heldItem, "amuletcoin");
});
