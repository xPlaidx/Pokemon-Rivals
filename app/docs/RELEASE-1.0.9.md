# Version 1.0.9 (209)

November 19, 2026. Builds every pending implementation since published 1.0.8. Initially built locally, then published to GitHub and Edith OTA after explicit authorization. The user selected app-only publication and will update the backend themselves.

## Included

- Independent idle destinations: active exploration and research encounters elsewhere preserve the idle team. One idle expedition remains the limit; starting another cannot replace it. Recall requires confirmation. Every completed run gets an actionable in-app notice, deferred until battle/result flow is clear.
- Punching Bag: 4,000 RP after completed Vitamin Research (Trainer Lv.18, 30 caught Dex entries, two badges). One item is awarded once; replacements cost ₽20,000. A single use clears six EVs without changing IVs, nature, level or XP. Zero-EV/unavailable targets cannot waste stock. HP baseline updates without revival or recovery-clock changes.
- Egg count badge includes one egg. Every acquisition increments a shared receipt counter; mandatory in-app alerts cover rewards, idle finds and collected Day Care eggs without repeatedly announcing old eggs.
- Unlimited ordered Bag favorites. Pins sort first, while Home shows its first two/three according to card size. Ultra/Master counters on Home read the correct stock fields.
- Party type chips sit beside the level.
- Landscape removes the shell width cap, gives controls 300–420px where available, allows move-name wrapping and moves icon-only shortcuts beside Hunt and sound. Portrait retains its labeled shortcut row.
- Shared move card content in the popup and Pokémon details. Full card backgrounds contain the info target. Compact popup header fits the sprite/title/name/action in one row; learn/forget and inspection actions remain.

## Publication scope

The same signed Ad Hoc IPA is published to GitHub v1.0.9 and Edith build 209. Shared-rule and server changes require the matching server ZIP, which the user will deploy manually. No backend update or restart was performed.

## Verification

Production bundle/Capacitor sync and iPhone 18 Pro Simulator build/install/launch passed. A native screenshot confirms the 1.0.9 release dialog. Interactive checks use isolated Guest fixtures in the production browser bundle; no physical-device or native-gameplay claim. All 528 clean-snapshot tests and final IPA/profile/source/server integrity checks passed.

## Local build verified

Version 1.0.9 (209) is built and signed locally with all pending work since 1.0.8: idle destination independence/completion notices/confirmed recall; Punching Bag research and EV reset; egg count/receipt alerts; unlimited ordered favorites and Home limits; party type placement; landscape width/icon shortcuts; shared move cards and compact header. All 528 tests passed in the clean build snapshot. Production build/Capacitor sync, iPhone 18 Pro Simulator build/install/launch and production-browser feature/battle checks passed. Browser checks cover recall cancel/confirm, egg receipt/badge, party chips, shared move inspection, five persistent favorites, Punching Bag use/reload, landscape switching/Bag scrolling and portrait restoration. Final screenshots inspected. Native version dialog confirmed; no physical-device/native-gameplay claim. Signed IPA SHA-256 `77d59fb199071f51c1f597204e2c1a0cbcdd4c0c1e06b630ea6c20bbf8b52853`. Four devices, clean archive and 3,866 bundled web files verified; 319 source files match the build snapshot, and the source manifest is in continuation/outputs. Matching server ZIP integrity/runtime source and all 3,866 dist files verified. IPA, server ZIP and integrity report are delivered in continuation/outputs. No GitHub push/tag/release, Edith update or backend deployment occurred. Both published destinations still report 1.0.8 (208).

Build folder: `~/Rivals-Releases/1.0.9-b209-20261119-100527-dryrun/`. The dry-run suffix means publication was disabled; the IPA is fully signed. Source was initially snapshotted without a release commit. Publication tied the exact saved snapshot to commit `9bfa57c168db3f894dbdeda83f2ab53988be4649` after verifying all 319 source-manifest files. release.env now records that commit.

Evidence: work/release-1.0.9-{local-build,ios-sync,battle-ui,features-ui}.log, work/verify-local-1.0.9.py, screenshots/release-1.0.9-*.png and the integrity JSON. Small brown-sprite report remains unreproduced, not claimed fixed.

## Published and verified

Version 1.0.9 (209) is published and verified on GitHub and Edith OTA, source commit `9bfa57c168db3f894dbdeda83f2ab53988be4649`. Reused the original signed IPA without rebuilding; SHA-256 `77d59fb199071f51c1f597204e2c1a0cbcdd4c0c1e06b630ea6c20bbf8b52853` matches GitHub and Edith staged HTTPS verification. Four devices, clean archive, 3,866 web files and the 319-file source manifest remain verified. The source commit was created from the exact saved build snapshot. All 528 clean-snapshot tests plus production browser and Simulator build/launch checks were completed for this artifact. User explicitly selected app-only publication and will deploy the matching server ZIP themselves. Backend was NOT deployed or restarted; SSH container administration requires interactive sudo, and the user declined the panel-login path in favor of manual server deployment. Matching server package is continuation/outputs/Rivals-Version-1.0.9-server.zip (SHA-256 `e51fa140362658ec8868af35806e5aacee8631871c5bfb0fda33ff518c115eb8`). Next new build is 1.0.10 (210), check releases first.
