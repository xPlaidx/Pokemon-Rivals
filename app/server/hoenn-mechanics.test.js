import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { Battle, Dex } from "@pkmn/sim";
import { randomTraits, ensureTraits } from "../shared/individuals.js";
import {
  levelUpEvolution,
  experienceNeeded,
  gainExperience,
  evolutionFor,
} from "../shared/pokemon-growth.js";
import {
  useGrowthItem,
  ensureItems,
  grantRegionHMs,
  equipItem,
  consumeHeld,
} from "../shared/items.js";
import {
  breedSpecies,
  offspringSpecies,
  BASE_SPECIES,
  addEgg,
  TIER_ORDER,
  collectDaycareEgg,
  daycareTick,
  HOUR,
} from "../shared/eggs.js";
import { speciesData } from "../shared/game-data.js";
import { canLearnTM, teachTM, buyItem, martView } from "../shared/mart.js";
import { grantRewards } from "../shared/rewards.js";
import { startIdle, settleIdle, IDLE_DURATION } from "../shared/idle.js";
import { trainerThreshold } from "../shared/trainer-progress.js";
import { createGuestClient, GUEST_KEY } from "../src/guest.js";
import { tradeEvolution } from "../shared/trades.js";
import { snapshot } from "../shared/battle.js";
import { valuesFor } from "../shared/pokemon-details.js";
const online = createRequire(import.meta.url)("pokemon-showdown");
const mon = (species, level = 5, id = "a") => ({
  id,
  species,
  region: "hoenn",
  level,
  xp: 0,
  growthVersion: 1,
  ...randomTraits(species, (n) => Math.min(n - 1, 17)),
});
const player = (c = mon("Nincada", 19)) => ({
  party: [c],
  teamIds: [c.id],
  items: {},
  regionsOpen: ["johto", "hoenn"],
  regionChampions: ["hoenn"],
  badges: [],
  pokedex: { seen: [], caught: [] },
  trainer: { xp: 0 },
  eggs: { list: [], counter: 0 },
  money: 99999,
});

test("Wurmple uses the upper personality word, remains stable across save migration, and respects Everstone", () => {
  for (let upper = 0; upper < 30; upper++) {
    const c = {
      ...mon("Wurmple", 7),
      personality: ((upper << 16) | 60000) >>> 0,
    };
    assert.equal(
      levelUpEvolution(c)?.target,
      upper % 10 <= 4 ? "Silcoon" : "Cascoon",
    );
    assert.equal(levelUpEvolution({ ...c, level: 6 }), undefined);
    assert.equal(levelUpEvolution({ ...c, heldItem: "everstone" }), undefined);
    const saved = JSON.parse(JSON.stringify(c));
    ensureTraits(saved, () => {
      throw Error("rerolled");
    });
    assert.equal(levelUpEvolution(saved)?.target, levelUpEvolution(c)?.target);
  }
  const old = mon("Wurmple");
  delete old.personality;
  ensureTraits(old, () => 1234567);
  const pid = old.personality;
  ensureTraits(old, () => {
    throw Error("rerolled");
  });
  assert.equal(old.personality, pid);
});

test("Nincada produces a unique healthy Shedinja only when there is party room, without spending a ball or cloning equipment", () => {
  for (const count of [1, 5, 6]) {
    const c = {
      ...mon("Nincada", 19),
      shiny: true,
      heldItem: "seaincense",
      nickname: "Bug",
    };
    const p = player(c);
    p.balls = 0;
    for (let i = 1; i < count; i++) {
      const other = mon("Pidgey", 5, `other-${i}`);
      p.party.push(other);
      p.teamIds.push(other.id);
    }
    gainExperience(p, c, experienceNeeded(c));
    assert.equal(c.species, "Ninjask");
    const shed = p.party.find((x) => x.species === "Shedinja");
    assert.equal(!!shed, count < 6);
    assert.equal(p.balls, 0);
    if (shed) {
      assert.notEqual(shed.id, c.id);
      assert.equal(shed.heldItem, null);
      assert.equal(shed.nickname, undefined);
      assert.equal(shed.ability, "Wonder Guard");
      assert.equal(shed.gender, "N");
      assert.equal(shed.shiny, true);
      assert.deepEqual(shed.ivs, c.ivs);
      assert.equal(valuesFor(shed, Dex.mod("gen4")).stats.hp, 1);
      assert.ok(p.pokedex.caught.includes("shedinja"));
      assert.equal(p.evolutionEvents.at(-1).appeared, true);
    }
    gainExperience(p, c, experienceNeeded(c));
    assert.equal(
      p.party.filter((x) => x.species === "Shedinja").length,
      count < 6 ? 1 : 0,
    );
  }
  const c = mon("Nincada", 19),
    p = player(c);
  gainExperience(p, c, experienceNeeded(c), undefined, undefined, false);
  assert.equal(c.species, "Nincada");
  assert.equal(p.party.length, 1);
});

