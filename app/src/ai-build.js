import { catalog, speciesLabel } from "../shared/game-data.js";
import { ITEMS } from "../shared/items.js";
import { BUILD_MOVES, buildMovePool, buildItemOk } from "../shared/builds.js";
import { ownedMoves } from "../shared/pokemon-growth.js";

export const AI_PROVIDERS = Object.freeze({
  chatgpt: { name: "ChatGPT", url: "https://chatgpt.com/" },
  claude: { name: "Claude", url: "https://claude.ai/new" },
});
const KEY = "rivals.ai-build-provider.v1";
export function aiProvider(value) {
  return Object.hasOwn(AI_PROVIDERS, value) ? value : "chatgpt";
}
export function readAIProvider() {
  try { return aiProvider(localStorage.getItem(KEY)); } catch { return "chatgpt"; }
}
export function saveAIProvider(value) {
  try { localStorage.setItem(KEY, aiProvider(value)); } catch {}
}

const itemName = id => ITEMS[id]?.name || "None";
export const buildMoveName = id => catalog.moves[id]?.name || id;
export function makeBuildPrompt(player, pokemon, goal, saved) {
  const moves = buildMovePool(pokemon);
  const items = Object.keys(ITEMS).filter(id => buildItemOk(player, id));
  const current = saved?.moves ?? ownedMoves(pokemon);
  const item = saved ? saved.item : pokemon.heldItem;
  return [
    `Suggest a competitive build for ${speciesLabel(pokemon.species)}${pokemon.form ? ` (form: ${pokemon.form})` : ""} in Pokémon Rivals. Battles are normalized to Lv. 50. Use Gen 4 strategy, but only use the exact IDs from my Rivals lists below.`,
    `Goal: ${goal.trim()}`,
    `Current build: ${current.map(buildMoveName).join(", ") || "None"}; held item: ${itemName(item)}.`,
    `Available moves: ${moves.map(id => `${buildMoveName(id)} [${id}]`).join(", ") || "None"}.`,
    `Available held items: ${items.map(id => `${itemName(id)} [${id}]`).join(", ") || "None"}.`,
    'Return one JSON object only: {"name":"20 characters max","moves":["exact-move-id"],"item":"exact-item-id or null","reason":"Brief explanation"}. Use one to four distinct move IDs and JSON null for no held item. Do not include other fields.',
  ].join("\n");
}

export function parseBuildReply(raw, player, pokemon) {
  if (typeof raw !== "string" || raw.length > 6000) throw Error("Paste just the build JSON (up to 6,000 characters).");
  const body = raw.trim();
  const fenced = body.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  let data;
  try { data = JSON.parse(fenced ? fenced[1] : body); }
  catch { throw Error("Paste the JSON your assistant returned, including the braces."); }
  if (!data || Array.isArray(data) || typeof data !== "object" ||
      Object.keys(data).some(key => !["name", "moves", "item", "reason"].includes(key)) ||
      typeof data.name !== "string" || (data.reason !== undefined && typeof data.reason !== "string") ||
      !(data.item === null || typeof data.item === "string") || !Array.isArray(data.moves) ||
      !data.moves.length || data.moves.length > BUILD_MOVES || data.moves.some(id => typeof id !== "string") ||
      new Set(data.moves).size !== data.moves.length) {
    throw Error("That reply needs a name, one to four distinct moves, and a held item or null.");
  }
  const name = data.name.replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 20);
  if (!name) throw Error("Give the build a name in the reply.");
  const pool = new Set(buildMovePool(pokemon));
  const unavailable = data.moves.filter(id => !pool.has(id));
  if (unavailable.length) throw Error(`These moves aren’t available for this Pokémon: ${unavailable.map(buildMoveName).join(", ")}.`);
  if (data.item !== null && !buildItemOk(player, data.item)) throw Error("That held item isn’t available for your builds.");
  return { pokemonId: pokemon.id, name, moves: [...data.moves], item: data.item, reason: data.reason?.slice(0, 350) || "" };
}
