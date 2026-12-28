import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { Battle, Dex } from "@pkmn/sim";
import { createGuestClient, GUEST_KEY } from "../src/guest.js";
import { snapshot } from "../shared/battle.js";
import { ensureTraits, randomTraits, abilityFor } from "../shared/individuals.js";
import {
  hasForms, formCount, formSpecies, splitForm, formOf, formLabel, speciesWithForm, randomForm, heldItemForm, syncHeldForm,
  setPlaceForm, seaFormFor, cloakFor, ARCEUS_PLATES, ARCEUS_TYPES, ROTOM_MOVES, EAST_SEA_MAPS,
} from "../shared/forms.js";
import { speciesData, catalog } from "../shared/game-data.js";
import { valuesFor } from "../shared/pokemon-details.js";
import { changeRotomForm, useGracidea, settleForms, settleCloaks, formActions } from "../shared/form-change.js";
import { equipItem } from "../shared/items.js";
import { settleWildResult } from "../shared/wild-result.js";
import { regionBadges } from "../shared/region-progress.js";
import { evolvePokemon, ownedMoves, levelUpEvolution } from "../shared/pokemon-growth.js";
import { creature } from "./game.js";
import { spriteName, spriteKey, spriteStyleFor } from "../src/sprites.js";

const dex = Dex.mod("gen4");
const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const NOON = Date.UTC(2026, 5, 1, 12), MIDNIGHT = Date.UTC(2026, 5, 1, 0);
const mon = (species, extra = {}) => ({ id: species.toLowerCase(), species, level: 30, xp: 0, shiny: false, gender: "F", moveIds: ["tackle"], ...extra });
const player = (...party) => ({ party, teamIds: party.map((c) => c.id), regionsOpen: ["sinnoh"], simulated: true, tzOffset: 0, items: {}, badges: [] });

test("every form has the simulator's name, a label, and both simulators know it", () => {
  const sizes = { Unown: 28, Rotom: 6, Giratina: 2, Shaymin: 2, Arceus: 17, Burmy: 3, Wormadam: 3, Cherrim: 2, Shellos: 2, Gastrodon: 2 };
  for (const [species, count] of Object.entries(sizes)) {
    assert.ok(hasForms(species));
    assert.equal(formCount(species), count, species);
    for (let form = 0; form < count; form++) {
      const name = formSpecies(species, form);
      for (const mod of ["gen4"]) assert.ok(Dex.mod(mod).species.get(name).exists && Dex.mod(mod).species.get(name).name === name, name);
      assert.deepEqual(splitForm(name), form ? { species, form } : { species, form: 0 }, name);
    }
    assert.equal(formSpecies(species, count), species, "an unknown form is the base form");
    assert.equal(formOf(species, -1), 0);
  }
  assert.equal(formSpecies("Rotom", 3), "Rotom-Frost");
  assert.equal(formSpecies("Arceus", 9), "Arceus-Fire");
  assert.equal(formSpecies("Burmy", 2), "Burmy-Trash");
  assert.equal(formSpecies("Cherrim", 1), "Cherrim-Sunshine");
  assert.equal(formSpecies("Gastrodon", 1), "Gastrodon-East");
  assert.equal(formSpecies("Mothim", 1), "Mothim");
  assert.equal(speciesWithForm("Rotom", 0), "Rotom");
  assert.equal(speciesWithForm("Rotom", 2), "Rotom (Wash)");
  assert.equal(speciesWithForm("Giratina", 1), "Giratina (Origin)");
  assert.equal(speciesWithForm("Burmy", 0), "Burmy (Plant Cloak)");
  assert.equal(speciesWithForm("Shellos", 1), "Shellos (East Sea)");
  assert.equal(speciesWithForm("Arceus", 0), "Arceus");
  assert.equal(formLabel("Arceus", 11), "Grass");
  assert.equal(formLabel("Pikachu", 1), "");
});

