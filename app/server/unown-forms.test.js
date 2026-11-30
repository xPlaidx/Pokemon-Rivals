import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { Battle, Dex } from "@pkmn/sim";
import { createGuestClient, GUEST_KEY } from "../src/guest.js";
import { snapshot } from "../shared/battle.js";
import { ensureTraits, randomTraits } from "../shared/individuals.js";
import { UNOWN_FORMS, UNOWN_LABELS, formSpecies, splitForm, formOf, formLabel, speciesWithForm, randomForm } from "../shared/forms.js";
import { tradeCard, executeTrade } from "../shared/trades.js";
import { creature } from "./game.js";
import { spriteName, spriteKey, spriteStyleFor } from "../src/sprites.js";
const { Battle: OnlineBattle } = createRequire(import.meta.url)("pokemon-showdown");
const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const store = () => {
  const data = new Map();
  return { getItem: (k) => data.get(k) || null, setItem: (k, v) => data.set(k, v) };
};
const unown = (form, extra = {}) => ({ id: `unown-${form}`, species: "Unown", level: 5, xp: 0, shiny: false, form, ...extra });

test("Unown has 28 forms: A to Z, ! and ?, named the way the simulator and the pictures know them", () => {
  assert.equal(UNOWN_FORMS.length, 28);
  assert.deepEqual(UNOWN_LABELS.slice(0, 3), ["A", "B", "C"]);
  assert.deepEqual(UNOWN_LABELS.slice(-2), ["!", "?"]);
  assert.equal(formSpecies("Unown", 0), "Unown");
  assert.equal(formSpecies("Unown", 1), "Unown-B");
  assert.equal(formSpecies("Unown", 26), "Unown-Exclamation");
  assert.equal(formSpecies("Unown", 27), "Unown-Question");
  assert.equal(formSpecies("Pikachu", 5), "Pikachu"); // other species have no forms
  assert.equal(formSpecies("Unown-B", 3), "Unown-B"); // a name that already has its form is left alone
  assert.deepEqual(splitForm("Unown-Question"), { species: "Unown", form: 27 });
  assert.deepEqual(splitForm("Unown"), { species: "Unown", form: 0 });
  assert.deepEqual(splitForm("Pikachu"), { species: "Pikachu", form: undefined });
  assert.deepEqual(splitForm("Castform-Sunny"), { species: "Castform-Sunny", form: undefined });
  assert.equal(formOf("Unown", undefined), 0);
  assert.equal(formOf("Unown", 99), 0);
  assert.equal(formOf("Unown", "3"), 0);
  assert.equal(formOf("Pikachu", 3), undefined);
  assert.equal(formLabel("Unown", 26), "!");
  assert.equal(speciesWithForm("Unown", 1), "Unown (B)");
  assert.equal(speciesWithForm("Pikachu", 1), "Pikachu");
  assert.equal(randomForm("Pikachu", () => 0), undefined);
  for (const [i, name] of UNOWN_FORMS.entries())
    for (const gen of ["gen3", "gen4"]) assert.ok(Dex.mod(gen).species.get(formSpecies("Unown", i)).exists, `${gen} ${name}`);
});

test("a new Unown gets one of its forms for good, and other species none", () => {
  const seen = new Set();
  for (let n = 0; n < 28; n++) {
    const calls = [];
    const traits = randomTraits("Unown", (max) => (calls.push(max), max === 28 ? n : 0));
    assert.equal(traits.form, n);
    seen.add(traits.form);
    assert.ok(calls.includes(28));
  }
  assert.equal(seen.size, 28);
  assert.equal("form" in randomTraits("Pikachu", () => 0), false);
  assert.equal("form" in randomTraits("Wurmple", () => 0), false);
  const wild = creature("Unown", 5);
  assert.ok(Number.isInteger(wild.form) && wild.form >= 0 && wild.form < 28);
  assert.equal("form" in creature("Rattata", 5), false);
});

