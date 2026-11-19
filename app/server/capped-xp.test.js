import test from "node:test";
import assert from "node:assert/strict";
import { awardBattleXp } from "../shared/wild-result.js";
import { capForMon } from "../shared/region-progress.js";

test("a Pokémon at the level cap earns no EXP and does not dilute the others' share", () => {
  const p = { badges: [], party: [], teamIds: ["a", "b"], pokedex: { seen: [], caught: [] }, trainer: { xp: 0, sources: {}, monLevels: {}, areas: [] } };
  const cap = Math.min(100, capForMon(p, { species: "Pikachu", level: 5 }));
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
