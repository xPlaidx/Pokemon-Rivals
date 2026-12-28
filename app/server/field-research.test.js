import { readyLongTermGoals } from "../src/quest-ready.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { ensureResearch, recordResearch, awardLegendaryClue, permitStatus, legendaryQuestsFor, rerollDaily, questGoals, chainViews, cluesNeeded } from "../shared/research-quests.js";
import { speciesResearch, claimSpeciesResearch, areaMastery, claimAreaMastery, researchFamily, MASTERY_ENCOUNTERS } from "../shared/field-research.js";
import { areaFor, speciesAt } from "../shared/expeditions.js";
import { speciesData } from "../shared/game-data.js";

const now = Date.parse("2026-11-26T18:00:00Z");
const player = (extra = {}) => ({ name: "QA", badges: [], party: [], teamIds: [], tickets: 5, balls: 10, great: 0, research: 0, money: 0, items: {}, ...extra });
const record = (p, kind, species, area = "route-1", id = "x") => recordResearch(p, { kind, species, level: 5, area, expeditionId: id, active: false }, now);

test("ready species research appears in Home goals and clears after claiming", () => {
  const p = player();
  for (let i = 0; i < 4; i++) record(p, "catch", "Pidgey");
  assert.ok(readyLongTermGoals(p).some(x => x.key.startsWith("species:Pidgey:")));
  claimSpeciesResearch(p, "Pidgey");
  assert.ok(!readyLongTermGoals(p).some(x => x.key.startsWith("species:Pidgey:")));
});

test("a legendary stays closed until enough idle clues are found, one per long expedition", () => {
  const p = player();
  record(p, "defeat", "Pikachu", "power-plant");
  assert.equal(p.quests.legends.zapdos.discovered, false);
  assert.match(permitStatus(p, "zapdos", now), /3 clues/);
  assert.equal(awardLegendaryClue(p, "kanto", 11, now), null); // too short
  const found = Array.from({ length: 6 }, () => awardLegendaryClue(p, "kanto", 24, now).id);
  assert.deepEqual(found, ["articuno", "articuno", "articuno", "zapdos", "zapdos", "zapdos"]);
  record(p, "defeat", "Pikachu", "power-plant");
  assert.equal(p.quests.legends.zapdos.discovered, true);
});

test("investigations already under way need no clues", () => {
  const p = player();
  ensureResearch(p, now);
  p.quests.legends.zapdos.discovered = true;
  record(p, "defeat", "Pikachu", "power-plant");
  assert.equal(p.quests.legends.zapdos.progress.typedDefeats, 1);
});

test("a new region's legendaries and their clues arrive with the region", () => {
  const p = player();
  assert.ok(!legendaryQuestsFor(p).some((l) => l.region));
  assert.equal(awardLegendaryClue(p, "johto", 24, now), null);
  p.regionsOpen = ["johto"];
  assert.ok(legendaryQuestsFor(p).some((l) => l.id === "raikou"));
  assert.equal(awardLegendaryClue(p, "johto", 24, now).id, "raikou");
  p.regionsOpen = ["johto", "hoenn"];
  assert.equal(awardLegendaryClue(p, "hoenn", 24, now).id, "regirock");
  for (const l of legendaryQuestsFor(p)) assert.ok(cluesNeeded(l) >= 3, l.id);
});

test("species research counts the whole family, takes a long time and pays once", () => {
  const p = player();
  assert.equal(researchFamily("Pidgeotto"), "Pidgey");
  assert.equal(researchFamily("Mewtwo"), null);
  for (let i = 0; i < 4; i++) record(p, "catch", "Pidgey");
  assert.equal(speciesResearch(p, "Pidgeot").rank, 1);
  claimSpeciesResearch(p, "Pidgey");
  assert.equal(p.money, 500);
  assert.equal(p.pokemonCandies.Pidgey, 2);
  assert.throws(() => claimSpeciesResearch(p, "Pidgey"), /ready/);
  for (let i = 0; i < 113; i++) record(p, "catch", "Pidgey");
  let v = speciesResearch(p, "Pidgey");
  assert.ok(v.points >= 350);
  assert.equal(v.rank, 4); // the last rank also needs a Lv. 50 family member
  p.party.push({ id: "b", species: "Pidgeot", level: 50 });
  v = speciesResearch(p, "Pidgey");
  assert.equal(v.rank, 5);
  claimSpeciesResearch(p);
  p.party = [];
  assert.equal(speciesResearch(p, "Pidgey").rank, 5);
});

test("area mastery needs both its Pokémon and many encounters", () => {
  const p = player();
  const species = speciesAt(areaFor("route-1"), p);
  const met = (n) => ({ counts: { "route-1": { [speciesData(species[0]).id]: { active: n, idle: 0 } } } });
  p.pokedex = { caught: species.map((n) => speciesData(n).id), seen: [] };
  assert.equal(areaMastery(p, "route-1").percent, 0); // a full Pokédex alone is not enough
  p.areaEncounters = met(MASTERY_ENCOUNTERS / 2);
  assert.equal(areaMastery(p, "route-1").percent, 50);
  claimAreaMastery(p, "route-1");
  assert.equal(p.money, 1500); // the 25% and 50% rewards
  assert.throws(() => claimAreaMastery(p, "route-1"), /ready/);
  p.areaEncounters = met(MASTERY_ENCOUNTERS);
  claimAreaMastery(p);
  assert.equal(p.research, 150);
});

test("one daily objective can be swapped each day, and only an unfinished one", () => {
  const p = player();
  const q = ensureResearch(p, now);
  const [first, second] = questGoals(p, "daily", now);
  const next = rerollDaily(p, { id: first.id, key: q.daily.key }, now, () => 0);
  assert.notEqual(next, first.id);
  assert.ok(q.daily.picks.includes(next) && !q.daily.picks.includes(first.id));
  assert.throws(() => rerollDaily(p, { id: second.id, key: q.daily.key }, now), /already swapped/);
  const tomorrow = now + 86400000;
  const fresh = ensureResearch(p, tomorrow);
  assert.ok(!fresh.daily.rerolled);
});

test("long-haul goals open with their region", () => {
  const p = player();
  const ids = () => chainViews(p, now).filter((c) => c.long).map((c) => c.id);
  assert.deepEqual(ids(), ["lcatch", "lbattle", "lresearch", "lmaster"]);
  p.regionsOpen = ["johto"];
  assert.ok(ids().includes("ljdex") && !ids().includes("lhdex"));
  p.regionsOpen = ["johto", "hoenn"];
  assert.equal(ids().length, 11);
});

test("research candy rewards identify each family when claiming together", async () => {
  const { candyRewards } = await import("../src/candy-rewards.js");
  const p = player();
  for (let i = 0; i < 4; i++) {
    record(p, "catch", "Pidgey");
    record(p, "catch", "Pikachu");
  }
  const before = structuredClone(p);
  claimSpeciesResearch(p);
  assert.deepEqual(candyRewards(before, p), [
    { species: "Pidgey", amount: 2 }, { species: "Pichu", amount: 2 },
  ]);
  assert.deepEqual(candyRewards(p, p), []);
});
