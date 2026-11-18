# Hoenn steps 1–7 audit

November 18, 2026. Audited the Emerald Decomp fork after Beta 0.1.76 (182). Source of truth: pret/pokeemerald commit `731ad5bfd6e6f265508d0efcca0ba42f9dcf5881`. This audit preserves the agreed Rivals progression, rewards, shiny rules, breeding model, Beauty Treat and singles format.

## Findings fixed in Beta 0.1.77 (183)

| Finding | Impact | Correction and regression evidence |
| --- | --- | --- |
| Guest replayed an old battle condition after unrelated actions and reads | Center Vouchers and the League's starting heal could be undone; viewing an ended battle could reset passive recovery. Returned HP/PP could lag the actual turn. This also made the previous automated journey intermittently lose after inadequate healing. | Snapshot condition only when creating/advancing a battle, before settling rewards and growth. Catch settlement uses the same ordering in Guest and accounts. Tests verify returned HP, paid healing, passive recovery, reloads and the League's full HP/PP start. |
| Consumed held items were not removed during ordinary trainer battles | Berries and Hoenn herbs could reappear in the next trainer fight, including after a forfeit. | Trainer settlement/forfeit now persists actual consumption. Real-turn White Herb tests pass in both engines; practice ownership stays intact. |
| League presentation reused another region's current run/history | Another League could display the wrong active step or prior outcome. | Scope current and previous runs to the requested region. Preserve legacy Kanto runs with no region field. |
| Read-only trainer views assumed legacy rival subfields existed | Partial older trainer records could still crash rivals/Gym/League lists despite the earlier missing-trainers fix. | Complete read-only defaults without mutating the save. Test empty records, trainers-only, empty rival and done-only shapes. |
| Discovery used ungated Safari tables | Search, Hunt destinations, completion counts and Dex habitats could advertise expansion species before Hoenn Champion, although actual draws correctly excluded them. | Share player-eligible species tables between discovery and encounter selection. Cache keys include Champion state. Browser checks verify search and habitats before/after Champion. |

## Coverage by rollout step

| Step | Checks and result |
| --- | --- |
| 1. Species, moves, growth, assets | Freshly regenerated all 135 Hoenn species directly from the pinned source: no differences in the live records. Recompiled all six source C EXP curves: exact matches. Confirmed all 1,080 species assets (945 PNGs plus 135 cries). Existing catalog/engine tests cover legal moves, abilities, evolutions, dimensions, stats and Shedinja's one HP. |
| 2. Destinations and encounters | Compared all 307 live tables and 1,879 slots across 76 destinations directly with Emerald wild data, including species, levels, weights and encounter rates. Verified Dive uses source underwater water tables and all seven methods exist. Existing tests cover regional/HM gates, postgame caves and Safari expansions, active/idle behavior, boxed idle teams, over-cap exclusions and once-only settlement. |
| 3. Unlock and regional progress | Retested sequential Champion prerequisites, all three free level-5 starters, full-party storage, no duplicate grants, rejection without spending, portrait permissions/persistence, separate badges/caps and Trainer ceiling 150. Prior-region progress remains intact. |
| 4. Trainers, Gyms and League | Guest and authoritative account tests each earn all 78 trainer wins through real turns: 57 Gym trainers, eight leaders, seven May/Wally battles, five League members and Steven. Verify source NPC traits/moves/items, prerequisites, rewards, reloads, League forfeit/retry and server restart recovery. Pixel-compared all 37 trainer portraits against original source images/palettes. |
| 5. Special mechanics and items | Retested Wurmple migration/personality split, Nincada/Ninjask/Shedinja slot rules and duplicate prevention, Feebas Beauty threshold plus level-up, Everstone, Clamperl/Linking Cord, incense offspring, egg groups/region gates, Castform/Weather Ball in both engines and item/HM availability. New checks verify Deep Sea Tooth/Scale, Soul Dew and trainer herb consumption in both engines. |
| 6. Dex, art, Journal and research | Freshly imported all 202 Dex positions: exact match. Every standard field entry has an acquisition path through existing wild tables, reward eggs, evolution or legendary investigations. Verified 153 scene/UI/progression/form/trainer art output hashes. Existing checks cover Lab costs/stock gates, owned-item compatibility, unique evolution/hatch counters, claim-once rewards, rank 150, Home progression and authoritative legendary encounters. Browser tests cover Birch/Lab contributions, stock, Journal claims and Regirock. |
| 7. Journey, saves and final verification | All 481 regressions passed, including new failure-path tests and both complete journeys. Production mobile checks passed for all principal Hoenn views, closed-region hiding, actual completed-journey save, postgame cave access, source-table Dive battle and Safari expansion search/habitats. Portrait and settled landscape screenshots inspected without missing art or page errors. Simulator compilation passed through Build iOS Apps; user selected browser checks and compilation instead of native runtime checks for this audit. |