test("each form's own data is Platinum's, and matches the battle simulator's", () => {
  const forms = read("../shared/data/gen4-forms.json");
  assert.match(forms.commit, /^[0-9a-f]{40}$/);
  for (const [species, form] of [["Rotom", 1], ["Rotom", 2], ["Rotom", 3], ["Rotom", 4], ["Rotom", 5], ["Giratina", 1], ["Shaymin", 1], ["Wormadam", 1], ["Wormadam", 2]]) {
    const own = speciesData(species, form), sim = dex.species.get(formSpecies(species, form));
    assert.deepEqual(own.baseStats, { hp: sim.baseStats.hp, atk: sim.baseStats.atk, def: sim.baseStats.def, spa: sim.baseStats.spa, spd: sim.baseStats.spd, spe: sim.baseStats.spe }, `${species} ${form} stats`);
    assert.deepEqual(own.types, sim.types, `${species} ${form} types`);
    assert.deepEqual(own.abilities, Object.values(sim.abilities), `${species} ${form} abilities`);
    assert.equal(own.name, species);
    assert.equal(own.number, speciesData(species).number);
  }
  // The forms differ from the base species where Platinum says they do.
  assert.equal(speciesData("Rotom", 1).baseStats.def, 107);
  assert.equal(speciesData("Rotom").baseStats.def, 77);
  assert.deepEqual(speciesData("Wormadam", 1).types, ["Bug", "Ground"]);
  assert.deepEqual(speciesData("Wormadam", 2).types, ["Bug", "Steel"]);
  assert.deepEqual(speciesData("Wormadam").types, ["Bug", "Grass"]);
  assert.deepEqual(speciesData("Shaymin", 1).types, ["Grass", "Flying"]);
  assert.deepEqual(speciesData("Shaymin", 1).abilities, ["Serene Grace"]);
  assert.deepEqual(speciesData("Giratina", 1).abilities, ["Levitate"]);
  assert.equal(speciesData("Giratina", 1).baseStats.atk, 120);
  assert.deepEqual(speciesData("Giratina", 1).naturalLevelUp || speciesData("Giratina", 1).levelUp, speciesData("Giratina").naturalLevelUp || speciesData("Giratina").levelUp, "Platinum gives both forms one natural level-up list");
  assert.ok(speciesData("Wormadam", 1).levelUp.some((m) => m.move === "rockblast"));
  assert.ok(speciesData("Wormadam", 2).levelUp.some((m) => m.move === "mirrorshot"));
  assert.ok(speciesData("Wormadam").levelUp.some((m) => m.move === "razorleaf"));
  // Arceus' type is its form's; its other data is the species'.
  for (const [i, type] of ARCEUS_TYPES.entries()) assert.deepEqual(speciesData("Arceus", i).types, [type]);
  assert.deepEqual(speciesData("Arceus").baseStats, speciesData("Arceus", 5).baseStats);
  // Forms that share the species' data return it untouched, and the base form needs no lookup.
  assert.equal(speciesData("Burmy", 2), speciesData("Burmy"));
  assert.equal(speciesData("Cherrim", 1), speciesData("Cherrim"));
  assert.equal(speciesData("Shellos", 1), speciesData("Shellos"));
  assert.equal(speciesData("Pikachu", 3), speciesData("Pikachu"));
});

test("a Pokémon's stats, types and ability follow its form", () => {
  const base = valuesFor(mon("Rotom"), dex).stats, heat = valuesFor(mon("Rotom", { form: 1 }), dex).stats;
  assert.notDeepEqual(base, heat);
  assert.ok(heat.def > base.def);
  assert.equal(valuesFor(mon("Shaymin", { form: 1 }), dex).stats.spe > valuesFor(mon("Shaymin"), dex).stats.spe, true);
  assert.equal(abilityFor(mon("Giratina", { ability: "Pressure", abilitySlot: 0 }), dex), "Pressure");
  assert.equal(abilityFor(mon("Giratina", { form: 1, ability: "Pressure", abilitySlot: 0 }), dex), "Levitate");
  assert.equal(abilityFor(mon("Shaymin", { form: 1, ability: "Natural Cure" }), dex), "Serene Grace");
  // The same level, IVs and EVs: the engine's own numbers for the same form agree with ours.
  const ivs = { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 };
  for (const [species, form] of [["Wormadam", 1], ["Rotom", 4], ["Giratina", 1]]) {
    const c = mon(species, { form, level: 50, ivs, nature: "Serious", ability: abilityFor(mon(species, { form }), dex) });
    const b = new Battle({ formatid: "gen4customgame", seed: [1, 2, 3, 4] });
    b.setPlayer("p1", { name: "A", team: [{ species: formSpecies(species, form), level: 50, moves: ["tackle"], ability: c.ability, ivs, evs: {}, nature: "Serious", item: form && species === "Giratina" ? "griseousorb" : undefined }] });
    b.setPlayer("p2", { name: "B", team: [{ species: "Pikachu", level: 5, moves: ["tackle"] }] });
    const stats = b.p1.active[0].storedStats, ours = valuesFor(c, dex).stats;
    assert.equal(ours.hp, b.p1.active[0].maxhp, `${species} hp`);
    for (const k of ["atk", "def", "spa", "spd", "spe"]) assert.equal(ours[k], stats[k], `${species} ${k}`);
  }
});

