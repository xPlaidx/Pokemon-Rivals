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
