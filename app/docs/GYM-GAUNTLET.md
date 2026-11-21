# Gym gauntlets, November 20, 2026

Unreleased work based on local Version 1.0.13 (213). No IPA, GitHub update, OTA publication, backend deployment or version-number change.

## Behavior

- Every Gym lists its full existing trainer roster in order, followed by its leader. Defeated steps remain visible. Only the next opponent is enabled, including in Simulated mode. Olivine retains its authentic leader-only roster.
- The first battle begins a persisted `gymRun`; progress belongs to this attempt, not lifetime trainer wins. Leaving or losing resets the sequence. Existing badges and lifetime rewards/history remain intact.
- HP, PP, status and fainted conditions persist without passive recovery. The displayed condition clock also stays paused. Bag medicine, PP items, held items and ordinary between-battle item actions remain manual.
- Party membership stays fixed. Party reordering and battle switching remain available. Storage transfers, active-member release/trading and Day Care deposits cannot change the lineup. Hatchlings, returning Day Care Pokémon and bonus Shedinja go to storage during a run.
- The location Back button and back swipe open “Leave the Gym?” with Stay in Gym and Leave and reset. Canceling, backdrop dismissal or dismissing the warning leaves progress untouched. A live battle must be finished or forfeited first.
- Visiting Bag, Pokémon or other informational tabs does not itself change the expedition location. Reopening Expeditions restores the active Gym. Unrelated battles, new expeditions, Safari, League, shopping, Lab/Oak actions, Center healing and region changes cannot bypass the run.
- Continue starts the next battle when the player is ready, allowing item use first. Closing/reopening the app preserves an unfinished run.
- Rematches use the same full sequence. Existing badge requirements, cooldown and stronger leader party remain. A rematch ticket is charged once at the first battle, never again at the leader. First-time runs remain free and use the existing three-member leader requirement at entry. Finish any idle expedition before starting, matching League exclusivity.

## Defaults pending user clarification

The user was asked whether to include rematches and whether app restarts should preserve runs. In the absence of a reply, implemented all Gyms/rematches, retained earned badges, used manual Continue between battles, and preserved unfinished runs across reopening. No release approval is inferred.

## Verification

- 556 unit/API tests passed, including all 24 Gym sequences in ordinary and Simulated state, real Guest battles/reloads/items/loss/retry, fixed-party and hatch behavior, and a temporary account server with restart and invalid request checks.
- Production web build passed. Existing large-chunk advisory remains.
- Production browser check passed against the minified build: complete roster/next-only locks, cancel/confirm, real touch back-swipe, first-tap Stay, Bag return, reset and zero Guest API calls. Checked 393px portrait, 852px landscape and 320px horizontal overflow. Screenshots reviewed.
- Final Debug iPhone 18 Pro/iOS 27 Simulator build, install and launch passed using XcodeBuildMCP, without signing or IPA packaging. Runtime screenshot captured. Native accessibility snapshot exposed no actionable controls, so no native Gym gameplay claim.
- Simulator source/build products are isolated in the local `gym-work` copy and `/tmp/rivals-gym-sim-build`; canonical source is synchronized using SHA-256 verification. Published iOS version remains 1.0.13 (213).
- No physical-device gameplay claim. Account behavior requires deploying the matching backend when separately authorized.

Evidence is stored in `work/gym-gauntlet-20261120/`. The repeatable browser check is `tests/gym-gauntlet.spec.js`.
