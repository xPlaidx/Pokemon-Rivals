import { test } from "node:test";
import assert from "node:assert/strict";
import { createGeminiBuilds } from "./gemini-builds.js";

const pokemon = { id: "private-mon-id", species: "Mewtwo", nickname: "private-nickname", moveIds: ["psychic"], learnedMoveIds: ["recover"] };
const player = { name: "private-trainer", party: [pokemon], email: "private-email", items: {}, builds: [] };
const payload = { pokemonId: pokemon.id, goal: "doubles", consent: true };
const valid = { name: "Support", moves: ["recover"], item: null };
const answer = suggestion => Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(suggestion) }] } }] });

test("requires configuration, explicit consent, ownership and preset goal before calling Gemini", async () => {
  const fetcher = () => assert.fail("must not fetch");
  assert.equal((await createGeminiBuilds({ fetcher })(player, payload)).status, 503);
  const ask = createGeminiBuilds({ apiKey: "mock", fetcher });
  for (const changes of [{ consent: false }, { goal: "freeform personal details" }, { goal: "__proto__" }])
    assert.equal((await ask(player, { ...payload, ...changes })).status, 400);
  for (const changes of [{ pokemonId: "unknown" }, { buildId: "unknown" }])
    assert.equal((await ask(player, { ...payload, ...changes })).status, 404);
});

test("sends a bounded build prompt, validates response, and leaves the player's build unchanged", async () => {
  const ask = createGeminiBuilds({ apiKey: "mock", fetcher: async (url, request) => {
    assert.equal(url, "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent");
    const body = JSON.parse(request.body);
    assert.equal(request.headers["x-goog-api-key"], "mock");
    assert.match(body.contents[0].parts[0].text, /Level 50 doubles/);
    assert.doesNotMatch(request.body, /private-/);
    assert.equal(body.tools, undefined);
    assert.deepEqual(body.generationConfig, { responseMimeType: "application/json", maxOutputTokens: 256 });
    assert.equal(request.redirect, "error");
    return answer(valid);
  } });
  assert.deepEqual(JSON.parse((await ask(player, payload)).reply), { ...valid, reason: "" });
  assert.deepEqual(player.builds, []);
  assert.equal((await ask(player, payload)).status, 429);
});

test("quota errors never retry or fall back and unavailable moves are rejected", async () => {
  let calls = 0;
  const ask = createGeminiBuilds({ apiKey: "mock", fetcher: async () => {
    calls++;
    return calls === 1 ? new Response(null, { status: 429 }) : answer({ ...valid, moves: ["splash"] });
  } });
  assert.equal((await ask(player, payload)).status, 429);
  assert.equal(calls, 1);
  assert.equal((await ask({ ...player, name: "another" }, payload)).status, 422);
  assert.equal(calls, 2);
});

test("generation timeout is reported as a timeout without an automatic retry", async () => {
  let calls = 0;
  const ask = createGeminiBuilds({ apiKey: "mock", fetcher: async () => {
    calls++;
    throw new DOMException("synthetic timeout", "TimeoutError");
  } });
  assert.equal((await ask(player, payload)).status, 504);
  assert.equal(calls, 1);
});
