# Current refinement request, November 4, 2026

Work is in the canonical CodexOS project. This is an in-progress implementation record; items are not complete until verified.

Home is intentionally unchanged pending agreement. Recommended design: current idle activity when running, otherwise party snapshot; a compact chain row; three configurable supply counters; a small claimable-Journal-reward card. Proposed default supply slots: Poké Balls, Great Balls, Candy.

Questions sent to the user before dependent implementation:
- Count location encounters from active and idle, or active only? Preserve global Seen/Caught; historical location counts may be unavailable and must not be fabricated.
- Email/password with recovery and username friend requests, with a concrete hosting proposal before deployment, or Apple sign-in first? Existing accounts are trainer-name/password against local Express/SQLite, no recovery. Native bundle has no hosted VITE_API_URL, so signup is unavailable there.
- Poke-Pet beside the Dynamic Island while the app is open, or also Live Activity presentation outside the app during idle? Apple ActivityKit controls external presentation/animation. Lead party member should be used.

Clear requested implementation scope:
- Spread region starters, all above divider/arrow. Remove active/idle prose from location details; rename Approach to Encounter Method and align labels.
- Location encounter discovery list: sprites/names/numbers, caught badge and per-location count; globally unseen candidates use black silhouettes. Explicit new direction supersedes the earlier no-encounter-list rule. Both active and idle counts are approved; no historical counts invented.
- Pokédex All region option beside Seen/Caught. Species gender distribution in detailed entries.
- Battle entry trainer/wild dialogue, throw/send/recall ball presentation, shiny stars, remove duplicate prompt and arena Settings/Sound controls. Four controls in one row: Fight/Bag/Pokémon/Run. Quick basic ball glyph for wild capture. Type badges, hold-for-stats, accurate unboosted Gen III PP.
- Settings haptic Off/Light/Medium/Strong.
- Bag only positive-stock available items, quantity labels, no introductory filler, spaced bottom notes. Preserve item eligibility and validated giving.
- Party list HP/current/max, gender and held-item indicator instead of type. Nicknames with visible species, persisted validated ownership. Shiny badge in detail header.
- Full-width horizontal back gestures without disrupting vertical scroll, storage dragging or confirmations. Landscape bottom tabs and large battlefield.
- Exciting original-art sign-in scene and short opening animation with reduced-motion support. No artificial loading delay.
- Online friend adding, recovery and hosted battles require the pending account/hosting decisions. Do not represent localhost two-client tests as internet deployment.

Implementation is underway. Latest code is in src/, shared/, server/, and ios/. Check BUILD-STATUS.md for completed verification once the phase is finished. No new IPA is requested by this prompt.

## Decisions received during implementation

- Count active and idle encounters; carry over global knowledge, start per-location totals with this update.
- Poke-Pet only while Rivals is open, using lead party member, no Live Activity.
- User has no hosting and prefers simplest/cheapest sign-in with setup help. Email/password first is the recommendation; managed accounts/hosting require user-owned service setup.
- Latest ordering: login/recovery/friends/hosting is the last focus. Finish gameplay/UI, then decide/build Home before returning to online setup. Home layout choice is pending.

- Latest steering: login work is explicitly paused until the user says to resume. Stop provider/account/recovery/hosting implementation and setup; finish current gameplay/UI/Home verification only.
- Home adaptive layout was approved and implemented; validation is underway.

## Final implemented/verified state

Gameplay/UI and the subsequently approved adaptive Home are implemented and verified. All 67 unit/API tests pass; 20 production phone cases plus three focused presentation cases have passing evidence. Native build and 1,106 runtime-file match pass, with direct native long press (no turn spent), central swipe, Home/Poké-Pet and landscape-nav proof. See BUILD-STATUS.md for details. Login/recovery/hosting and online friends remain paused until explicit resumption.

## Next session: remaining work from November 4 request

User asked to remember unfinished items for tomorrow, not to schedule a reminder.

Unfinished implementation, explicitly paused until the user says to resume:
- Repair/replace New Trainer signup with a real hosted account flow. Implement the simplest/cheapest recommended email/password approach, account recovery, and setup help. Apple sign-in was discussed but not selected as a requirement and does not eliminate the need for online storage/server infrastructure. No provider resources or deployment exist.
- Add friends over the internet using trainer usernames (recommended identifier; final flow can be confirmed when resumed), with real friend requests/acceptance and persistence. Current local Simulated friend previews are not this feature.
- Set up reachable authoritative friend battles, including hosting and real-network/two-device validation. Local backend and practice battle functionality are not proof of an internet multiplayer service.

