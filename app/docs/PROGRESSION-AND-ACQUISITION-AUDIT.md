# Progression and acquisition audit

November 20, 2026. Implemented locally, unreleased. Published version remains 1.0.13 (213). No IPA, version bump, GitHub update, OTA or backend deployment was performed. This work follows the unreleased Gym gauntlet implementation in [GYM-GAUNTLET.md](GYM-GAUNTLET.md).

## Scope and assumptions

The clarification questions remain unanswered. Implementation uses these defaults pending clarification:

- FireRed/LeafGreen Kanto, HeartGold/SoulSilver Johto and Emerald Hoenn are the existing regional source baselines.
- Availability means each regional Pokédex and its starters are obtainable through the shared collection and unlocked regions. It does not mean every National species is native to each individual region.
- Event-only gaps receive explicitly labeled Rivals research paths. No event Pokémon were added to ordinary wild pools.
- Travel reflects the earliest represented cartridge connections and HM badge requirements, including optional Gym skips. Rivals still groups locations/floors and abstracts NPC, key-item and story events.

This is an audit of the game's represented areas and acquisition paths, not a complete cartridge story engine. Rods retain the existing Trainer Level 5/15/30 rules. Kanto runtime pools retain the existing version-exclusive merge; source-table equality does not imply identical cartridge runtime probabilities.

## Implemented changes

### Travel and Diglett’s Cave

All 192 represented locations now have explicit progression rules rather than deriving access from their display order: 53 Kanto, 63 Johto and 76 Hoenn. Named regional badges and Champion status are enforced by shared Guest/account rules.

Diglett’s Cave, Route 11 and S.S. Anne open after Boulder, before Vermilion Gym. The Cerulean/Bill story is represented by this journey gate. Cascade/Cut opens the represented route toward Celadon, Fuchsia and Saffron without requiring optional Surge, Erika or Sabrina victories. Surf uses Soul, Fog or Balance in the appropriate region, and foreign-region badges cannot substitute. Cerulean Cave requires Kanto Champion status; Celio/National Dex story flags remain abstracted.

Johto includes early Dark Cave/Route 46, National Park before Whitney, and Cianwood/Jasmine branches after Fog. Hoenn permits optional Brawly/Winona skips while enforcing Stone/Dynamo/Heat, Balance, Mind and Rain where required. Origin/Sky Pillar can open before Juan. Grouped-location exceptions, Bell Tower/Whirl Islands, Mt. Silver and postgame policies are recorded per location in the [area matrix](AREA-PROGRESSION-MATRIX.md).

Import/build scripts preserve the explicit rules when data is regenerated. Unlock notifications compare the actual before/after player state.

### S.S. Anne

Added all 16 standard FireRed ship trainers alongside the existing rival fight. The importer now enumerates cabin/deck maps, rather than using only the encounter-bearing exterior map and the ordinary route roster cap. Opponent data elsewhere was preserved.

Standard roster: Sailors Phillip, Leonard, Trevor, Edmond, Huey, Duncan and Dylan; Youngster Tyler; Gentlemen Brooks, Lamar, Thomas and Arthur; Lasses Ann and Dawn; Fishermen Barny and Dale. These remain normal trainer battles, independent of the Gym gauntlet.

### Encounters, starters and coverage

Compared 1,103 source encounter tables/time variants: Kanto 271, Johto 525 and Hoenn 307. Final result: zero differences in the audited raw source tables. Removed a retired synthetic Safari-exclusive relocation to Route 15 and restored the original FireRed/LeafGreen Safari placement. The importer retains this correction.

| Coverage target | Obtainable | Missing |
| --- | ---: | ---: |
| Kanto Pokédex | 151 / 151 | 0 |
| Johto Pokédex | 251 / 251 | 0 |
| Hoenn regional Pokédex | 202 / 202 | 0 |
| National Pokédex after all regions | 386 / 386 | 0 |

These are eventual cumulative paths, including eligible reward eggs, gifts, evolutions, regional research and access to earlier regions. They do not claim all species are available immediately on entering a region. Existing Kanto enhancements make 170 National species eventually reachable before Johto; no additional generation bypass was introduced. Each regional starter trio appears in eligible generation-gated reward egg pools, rather than invented wild locations. Full species-by-species paths are in [REGIONAL-AVAILABILITY.md](REGIONAL-AVAILABILITY.md).

### Eevee

Celadon City offers a once-per-save level 25 Eevee gift, matching the original rooftop gift level. Eevee has no ordinary wild slot; its existing egg acquisition path remains. Receiving the gift costs no tickets, preserves active party membership and adds the Pokémon to the collection. The shared operation updates Dex/timeline/reward presentation without granting wild catch, research or chain credit.

