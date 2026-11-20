# Version 1.0.13 (213), local testing build

Built November 20, 2026. Not published to GitHub or Edith. Backend not deployed or restarted. Published app remains 1.0.12 (212).

## Changes

- Both Hunt Mode controls display “Hunt”.
- Hunt catches and wins continue automatically after pending move choices and confirmations. Turning Hunt off lets the current battle finish, then shows one combined summary before returning to that location. Fleeing, losing, a shiny catch or being unable to start another battle also ends in the summary.
- Summary includes battle outcomes, caught Pokémon including shinies, Pokémon and Trainer EXP, actual capped EV gains, Research, money and received items. It persists per trainer until Continue. Acknowledgment grants no rewards. Existing saved Hunt battles are included when resumed; historical battles from older builds are not fabricated.
- All battle move-learning decisions and automatic learned-move confirmations use popups, never result-card controls. Evolution presentation also pauses Hunt progression.
- Wild status chips replace the caught Poké Ball while active; the icon returns when healthy. Source-species EV yield appears below the battlefield.
- Rental choices are removed from friend/code setup and simulated battles. Legacy records remain; rental acceptance controls are disabled.
- Includes the previously pending server fix for large Collection storage requests.

## Verification

All **549 tests passed** in the final saved source. Production browser checks passed for three-battle aggregation including a catch, stopping before the final win, move-choice and automatic-learning pauses, fleeing, blackout, summary reload/acknowledgment, old-save battle recovery, rental removal and portrait/landscape EV-line placement. Guest checks made zero API requests. Actual HUD drawing passed all six status conditions and healthy restoration. Screenshots were inspected.

Final iPhone 18 Pro Simulator build, install, launch and visible Version 1.0.13 screen passed. Simulator accessibility automation timed out; no native gameplay or physical-device gameplay claim.

Signed arm64 Ad Hoc IPA: four provisioned devices; deep/strict signature verified after extraction; clean single Payload/App.app root. All **3,870 web files** match the final dist and Simulator. **332 source files** match the source manifest and preserved snapshot.

## Artifacts

- IPA: `continuation/outputs/Rivals-Version-1.0.13.ipa`
- IPA SHA-256: `4557b4ada6c6a96a3c19c2c498a842f093728c2e42daedec5ad607288c636a71`
- Matching server ZIP: `continuation/outputs/Rivals-Version-1.0.13-server.zip`
- Server SHA-256: `526dc5acda6dcc2f2a1f3dc4ab6d93eee3c453c422b5c54a99523c6f203221f1`
- Integrity and source manifest: beside the IPA.
- Source/archive/log history: `/Users/jaredarmstrong/Rivals-Releases/1.0.13-b213-20261120-testing`.
- Browser evidence: `work/release-1.0.13-*`; screenshots: `screenshots/release-1.0.13-*`.

No server deployment is needed for these frontend refinements. The included large-storage request fix needs manual backend deployment if it has not already been deployed. Publish only when requested, reusing this exact IPA. New source changes require a new build, provisionally 1.0.14 (214), checking releases first.