test("new Pokémon roll only the forms that are rolled: Unown's letter and Shellos' sea", () => {
  assert.equal(randomTraits("Rotom", () => 0).form, 0);
  assert.equal(randomTraits("Arceus", () => 1).form, 0);
  assert.equal(randomTraits("Burmy", () => 1).form, 0);
  assert.equal(randomTraits("Cherrim", () => 1).form, 0);
  assert.equal("form" in randomTraits("Pikachu", () => 0), false);
  assert.equal(randomForm("Shellos", (max) => (assert.equal(max, 2), 1)), 1);
  assert.equal(randomForm("Gastrodon", () => 0), 0);
  const seas = new Set();
  for (let n = 0; n < 40; n++) seas.add(creature("Shellos", 5).form);
  assert.deepEqual([...seas].sort(), [0, 1]);
});

test("a wild Shellos or Gastrodon takes the sea of the place, as Platinum's tables set it", () => {
  const areas = read("../shared/data/sinnoh-areas.json").areas;
  const found = new Map();
  for (const a of areas) for (const t of a.tables) if (t.slots.some((s) => s.species === "Shellos" || s.species === "Gastrodon")) found.set(t.map, a.id);
  assert.ok(found.size >= 9);
  for (const [map] of found) assert.equal(setPlaceForm({ species: "Shellos", form: 0 }, map).form, EAST_SEA_MAPS.includes(map) ? 1 : 0, map);
  // East Sea: Pastoria City and Routes 212 (south), 213 and 224; West Sea everywhere else.
  assert.deepEqual([...found.keys()].filter((m) => seaFormFor(m)).sort(), [...EAST_SEA_MAPS].sort());
  assert.equal(setPlaceForm({ species: "Gastrodon", form: 1 }, "MAP_SINNOH_ROUTE_218").form, 0);
  assert.equal(setPlaceForm({ species: "Pikachu" }, "MAP_SINNOH_ROUTE_213").form, undefined);
  assert.equal(setPlaceForm({ species: "Shellos", form: 1 }, undefined).form, 1);
});

test("saves from before forms existed read as each species' base form, and Cherrim never keeps Sunshine", () => {
  for (const species of ["Rotom", "Giratina", "Shaymin", "Arceus", "Burmy", "Wormadam", "Cherrim", "Shellos", "Gastrodon"]) {
    const c = { id: species, species, level: 20, ivs: { hp: 1, atk: 1, def: 1, spa: 1, spd: 1, spe: 1 }, nature: "Bold", ability: "x", gender: "F" };
    ensureTraits(c, () => 0);
    assert.equal(c.form, 0, species);
  }
  const kept = { id: "k", species: "Gastrodon", level: 20, form: 1, ivs: {}, nature: "Bold", ability: "Sticky Hold", gender: "M" };
  ensureTraits(kept, () => 0);
  assert.equal(kept.form, 1);
  const sunshine = { id: "c", species: "Cherrim", form: 1, ivs: {}, nature: "Bold", ability: "Flower Gift", gender: "M" };
  ensureTraits(sunshine, () => 0);
  assert.equal(sunshine.form, 0);
  const bad = { id: "b", species: "Burmy", form: 9, ivs: {}, nature: "Bold", ability: "Shed Skin", gender: "M" };
  ensureTraits(bad, () => 0);
  assert.equal(bad.form, 0);
  // Giratina and Arceus follow what they hold, so an old save that gave them an item is brought in line.
  const orb = { id: "g", species: "Giratina", heldItem: "griseousorb", ivs: {}, nature: "Bold", ability: "Pressure", gender: "N" };
  ensureTraits(orb, () => 0);
  assert.equal(orb.form, 1);
  const plate = { id: "a", species: "Arceus", heldItem: "zapplate", form: 0, ivs: {}, nature: "Bold", ability: "Multitype", gender: "N" };
  ensureTraits(plate, () => 0);
  assert.equal(formSpecies("Arceus", plate.form), "Arceus-Electric");
});

