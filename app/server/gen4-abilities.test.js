import { test } from "node:test";
import assert from "node:assert/strict";
import { Battle, Dex } from "@pkmn/sim";
import data from "../shared/data/gen4-ability-behaviour.json" with { type: "json" };

const sig = (x) => Object.entries(x).filter(([k]) => k.startsWith("on") || k === "suppressWeather").map(([k, v]) => `${k}=${String(v)}`).sort().join("\n");

test("every older ability whose engine code differs is described, or marked as having no visible effect", () => {
  const differ = Dex.mod("gen3").abilities.all()
    .filter((a) => a.exists && a.gen <= 3 && !a.isNonstandard && sig(a) !== sig(Dex.mod("gen4").abilities.get(a.id)))
    .map((a) => a.name).sort();
  assert.deepEqual([...Object.keys(data.changed), ...data.unseen].sort(), differ);
});

// One attack against one ability, in each generation.
function fight(gen, attacker, defender, move, seed = [1, 2, 3, 4]) {
  const b = new Battle({ formatid: `gen${gen}customgame`, seed });
  const set = (species, ability, moves) => ({ name: species, species, level: 50, ability, moves, ivs: {}, evs: {}, nature: "Hardy" });
  b.setPlayer("p1", { name: "A", team: [set(attacker[0], attacker[1], [move])] });
  b.setPlayer("p2", { name: "B", team: [set(defender[0], defender[1], ["splash"])] });
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  b.makeChoices("move 1", "move 1");
  return b;
}

test("Volt Absorb, Rough Skin and Flash Fire really act as the list says", () => {
  for (const [gen, paralyzed] of [[3, true], [4, false]]) {
    const b = fight(gen, ["Pikachu", "Static"], ["Jolteon", "Volt Absorb"], "thunderwave");
    assert.equal(b.p2.active[0].status === "par", paralyzed, `gen ${gen} Thunder Wave`);
  }
  for (const [gen, part] of [[3, 16], [4, 8]]) {
    const b = fight(gen, ["Snorlax", "Immunity"], ["Sharpedo", "Rough Skin"], "bodyslam");
    const mon = b.p1.active[0];
    assert.equal(mon.maxhp - mon.hp, Math.floor(mon.maxhp / part), `gen ${gen} Rough Skin`);
  }
  for (const [gen, powered] of [[3, false], [4, true]]) {
    // Will-O-Wisp misses sometimes: take the first seed where it lands.
    let seen = false;
    for (let s = 1; s < 12 && !seen; s++) {
      const b = fight(gen, ["Gengar", "Levitate"], ["Arcanine", "Flash Fire"], "willowisp", [s, s, s, s]);
      seen = !!b.p2.active[0].volatiles.flashfire;
    }
    assert.equal(seen, powered, `gen ${gen} Will-O-Wisp`);
  }
});
