# Hoenn rollout

Approved November 17, 2026. Follow the Johto integration process, with the pinned Emerald decomp as the source of truth and existing Rivals rules preserved. Finish each step and wait for Jared's explicit go-ahead before the next. Double battles are deferred, including partner AI and the doubles presentation.

| Step | Scope | Status |
| --- | --- | --- |
| 1 | Load the 135 Hoenn species, Emerald stats, learnsets, standard evolutions, EXP, sprites, cries and Pokédex descriptions | Complete, Beta 0.1.66 (172), GitHub and Edith verified |
| 2 | Connect the 76 imported destinations, encounter tables/methods, progression gates, active/idle encounters and location imagery | Awaiting go-ahead |
| 3 | Unlock after Johto Champion, Oak introduction, starter selection, Brendan/May portraits, trainer ceiling 150 and regional badge/level-cap progression | Awaiting go-ahead |
| 4 | Gym trainers/leaders, rivals, Elite Four, Wallace and Steven with Emerald teams, moves, items, rewards and progression, using singles | Awaiting go-ahead |
| 5 | Wurmple split, Nincada/Shedinja acquisition, Feebas Beauty, incense breeding, Hoenn egg families and reward eligibility, Castform weather forms, Hoenn items/HMs | Awaiting go-ahead |
| 6 | Complete regional art, regional Pokédex, research/journal objectives and Home next-goal guidance | Awaiting go-ahead |
| 7 | End-to-end region journey, encounters, evolution cases, save compatibility, restrictions and final release | Awaiting go-ahead |

Each implementation step still receives relevant tests, a signed IPA and matching GitHub/Edith publication under the standing release workflow. Step 7 covers the complete playable region.

## Step 1 implementation

- `scripts/build-hoenn-species.mjs` splits #252–386 from `gen3-later.json` and `pokedex-later.json`, retaining provenance, into `gen3-hoenn.json` and `pokedex-hoenn.json`. All 135 species join the live catalog. The older staged imports remain unchanged.
- The merged Pokédex description source now covers all 386 species, including the previously unconnected Johto descriptions. Hoenn entries remain gated by the player's regional unlock. The regional Hoenn Dex order is Step 6.
- Normal/shiny front/back sprites, pet sheets and footprints already exist locally. `import-hoenn-cries.mjs` verifies the pinned source revision and copies the 135 original WAV cries with a dedicated provenance manifest. Cry playback uses the existing species filename lookup.
- `import-experience.py` evaluates the original C experience-table header and imports all six growth curves, including Erratic and Fluctuating, with cartridge integer rounding. `totalExperience` reads these tables.
- Stat calculation now applies Shedinja's fixed 1 HP. Creating Shedinja from Nincada remains Step 5.
- `species-availability.js` gates Hoenn independently of Johto. Trades reject closed-region recipients before either save changes. `johto-species.js` retains its existing exports for compatibility.
- Hoenn is still absent from the live expedition registry and has no unlock event yet. No travel, starter, trainer, item, quest or regional-Dex unlock was added in Step 1.
- Hoenn egg families remain outside the existing egg pool until Step 5. This preserves Marill/Wobbuffet families and prevents unfinished incense and legendary acquisition behavior from reaching existing players.
- Standard level/stone evolutions work through the existing shared paths. Wurmple, Nincada and Feebas special methods remain pending. Castform currently has its staged normal-form art.

## Verification

- Automated roster checks cover all 135 species and entries, move/ability/evolution resolution, all 945 PNG assets, 135 cry digests, independent regional availability, atomic trade rejection, existing egg families, standard evolutions and both new EXP curves at every level.
- The expanded existing catalog test checks all 386 species against both Gen III battle engines and initial movesets at levels 1–100.
- Full-suite, production-browser, simulator compilation and release results are recorded in BUILD-STATUS.md after verification.

## Source

Emerald repository https://github.com/pret/pokeemerald at `731ad5bfd6e6f265508d0efcca0ba42f9dcf5881`. Pokémon material remains third-party IP. Imports preserve provenance and do not grant rights.
