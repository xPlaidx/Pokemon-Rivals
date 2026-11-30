# Pokémon Emerald artwork sources

All game imagery in this build is imported from **Pokémon Emerald** through the pret/pokeemerald source reconstruction repository. Navigation/action icons and the modern UI are custom code. No generated scenery, hand-drawn substitute creatures, or other-game sprite set is used.

Pinned source revision: `731ad5bfd6e6f265508d0efcca0ba42f9dcf5881`

Repository: https://github.com/pret/pokeemerald

## Imported assets

- Original front/back Pokémon images with the original normal/shiny palettes, covering the initial 151 species. The 64×64 source frame is placed on a transparent 96×96 display canvas; character pixels are not redrawn or recolored beyond applying the source game's palette.
- Emerald Brendan front portrait and overworld walking frame.
- Emerald Eon Ticket, Poké Ball, Great Ball, Rare Candy and related item icons.
- Petalburg Woods, Route 102, Route 109 and Granite Cave layouts, decoded from Emerald's map/metatile data, tile graphics and palettes. The original initial frames for animated water, shoreline and flower tiles are used. Expedition names are game progression labels; the source maps remain Emerald maps.
- Emerald tall-grass battle background, decoded from its original tile graphics, tilemap and palette. Viewport cropping and nearest-neighbor scaling happen at display time.

`public/emerald/sources.json` records source paths, pinned source URLs, input hashes and output hashes. `public/sprites/manifest.json` records each Pokémon sprite and palette. `scripts/import-emerald.mjs` is the reproducible asset importer; pass the path to an Emerald source checkout to regenerate the bundled files.

These images are third-party Pokémon artwork, **not original project art and not licensed under the code dependencies' MIT licenses**. Pokémon and related artwork belong to their respective rights holders, including Nintendo, Creatures Inc. and GAME FREAK inc. Source availability is not a grant of IP rights. No affiliation or endorsement is claimed. No ROM is bundled.

Private sideloading is a distribution choice, not an IP license. Pokémon materials policy: https://support.pokemon.com/hc/en-us/articles/360000634094-Can-I-use-Pok%C3%A9mon-images-or-materials.

Battle media update: `scripts/import-battle-media.mjs` imports the 151 original Emerald PCM Pokémon cry samples and nine original battle-effect sheets from the same pinned pret/pokeemerald revision. `public/emerald/battle-media.json` records source URLs and input/output hashes. Cry WAVs are copied byte-for-byte; effect PNGs retain original embedded palettes with palette index zero made transparent. Audio and images remain third-party Pokémon material; these imports grant no Pokémon license. The app sequences these assets in its own presentation layer and does not emulate the full Emerald cartridge animation scripts, audio mixing, battle music or complete move sound-effect sequences.

November 4 Trainer/Dex/audio update supersedes the earlier absence of battle music: selected Emerald battle scores/effects are now rendered from the same pinned original MIDI, voicegroup, waveform and PCM sources. They remain third-party Pokémon music/audio and grant no IP license. See public/emerald/audio/battle/manifest.json for source/output hashes and design/trainer-pokedex-audio.md for rendering limits. The Pokédex descriptions/categories are original Emerald game text. Original Emerald Charizard/Typhlosion/Swampert region avatars retain source palette/pixel provenance in public/emerald/regions/sources.json. No new art/audio is presented as project-owned Pokémon material.

The iPhone UI refinement adds original Emerald starter trios, item/landmark icons, gym/house facade crops and all 151 footprints. These remain third-party Pokémon pixels/palettes, with provenance in public/emerald/navigation-art.json and the associated region/map source records. Route-number signs are interface navigation graphics. Facades are Emerald visual shorthand, not representations imported from a Kanto cartridge. The original rights notices continue to apply.

The supplies update adds original Emerald Potion/Super Potion/Full Heal/X Attack, Oran/Sitrus/Lum Berry, Charcoal/Mystic Water/Miracle Seed/Leftovers/Rare Candy/Ultra Ball inventory icons. Shared graphics use their original item-specific palettes. scripts/import-navigation-art.mjs and public/emerald/navigation-art.json preserve source/output hashes. These remain third-party Pokémon assets under the notices above.

