# Battle background audit

November 21, 2026. Source changes implemented, awaiting release.

Route 21’s land method uses the shared shore background. The old shore asset contained black stripes because the importer confused duplicate RGB palette colors and inferred palette bank zero from unused tilemap padding. The source loads terrain palettes at bank 2. Fixed both decoding rules and regenerated from the pinned original Emerald sources. This also corrected 140 stray black pixels in the indoor backdrop.

Runtime asset changes are limited to sand.png and building.png. The other five Emerald backdrops and all eighteen Johto variants are unchanged. Import scripts now preserve true PNG palette indices, with matching Johto building_2 selection. Underwater is included in common preloading. No terrain artwork was invented or repainted.

Verification:

- Independent original-source reference: 25 backdrops, 672,000 visible pixels; no differences, black artifacts or transparency holes.
- All 192 locations: 1,719 method/lighting combinations resolve to valid assets.
- Twenty move-background images decode and match their existing source-provenance output hashes. Intentional dark move effects are preserved.
- Nine focused regression tests passed.
- Actual browser BattleStage/Phaser rendering passed for all 25 backdrops; shore/water also checked at 320px and 852px. No page errors, missing battlefield images or fallback arena.
- Stable rendered contact sheet visually reviewed. This does not claim an exhaustive animation playthrough or physical-device verification.

Evidence is in work/battle-background-audit. Re-run python3 scripts/audit-battle-backgrounds.py with the local source checkouts present for the independent reference check. No build or deployment performed.
