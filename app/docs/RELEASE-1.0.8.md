# Version 1.0.8 (208)

November 19, 2026. Idle Expeditions end when every expedition member faints, instead of retaining an empty party until the four-hour deadline.

## Behavior

- Shared settlement checks the deterministic progress for elapsed ten-minute encounter slots. A full wipe settles immediately at the encounter's timestamp, releases the team and preserves the unacknowledged result summary. Rewards settle once.
- A standing team keeps its original session and deadline. Running out of balls does not end an expedition.
- Account background sweeps now include running sessions, so a wipe can settle with no connected client. Sweep and foreground refresh run every 15 seconds. Guest progress resolves locally while the app is running or on the next reopening; no background execution is claimed for closed Guest apps.
- Existing completion rewards, team healing and summary review remain in place.

## Verification

Regression coverage includes Guest and server battle engines, early encounter timestamp, no additional encounters or duplicate settlement, healthy zero-ball continuation, persisted Guest refresh/reload, and account startup sweep without an authenticated request. All 514 regression tests passed. Production build and Capacitor sync passed. Isolated production-browser Guest check passed: Home finished card, early-end summary, one encounter only, persisted result after reload, no page errors. Screenshot: screenshots/release-1.0.8-idle-wipe.png. Build iOS Apps compiled, installed and launched on iPhone 18 Pro Simulator; no native gameplay or physical-device test is claimed. Signed publication verification follows below.

## Deployment

This changes shared rules and the account server sweep. The matching server ZIP is required for online accounts. Prepared packages do not imply backend deployment.

## Published and verified

Version 1.0.8 (208) is live on GitHub and Edith, source `af6db22014e08779402a07900f6f19026b15913d`. Full idle-party faint settles at its encounter timestamp without waiting for the four-hour timer; surviving zero-ball teams continue. Account sweep/foreground refresh checks every 15 seconds; closed Guest games resolve on reopening. All 514 clean-release tests passed, including both battle engines, Guest persistence and account startup sweep without a player request. Production browser Home/summary/reload check and Simulator build/install/launch passed. IPA SHA-256 `ad44cf95fcc502e2c2a87e8cb84ec3d82873c49b3f782868e9e9239d2de006c3` matches GitHub and the Edith staged HTTPS verification. Four devices, clean archive and all 3,866 web files verified. Matching server ZIP integrity, changed runtime source and 3,866 dist files verified. Online accounts REQUIRE this server package deployment; backend was NOT deployed. Next planned IPA 1.0.9 (209), check releases first.

IPA: `~/Rivals-Releases/1.0.8-b208-20261119-091917/Rivals-Version-1.0.8.ipa`. Server ZIP and integrity JSON are in `continuation/outputs/`.
