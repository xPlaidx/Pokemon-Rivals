import { bump } from "./research-extra.js";
// Pokérus, Emerald's rules (pokeemerald src/pokemon.c; FireRed has it switched off). After a battle a
// random party Pokémon can catch it; it lasts 1-4 days, and after each battle there is a 1 in 3 chance it
// spreads to the party Pokémon next to the infected one. A Pokémon that has had it gains double EVs for
// good, even once it's cured.
//
// Emerald's chance is 3 in 65,536 per battle (about 1 in 21,845). Players battle far less here than on a
// cartridge, so it's 1 in 4,096: still rare, about five times the cartridge rate.
import { logMoment } from "./timeline.js";
export const POKERUS_ODDS = 4096;
const DAY = 24 * 3600 * 1000;
export const hasHadPokerus = (c) => !!c?.pokerus;
export const pokerusActive = (c, now = Date.now()) => !!c?.pokerus && now < c.pokerus.until;
// Call after each battle with the team's ids in party order. Returns the ids newly infected.
export function afterBattlePokerus(p, rand, now = Date.now(), ids = p.teamIds || []) {
  const team = ids.map((id) => p.party.find((c) => c.id === id)).filter(Boolean);
  const caught = [];
  if (team.length && rand(POKERUS_ODDS) === 0) {
    const c = team[rand(team.length)];
    if (!hasHadPokerus(c)) {
      const days = 1 + rand(4);
      c.pokerus = { since: now, until: now + days * DAY };
      caught.push(c.id);
    }
  }
  if (rand(3) === 0)
    for (let i = 0; i < team.length; i++) {
      const c = team[i];
      if (!pokerusActive(c, now)) continue;
      for (const j of [i - 1, i + 1]) {
        const n = team[j];
        if (n && !hasHadPokerus(n)) {
          n.pokerus = { since: now, until: c.pokerus.until };
          caught.push(n.id);
          if (j === i + 1) i++; // as in Emerald, the one it just spread to doesn't spread again this time
        }
      }
    }
  if (caught.length) bump(p, "pokerus", caught.length, now);
  for (const id of caught) logMoment(p, "pokerus", { species: p.party.find((c) => c.id === id)?.species }, now);
  return caught;
}
