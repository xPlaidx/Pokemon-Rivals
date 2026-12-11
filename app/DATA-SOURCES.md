# Game data and reference policy

Pokémon Database (https://pokemondb.net/) is the project's preferred human reference. Always select Generation III and, for version-specific learnsets, Emerald. Its modern default pages are not Gen III defaults. For example, Tackle is 35 power / 95 accuracy in Gen III, and Bulbasaur does not have a hidden ability in that generation.

The site's FAQ (https://pokemondb.net/about) says it generally does not permit reuse of its content and currently provides no database/API. This project does not mirror the site, copy its prose, forum posts, page layouts or image collection, or label its generated catalog as an official Pokémon Database export. Each species includes direct reference and generation-3 learnset links.

## Offline catalog

`shared/data/gen3.json` contains all 151 initial species, Emerald level-up learnsets and evolution requirements, Gen III stats, types, abilities, dimensions, base catch/experience/friendship values, growth rates, 329 related move records, and 309 named Emerald item records (name, price, pocket). This is reference coverage, not implementation of every item effect or evolution action. No ability or move descriptions are copied. Gen III machine/tutor/egg/event availability comes from the simulator's generation-wide data; it does not identify an Emerald-specific acquisition location or unlock these moves.

Emerald facts are extracted from the same pinned pret/pokeemerald revision used by the asset importer: `731ad5bfd6e6f265508d0efcca0ba42f9dcf5881`. Engine facts come from the existing pinned `@pkmn/sim` 0.10.12 Gen III mod. Catalog provenance records source URLs and SHA-256 hashes. Rebuild with:

    npm run data:import -- /path/to/pokeemerald

This requires that pinned checkout and its Git objects; a partial clone may need network access to retrieve the four small source files. No live external data request occurs while playing. Guest data remains local. Existing asset/software rights notices still apply; factual catalog generation grants no Pokémon IP license.

## Pokémon Database audit coverage

Checked on 2026-11-03:

- https://pokemondb.net/pokedex/bulbasaur — base stats, types, dimensions, Overgrow, and Ivysaur at level 16.
- https://pokemondb.net/pokedex/bulbasaur/moves/3 — all 11 Emerald level-up entries, and historical Tackle/Vine Whip values.
- https://pokemondb.net/move/tackle — generation change history confirms 35 power and 95 accuracy in Gen III.

These factual checks are encoded in `server/game-data.test.js`. This is a selected audit, not a claim that all species, moves or items have been checked against Pokémon Database. Unverified records retain their actual upstream provenance. A discrepancy should be recorded and checked against the generation/version history and cartridge rules before changing either the catalog or the engine. Never silently replace Gen III mechanics with modern page defaults.

## Runtime behavior

Both registered and local guest battles now choose the last four distinct Emerald level-up moves available at the Pokémon's level, capped at 100. The same selection appears in Pokémon details. This replaces the previous small preset list. A future move-management flow can allow explicit choices and persist learned moves; this update does not implement that flow or retroactively preserve earlier evolution-stage moves.

Evolution requirements, the full Emerald level-up list and species reference links are visible in Pokémon details. Evolution actions, machine/tutor teaching and full bag/item-effect gameplay remain future work. Catch odds, shiny hunting, ticket refresh and XP-per-level are Rivals gameplay rules, distinct from cartridge reference values; they are not silently changed by importing a reference catalog.

## Kanto expedition encounter catalog — November 4, 2026

`shared/data/kanto.json` contains 77 authored Kanto destination groups (25 routes, all 11 cities/towns, and major landmarks), 45 with ordinary encounters, generated from original Red/Blue and Yellow data. It preserves factual species, level, version, map/floor, habitat and within-table slot weights. Red and Blue version branches are parsed separately; Yellow's separate tables and 40/30/20/10-percent Super Rod thresholds are retained as 102/77/51/26 integer weights. Ordinary land/surf slots use the source 51/51/39/25/25/25/13/13/11/3 weights. Old/Good Rod tables are included only for mapped fishing destinations verified by the fishing tables, without inventing grass encounters in towns.

Pinned source revisions:
- https://github.com/pret/pokered/tree/0dbf95cd12f5b1511c62ce69efe283000f780a8f/data/wild
- https://github.com/pret/pokeyellow/tree/b452f2ab07185075140061c5084ab866d5e4a794/data/wild

The catalog records 190 input SHA-256 hashes and exact source URLs. Rebuild with `node scripts/import-kanto.mjs /path/to/pokered /path/to/pokeyellow` checked out at those revisions. No Gen I imagery, ROM or copied guide prose is imported; visuals remain the bundled Emerald assets. The generated JSON works offline.

Rivals chooses uniformly between available version/floor tables for the selected habitat, then draws by the source table's weights. This combined-version/floor selection, available expedition gear, authored destination grouping and difficulty sorting are adaptations, not a complete Gen I overworld/rod-progression emulation. Wild levels remain unscaled, including Cerulean Cave levels above 50. Owned progression, moves, stats and training now support the standard level-100 maximum; equal-level friend rentals remain 50.

The list sorts by the maximum land/interior or surfing encounter level, using original journey order for ties. Fishing-only destinations and destinations without ordinary encounters retain a neighboring journey difficulty position, so access to an Old Rod does not push every city ahead of Route 1. Other habitat ranges are shown when selected and may be tougher. Static legendary/scripted Pokémon, gifts, trades, fossils and trainer battles are excluded from ordinary random pools. Their proposed future handling is documented in design/legendary-and-rare-proposal.md.

## Pokédex, region avatars and battle audio — November 4

The permanent Pokédex uses original Emerald descriptions/categories from src/data/pokemon/pokedex_text.h and pokedex_entries.h at the existing pinned revision. scripts/import-pokedex.py writes shared/data/pokedex.json with input hashes; no PokémonDB prose is copied. The descriptions remain third-party game text. Original region avatars are rendered by scripts/import-region-avatars.mjs; public/emerald/regions/sources.json records sprite/palette inputs and output hashes.

scripts/render-emerald-audio.py renders selected original Emerald MIDI scores with their source voicegroups, PCM samples and programmable waves, using build-only numpy/mido dependencies. public/emerald/audio/battle/manifest.json records source hashes, loop markers and WAV hashes. It is an offline source-based score/instrument rendering, not a cycle-accurate m4a emulator or full move-audio engine. All runtime files are bundled; no external audio streaming or ROM is required.

## Navigation artwork and Dex scale refinements

The current region avatars contain each region's complete starter trio, rendered from pinned Emerald front sprites/palettes. Route-number signs are app navigation graphics. Gym/house facades are cropped from the decoded Emerald Petalburg City map, used as visual shorthand rather than literal Kanto screenshots. Landmark icons use original Emerald item or Pokémon pixels. public/emerald/navigation-art.json audits these assets and all 151 imported footprints; regions/sources.json now describes the current trio artwork, superseding single-species avatars. scripts/import-navigation-art.mjs is the importer. The Dex importer now includes original pokemonScale/trainerScale fields for its size view. Pokémon text/art rights notices remain unchanged.

## Field supplies and held items

The initial inventory uses original Emerald item graphics/palettes decoded by scripts/import-navigation-art.mjs, with all input/output hashes appended to public/emerald/navigation-art.json. Gen III held effects use the pinned simulators rather than modern-generation effect assumptions (notably fixed 30-HP Sitrus and end-of-turn Oran/Sitrus). Rivals find weights, Oak project prices/milestones, manual bag-action integration and Rare Candy progression are custom game rules documented in design/items-and-lab.md. No new scraped PokémonDB facts are implied.


### Expedition scenery and original Rivals app marks (November 4 refinement)

public/emerald/expedition-scenes.json records pinned Emerald map/tileset/palette inputs, per-location crops, region-trio composition and output hashes. As of Nov 15, 2026 the Kanto location scenes are rendered from the real pokefirered maps (pinned ce6406d8…) with scripts/import-kanto-scenes.mjs; the region trio icons keep their Emerald provenance (regionIconsSource). The earlier Emerald vignette script (scripts/import-expedition-scenes.mjs) is kept for reference. Johto (pokeheartgold 6d294730…) and Hoenn (pokeemerald) backend data are documented in REGIONS.md.

Rivals Crest and Rivals Horizon are original geometric app-icon marks authored in scripts/build-custom-icons.mjs. They contain no imported Pokémon image pixels. The five earlier app icons retain their original Emerald sprite/item provenance in public/app-icons/sources.json. All existing Pokémon rights notices remain applicable to game artwork.


## Build 12 progression sources

Species growth groups come from the pinned pret/pokeemerald revision `731ad5bfd6e6f265508d0efcca0ba42f9dcf5881`, under `src/data/pokemon/species_info.h`. The four growth groups used by the original 151 follow `src/data/pokemon/experience_tables.h`. The existing Gen III catalog supplies level thresholds, stone requirements and level-up learnsets. The Linking Cord is a Rivals item and uses an interface glyph. The five stone icons use the original Emerald graphics and palettes recorded in `public/emerald/navigation-art.json`.

## Emerald Decomp fork, November 5, 2026

This section supersedes the historical source policy above for this fork. The original 151 remain the playable roster. The pinned Emerald decompilation supplies species stats, types, abilities, evolution requirements, base EXP yields and growth groups, level-up learnsets, and all 354 move records. TM/HM, tutor, and egg compatibility comes from the Emerald tables. It is catalog data. Teaching moves through those systems would require additional gameplay. Existing source-derived Emerald sprites, palettes, Pokédex entries and audio remain in use.

The Kanto catalog uses FireRed at commit `ce6406d8c2eaf46d543c8a2606de0c3cb1951982`. It imports the original slots, weights, and inclusive level ranges for land, surf, and all three rods. Rivals retains its 77 destination IDs, groups floors where appropriate, and chooses between grouped maps uniformly. Wobbuffet slots in Cerulean Cave are omitted for the 151-species limit and the remaining slots are weighted proportionally. Rock Smash and scripted encounters are outside the existing Kanto expedition methods. The Sevii Islands have no wild encounters, but their trainers are included as one post-game location (`sevii-islands`, `shared/data/sevii-trainers.json`, built by `scripts/build-sevii-trainers.mjs` from the same pinned FireRed revision). An old idle expedition whose method no longer exists settles and returns its unused balls.

Rebuild the generated catalogs from the fork's app directory:

    npm run data:import -- ../../work/pokeemerald
    node scripts/import-kanto.mjs ../../work/pokefirered

Guest, account, and idle capture use the Emerald HP, status, species catch rate, and ball checks to calculate base capture probability, then apply the Rivals shiny and idle modifiers. The existing party EXP awards remain Rivals rewards. The Gen III simulators still execute battle effects. Imported metadata records source values even where the simulator differs, such as Endure priority. Full cartridge battle behavior has not been verified.

## Cartridge battle presentation

`scripts/import-battle-hud.mjs` generates the pinned Emerald single-battle healthboxes, HP/EXP and status tiles, dialogue tilemap, bitmap fonts, sprite coordinates, and front-sprite frame sequences. See `public/emerald/battle/hud/sources.json` and `design/cartridge-parity-audit.md` for provenance and remaining differences. Species gender thresholds now come from Emerald's species table. Existing saved gender values remain in place.


### November 22, 2026 move/capture review

Audited all 354 catalog moves against both pinned Gen III engines, with no elemental-type/category mismatches. Retained type-based categories at user direction. `server/beta-refinements.test.js` independently checks Emerald's integer catch calculation from `Cmd_handleballthrow` for every loaded species, HP/status/ball boundary, and preserved Rivals shiny bonus. Source: pinned `src/battle_script_commands.c` at the Emerald revision above. Specialty-ball contexts now use canonical Pokédex IDs, include Dive, and count completed turns (engine turn minus one). Rivals' existing Surfing/fishing Dive Ball extension, idle catch penalty and other capture balance remain unchanged.


## Custom family EV candy, November 22, 2026

At the user's explicit direction, `src/FamilyCandy.jsx` supplies original code-native SVG artwork: a round cream candy with horizontal bands colored for the selected Pokémon's current one or two types. This is an authorized custom-art exception, not extracted cartridge artwork. Existing type-chip colors supply the bands. Family EV candy uses this artwork in the Pokémon detail button and EV training popup; the original Emerald Rare Candy sprite remains distinct and unchanged.

Sinnoh battle dialogue: `scripts/import-platinum-dialogue.py` builds Platinum's battle text box (message window frame 0, laid out as pokeplatinum's battle_main.c does) and message font (`res/fonts/font_message.png` + widths + charmap) into `public/emerald/battle/hud/sinnoh/` and `src/platinum-battle-font.json`. The Sinnoh message frame uses the original 27-tile, 216 px text width; Rivals adapts the full 256 px frame to the mobile field.