Remaining verification for implemented features:
- User to install build 7 on the registered iPhone and confirm whether the ZIP-wrapped download fixes the prior Codex decoding problem. IPA signature/package/runtime checks passed; actual phone installation is unconfirmed. Preserve existing app/save.
- Physical-device gameplay, swipe-back, long-press without accidental moves, audio/haptic feel, safe areas, foreground lead-party Poké-Pet, portrait/landscape layout, and actual alternate-icon switching still need phone testing. These are validation tasks, not unimplemented UI features.

All other gameplay/UI items from the last long request, including the approved adaptive Home, welcome scene and opening animation, are implemented with production/native Simulator evidence recorded in BUILD-STATUS.md. Build 7 contains them. No automatic reminder was created. Login/hosting must remain paused even when continuing other work tomorrow unless the user explicitly resumes it.


## Implemented, awaiting release: Special Eggs, November 21, 2026

Hidden hatch milestones award mystery Special Eggs for missing egg-only families in open regions. Stops after completion and resumes with new-region eligibility. Persistent discovery popup, separate Special art/label and hatch scene, no duplicate pending families, no selling and no Special hatch self-credit. Shared Guest/account support including eggs/special-seen. All 80 targeted checks plus the portrait/small-phone/landscape browser incubation and hatch flow passed. See design/special-eggs.md and BUILD-STATUS.md. No build or publication requested/performed; matching backend required when released. Existing unrelated pending changes remain pending.

November 21 art follow-up, also implemented/unbuilt: Special Egg now has a unique navy/gold/opal sprite with no ivory star, plus matching crack stages, replacing the earlier mint recolor. Final browser asset/layout/incubation/hatch checks passed.


## Implemented, awaiting release: friend battle Lv.50, November 21, 2026

Both online and simulated friend teams use isolated Lv.50 battle copies with recalculated stats and their owned moves/training preserved. Saved levels and progression stay unchanged; setup copy and battle HUD use the normalized rule. Four targeted engine/account/Guest/friends tests and real browser battle-level check passed. See work/friend-level-50/ and BUILD-STATUS.md. Matching server release required. No build or publication performed.


## Implemented, awaiting release: battle background repair, November 21, 2026

Removed Route 21/shore black lines and indoor black speckles by fixing native indexed palette decoding and palette-bank offset. Only shore and indoor runtime PNGs changed; 25 backdrop reference/render checks, all 192 location/method mappings, 20 move-background hashes and 9 regression tests passed. Includes underwater preloading. See work/battle-background-audit and BUILD-STATUS.md. No build/publication.


## Released on Beta 1.0.21 (221), November 21, 2026

All preceding November 21 Special Egg, unique star-free egg art, friend Lv.50 and battle background sections are now released on Beta, with both pending Expedition item-target review gaps fixed. GitHub/OTA identical signed IPA verified; 658 tests and final production browser checks passed. Main remains 1.0.17. Matching server package delivered locally for manual deployment; backend unchanged. These items are no longer pending a Beta build. See BUILD-STATUS.md for provenance and evidence.

## Idle expedition controls and derived ball cap, November 21, 2026 (implemented, unbuilt)

Removed Escape Rope from the Home idle expedition card and its unused callback/style. Opening the card still provides the confirmed Escape Rope action in expedition details; Bag recall remains intact. IDLE_ENCOUNTERS is now derived with floor(IDLE_DURATION / IDLE_INTERVAL), shared by setup steppers/count, aggregate server/Guest allowance validation and new-session simulation rules. Current four-hour / 7.5-minute settings remain 32 encounters/balls. Default ball selection also respects the cap. Saved expedition rules and legacy fallback are unchanged.

Validation: all 45 idle, Escape Rope and area quest tests passed, including a new mixed-ball boundary and atomic rejection check. Browser test tests/idle-controls.spec.js passed for Home hidden action and details enabled action. Evidence in work/idle-controls/. No IPA compilation, publication, OTA update or backend deployment requested/performed.

## Candy training, Bag Collection picker and idle catch details, November 21, 2026 (implemented, unbuilt)

Candy training now shows all six selectable EV tiles, per-stat bars/values, total EVs out of 510, selected gain preview and bounded +/- quantity controls. Bag targeted items (including Rare Candy, medicine, vitamins, evolution and move items) now open the shared searchable/favorites Collection grid, then show the selected Pokémon and any required quantity/stat/move decisions on a dedicated use page. Held items use the same Collection grid. Detail-origin Bag use also chooses a recipient instead of auto-consuming; whole-party items and Escape Rope retain their own actions. Item eligibility, encounter blocking and battle-origin active-team scope remain enforced.

Idle Caught cards open read-only PokémonValues inside the expedition modal and return to the caught list. Stable encounter pokemonId matches exact individuals, with a deterministic legacy ID fallback. Shared idleView supplies preview catches with stats, types, ability and moves from the same seeded simulation on a copy; no catches/rewards are granted by inspection. Completed catches use current owned details. Requires the matching shared/server code on release for account live previews.

