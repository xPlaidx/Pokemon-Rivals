// A sweep over everything Gen 4 added or changed: each species, move, ability, place and evolution is actually run.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { Battle, Dex } from "@pkmn/sim";
import { createGuestClient, GUEST_KEY } from "../src/guest.js";
import { catalog, speciesData, evolutionCondition } from "../shared/game-data.js";
import { GEN4_IDS } from "../shared/gen4-species.js";
import { areasOf } from "../shared/expeditions.js";
import { spriteStyleFor } from "../src/sprites.js";
import { genderInfo } from "../shared/pokemon-identity.js";
import { totalExperience } from "../shared/pokemon-growth.js";

const dex = Dex.mod("gen4");
const here = (path) => existsSync(new URL(`../public/${path}`, import.meta.url));
const all = Object.values(catalog.pokemon);

test("every species through #493 has art, a cry, a gender rule, growth and an engine entry", () => {
  const problems = [];
  for (const s of all) {
    const id = s.id;
    if (!dex.species.get(s.name).exists) problems.push(`${s.name}: engine`);
    for (const kind of ["", "-back", "-shiny", "-back-shiny"]) {
      if (!here(`sprites/gen4${kind}/${id}.png`)) problems.push(`${s.name}: gen4${kind}`);
      if (!GEN4_IDS.has(id) && !here(`sprites/gen3${kind}/${id}.png`)) problems.push(`${s.name}: gen3${kind}`);
    }
    if (!here(`emerald/audio/cries/${id}.wav`)) problems.push(`${s.name}: cry`);
    if (GEN4_IDS.has(id) && spriteStyleFor(s.name, "gen3") !== "gen4") problems.push(`${s.name}: style fallback`);
    try {
      assert.ok(genderInfo(s.name));
      assert.ok(totalExperience(s.name, 100) > 0);
    } catch (e) {
      problems.push(`${s.name}: ${e.message}`);
    }
    for (const e of s.evolutions || []) if (!evolutionCondition(e)) problems.push(`${s.name}: evolution text`);
  }
  assert.deepEqual(problems.slice(0, 20), []);
  assert.equal(all.filter((s) => s.number <= 493).length >= 493, true);
});

test("every move and ability any species can have exists in the engine and the catalog", () => {
  const problems = new Set();
  for (const s of all) {
    for (const move of [...s.levelUp.map((e) => e.move), ...(s.gen3Learnable || []).map((e) => e.move)]) {
      if (!catalog.moves[move]) problems.add(`catalog move ${move}`);
      else if (!dex.moves.get(move).exists) problems.add(`engine move ${move}`);
    }
    for (const ability of s.abilities) if (!dex.abilities.get(ability).exists) problems.add(`ability ${ability}`);
  }
  assert.deepEqual([...problems].slice(0, 20), []);
});

test("every Gen 4 species can fight with each of its latest level-up moves", () => {
  const problems = [];
  const set = (name, moves, ability) => ({ name, species: name, level: 50, moves, ability, ivs: {}, evs: {}, nature: "Hardy" });
  for (const s of all.filter((x) => GEN4_IDS.has(x.id))) {
    const moves = [...new Set(s.levelUp.map((e) => e.move))].slice(-4);
    try {
      const b = new Battle({ formatid: "gen4customgame", seed: [1, 2, 3, 4] });
      b.setPlayer("p1", { name: "A", team: [set(s.name, moves, s.abilities[0])] });
      b.setPlayer("p2", { name: "B", team: [set("Snorlax", ["splash"], "Thick Fat")] });
      if (b.requestState === "teampreview") b.makeChoices("default", "default");
      // A move that locks the user in (or runs out) leaves only the default choice.
      for (let turn = 1; turn <= moves.length && !b.ended; turn++) {
        try {
          b.makeChoices(`move ${turn}`, "move 1");
        } catch {
          b.makeChoices("default", "default");
        }
      }
      b.destroy();
    } catch (e) {
      problems.push(`${s.name}: ${e.message}`);
    }
  }
  assert.deepEqual(problems.slice(0, 10), []);
});

