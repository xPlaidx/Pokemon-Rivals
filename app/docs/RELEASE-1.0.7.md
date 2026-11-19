# Version 1.0.7 (207)

November 19, 2026. Builds the pending sprite positioning and landscape controls from the Emerald Decomp workstation. Backend/shared gameplay rules are unchanged from 1.0.6.

## Changes

- Preserve the outgoing Pokémon's previous Y position during recall. Restore the incoming sprite to its own standing height and stop stale tweens from moving it back to its predecessor's height.
- Landscape battles keep four commands on one row, ball/shortcut controls below, and four moves in an even two-by-two grid.
- Switching, Bag items and item recipients use scrolling rows. Production review caught generic Bag styles squeezing switching names; those styles now exclude Pokémon lists. Recipient sprites have a fixed size so flex layout cannot shrink them away.
- Portrait navigation returns when the phone is turned upright. Existing four-device Ad Hoc signing is retained.

- Runtime coordinate/frame inspection additionally caught later trainer sprites falling back to the full padded image when repaint was deferred. Loaded Pokémon textures now get the 64px battle frame before events use them.

## Verification

- All 511 regression tests passed. Production Vite build and Capacitor sync passed.
- Build iOS Apps/XcodeBuildMCP built, installed and launched Version 1.0.7 on the booted iPhone 18 Pro Simulator. A native screenshot confirms the 1.0.7 release dialog. UI automation initially timed out and then exposed no actionable WKWebView controls, so interactive gameplay checks below used the minified production browser build. No native landscape-interaction or physical-device claim.
- Isolated Guest browser checks passed at 852×393 and 393×852: four command buttons, move grid, all six switch recipients, Geodude/Sandshrew player switches in both directions, Bag items and all six item recipients, scroll-to-last-recipient, no horizontal control overflow, portrait navigation restoration, and trainer Geodude fainting followed by Sandshrew's send-out and recovered controls. No page errors. Screenshots inspected.
- Evidence: work/release-1.0.7-{tests,ios-sync,ui,trainer-ui}.log and screenshots/release-1.0.7-*.png. Native build/run logs are under the XcodeBuildMCP workspace logs for November 19, 2026.
- The separately reported small brown sprite has not been reproduced or verified fixed by this update.

## Published release

Version 1.0.7 (207) is live on GitHub and Edith, source `4a2bc0da64d2e1067f91c0e6465b69833b3e2479`. Signed IPA SHA-256 `e493ee945dfcb9c2e4c11acf471f4b633ffb991b08e05da7db80036dc4295539` matches GitHub and the Edith publisher’s staged HTTPS check. The live feed reports build 207. Four provisioned devices and all 3,866 clean web bundle files verified. All 511 clean-release tests passed. Production browser checks cover player switching, trainer send-outs with the correct 64px frame, landscape controls/scrolling and portrait restoration. Final Simulator build/install/launch passed; no native landscape interaction or physical-device claim. Matching server ZIP integrity and 3,866 dist files verified, prepared only; backend/shared rules unchanged and no backend deployed. Brown-sprite report remains unconfirmed. Next planned IPA 1.0.8 (208), check releases first.

IPA: `~/Rivals-Releases/1.0.7-b207-20261119-085642/Rivals-Version-1.0.7.ipa`. Integrity report and matching server package are in `continuation/outputs/`.