test("Giratina is Origin while it holds the Griseous Orb, and Arceus is the type of its Plate", () => {
  assert.equal(heldItemForm("Giratina", "griseousorb"), 1);
  assert.equal(heldItemForm("Giratina", "flameplate"), 0);
  assert.equal(heldItemForm("Giratina", undefined), 0);
  assert.equal(heldItemForm("Pikachu", "griseousorb"), undefined);
  assert.equal(Object.keys(ARCEUS_PLATES).length, 16);
  for (const [plate, type] of Object.entries(ARCEUS_PLATES)) {
    assert.ok(catalog.moves && (read("../shared/data/gen4-items.json").items.some((i) => i.id === plate)), `${plate} is an item`);
    assert.equal(formSpecies("Arceus", heldItemForm("Arceus", plate)), `Arceus-${type}`);
    assert.equal(dex.items.get(plate).onPlate, type, `${plate} is the ${type} Plate in the simulator`);
  }
  assert.equal(heldItemForm("Arceus", "oranberry"), 0);
  // Holding and dropping an item changes the form (and gathering the items back does too).
  const p = player(mon("Giratina", { ability: "Pressure" }), mon("Arceus"));
  p.items = { griseousorb: 1, flameplate: 1, splashplate: 1 };
  equipItem(p, "giratina", "griseousorb");
  assert.equal(p.party[0].form, 1);
  equipItem(p, "giratina", null);
  assert.equal(p.party[0].form, 0);
  equipItem(p, "arceus", "flameplate");
  assert.equal(formSpecies("Arceus", p.party[1].form), "Arceus-Fire");
  equipItem(p, "arceus", "splashplate");
  assert.equal(formSpecies("Arceus", p.party[1].form), "Arceus-Water");
  equipItem(p, "arceus", null);
  assert.equal(p.party[1].form, 0);
  const c = syncHeldForm({ species: "Arceus", heldItem: "ironplate" });
  assert.equal(formSpecies("Arceus", c.form), "Arceus-Steel");
});

test("Rotom takes an appliance in the Old Chateau and swaps its form's move for Thunder Shock", () => {
  const rotom = () => mon("Rotom", { moveIds: ["thundershock", "astonish", "confuseray"] });
  const p = player(rotom());
  assert.deepEqual(formActions(p, p.party[0], NOON), { kind: "appliance", current: 0, available: true });
  changeRotomForm(p, "rotom", 1);
  assert.equal(p.party[0].form, 1);
  assert.deepEqual(p.party[0].moveIds, ["thundershock", "astonish", "confuseray", "overheat"]);
  // Another appliance replaces the previous one's move, in the same slot.
  changeRotomForm(p, "rotom", 2);
  assert.deepEqual(p.party[0].moveIds, ["thundershock", "astonish", "confuseray", "hydropump"]);
  assert.equal(formSpecies("Rotom", p.party[0].form), "Rotom-Wash");
  // Back to normal drops the form's move.
  changeRotomForm(p, "rotom", 0);
  assert.equal(p.party[0].form, 0);
  assert.deepEqual(p.party[0].moveIds, ["thundershock", "astonish", "confuseray"]);
  // With four moves it asks which to forget; with a form move already known it needs no room.
  const full = player(mon("Rotom", { moveIds: ["thundershock", "astonish", "confuseray", "uproar"] }));
  assert.throws(() => changeRotomForm(full, "rotom", 3), /four moves/);
  assert.throws(() => changeRotomForm(full, "rotom", 3, "tackle"), /four moves/);
  assert.equal(formOf("Rotom", full.party[0].form), 0, "a refused change changes nothing");
  assert.deepEqual(full.party[0].moveIds, ["thundershock", "astonish", "confuseray", "uproar"]);
  changeRotomForm(full, "rotom", 3, "thundershock");
  assert.deepEqual(full.party[0].moveIds, ["blizzard", "astonish", "confuseray", "uproar"]);
  changeRotomForm(full, "rotom", 4);
  assert.deepEqual(full.party[0].moveIds, ["airslash", "astonish", "confuseray", "uproar"]);
  changeRotomForm(full, "rotom", 0);
  assert.deepEqual(full.party[0].moveIds, ["astonish", "confuseray", "uproar"]);
  // A Rotom that knows only a form move still has a move afterwards.
  const only = player(mon("Rotom", { form: 5, moveIds: ["leafstorm"] }));
  changeRotomForm(only, "rotom", 0);
  assert.deepEqual(only.party[0].moveIds, ["thundershock"]);
  assert.deepEqual(ROTOM_MOVES, [null, "overheat", "hydropump", "blizzard", "airslash", "leafstorm"]);
  for (const id of ROTOM_MOVES.filter(Boolean)) assert.ok(catalog.moves[id], id);
});

