import test from "node:test";
import assert from "node:assert/strict";
import {
  releaseForResearch,
  releaseWithCandies,
  researchCandyRewards,
  researchReleaseRate,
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
  withdrawDaycare,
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
  p.pokemonCandies = { Pidgey: 2 }; // Existing stock is preserved; the release adds two.
  assert.deepEqual(releaseForResearch(p, ["b"]), { Pidgey: 2 });
  assert.equal(p.items.oranberry, 1);
  assert.equal(candyFamily("Pidgeot"), "Pidgey");
  assert.throws(() => releaseForResearch(p, ["b"]), /owned/);
  assert.equal(p.pokemonCandies.Pidgey, 4);
  assert.equal(usePokemonCandy(p, { id: "a", stat: "atk", quantity: 2 }), 8);
  assert.equal(p.party[0].evs.atk, 8);
  assert.equal(p.pokemonCandies.Pidgey, 2);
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
  c.evs = { hp: 251, atk: 251, def: 6 };
  const before = structuredClone(c);
  assert.equal(usePokemonCandy(p, { id: "a", stat: "hp" }), 1);
  assert.equal(c.evs.hp, 252);
  assert.throws(() => usePokemonCandy(p, { id: "a", stat: "hp" }));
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
  assert.equal(p.items.abilitypill, 1); // previously unlocked ability does not spend another pill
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
test("Day Care training stops 10 levels above where a stay began, and a new stay starts fresh", () => {
  const p = player();
  p.simulated = true;
  p.party[1] = mon("b", "Pidgey");
  const start = p.party[1].level;
  depositDaycare(p, "b", 0, 1000000);
  daycareTick(p, 1000000 + 72 * HOUR);
  daycareTick(p, 1000000 + 144 * HOUR);
  daycareTick(p, 1000000 + 216 * HOUR);
  assert.ok(p.party[1].level <= start + 10);
  assert.equal(p.party[1].level, Math.min(start + 10, p.party[1].level));
  const gained = p.party[1].level - start;
  daycareTick(p, 1000000 + 500 * HOUR);
  assert.equal(p.party[1].level, start + gained);
  withdrawDaycare(p, "b", 1000000 + 500 * HOUR);
  assert.equal(p.party[1].daycareFrom, undefined);
  depositDaycare(p, "b", 0, 1000000 + 501 * HOUR);
  assert.equal(p.party[1].daycareFrom, p.party[1].level);
});
test("Guest Oak research and candy use survive reload with no account API", async () => {
  const { store } = setup(),
    save = JSON.parse(store.getItem(GUEST_KEY));
  save.player.party = [mon("a"), mon("b", "Pidgeotto")];
  save.player.teamIds = ["a"];
  save.player.pokemonCandies = { Pidgey: 2 };
  store.setItem(GUEST_KEY, JSON.stringify(save));
  const client = createGuestClient(store);
  const released = await client.api("oak/release", { ids: ["b"] });
  assert.equal(released.pokemonCandies.Pidgey, 4);
  await client.api("pokemon/candy", { id: "a", stat: "spe", quantity: 3 });
  const next = await createGuestClient(store).api("me");
  assert.equal(next.party.length, 1);
  assert.equal(next.party[0].evs.spe, 12);
  assert.equal(next.pokemonCandies.Pidgey, 1);
});

test("research batch preview matches credited families without releasing or changing the save", () => {
  const p = player(),
    before = structuredClone(p);
  const preview = researchCandyRewards(p, ["b", "c"]);
  assert.deepEqual(preview, { Pidgey: 2, Rattata: 2 });
  assert.deepEqual(p, before);
  assert.deepEqual(releaseForResearch(p, ["b", "c"]), preview);
  assert.deepEqual(p.pokemonCandies, preview);
  assert.throws(() => researchCandyRewards(p, ["b"]), /owned/);
  assert.throws(() => researchCandyRewards(before, ["b", "b"]), /different/);
});

test("research previews follow server rates without trusting client-visible rates for actual rewards", () => {
  assert.equal(researchReleaseRate({ guest: true }), 2);
  assert.equal(researchReleaseRate({ simulated: true }), 2);
  assert.equal(researchReleaseRate({ researchCandyRate: 1 }), 1);
  assert.equal(
    researchReleaseRate({}),
    3,
    "known older account servers award three",
  );
  const p = player();
  p.researchCandyRate = 100;
  assert.deepEqual(
    releaseForResearch(p, ["b"]),
    { Pidgey: 2 },
    "server gameplay always uses the shared rule",
  );
});

test("releasing from a box pays 2 family candies each, with held items returned and nothing paid on a refused release", () => {
  const p = player();
  p.party[1].heldItem = "oranberry";
  p.pokemonCandies = { Pidgey: 1 };
  const r = releaseWithCandies(p, ["b", "c"]);
  assert.equal(r.count, 2);
  assert.deepEqual(r.rewards, { Pidgey: 2, Rattata: 2 });
  assert.deepEqual(p.pokemonCandies, { Pidgey: 3, Rattata: 2 });
  assert.equal(p.items.oranberry, 1);
  const q = player();
  assert.throws(() => releaseWithCandies(q, ["a"]), /party|every/i); // the team's only Pokémon cannot go
  assert.equal(q.pokemonCandies, undefined);
});
