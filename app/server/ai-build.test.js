import { test } from "node:test";
import assert from "node:assert/strict";
import { makeBuildPrompt, parseBuildReply, aiProvider } from "../src/ai-build.js";
const c = { id:"private-id", species:"Mewtwo", nickname:"private-nickname", moveIds:["psychic"], learnedMoveIds:["recover"] };
const p = { party:[c], items:{}, email:"private-email" };
const valid = { name:"Support", moves:["recover"], item:null };
test("prompt excludes account details and private Pokémon identifiers", () => {
  const prompt = makeBuildPrompt(p, c, "Support for doubles");
  assert.match(prompt,/Mewtwo/);
  assert.match(prompt,/Support for doubles/);
  assert.match(prompt,/Recover \[recover\]/);
  assert.doesNotMatch(prompt,/private-/);
  assert.equal(aiProvider("__proto__"),"chatgpt");
});
test("fenced JSON becomes a fresh build attached to the selected Pokémon only", () => {
  assert.deepEqual(parseBuildReply('\x60\x60\x60json\n'+JSON.stringify(valid)+'\n\x60\x60\x60',p,c),{...valid,pokemonId:c.id,reason:""});
  assert.throws(() => parseBuildReply(JSON.stringify({...valid,id:"victim"}),p,c));
});
test("invalid, duplicate, out-of-pool moves and unavailable items never pass", () => {
  for (const changes of [{moves:[]},{moves:["recover","recover"]},{moves:["splash"]},{item:"leftovers"},{item:undefined}]) {
    assert.throws(() => parseBuildReply(JSON.stringify({...valid,...changes}),p,c));
  }
});