test("Rotom's appliances have rules: the Old Chateau must be open, and only Rotom can use one", () => {
  const closed = player(mon("Rotom"));
  closed.regionsOpen = [];
  assert.throws(() => changeRotomForm(closed, "rotom", 1), /Old Chateau/);
  const early = player(mon("Rotom"));
  early.simulated = false;
  assert.throws(() => changeRotomForm(early, "rotom", 1), /Old Chateau/);
  assert.equal(formActions(early, early.party[0]).available, false);
  assert.throws(() => changeRotomForm(player(mon("Pikachu")), "pikachu", 1), /Only Rotom/);
  assert.throws(() => changeRotomForm(player(mon("Rotom")), "rotom", 6), /appliances/);
  assert.throws(() => changeRotomForm(player(mon("Rotom")), "rotom", 0), /already/);
  assert.throws(() => changeRotomForm(player(mon("Rotom")), "other", 1), /owned/);
  const away = player(mon("Rotom"));
  away.idleExpedition = { team: [{ id: "rotom" }] };
  assert.throws(() => changeRotomForm(away, "rotom", 1), /idle expedition/);
});

test("the Gracidea turns Shaymin to its Sky Form by day, and it goes back when frozen, at night or in a box", () => {
  const p = player(mon("Shaymin", { moveIds: ["growth"] }));
  assert.deepEqual(formActions(p, p.party[0], NOON), { kind: "gracidea", current: 0, available: true });
  assert.equal(formActions(p, p.party[0], MIDNIGHT).available, false);
  assert.throws(() => useGracidea(p, "shaymin", MIDNIGHT), /during the day/);
  useGracidea(p, "shaymin", NOON);
  assert.equal(formSpecies("Shaymin", p.party[0].form), "Shaymin-Sky");
  assert.throws(() => useGracidea(p, "shaymin", NOON), /already/);
  // It stays while day lasts, then reverts when night falls.
  assert.equal(settleForms(p, NOON), false);
  assert.equal(settleForms(p, MIDNIGHT), true);
  assert.equal(p.party[0].form, 0);
  // Frozen: it cannot change, and a frozen Sky Shaymin reverts.
  const frozen = player(mon("Shaymin"));
  frozen.party[0].cond = { hp: 50, maxhp: 100, status: "frz", statusUntil: NOON + 60000, at: NOON };
  assert.throws(() => useGracidea(frozen, "shaymin", NOON), /frozen/);
  frozen.party[0].cond.status = undefined;
  useGracidea(frozen, "shaymin", NOON);
  frozen.party[0].cond = { hp: 50, maxhp: 100, status: "frz", statusUntil: NOON + 60000, at: NOON };
  assert.equal(settleForms(frozen, NOON), true);
  assert.equal(frozen.party[0].form, 0);
  // Fainted, or not in the party: no.
  const down = player(mon("Shaymin"));
  down.simulated = false;
  down.party[0].cond = { hp: 0, maxhp: 100, at: NOON };
  assert.throws(() => useGracidea(down, "shaymin", NOON), /fainted/);
  const boxed = player(mon("Shaymin"), mon("Pikachu"));
  boxed.teamIds = ["pikachu"];
  assert.throws(() => useGracidea(boxed, "shaymin", NOON), /party/);
  boxed.party[0].form = 1;
  assert.equal(settleForms(boxed, NOON), true, "stored in a box");
  assert.equal(boxed.party[0].form, 0);
  assert.throws(() => useGracidea(player(mon("Pikachu")), "pikachu", NOON), /Only Shaymin/);
});

