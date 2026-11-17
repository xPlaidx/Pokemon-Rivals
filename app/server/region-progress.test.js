import { test } from "node:test";
import assert from "node:assert/strict";
import { levelCapIn, regionBadges, regionBadgeCount, explorationBlock, overCapMembers, regionalDex, dexRegionsOf, dexProgress, visibleDexRegions, championBeaten } from "../shared/region-progress.js";
import { levelCap } from "../shared/trainer-progress.js";
import { assertTeamCanExplore } from "../shared/region-progress.js";
import { CLASS_VALUES } from "../shared/money.js";
import { nextGoal } from "../shared/next-goal.js";
import { setCurrentRegion, currentRegion } from "../shared/caught-region.js";
import { areasOf, areaFor, registerRegionAreas } from "../shared/expeditions.js";
import { areaUnlocked, badgeCountIn } from "../shared/trainer-progress.js";
import { swapSuggestions, giveRegionStarter } from "../shared/region-progress.js";
import { catalog } from "../shared/game-data.js";
import later from "../shared/data/gen3-later.json" with { type: "json" };
import johto from "../shared/data/johto.json" with { type: "json" };

const p = (over = {}) => ({ party: [], teamIds: [], badges: [], pokedex: { seen: [], caught: [] }, ...over });

test("Kanto's cap and badges are unchanged", () => {
  assert.equal(levelCapIn(p(), "kanto"), levelCap(p()));
  assert.equal(regionBadges("kanto").length, 8);
});
test("Johto has its own eight badges and caps from its Gym leaders", () => {
  assert.deepEqual(regionBadges("johto").map((b) => b.id), ["zephyr", "hive", "plain", "fog", "storm", "mineral", "glacier", "rising"]);
  assert.equal(levelCapIn(p(), "johto"), 13); // Falkner's ace
  assert.equal(levelCapIn(p({ badges: ["zephyr"] }), "johto"), 17); // Bugsy
  const all = p({ badges: regionBadges("johto").map((b) => b.id) });
  assert.equal(levelCapIn(all, "johto"), 50); // Lance
  assert.equal(levelCapIn({ ...all, regionChampions: ["johto"] }, "johto"), 100);
  assert.equal(levelCapIn(p({ simulated: true }), "johto"), 13, "simulated accounts are capped by their badges too");
  assert.equal(regionBadgeCount(p({ badges: ["boulder", "zephyr", "hive"] }), "johto"), 2, "Kanto badges do not count toward Johto");
  assert.equal(championBeaten(p({ regionChampions: ["johto"] }), "johto"), true);
});
test("Pokémon above a region's cap cannot go there", () => {
  const team = p({ party: [{ id: "a", level: 50 }, { id: "b", level: 5 }], teamIds: ["a", "b"] });
  assert.match(explorationBlock(team, team.party[0], "johto"), /Above the level cap here \(Lv\. 13\)/);
  assert.equal(explorationBlock(team, team.party[1], "johto"), null);
  assert.deepEqual(overCapMembers(team, "johto").map((c) => c.id), ["a"]);
  assert.match(explorationBlock(team, team.party[0], "kanto"), /Above the level cap here \(Lv\. 14\)/, "Kanto holds Pokémon above its cap back too");
  assert.equal(explorationBlock({ ...team, trainerBattles: { rival: { done: ["champion"] } } }, team.party[0], "kanto"), null, "no cap once the League is won");
});
test("regional Pokédexes: Kanto 151, Johto 251 known (256 in the games), shared species count in both", () => {
  assert.equal(regionalDex("kanto").length, 151);
  assert.equal(regionalDex("johto").length, 251);
  assert.deepEqual(dexRegionsOf("pidgey"), ["kanto", "johto"]);
  assert.deepEqual(dexRegionsOf("chikorita"), ["johto"]);
  assert.deepEqual(dexRegionsOf("bulbasaur"), ["kanto", "johto"]);
  const dex = p({ pokedex: { seen: ["pidgey", "chikorita"], caught: ["pidgey"] } });
  assert.deepEqual(dexProgress(dex, "kanto"), { total: 151, seen: 1, caught: 1 });
  assert.deepEqual(dexProgress(dex, "johto"), { total: 251, seen: 2, caught: 1 });
});
test("only opened regions show a Pokédex", () => {
  assert.deepEqual(visibleDexRegions(p()), ["kanto"]);
  assert.deepEqual(visibleDexRegions(p({ regionsOpen: ["johto"] })), ["kanto", "johto"]);
});

test("exploring needs a team member under the region's cap, in every region", () => {
  const strong = p({ party: [{ id: "a", level: 50 }], teamIds: ["a"] });
  assert.throws(() => assertTeamCanExplore(strong, "johto"), /None of your team can explore here\. Swap in a Pokémon at or below Lv\. 13/);
  assert.throws(() => assertTeamCanExplore(strong, "kanto"), /at or below Lv\. 14/);
  const mixed = p({ party: [{ id: "a", level: 50 }, { id: "b", level: 5 }], teamIds: ["a", "b"] });
  assert.doesNotThrow(() => assertTeamCanExplore(mixed, "johto"));
});

test("every Johto trainer class has a prize value of its own", () => {
  const classes = new Set([...johto.gyms, ...Object.values(johto.gymTrainers || {}).flat(), ...johto.eliteFour, johto.champion, ...johto.rival].map((t) => t.class));
  const missing = [...classes].filter((c) => !(c in CLASS_VALUES));
  assert.deepEqual(missing, []);
});

