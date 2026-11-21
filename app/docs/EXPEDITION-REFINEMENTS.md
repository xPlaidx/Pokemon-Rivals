# Expedition refinements, November 20, 2026

Update: the fishing-rod rules below are superseded by [ROD-QUESTS.md](ROD-QUESTS.md), which implements all three rods with Lv.3/10/20 requirements. Eevee remains unchanged.

Local source only. Published release remains the recorded Version 1.0.13 (213). This work performed no production web build, Capacitor sync, iOS compilation, native install, IPA/archive, version bump, source push, OTA update, backend deployment or existing-server restart.

## Implemented

- Party picker: standard colored type chips, an HP gauge above current/max HP, and Good Fit beside the name. Matching both favored location types shows Great Fit. This label does not double-count general expedition perks or change the existing capped type bonus.
- Away state: expedition Pokémon appear grey in Collection party/box slots and Home party circles. Selected outlines, details, accessible labels and existing movement controls remain available. An actual browser transfer moved an away party member into a box without releasing its expedition reservation.
- Scroll: App retains Expedition scroll positions, query, sort/view and chapter expansion while the tab is unmounted. Returning to a detail page and swiping back restores the list position. Reselecting the current Expedition tab still resets its root normally. Account/session reset clears this navigation memory.
- New idle tuning: 32 scheduled encounters across four hours, one every 7.5 minutes, up to 32 reserved balls. Wild and end-of-expedition trainer Pokémon EXP use an additional 1.5 multiplier; catch discount, type bonus and held effects remain. Base item finds increase from one in four to one in three successful catch/defeat opportunities; existing forager extra-find rolls use that same rate. Research, shiny, EV and active-play reward rules are unchanged. Fainting can still stop encounters before the maximum.
- Each new idle session snapshots timing, encounter limit, XP and loot tuning. Already-running sessions without a rules snapshot retain their original 24 slots, ten-minute timing and original reward rates; deadline and reserved allowance are not rewritten. Preview runs settle on copies and grant no progress/rewards.
- Area quest cards appear in their location details. Guest and account use shared progress/claim logic, with account-owned state authoritative. Claims are once per save and reject client-supplied progress/rewards.

## Quest behavior and compatibility defaults

The user explicitly selected implementation of both examples, 32 encounters, the XP/item increases, tickets-only headers and favored-types-only fit counting. The following compatibility choices were recommendations presented in optional questions; after an opportunity to reply, they were stated as local implementation defaults. They remain adjustable before any build.

**Vermilion fisherman:** future unique Magikarp captures using the Old Rod in Vermilion City count, through active captures and settled idle catches. Ten captures make a Good Rod claim available. New saves need both the claimed quest and Trainer Lv.15 to use the Good Rod. Saves already at Lv.15 when the quest state first initializes preserve their old rod access. Older progress is not fabricated from area sighting counts. Super Rod retains its existing level rule.

**Celadon Eevee:** finish the full four-hour idle expedition in Celadon City with Normal, Water, Electric and Fire represented in the starting team. Dual types may cover two requirements. At least one actual encounter must occur; an early Escape Rope return does not qualify. A team that faints still fulfills its four-hour commitment at the original deadline. This unlocks one Lv.25 Eevee in Collection. It shares the former Celadon gift receipt: claimed gifts remain claimed, and an unclaimed gift now requires the expedition objective. The old gift endpoint cannot bypass that requirement. Active party membership remains unchanged.

Additional Super Rod and S.S. Anne Ticket quests are future extensions, not implemented in this two-example scope. Existing ship access remains unchanged.

## Validation

- 565 final source/engine/API tests passed in the isolated clean-dependency source copy. The run explicitly excluded unchanged asset/audio audits using `--test-skip-pattern='artwork|sprites|cries|assets|palette|provenance|navigation art|audio'`. It is not a complete asset audit. The initial unfiltered attempt stalled reading existing asset files.
- Seven final source-preview browser tests passed: real tab round-trip/back-swipe with exact scroll restoration; picker chips/fit/HP and 320/393/852-width layouts; away member transfer; quest cards/once-only reward claims; prior acquisition/ship regression; Johto and Hoenn Journal visibility. Guest checks observed zero game API requests. Screenshots reviewed. This is browser evidence, not native or physical-device verification.
- Quest tests include actual Guest/account Old Rod captures, forged-progress rejection, claim replay, server restart, new/legacy Good Rod access, direct gift bypass rejection, real idle completion versus preview/recall, 32-slot allowance/timing, legacy 24-slot compatibility and new loot rates. Both existing battle engines are exercised by idle regressions.
- Changed JSX/CSS parsed successfully. Clean locked dependencies were installed only in the temporary review folder because some canonical dependency files returned empty contents. Canonical dependency and lock files were not replaced.
- 28 source/test files saved and hash-verified against the reviewed source. Affected originals and source SHA-256 manifest are in `work/expedition-refinements-20261120/`, alongside test logs and screenshots.

Online account support requires the matching backend source when deployment is separately authorized. No running app or backend has received this update. Native and physical-device verification remain outstanding until an authorized build.
