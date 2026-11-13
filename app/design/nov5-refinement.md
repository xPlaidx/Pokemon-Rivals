# November 5 gameplay and presentation refinement

Source work in canonical CodexOS. User explicitly keeps signup/hosting paused. No new IPA request.

Implement native bundle audio for existing music/effects/cries, preserving mute, source loop bounds, hidden/foreground cleanup and browser fallback. Use Apple Design for continuous back gestures, previous-page backdrop, velocity-aware spring completion without a reset flash, and retained top-notice entry/exit; generic notices 7.5s, ordinary level notices 4.5s, unlock notices 13s.

Align genders with names; larger starters/shorter region passes and Kanto flavor caption; known location sightings -> Dex -> same location. Native source trainer back frames and send-out before self Pokémon; capture absorption/drop/three rocking cycles/authoritative catch or breakout. Every successful active catch gets a stats popup, including duplicates; user confirmed idle catches stay grouped.

Landscape battle: hide header/heading/footer, fixed left field and tabs below, right-only control scrolling. Preserve portrait/other-page navigation. Live idle countdown keeps the original deadline during same-location active play. Idle settlement never alters active chain/counts, but tracked species receives its live chain boost. Other species stay base. Favorites editing belongs inside Bag, upper right; Home counters aligned.

Verification in progress. Unit/API 68/68 pass. Initial native build/launch and playback starts confirmed. Production test failures found inherited sticky landscape offset (fixed), old 5s introduction timing (test updated), inert snapshot presence during settling (gesture helper now waits for completion), and old Home height spacing (tightened). Check BUILD-STATUS.md for final evidence before calling complete.

## Completed verification

Implemented and verified as recorded in the November 5 BUILD-STATUS entry. Final 68 unit/API tests pass; 18 distinct production touch flows have passing evidence, with final focused 8/8 plus artwork/capture 2/2 and gender/catch/gesture/landscape 4/4 passing. Final native build/launch and 1,108 runtime file match pass. Native audio starts verified in Simulator logs; actual iPhone audio requires retesting. No new IPA or account/hosting setup.
