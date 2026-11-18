# Hoenn rollout

Approved November 17, 2026. Follow the Johto integration process, with the pinned Emerald decomp as the source of truth and existing Rivals rules preserved. Finish each step and wait for Jared's explicit go-ahead before the next. Double battles are deferred, including partner AI and the doubles presentation.

| Step | Scope | Status |
| --- | --- | --- |
| 1 | Load the 135 Hoenn species, Emerald stats, learnsets, standard evolutions, EXP, sprites, cries and Pokédex descriptions | Complete, Beta 0.1.66 (172), GitHub and Edith verified |
| 2 | Connect the 76 imported destinations, encounter tables/methods, progression gates, active/idle encounters and location imagery | Complete, Beta 0.1.67 (173), GitHub and Edith verified |
| 3 | Unlock after Johto Champion, Oak introduction, starter selection, Brendan/May portraits, trainer ceiling 150 and regional badge/level-cap progression | Complete, Beta 0.1.68 (174), GitHub and Edith verified |
| 4 | Gym trainers/leaders, rivals, Elite Four, Wallace and Steven with Emerald teams, moves, items, rewards and progression, using singles | Complete, Beta 0.1.70 (176), GitHub and Edith verified |
| 5 | Wurmple split, Nincada/Shedinja acquisition, Feebas Beauty, incense breeding, Hoenn egg families and reward eligibility, Castform weather forms, Hoenn items/HMs | Complete, Beta 0.1.71 (177), GitHub and Edith verified |
| 6 | Complete regional art, regional Pokédex, research/journal objectives and Home next-goal guidance | Complete, Beta 0.1.75 (181), GitHub and Edith verified |
| 7 | End-to-end region journey, encounters, evolution cases, save compatibility, restrictions and final release | Complete, Beta 0.1.76 (182), GitHub and Edith verified |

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


## Step 2 implementation

- `build-hoenn-areas.mjs` registers the 76 imported destinations in the live expedition lookup. Normal players still need the Step 3 unlock; Simulated mode can preview the region now. Gym/rival/League battles remain Step 4.
- The Emerald importer now keeps the underwater Route 124/126 tables as Dive approaches on those routes, preserving their source encounter rates, slots, levels and weights. Surface approaches remain the default. Altering Cave uses its default Zubat header; its eight event alternatives are excluded.
- Hoenn's field-method access uses Dynamo for Rock Smash, Balance for Surf and Mind for Dive, from the Emerald field-move badge table. Rods retain existing Rivals trainer-level rules. Item/HM grants remain Step 5.
- Destination badge gates retain the imported Rivals journey order. Desert Underpass, Artisan Cave and Altering Cave additionally require Hoenn Champion. Safari Southeast/Northeast tables are excluded from eligible draws and sightings before Champion.
- All 76 scenery files are rendered from their actual Emerald maps, with source inputs, palettes, metatiles, crop coordinates and output hashes in `public/emerald/hoenn-scenes.json`. Dive uses a newly imported original underwater battle background. Kanto and Johto scenes are unchanged.
- Active and idle draws pass player eligibility through to encounter selection. The idle location check now receives the player, fixing opened Johto and Hoenn locations. Explicit boxed idle teams are validated directly without requiring an eligible home party. Active wild teams omit over-cap members.
- Opened-region Pokédex habitats include Hoenn. Its regional Dex ordering remains Step 6.
- Ordinary encounter tables do not invent static/roaming legends, Feebas fishing tiles, or special acquisition events. These remain separate mechanics/objective work in later steps. Hoenn uses the same grouped destination and expedition rules as Johto, including normal expeditions at its Safari destination; Kanto's bespoke Safari run is unchanged.
- Step 3 has not started. Double battles remain deferred.

- Hoenn badge artwork/presentation is held for Step 3 so the Step 2 simulation preview does not request missing badge images. Native Simulator compilation passed; no native runtime or physical-device validation is claimed.

Step 2 verification is complete. All 431 release tests passed; the signed GitHub/Edith build and bundled web files were verified. Step 3 is awaiting explicit go-ahead.


## Step 3 implementation

