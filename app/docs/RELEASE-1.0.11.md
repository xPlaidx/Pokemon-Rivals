# Version 1.0.11 (211)

November 19, 2026.

- Encounter Method remembers your last selection for each location, including fishing rods, after battles and reopening the app.
- Visit Nurse Joy from the Pokémon Center button in My Pokémon to fully heal your available party for 2 expedition tickets.
- My Pokémon has a simplified red backpack Bag button. Move-learned confirmations show the Pokémon sprite and the move’s type and stats.
- Eggs found on idle expeditions appear as sprite reward cards alongside items.
- Battle status badges have clean transparent edges while preserving their original lettering and colors.

Build, GitHub publication and Edith OTA are authorized. Backend deployment is excluded. Online Pokémon Center support requires the matching manual server update. Verification and publication evidence will follow.

Version 1.0.11 (211) published November 19, 2026 on GitHub and Edith OTA. Shipped remembered Encounter Method per location, ticket-funded Pokémon Center/Nurse Joy, red backpack shortcut, Pokémon-led move confirmations, idle egg reward cards and transparent status badge padding. Release verification found the Moves panel covered the learned confirmation; successful learning now closes that panel before the confirmation. Source `c5473b2bb5c9d5a7e5de19dbd2e2834adbedd582`; identical signed IPA SHA-256 `b54d0976cdd7c6e5b2f0ca90bf2814154ef7f91f53451ebca38064732417ecca`. All 537 final clean-snapshot tests passed. Production browser checks passed for Center cancel/heal/healthy no-spend, backpack/header alignment, shiny move learning/OK, Good Rod through a wild battle and reload, and egg card beside berry/potion. Final screenshots reviewed. Final iPhone 18 Pro Simulator build/install/launch and version screenshot passed. Four-device provisioning, clean archive, 3,868 web files and 324 source files verified. Backend not deployed or restarted; online Center support REQUIRES the matching 1.0.11 server ZIP manual deployment. Server package SHA-256 `d188b8f424d8e26af31075d9732cf1704b84fe2d1e3524666f875c51ae3ccd8d`. No physical-device gameplay claim. Next new build 1.0.12 (212), check releases first.

GitHub: https://github.com/xPlaidx/Pokemon-Rivals/releases/tag/v1.0.11

OTA: https://edith.tailfa5a02.ts.net:10000/install

Evidence: work/release-1.0.11-{build,publish,ui,egg-ui}.log; continuation/outputs/Rivals-Version-1.0.11-{integrity,source-manifest}.json. Final snapshot: ~/Rivals-Releases/1.0.11-b211-20261119-142829-dryrun/src/app. The earlier 142352 candidate was superseded and never published.
