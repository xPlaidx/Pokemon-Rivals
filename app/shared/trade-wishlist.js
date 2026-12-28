import { catalog } from "./game-data.js";

export const TRADE_WISHLIST_LIMIT = 3;
export const isWishlistSpecies = (id) =>
  typeof id === "string" && Object.hasOwn(catalog.pokemon, id);

// Older saves don't have a wishlist. Never send invalid or overflow entries to friends.
export function tradeWishlistOf(p) {
  if (!Array.isArray(p?.tradeWishlist)) return [];
  return [...new Set(p.tradeWishlist.filter(isWishlistSpecies))].slice(0, TRADE_WISHLIST_LIMIT);
}

export function setTradeWishlist(p, ids) {
  if (!Array.isArray(ids) || ids.length > TRADE_WISHLIST_LIMIT)
    throw Error("Choose up to three Pokémon.");
  if (!ids.every(isWishlistSpecies)) throw Error("Choose Pokémon from the Pokédex.");
  if (new Set(ids).size !== ids.length) throw Error("Choose each Pokémon once.");
  p.tradeWishlist = [...ids];
  return p.tradeWishlist;
}
