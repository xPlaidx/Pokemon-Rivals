import { test } from "node:test";
import assert from "node:assert/strict";
import { Battle, Dex } from "@pkmn/sim";
import { createRequire } from "node:module";
import {
  kantoAreas,
  areaFor,
  encounterFor,
  tablesFor,
  expeditionRegions,
} from "../shared/expeditions.js";
import { createGuestClient, GUEST_KEY } from "../src/guest.js";
import { gain } from "../shared/economy.js";
import {
  trainerThreshold,
  unlockedLevelRange,
} from "../shared/trainer-progress.js";
import { experienceNeeded } from "../shared/pokemon-growth.js";
import { movesFor } from "../shared/battle.js";
const online = createRequire(import.meta.url)("pokemon-showdown");
test("Kanto covers all 25 routes and 7 towns/cities with wild Pokémon, in game order, with exact weighted FireRed and LeafGreen slots", () => {
  assert.equal(kantoAreas.filter((a) => a.kind === "Route").length, 25);
  assert.equal(kantoAreas.filter((a) => a.kind === "City / town").length, 7);
  assert.deepEqual(
    expeditionRegions.map((r) => [r.name, r.available]),
    [
      ["Kanto", true],
      ["Johto", false],
      ["Hoenn", false],
      ["Sinnoh", false],
    ],
  );
  for (let i = 1; i < kantoAreas.length; i++)
    assert.ok(kantoAreas[i].order > kantoAreas[i - 1].order);
  const ids = kantoAreas.map((a) => a.id),
    before = (a, b) => assert.ok(ids.indexOf(a) < ids.indexOf(b), `${a} before ${b}`);
  // Game order of first appearance (FireRed/LeafGreen story progression).
  [
    "pallet-town", "route-1", "viridian-city", "route-22", "route-2", "forest",
    "pewter-gym", "route-3", "cave", "route-4", "cerulean-city", "route-24",
    "route-25", "route-5", "route-6", "vermilion-city", "route-11", "digletts-cave",
    "route-9", "route-10", "rock-tunnel", "route-8", "route-7",
    "celadon-city", "celadon-gym", "pokemon-tower", "route-12", "route-13",
    "route-14", "route-15", "route-16", "route-17", "route-18", "fuchsia-city",
    "safari-zone", "saffron-gym", "power-plant", "route-19", "route-20",
    "seafoam-islands", "cinnabar-island", "pokemon-mansion", "route-21",
    "route-23", "victory-road", "pokemon-league", "cerulean-cave", "sevii-islands",
  ].reduce((prev, id) => (prev && before(prev, id), id));
  assert.equal(kantoAreas.at(-1).name, "Sevii Islands");
  for (const a of kantoAreas)
    for (const t of a.tables)
      for (const s of t.slots) {
        assert.ok(["firered", "leafgreen"].includes(t.version));
        assert.ok(
          s.minLevel >= 2 && s.maxLevel <= 100 && s.minLevel <= s.maxLevel,
        );
        assert.ok(s.weight > 0);
      }
  assert.ok(areaFor("cerulean-cave").maxLevel > 50);
  // LeafGreen-only wild Pokémon are merged in, with Safari exclusives retained in Safari.
  const speciesAt = (id) =>
    new Set(areaFor(id).tables.flatMap((t) => t.slots.map((s) => s.species)));
  assert.ok(speciesAt("route-5").has("Bellsprout") && speciesAt("route-5").has("Oddish"));
  assert.ok(!speciesAt("route-15").has("Pinsir"));
  assert.ok(speciesAt("safari-zone").has("Pinsir"));
  for (const name of ["Sandshrew", "Vulpix", "Slowpoke", "Staryu", "Krabby", "Muk"])
    assert.ok(
      kantoAreas.some((a) => a.tables.some((t) => t.slots.some((s) => s.species === name))),
      name,
    );
  // Only places worth choosing are listed: wild Pokémon, the eight gyms, the Pokémon League and the post-game Sevii Islands (trainers only).
  for (const a of kantoAreas)
    assert.ok(
      a.tables.length || /-gym$/.test(a.id) || a.id === "pokemon-league" || a.id === "sevii-islands",
      a.id,
    );
  assert.equal(kantoAreas.filter((a) => /-gym$/.test(a.id)).length, 8);
  assert.equal(areaFor("pewter-gym").tables.length, 0);
  assert.throws(() => encounterFor("pewter-gym", () => 0), /No Pokémon/);
  assert.throws(() => encounterFor("johto", () => 0), /No Pokémon/);
  assert.equal(encounterFor("route-1", () => 0).species, "Pidgey");
  assert.equal(encounterFor("route-1", () => 0).level, 3);
  assert.equal(encounterFor("route-1", (n) => n - 1).level, 4);
  assert.deepEqual(
    tablesFor("forest", "land")[0].slots.map((s) => s.weight),
    [20, 20, 10, 10, 10, 10, 5, 5, 4, 4, 1, 1],
  );
  assert.ok(tablesFor("pallet-town", "super-rod").length);
  assert.equal(tablesFor("route-1", "surf").length, 0);
  assert.equal(
    encounterFor("forest", () => 0, { target: "Pikachu" }).species,
    "Pikachu",
  );
  assert.ok(
    !kantoAreas.some((a) =>
      a.tables.some((t) =>
        t.slots.some((s) =>
          ["Articuno", "Zapdos", "Moltres", "Mewtwo", "Mew"].includes(
            s.species,
          ),
        ),
      ),
    ),
  );
});
test("active guest wild battles use all six party members and permit switch six while preserving high levels", () => {
  let raw;
  const store = { getItem: () => raw || null, setItem: (k, v) => (raw = v) },
    c = createGuestClient(store);
  c.start("Bulbasaur");
  let data = JSON.parse(raw);
  for (let i = 1; i < 6; i++)
    data.player.party.push({
      id: "member" + i,
      species: "Pidgey",
      level: 65,
      xp: 0,
    });
  data.player.teamIds = data.player.party.map((c) => c.id);
  // Level 65 party members are eligible once the Kanto Champion has lifted its regional cap.
  data.player.trainerBattles = { rival: { done: ["champion"] } };
  store.setItem(GUEST_KEY, JSON.stringify(data));
  const result = c.api("expedition", { region: "route-1" });
  assert.equal(result.battle.request.side.pokemon.length, 6);
  const switched = c.api("move", { choice: "switch 6" });
  assert.equal(switched.battle.self.species, "Pidgey");
  assert.equal(switched.battle.self.level, 65);
  c.api("flee", {});
  const before = c.api("me");
  assert.throws(
    () => c.api("expedition", { region: "pewter-gym" }),
    /No Pokémon/,
  );
  assert.equal(c.api("me").tickets, before.tickets);
});
test("progression, stats and Emerald learnsets continue beyond 50 through level 100", () => {
  const p = {
    party: [{ id: "x", species: "Dragonite", level: 50, xp: 90 }],
    teamIds: ["x"],
    research: 30,
    trainerBattles: { rival: { done: ["champion"] } },
  };
  const mon = p.party[0];
  const needed = experienceNeeded(mon);
  gain(p, needed - Math.floor(needed * 0.9) + 25);
  assert.equal(mon.level, 51);
  assert.equal(mon.xp, 25);
  assert.ok(movesFor("Dragonite", 100).includes("outrage"));
  assert.notDeepEqual(movesFor("Dragonite", 100), movesFor("Dragonite", 50));
  p.party[0].level = 99;
  p.party[0].xp = experienceNeeded(mon) - 99;
  gain(p, 1000);
  assert.equal(p.party[0].level, 100);
  assert.equal(p.party[0].xp, 0);
});
for (const [label, Engine] of [
  ["local", Battle],
  ["server", online.Battle],
])
  test(`${label}: Gen III speed, priority and paralysis determine attack order independently of submission order`, () => {
    const run = (fastSide, priority = false, paralyzed = false) => {
      const b = new Engine({ formatid: "gen4customgame", seed: [1, 2, 3, 4] });
      for (const side of ["p1", "p2"]) {
        const fast = side === fastSide;
        b.setPlayer(side, {
          name: side,
          team: [
            {
              species: fast ? "Electrode" : "Snorlax",
              level: 50,
              ability: fast ? "Soundproof" : "Immunity",
              moves: [priority && !fast ? "quickattack" : "tackle"],
            },
          ],
        });
      }
      if (paralyzed) b[fastSide].active[0].setStatus("par");
      b.choose("p2", "move 1");
      b.choose("p1", "move 1");
      const first = b.log
        .find((l) => l.startsWith("|move|"))
        .split("|")[2]
        .slice(0, 2);
      b.destroy();
      return first;
    };
    assert.equal(run("p1"), "p1");
    assert.equal(run("p2"), "p2");
    assert.equal(run("p2", true), "p1");
    // Electrode remains faster than Snorlax even at quarter speed; use a closer pair for paralysis coverage below.
    const b = new Engine({ formatid: "gen4customgame", seed: [1, 2, 3, 4] });
    b.setPlayer("p1", {
      name: "a",
      team: [{ species: "Pikachu", level: 50, moves: ["tackle"] }],
    });
    b.setPlayer("p2", {
      name: "b",
      team: [{ species: "Bulbasaur", level: 50, moves: ["tackle"] }],
    });
    b.p1.active[0].setStatus("par");
    b.choose("p1", "move 1");
    b.choose("p2", "move 1");
    assert.ok(b.log.find((l) => l.startsWith("|move|")).startsWith("|move|p2"));
    b.destroy();
  });

test("a location's wild level range widens as the trainer unlocks rods and Surf", () => {
  const at = (id, level, badges = []) =>
      unlockedLevelRange(areaFor(id), { trainer: { xp: trainerThreshold(level) }, badges }),
    route22 = (level) => at("route-22", level);
  assert.deepEqual(route22(1), { min: 2, max: 5 });
  assert.deepEqual(route22(3), { min: 2, max: 5 }); // Old Rod only finds level 5s here
  assert.deepEqual(route22(10), { min: 2, max: 15 }); // Good Rod
  assert.deepEqual(route22(19), { min: 2, max: 15 });
  assert.deepEqual(route22(20), { min: 2, max: 35 }, "Super Rod opens at Lv.20; Surf still needs the Soul Badge");
  assert.deepEqual(at("route-22", 20, ["boulder", "cascade", "thunder", "rainbow", "soul"]), { min: 2, max: 40 }); // Surf
  assert.equal(at("pallet-town", 1), null); // water only, nothing unlocked yet
  assert.deepEqual(at("route-1", 50), { min: 2, max: 5 }); // land only never widens
  assert.deepEqual(unlockedLevelRange(areaFor("route-22"), { simulated: true }), {
    min: 2,
    max: 40,
  });
});
