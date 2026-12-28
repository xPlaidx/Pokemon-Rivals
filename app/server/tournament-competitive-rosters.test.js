import assert from "node:assert/strict";
import test from "node:test";
import { Battle, TeamValidator, toID } from "@pkmn/sim";
import { REGIONAL_CUPS, tournamentOpponents } from "../shared/world-tournament.js";
import {
  tournamentCompetitiveLineups,
  tournamentCompetitiveRoster,
  tournamentStrategy,
} from "../shared/tournament-competitive-rosters.js";

const validator = new TeamValidator("gen4ubers");
const stats = ["hp", "atk", "def", "spa", "spd", "spe"];
const teamIds = (team) => team.map(mon => toID(mon.species));

test("all twelve regional trios and four Worlds rosters have legal Gen IV sets", () => {
  let sets = 0;
  for (const cup of [...REGIONAL_CUPS, "world"]) {
    const opponents = tournamentOpponents({}, cup);
    assert.equal(opponents.length, cup === "world" ? 4 : 3);
    for (const { id } of opponents) {
      const roster = tournamentCompetitiveRoster(cup, id);
      assert.equal(roster.length, cup === "world" ? 6 : 3);
      assert.equal(new Set(teamIds(roster)).size, roster.length);
      assert.equal(new Set(roster.map(set => toID(set.item))).size, roster.length, `${cup}/${id}: duplicate held items`);
      assert.match(tournamentStrategy(cup, id), /^.{5,75}$/);
      for (const set of roster) {
        sets++;
        assert.equal(set.level, 50);
        assert.equal(set.moves.length, 4);
        assert.equal(new Set(set.moves.map(toID)).size, 4);
        assert.ok(set.item && set.ability && set.nature);
        assert.ok(Object.values(set.evs).reduce((total, value) => total + value, 0) <= 510);
        for (const stat of stats) {
          assert.ok(Number.isInteger(set.ivs[stat]) && set.ivs[stat] >= 0 && set.ivs[stat] <= 31);
          assert.ok(Number.isInteger(set.evs[stat] ?? 0) && (set.evs[stat] ?? 0) >= 0 && (set.evs[stat] ?? 0) <= 252);
        }
      }
      // Rivals scales adult Pokémon down to Lv. 50 rather than requiring an
      // underleveled capture. Validate learnsets, items and abilities at their
      // acquisition level, then verify that the actual simulator sees Lv. 50.
      const issues = validator.validateTeam(roster.map(set => ({ ...set, level: 100 })));
      assert.equal(issues, null, `${cup}/${id}: ${issues?.join("; ")}`);
      const battle = new Battle({ formatid: "gen4customgame" });
      try {
        battle.setPlayer("p1", { name: "Player", team: structuredClone(roster.slice(0, 3)) });
        battle.setPlayer("p2", { name: "Opponent", team: roster.slice(0, 3) });
        assert.deepEqual(battle.p2.pokemon.map(mon => mon.level), [50, 50, 50]);
        assert.deepEqual(battle.p2.pokemon.map(mon => mon.item), roster.slice(0, 3).map(mon => toID(mon.item)));
        assert.deepEqual(battle.p2.pokemon.map(mon => mon.ability), roster.slice(0, 3).map(mon => toID(mon.ability)));
      } finally {
        battle.destroy();
      }
    }
  }
  assert.equal(sets, 60);
});

test("Worlds uses all six slots across multiple distinct trios without recycled regional sets", () => {
  for (const [cup, { id }] of REGIONAL_CUPS.map(cup => [cup, tournamentOpponents({}, cup).at(-1)])) {
    const regional = tournamentCompetitiveRoster(cup, id);
    const worlds = tournamentCompetitiveRoster("world", id);
    assert.ok(worlds.some(worldMon => regional.some(regionMon => regionMon.species === worldMon.species)), "The Champion should still look familiar.");
    const signature = (set) => JSON.stringify([set.species, set.item, set.ability, set.nature, set.evs, [...set.moves].sort()]);
    assert.ok(worlds.every(set => !regional.map(signature).includes(signature(set))));
    const lineups = tournamentCompetitiveLineups("world", id);
    const speciesCombos = new Set();
    for (const trio of lineups) {
      assert.equal(trio.length, 3);
      assert.equal(new Set(trio).size, 3);
      assert.ok(trio.every(i => Number.isInteger(i) && i >= 0 && i < worlds.length));
      speciesCombos.add([...trio].sort().join(","));
    }
    assert.equal(speciesCombos.size, 4);
    assert.equal(new Set(lineups.flat()).size, 6);
  }
});

test("each roster and lineup is fresh; unknown lookup keys return null", () => {
  const roster = tournamentCompetitiveRoster("johto", "champion-johto");
  roster[0].moves[0] = "Splash";
  roster[0].evs.hp = 0;
  assert.notDeepEqual(roster, tournamentCompetitiveRoster("johto", "champion-johto"));
  const lineups = tournamentCompetitiveLineups("world", "champion");
  lineups[0][0] = 5;
  assert.notDeepEqual(lineups, tournamentCompetitiveLineups("world", "champion"));
  for (const [cup, id] of [["bad-cup", "champion"], ["world", "constructor"], ["world", "__proto__"]]) {
    assert.equal(tournamentCompetitiveRoster(cup, id), null);
    assert.equal(tournamentStrategy(cup, id), null);
    assert.equal(tournamentCompetitiveLineups(cup, id), null);
  }
  assert.equal(tournamentCompetitiveLineups("johto", "champion-johto"), null);
});
