import { readFileSync } from "node:fs";
import { join } from "node:path";
import { GEMINI_GOALS, makeBuildPrompt, parseBuildReply } from "../shared/ai-build.js";

const MODEL = "gemini-3.8-flash";
const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

export function configureGeminiBuilds(dataDir, env = process.env) {
  let apiKey = env.RIVALS_GEMINI_FREE_TIER_API_KEY?.trim();
  let trainerIds = (env.RIVALS_GEMINI_PILOT_TRAINER_IDS || "").split(",");
  if (!apiKey && !env.RIVALS_GEMINI_PILOT_TRAINER_IDS) {
    try {
      const pilot = JSON.parse(readFileSync(join(dataDir, ".gemini-pilot.json"), "utf8"));
      if (/^AQ[.][A-Za-z0-9_-]{20,}$/.test(pilot.apiKey) && /^[a-f0-9]{24}$/.test(pilot.trainerId)) {
        apiKey = pilot.apiKey;
        trainerIds = [pilot.trainerId];
      }
    } catch {
      // Missing or malformed secrets keep the feature disabled.
    }
  }
  return {
    ask: createGeminiBuilds({ apiKey }),
    pilot: new Set(apiKey ? trainerIds.map(id => id.trim()).filter(Boolean) : []),
  };
}

export function createGeminiBuilds({ apiKey, fetcher = fetch, now = Date.now } = {}) {
  const used = new Map();
  let requests = [];
  const error = (status, message) => ({ status, error: message });
  return async (player, payload) => {
    if (!apiKey) return error(503, "Gemini isn’t set up on this Rivals server yet.");
    const { pokemonId, buildId, goal, consent } = payload || {};
    if (consent !== true || typeof goal !== "string" || !Object.hasOwn(GEMINI_GOALS, goal) || typeof pokemonId !== "string")
      return error(400, "Enter a build goal and allow sharing its context with Gemini.");
    const pokemon = player.party.find(mon => mon.id === pokemonId);
    const build = buildId && player.builds?.find(entry => entry.id === buildId && entry.pokemonId === pokemonId);
    if (!pokemon || (buildId && !build)) return error(404, "That Pokémon or build is no longer available.");
    const at = now();
    const cooldown = used.get(player.name);
    for (const [owner, time] of used) if (time <= at - MINUTE) used.delete(owner);
    requests = requests.filter(time => time > at - DAY);
    if ((cooldown !== undefined && cooldown > at - MINUTE) || requests.length >= 50)
      return error(429, "The Gemini request limit was reached. Try again later.");
    used.set(player.name, at);
    requests.push(at);
    try {
      const response = await fetcher(ENDPOINT, {
        method: "POST",
        redirect: "error",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          contents: [{ parts: [{ text: makeBuildPrompt(player, pokemon, GEMINI_GOALS[goal], build) }] }],
          generationConfig: {
            responseMimeType: "application/json",
            maxOutputTokens: 1200,
            thinkingConfig: { thinkingLevel: "LOW" },
          },
        }),
        signal: AbortSignal.timeout(21_000),
      });
      if (response.status === 429) return error(429, "Gemini’s free quota was reached. Try again later.");
      if (!response.ok) {
        console.warn(`Rivals Gemini: upstream HTTP ${response.status}.`);
        return error(503, "Gemini is unavailable right now. Try again later.");
      }
      const json = await response.json();
      const parts = json.candidates?.[0]?.content?.parts;
      const answer = Array.isArray(parts) ? parts.filter(part => !part.thought).map(part => part.text || "").join("") : "";
      try {
        const { pokemonId: _id, ...suggestion } = parseBuildReply(answer, player, pokemon);
        return { reply: JSON.stringify(suggestion) };
      } catch {
        return error(422, "Gemini didn’t return an available build. Try a different goal later.");
      }
    } catch (cause) {
      if (cause?.name === "TimeoutError" || cause?.name === "AbortError") {
        console.warn("Rivals Gemini: upstream generation timed out.");
        return error(504, "Gemini took too long to answer. Try again in a minute.");
      }
      console.warn("Rivals Gemini: upstream connection or response failed.");
      return error(503, "Gemini is unavailable right now. Try again later.");
    }
  };
}
