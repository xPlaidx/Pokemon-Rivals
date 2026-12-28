import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import data from "../shared/data/hoenn-dex.json" with { type: "json" };
import legends from "../shared/data/hoenn-legendaries.json" with { type: "json" };
import trainers from "../shared/data/hoenn-trainers.json" with { type: "json" };
import { catalog } from "../shared/game-data.js";
import { trainersAt } from "../shared/trainers.js";
import {
  regionalDex,
  visibleDexRegions,
  dexProgress,
  regionBadges,
} from "../shared/region-progress.js";
import {
  chainViews,
  claimResearch,
  ensureResearch,
  legendaryQuestsFor,
  recordResearch,
  legendaryGoals,
  permitStatus,
  validateLegendary,
  consumePermit,
  simulateResearch,
} from "../shared/research-quests.js";
import {
  HOENN_CHAINS,
  HOENN_RANK_STEPS,
  hoennFieldCaught,
  hoennDexCaught,
} from "../shared/hoenn-journal.js";
import {
  PROJECTS,
  projectsFor,
  projectLock,
  projectReady,
  equipItem,
  ensureItems,
} from "../shared/items.js";
import { HOENN_PROJECTS } from "../shared/hoenn-research.js";
import { trainerThreshold } from "../shared/trainer-progress.js";
import { martLock, buyItem, martView } from "../shared/mart.js";
import { gameWeek } from "../shared/reset-clock.js";
import { nextGoal } from "../shared/next-goal.js";
import { pickGuide } from "../shared/guide.js";
import { areasOf } from "../shared/expeditions.js";
import { gainExperience, experienceNeeded } from "../shared/pokemon-growth.js";
import { addEgg, hatchEgg } from "../shared/eggs.js";
import { randomTraits } from "../shared/individuals.js";
const now = Date.parse("2026-11-17T12:00:00Z");
const player = () => ({
  name: "HoennContent",
  regionsOpen: ["johto", "hoenn"],
  currentRegion: "hoenn",
  regionChampions: ["johto"],
  trainerBattles: { rival: { done: ["champion"] } },
  party: [
    {
      id: "a",
      species: "Treecko",
      region: "hoenn",
      level: 5,
      xp: 0,
      ...randomTraits("Treecko", (n) => n - 1),
    },
  ],
  teamIds: ["a"],
  badges: [],
  tickets: 5,
  balls: 5,
  research: 99999,
  money: 99999,
  items: {},
  trainer: { xp: trainerThreshold(120), sources: {}, areas: [], monLevels: {} },
  pokedex: { caught: [], seen: [] },
});

test("Hoenn Dex is Emerald’s exact 202-entry order, gated and counted independently, with 200 standard entries", () => {
  assert.equal(data.commit, "731ad5bfd6e6f265508d0efcca0ba42f9dcf5881");
  assert.equal(data.species.length, 202);
  assert.equal(new Set(data.species).size, 202);
  assert.deepEqual(data.species.slice(0, 9), [
    "treecko",
    "grovyle",
    "sceptile",
    "torchic",
    "combusken",
    "blaziken",
    "mudkip",
    "marshtomp",
    "swampert",
  ]);
  assert.deepEqual(data.species.slice(-3), ["rayquaza", "jirachi", "deoxys"]);
  for (const id of data.species) assert.ok(catalog.pokemon[id], id);
  assert.deepEqual(visibleDexRegions({ regionsOpen: ["johto"] }), [
    "kanto",
    "johto",
  ]);
  assert.ok(visibleDexRegions(player()).includes("hoenn"));
  const p = player();
  p.pokedex = {
    seen: ["treecko", "crobat"],
    caught: ["treecko", "crobat", "jirachi", "deoxys"],
  };
  assert.deepEqual(dexProgress(p, "hoenn"), { total: 202, seen: 2, caught: 4 });
  assert.equal(hoennFieldCaught(p), 2);
  assert.equal(hoennDexCaught(p), 4);
});