## Scope and practical limits

- The 78-win journeys use a strong funded team to test integration without grinding. A separate small probe used level-appropriate Hoenn species with source-compatible moves, ordinary IVs and no EV training. It beat seven of eight leaders, lost to Tate/Liza with that scripted strategy, and reached Glacia before losing an unassisted League run. These are strategy/resource outcomes, not evidence of a progression dead end. They do not establish normal-player pacing or balance, and no balance values were changed.
- Acquisition-path coverage proves entries are reachable in the implemented rules, not that every cartridge gift or event has been recreated. Some special families, including Feebas, Castform, Beldum and fossils, are available through existing Rivals reward eggs. Source Feebas fishing tiles and cartridge gift/fossil scenes are not implemented.
- Double battles/partner AI remain explicitly deferred; Tate/Liza retain their source team but fight singles. May remains the configured rival rather than changing to Brendan based on avatar.
- Jirachi and Deoxys remain optional event entries, outside the 200-entry field objective. Their event encounters are deferred.
- Beauty Treat replaces contests/Pokéblock blending. Breeding keeps the approved Rivals same-species/Ditto and inheritance rules rather than full cartridge family pairing. Legendary quests use fixed Rivals approaches rather than Regi puzzles, roaming, TV selection, moving caves or event tickets. Battle presentation uses imported cartridge assets and the existing engines, not full cartridge animation/audio emulation.
- Account tests use isolated local servers and temporary databases. No production accounts were modified and no backend was deployed. Online play requires the matching server package.

Evidence: `work/hoenn-audit-{source-report,source-check,final-tests,regressions,build,ui,safari-ui,caps-report}.*` and `screenshots/hoenn-audit-*`. The malformed duplicate Git refs were backed up under `work/git-*` before removal; normal main and origin/main were retained.

Release preparation preserves the pre-existing canonical Home header CSS refinements and the earlier changelog deduplication. These were not reverted. A newly discovered byte-identical generated config duplicate was kept in a work backup rather than adding it to the app source.


## Verified publication

Beta 0.1.77 (183) is live on GitHub v0.1.77 and Edith from source `5557456aac63a7b7fbaa4cd12434108bbabe38e0`. All 481 tests passed in the exact clean release export. Signed IPA SHA-256 `c12234181266d4bd3e801c58c82f2118cf33092efc39d43a7ede43bd4acc6e22` matches GitHub's published digest and the signed IPA validated by the Edith publisher's staged HTTPS probe; the live feed reports build 183. Profile/signature validation, one clean Payload/App.app root, metadata exclusions and all 3,864 bundled web-file byte comparisons passed.

Release folder: `~/Rivals-Releases/0.1.77-b183-20261118-064844/`. The matching `Rivals-Beta-0.1.77-server.zip` and integrity report are in continuation/outputs. ZIP integrity, changed runtime source bytes and all 3,864 server dist files match the exact release source/dist. No backend was deployed. Both ordinary previous-region and Hoenn behavior remain covered by the full suite. Browser checks and Simulator compilation were selected for this audit; no native runtime or physical-device claim.

Source audit and fix verification are complete within the documented scope. Double battles and the other listed adaptations remain separate work. Next IPA is 0.1.78 (184), checking GitHub and Edith first.
