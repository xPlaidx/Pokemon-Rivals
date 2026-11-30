import test from "node:test";
import assert from "node:assert/strict";
import { grantSplitUpdate, skipSplitUpdate, retrainEVs, retrainNature, retrainFor, retrainOpen, splitPopupDue, markSplitSeen, RETRAIN_MS } from "../shared/split-update.js";
import { catalog } from "../shared/game-data.js";
import { MOVE_SPLIT } from "../shared/move-split.js";
import { Dex } from "@pkmn/sim";
import "../shared/battle.js";

const NOW = Date.UTC(2026, 10, 24, 12);
const mon = (id, extra = {}) => ({ id, species: "Pikachu", level: 30, xp: 0, nature: "Adamant", evs: { hp: 0, atk: 200, def: 0, spa: 0, spd: 0, spe: 100 }, ivs: {}, ...extra });
const player = () => ({ name: "T", items: {}, party: [mon("a"), mon("b")], teamIds: ["a"] });

test("moves use their Gen 4 category in the game's data and in the battle engine", () => {
  assert.equal(catalog.moves.firepunch.category, "Physical");
  assert.equal(catalog.moves.gust.category, "Special");
  assert.equal(catalog.moves.shadowball.category, "Special");
  const g3 = Dex.mod("gen3");
  for (const [id, category] of Object.entries(MOVE_SPLIT)) assert.equal(g3.moves.get(id).category, category, id);
  assert.ok(Object.keys(MOVE_SPLIT).length >= 40);
});
test("the update gives every Pokémon a two-day retrain, plus a Nature Mint and a Punching Bag, once", () => {
  const p = player();
  assert.equal(grantSplitUpdate(p, NOW), true);
  assert.equal(p.items.naturemint, 1);
  assert.equal(p.items.punchingbag, 1);
  assert.deepEqual(p.party.map((c) => c.retrain), [{ evs: true, nature: true }, { evs: true, nature: true }]);
  assert.equal(p.splitUpdate.until, NOW + RETRAIN_MS);
  assert.equal(splitPopupDue(p, NOW + 1000), true);
  assert.equal(splitPopupDue(p, NOW + RETRAIN_MS + 1), false, "not offered once the retrain window has closed");
  assert.equal(grantSplitUpdate(p, NOW + 1000), false, "only once");
  markSplitSeen(p);
  assert.equal(splitPopupDue(p, NOW + 1000), false);
});
test("new trainers and test accounts are not part of it", () => {
  const fresh = skipSplitUpdate(player(), NOW);
  assert.equal(grantSplitUpdate(fresh, NOW), false);
  assert.equal(retrainOpen(fresh, NOW), false);
  assert.equal(grantSplitUpdate({ ...player(), simulated: true }, NOW), false);
});
test("EVs can be moved around but never added to, and each Pokémon only gets one EV retrain", () => {
  const p = player();
  grantSplitUpdate(p, NOW);
  assert.throws(() => retrainEVs(p, "a", { hp: 0, atk: 0, def: 0, spa: 252, spd: 0, spe: 100 }, NOW + 1000), /same 300/);
  assert.throws(() => retrainEVs(p, "a", { hp: 0, atk: 300, def: 0, spa: 0, spd: 0, spe: 0 }, NOW + 1000), /0 to 252/);
  retrainEVs(p, "a", { hp: 0, atk: 0, def: 0, spa: 200, spd: 0, spe: 100 }, NOW + 1000);
  assert.deepEqual(p.party[0].evs, { hp: 0, atk: 0, def: 0, spa: 200, spd: 0, spe: 100 });
  assert.throws(() => retrainEVs(p, "a", { hp: 0, atk: 200, def: 0, spa: 0, spd: 0, spe: 100 }, NOW + 2000), /already used/);
  assert.equal(retrainFor(p, p.party[0], NOW + 3000).evs, false);
  assert.equal(retrainFor(p, p.party[0], NOW + 3000).nature, true, "the Nature retrain is separate");
  assert.equal(retrainEVs(p, "b", { hp: 100, atk: 100, def: 100, spa: 0, spd: 0, spe: 0 }, NOW + 1000), undefined);
});
test("a free Nature change keeps the original on record and works once", () => {
  const p = player();
  grantSplitUpdate(p, NOW);
  assert.throws(() => retrainNature(p, "a", "Adamant", NOW + 1000), /already has/);
  assert.throws(() => retrainNature(p, "a", "Nope", NOW + 1000), /Choose a Nature/);
  retrainNature(p, "a", "Modest", NOW + 1000);
  assert.equal(p.party[0].nature, "Modest");
  assert.equal(p.party[0].originalNature, "Adamant");
  assert.throws(() => retrainNature(p, "a", "Timid", NOW + 2000), /already used/);
});
test("the retrain ends after two days, and a Pokémon away on an expedition has to come home first", () => {
  const p = player();
  grantSplitUpdate(p, NOW);
  assert.throws(() => retrainNature(p, "a", "Modest", NOW + RETRAIN_MS + 1), /no free retrain/);
  assert.equal(retrainFor(p, p.party[0], NOW + RETRAIN_MS + 1), null);
  p.idleExpedition = { team: [{ id: "b" }] };
  assert.throws(() => retrainNature(p, "b", "Modest", NOW + 1000), /expedition/);
});