- Hoenn is offered after Johto is open and its Champion has been beaten. Oak's introduction and the Expeditions offer use the same sequential flow as Johto, with region-specific text and Treecko/Torchic/Mudkip selection. Later can be resumed from the region card.
- One free normal level-5 partner is created authoritatively by Guest/account code, stamped as acquired in Hoenn and registered in the Dex. Full teams retain all six members; the partner is stored in Collection. Duplicate grants, invalid choices, duplicate IDs and active battles/runs reject before the region opens.
- Accepting the offer opens Hoenn, moves the current region there and opens its location list. Earlier regions remain open. The trainer ceiling becomes 150 only after the sequential unlock; no pre-unlock EXP is fabricated.
- Brendan and May become selectable on unlock. The server validates portrait permissions using the same regional catalog as the client. May's original Emerald front portrait and four-frame back/send-out sheet are imported. The existing Brendan assets remain unchanged.
- All eight Hoenn badges now render from the original Emerald trainer-card sheet. Hoenn's independent caps follow Roxanne 15, Brawly 19, Wattson 24, Flannery 29, Norman 31, Winona 33, Tate/Liza 42, Juan 46, then Wallace 58; Champion completion removes the regional cap up to 100. Badge awarding through trainer battles remains Step 4.
- Saved portrait selection now rechecks regional availability as the player loads, restoring Hoenn/Johto selections on a cold launch. The Trainer ID cap label no longer incorrectly says Kanto at later caps.
- All 439 tests passed, including an isolated account API unlock/portrait check, full-party Guest persistence, grant-once/atomic rejection, cap progression and 18 art digests. Production mobile checks passed for Oak's offer, Later/reopen, starter grant, badges, portrait gating and May persistence after reload with no page errors or missing imagery.
- The signed local dry run passed. Simulator device lookup failed despite the device appearing in inventory; generic Simulator compilation subsequently passed. Physical-device testing remains unverified.
- Hoenn trainer/Gym/League battles remain Step 4. Special mechanics, regional Dex order and objectives remain Steps 5–6. Double battles are deferred. Step 4 requires Jared's separate go-ahead.

Step 3 is complete and verified in Beta 0.1.68 (174), source 3d61de1, with 439 passing release tests and matching signed GitHub/Edith publication. Step 4 has not started and awaits explicit go-ahead. Online accounts need the matching server update, which is prepared but not deployed.


## Step 4 implementation, November 17, 2026

- Connected eight leaders, 57 Gym trainers, five starter-dependent May stages, Wally at Mauville/Victory Road, the Elite Four, Wallace and post-Champion Steven. May is the configured Hoenn rival; avatar-dependent Brendan selection is not implemented. All battles use singles, including Tate and Liza.
- Imported source portraits, teams, explicit moves, held items and trainer supplies from pinned Emerald. Trainers without explicit moves use the existing Gen III level-up selection. The engine uses its existing Rivals trainer AI, rewards, Gym prerequisites, League run and regional badge/Champion progression. Kanto/Johto rules remain shared.
- Corrected early area gates for Route 103, Route 116 and Granite Cave. Connected the Hoenn League panel. Trainer names preserve regional identities instead of applying the Kanto rival nickname.
- All 447 clean-release tests passed, including the new roster/move/gating checks. A Guest API smoke check entered Roxanne's battle with her Geodude. Signed device archive/export passed; no new native runtime or visual walkthrough is claimed.
- Beta 0.1.70 (176), source `3db9a895cbfd3619de8e30accec508ea1586a9ab`, is published on GitHub and Edith. IPA SHA-256 `340ebeb2c1d3b4c46dfb044169ed5eb36c25c00fe08217486b951476bc49fa2b`; all 3,840 bundled web files match the release build. Server package is prepared, not deployed.

Step 4 is complete. Step 5 requires Jared's explicit go-ahead. Double battles remain deferred.


## Step 5 implementation, November 17, 2026

