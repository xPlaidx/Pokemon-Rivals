import test from "node:test";
import assert from "node:assert/strict";
import { rollFossil, startFossilRevival, collectFossilEgg, snorlaxEncounter, FOSSIL_REVIVE_COST, FOSSIL_REVIVE_MS, ensureFossils } from "../shared/fossils.js";
import { tablesFor } from "../shared/expeditions.js";

const player = (extra = {}) => ({ name: "T", items: {}, party: [], teamIds: [], regionsOpen: [], research: 2000, pokedex: { seen: [], caught: [] }, ...extra });

test("a cave encounter has a 1% chance of a fossil, each fossil only once, and other places never drop one", () => {
  const p = player();
  assert.equal(rollFossil(p, "route-1", () => 0), null);
  assert.equal(rollFossil(p, "cave", () => 5), null);
  const seen = new Set();
  for (let i = 0; i < 10; i++) { const id = rollFossil(p, "rock-tunnel", () => 0); if (id) seen.add(id); }
  assert.deepEqual([...seen].sort(), ["domefossil", "helixfossil", "oldamber"], "only Kanto's three until Hoenn opens, once each");
  assert.equal(p.fossils.held.length, 3);
  const q = player({ regionsOpen: ["johto", "hoenn"] });
  for (let i = 0; i < 12; i++) rollFossil(q, "hoenn-granite-cave", () => 0);
  assert.equal(q.fossils.found.length, 5);
});
test("Oak revives one fossil at a time into an egg of its Pokémon", () => {
  const p = player();
  rollFossil(p, "cave", () => 0); rollFossil(p, "cave", () => 0);
  const [first, second] = p.fossils.held;
  const t0 = 1_000_000;
  startFossilRevival(p, first, t0);
  assert.equal(p.research, 2000 - FOSSIL_REVIVE_COST);
  assert.throws(() => startFossilRevival(p, second, t0), /already working/);
  assert.throws(() => collectFossilEgg(p, t0 + 1000), /not ready/);
  const egg = collectFossilEgg(p, t0 + FOSSIL_REVIVE_MS);
  assert.ok(["Omanyte", "Kabuto", "Aerodactyl"].includes(egg.species));
  assert.equal(ensureFossils(p).project, null);
  startFossilRevival(p, second, t0 + FOSSIL_REVIVE_MS);
});
test("a fossil needs research points", () => {
  const p = player({ research: 10 });
  rollFossil(p, "cave", () => 0);
  assert.throws(() => startFossilRevival(p, p.fossils.held[0]), /research/);
});
test("a Snorlax can wander onto a Route during a walked idle expedition, until one is caught", () => {
  const p = player();
  let hit = null;
  for (let i = 0; i < 400 && !hit; i++) if (snorlaxEncounter(p, { id: `e${i}`, region: "route-1", method: "land" }, 32) >= 0) hit = `e${i}`;
  assert.ok(hit);
  const session = { id: hit, region: "route-1", method: "land" };
  assert.ok(snorlaxEncounter(p, session, 32) < 32);
  assert.equal(snorlaxEncounter(p, { ...session, region: "cave" }, 32), -1, "not in a cave");
  assert.equal(snorlaxEncounter(p, { ...session, region: "route-19", method: "surf" }, 32), -1, "not while surfing");
  assert.equal(snorlaxEncounter(player({ pokedex: { seen: [], caught: ["snorlax"] } }), session, 32), -1);
  let n = 0;
  for (let i = 0; i < 2000; i++) if (snorlaxEncounter(p, { id: `x${i}`, region: "route-2", method: "land" }, 32) >= 0) n++;
  assert.ok(n > 40 && n < 160, `about 5% of expeditions (${n}/2000)`);
});
test("Mr. Mime lives on Route 2 and Lapras surfs on Routes 19 to 21", () => {
  const has = (area, method, species) => tablesFor(area, method).some((t) => t.slots.some((s) => s.species === species));
  assert.ok(has("route-2", "land", "Mr. Mime"));
  for (const r of ["route-19", "route-20", "route-21"]) assert.ok(has(r, "surf", "Lapras"), r);
});

test("each unlocked region's fossils can be found and revived into the correct egg", () => {
  for (const [regionsOpen, expected] of [
    [[], { helixfossil: "Omanyte", domefossil: "Kabuto", oldamber: "Aerodactyl" }],
    [["johto", "hoenn"], { rootfossil: "Lileep", clawfossil: "Anorith" }],
    [["johto", "hoenn", "sinnoh"], { skullfossil: "Cranidos", armorfossil: "Shieldon" }],
  ]) {
    const p = player({ regionsOpen, research: 10000 });
    while (rollFossil(p, "rock-tunnel", () => 0)) {}
    for (const [id, species] of Object.entries(expected)) {
      assert.ok(p.fossils.held.includes(id), id);
      startFossilRevival(p, id, 0);
      assert.equal(collectFossilEgg(p, FOSSIL_REVIVE_MS).species, species, id);
    }
  }
});

test("ticket revival spends exactly one ticket, not research or money, and collects the normal egg", () => {
  const p = player({ research: 0, money: 734, tickets: 1 });
  rollFossil(p, "cave", () => 0); rollFossil(p, "cave", () => 0);
  assert.throws(() => startFossilRevival(p, "oldamber", 0, { ticket: true }), /do not have/);
  assert.equal(p.tickets, 1);
  const [first, second] = p.fossils.held;
  const job = startFossilRevival(p, first, 0, { ticket: true });
  assert.deepEqual(job, { fossil: first, startedAt: 0, endsAt: FOSSIL_REVIVE_MS });
  assert.equal(p.tickets, 0);
  assert.equal(p.research, 0);
  assert.equal(p.money, 734);
  assert.equal(p.itemUsage.ticket, 1);
  assert.throws(() => startFossilRevival(p, second, 1, { ticket: true }), /already working/);
  assert.equal(collectFossilEgg(p, FOSSIL_REVIVE_MS).species, "Omanyte");
  assert.throws(() => startFossilRevival(p, second, FOSSIL_REVIVE_MS, { ticket: true }), /Expedition Ticket/);
  assert.deepEqual(p.fossils.held, [second]);
  assert.deepEqual(p.fossils.revived, [first]);
  assert.equal(p.itemUsage.ticket, 1);
});

test("simulated ticket revival works with unlimited supplies", () => {
  const p = player({ simulated: true, tickets: 0, research: 0 });
  rollFossil(p, "cave", () => 0);
  startFossilRevival(p, p.fossils.held[0], 0, { ticket: true });
  assert.equal(p.tickets, 0);
  assert.equal(p.research, 0);
});
