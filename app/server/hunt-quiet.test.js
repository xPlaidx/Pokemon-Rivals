import { test } from "node:test";
import assert from "node:assert/strict";
import { suppressCatch, huntOffer } from "../src/hunt-quiet.js";

const hunting = (chain, extra = {}) => ({
  huntTarget: "Rattata",
  expeditionLocation: "route-1",
  huntChain: { species: "Rattata", count: chain },
  ...extra,
});
const rattata = { species: "Rattata", level: 3 };

test("the offer comes after three catches in a row of the tracked Pokémon, once per target and place", () => {
  assert.equal(huntOffer(null, rattata, hunting(2)), null, "not yet");
  const offer = huntOffer(null, rattata, hunting(3));
  assert.deepEqual({ target: offer.target, area: offer.area }, { target: "Rattata", area: "route-1" });
  assert.equal(huntOffer(null, rattata, hunting(5), new Set([offer.key])), null, "declined for this hunt");
  assert.notEqual(huntOffer(null, rattata, hunting(5, { expeditionLocation: "route-2" }), new Set([offer.key])), null, "a new place asks again");
  assert.equal(huntOffer(null, { species: "Pidgey", level: 3 }, hunting(5)), null, "only the tracked species");
  assert.equal(huntOffer(null, { ...rattata, shiny: true }, hunting(5)), null, "never on a shiny");
  assert.equal(huntOffer({ target: "Rattata", area: "route-1" }, rattata, hunting(5)), null, "already quiet");
});

test("quiet mode skips non-shiny catches only while the target and place stay the same", () => {
  const quiet = { target: "Rattata", area: "route-1" };
  assert.equal(suppressCatch(quiet, rattata, hunting(4)), true);
  assert.equal(suppressCatch(quiet, { species: "Pidgey" }, hunting(4)), true, "any non-shiny catch while hunting here");
  assert.equal(suppressCatch(quiet, { ...rattata, shiny: true }, hunting(4)), false, "a shiny always gets the full screen");
  assert.equal(suppressCatch(quiet, rattata, hunting(4, { expeditionLocation: "route-2" })), false, "moved location");
  assert.equal(suppressCatch(quiet, rattata, hunting(4, { huntTarget: null })), false, "stopped tracking");
  assert.equal(suppressCatch(null, rattata, hunting(4)), false);
});
