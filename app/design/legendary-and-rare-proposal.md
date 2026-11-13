> Research quests are implemented in build 4. The exact shipped rules are in [research-quests-implemented.md](research-quests-implemented.md); this earlier proposal is historical and may include unimplemented rare-Pokémon ideas.

# Legendary and rare Pokémon — proposal, not implemented

## Recommended structure

Keep ordinary rarity tied to the imported Gen I location/habitat/version encounter slots. Chansey, Tauros, Kangaskhan, Scyther/Pinsir and Dratini/Dragonair are discoveries in the appropriate Safari Zone or fishing tables, not arbitrary additions to early routes. The existing owned-species tracking rule still applies once a species is owned and the selected habitat supports it.

Make legendary encounters deliberate, active-only research quests instead of idle jackpot catches. Research and area exploration unlock access to a real battle; they do not guarantee capture. Failed attempts should remain retryable after a cooldown rather than permanently deleting the Pokémon. Choose research costs and cooldowns after balancing progression; this document does not introduce either into gameplay.

- Articuno: Seafoam Islands research expedition, level 50.
- Zapdos: Power Plant research expedition, level 50.
- Moltres: Victory Road research expedition, level 50 (Gen I location).
- Mewtwo: Cerulean Cave research expedition, level 70, unlocked after substantial Kanto exploration/collection progress.
- Mew: a Kanto-wide mystery/research chain, available at the player's pace rather than a brief missable event.

Keep shiny appearance on the established shared rule and keep all odds/formulas hidden. Do not silently make legendaries guaranteed catches or add a separate shiny policy. Any repeated-capture restriction, special capture item or quest-battle chain exception needs an explicit gameplay decision.

## Special non-random discoveries

Use dedicated stories for Snorlax on Routes 12/16, Eevee at Celadon Mansion, Lapras at Silph Co., the Fighting Dojo choice, and fossil restoration at Cinnabar. These locations currently report no ordinary wild encounters where appropriate; that message must not be bypassed by inserting gifts, trades or static encounters into their random pools.

## Optional alternative

Idle expeditions could discover persistent clues that unlock an active legendary quest later. This gives offline progress a role without automatically fighting/catching a legendary while the player is away. It would require a separately approved clue reward system.

## First implementation recommendation

Start with the three bird quests, then Mewtwo and special gift/fossil encounters, then Mew. This creates a clear Kanto progression path without changing ordinary source encounter weights. None of these quest systems is enabled by the current Kanto catalog update.

## Verified source locations

Pinned Red/Blue source 0dbf95cd12f5b1511c62ce69efe283000f780a8f:
- data/maps/objects/SeafoamIslandsB4F.asm — Articuno, level 50.
- data/maps/objects/PowerPlant.asm — Zapdos, level 50.
- data/maps/objects/VictoryRoad2F.asm — Moltres, level 50.
- data/maps/objects/CeruleanCaveB1F.asm — Mewtwo, level 70.

These static encounters are deliberately separate from data/wild/maps and are not imported as ordinary random encounters.