test("Hoenn Journal chains/ranks stay hidden before unlock and chain rewards cannot be claimed twice", () => {
  const p = player();
  p.regionsOpen = ["johto"];
  assert.ok(chainViews(p, now).every((c) => !c.id.startsWith("h")));
  assert.equal(chainViews(p, now).find((c) => c.id === "rank").total, 10);
  p.regionsOpen.push("hoenn");
  assert.equal(
    chainViews(p, now).filter((c) => c.id.startsWith("h")).length,
    7,
  );
  assert.equal(chainViews(p, now).find((c) => c.id === "rank").total, 15);
  assert.equal(HOENN_RANK_STEPS.at(-1).target, 150);
  p.pokedex.caught = data.species.slice(0, 25);
  assert.equal(chainViews(p, now).find((c) => c.id === "hnotes").ready, true);
  claimResearch(p, { period: "chain", id: "hnotes" }, now);
  const saved = JSON.stringify(p);
  assert.throws(
    () => claimResearch(p, { period: "chain", id: "hnotes" }, now),
    /Complete/,
  );
  assert.equal(JSON.stringify(p), saved);
  const trail = HOENN_CHAINS.find((c) => c.id === "htrail");
  p.quests.totals.areas = areasOf("hoenn")
    .filter((a) => a.tables.length)
    .map((a) => a.id);
  assert.equal(trail.value(p), trail.steps.at(-1).target);
  assert.equal(trail.steps.at(-1).target, 62);
});

test("real evolution and hatch paths count Hoenn species once without treating captures as evolutions", () => {
  const p = player(),
    c = {
      id: "worm",
      species: "Wurmple",
      region: "hoenn",
      level: 6,
      xp: 0,
      personality: 0,
      growthVersion: 1,
    };
  p.party.push(c);
  gainExperience(p, c, experienceNeeded(c));
  assert.deepEqual(p.quests.hoenn.evolved, ["silcoon"]);
  const egg = addEgg(p, { species: "Wynaut", tier: "common", now });
  hatchEgg(p, egg, now);
  assert.deepEqual(p.quests.hoenn.babies, ["wynaut"]);
  const second = addEgg(p, { species: "Wynaut", tier: "common", now });
  hatchEgg(p, second, now);
  assert.deepEqual(p.quests.hoenn.babies, ["wynaut"]);
  recordResearch(
    p,
    {
      kind: "catch",
      species: "Milotic",
      area: "hoenn-route-119",
      active: true,
      expeditionId: "caught",
    },
    now,
  );
  assert.deepEqual(p.quests.hoenn.evolved, ["silcoon"]);
});

test("Hoenn projects gate their stock by Hoenn badges, preserve owned equipment, and use region-correct labels", () => {
  const p = player();
  p.regionsOpen = ["johto"];
  assert.equal(projectsFor(p).filter((g) => g.region === "hoenn").length, 0);
  assert.match(martLock(p, "seaincense"), /region/i);
  p.regionsOpen.push("hoenn");
  p.badges = regionBadges("kanto").map((b) => b.id);
  assert.match(projectLock(p, HOENN_PROJECTS[0]), /Hoenn/);
  p.badges.push(...regionBadges("hoenn").map((b) => b.id));
  p.pokedex.caught = Object.keys(catalog.pokemon);
  p.oak = { projects: {}, trades: {} };
  assert.ok(martLock(p, "beautytreat"));
  p.items.beautytreat = 1;
  p.items.seaincense = 1;
  equipItem(p, "a", "seaincense");
  assert.equal(p.party[0].heldItem, "seaincense");
  for (const g of HOENN_PROJECTS) {
    assert.equal(projectLock(p, g), null);
    p.oak.projects[g.id] = g.cost;
    assert.equal(projectReady(p, g.id), true);
  }
  assert.equal(martLock(p, "beautytreat"), null);
  assert.equal(martLock(p, "deepseatooth"), null);
  assert.equal(martLock(p, "souldew"), null);
});

test("Soul Dew requires research but can be bought repeatedly in the same week", () => {
  const p = player();
  p.badges = regionBadges("hoenn").map((badge) => badge.id);
  p.pokedex.caught = Object.keys(catalog.pokemon);
  p.oak = { projects: Object.fromEntries(HOENN_PROJECTS.slice(0, -1).map((g) => [g.id, g.cost])) };
  assert.throws(() => buyItem(p, "souldew", 1, now), /Soul Dew research/);

  const project = HOENN_PROJECTS.at(-1);
  assert.equal(project.id, "hsoul");
  assert.equal(project.cost, 4800);
  p.oak.projects.hsoul = project.cost;
  // An existing save may have already bought this week's copy under the old rule.
  p.items.souldew = 1;
  p.mart = { bought: { [`souldew:${gameWeek(now)}`]: 1 } };
  const row = () => martView(p, now).flatMap((section) => section.items).find((item) => item.id === "souldew");
  assert.equal(row().lock, null);
  assert.equal(row().limit, null);
  assert.equal(row().price, 10000);

  const startingMoney = p.money;
  assert.equal(buyItem(p, "souldew", 2, now).cost, 20000);
  assert.equal(buyItem(p, "souldew", 1, now).cost, 10000);
  assert.equal(row().owned, 4);
  assert.equal(p.money, startingMoney - 30000);
});

