# Wild encounter audit: cartridge accuracy (2026-11-30)

Scope: every wild encounter table the app uses (Kanto, Johto, Hoenn, Sinnoh) plus fixed legendary/gift levels. Each live table was compared slot by slot (species, min/max level, slot weight, encounter rate, time of day, version) against the original decomp sources: pret/pokefirered (Kanto), pret/pokeheartgold (Johto), pret/pokeemerald (Hoenn), pret/pokeplatinum (Sinnoh). Slot-roll weights were checked against the games' own roll code where the data files don't store them.

## Result
| Region | Source | Tables checked | Mismatches |
|---|---|---|---|
| Kanto | FireRed/LeafGreen | 271 | 0 errors; 2 documented additions (below) |
| Johto | HeartGold/SoulSilver | 525 table/time combos | species, levels, rates all exact; **fishing and Rock Smash weights wrong (fixed)** |
| Hoenn | Emerald | 307 | 0 (2 dive tables map to the underwater maps, as intended) |
| Sinnoh | Platinum | 482 | 0 errors; all differences are the documented "Rivals adaptations" (below) |

## Errors fixed in this PR
1. **Johto fishing weights.** All three rods used 40/40/15/4/1. HGSS rolls 40/30/15/10/5 for every rod (`EncounterSlot_WildMonSlotRoll_Fishing`). Corrected in johto.json, johto-areas.json, import-johto.mjs and the progression audit script (which had the same wrong numbers, so it could not catch this).
2. **Johto Rock Smash weights.** 90/10 -> 80/20 (HGSS: roll >= 80 picks slot 2).
3. **Darkrai level.** 40 -> 50 (Platinum's Newmoon Island encounter; 40 was the Diamond/Pearl event level).

## Intentional deviations (documented in repo, left alone)
- Kanto: Mr. Mime on Route 2 and Lapras surfing Routes 19-21 (rare habitats added in 1.3.6; covered by tests). FireRed + LeafGreen tables are merged so every species is findable. Sevii Islands wild Pokémon and Berry Forest are not in the game; the Sevii Islands' trainers are (one post-game location, after the Kanto Champion).
- Johto: HGSS Kanto postgame maps are left out (Kanto uses FireRed/LeafGreen). Headbutt, night fishing, swarms and radio finds are 'rare finds'. Johto Safari is combined into four habitats.
- Hoenn: Azurill, Zangoose, Lunatone, Beldum, Feebas, Castform added as 2% rare finds; Safari SE/NE and Desert Underpass/Artisan/Altering Cave require Champion.
- Sinnoh: honey-tree, Great Marsh, Friday Drifloon, TV Rotom, Hallowed Tower Spiritomb, Riley's Riolu, and the D/P-only Stunky/Glameow are added as land encounters (SPECIALS in build-sinnoh-areas.py). Lake Verity low-water map and swarms/radar/dual-slot are not modelled.
- Legendaries: Rivals-adapted fixed encounters; levels match the games for Regis, Latios/Latias, Groudon/Kyogre/Rayquaza, Raikou/Entei/Suicune, Lugia/Ho-Oh, Celebi, Deoxys, the lake trio, Dialga/Palkia, Giratina, Heatran, Cresselia, Shaymin, Arceus.

## For Jared to decide (not changed)
- **Regigigas** is Lv 50 here; Platinum's script is `StartLegendaryBattle SPECIES_REGIGIGAS, 1` (Lv 1). Cartridge-accurate is Lv 1; I left Lv 50 because a Lv 1 catch is a big feel change.
- **Celadon Porygon** is Lv 25; the FRLG Game Corner prize is Lv 26 (and the app swaps the coin prize for an expedition quest).
- **Manaphy/Phione/Jirachi** use custom Lv 30 event levels (the cartridge gives these as an egg/event distribution).
- **Hoenn Safari SE/NE** are gated behind Champion, but in Emerald they open with the Mach/Acro Bike, not postgame. Left alone because another thread is changing postgame gating.