Sinnoh health boxes use the source short/tall sprites, cartridge gauge/status/caught/level tiles, system font and HP digits from pret/pokeplatinum commit `485c400f9d7bad10d906d556ba23e5e46d5b3e5e`. Rebuild with `POKEPLATINUM=/path/to/pokeplatinum node scripts/import-platinum-healthbox-parts.mjs` from app/. Coordinates come from the VRAM transfer tables in `src/battle/healthbox.c`. The four-card layout is adapted to the single mobile display.

Platinum entrances use the source front/back alternate image frames, delay, frame commands and palette variants; rebuild with `scripts/import-platinum-entry.py`. DS affine entrance routines, SPA battle/ball effects, and native DS touch-screen menus are not emulated.

## Gen 1 and Gen 2 Technical Machines

`shared/data/gen12-machines.json` holds the TM01-50 lists of Red/Blue/Yellow and Gold/Silver/Crystal: each machine's move, its real price and the species whose `tmhm` base-stats line includes it. It is generated by `node scripts/import-gen12-machines.mjs /path/to/pokered /path/to/pokecrystal` from pret/pokered (`constants/item_constants.asm`, `data/items/tm_prices.asm`, `data/pokemon/base_stats/*.asm`) and pret/pokecrystal (`constants/item_constants.asm`, `data/items/attributes.asm`, `data/pokemon/base_stats/*.asm`); the pinned revisions and input SHA-256 hashes are in the file's provenance.

The app sells only machines for moves no other TM, HM or tutor here already teaches (30 from Gen 1, 17 from Gen 2; Swift is a TM in both games and is one Kanto item). Items are `tmk` + the Gen 1 number (always open) and `tmj` + the Gen 2 number (Johto). Compatibility is each game's own list, so Gen 1 machines exist only for the 151 original species and Gen 2 machines for the first 251. Rivals' own parts are the research and Trainer-level gating (shared/mart-data.js) and the choice of which TM research batch stocks each move.
