import test from "node:test";
import assert from "node:assert/strict";
import { acquisitionTime, isNewPokemon, NEW_POKEMON_MS } from "../shared/recent-pokemon.js";
import { stampRegion } from "../shared/caught-region.js";
const now = 1800000000000;
test("new means individual acquisition within rolling 24 hours", () => {
  assert.equal(isNewPokemon({id:"a",acquiredAt:now-1},null,now),true);
  assert.equal(isNewPokemon({id:"a",acquiredAt:now-NEW_POKEMON_MS},null,now),false);
  assert.equal(isNewPokemon({id:"a",acquiredAt:now+1},null,now),false);
  assert.equal(isNewPokemon({id:"a"},null,now),false);
});
test("historic catch, hatch, trade and gifts are resolved by exact ID", () => {
  const p={trainerLegacy:{memories:{a:[{kind:"catch",monId:"a",date:now-1000},{kind:"evolution",monId:"a",date:now}]}},gifts:{one:{pokemonId:"b",receivedAt:now-2000}}};
  assert.equal(acquisitionTime({id:"a"},p),now-1000);
  assert.equal(acquisitionTime({id:"b"},p),now-2000);
  assert.equal(acquisitionTime({id:"c",hatchedAt:now-3000,tradedAt:now-2000},p),now-2000);
  assert.equal(acquisitionTime({id:"c",hatchedAt:now-3000,tradedAt:now-2000,acquiredAt:now-1000},p),now-1000);
  assert.equal(acquisitionTime({id:"unknown"},p),null);
});
test("idle and existing-region acquisitions are stamped", () => {
  const c={id:"a",region:"johto"};
  stampRegion({momentClock:now},c);
  assert.equal(c.acquiredAt,now);
  assert.equal(c.region,"johto");
});