test("Home Hoenn guidance follows rivals, Gym trainers, League, Steven and full Dex completion", () => {
  const p = player();
  assert.equal(nextGoal(p).area, "hoenn-route-103");
  assert.equal(pickGuide(p).region, "hoenn");
  p.trainerBattles = {
    rival: { done: trainers.rival.slice(0, 2).map((t) => t.id) },
  };
  assert.equal(nextGoal(p).title, "Roxanne");
  assert.ok(nextGoal(p).gym.left > 0);
  p.badges = regionBadges("hoenn").map((b) => b.id);
  p.trainerBattles.rival.done = trainers.rival.map((t) => t.id);
  assert.equal(nextGoal(p).area, "hoenn-victory-road");
  const road = trainersAt("hoenn-victory-road");
  p.trainerBattles.trainers = Object.fromEntries(road.filter(t => t.kind === "route").map(t => [t.id, { wins: 1 }]));
  assert.equal(nextGoal(p).area, "hoenn-pokemon-league");
  p.regionChampions = ["hoenn"];
  assert.match(nextGoal(p).title, /Steven/);
  p.trainerBattles.rival.done.push(...trainers.post.map((t) => t.id));
  assert.equal(nextGoal(p).kind, "dex");
  p.pokedex.caught = data.species.slice(0, 200);
  assert.equal(nextGoal(p).kind, "dex");
  assert.deepEqual(nextGoal(p).progress, { value: 200, target: 202 });
  p.pokedex.caught = [...data.species];
  assert.equal(nextGoal(p).kind, "done");
  assert.equal(
    nextGoal({ ...p, regionsOpen: [], currentRegion: "hoenn" }).region,
    "kanto",
  );
});

test("Hoenn legendary investigations use source levels and regional badges, require research and consume one ticket per attempt", () => {
  assert.deepEqual(
    legends.quests.map((l) => l.level),
    [40, 40, 40, 40, 40, 70, 70, 70],
  );
  assert.equal(legendaryQuestsFor({}).length, 5);
  assert.equal(legendaryQuestsFor(player()).length, 21);
  assert.equal(legendaryQuestsFor(player()).filter(l => l.region === "hoenn").length, 10);
  assert.ok(
    !legends.quests.some((l) => ["Jirachi", "Deoxys"].includes(l.species)),
  );
  const p = player();
  ensureResearch(p, now);
  p.quests.legends.regirock = {
    ...p.quests.legends.regirock,
    discovered: true,
    firstClaimed: true,
    progress: { visits: 2, typedDefeats: 5, activeClears: 1 },
  };
  p.badges = regionBadges("kanto").map((b) => b.id);
  assert.match(permitStatus(p, "regirock", now), /7 Hoenn Gym badges/);
  p.badges = regionBadges("hoenn")
    .slice(0, 7)
    .map((b) => b.id);
  assert.equal(permitStatus(p, "regirock", now), null);
  assert.equal(validateLegendary(p, "regirock", now).level, 40);
  consumePermit(p, "regirock", now);
  assert.equal(p.tickets, 4);
  assert.equal(permitStatus(p, "regirock", now), null); // First-catch retries have no cooldown.
  p.quests.legends.regirock.caughtCount = 1;
  // A caught legendary can be rematched for another ticket.
  assert.equal(validateLegendary(p, "regirock", now).level, 40);
  const q = player();
  ensureResearch(q, now);
  q.quests.legends.regirock.clues = 3; // found on idle expeditions
  recordResearch(
    q,
    {
      kind: "defeat",
      species: "Geodude",
      area: "hoenn-route-111",
      active: true,
      expeditionId: "one",
    },
    now,
  );
  assert.equal(q.quests.legends.regirock.discovered, true);
  assert.equal(q.quests.legends.regirock.progress.typedDefeats, 1);
  const before = q.quests.legends.regirock.progress.typedDefeats;
  recordResearch(
    q,
    {
      kind: "defeat",
      species: "Geodude",
      area: "route-1",
      active: true,
      expeditionId: "two",
    },
    now,
  );
  assert.equal(q.quests.legends.regirock.progress.typedDefeats, before);
});