- Wurmple persists a 32-bit personality once, including migration of older Wurmple. Its upper word modulo 10 determines Silcoon/Cascoon at level 7. Other species retain their existing RNG draws so seeded Kanto idle sessions remain stable.
- Nincada evolves into Ninjask at level 20. With a free current party slot, a distinct Shedinja appears once, copying traits/moves/shininess with Wonder Guard, genderless identity, no held item/nickname and healthy 1 HP. Emerald’s CreateShedinja requires no Poké Ball. Active, candy and authoritative idle replay share this path. Day Care training never evolves Pokémon.
- Approved Rivals adaptation: Beauty Treats cost ₽1,000, raise Feebas Beauty by 40 to 255 and are spent through the existing growth-item UI/API. Milotic requires Beauty >=170 and a subsequent level-up, as Emerald does. This does not implement contests or Pokéblock blending.
- Imported Emerald egg groups exclude legends/Unown from eggs and undiscovered parents from breeding. Hoenn reward families are region-gated; Marill/Wobbuffet rewards retain their pre-Hoenn identity/tiers. Sea/Lax Incense on either parent yields Azurill/Wynaut, otherwise Marill/Wobbuffet; offspring is fixed at egg creation and retained at collection. Existing Rivals same-species/Ditto compatibility, parent-nature inheritance, egg tiers/timing and egg moves remain.
- Forecast/Weather Ball use both engines’ Gen III rules. Original sunny/rainy/snowy front/back and shiny sprites plus source item art have pinned input/output hashes. Weather/form narration and HUD/cry identity support form changes without ball send-outs. Owned Castform remains its normal species outside battle.
- Added region-gated Sea/Lax Incense, Deep Sea Tooth/Scale, Soul Dew, White/Mental Herb, Everstone, Beauty Treat and HM08 Dive. Non-cartridge Mart prices are Rivals choices. Clamperl uses a Linking Cord while holding Tooth/Scale, consuming both evolution items. Hoenn badges grant its field HMs using shared move IDs, with Mind granting Dive. Earlier regional stock/HMs remain intact.
- Mechanics and real account API checks cover evolution thresholds, slot limits, no equipment cloning, save migration/reload, no-spend rejection, duplicate idle settlement, incense collection, egg exclusions, regional stock/HMs, both battle engines’ weather types/Weather Ball power and source art hashes. Production iPhone-sized browser checks passed Beauty detail/use/stock/reload, held item art and all 12 form sprite URLs without page errors or missing assets. Simulator compilation passed; launch timed out and native runtime is not claimed.

Step 6 remains unstarted. Double battles remain deferred. Final release/test evidence is recorded in BUILD-STATUS.md.


### Step 5 publication verified

Beta 0.1.71 (177), source `335ab5317cae08ae4042db3915834d6061c23e09`, is live on GitHub and Edith. All 459 clean-export release tests passed. The signed Ad Hoc export/profile and archive checks passed; all 3,862 bundled web files byte-match the clean release build. IPA SHA-256 `bfcf8e62e054698c60635ebe30b829e9b4bb9888644cab9710aaba8886d69831` matches GitHub and the IPA probed by the Edith publisher. Release folder: `~/Rivals-Releases/0.1.71-b177-20261117-192303/`.

The final production mobile Beauty/item/save/reload checks passed again without missing assets or page errors. Simulator compilation passed earlier; its launch timed out, so native runtime and physical-device behavior are not claimed. Everstone also blocks item and trade evolution, following Emerald. The matching server ZIP and integrity report are in continuation/outputs, not deployed.

Step 5 is complete. Wait for Jared's explicit Step 6 go-ahead. Double battles remain deferred.

Final production mobile battle UI verification passed for visible Sunny/Rainy/Snowy Castform changes, with screenshots inspected and no missing art/page errors. See work/hoenn-step5-form-ui.log and BUILD-STATUS.md.


## Step 6 implementation, November 17, 2026

