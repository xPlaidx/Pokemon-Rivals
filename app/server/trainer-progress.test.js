import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ensureTrainer,
  syncTrainer,
  registerDex,
  trainerLevel,
  trainerThreshold,
  assertApproach,
} from "../shared/trainer-progress.js";
import { awardWildResearch, recordCatch } from "../shared/trainer-actions.js";
import {
  recordResearch,
  claimResearch,
  ensureResearch,
  questGoals,
} from "../shared/research-quests.js";
import { createGuestClient, GUEST_KEY } from "../src/guest.js";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const player = () => ({
  party: [{ id: "starter", species: "Bulbasaur", level: 5, xp: 0 }],
  teamIds: ["starter"],
  research: 0,
  balls: 10,
  great: 0,
  tickets: 7,
});
test("Trainer/Dex migration is stable; permanent entries, earned research and level-ups award once", () => {
  const p = player();
  ensureTrainer(p);
  assert.equal(p.trainer.xp, 0);
  assert.deepEqual(p.pokedex.caught, ["bulbasaur"]);
  registerDex(p, "Pikachu");
  assert.ok(p.pokedex.seen.includes("pikachu"));
  assert.equal(p.trainer.xp, 0);
  recordCatch(p, { species: "Pikachu" });
  assert.equal(p.trainer.xp, 100);
  recordCatch(p, { species: "Pikachu" });
  assert.equal(p.trainer.xp, 100);
  awardWildResearch(p, "catch");
  assert.equal(p.trainer.xp, 115); // a repeat catch pays 15 research
  p.party[0].level++;
  syncTrainer(p);
  assert.equal(p.trainer.xp, 120);
  syncTrainer(p);
  assert.equal(p.trainer.xp, 120);
  p.party[0].species = "Ivysaur";
  syncTrainer(p);
  assert.equal(p.trainer.xp, 220);
  assert.ok(p.pokedex.caught.includes("bulbasaur"));
  assert.ok(p.pokedex.caught.includes("ivysaur"));
});
test("Trainer rewards use real quest claims/exploration, cap at Lv. 50 per region, and do not reward repeat claims", () => {
  const p = player();
  ensureTrainer(p);
  recordResearch(p, {
    kind: "defeat",
    species: "Rattata",
    area: "route-1",
    active: true,
    expeditionId: "a",
  });
  assert.equal(p.trainer.xp, 50);
  recordResearch(p, {
    kind: "defeat",
    species: "Rattata",
    area: "route-1",
    active: true,
    expeditionId: "b",
  });
  assert.equal(p.trainer.xp, 50);
  const q = ensureResearch(p);
  q.daily.picks = ["explore", "catch", "defeat", "water"];
  claimResearch(p, { period: "daily", key: q.daily.key, id: "explore" });
  assert.equal(p.trainer.xp, 115); // 50 for the claim plus the goal's 15 research
  assert.throws(() =>
    claimResearch(p, { period: "daily", key: q.daily.key, id: "explore" }),
  );
  assert.equal(p.trainer.xp, 115);
  for (let level = 1; level <= 50; level++) {
    p.trainer.xp = trainerThreshold(level);
    assert.equal(trainerLevel(p), level);
    if (level > 1) {
      p.trainer.xp--;
      assert.equal(trainerLevel(p), level - 1);
    }
  }
  // Kanto caps Trainer level at 50 (50 levels per region unlocked).
  p.trainer.xp = trainerThreshold(50);
  awardWildResearch(p, "catch");
  assert.equal(p.trainer.xp, trainerThreshold(50));
  assert.equal(trainerLevel(p), 50);
  p.trainer.xp = trainerThreshold(80);
  assert.equal(trainerLevel(p), 50, "XP past the cap doesn't raise the level until the next region opens");
  // A second region (Johto, once it exists and you are Kanto Champion) raises the cap to 100.
  p.trainerBattles = { rival: { done: ["champion"] } };
  p.regionsOpen = ["johto"];
  assert.equal(trainerLevel(p), 80);
});
test("Guest active/idle fishing and Surf locks reject before tickets, balls or idle location changes", () => {
  const m = new Map(),
    storage = {
      getItem: (k) => m.get(k) || null,
      setItem: (k, v) => m.set(k, v),
    },
    c = createGuestClient(storage);
  c.start("Squirtle");
  {
    // Gym badges gate locations; this test is about approach levels.
    const d = JSON.parse(storage.getItem(GUEST_KEY));
    d.player.badges = ["boulder", "cascade", "thunder", "rainbow", "soul", "marsh", "volcano", "earth"];
    storage.setItem(GUEST_KEY, JSON.stringify(d));
  }
  for (const method of ["old-rod", "good-rod", "super-rod"]) {
    const before = storage.getItem(GUEST_KEY);
    assert.throws(
      () => c.api("expedition", { region: "route-19", method }),
      /Trainer Lv/,
    );
    assert.throws(
      () => c.api("idle/start", { region: "route-19", method, balls: 5 }),
      /Trainer Lv/,
    );
    assert.equal(storage.getItem(GUEST_KEY), before);
  }
  {
    // Surf needs the Soul Badge (badge 5), whatever the Trainer level.
    const d = JSON.parse(storage.getItem(GUEST_KEY));
    d.player.badges = ["boulder", "cascade", "thunder", "rainbow"];
    storage.setItem(GUEST_KEY, JSON.stringify(d));
    assert.throws(() => c.api("expedition", { region: "route-22", method: "surf" }), /Soul Badge/);
    d.player.badges.push("soul", "marsh", "volcano", "earth");
    storage.setItem(GUEST_KEY, JSON.stringify(d));
  }
  const data = JSON.parse(storage.getItem(GUEST_KEY));
  data.player.trainer.xp = trainerThreshold(20);
  storage.setItem(GUEST_KEY, JSON.stringify(data));
  const r = c.api("expedition", { region: "route-19", method: "surf" });
  assert.equal(r.player.tickets, 7); // active play is free
  assert.ok(r.player.pokedex.seen.length > 0);
  c.api("flee", {});
  const p = player();
  p.badges = ["boulder", "cascade", "thunder", "rainbow", "soul", "marsh", "volcano", "earth"];
  p.trainer = { xp: trainerThreshold(5) };
  assert.doesNotThrow(() => assertApproach(p, "route-19", "old-rod"));
  assert.throws(() => assertApproach(p, "route-19", "good-rod"));
  p.simulated = true;
  assert.doesNotThrow(() => assertApproach(p, "route-19", "super-rod"));
});
test("Bundled Emerald battle audio has original-score provenance, correct loop bounds and audible PCM", () => {
  const base = new URL("../public/", import.meta.url),
    manifest = JSON.parse(
      readFileSync(new URL("emerald/audio/battle/manifest.json", base)),
    );
  assert.equal(manifest.commit, "731ad5bfd6e6f265508d0efcca0ba42f9dcf5881");
  assert.equal(manifest.assets.length, 12);
  for (const asset of manifest.assets) {
    const b = readFileSync(new URL(asset.path, base));
    assert.equal(createHash("sha256").update(b).digest("hex"), asset.sha256);
    assert.ok(
      asset.loopStart >= 0 &&
        asset.loopEnd > asset.loopStart &&
        asset.loopEnd <= asset.duration,
    );
    assert.equal(b.toString("ascii", 0, 4), "RIFF");
    let peak = 0;
    for (let i = 44; i < b.length; i += 2)
      peak = Math.max(peak, Math.abs(b.readInt16LE(i)));
    assert.ok(peak > 1000, asset.song);
  }
});

