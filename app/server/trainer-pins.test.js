import test from "node:test";
import assert from "node:assert/strict";
import { PINS, MAX_PINS, pinStatus, earnedPinIds } from "../shared/trainer-pins.js";
import { equipCosmetic, equippedCosmetics } from "../shared/cosmetics.js";
import { catalog } from "../shared/game-data.js";
const species = (n) => Object.keys(catalog.pokemon).slice(0, n);

const player = (extra = {}) => ({ name: "T", simulated: false, cosmetics: {}, regionsOpen: [], badges: [], pokedex: { caught: [], shiny: [] }, trainerBattles: { rival: { done: [] } }, ...extra });

test("pins are earned from play: Champion, badges, shinies, Pokédex and the Tower", () => {
  assert.deepEqual(earnedPinIds(player()), []);
  const p = player({
    trainerBattles: { rival: { done: ["champion"] } },
    pokedex: { caught: species(60), shiny: ["a", "b", "c"] },
    tower: { best: 9, symbols: { silver: true } },
  });
  const ids = earnedPinIds(p);
  for (const id of ["champion-kanto", "shiny-1", "dex-50", "tower-7", "tower-silver"]) assert.ok(ids.includes(id), id);
  for (const id of ["champion-johto", "shiny-10", "dex-100", "tower-gold"]) assert.ok(!ids.includes(id), id);
});

test("the pin list shows progress for what is not earned and hides regions that are not open", () => {
  const status = pinStatus(player());
  assert.ok(!status.some((x) => x.id === "champion-hoenn"), "Hoenn pins wait for Hoenn");
  const dex50 = status.find((x) => x.id === "dex-50");
  assert.equal(dex50.earned, false);
  assert.match(dex50.progress, /\/ 50/);
  assert.ok(PINS.every((x) => x.name && x.icon && x.tone && x.group));
});

test("only earned pins can be pinned, at most six, and a lost pin drops off the card", () => {
  const p = player({ trainerBattles: { rival: { done: ["champion"] } }, pokedex: { caught: species(160), shiny: ["a"] } });
  equipCosmetic(p, "pins", ["champion-kanto", "shiny-1"]);
  assert.deepEqual(equippedCosmetics(p).pins, ["champion-kanto", "shiny-1"]);
  assert.throws(() => equipCosmetic(p, "pins", ["champion-johto"]), /not earned/);
  assert.throws(() => equipCosmetic(p, "pins", ["champion-kanto", "champion-kanto"]), /different/);
  const many = player({ simulated: true });
  assert.throws(() => equipCosmetic(many, "pins", PINS.slice(0, MAX_PINS + 1).map((x) => x.id)), /up to/);
  p.trainerBattles.rival.done = [];
  assert.deepEqual(equippedCosmetics(p).pins, ["shiny-1"]);
});