test("Burmy changes cloak after a battle by where it fought, and Wormadam keeps the cloak it evolved with", () => {
  assert.equal(cloakFor("tall-grass"), 0);
  assert.equal(cloakFor("forest"), 0);
  assert.equal(cloakFor("water"), 0);
  assert.equal(cloakFor("snow"), 0);
  assert.equal(cloakFor("cave"), 1);
  assert.equal(cloakFor("cave-3"), 1);
  assert.equal(cloakFor("sand"), 1);
  assert.equal(cloakFor("rock"), 1);
  assert.equal(cloakFor("city"), 2);
  assert.equal(cloakFor("indoors-3"), 2);
  assert.equal(cloakFor("building"), 2);
  assert.equal(cloakFor("plain", "trainer"), 1);
  assert.equal(cloakFor("plain", "wild"), 0);
  assert.equal(cloakFor("indoors", "trainer"), 2);
  const p = player(mon("Burmy", { id: "b1" }), mon("Burmy", { id: "b2" }), mon("Pikachu"));
  assert.deepEqual(settleCloaks(p, ["b1", "pikachu"], "cave", "wild"), ["b1"]);
  assert.equal(p.party[0].form, 1);
  assert.equal(p.party[1].form, undefined, "Burmy that did not fight keep their cloak");
  assert.deepEqual(settleCloaks(p, ["b1"], "cave", "wild"), [], "nothing changes twice");
  settleCloaks(p, ["b1"], "city", "trainer");
  assert.equal(formSpecies("Burmy", p.party[0].form), "Burmy-Trash");
  assert.equal(p.party[2].form, undefined);
  // Evolving: a female Burmy becomes the Wormadam of its cloak, a male one becomes Mothim, which has no form.
  const female = mon("Burmy", { form: 2, gender: "F", level: 20 });
  const q = player(female, mon("Burmy", { id: "male", form: 1, gender: "M", level: 20 }));
  assert.equal(levelUpEvolution(female, 12, q)?.target, "Wormadam");
  assert.equal(levelUpEvolution(q.party[1], 12, q)?.target, "Mothim");
  evolvePokemon(q, q.party[0], "Wormadam", [], null);
  assert.equal(q.party[0].species, "Wormadam");
  assert.equal(formSpecies("Wormadam", q.party[0].form), "Wormadam-Trash");
  evolvePokemon(q, q.party[1], "Mothim", [], null);
  assert.equal(q.party[1].species, "Mothim");
  assert.equal("form" in q.party[1], false);
  const sea = player(mon("Shellos", { form: 1, level: 30 }));
  evolvePokemon(sea, sea.party[0], "Gastrodon", [], null);
  assert.equal(formSpecies("Gastrodon", sea.party[0].form), "Gastrodon-East");
});

test("a finished wild battle settles the cloak of the Burmy that fought, by the battle's own ground", () => {
  const store = new Map();
  const storage = { getItem: (k) => store.get(k) || null, setItem: (k, v) => store.set(k, v) };
  const client = createGuestClient(storage);
  client.start("Bulbasaur");
  const { player } = JSON.parse(storage.getItem(GUEST_KEY));
  player.party.push({ id: "burmy", species: "Burmy", level: 20, xp: 0, shiny: false, gender: "F", form: 0, moveIds: ["tackle"] }, { id: "idle", species: "Burmy", level: 20, xp: 0, shiny: false, gender: "F", form: 0, moveIds: ["tackle"] });
  const fought = (terrain) => {
    player.encounter = { id: "wild", species: "Rattata", level: 2, xp: 0, shiny: false, gender: "M", area: "route-1" };
    const entry = { kind: "wild", participants: ["burmy"], environment: { terrain }, battle: { ended: true, p1: { pokemon: [] }, p2: { pokemon: [{ fainted: true }] } } };
    assert.equal(settleWildResult(player, entry, () => 1), true);
  };
  fought("cave");
  assert.equal(formSpecies("Burmy", player.party.find((c) => c.id === "burmy").form), "Burmy-Sandy");
  assert.equal(player.party.find((c) => c.id === "idle").form, 0, "a Burmy that stayed out of the fight keeps its cloak");
  fought("tall-grass");
  assert.equal(player.party.find((c) => c.id === "burmy").form, 0);
  fought("indoors");
  assert.equal(formSpecies("Burmy", player.party.find((c) => c.id === "burmy").form), "Burmy-Trash");
});