test("Field Notes follow the region the player tracks, and never show a closed one", () => {
  assert.equal(nextGoal(p({ trackedRegion: "johto" })).region, "kanto", "a closed region is never tracked");
  const johto = p({ regionsOpen: ["johto"], trackedRegion: "johto" });
  assert.equal(nextGoal(johto).region, "johto");
  assert.match(nextGoal(johto).subtitle, /Gym 1 · /);
  assert.equal(nextGoal(johto).title, "Falkner");
  const done = p({ regionsOpen: ["johto"], trackedRegion: "johto", badges: regionBadges("johto").map((b) => b.id) });
  assert.equal(nextGoal(done).kind, "league");
  assert.equal(nextGoal({ ...done, regionChampions: ["johto"] }).title, "Complete the Johto Pokédex");
});

test("the current region only moves to an opened region", () => {
  const q = p();
  assert.equal(currentRegion(q), "kanto");
  assert.equal(setCurrentRegion(q, "kanto"), "kanto");
  assert.throws(() => setCurrentRegion(q, "johto"), /not open yet/);
  q.regionsOpen = ["johto"];
  assert.equal(setCurrentRegion(q, "johto"), "johto");
  assert.equal(currentRegion(q), "johto");
});
test("Johto's places are registered, and open with its own badges", () => {
  assert.equal(areasOf("johto").length, 63, "the 63 Johto-proper places; the Kanto postgame maps are left out");
  assert.ok(!areasOf("johto").some((a) => a.subregion === "kanto"));
  {
    const gym = areasOf("johto").find((a) => (a.badges || 0) >= 1);
    assert.ok(gym && areaFor(gym.id));
    assert.equal(areaUnlocked(p({ badges: ["boulder", "cascade", "thunder", "rainbow", "soul", "marsh", "volcano", "earth"] }), gym), false, "Kanto badges do not open Johto places");
    assert.equal(badgeCountIn(p({ badges: ["boulder", "zephyr"] }), "johto"), 1);
    assert.equal(areaUnlocked(p({ badges: regionBadges("johto").map((b) => b.id) }), gym), false, "its badges do not open it until Johto is open");
    assert.equal(areaUnlocked(p({ badges: regionBadges("johto").map((b) => b.id), regionsOpen: ["johto"] }), gym), true);
  }
});

test("the swap popup offers box Pokémon under the cap, strongest first", () => {
  const q = p({ party: [{ id: "a", level: 50 }, { id: "b", level: 12 }, { id: "c", level: 9 }, { id: "d", level: 40 }], teamIds: ["a"] });
  const [only] = swapSuggestions(q, "johto");
  assert.equal(only.blocked.id, "a");
  assert.deepEqual(only.options.map((c) => c.id), ["b", "c"], "d is over the cap, so it cannot be swapped in");
  assert.deepEqual(swapSuggestions(q, "kanto").map((s) => s.blocked.id), ["a"], "Kanto asks for swaps too");
});
test("a new region's starter joins at Lv. 5, once, and only in an opened region", () => {
  Object.assign(catalog.pokemon, later.pokemon);
  try {
    const q = p({ party: [], teamIds: [], trainer: { xp: 0, sources: {} } });
    assert.throws(() => giveRegionStarter(q, "johto", "Chikorita", { id: "s" }), /not open yet/);
    q.regionsOpen = ["johto"];
    assert.throws(() => giveRegionStarter(q, "johto", "Charmander", { id: "s" }), /one of the region's starters/);
    const mon = giveRegionStarter(q, "johto", "Totodile", { id: "s", level: 99 });
    assert.equal(mon.level, 5);
    assert.equal(mon.region, "johto");
    assert.deepEqual(q.teamIds, ["s"]);
    assert.ok(q.pokedex.caught.includes("totodile"));
    assert.throws(() => giveRegionStarter(q, "johto", "Cyndaquil", { id: "t" }), /already chosen/);
  } finally {
    for (const id of Object.keys(later.pokemon)) delete catalog.pokemon[id];
  }
});

import { capForMon } from "../shared/region-progress.js";
import { gainExperience } from "../shared/pokemon-growth.js";
import { useGrowthItem } from "../shared/items.js";
test("a Pokémon levels up to the cap of the region it was acquired in, and Rare Candy says so", () => {
  const q = p({ badges: [], items: { rarecandy: 5 }, party: [{ id: "k", species: "Charmander", level: 13, xp: 0, region: "kanto" }, { id: "j", species: "Pidgey", level: 12, xp: 0, region: "johto" }], teamIds: ["k", "j"] });
  assert.equal(capForMon(q, q.party[0]), 14, "Kanto: Brock's ace");
  assert.equal(capForMon(q, q.party[1]), 13, "Johto: Falkner's ace");
  assert.throws(() => useGrowthItem(q, "k", "rarecandy", 3), /level cap/);
  useGrowthItem(q, "k", "rarecandy", 1);
  assert.equal(q.party[0].level, 14);
  assert.throws(() => useGrowthItem(q, "k", "rarecandy", 1), /Charmander is at the level cap for Kanto \(Lv\. 14\)/);
  assert.throws(() => useGrowthItem(q, "j", "rarecandy", 2), /level cap/);
  useGrowthItem(q, "j", "rarecandy", 1);
  assert.throws(() => useGrowthItem(q, "j", "rarecandy", 1), /for Johto \(Lv\. 13\)/);
});