Guest and account routes validate the fixed gift ID, travel access, existing claim and battle/run locks. Forged species/level fields cannot alter the reward. Repeated claims are rejected without generating another Pokémon or spending resources. The location shows Received after claiming.

### Trainer ID

The Upcoming unlocks section reads the actual approach and regional rules: rod Trainer Levels, regional Surf badge, Johto Whirlpool, Hoenn Rock Smash/Dive and the next region’s Champion/partner requirements. It shows locked entries only and does not mutate progression. The location Approach menu retains its existing hidden-locked-choice behavior.

### Regional Legendary tab

The live Legendary quest list now includes Johto as soon as Johto opens, and Hoenn as soon as Hoenn opens. Visibility is separate from challenge readiness: discovery, research, badge, Champion, permit and ticket requirements still apply. The old disconnected Johto preview exports now use the live definitions.

There are 21 investigations with all regions open: Kanto 5, Johto 6 and Hoenn 10. Johto includes Raikou, Entei, Suicune, Lugia, Ho-Oh and Celebi; Hoenn includes the existing eight plus Jirachi and Deoxys. First-capture restrictions and retry rules remain enforced. Badge counts are regional, and challenges also validate actual area access.

Rivals adaptations are explicit: beasts use fixed research locations instead of roaming; Suicune uses a Cianwood sighting rather than HGSS Route 25 capture; both tower birds require eight Johto badges. Celebi uses a post-Champion Ilex research path based on Crystal’s event. Jirachi level 30 at Meteor Falls is a custom post-Champion Rivals path, not an Emerald wild encounter. Deoxys level 30 at Mossdeep substitutes research for Emerald’s Birth Island event journey. Event-only cards are labeled Rivals event research. Source provenance remains in data, without implementation labels on gift cards.

## Validation and evidence

- Full engine/API regression: 569 tests passed, zero failures. Includes shared/Guest/account travel and gift authority, all eight added legendary captures through real Guest battles, once-only capture rules, starter pools and existing Gym runs.
- Final production browser: four tests passed for Trainer ID, Eevee claim/reward/persistence, 16 ship trainers plus rival, immediate regional Legendary visibility and the Gym gauntlet. Guest browser checks made zero game API requests. Portrait/landscape overflow checks passed. Final screenshot review corrected adjoining Legendary labels before the last build.
- Final local web build and Capacitor sync passed. Existing bundle-size advisory remains.
- Final iPhone 18 Pro Simulator build/install/launch passed. All 3,870 production web files match the Simulator bundle byte-for-byte; two additional Capacitor-generated Cordova files match the synced native assets. Screenshot verifies native launch only. Native feature gameplay and physical-device gameplay are unverified.
- Source manifest, patch, source audit, bundle verification and logs are in [work/progression-audit-20261120](../work/progression-audit-20261120/). Screenshots use `screenshots/progression-*`. Originals are preserved in the evidence folder’s `before/` tree when saving to the canonical project.

Online accounts need these matching backend source changes when deployment is authorized. No backend has been deployed or restarted.

## Primary references

Pinned source files and hashes are also recorded in `audit.json` and the imported data.

- [FireRed/LeafGreen wild encounters](https://github.com/pret/pokefirered/blob/ce6406d8c2eaf46d543c8a2606de0c3cb1951982/src/data/wild_encounters.json), [Route 11](https://github.com/pret/pokefirered/blob/ce6406d8c2eaf46d543c8a2606de0c3cb1951982/data/maps/Route11/map.json), [Celadon Eevee script](https://github.com/pret/pokefirered/blob/ce6406d8c2eaf46d543c8a2606de0c3cb1951982/data/maps/CeladonCity_Condominiums_RoofRoom/scripts.inc).
- [HeartGold/SoulSilver source](https://github.com/pret/pokeheartgold/tree/6d2947303134256e90144b6aaedc5c3cf6a593d2), including encounter tables, roamer logic and static encounter scripts.
- [Emerald wild encounters](https://github.com/pret/pokeemerald/blob/731ad5bfd6e6f265508d0efcca0ba42f9dcf5881/src/data/wild_encounters.json), [Birth Island Deoxys](https://github.com/pret/pokeemerald/blob/731ad5bfd6e6f265508d0efcca0ba42f9dcf5881/data/maps/BirthIsland_Exterior/scripts.inc).
- [Crystal Ilex Forest event](https://github.com/pret/pokecrystal/blob/3c813b0b4d82b39bf62185aceffb76fd6026c70b/maps/IlexForest.asm).