- Imported Emerald's exact 202-entry Hoenn Dex order from pokemon.c and constants/pokedex.h at the pinned revision, with input hashes. Regional numbering is used for list/search/detail and previous/next entry navigation. Regional counters and visibility use the existing unlock gate. Recorded habitats have a region-neutral heading.
- The Hoenn Field Notes chain and post-Champion guide count the 200 standard entries. Jirachi and Deoxys retain their official #201/#202 Dex slots but are not required for standard field completion. Their event encounters remain separate future work.
- Seven region-gated Journal chains cover field registration, the 62 destinations with wild tables (not all 76 map destinations), eight badges, all 65 Gym trainers/leaders, the May/Wally/Wallace/Steven ladder, unique Hoenn evolutions and Azurill/Wynaut hatches. Trainer Rank continues at 110/120/130/140/150. Claimed steps persist through the existing reward system. New evolution/hatch counters start recording in this update; captures are not inferred as evolutions or hatches.
- Five Hoenn Lab projects total 15,600 RP and gate regional Mart stock by Trainer level and Hoenn badges. These are Rivals research costs/rewards, following Johto's process. Owned items remain usable, including items acquired during Step 5's initial ungated stock. HM grants remain badge-based and separate from Lab projects. Fixed regional requirement labels that previously always said Johto.
- Home uses the tracked region or current region, with Hoenn rival prerequisites, real remaining Gym trainers, League, postgame Steven and field Dex guidance. Migrated later-region accounts do not return to newcomer guidance. A missing legacy trainer-results object is treated as empty.
- Added eight regular Hoenn legendary investigations (the Regis, both possible Lati roamers, Groudon, Kyogre and Rayquaza), using levels read from Emerald map scripts/roamer.c. Region-specific badges/Champion gates, two-phase research, 24-hour failed-attempt retry, one ticket per attempt and one capture use existing Rivals rules. Fixed research approaches on Routes 105/110/111/116/118/120/127 and Sky Pillar are Rivals adaptations. This does not emulate Regi puzzles, TV choice, roaming, moving Terra/Marine Caves or Eon/event tickets. Latias and Latios are separate Rivals investigations using Emerald's level-40 roamer alternatives. Event-only Pokémon are deferred.
- Investigation UI, Dex habitats, sightings and authoritative Guest/account validation share the region-gated definitions. Encounter species/level/region come from trusted quest data; a Hoenn Pokémon encountered while the player was viewing Kanto still keeps its Hoenn identity. Older Kanto investigations remain intact.
- Imported Professor Birch's original introduction pixels and embedded palette for Hoenn research, with a source/output digest manifest. Existing Hoenn scenery, portraits, badges, sprites, cries and item imagery remain the original imported assets.

All 467 regression tests passed, including the new content/API checks. Simulator compilation passed (an existing SceneDelegate optional-coercion warning remains). Native runtime and physical-device behavior are not claimed. Production iPhone-sized checks passed for the Home link to May, 202-entry Dex and regional search/detail numbering, original Birch art, Lab contribution persistence, Mart stock gates, illustrated Journal claims, a one-ticket level-40 Regirock battle and locked-region hiding, without page errors or missing art. Screenshots were inspected. Signed publication evidence will follow. Step 7 remains unstarted; double battles remain deferred.


### Step 6 visual follow-up

Beta 0.1.74 published the Step 6 implementation with 467 passing tests. Final screenshot inspection caught browser SVGs failing to repaint after the list changed from National to Hoenn order. The Dex list now remounts when regional order changes; the production mobile screenshot now shows all visible original sprites, and the full walkthrough still passes. This is released as Beta 0.1.75 (181). No gameplay or data change was needed for this correction.


### Step 6 publication verified

Final Step 6 build Beta 0.1.75 (181) is live on GitHub and Edith. Source `7e577eadbad3afdd2eb867f46a4eddbb3ece0825`, signed IPA SHA-256 `c1bbb2a1fef239a0a2394cb8941a93d47b539ac2c1ea37926f79a8b1696c4667`. All 467 clean-export release tests passed; signing/profile, clean archive and all 3,864 bundled runtime-file comparisons passed. The final production mobile walkthrough passed again, including corrected sprite rendering, with no missing art or page errors. Simulator compilation passed; no native runtime or physical-device test is claimed.

Release folder: `~/Rivals-Releases/0.1.75-b181-20261117-204719/`. Matching server ZIP and integrity report are in continuation/outputs, packaged from the exact clean release source/dist. The server was not deployed. Implementation first published as 0.1.74 (180); 0.1.75 includes its sprite repaint correction.

Step 6 is complete. Wait for Jared's explicit Step 7 go-ahead. Double battles remain deferred.


## Step 7 validation and corrections, November 17, 2026