test("Hoenn UI art retains its source palette/hash and all new objective/location portraits resolve", async () => {
  const m = JSON.parse(
    await readFile(
      new URL("../public/emerald/hoenn/ui-provenance.json", import.meta.url),
    ),
  );
  assert.equal(m.commit, data.commit);
  for (const o of m.outputs) {
    const b = await readFile(new URL(`../public/${o.path}`, import.meta.url));
    assert.equal(createHash("sha256").update(b).digest("hex"), o.sha256);
  }
  for (const c of HOENN_CHAINS)
    await readFile(
      new URL(
        `../public/sprites/gen3/${c.species.toLowerCase()}.png`,
        import.meta.url,
      ),
    );
  for (const g of trainers.gyms)
    await readFile(
      new URL(`../public/emerald/trainers/${g.pic}.png`, import.meta.url),
    );
});

test("Hoenn Shiny Charm requires all 202 unique entries, including both Mythicals", () => {
  const p = player();
  p.pokedex.caught = [...data.species.slice(0, 200), "treecko", "jirachi"];
  p.pokedex.seen = [...data.species];
  (ensureResearch(p, now).chains ??= {}).hnotes = { claimed: 4 };
  const view = () => chainViews(p, now).find(c => c.id === "hnotes");
  assert.equal(view().target, 202);
  assert.equal(view().value, 201);
  assert.equal(view().ready, false);
  assert.throws(() => claimResearch(p, {period:"chain",id:"hnotes"}, now), /Complete/);
  assert.equal(p.items.shinycharm || 0, 0);
  p.pokedex.caught = data.species.slice(0, 200).concat("deoxys");
  assert.equal(view().ready, false, "Jirachi is also required");
  p.pokedex.caught = [...data.species];
  assert.equal(view().ready, true);
  const given = claimResearch(p, {period:"chain",id:"hnotes"}, now);
  assert.equal(given.items.shinycharm, 1);
  assert.equal(p.items.shinycharm, 1);
  assert.equal(view().done, true);
  assert.throws(() => claimResearch(p,{period:"chain",id:"hnotes"},now), /complete/);
  assert.equal(p.items.shinycharm, 1);
});

test("Already claimed Hoenn charm survives the new requirement and cannot be claimed again", () => {
  const p = player();
  p.pokedex.caught = [...data.species.slice(0,200)];
  (ensureResearch(p,now).chains ??= {}).hnotes = {claimed:5};
  p.items.shinycharm = 3;
  assert.equal(chainViews(p,now).find(c=>c.id==="hnotes").done, true);
  assert.equal(p.items.shinycharm, 3);
  assert.throws(()=>claimResearch(p,{period:"chain",id:"hnotes"},now),/complete/);
  p.pokedex.caught = [...data.species];
  assert.throws(()=>claimResearch(p,{period:"chain",id:"hnotes"},now),/complete/);
  assert.equal(p.items.shinycharm,3);
});

test("Sinnoh Champion and Hoenn Pokédex charms remain separate rewards; Shiny Dex stays unchanged", async () => {
  const {GRAND_CHAMPION_BONUS, grandChampion} = await import("../shared/trainers.js");
  const {grantRewards} = await import("../shared/rewards.js");
  const {syncChampionCharm} = await import("../shared/charms.js");
  const {shinyDexIds} = await import("../shared/shiny-dex.js");
  const p = player();
  p.regionChampions.push("hoenn");
  assert.ok(grandChampion(p));
  p.items.shinycharm = 2;
  p.pokedex.caught = [...data.species.slice(0,200)];
  (ensureResearch(p,now).chains ??= {}).hnotes = {claimed:4};
  syncChampionCharm(p);
  grantRewards(p, GRAND_CHAMPION_BONUS);
  assert.equal(p.items.shinycharm,2);
  p.grandChampionAt = now;
  p.regionChampions.push("sinnoh");
  syncChampionCharm(p);
  assert.equal(p.items.shinycharm,3);
  assert.equal(chainViews(p,now).find(c=>c.id==="hnotes").ready,false);
  p.pokedex.caught = [...data.species];
  claimResearch(p,{period:"chain",id:"hnotes"},now);
  assert.equal(p.items.shinycharm,4);
  assert.equal(shinyDexIds("hoenn").length,200);
});
