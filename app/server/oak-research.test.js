import test from "node:test";
import assert from "node:assert/strict";
import {
  releaseForResearch,
  usePokemonCandy,
  candyFamily,
} from "../shared/oak-research.js";
import {
  addEgg,
  hatchEgg,
  rewardEggSpecies,
  caughtLegendaryEggSpecies,
  tierOfSpecies,
  depositDaycare,
  daycareTick,
  HOUR,
  TRAIN_EXP_PER_HOUR,
} from "../shared/eggs.js";
import { useGrowthItem, discoverItem, PROJECTS } from "../shared/items.js";
import { speciesData } from "../shared/game-data.js";
import { experienceNeeded } from "../shared/pokemon-growth.js";
import { createGuestClient, GUEST_KEY } from "../src/guest.js";
import { setup } from "./test-support/hoenn-journey.js";
const mon = (id, species = "Pidgey", extra = {}) => ({
  id,
  species,
  level: 10,
  xp: 0,
  growthVersion: 1,
  gender: "M",
  ...extra,
});
const player = () => ({
  name: "OakQA",
  party: [mon("a"), mon("b", "Pidgeotto"), mon("c", "Rattata")],
  teamIds: ["a"],
  items: {},
  badges: [],
  pokedex: { seen: [], caught: [] },
});
test("Oak releases are atomic, family-shared and cannot double credit", () => {
  const p = player();
  p.party[1].heldItem = "oranberry";
  assert.deepEqual(releaseForResearch(p, ["b"]), { Pidgey: 3 });
  assert.equal(p.items.oranberry, 1);
  assert.equal(candyFamily("Pidgeot"), "Pidgey");
  assert.throws(() => releaseForResearch(p, ["b"]), /owned/);
  assert.equal(p.pokemonCandies.Pidgey, 3);
  assert.equal(usePokemonCandy(p, { id: "a", stat: "atk", quantity: 2 }), 8);
  assert.equal(p.party[0].evs.atk, 8);
  assert.equal(p.pokemonCandies.Pidgey, 1);
  assert.throws(() =>
    usePokemonCandy(p, { id: "a", stat: "atk", quantity: 1.2 }),
  );
});
test("Oak protects favorites, team, Day Care, idle, challenge, and held-item capacity without partial release", () => {
  for (const mutate of [
    (p) => (p.party[1].favorite = true),
    (p) => p.teamIds.push("b"),
    (p) => (p.daycare = { pairs: [{ a: "b" }] }),
    (p) => (p.idleExpedition = { team: [p.party[1]] }),
    (p) => (p.gymRun = { active: true }),
    (p) => {
      p.party[1].heldItem = "oranberry";
      p.items.oranberry = 999;
    },
  ]) {
    const p = player();
    mutate(p);
    const before = structuredClone(p);
    assert.throws(() => releaseForResearch(p, ["c", "b"]));
    assert.deepEqual(p, before);
  }
});
test("family candies respect per-stat and total caps and never change nature, IVs or level", () => {
  const p = player(),
    c = p.party[0];
  p.pokemonCandies = { Pidgey: 100 };
  c.evs = { hp: 254, atk: 254 };
  const before = structuredClone(c);
  assert.equal(usePokemonCandy(p, { id: "a", stat: "hp" }), 1);
  assert.equal(c.evs.hp, 255);
  assert.equal(usePokemonCandy(p, { id: "a", stat: "def" }), 1);
  assert.throws(() => usePokemonCandy(p, { id: "a", stat: "spe" }));
  assert.equal(c.level, before.level);
  assert.equal(c.nature, before.nature);
});
test("Ability Pill switches legal normal slots, rejects single abilities and consumes exactly once", () => {
  const p = player();
  p.party[0] = mon("a", "Rattata", { ability: "Run Away", abilitySlot: 0 });
  p.items.abilitypill = 2;
  useGrowthItem(p, "a", "abilitypill");
  assert.equal(p.party[0].ability, "Guts");
  assert.equal(p.party[0].abilitySlot, 1);
  assert.equal(p.items.abilitypill, 1);
  useGrowthItem(p, "a", "abilitypill");
  assert.equal(p.party[0].ability, "Run Away");
  assert.throws(() => useGrowthItem(p, "a", "abilitypill"));
  p.items.abilitypill = 1;
  p.party[0].species = "Bulbasaur";
  assert.throws(() => useGrowthItem(p, "a", "abilitypill"), /one normal/);
  assert.equal(p.items.abilitypill, 1);
});
test("rare Ability Pill finds require completed research", () => {
  const p = player();
  const seq = [0, 99];
  let i = 0;
  assert.notEqual(
    discoverItem(p, () => seq[i++]),
    "abilitypill",
  );
  p.simulated = true;
  p.oak = {
    projects: {
      abilitypill: PROJECTS.find((x) => x.id === "abilitypill").cost,
    },
  };
  i = 0;
  assert.equal(
    discoverItem(p, () => seq[i++]),
    "abilitypill",
  );
});
test("special egg families are Rare; caught legendary rewards require exact caught identity and open region", () => {
  const p = player();
  for (const n of ["Bulbasaur", "Eevee", "Omanyte", "Bagon", "Beldum"])
    assert.equal(tierOfSpecies(n), "rare");
  assert.throws(() => addEgg(p, { species: "Mewtwo", tier: "legendary" }));
  p.pokedex.caught = ["mewtwo", "lugia"];
  assert.deepEqual(caughtLegendaryEggSpecies(p), ["Mewtwo"]);
  assert.throws(() => addEgg(p, { species: "Mewtwo", tier: "rare" }));
  assert.throws(() =>
    addEgg(p, { species: "Mewtwo", tier: "legendary", source: "idle" }),
  );
  assert.equal(
    addEgg(p, { species: "Mewtwo", tier: "legendary" }).species,
    "Mewtwo",
  );
  p.regionsOpen = ["johto"];
  assert.ok(caughtLegendaryEggSpecies(p).includes("Lugia"));
  assert.ok(!rewardEggSpecies(p, "common").includes("Mewtwo"));
});
test("hatching persists egg move origins for evolved Pokémon", () => {
  const p = player();
  p.regionsOpen = ["johto"];
  const e = addEgg(p, { species: "Pichu", tier: "legendary", now: 1000 });
  const c = hatchEgg(p, e, 1000);
  assert.equal(c.hatched, true);
  assert.equal(c.hatchedAt, 1000);
  assert.ok(c.eggMoveIds.length > 0);
  assert.equal(c.eggTier, "legendary");
});
test("Day Care earns equal XP with frequent checks and offline catch-up, retains fractions, caps 72 hours", () => {
  const create = () => {
    const p = player();
    p.simulated = true;
    p.party[1] = mon("b", "Pidgey");
    depositDaycare(p, "b", 0, 1000000);
    return p;
  };
  const offline = create(),
    frequent = create(),
    time = 1000000;
  daycareTick(offline, time + 36 * HOUR);
  for (let n = 1; n <= 36 * 120; n++) daycareTick(frequent, time + n * 30000);
  const a = offline.party[1],
    b = frequent.party[1];
  assert.equal(a.level, b.level);
  assert.equal(a.xp, b.xp);
  assert.ok(Math.abs(a.daycareXpFraction - b.daycareXpFraction) < 1e-6);
  assert.ok(a.level > 10);
  const long = create(),
    cap = create();
  daycareTick(long, time + 100 * HOUR);
  daycareTick(cap, time + 72 * HOUR);
  assert.equal(long.party[1].level, cap.party[1].level);
  assert.equal(long.party[1].xp, cap.party[1].xp);
  assert.equal(TRAIN_EXP_PER_HOUR, 0.08);
});
test("Guest Oak research and candy use survive reload with no account API", async () => {
  const { store } = setup(),
    save = JSON.parse(store.getItem(GUEST_KEY));
  save.player.party = [mon("a"), mon("b", "Pidgeotto")];
  save.player.teamIds = ["a"];
  store.setItem(GUEST_KEY, JSON.stringify(save));
  const client = createGuestClient(store);
  await client.api("oak/release", { ids: ["b"] });
  await client.api("pokemon/candy", { id: "a", stat: "spe", quantity: 3 });
  const next = await createGuestClient(store).api("me");
  assert.equal(next.party.length, 1);
  assert.equal(next.party[0].evs.spe, 12);
  assert.equal(next.pokemonCandies.Pidgey, 0);
});