function opened() {
  const data = new Map();
  const store = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
  const client = createGuestClient(store, { simulated: true });
  client.start("Bulbasaur");
  client.api("testtools/unlock-regions", {});
  client.api("region", { region: "sinnoh" });
  return { store, client };
}

test("every Sinnoh place with wild Pokémon can be explored by every method, at each time of day", () => {
  const { client } = opened();
  const problems = [];
  let encounters = 0;
  for (const area of areasOf("sinnoh").filter((a) => a.tables.length)) {
    for (const method of area.methods) {
      for (let i = 0; i < 3; i++) {
        try {
          const r = client.api("expedition", { region: area.id, method });
          assert.ok(speciesData(r.player.encounter.species), r.player.encounter.species);
          assert.ok(!r.battle.ended || r.battle.winner !== undefined);
          client.api("flee", {});
          encounters++;
        } catch (e) {
          problems.push(`${area.id} ${method}: ${e.message}`);
          try { client.api("flee", {}); } catch {}
          break;
        }
      }
    }
  }
  assert.deepEqual(problems.slice(0, 10), []);
  assert.ok(encounters > 200, String(encounters));
});

test("every Sinnoh legendary investigation can be started and its Pokémon caught", () => {
  const { client } = opened();
  const problems = [];
  return import("../shared/data/sinnoh-legendaries.json", { with: { type: "json" } }).then(({ default: data }) => {
    for (const quest of data.quests) {
      try {
        // Once to finish the investigation, once more to finish the permit research that follows it.
        client.api("quests/simulate", { id: quest.id });
        client.api("quests/simulate", { id: quest.id });
        const r = client.api("quests/encounter", { id: quest.id });
        assert.equal(r.player.encounter.species, quest.species);
        const caught = client.api("catch", { ball: "master" });
        assert.ok((caught.player || caught).party.some((c) => c.species === quest.species), "kept");
      } catch (e) {
        problems.push(`${quest.id}: ${e.message}`);
        try { client.api("flee", {}); } catch {}
      }
    }
    assert.deepEqual(problems, []);
  });
});

test("every Gen 4 evolution can really happen", async () => {
  const { levelUpEvolution, evolutionFor, EVOLUTION_PLACES } = await import("../shared/pokemon-growth.js");
  const { tradeEvolution } = await import("../shared/trades.js");
  const p = { regionsOpen: ["johto", "hoenn", "sinnoh"], teamIds: ["x", "y"], party: [{ id: "x" }, { id: "y", species: "Remoraid" }] };
  const stuck = [];
  for (const s of all)
    for (const e of s.evolutions.filter((x) => x.region === "sinnoh")) {
      const item = String(e.parameter).replaceAll("_", "");
      const c = {
        id: "x", species: s.name, level: 100, friendship: 255, personality: 0, heldItem: null,
        gender: /female/.test(e.method) ? "F" : "M", moveIds: [e.parameter],
        ivs: {}, evs: {}, nature: "Hardy",
      };
      if (/held_item|trade_item/.test(e.method)) c.heldItem = item;
      if (e.method === "party_species") p.party[1].species = e.parameter;
      const night = /night/.test(e.method);
      const results = [
        levelUpEvolution(c, night ? 23 : 12, p, EVOLUTION_PLACES[e.method] || null),
        evolutionFor(c, e.parameter, p),
        evolutionFor(c, "linking_cord", p),
        tradeEvolution?.(c, p),
      ];
      const names = results.map((r) => r?.target || r?.species || r).filter(Boolean);
      if (!names.includes(e.target)) stuck.push(`${s.name} -> ${e.target} (${e.method} ${e.parameter}) got ${JSON.stringify(names)}`);
    }
  assert.deepEqual(stuck, []);
});

