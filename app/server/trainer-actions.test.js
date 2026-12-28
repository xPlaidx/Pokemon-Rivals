import { test } from "node:test";
import assert from "node:assert/strict";
import {
  trackSpecies,
  encounterSpecies,
  recordCatch,
  pools,
  breakChain,
  chainCountFor,
  shinyChance,
  shinyChanceFor,
  rollShiny,
} from "../shared/trainer-actions.js";
import { createGuestClient, GUEST_KEY } from "../src/guest.js";
test("tracking validates ownership, focuses only compatible areas, and counts successful tracked catches", () => {
  const p = {
    party: [{ id: "a", species: "Pikachu", level: 5, xp: 90 }],
    research: 20,
  };
  assert.throws(() => trackSpecies(p, "Mew"), /caught/);
  // Caught earlier but no longer in the party (evolved, traded or released) can still be hunted.
  p.pokedex = { seen: [], caught: ["caterpie"] };
  trackSpecies(p, "Caterpie");
  assert.equal(p.huntTarget, "Caterpie");
  trackSpecies(p, "Pikachu");
  assert.equal(
    encounterSpecies(p, pools.forest, () => 0),
    "Pikachu",
  );
  assert.equal(
    encounterSpecies(p, pools.coast, () => 0),
    pools.coast[0],
  );
  recordCatch(p, { species: "Magikarp" });
  assert.equal(p.huntCatches.Pikachu, undefined);
  recordCatch(p, { species: "Pikachu" });
  assert.equal(p.huntCatches.Pikachu, 1);
  trackSpecies(p, null);
  trackSpecies(p, "Pikachu");
  assert.equal(p.huntCatches.Pikachu, 1);
});
test("guest tracking and research persist, never spend on rejected actions, and retain caught shiny duplicates", () => {
  let saved;
  const storage = {
    getItem: () => saved || null,
    setItem: (_k, v) => (saved = v),
  };
  const client = createGuestClient(storage);
  client.start("Bulbasaur");
  const data = JSON.parse(saved);
  data.player.party.push({
    id: "pika",
    species: "Pikachu",
    level: 5,
    xp: 0,
    shiny: false,
  });
  data.player.research = 20;
  storage.setItem(GUEST_KEY, JSON.stringify(data));
  client.api("track", { species: "Pikachu" });
  assert.equal(client.api("me").research, 20);
  const original = crypto.getRandomValues;
  crypto.getRandomValues = (a) => a.fill(0);
  try {
    const e = client.api("expedition", { region: "forest" });
    assert.equal(e.player.encounter.species, "Pikachu");
    const result = client.api("catch", { ball: "basic" });
    assert.equal(result.player.huntCatches.Pikachu, 1);
    assert.ok(
      result.player.party.some((c) => c.species === "Pikachu" && c.shiny),
    );
    assert.equal(result.player.huntChain.count, 1);
    // Deterministic sample uses the boosted chain denominator.
    const samples = [1, 20000, 1];
    crypto.getRandomValues = (a) => a.fill(samples.shift() ?? 1);
    const boosted = client.api("expedition", { region: "forest" });
    assert.equal(boosted.player.encounter.shiny, true);
    assert.equal(samples.length, 0);
  } finally {
    crypto.getRandomValues = original;
  }
  const restored = createGuestClient(storage).api("me");
  assert.equal(restored.huntTarget, "Pikachu");
  assert.equal(restored.huntCatches.Pikachu, 1);
  assert.equal(restored.huntChain.count, 1);
  client.api("flee", {});
  assert.equal(chainCountFor(client.api("me")), 0);
});

test("chain denominator decreases evenly from 1/8192 to exactly 1/400 at forty consecutive catches", () => {
  const p = {
    huntTarget: "Pikachu",
    party: [{ species: "Pikachu" }, { species: "Geodude" }],
    huntCatches: { Pikachu: 999 },
  };
  // Lifetime totals cannot establish a consecutive chain in legacy saves.
  assert.equal(shinyChanceFor(p, "Pikachu"), 1 / 8192);
  let previous = shinyChanceFor(p, "Pikachu");
  for (let n = 1; n <= 40; n++) {
    recordCatch(p, { species: "Pikachu" });
    assert.equal(chainCountFor(p), n);
    const chance = shinyChanceFor(p, "Pikachu");
    assert.ok(chance > previous);
    previous = chance;
    assert.ok(Math.abs(1 / chance - (8192 - 194.8 * n)) < 1e-10);
  }
  assert.equal(shinyChanceFor(p, "Pikachu"), 1 / 400);
  recordCatch(p, { species: "Pikachu" });
  assert.equal(shinyChanceFor(p, "Pikachu"), 1 / 400);
  assert.equal(shinyChanceFor(p, "Geodude"), 1 / 8192);
  const restored = JSON.parse(JSON.stringify(p));
  assert.equal(chainCountFor(restored), 41);
  trackSpecies(p, "Pikachu");
  assert.equal(chainCountFor(p), 41);
  recordCatch(p, { species: "Geodude" });
  assert.equal(chainCountFor(p), 0);
  recordCatch(p, { species: "Pikachu" });
  assert.equal(chainCountFor(p), 1);
  trackSpecies(p, "Geodude");
  assert.equal(chainCountFor(p), 0);
  trackSpecies(p, "Pikachu");
  assert.equal(chainCountFor(p), 0);
  recordCatch(p, { species: "Pikachu" });
  breakChain(p);
  assert.equal(chainCountFor(p), 0);
  assert.equal(
    rollShiny(shinyChance(0), (max) => {
      assert.equal(max, 81920);
      return 9;
    }),
    true,
  );
  assert.equal(
    rollShiny(shinyChance(0), () => 10),
    false,
  );
  assert.equal(
    rollShiny(shinyChance(40), () => 9),
    true,
  );
  assert.equal(
    rollShiny(shinyChance(40), (max) => {
      assert.equal(max, 4000);
      return 10;
    }),
    false,
  );
});