Validation: 75 targeted shared/Guest/API tests passed (idle, Escape Rope, area quests, Oak candy training and items). Five browser checks passed: prior Home Escape Rope behavior, six EVs and actual multi-candy mutation at 393/320/852 widths, searchable boxed Rare Candy selection/use, exact active idle catch details/back with unchanged saved party, and healing picker eligibility/use. Screenshots visually inspected; corrected a Collection CSS rule that briefly hid sprite SVGs. Evidence: work/item-flows/; tests/pokemon-item-flows.spec.js. No IPA/native compilation, GitHub/OTA publication or backend deployment requested/performed. Earlier unbuilt idle controls/cap work remains pending with this change.

## New items, daycare rate, Field Research and status HP caps, November 21, 2026 (implemented, unbuilt)

Bag and unlocked Pokémart item names now show a New badge until their information or purchase sheet is opened. Seen-item IDs persist per Guest/account trainer on this device and update across Bag/Mart without spending supplies. Locked shop stock remains hidden. New UI modules: src/item-newness.js and src/NewItemBadge.jsx; ItemInfo marks inspected items.

Raised shared BREED_CHANCE_PER_HOUR from .02 to .10. Daycare tooltip/pair descriptions derive their percentage from the same constant. Existing pair compatibility, deterministic hourly rolls, one waiting egg, 12-hour collection cooldown and catch-up cap preserved. Shared Guest/account logic requires matching server code when released.

Moved Field Research out of the collapsed Oak Lab section into Goals, with species imagery, progress, ready Claim buttons and plain in-progress status instead of dead buttons. Claimed/legacy-owned rod quests and received Eevee disappear. Existing saved progress, conditions and rewards are preserved; ready quests remain until claimed. Main claim callback moved to Goals.

Fixed cartridge HUD status rendering: clearing the HP label used to remove the rounded left edge of the HP track. Restored a separate 3-pixel cap while retaining a clean 5-pixel gap after the full status tile and keeping the entire 48-pixel HP fill untouched. Applies to poison/toxic, paralysis, sleep, freeze and burn, allies/enemies and Emerald/Johto themes. No image assets replaced.

Validation: 68 targeted shared/Guest/API tests passed, including 500 deterministic eligible pair hourly rolls validating the 10% rate, breeding/egg cooldown and Special Eggs, mart and area quest APIs. Eight browser checks passed: item seen persistence, locked-to-unlocked New shop stock and purchase sheet clearing, Field Research claiming/disappearance after reload, 24 status/theme/side combinations with exact HP pixel equality and pristine background gaps, plus prior candy grid, boxed item recipients, healing eligibility and active idle catch inspection regressions. Candy layout checks include 393/320/852 widths. Evidence: work/new-items-field-status/ and tests/new-items-field-status.spec.js. No IPA/native compilation, publication, OTA or backend deployment requested/performed. All preceding unbuilt changes remain pending together.

## Staged fishing, inline location New tags and Friends layout, November 21, 2026 (implemented, unbuilt)

Fishing rod Field Research is now one nested Fishing lessons goal with Old Rod / Good Rod / Super Rod stage indicators and only the next unclaimed rod objective visible. Claiming advances to the next stage; the chain disappears after the last reward. Existing per-quest progress, claimed flags and legacy-earned rods remain authoritative. Eevee remains a separate Field Research goal.

Location New pills now sit beside the location name, including Gym rows, instead of using the card-level absolute badge and extra top padding. Existing new-area detection, access checks and seen behavior preserved.

Friends rows now place avatar/name/presence/record above equal-width Message/Battle/Trade buttons with consistent 44px height. Unread count is a small separate badge instead of wrapping Message onto another line on 320px phones. Friend counts use a compact pill; Add a friend and battle-code summaries are smaller; incoming/outgoing request actions get their own row. Existing messages, trainer cards, challenges, trade callbacks and request actions are preserved.

Validation: six browser checks in tests/new-items-field-status.spec.js passed, including actual Guest claims through all three fishing stages and terminal disappearance, inline New placement/no extra badge row, and preceding item/Field Research/status regressions. Friends layout/actions test passed at 393/320/852 widths with identical action button widths/heights/rows, no page overflow, unread badge, trainer cards, waiting challenge state, local Message/Trade callback stubs, accept/cancel requests. Screenshots visually inspected. Initial Friends test found a ~3px primary/secondary height difference, fixed with an explicit shared height; final Friends pass is separate from the earlier six passing checks. Evidence: work/friends-location-stages/. No native/IPA compilation, GitHub/OTA publication, real friend messaging or backend deployment performed. These changes join all preceding unbuilt updates.