test("existing saves migrate: Unown without a form become A once, saved forms are kept", () => {
  const old = { id: "old", species: "Unown", level: 8, xp: 0, ivs: { hp: 1, atk: 2, def: 3, spa: 4, spd: 5, spe: 6 }, nature: "Bold", ability: "Levitate", gender: "N" };
  ensureTraits(old, () => 20);
  assert.equal(old.form, 0);
  ensureTraits(old, () => 20);
  assert.equal(old.form, 0);
  const kept = { ...old, form: 13 };
  ensureTraits(kept, () => 3);
  assert.equal(kept.form, 13);
  const broken = { ...old, form: 400 };
  ensureTraits(broken, () => 3);
  assert.equal(broken.form, 0);
  const other = { id: "p", species: "Pikachu", level: 5 };
  ensureTraits(other, () => 3);
  assert.equal("form" in other, false);
});

test("guest saves keep every form through load, wild battle, capture, party and storage changes", () => {
  const s = store();
  const client = createGuestClient(s);
  client.start("Bulbasaur");
  client.api("expedition", { region: "forest" });
  const data = JSON.parse(s.getItem(GUEST_KEY));
  // A save from before forms existed, a stored Unown with a form, and a wild Unown that forces its battle to be rebuilt.
  const legacy = { ...unown(0, { id: "legacy" }) };
  delete legacy.form;
  data.player.party.push(legacy, unown(7, { id: "stored" }));
  data.player.encounter = { ...unown(11, { id: "wild-unown", area: "forest" }) };
  data.battle.state = {};
  s.setItem(GUEST_KEY, JSON.stringify(data));
  const me = createGuestClient(s).api("me");
  assert.equal(me.party.find((c) => c.id === "legacy").form, 0);
  assert.equal(me.party.find((c) => c.id === "stored").form, 7);
  // Encounter: the battle shows the wild Unown's letter, and the simulator treats it as that form.
  const battle = client.api("battle");
  assert.equal(battle.opponent.species, "Unown");
  assert.equal(battle.opponent.form, 11);
  assert.equal(battle.self.form, undefined);
  const saved = JSON.parse(s.getItem(GUEST_KEY));
  assert.equal(saved.player.encounter.form, 11);
  // Capture (retry the throw until it holds).
  saved.player.balls = 999;
  s.setItem(GUEST_KEY, JSON.stringify(saved));
  let caught;
  for (let i = 0; i < 200 && !caught; i++) {
    try {
      const r = client.api("catch", { ball: "basic" });
      if (r.caught) caught = r;
      else if (r.battle?.ended) break;
    } catch {
      break;
    }
  }
  assert.ok(caught, "the wild Unown is caught");
  const after = client.api("me");
  const owned = after.party.find((c) => c.id === "wild-unown");
  assert.ok(owned);
  assert.equal(owned.species, "Unown");
  assert.equal(owned.form, 11);
  // Storage: moving it around the party and the boxes keeps the letter.
  const ids = after.teamIds.slice(0, 1);
  const boxed = client.api("party", { ids: [...ids, "wild-unown"] });
  assert.equal(boxed.party.find((c) => c.id === "wild-unown").form, 11);
  client.api("party", { ids });
  assert.equal(createGuestClient(s).api("me").party.find((c) => c.id === "wild-unown").form, 11);
  assert.equal(createGuestClient(s).api("me").party.find((c) => c.id === "stored").form, 7);
});

test("battle views give the species and the form apart, for both simulators", () => {
  for (const B of [Battle, OnlineBattle]) {
    const b = new B({ formatid: "gen4customgame", seed: [1, 2, 3, 4] });
    b.setPlayer("p1", { name: "A", team: [{ species: formSpecies("Unown", 5), name: "Unown", moves: ["hiddenpower"], level: 5 }, { species: "Unown", moves: ["hiddenpower"], level: 5 }] });
    b.setPlayer("p2", { name: "B", team: [{ species: formSpecies("Unown", 27), name: "Unown", moves: ["hiddenpower"], level: 5 }] });
    const view = snapshot(b);
    assert.equal(view.self.species, "Unown");
    assert.equal(view.self.form, 5);
    assert.equal(view.opponent.species, "Unown");
    assert.equal(view.opponent.form, 27);
    assert.deepEqual(view.party.map((m) => [m.species, m.form]), [["Unown", 5], ["Unown", 0]]);
    // The switch-in line names the form as well, which the arena reads to draw the right letter.
    assert.match(b.log.join("\n"), /\|switch\|p1a: Unown\|Unown-F,/);
    assert.match(b.log.join("\n"), /\|switch\|p2a: Unown\|Unown-Question,/);
    b.destroy();
  }
});

