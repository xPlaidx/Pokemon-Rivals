# Cartridge parity audit

The Emerald Decomp fork keeps its original 151 and Rivals controls, rewards, save model, and Linking Cord. Emerald is the reference for Pokémon mechanics and artwork. FireRed is the reference for Kanto encounters.

| Area | Checked in this pass | Remaining cartridge differences |
| --- | --- | --- |
| Battlefield | A 240 × 160 viewport scales as one composition. Single-battle healthbox and dialogue art, HP and EXP tiles, status badges, bitmap glyphs, sprite coordinates and front-frame timing come from the pinned Emerald revision. | The app still uses its existing battle event queue. Move effects, ball and trainer animation, battle text pagination and EXP timing need frame-by-frame comparison against cartridge playback. Complex Pokémon animation callbacks also remain outside this port. |
| Battles | Guest and account flows share the move catalog and base PP rules. Catalog base stats, types and abilities resolve in both Gen III engines. | Showdown-based turn resolution can differ from Emerald. Endure is a known example, with priority 3 in Emerald’s table and 4 in the simulator. Move and ability parity requires paired turn fixtures. |
| Pokémon and progression | Compared all 151 initial movesets at levels 1–100 against the cartridge’s four-slot insertion logic. Current data already matched for those species. New gender rolls now use the cartridge’s 8-bit thresholds, and existing saves retain their gender values. | Rivals EXP awards and Linking Cord are intentional. Full cartridge friendship, breeding, move tutoring, and personality correlations are outside the current gameplay. |
| Kanto and Pokédex | Kanto uses FireRed slot weights and levels for supported methods. Emerald data supplies the current Pokédex descriptions and sprites. | Expedition grouping and method unlocks are Rivals rules. Rock Smash and scripted encounters would require additional gameplay. |
| Items and capture | Catch rate, HP, status, ball multiplier and base shake checks use Emerald rules. | Shiny and idle multipliers, Research prices, and the current item selection are Rivals rules. Additional Emerald items and field effects would require gameplay support. |

Regenerate the battle art and tables with `node scripts/import-battle-hud.mjs ../../work/pokeemerald`. The asset manifest records the revision and input and output hashes. Existing Emerald art notices apply to the new files.