test("battle views give a form's species and form apart, with its types, for the Gen 4 simulator", () => {
  const b = new Battle({ formatid: "gen4customgame", seed: [1, 2, 3, 4] });
  b.setPlayer("p1", { name: "A", team: [{ species: "Cherrim", ability: "Flower Gift", moves: ["sunnyday"], level: 30 }, { species: formSpecies("Wormadam", 1), name: "Worm", moves: ["tackle"], level: 30 }] });
  b.setPlayer("p2", { name: "B", team: [{ species: formSpecies("Rotom", 4), name: "Rotom", moves: ["tackle"], level: 30 }, { species: formSpecies("Arceus", 11), item: "meadowplate", moves: ["tackle"], level: 30 }] });
  let view = snapshot(b);
  assert.equal(view.self.species, "Cherrim");
  assert.equal(view.self.form, 0);
  assert.equal(view.opponent.species, "Rotom");
  assert.equal(view.opponent.form, 4);
  assert.deepEqual(view.party.map((m) => [m.species, m.form]), [["Cherrim", 0], ["Wormadam", 1]]);
  // Cherrim's Sunshine is a battle form: under sun the same Pokémon is drawn as Sunshine, and the record is untouched.
  b.makeChoices("move 1", "move 1");
  view = snapshot(b);
  assert.equal(view.self.species, "Cherrim");
  assert.equal(view.self.form, 1);
  assert.equal(spriteName(view.self), "Cherrim-Sunshine");
  assert.match(b.log.join("\n"), /\|-formechange\|p1a: Cherrim\|Cherrim-Sunshine/);
  b.destroy();
});

test("the Gen 4 art set has every form's front, back, shiny and shiny back pictures, matching the manifest", () => {
  const gen4 = read("../src/gen4-sprites.json");
  const manifest = read("../public/sprites/manifest-forms.json");
  const bySrc = new Map(manifest.sprites.map((x) => [x.path, x]));
  const ids = [];
  for (const [species, forms] of [["Rotom", [1, 2, 3, 4, 5]], ["Giratina", [1]], ["Shaymin", [1]], ["Arceus", [...Array(16).keys()].map((i) => i + 1)], ["Burmy", [1, 2]], ["Wormadam", [1, 2]], ["Cherrim", [1]], ["Shellos", [1]], ["Gastrodon", [1]]])
    for (const form of forms) ids.push(spriteName({ species, form }).toLowerCase().replace(/[^a-z0-9]/g, ""));
  assert.equal(ids.length, 30);
  for (const id of ids) {
    assert.ok(gen4.ids.includes(id), `${id} has Gen 4 art`);
    assert.ok(gen4.only.includes(id), `${id} is Gen 4 only`);
    for (const folder of ["gen4", "gen4-back", "gen4-shiny", "gen4-back-shiny"]) {
      const path = `sprites/${folder}/${id}.png`;
      assert.ok(existsSync(new URL(`../public/${path}`, import.meta.url)), path);
      assert.equal(createHash("sha256").update(readFileSync(new URL(`../public/${path}`, import.meta.url))).digest("hex"), bySrc.get(path)?.sha256, path);
    }
    for (const key of ["4n", "4s", "4b"]) assert.ok(read("../src/sprite-bounds.json")[`${key}:${id}`], `${key}:${id} bounds`);
    // Both styles ask for the Gen 4 picture, since these species have none from Emerald.
    assert.equal(spriteStyleFor(id, "gen3"), "gen4");
  }
  // The pictures differ from the base form's.
  const hash = (id) => createHash("sha256").update(readFileSync(new URL(`../public/sprites/gen4/${id}.png`, import.meta.url))).digest("hex");
  assert.notEqual(hash("rotom"), hash("rotomheat"));
  assert.notEqual(hash("burmy"), hash("burmytrash"));
  assert.notEqual(hash("giratina"), hash("giratinaorigin"));
  assert.equal(new Set(ids.filter((i) => i.startsWith("arceus")).map(hash)).size, 16);
  assert.equal(spriteKey(spriteName({ species: "Rotom", form: 3 }), { style: "gen3", shiny: true }), "gen4-shiny/rotomfrost");
  assert.equal(spriteKey("Arceus-Fire", { style: "gen4", back: true }), "gen4-back/arceusfire");
});