- Added complete Guest and authoritative account journeys. Each earns all 78 Hoenn trainer wins through actual engine turns: 57 Gym trainers, eight leaders, seven May/Wally stages, five League opponents and Steven. Initial fixtures supply an intentionally strong level-100 team and healing stock to avoid grinding. This validates progression and settlement, not ordinary-player battle balance. Existing Rivals trainer battles remain uncapped; wild/idle region caps remain enforced.
- Guest reloads saved battle state before each fight and saved progress after each win. Checks preserve previous-region badges, the one starter gift and its traits, Hoenn caps, badge HMs, League ticket accounting and once-only settlement. The account journey rejects closed-region entry, skipped League members and client-supplied enemy parties/results; it forfeits a League attempt, pays for a fresh run and resumes after restarting the temporary server between Sidney and Phoebe, retaining HP/PP and the current step. No production account or backend was modified.
- Fixed two remaining read-only accesses to missing `trainerBattles.trainers` in Gym listings/status. Legacy partial records now render safely and preserve trainer prerequisites without mutating the save.
- Corrected Hoenn opponent attributes: the importer now follows Emerald `CreateNPCTrainerParty` and `CreateBoxMon`, including fixed-IV scaling, cumulative encoded trainer/species name hashes, source personality-derived nature/gender/ability and zero starting EVs. Source hashes and revision are recorded in the generated data. Source double-battle personality is retained for Tate/Liza while their Rivals battle stays singles. Owned Pokémon traits are unaffected. Retry regression verifies the actual serialized opponent stats remain identical.
- All 472 regression tests passed. Existing encounter/method/idle, evolution/Beauty/incense/Shedinja, Forecast/Weather Ball, item/trade restrictions and save-compatibility tests remain green. iOS Simulator compilation succeeded through Build iOS Apps/XcodeBuildMCP. No native runtime or physical-device test is claimed for this release; available Simulators were shut down.

Production mobile QA passed, including the actual journey save, postgame location access and a source-table Dive battle. Fixed narrow location headings clipping route numbers beside large balances. Final screenshots were inspected with no page errors or missing art. Signed publication evidence follows in BUILD-STATUS.md. Double battles, event-only Jirachi/Deoxys encounters, full contests/Pokéblock blending, cartridge puzzles/roaming and complete cartridge animation/audio sequencing remain outside this rollout. Existing Rivals adaptations are documented in Steps 1–6. Online play needs the matching server package; deployment remains a separate user action.


### Step 7 publication verified

Beta 0.1.76 (182) is live on GitHub v0.1.76 and Edith. Source `b4dc5071db01ab59964d59117627ee9d07af2799`; IPA SHA-256 `c8a086ac817caa995a4b8bd92581f9ad6b9145dc015126c2be99313000bd7aaa`. GitHub's published asset digest matches; Edith's staged manifest/IPA HTTPS probe passed and its live feed reports build 182. All 472 clean-export release tests passed. Signing/profile validation, one clean Payload/App.app root, metadata exclusions and all 3,864 bundled web-file byte comparisons passed. The exact-release server ZIP also passes ZIP integrity and all 3,864 dist-file comparisons.

Release folder: `~/Rivals-Releases/0.1.76-b182-20261117-211513/`. Matching server ZIP and integrity report: `../../../continuation/outputs/Rivals-Beta-0.1.76-server.zip` and `Rivals-Beta-0.1.76-integrity.json`. No backend was deployed. Logs: work/hoenn-step7-release.log and work/hoenn-step7-dry-release.log. Simulator compilation and production mobile QA passed; native runtime and physical-device behavior remain unconfirmed.

Hoenn Step 7 and the seven-step rollout are complete. Double battles and the separately documented cartridge/event-system adaptations remain deferred. Online accounts require the matching server update. Next IPA is 0.1.77 (183); check GitHub and Edith first because other chats share this fork.


## Follow-up audit, November 18, 2026

A fresh audit of Steps 1–7 found and fixed condition/healing persistence, consumed trainer equipment, regional League display, legacy-record defaults and postgame discovery issues. All 481 tests and production browser checks passed; source/asset comparisons were expanded. See [HOENN-AUDIT.md](HOENN-AUDIT.md) for results, reproduction/regression coverage and remaining adaptations. Browser checks and Simulator compilation were selected by the user for this pass. Publication details are recorded in BUILD-STATUS.md.

Audit fixes are published in Beta 0.1.77 (183) on GitHub and Edith, with 481 passing clean-release tests, verified signed IPA/bundle bytes and an exact-release server ZIP. See HOENN-AUDIT.md for publication evidence and limits. No backend deployment was performed.