test("navigation art includes every region starter trio, original footprints and valid landmark files", async () => {
  const { locationArt, locationSpecies, gymCities } =
    await import("../src/location-art.js");
  const { kantoAreas } = await import("../shared/expeditions.js");
  const { PNG } = await import("pngjs");
  const manifest = JSON.parse(
    readFileSync(
      new URL("../public/emerald/navigation-art.json", import.meta.url),
    ),
  );
  const regions = JSON.parse(
    readFileSync(
      new URL("../public/emerald/regions/sources.json", import.meta.url),
    ),
  );
  for (const asset of regions.assets)
    assert.equal(
      createHash("sha256")
        .update(
          readFileSync(new URL("../public/" + asset.path, import.meta.url)),
        )
        .digest("hex"),
      asset.sha256,
    );
  const trios = {
    kanto: ["bulbasaur", "charmander", "squirtle"],
    johto: ["chikorita", "cyndaquil", "totodile"],
    hoenn: ["treecko", "torchic", "mudkip"],
  };
  for (const [region, starters] of Object.entries(trios)) {
    const a = manifest.assets.find((a) => a.region === region);
    assert.deepEqual(a.starters, starters);
    assert.equal(
      PNG.sync.read(
        readFileSync(new URL("../public/" + a.path, import.meta.url)),
      ).width,
      152,
    );
  }
  assert.equal(
    manifest.assets.filter((a) => a.path.includes("/footprints/")).length,
    151,
  );
  for (const area of kantoAreas) {
    if (area.kind === "Route") {
      assert.match(area.id, /^route-\d+$/);
      continue;
    }
    if (locationSpecies[area.id]) continue;
    const image =
      gymCities.has(area.id) || area.id.endsWith("-gym")
        ? "gym"
        : locationArt[area.id] || "house";
    assert.ok(
      readFileSync(
        new URL(`../public/emerald/locations/${image}.png`, import.meta.url),
      ).length,
    );
  }
  for (const a of manifest.assets)
    assert.equal(
      createHash("sha256")
        .update(readFileSync(new URL("../public/" + a.path, import.meta.url)))
        .digest("hex"),
      a.sha256,
    );
});