test("female pictures are used in the Gen 4 art set for the species that have one", () => {
  const gen4 = read("../src/gen4-sprites.json");
  const manifest = read("../public/sprites/manifest-forms.json");
  assert.ok(gen4.female.length >= 60);
  for (const id of ["pikachu", "meganium", "pachirisu", "hippowdon", "unfezant"].filter((i) => gen4.ids.includes(i) && gen4.female.includes(i))) assert.ok(gen4.ids.includes(`${id}female`));
  for (const id of gen4.female) {
    assert.ok(gen4.ids.includes(id + "female"), id);
    for (const folder of ["gen4", "gen4-back", "gen4-shiny", "gen4-back-shiny"]) assert.ok(existsSync(new URL(`../public/sprites/${folder}/${id}female.png`, import.meta.url)), `${folder}/${id}female`);
    assert.ok(read("../src/sprite-bounds.json")[`4n:${id}female`], `${id}female bounds`);
  }
  assert.equal(manifest.sprites.filter((x) => x.id.endsWith("female")).length, gen4.female.length * 4);
  // Female Pikachu looks different from male Pikachu in Gen 4 art; other styles and species use the single picture.
  const hash = (path) => createHash("sha256").update(readFileSync(new URL(`../public/${path}`, import.meta.url))).digest("hex");
  assert.ok(gen4.female.includes("pikachu"));
  assert.notEqual(hash("sprites/gen4/pikachu.png"), hash("sprites/gen4/pikachufemale.png"));
  assert.equal(spriteName({ species: "Pikachu", gender: "F" }), "Pikachu");
  assert.equal(spriteName({ species: "Pikachu", gender: "F" }, true), "Pikachu-Female");
  assert.equal(spriteName({ species: "Pikachu", gender: "M" }, true), "Pikachu");
  assert.equal(spriteKey("Pikachu-Female", { style: "gen4" }), "gen4/pikachufemale");
  assert.equal(spriteKey("Pikachu-Female", { style: "gen3", shiny: true }), "gen3-shiny/pikachu");
  assert.equal(spriteKey("Pikachu", { style: "gen4" }), "gen4/pikachu");
  assert.equal(spriteKey("Rattata-Female", { style: "gen4" }), gen4.female.includes("rattata") ? "gen4/rattatafemale" : "gen4/rattata");
  assert.equal(spriteKey("Pichu-Female", { style: "gen4", back: true }), gen4.female.includes("pichu") ? "gen4-back/pichufemale" : "gen4-back/pichu");
  assert.equal(spriteKey(spriteName({ species: "Unown", form: 2, gender: "F" }, true), { style: "gen3" }), "gen3/unownc");
  assert.equal(spriteKey(spriteName({ species: "Rotom", form: 2, gender: "N" }, true), { style: "gen3" }), "gen4/rotomwash");
  // Wormadam is always female and has the one picture.
  assert.equal(gen4.female.includes("wormadam"), false);
});

test("the guest client changes Rotom's and Shaymin's form and keeps it on reload", () => {
  const store = new Map();
  const storage = { getItem: (k) => store.get(k) || null, setItem: (k, v) => store.set(k, v) };
  const client = createGuestClient(storage);
  client.start("Bulbasaur");
  const data = JSON.parse(storage.getItem(GUEST_KEY));
  data.player.regionsOpen = ["kanto", "sinnoh"];
  data.player.badges = regionBadges("sinnoh").slice(0, 2).map((b) => b.id);
  data.player.party.push({ id: "r", species: "Rotom", level: 30, xp: 0, shiny: false, gender: "N", moveIds: ["thundershock"] }, { id: "s", species: "Shaymin", level: 30, xp: 0, shiny: false, gender: "N", moveIds: ["growth"] });
  data.player.teamIds = [data.player.teamIds[0], "r", "s"];
  store.set(GUEST_KEY, JSON.stringify(data));
  const reopened = createGuestClient(storage);
  const after = reopened.api("pokemon/form", { action: "rotom", id: "r", form: 2 });
  const rotom = after.party.find((c) => c.id === "r");
  assert.equal(rotom.form, 2);
  assert.deepEqual(rotom.moveIds, ["thundershock", "hydropump"]);
  assert.equal(rotom.types.join(), "Electric,Ghost");
  assert.equal(rotom.baseStats.def, 107);
  assert.equal(createGuestClient(storage).api("me").party.find((c) => c.id === "r").form, 2);
  assert.throws(() => reopened.api("pokemon/form", { action: "rotom", id: "r", form: 2 }), /already/);
  assert.throws(() => reopened.api("pokemon/form", { action: "nonsense", id: "r" }), /Choose a form change/);
  assert.throws(() => reopened.api("pokemon/form", { action: "rotom", id: "missing", form: 1 }), /owned/);
});
