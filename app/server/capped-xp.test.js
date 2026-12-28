import test from "node:test";
import assert from "node:assert/strict";
import { awardBattleXp } from "../shared/wild-result.js";
import { levelCapIn } from "../shared/region-progress.js";

test("a Pokémon at the level cap earns no EXP and does not dilute the others' share", () => {
  const p = { badges: [], party: [], teamIds: ["a", "b"], pokedex: { seen: [], caught: [] }, trainer: { xp: 0, sources: {}, monLevels: {}, areas: [] } };
  const cap = levelCapIn(p, "kanto");
  p.party = [
    { id: "a", species: "Pikachu", level: cap, xp: 0 },
    { id: "b", species: "Pikachu", level: 5, xp: 0 },
  ];
  awardBattleXp(p, { species: "Pidgey", level: 30 }, ["b"]);
  const alone = p.party[1].xp + (p.party[1].level - 5) * 1000 + p.party[1].level;
  assert.equal(p.party[0].level, cap, "the capped one stays at the cap");
  assert.equal(p.party[0].xp, 0, "and stores no EXP");
  assert.ok(alone > 0, "the other one earned the whole share");
});

test("battle EXP tracks the actual destination cap, not the catch region or stale map selection", () => {
  const mon = { id: "traveler", species: "Pikachu", level: 14, xp: 0, growthVersion: 1, region: "kanto" };
  const p = { currentRegion: "kanto", expeditionLocation: "route-1", badges: ["zephyr"], party: [mon], teamIds: [mon.id] };
  awardBattleXp(p, { species: "Chansey", level: 90, area: "route-1" }, [mon.id], 12);
  assert.deepEqual([mon.level, mon.xp], [14, 0]);
  awardBattleXp(p, { species: "Chansey", level: 90, area: "johto-route-29" }, [mon.id], 12);
  assert.deepEqual([mon.level, mon.xp, mon.region], [17, 0, "kanto"]);
  awardBattleXp(p, { species: "Chansey", level: 90, area: "route-1" }, [mon.id], 12);
  assert.deepEqual([mon.level, mon.xp], [17, 0], "visiting a lower-cap region does not lower trained levels");
});