test("every Sinnoh item can be bought or found, held into a battle, and every new TM and HM taught", async () => {
  const { REGION_ITEMS } = await import("../shared/region-content.js");
  const { ITEMS } = await import("../shared/items.js");
  const { MART, canLearnTM } = await import("../shared/mart.js");
  const { store, client } = opened();
  const save = () => JSON.parse(store.getItem("rivals.simulated.v1"));
  const problems = [];
  let bought = 0, taught = 0;
  for (const id of REGION_ITEMS.sinnoh) {
    if (!ITEMS[id]) { problems.push(`${id}: no item`); continue; }
    try {
      if (MART[id]) { client.api("mart/buy", { item: id, quantity: 1 }); bought++; }
      if (ITEMS[id].kind === "tm" || ITEMS[id].kind === "hm") {
        const species = all.find((s) => canLearnTM(s.name, id));
        assert.ok(species, "nothing can learn it");
        const data = save();
        data.player.items[id] = 1;
        data.player.party.push({ id: `t-${id}`, species: species.name, level: 50, growthVersion: 1, xp: 0, moveIds: ["tackle"], ivs: {}, evs: {}, nature: "Hardy" });
        store.setItem("rivals.simulated.v1", JSON.stringify(data));
        client.api("items/teach", { id: `t-${id}`, item: id });
        taught++;
      }
      if (ITEMS[id].kind === "held" || ITEMS[id].kind === "berry") {
        const b = new Battle({ formatid: "gen4customgame", seed: [5, 6, 7, 8] });
        const set = (name, item) => ({ name, species: name, level: 50, moves: ["tackle"], item, ability: "No Ability", ivs: {}, evs: {} });
        b.setPlayer("p1", { name: "A", team: [set("Pikachu", id)] });
        b.setPlayer("p2", { name: "B", team: [set("Eevee", "")] });
        if (b.requestState === "teampreview") b.makeChoices("default", "default");
        b.makeChoices("move 1", "move 1");
        b.destroy();
      }
    } catch (e) {
      problems.push(`${id}: ${e.message}`);
    }
  }
  assert.deepEqual(problems.slice(0, 12), []);
  assert.ok(taught >= 44 && bought > 60, `${bought} bought, ${taught} taught`);
});

test("Sinnoh research can be funded, fossils revived, incense babies bred and the Tower entered", async () => {
  const { PROJECTS, donateResearch, projectReady } = await import("../shared/items.js");
  const { startFossilRevival, collectFossilEgg, ensureFossils, FOSSIL_REVIVE_MS } = await import("../shared/fossils.js");
  const { offspringSpecies } = await import("../shared/eggs.js");
  const { GEN4_BABIES } = await import("../shared/gen4-species.js");
  const p = {
    regionsOpen: ["johto", "hoenn", "sinnoh"], research: 100000, simulated: true, party: [], items: {}, badges: [],
    pokedex: { seen: [], caught: [] }, oak: { projects: {} },
  };
  for (const g of PROJECTS.filter((x) => x.region === "sinnoh")) {
    for (let i = 0; i < 200 && !projectReady(p, g.id); i++) donateResearch(p, { id: g.id, amount: [250, 100, 50].find((n) => n <= g.cost - (p.oak.projects[g.id] || 0)) || 50 });
    assert.ok(projectReady(p, g.id), g.id);
  }
  for (const [id, species] of [["skullfossil", "Cranidos"], ["armorfossil", "Shieldon"]]) {
    ensureFossils(p).held.push(id);
    startFossilRevival(p, id, 1000);
    assert.equal(collectFossilEgg(p, 1000 + FOSSIL_REVIVE_MS).species, species);
  }
  for (const [adult, [incense, baby]] of Object.entries(GEN4_BABIES)) {
    const x = { id: "a", species: adult, gender: "F", heldItem: incense }, y = { id: "b", species: "Ditto", gender: "N" };
    assert.equal(offspringSpecies(x, y), baby, adult);
  }
  const { store, client } = opened();
  const data = JSON.parse(store.getItem("rivals.simulated.v1"));
  data.player.party.push(...["Garchomp", "Lucario", "Weavile"].map((species, i) => ({ id: `tw-${i}`, species, level: 50, growthVersion: 1, xp: 0, moveIds: ["tackle"], ivs: {}, evs: {}, nature: "Hardy" })));
  store.setItem("rivals.simulated.v1", JSON.stringify(data));
  const r = client.api("tower/start", { ids: ["tw-0", "tw-1", "tw-2"] });
  assert.ok(r.battle && !r.battle.ended);
});