test("Beauty Treat is an atomic region-gated Feebas action and evolution requires 170 Beauty plus a level-up", () => {
  const c = mon("Feebas", 5),
    p = player(c);
  p.items.beautytreat = 10;
  for (let i = 0; i < 4; i++) useGrowthItem(p, c.id, "beautytreat");
  assert.equal(c.beauty, 160);
  assert.equal(levelUpEvolution(c), undefined);
  useGrowthItem(p, c.id, "beautytreat");
  assert.equal(c.beauty, 200);
  assert.equal(c.species, "Feebas");
  gainExperience(p, c, experienceNeeded(c));
  assert.equal(c.species, "Milotic");
  const bad = mon("Magikarp"),
    q = player(bad);
  q.items.beautytreat = 3;
  ensureItems(q);
  const before = JSON.stringify(q);
  assert.throws(() => useGrowthItem(q, bad.id, "beautytreat"), /effect/);
  assert.equal(JSON.stringify(q), before);
  const locked = player(mon("Feebas"));
  locked.regionsOpen = [];
  locked.items.beautytreat = 1;
  assert.throws(() => useGrowthItem(locked, "a", "beautytreat"), /region/);
  assert.equal(locked.items.beautytreat, 1);
});

test("Hoenn eggs exclude legends and Shedinja, incense resolves at egg creation and survives collection", () => {
  for (const n of [
    "Treecko",
    "Mudkip",
    "Torchic",
    "Azurill",
    "Wynaut",
    "Beldum",
    "Castform",
  ])
    assert.ok(BASE_SPECIES.includes(n), n);
  for (const n of [
    "Latias",
    "Latios",
    "Regirock",
    "Regice",
    "Registeel",
    "Kyogre",
    "Groudon",
    "Rayquaza",
    "Jirachi",
    "Deoxys",
    "Shedinja",
    "Lugia",
    "Ho-Oh",
    "Celebi",
  ])
    assert.ok(!BASE_SPECIES.includes(n), n);
  const ditto = { id: "ditto", species: "Ditto", gender: "N" };
  for (const [adult, baby, item] of [
    ["Marill", "Azurill", "seaincense"],
    ["Wobbuffet", "Wynaut", "laxincense"],
  ]) {
    const parent = { id: "parent", species: adult, gender: "F" };
    assert.equal(offspringSpecies(parent, ditto), adult);
    parent.heldItem = item;
    assert.equal(offspringSpecies(parent, ditto), baby);
    assert.equal(breedSpecies({ id: "baby", species: baby }, ditto), null);
    const p = player();
    p.projects = { daycare: true };
    p.simulated = true;
    p.daycare = {
      pairs: [{ a: null, b: null, egg: { species: adult, tier: "common" } }],
    };
    assert.equal(collectDaycareEgg(p, 0).species, adult);
  }
  assert.equal(breedSpecies({ id: "legend", species: "Latias" }, ditto), null);
  for (const regionsOpen of [[], ["johto"], ["johto", "hoenn"]])
    for (const tier of TIER_ORDER) {
      const p = player();
      p.regionsOpen = regionsOpen;
      for (let i = 0; i < 100; i++) {
        const egg = addEgg(p, { tier, rand: () => i / 100 });
        assert.ok(!["Latias", "Kyogre", "Shedinja"].includes(egg.species));
        if (!regionsOpen.includes("hoenn"))
          assert.ok(speciesData(egg.species).number < 252);
      }
    }
});

test("Hoenn item rewards, shop and HM08 teaching require its region, while HM grants use Hoenn badges", () => {
  const p = player(mon("Mudkip"));
  p.regionsOpen = [];
  assert.equal(grantRegionHMs(p).includes("hm08"), false);
  grantRewards(p, { items: { seaincense: 1, beautytreat: 1, hm08: 1 } });
  assert.equal(p.items.seaincense, undefined);
  assert.throws(() => buyItem(p, "seaincense"), /sell/);
  p.regionsOpen = ["hoenn"];
  p.badges = ["stone", "knuckle", "dynamo", "heat", "balance", "feather"];
  grantRegionHMs(p);
  assert.equal(p.items.hm06, 1);
  assert.equal(p.items.hm08, undefined);
  p.badges.push("mind");
  assert.ok(grantRegionHMs(p).includes("hm08"));
  assert.deepEqual(grantRegionHMs(p), []);
  assert.ok(canLearnTM("Mudkip", "hm08"));
  assert.ok(!canLearnTM("Wurmple", "hm08"));
  teachTM(p, "a", "hm08");
  assert.equal(p.items.hm08, 1);
  assert.ok(p.party[0].moveIds.includes("dive"));
  for (const [held, to] of [
    ["deepseatooth", "Huntail"],
    ["deepseascale", "Gorebyss"],
  ]) {
    const q = player(mon("Clamperl"));
    q.items.linking_cord = 1;
    q.party[0].heldItem = held;
    useGrowthItem(q, "a", "linking_cord");
    assert.equal(q.party[0].species, to);
    assert.equal(q.party[0].heldItem, null);
    assert.equal(q.items.linking_cord, 0);
  }
});