test("failed ball throws preserve a guest chain; wild battle defeat resets it", () => {
  let saved;
  const storage = {
    getItem: () => saved || null,
    setItem: (_k, v) => (saved = v),
  };
  const client = createGuestClient(storage);
  client.start("Bulbasaur");
  const data = JSON.parse(saved);
  data.player.party.push({
    id: "chain-pika",
    species: "Pikachu",
    level: 5,
    xp: 0,
    shiny: false,
  });
  data.player.huntTarget = "Pikachu";
  data.player.huntChain = { species: "Pikachu", count: 3 };
  storage.setItem(GUEST_KEY, JSON.stringify(data));
  const original = crypto.getRandomValues;
  crypto.getRandomValues = (a) => a.fill(99999);
  try {
    client.api("expedition", { region: "forest" });
    const failed = client.api("catch", { ball: "basic" });
    assert.ok(failed.player.encounter);
    assert.equal(chainCountFor(failed.player), 3);
    let battle = client.api("battle");
    for (let n = 0; n < 40 && !battle.ended; n++)
      battle = client.api("move", { choice: "move 1" }).battle;
    assert.equal(battle.ended, true);
    assert.equal(chainCountFor(client.api("me")), 0);
  } finally {
    crypto.getRandomValues = original;
  }
});

test("first catches award twenty research, repeat catches ten and a rare candy; defeating a wild Pokemon awards six once", () => {
  let saved;
  const storage = {
    getItem: () => saved || null,
    setItem: (_k, v) => (saved = v),
  };
  const client = createGuestClient(storage);
  client.start("Bulbasaur");
  const data = JSON.parse(saved);
  data.player.party[0].level = 50;
  data.player.trainerBattles = { version: 1, trainers: {}, rival: { done: ["champion"] } }; // above any badge cap
  storage.setItem(GUEST_KEY, JSON.stringify(data));
  const original = crypto.getRandomValues;
  try {
    // First catch pays 30 research and no candy; a regular duplicate and a
    // shiny duplicate each pay 15 research and 1 rare candy. All three are kept.
    let caughtSpecies;
    for (const shiny of [false, false, true]) {
      crypto.getRandomValues = (a) => a.fill(shiny ? 0 : 100);
      client.api("expedition", { region: "forest" });
      crypto.getRandomValues = (a) => a.fill(0);
      const result = client.api("catch", { ball: "basic" });
      if (!caughtSpecies) {
        caughtSpecies = result.player.party.at(-1).species;
        client.api("track", { species: caughtSpecies });
      }
    }
    assert.equal(client.api("me").research, 60); // 30 for the first catch, 15 for each of two repeats
    assert.equal(client.api("me").items.rarecandy, 2);
    assert.equal(
      client.api("me").party.filter((c) => c.species === caughtSpecies).length,
      3,
    );
    crypto.getRandomValues = (a) => a.fill(100);
    client.api("expedition", { region: "forest" });
    let battle = client.api("battle");
    for (let n = 0; n < 10 && !battle.ended; n++) {
      const moves = battle.request.active[0].moves;
      const slot = Math.max(
        0,
        moves.findIndex((m) => m.id === "solarbeam"),
      );
      battle = client.api("move", { choice: `move ${slot + 1}` }).battle;
    }
    assert.equal(battle.winner, "Local");
    assert.equal(client.api("me").research, 65); // 60 plus 5 for the defeat
    assert.throws(
      () => client.api("move", { choice: "move 4" }),
      /Start a battle/,
    );
    assert.equal(client.api("me").research, 65);
    client.api("expedition", { region: "forest" });
    client.api("flee", {});
    assert.equal(client.api("me").research, 65);
  } finally {
    crypto.getRandomValues = original;
  }
});
