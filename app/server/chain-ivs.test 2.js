import test from "node:test";
import assert from "node:assert/strict";
import { applyChainIVs, chainPerfectIVs } from "../shared/trainer-actions.js";

const mon = (species = "Pikachu") => ({ species, ivs: { hp: 3, atk: 4, def: 5, spa: 6, spd: 7, spe: 8 } });
const rnd = (n) => Math.floor(Math.random() * n);
const perfect = (m) => Object.values(m.ivs).filter((v) => v === 31).length;

test("a shiny-hunt chain guarantees perfect IVs at 20, 30, 40 and 100", () => {
  assert.deepEqual([0, 19, 20, 29, 30, 39, 40, 99, 100, 250].map(chainPerfectIVs), [0, 0, 1, 1, 2, 2, 3, 3, 5, 5]);
  for (const [count, expected] of [[19, 0], [20, 1], [30, 2], [40, 3], [100, 5]]) {
    const p = { huntTarget: "Pikachu", huntChain: { species: "Pikachu", count } };
    const m = applyChainIVs(p, mon(), rnd);
    assert.equal(perfect(m), expected, `chain ${count}`);
  }
  // A different species, or no hunt, gets nothing.
  assert.equal(perfect(applyChainIVs({ huntTarget: "Pikachu", huntChain: { species: "Pikachu", count: 100 } }, mon("Rattata"), rnd)), 0);
  assert.equal(perfect(applyChainIVs({}, mon(), rnd)), 0);
});