## Region-card exception, November 4, 2026

The user authorized authentic region-specific card backgrounds. Kanto uses FireRed's original Viridian Forest preview (cropped to remove its UI border); Johto uses Crystal's original Johto Pokégear map with source tiles, tilemap and palettes; Hoenn retains Emerald Petalburg City. `public/regions/provenance.json` records source commits, URLs and input/output hashes. Regenerate with `node scripts/import-region-backgrounds.mjs`; pinned input checkouts are preserved in development/work. These third-party Pokémon assets do not grant Pokémon rights. Other location scenes and battle effects remain Emerald.

Battle effects now include original Small Ember, Water Impact/Droplet, Seed, Orbs, Spore, Noise Line, Electricity and Spark 2 pixels. Vine Whip uses original Slam Hit pixels with the original Whip Hit palette. `public/emerald/battle-media.json` retains provenance, including the alternate palette hash. The reconstructed movement/timing renderer references the pinned Emerald battle scripts and AnimCmd frame tables; it does not interpret every cartridge task or reproduce all move scripts exactly.

## Latest presentation additions

Independent starter sprites on region cards are original Emerald pixels, regenerated with scripts/import-expedition-scenes.mjs and recorded in expedition-scenes.json. Original Emerald gold_stars pixels use the source 16x16 big-star and 8x8 small-star frames for shiny entry effects, recorded in battle-media.json. The foreground Poké-Pet crops the existing original normal/shiny sprite at its source frame. The ball presentation reconstructs motion using the original item sprite; it is not a complete cartridge animation interpreter. Species gender data is the pinned installed Gen III simulator's distribution, matching the battle engine, with provenance in shared/data/genders.json.

Professor Oak’s Lab portrait uses the original FireRed Fame Checker sprite at commit `ce6406d8c2eaf46d543c8a2606de0c3cb1951982`, `graphics/fame_checker/prof_oak.png`, with its background palette color made transparent.

## Unown forms

All 28 Unown forms (A to Z, ! and ?) have their own pictures in both art sets. Gen 1-3 style pictures (front, back, shiny, and the idle/entry animation sheets) are original Emerald pixels from `graphics/pokemon/unown/<form>/` at the pinned pret/pokeemerald revision, rendered with Emerald's shared Unown normal/shiny palettes exactly like the other species. Gen 4 style pictures are original Platinum pixels from pret/pokeplatinum `res/pokemon/unown/forms/<form>/` with Platinum's Unown palettes. Form A keeps the pictures imported earlier. `scripts/import-unown-forms.py` regenerates them and `public/sprites/manifest-unown-forms.json` records each picture's source path, palette and hash. These remain third-party Pokémon artwork and grant no Pokémon rights; the pokeplatinum repository has no licence file (see the Gen 4 note above), so the same private-sideloading caveat applies.

## Gen 4 alternate forms and female pictures

Rotom's five appliances, Giratina Origin, Shaymin Sky, Arceus' 16 types, the Sandy and Trash cloaks of Burmy and Wormadam, Cherrim Sunshine and the East Sea Shellos and Gastrodon use their own original Platinum pictures from pret/pokeplatinum `res/pokemon/<species>/forms/<form>/` (front, back, shiny and shiny back) with each form's Platinum palette. Species whose female Platinum picture differs from the male one (`res/pokemon/<species>/female_{front,back}.png`) also have a `<id>female` picture, used only in the Gen 4 art set. `scripts/import-form-sprites.py` regenerates them and `public/sprites/manifest-forms.json` records each picture's source path, palette and hash. Form data (stats, types, abilities, learnsets) comes from the same repository's per-form `data.json` files through `scripts/import-platinum-forms.mjs`. These remain third-party Pokémon artwork and grant no Pokémon rights; the pokeplatinum repository has no licence file (see the Gen 4 note above), so the same private-sideloading caveat applies.
