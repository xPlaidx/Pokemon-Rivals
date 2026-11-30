# Regions backend (Kanto live; Johto and Hoenn locked)

Source decomps (shallow clones in `work/decomps/`, excluded from GitHub sync):

| Region | Game | Repo | Pinned commit |
| --- | --- | --- | --- |
| Kanto | FireRed/LeafGreen | https://github.com/pret/pokefirered | `ce6406d8c2eaf46d543c8a2606de0c3cb1951982` |
| Johto | HeartGold/SoulSilver | https://github.com/ctrl-cheeb-del/pokeheartgold | `6d2947303134256e90144b6aaedc5c3cf6a593d2` |
| Hoenn | Emerald | https://github.com/pret/pokeemerald | `731ad5bfd6e6f265508d0efcca0ba42f9dcf5881` |

## Files

- `shared/data/regions.json` — registry; `available` is the only switch that opens a region.
- `shared/data/kanto.json` / `johto.json` / `hoenn.json` — destinations (`areas`: ordered, with `badges`, encounter `tables`). Johto/Hoenn also hold `gyms`, `gymTrainers`, `eliteFour`, `champion`, `rival` and `rosterNeeds`. Kanto's trainers stay in `trainers.json`.
- `shared/regions.js` — query API for all regions (kept out of the app bundle while locked). `shared/expeditions.js` still serves only live Kanto and refuses locked regions.
- Importers: `scripts/import-kanto.mjs`, `import-johto.mjs`, `import-hoenn.mjs`; scenes: `scripts/import-kanto-scenes.mjs`. Each records source file hashes.

## Data notes

- Area ids: Kanto keeps its original ids (`route-1`); Johto/Hoenn are prefixed (`johto-route-29`, `hoenn-route-101`) except Gyms (`violet-gym`, `rustboro-gym`).
- Johto tables carry `version` (`heartgold`, plus `soulsilver` only where it differs) and `time` (`any`, `morning`, `day`, `night`, or `morning+day`). Slot weights are the standard cartridge slot rates (land 20/20/10/10/10/10/5/5/4/4/1/1, surf 60/30/5/4/1, rods 40/40/15/4/1, Rock Smash 90/10); they are not stored in the decomp JSON. Not imported as areas: swarms (they run as daily swarms, see shared/swarms.js), Hoenn/Sinnoh sound radio slots, night-only fishing swaps, Safari Zone area customisation.
- Johto's postgame Kanto (HGSS levels) is under `johto.json` areas with `subregion: "kanto"`; live Kanto still uses FireRed.
- New method `rock-smash` exists in `METHOD_NAMES` for the locked regions.

## To unlock a region

1. `unlockReadiness(id).speciesMissingFromRoster` must be empty: extend `gen3.json` (species, moves, abilities, items), sprites, cries, Pokédex.
2. Region picker + destination list for the region in `ExpeditionRegions.jsx`; scenes for its areas (`import-<region>-scenes`); badge art.
3. Gym/E4 progression for the region (trainers are already imported), the Next-card region tracking (`p.trackedRegion`), time-of-day selection for Johto.
4. Flip `available` in `regions.json`; update tests that pin the locked state.
