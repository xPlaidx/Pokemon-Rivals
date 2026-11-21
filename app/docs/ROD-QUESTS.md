# Fishing rod quest progression, November 20, 2026

Implemented in local source only. Supersedes the rod portion of EXPEDITION-REFINEMENTS.md. Eevee’s quest, eligibility function, reward and once-per-save gift receipt are unchanged. No production web build, Capacitor sync, iOS compilation/install, IPA/archive, version bump, GitHub/OTA update, backend deployment or existing-server restart occurred.

## Progression

| Reward | Minimum Trainer level to use | Quest and claim location |
| --- | --- | --- |
| Old Rod | 3, reduced from 5 | A fisherman’s first lesson: catch three Bug Pokémon in Viridian Forest using Land / interior. Claim in Viridian City. This requires no rod. |
| Good Rod | 10, reduced from 15 | The fisherman’s challenge: catch ten Magikarp using the Old Rod in Vermilion City. Claim there, after receiving Old Rod. |
| Super Rod | 20, reduced from 30 | The angler’s field survey: catch twelve Pokémon using the Good Rod in Fuchsia City, including three different species. Claim there, after receiving Good Rod. |

The exact 3/10/20 levels and objective counts were implementation choices announced while working, following the user’s requested lower level gates and explicit selection of an Old Rod introductory quest. The Old Rod task is framed as a bait study; it never consumes, removes or releases the caught Bug Pokémon.

Active catches and settled idle catches count automatically, across multiple sessions. No separate acceptance is required. Failed catches, defeats, wrong locations or wrong encounter methods do not count. Old Rod accepts Bug types rather than requiring a specific species. Progress uses actual future catch events and does not reconstruct historical catches from owned Pokémon or sighting totals. Each capture ID counts once. The Super Rod survey can gain its missing species after its twelfth catch; stored progress is bounded while the UI total caps at twelve.

Each reward is once per save. You may complete and claim it before its minimum Trainer level, but using its encounter method requires both the reward and the level. Prior-rod ownership is mandatory to claim the next rod. Rod unlocks apply across regions; existing regional, location, badge and Pokémon-level restrictions still apply. These are three global rod rewards, not separate duplicate quests in every region. Trainer ID shows the combined level/quest requirement plus catch and species progress.

## Compatibility and authority

Version-two area-quest state preserves existing Good Rod progress/claims and Eevee progress/receipts. Original saves preserve rod access based on the old Lv.5/15/30 thresholds. Version-one quest saves preserve their existing Good Rod quest gate instead of granting it merely because they reached Lv.15; their Old/Super Rod access migrates using the historical thresholds. New saves initialize before earning progress and cannot gain rods solely by reaching the new or old levels. Migration runs once.

Guest progress stays local. Online claims use the same shared validation on authoritative account state; request bodies cannot supply catch totals, species variety, prior rods or reward Pokémon. Claims reject unknown IDs, incomplete objectives, missing previous rods, unavailable claim locations, active battle/run locks and duplicate rewards. Failed claims preserve state. Existing saves are not edited by this source work; migration will run when the new source is used.

## Verification

- 569 final source/engine/API tests passed. As in the prior task, unchanged asset/audio audits were excluded with `--test-skip-pattern='artwork|sprites|cries|assets|palette|provenance|navigation art|audio'`; this is not a full asset audit.
- The account integration test earns all three rods through actual battle captures, checks forged progress/locked methods/once-only claims, and confirms rod/Eevee receipts across a temporary-server restart. Engine tests cover exact locations/methods, minimum levels, bounded unique progress, late species variety, predecessor claims, historical migration thresholds and new-save quest gates.
- Eight final source-preview browser tests passed: all three rod quest cards and ordered claims; species progress and 320/393/852 layouts; combined Trainer ID requirements; unchanged Eevee reward flow; prior picker, scroll, Collection movement, ship and regional Journal regressions. Guest browser checks observed zero game API requests. Super Rod screenshot reviewed; quest JSX parsed.
- Eevee idle eligibility was compared directly with the before-change source and is identical. Existing Eevee engine/API/browser regressions passed.
- Reviewed source is hash-verified in the canonical folder. Before-change originals, SHA-256 manifest, final logs and screenshot are in work/rod-progression-20261120/.

Native and physical-device verification remain outstanding until an authorized build. Online support requires the matching backend when deployment is separately authorized. The recorded published version remains 1.0.13 (213).