test("a traded Unown arrives with its letter", () => {
  const a = { name: "Ash", party: [{ id: "a1", species: "Unown", form: 19, level: 5 }, { id: "a2", species: "Rattata", level: 5 }], teamIds: ["a1", "a2"], boxSlots: [] };
  const b = { name: "Gary", party: [{ id: "b1", species: "Pidgey", level: 5 }, { id: "b2", species: "Rattata", level: 5 }], teamIds: ["b1", "b2"], boxSlots: [] };
  assert.equal(tradeCard(a.party[0]).form, 19);
  const result = executeTrade(a, "a1", b, "b1");
  assert.equal(result.Ash.sent.form, 19);
  assert.equal(result.Gary.received.form, 19);
  assert.equal(b.party.find((c) => c.id === "a1").form, 19);
  assert.equal(b.party.find((c) => c.id === "a1").species, "Unown");
});

test("both sprite styles have front, back, shiny and idle pictures for every form, matching the manifest", () => {
  const gen4 = read("../src/gen4-sprites.json");
  const manifest = read("../public/sprites/manifest-unown-forms.json");
  const bySrc = new Map(manifest.sprites.map((x) => [x.path, x]));
  for (const i of [...UNOWN_FORMS.keys()]) {
    const id = spriteName({ species: "Unown", form: i }).toLowerCase().replace(/[^a-z0-9]/g, "");
    assert.equal(id, i === 0 ? "unown" : `unown${UNOWN_FORMS[i].toLowerCase()}`);
    assert.ok(gen4.ids.includes(id), `${id} has Gen 4 art`);
    for (const folder of ["gen3", "gen3-back", "gen3-shiny", "gen3-back-shiny", "gen4", "gen4-back", "gen4-shiny", "gen4-back-shiny"]) {
      const path = `sprites/${folder}/${id}.png`;
      assert.ok(existsSync(new URL(`../public/${path}`, import.meta.url)), path);
      if (i) assert.equal(createHash("sha256").update(readFileSync(new URL(`../public/${path}`, import.meta.url))).digest("hex"), bySrc.get(path)?.sha256, path);
    }
    for (const folder of ["pet", "pet-shiny"]) assert.ok(existsSync(new URL(`../public/sprites/${folder}/${id}.png`, import.meta.url)), `${folder}/${id}`);
    assert.ok(read("../src/emerald-entry-frames.json")[id], `${id} entry frames`);
    assert.notEqual(read("../src/emerald-battle-coordinates.json").front[id], undefined, `${id} stand offset`);
  }
  assert.equal(manifest.sprites.length, 27 * 10);
  // Every letter is a different picture.
  const hashes = new Set(UNOWN_FORMS.map((_, i) => createHash("sha256").update(readFileSync(new URL(`../public/sprites/gen3/${spriteName({ species: "Unown", form: i }).toLowerCase().replace(/[^a-z0-9]/g, "")}.png`, import.meta.url))).digest("hex")));
  assert.equal(hashes.size, 28);
});

test("sprite lookups follow the form in both styles and fall back to A without one", () => {
  assert.equal(spriteKey(spriteName({ species: "Unown", form: 2 }), { shiny: true, back: true, style: "gen3" }), "gen3-back-shiny/unownc");
  assert.equal(spriteKey(spriteName({ species: "Unown", form: 27 }), { style: "gen4" }), "gen4/unownquestion");
  assert.equal(spriteKey(spriteName({ species: "Unown" }), { style: "gen4" }), "gen4/unown");
  assert.equal(spriteStyleFor("Unown-Z", "gen4"), "gen4");
  assert.equal(spriteName({ species: "Pikachu", form: 4 }), "Pikachu");
});
