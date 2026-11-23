import { useEffect, useState } from "react";
// Green dots on the My Pokémon tabs: Collection when Pokémon have joined since you last opened it, Pokédex when new
// entries have been registered since you last opened it. What you have looked at is remembered on this device. A trainer's
// first visit just records what already exists, so nobody starts with a dot.
const EVENT = "rivals:my-pokemon-seen";
const keyFor = (p) => `rivals.myPokemonSeen.v1:${p?.guest ? "guest" : "account"}:${p?.trainerId || p?.name || "trainer"}`;
const read = (key) => {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v && Array.isArray(v.mons) && Array.isArray(v.dex) ? v : null;
  } catch {
    return null;
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
  window.dispatchEvent(new Event(EVENT));
};
export const currentMons = (p) => (p?.party || []).map((c) => c.id);
export const currentDex = (p) => [...new Set([...(p?.pokedex?.seen || []), ...(p?.pokedex?.caught || [])])];
// `where` is what the player is looking at now: "collection" (Collection list) or "pokedex"; that part counts as seen.
export function useMyPokemonNewness(p, where) {
  const [, update] = useState(0);
  useEffect(() => {
    const refresh = () => update((n) => n + 1);
    window.addEventListener(EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  const key = keyFor(p);
  const mons = currentMons(p),
    dex = currentDex(p),
    saved = p ? read(key) : null;
  useEffect(() => {
    if (!p) return;
    const stored = read(key);
    if (!stored) return write(key, { mons, dex });
    const next = {
      mons: where === "collection" ? [...new Set([...stored.mons, ...mons])] : stored.mons,
      dex: where === "pokedex" ? [...new Set([...stored.dex, ...dex])] : stored.dex,
    };
    if (next.mons.length !== stored.mons.length || next.dex.length !== stored.dex.length) write(key, next);
  }, [key, where, mons.length, dex.length]);
  const seenMons = new Set(saved?.mons || mons),
    seenDex = new Set(saved?.dex || dex);
  return {
    collection: where !== "collection" && mons.some((id) => !seenMons.has(id)),
    pokedex: where !== "pokedex" && dex.some((id) => !seenDex.has(id)),
  };
}