## Pokémart remembered category/sort dropdowns, November 21, 2026 (implemented, unbuilt)

Replaced All/TMs/Vitamins/Sell category tabs with adjacent native AppSelect controls: All, Heals, Status, TM, Vitamins, Balls, Evolution, Held; and Alphabetical, Price high, Price low, Most used. Category/sort persist per Guest/account trainer on this device across navigation and reload, with validated defaults and legacy initialSection tms support. Search still animates in place of both controls. Sell remains available through a separate Sell items / Back to shop control; sorting also applies to sales. All retains the existing Expedition Ticket-first rule. Locked stock and account item-unlock checks remain intact.

Added shared mart-browse filtering/sorting and saved itemUsage counters. Successful shared uses count actual quantities for medicines, growth/evolution items, throws, TMs, consumable held items, nonconsumable item equips, Escape Rope recalls, idle balls at settlement, and ticket actions. Purchases, sales, failed uses and idle previews do not add real use history. Legacy saves start with zero history; ties are alphabetical. Matching backend needed for account use history when released.

Validation: full npm suite ran 665 tests: 664 passed initially; the only failure was existing public/emerald/maps/forest.png returning empty reads despite a 736180-byte filesystem size. Atomically restored its exact verified release copy, manifest SHA-256 2a3bbd62528b5268a24ad862a4648617b368cb3d12f5a453f657357c509b0915. All three sprite/provenance tests passed on targeted rerun; no artwork changed. New mart-browse tests cover all categories/sorts, preference isolation/corruption recovery, actual use quantities, rejected uses, and purchase/sale exclusion. Browser flow passed: exact option lists, healing/status filtering, price/Most used ordering, leaving/reopening, reload, search, Sell and restoring Shop; layouts checked and visually inspected at 393/320/852 widths. Evidence: work/mart-browse/. No IPA/native compilation, GitHub/OTA publication or backend deployment performed. All previous unbuilt work remains pending with this change.

## Released Beta 1.0.22 (222), November 21, 2026

User explicitly requested the new fixes and Beta IPA/GitHub/OTA publication. Removed Oak’s Next up duplicate card and included its project back in the normal project list. Active/idle all-fainted errors now read exactly “Your party is fainted! Heal up before exploring”. Egg origin marks are 14px spotted glyphs matching the favorite star footprint, opposite favorites at the top right of Collection cards. Home Eggs heading uses an accent-colored outline glyph; occupied incubators show the actual rarity sprite, including Special Eggs. Final UI scenario verifies Research removal, Home rarity art and equal mark size/opposite corners.

All preceding implemented/unbuilt changes in this chat are now included: idle controls and derived ball cap, EV training grid/steppers, Collection item recipients, live idle catch details, New item markers, 10% daycare hourly rate, staged fishing/Goals, Friends refinement, inline location markers, battle status cap/gap fix and remembered Pokémart filtering/sorting with real usage counts. Deferred roadmap work is not included.

Built once from clean committed source 3f974d6524b87e9e72ca1d45504ad38a18db15f1. Clean-source full suite: 665 passed, zero failures. Eight production browser scenarios passed against the exact bundled dist. IPA independently extracted and deep/strict signature verified, arm64, four-device Ad Hoc profile expires November 14, 2027; 3,894 bundled web files and 4,760 source files match. No Simulator or physical-device runtime check.

Beta branch and annotated tag v1.0.22-beta.222 point at that source. GitHub is a published prerelease, not Latest. Main branch stays a9095adc30c48d0563664f5f9f78c304a37888eb, Main OTA remains 1.0.21/221 and Main GitHub Latest remains v1.0.21. Independently downloaded full IPA from both Beta GitHub and Beta OTA: identical SHA-256 11ad2fc0b1907d9c300593db0a415d79ba8c767d37946caa6ae69917a4788f11, 45,886,778 bytes.

Permanent artifacts in continuation/outputs: Rivals-Version-1.0.22-Beta.ipa, verification/live reports and Rivals-Version-1.0.22-Beta-server.zip. Matching server ZIP SHA-256 c8fd6aaf8b5e53eb7740132bce8ae170cf841897f7ab831a0cfdbc9c8df900f4, 77,874,647 bytes; ZIP integrity verified and persistent server data/secrets excluded. Backend deployment remains manual; no game container changed or restarted. Evidence: work/release-1.0.22-beta/. Next new build 1.0.23 (223); recheck both branches/feeds first.

Beta GitHub: https://github.com/xPlaidx/Pokemon-Rivals/releases/tag/v1.0.22-beta.222
Beta OTA: https://edith.tailfa5a02.ts.net:10000/install/beta