for (const [label, Engine, dex] of [
  ["guest", Battle, Dex.mod("gen4")],
  ["account", online.Battle, online.Dex.mod("gen4")],
]) {
  test(`${label}: Forecast and Weather Ball use Gen III weather forms/types and return to normal`, () => {
    const b = new Engine({ formatid: "gen4customgame", seed: [1, 2, 3, 4] });
    const set = {
      species: "Castform",
      ability: "Forecast",
      level: 50,
      moves: ["sunnyday", "raindance", "hail", "weatherball"],
      ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
    };
    b.setPlayer("p1", { name: "A", team: [set] });
    b.setPlayer("p2", {
      name: "B",
      team: [
        {
          species: "Blissey",
          ability: "Natural Cure",
          moves: ["splash"],
          level: 100,
        },
      ],
    });
    for (const [move, form, type] of [
      [1, "Castform-Sunny", "Fire"],
      [2, "Castform-Rainy", "Water"],
      [3, "Castform-Snowy", "Ice"],
    ]) {
      b.choose("p1", `move ${move}`);
      b.choose("p2", "move 1");
      assert.equal(b.p1.active[0].species.name, form);
      assert.deepEqual(b.p1.active[0].getTypes(), [type]);
      const view = snapshot(b);
      assert.equal(view.self.species, form);
      assert.ok(
        view.events.some((e) => e.kind === "form" && e.species === form),
      );
      b.choose("p1", "move 4");
      b.choose("p2", "move 1");
      assert.equal(b.p1.active[0].lastMove.type, type);
      assert.equal(b.p1.active[0].lastMove.basePower, 100);
    }
    b.field.clearWeather();
    b.runEvent("Update");
    assert.equal(b.p1.active[0].species.name, "Castform");
  });
}

test("Hoenn form/item artwork retains pinned provenance and matching output digests", async () => {
  const manifest = JSON.parse(
    await readFile(
      new URL("../public/emerald/hoenn-mechanics-art.json", import.meta.url),
    ),
  );
  assert.equal(manifest.commit, "731ad5bfd6e6f265508d0efcca0ba42f9dcf5881");
  assert.equal(manifest.outputs.length, 21);
  for (const f of manifest.outputs) {
    const bytes = await readFile(
      new URL(`../public/${f.path}`, import.meta.url),
    );
    assert.equal(createHash("sha256").update(bytes).digest("hex"), f.sha256);
  }
});

test("idle Nincada settlement creates Shedinja once in both engines, and Guest candy survives reload", () => {
  for (const engine of [
    { Battle, dex: Dex.mod("gen4") },
    { Battle: online.Battle, dex: online.Dex.mod("gen4") },
  ]) {
    const c = mon("Nincada", 19),
      p = player(c);
    c.xp = experienceNeeded(c) - 1;
    p.trainer = {
      xp: trainerThreshold(40),
      sources: {},
      areas: [],
      monLevels: {},
    };
    p.tickets = 5;
    p.balls = 0;
    startIdle(
      p,
      { region: "hoenn-route-101", team: ["a"], balls: 0 },
      100,
      "hoenn-split",
    );
    settleIdle(p, engine, 100 + IDLE_DURATION);
    assert.equal(p.party.find((c) => c.id === "a").species, "Ninjask");
    assert.equal(p.party.filter((c) => c.species === "Shedinja").length, 1);
    const saved = JSON.stringify(p);
    settleIdle(p, engine, 100 + IDLE_DURATION * 2);
    assert.equal(JSON.stringify(p), saved);
  }
  const map = new Map(),
    storage = {
      getItem: (k) => map.get(k) || null,
      setItem: (k, v) => map.set(k, v),
    };
  const client = createGuestClient(storage);
  client.start();
  const data = JSON.parse(storage.getItem(GUEST_KEY));
  Object.assign(data.player, player(mon("Nincada", 19)));
  data.player.items.rarecandy = 1;
  storage.setItem(GUEST_KEY, JSON.stringify(data));
  client.api("items/candy", { id: "a", item: "rarecandy" });
  const loaded = createGuestClient(storage).api("me");
  assert.equal(loaded.party.filter((c) => c.species === "Shedinja").length, 1);
  assert.equal(loaded.items.rarecandy, 0);
});


test("Emerald Everstone also blocks item and trade evolutions until it is removed", () => {
  assert.equal(evolutionFor({species:"Lombre",heldItem:"everstone"},"water_stone"),undefined);
  assert.equal(evolutionFor({species:"Kadabra",heldItem:"everstone"},"linking_cord"),undefined);
  assert.equal(tradeEvolution({species:"Kadabra",heldItem:"everstone"}),null);
  assert.equal(tradeEvolution({species:"Kadabra"})?.target,"Alakazam");
});
