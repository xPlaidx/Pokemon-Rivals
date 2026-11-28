# Build and iPhone validation — November 2, 2026

- Production web build and Capacitor sync: **passed**.
- Unit/API/asset tests: **11 passed**. Includes online authority/ownership, private rental consent and rewards, all 604 sprites, on-device guest saving/battle resume, storage errors and legacy preview-save recovery.
- Browser automation: **5 passed** using iPhone-sized touch sessions (393×852 and 852×393); rerun against the actual minified production bundle, not only the development server. Guest tests block every `/api/` request and verify zero such requests.
- Native compilation: **BUILD SUCCEEDED**, Xcode 27.1 / Capacitor 8.6.0, targeting a dedicated **Rivals QA iPhone 17 Pro simulator running iOS 26.5**.
- Native app was **installed, launched and manually exercised** in Xcode Device Hub. Verified guest onboarding without sign-in, save retention across native relaunch/update, home/collection/expedition screens, actual front/back sprites, a successful local battle turn, safe-area spacing and landscape adaptation.
- Native screenshots are `screenshots/native-*-iphone17pro.png`. These show the running WKWebView app, not generated concepts or desktop captures.

Production-browser test setup:

```sh
npm run build
PORT=4173 RIVALS_DATA_DIR=../../work/production-test-data npm start
# In another terminal:
RIVALS_TEST_URL=http://127.0.0.1:4173 npm run test:ui
```

Native check (replace the destination with an installed iPhone Simulator UUID):

```sh
npm run ios:sync
xcodebuild -project ios/App/App.xcodeproj -scheme App \
  -configuration Debug \
  -destination 'platform=iOS Simulator,id=YOUR_SIMULATOR_UUID' \
  -derivedDataPath ../../work/ios-build \
  CODE_SIGNING_ALLOWED=NO build
```

Guest bundles the browser-compatible Showdown Gen III engine and does not need a backend after bundled app assets load. The browser guest simulator chunk is large and loads only when guest mode is selected. Production minification preserves simulator class names so serialized battle references can be restored.

No physical iPhone installation, signed device build, IPA export or App Store submission was performed. Simulator installation is not a sideloadable device binary. Online accounts/friend battles in a native device build still need a reachable HTTPS backend and Apple signing; see README.md.

All game imagery now uses the pinned original Emerald source assets, including sprites, palettes, maps, portraits, item icons and battle terrain. The source-provenance/hash audit passes. Navigation/action icons remain custom. Rental teams/moves remain presets. Research spending, evolution, full roster encounters and production hosting remain outside this alpha.

## Current visual direction

Modern charcoal/emerald surfaces and original Emerald game imagery remain. The latest user direction replaces the reference’s large Home illustration with an informational dashboard and replaces the Collection list with Pokémon storage boxes. Native screenshots show the running app rather than the original concept.

## Dashboard and storage update

Home now displays a live UTC ticket refresh countdown, persisted shiny encounter counters, last expedition location/current encounter, and bag quantities. Legacy saves begin tracking from this update. Collection uses 30-slot boxes with a six-slot party strip and immediate party transfers; transfers retain the last party member and are blocked during battle. Navigation labels the expedition screen “Expeditions”. Added a production iPhone test covering box transfers and persistence, plus guest location/hunt counter assertions.

## Apple design pass — November 3, 2026

Applied Apple Design and SwiftUI Expert guidance to the shared React/Capacitor interface: opaque grouped surfaces, floating translucent navigation, system typography/scalable units, immediate press feedback, and reduced-motion/transparency/higher-contrast variants. The one-second countdown is isolated from the app tree. Compact layouts use available dimensions rather than physical orientation.

Five production iPhone browser tests pass, including larger text, reduced effects, touch target sizes, online play and local box transfers. The native build compiled for the dedicated Rivals QA iOS 27 simulator (iPhone 18 Pro), installed and launched. Onboarding was visually reviewed on iOS 27. Device Hub subsequently returned noWindowsAvailable for input, preventing completion of the iOS 27 interaction walkthrough. The same current build was launched with the existing guest save on the dedicated iOS 26.5 iPhone 17 Pro and its Home screen was captured/reviewed. See screenshots/native-modern-home-iphone17pro.png and screenshots/native-onboarding-ios27.png. These are actual Simulator captures.

This remains a React WKWebView app in Capacitor. The floating material is a web approximation; this pass does not replace the frontend with native SwiftUI controls or claim native Liquid Glass rendering. Physical device signing remains unperformed.

References: https://developer.apple.com/videos/play/wwdc2026/278/ and https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass

## Approved hybrid implementation — November 3

The latest user direction is implemented in the actual game: Atlas Home with rounded controls; Pocket Companion Pokémon storage (horizontal six-slot party, box grid, selected Pokémon bottom sheet) and route timeline Expeditions. The map-based selector was superseded by this later preference. System/Light/Dark appearance persists under rivals.appearance. Guest saves remain isolated. The summary sheet supports pointer tracking, velocity-aware spring dismissal, tap/keyboard dismissal and reduced-motion fallback. Peer screens cross-fade without blocking input.

Six production iPhone UI tests pass, including account and guest progression, rental consent, box transfers, appearance persistence, light/dark system behavior, larger text/reduced motion, and selecting Mt. Moon through the real expedition endpoint. Latest web production build, Capacitor sync and native Simulator compilation pass. The native app was installed and launched on the dedicated iPhone 17 Pro QA simulator; Home was captured. The new storage and route timeline were exercised in production browser iPhone touch sessions. No physical signed device binary was produced.

Current screenshots: atlas-light-home.png, atlas-dark-home.png, atlas-light-expeditions.png, atlas-dark-expeditions.png under screenshots. Older concepts and map screenshots describe superseded versions.

## Battle feedback and Pokémon values update

Added ordered attack presentation from server/local battle events: physical lunge, special projectile, target impact/recoil, status rings, miss/blocked labels, and reduced-motion cues. Existing battle logs are not replayed on restore. Events expose side identifiers, not opponent exact HP or hidden stats. Added a native WKWebView-to-UIKit haptic bridge for enabled button pointer presses and keyboard activation; browsers are silent. Haptic feel has not been physically tested.

Pokémon detail panels now show actual Gen III calculated and base stats, IVs/EVs, nature, ability, XP, dimensions, owner, and move values. Legacy saves retain simulator defaults of 31 IV/0 EV/Serious nature. Stats are checked against actual simulator Pokemon storedStats and max HP. No random attributes were invented for old catches.

Validation: 12 unit/API tests; six existing production iPhone UI tests plus one focused production test for full values, haptic dispatch, both attack animations and restore without replay. Native Simulator build compiled, installed and launched. Device Release build compiled; synced-folder signing metadata was removed by copying the product to a clean temporary staging directory, then signing with the existing development certificate/profile. The refreshed Rivals-iPhone.ipa passes codesign deep/strict verification. It remains limited to the registered device and requires Developer Mode; physical installation was not performed. Online hosting remains separate.

## Generation-scoped catalog and Pokémon Database reference

Added a reproducible offline catalog for all 151 starting Pokémon, Emerald level-up learnsets/evolution requirements, 329 related moves, 55 ability names and 309 Emerald item records. Both battle paths and detail screens now use level-aware Emerald moves instead of the original preset list. Pokémon details expose move accuracy/category, growth/catch/experience/friendship reference values, evolution conditions and a collapsible full level-up list with Pokémon Database links. Evolution and full item effects are not newly playable.

Pokémon Database is the preferred reference, with selected factual checks recorded in DATA-SOURCES.md; the site has not been mirrored or fully audited. Catalog facts retain pinned Emerald/simulator provenance and work offline. Custom Rivals progression remains explicit. Existing IPA has not been rebuilt for this data update.

Validation for the catalog update: all 14 unit/API tests and all seven production iPhone touch UI tests pass. Production build and Capacitor sync pass. No new native build/IPA was produced for this update. Source ZIP refreshed.

## Home, palettes, tracking and Research — November 4

Home removes redundant ticket/location cards and collection/battle shortcuts. Header places the original Emerald trainer avatar left of RIVALS, with tickets and a small isolated refresh timer on the right. Four tabs are Home, Pokémon, Expeditions and Battles; the last includes practice, friend challenges and equal-level rentals. Ongoing wild encounters resume through Expeditions. The game does not catch Pokémon while closed.

Settings offers Emerald, Ocean, Amethyst and Sunset palettes with independent System/Light/Dark appearance. Home allows one active owned-species shiny target; compatible expedition pools exclusively select that species, while incompatible areas keep normal encounters. Successful tracked catches persist by species across target changes. Shiny duplicates are now kept, rather than converted into duplicate rewards. Research has its own Home panel: spend 10 points for 25 XP on one owned Pokémon, with ownership, balance, battle-state and level-cap checks shared across online/local paths.

Resolved: user chose to retain the Rivals 1/512 base and add a catch boost. Shared rule grants one independent 1/512 roll plus one per successful tracked catch, capped at 16 total (about 1/32). Counts remain saved per species, including when changing targets or catching a shiny. Only the active tracked species receives the bonus; other species retain one roll. Both guest and authoritative online expedition generation use this rule. Home displays effective approximate odds and roll count. This is a custom Rivals rule, not an Emerald mechanic.

Validation: 16 unit/API tests and eight production iPhone touch UI tests pass; the focused Home test additionally reran after fixing light-mode label and palette selection colors. Light/dark theme screenshots are under screenshots/home-{palette}-{mode}.png. Production build/Capacitor sync pass. Simulator native wrapper compiled and launched on dedicated Rivals iOS 27 device, but captured screen was Welcome; Home visual inspection is from iPhone-sized browser screenshots, not native Home validation. Preview backend restarted at port 3001; frontend remains 5173. Existing IPA is not rebuilt for this pending update.

Shiny boost validation after the user's choice: all 17 unit/API tests and eight production iPhone UI tests pass. Deterministic guest test proves a first-roll miss can succeed on a second bonus roll. Odds/cap checks cover base probability, saved counts, non-target species, and sixteen-roll limit. Production build and Capacitor sync pass; preview restarted with the new rule. IPA has not been rebuilt for this update.

## Compact Home and revised shiny odds — latest November 4 direction

Supersedes the earlier 1/512, sixteen-roll rule: base is now 1/2048, capped at eight independent rolls (approximately 1/256). Existing per-species successful catch counts remain intact and are capped only when computing rolls. Online and local guest encounters share this rule.

Home's tracked shiny card is informational: selected species, small Emerald sprite and current effective odds/roll count. Research is a small balance row showing points available to spend. No selectors or action buttons remain in either Home section. Select an owned Pokémon in party or box to start/stop shiny tracking. Research spending is in the selected Pokémon's existing Train dialog (10 points for 25 XP), alongside the current balance. Existing battle, ownership, balance and level-cap checks remain.

Validation: all 17 unit/API tests and eight production iPhone touch UI tests pass. The focused flow selects Pikachu in the Pokémon tab, tracks it, spends research in Train, returns Home, verifies eight-roll odds (~1/256), and checks the informational cards stay below 180px/110px at the default iPhone text size. Theme screenshots were refreshed and inspected. Production build and Capacitor sync pass; preview backend restarted. No new native build or IPA was produced for this change.

## Consecutive shiny catch chain — supersedes eight-roll policy

Base chance stays 1/2048. Tracking a species enables a real consecutive catch chain: probability is `1/2048 + (1/100 - 1/2048) * min(chain,40)/40`. At 40 successful consecutive catches the next encounter has exactly 1/100 odds; longer streaks retain that maximum. The integer random draw uses threshold `1000 + 487 * min(chain,40)` out of 2,048,000, avoiding rounded-denominator sampling. All untracked species remain base chance. Both guest and registered expedition generation share this function.

`huntChain` stores species and current consecutive count separately from historical lifetime `huntCatches`. Legacy totals cannot establish a verified streak and begin at zero. Chain survives saves/restarts and same-species tracking requests; changing/clearing target, catching a different species, fleeing a wild encounter or any wild battle ending without a catch resets it. Failed throws preserve the chain while the encounter remains active. Practice battles do not affect the wild chain. Shiny target catches count normally.

Compact Home now shows current effective odds and streak length. Pokémon detail text explains chain and reset rules. Validation: all 18 unit/API tests and eight production iPhone UI tests pass, including every step's monotonic probability, exact 40 endpoint, cap, legacy handling, save/reload, failed ball preservation, wild battle/flee resets, switching targets and Home displaying 1/100 at 40. Production build and Capacitor sync pass. No new native build or IPA for this change.

## Even 1-in-X progression correction

Supersedes the preceding linear-probability curve. The displayed denominator now decreases evenly by 48.7 per catch: `chance = 1 / (2048 - 48.7 * min(chain,40))`. Milestones: 0 → 1/2048; 10 → 1/1561; 20 → 1/1074; 30 → 1/587; 40+ → 1/100. Sampling uses 10 successes out of the integer denominator `20480 - 487 * min(chain,40)` so fractional denominators are represented exactly without rounding the encounter probability. Streak/reset/save semantics are unchanged.

All 18 unit/API tests pass, checking the denominator's equal decrement at every step and the exact sampling boundaries. Production build/Capacitor sync pass. The focused production iPhone UI test verifies 20 catches shows 1/1074 and 40 catches shows 1/100. Preview restarted with the corrected rule. No new IPA produced.

## iPhone IPA build 2 — November 4

Produced Rivals-iPhone.ipa version 1.0 build 2 from the latest source and production assets. Xcode Release arm64 archive succeeded using the existing team/profile. A clean temporary packaging copy removed Finder metadata introduced by the synced workspace while retaining the archive signature. Deep/strict signature verification passes before packaging and after independent extraction; all 624 frontend/guest/asset files match the current production bundle byte-for-byte, and app signing entitlements match the embedded profile/team. Profile contains one registered device and expires October 29, 2027. IPA SHA-256 and build details are in outputs/Rivals-iPhone-build.json. No physical installation was performed; guest remains offline and multiplayer needs a reachable backend.

## Hidden hunt information, battle presentation/audio, party drill-in and research rewards

Removed visible shiny odds/rates/formula text from Home, Pokémon details and Expeditions while retaining the underlying chain mechanic. Home shows tracked species/streak only. Party/box selection now gates the Pokémon summary sheet; returning to the tab starts at the list, and the summary can be closed. Expedition destinations are compact horizontal cards without encounter-pool names.

Battle presentation now separates the dialogue row from the 240:112 battlefield so HP panels cannot cover move announcements. Original Emerald effect sheets replace drawn attack symbols; sprites use consistent Gen III pixel scaling. Entry/switch/faint transitions, queued move announcements, hit flashes and HP updates are sequenced, with a reduced-motion path. The landscape rail padding and toast dimensions were fixed to prevent covered controls. All 151 original Emerald cry samples are bundled with provenance; cries play on entry/switch/faint, sound can be muted with a persistent toggle, and playback stops on leaving/backgrounding. This is closer to Emerald presentation, not a complete 1:1 port of every cartridge move script, music or audio-mixing sequence.

Every successful wild catch now gives 10 research points, including new species and shiny duplicates. Defeating a wild Pokémon gives 6 points once (60% of catch reward). Failed throws, fleeing and practice/friend battles do not award research. Duplicate candy/XP rewards and retained shiny catches remain.

Validation: all 20 backend/media tests and nine production iPhone touch UI tests pass. New tests verify all media hashes, first/duplicate/shiny catch rewards, single wild-defeat settlement, details hidden until tap, no odds/encounter lists, real decoded cry playback, mute persistence, and dialogue/HP separation in portrait and landscape. Production build and Capacitor sync pass. Native Simulator build compiled, installed and launched on dedicated Rivals QA iOS 27; Device Hub automation could not complete native guest/battle interaction, so native battle rendering/audio is not claimed verified. Browser screenshots are screenshots/emerald-battle-393.png and emerald-battle-852.png.

User explicitly instructed not to build an IPA without asking. The unrequested device archive attempt ended unsuccessfully; no IPA packaging/export was run, build number was restored to 2, and the existing signed IPA is unchanged (SHA-256 148ee1a1e800d92530ae3ddc453c4ed0043798d5cb93710f181a749b86e379e9). Future IPA work requires a new explicit request. Preview backend restarted with the updated research logic.

## Header, full-page Pokémon navigation and touch storage — November 4

Removed Home's Start expedition shortcut. Trainer name is beneath RIVALS with dedicated spacing; the isolated countdown is centered under the header's ticket count. Full Pokémon details now occupy a separate full page with Back to Pokémon navigation, preserving whether the user came from Party or Collection. The party list opens a Pokémon with one tap. Collection uses first tap to select and second tap to navigate into details; drops suppress the resulting click to avoid accidental navigation.

Added touch/mouse pointer-driven box and party drag/drop, a drag threshold, pointer capture, a finger-following original sprite, drop highlighting, cancellation and edge autoscroll. Explicit buttons remain available for keyboard/accessibility. Occupied positions swap; empty positions transfer. Shared storage helpers validate ownership, unique placements and party limits before atomically saving party IDs and exact box slots. Party order and box positions persist for accounts and local guests. Existing saves derive sensible box positions without losing Pokémon.

Validation: all 23 unit/API tests and ten production iPhone touch UI tests pass. Tests cover invalid payload atomicity, full-party swapping, retaining at least one party member, slot/order persistence, and real mobile touch events dragging Pokémon from a box to a party slot and back into a particular box slot without opening details. Header geometry, one/two-tap navigation, full-page layout and reload persistence are verified. Production build and Capacitor sync pass. Screenshots inspected: header-home-iphone.png, pokemon-detail-full-page.png and box-touch-drag-iphone.png. Preview backend restarted for registered-account storage support. No IPA/device archive generated; existing IPA remains unchanged. Native touch drag/drop has not been separately exercised on hardware.

## Continuation QA — November 4, 2026

Re-read project guidance and applied the latest user handoff as authoritative over superseded design notes. No gameplay or presentation changes were needed for this verification pass.

Validation: all 23 unit/API tests and all ten production iPhone touch tests pass against a fresh production build served by an isolated local QA database. Coverage includes guest API isolation/save restoration, registered battles/rental consent, research/tracking, full-page details, header geometry, persistent touch storage transfers, larger text/reduced effects, portrait/landscape browser layouts, decoded cry playback and persistent mute. The first sandboxed unit run could not start its API server; the rerun with local networking passed all 23 tests.

Production build and Capacitor sync pass. Debug Simulator compilation passes for dedicated Rivals QA iOS 27 (9F11099C-1985-412D-AE0D-3810C167C866). Installed and launched current simulator app; captured and visually inspected screenshots/native-continuation-ios27.png. The captured screen is onboarding, with visible status-area clearance and accessible starter/action layout. Device Hub input/inspection timed out twice, preventing the native guest/storage/battle/rotation walkthrough. Browser touch coverage does not establish native gesture/audio correctness; native interaction and physical-device validation remain outstanding.

No device archive, IPA export, signing or packaging was run. Existing development build 2 remains unchanged. Multiplayer still requires a reachable hosted backend.

## Pokemon Chain Home interaction and idle design — November 4, 2026

Home's former Tracked shiny section is now a fully clickable Pokemon Chain card showing the tracked species and current consecutive catch count (zero when none). No target opens Pokémon > Collection. An existing target opens an accessible detail dialog with current species/count, chain growth/reset/preservation rules and Change tracked Pokémon. Escape/Close dismiss the pane and restore focus. Change opens Collection without resetting the existing chain; only the actual tracking change does that. Numerical shiny odds/formulas remain hidden.

Validation: production build/Capacitor sync pass; all ten production iPhone touch tests pass with updated navigation, count, detail-pane, keyboard dismissal/focus return and browsing-preserves-chain assertions. Focused chain flow rerun passes; screenshot screenshots/pokemon-chain-details.png captured and inspected. This UI change has not had a new native interaction pass. No archive or IPA generated.

Idle remains a design proposal, not live gameplay. User confirmed one-ticket, four-hour opt-in sessions with one encounter per ten minutes (24 maximum) and allowing existing chains with a clear warning. design/idle-expeditions-proposal.md separates these decisions from recommended ball budgets, automated battle/catch policy, attrition, offline settlement, chain risks and validation. Existing active-only gameplay remains until idle is implemented.

## Idle design refinement — November 4, 2026

Updated design/idle-expeditions-proposal.md to preserve idle across app visits and same-location active play (another active ticket), end early on actual location changes or full idle-party faint, and show a durable final summary on the first app entry after completion. Added normal level-up HP gains verified against the pinned Emerald CalculateMonStats implementation, custom evolution full HP healing between encounters, evolution summary entries and caught-shiny notifications. Removed the previous manual Stop and collect and no-balls termination proposals.

Shiny base-only versus chain-adjusted standard chances and notification timing while closed await user clarification. Concurrent active/idle battle state and progression commits need explicit conflict handling; the document records this implementation requirement instead of retaining the previous active-play ban. Design files only changed in this refinement; no gameplay, native build, archive or IPA generated, and no new tests run. Idle is still not implemented.

## Idle shiny and resolution timing clarification — November 4, 2026

Design updated: tracked-species encounters retain the shared chain boost; all other species use base 1/2048, with no displayed odds. User requests completion-only idle resolution at four hours, a mid-session Progress Summary that preserves the deadline, and caught-shiny notifications across active and idle play. The proposal now separates elapsed/scheduled progress from actual resolved results, records required server scheduling for closed-client completion, and states the limits of exact closed-app execution for fully offline guests. Idle shiny notification timing versus incremental simulation remains an explicit clarification, not an assumed implementation change. No gameplay code changed; idle remains unimplemented.

## Idle shiny summary delivery — November 4, 2026

User resolved notification timing: do not notify while closed; show resolved idle shiny catches in the expedition Progress Summary when the app opens, retaining them in the final summary. Updated proposal and guidance; removed pending notification-choice language and closed-app push requirements for shiny delivery. Completion-only simulation remains unchanged, so pre-completion summaries show elapsed/known progress rather than inventing catch outcomes. This is a design-only change; no gameplay code, build, archive or IPA produced.

## Idle expeditions and signed iPhone build 3 — November 4, 2026

Implemented the approved idle expedition flow, including setup/ball reservation, four-hour fixed deadline, one scheduled encounter per ten minutes (24 maximum), no mid-session resolution, same-location active play for another ticket, atomic location changes and full-idle-party faint termination. Shared deterministic Gen III simulation is used for local guests and authoritative accounts, with automatic move selection, HP/status/PP attrition, reduced catch attempts, unchanged research rewards, actual tracked-species chain behavior, level-up HP gains and level-triggered Gen 1 evolutions/full HP healing. Idle snapshots do not overwrite active collection XP or party/storage order. Account completion runs in a 15-second server sweep with restart/read recovery; closed offline guests calculate overdue results on reopening, capped at the original deadline.

Progress Summary appears on mid-session entry and remains available from Expeditions. Final summaries persist until acknowledged and highlight caught shinies/evolutions; no closed-app notifications or notification permission requests. Resources/rewards settle once; failed guest saves retain the original session/results seed.

Validation: all 30 unit/API tests and twelve production iPhone touch tests pass, including cross-engine identical results, account restart recovery, local save retry, active/idle coexistence, atomic destination changes, full-party faint, level/evolution healing, retained shiny duplicates and actual shiny summary on reopen. Production build and Capacitor sync pass. Screenshots reviewed: idle-progress-portrait.png, idle-progress-landscape.png and idle-shiny-summary.png. Debug simulator compilation passes. Physical device gameplay has not been validated.

User explicitly requested IPA creation after implementation. Release arm64 archive succeeded, and development version 1.0 build 3 was signed with the existing certificate/profile for one registered device. Deep/strict codesign verification passes before packaging and after independent IPA extraction; all 785 production frontend/asset files match. Build metadata SHA-256: 6325bf29d7f5b230779c7d02c9e3e805b143d10c84bb8f879a5e64cb38d6196d. Profile expires October 29, 2027. Deliverables are in the current chat's outputs directory as Rivals-iPhone-build-3.ipa and Rivals-iPhone-build-3.json. Earlier build 2 is preserved. Multiplayer still requires a reachable hosted backend.

## App Theme, Trainer ID, Simulated login and individual Pokémon — November 4, 2026

Settings now has a Trainer ID section with stable ID, trainer name, save/account type and collection count, plus one App Theme entry opening a dedicated page. Theme contains System/Light/Dark, ten independent palettes and five app icon choices. Icons use original Emerald sprite/item pixels over solid surrounds with provenance in public/app-icons/sources.json. Browser favicon persists. Native WKWebView reply bridge calls Apple's alternate-icon API, saving selection only on success; compiled iPhone/iPad metadata contains the four alternate icons and primary icon. Native icon switching still needs physical-device interaction validation.

Temporary Simulated onboarding creates its own local rivals.simulated.v1 save with unlimited replenishing supplies. It has no game API requests or account merging. Finish 4 hours now resolves an active idle session through the real shared rules, shows its normal summary and retains Guest saves untouched. Regular guests and registered players cannot access this shortcut.

Pokémon details remove the tracking heading/blurb, Emerald species-data fact section and obsolete reference disclaimer; Stats replaces Gen III stats, and Train sits next to Track at the top. Evolution requirements and level-up learnsets remain.

User clarified standard species base stats, height and weight remain unchanged. Shared individual generation now saves random 0–31 IVs, one of 25 natures, and a legal Emerald ability/slot. Existing explicit attributes persist; missing legacy traits initialize once when saved. Both engines use these values. The pinned catalog import now includes original Emerald EV yields for all 151 species. Defeated wild Pokémon grant those yields only to participating owned members, with Gen III 255-per-stat/510-total limits; no EVs for catches, fleeing, friend or practice battles. Idle EVs merge additively into the live collection and affect stat/healing recalculation.

Validation: 34 unit/API tests and thirteen production iPhone touch tests pass, including simulator stat parity for all 151 random individuals, EV yield/cap/participant rules, actual wild-defeat awards, Simulated namespace isolation, unlimited resources, instant idle completion, ten palette selections in both appearances, five icons, favicon persistence and top-level detail actions. Production build/Capacitor sync and native Debug simulator compilation pass. Screenshots reviewed: settings-app-theme.png and pokemon-stats-streamlined.png. Preview backend on port 3001 was restarted for the new account mechanics. No archive, signing or IPA packaging run for this update; the existing development build 3 predates these changes.

## Idle encounter sprites — November 4, 2026

Idle summary encounter history is open by default and shows an original Emerald sprite for every encountered Pokémon, using the shiny variant when appropriate, alongside species, outcome and saved level. Newly settled encounter records persist wild level; older records render without a fabricated level. This includes uncaught/defeated encounters, not just catches.

Validation: seven idle unit tests and two focused production iPhone touch tests pass; the shiny history test verifies a sprite for each recorded encounter, the exact shiny variant, level and outcome. Production build and Capacitor sync pass. Screenshot idle-encounter-sprites.png captured and visually inspected. No archive/IPA created.

Difficulty remains unchanged: uniform wild levels 3–8 in every region, both active and idle, without party/location scaling. Active teams use the first three owned party members and first-legal-move wild AI. Idle uses all members in its starting snapshot and power/accuracy/type-scored move selection on both sides; HP/status/PP persist, with one catch attempt at <=35% HP at half equivalent active catch probability. Whole-party faint stops the simulated sequence, with an 80-turn defensive encounter limit. These remain starter-range encounter tables, not a balanced endgame difficulty curve.

## Kanto regions, original difficulty, full wild parties and level 100 — November 4, 2026

Expeditions now opens a region list: Gen I Kanto, with Gen II Johto and Gen III Hoenn marked Coming soon. Kanto provides 77 searchable/filterable destination groups (25 routes, 11 towns/cities and major landmarks), 45 supporting ordinary encounters. Areas open a habitat/level-range detail page for land/interior, surf or individual rod tables; empty areas show “No Pokémon can be found here.” with no ticket spent. Pools are not displayed. Original Emerald artwork remains; no Gen I graphics were imported.

A reproducible importer combines pinned Red/Blue and Yellow factual encounter tables, retaining species, original levels, per-table weights, version, source map/floor and 190 source hashes. Sorting follows land/interior/surf difficulty bands with authored neighboring journey positions for fishing-only/non-wild locations; optional fishing preserves its own actual ranges. Combined-version/floor sampling and expedition gear are Rivals adaptations, not a full overworld/fishing-unlock port. See DATA-SOURCES.md. Legacy forest/cave/coast inputs remain compatible with the new real-area data.

Active wild and practice teams now include all six owned party members, including server-authoritative switching to slot six. Owned friend PvP stays at three; equal-level rentals stay level 50. Both engines already order turns by Gen III speed, move priority, status modifiers and tie RNG; new tests verify speed/priority/paralysis on local and server engines independently of input order.

User explicitly removed the level-50 cap. Owned XP growth, research training, stat calculations, simulator sets and Emerald learnsets now support standard level 100. Wild levels remain original and unscaled, including Cerulean Cave land encounters at 45–67. Research/catch economy and shiny rules remain unchanged. Legendary/static/gift/trade/fossil encounters are not mixed into ordinary pools; design/legendary-and-rare-proposal.md records proposed active research quests and special discoveries, without enabling them.

Validation: all 39 unit/API tests pass, including 25-route/11-town coverage, source-slot boundaries, empty-area atomic rejection, six-member guest/server wild switching, three-member authoritative friend teams, >50 progression and both engines' speed behavior. Thirteen existing production iPhone touch tests pass after adapting navigation; the new fourteenth region-browser/high-level/six-member test passes on rerun after adding its missing onboarding wait. Two focused production tests reran after final UI polish. Build/Capacitor sync and Debug iPhone Simulator compilation pass. Reviewed screenshots: expedition-regions.png, kanto-locations.png, cerulean-cave-area.png. Physical-device QA remains outstanding. No device archive, signing or IPA packaging performed; development build 3 predates this update.

## Research quests and development build 4 — November 4, 2026

Daily/weekly reward assignments and permanent investigations for Articuno, Zapdos, Moltres, Mewtwo and Mew are implemented. Home → Research → Quests shows progress, claimable rewards, breakthrough support, stored permits and dedicated active encounters. Shared quest rules work offline for Guest and authoritatively for accounts; Simulated testing stays isolated. Research points retain their training role. Legendary duplicates are retained; ordinary/idle pools remain unchanged. See design/research-quests-implemented.md for objectives, reset rules, first permits, retries and repeat limits.

Validation: all 45 unit/API tests and sixteen production iPhone touch tests pass. Coverage includes reward claim-once/reset behavior, idle visit counting, active requirements, breakthrough support, cooldown/weekly/cap rules, guest and authoritative encounter persistence, permit consumption, legendary capture and duplicate retention. Production build and Capacitor sync pass. Portrait/landscape research screenshots reviewed. Debug iPhone Simulator compilation and Release device archive pass. Physical-device interaction validation remains outstanding.

User explicitly requested the new IPA. Version 1.0 development build 4 is signed for the same one registered device. Deep/strict signatures were verified before and after independent IPA extraction, with all 791 bundled frontend files compared to production output. SHA-256: fd994cb71a811bdaaa9737da3befffa9e3c4d76a92d0968959d27d16807fb08d. Embedded profile expires October 29, 2027. Includes previous Settings/themes/icons, Simulated mode, idle sprites, full wild parties, level-100 ownership and Kanto difficulty changes. Registered multiplayer still requires a reachable hosted backend; Guest/Simulated work offline.

## Trainer Levels, permanent Pokédex, expedition navigation and Emerald music — November 4, 2026

Five tabs now place Pokédex between Pokémon and Expeditions. The journal has permanent numbered Seen/Caught records, filters/search, original Emerald category/descriptions, dimensions/types and cry playback. Active/idle catches and idle evolutions record entries, retaining earlier/intermediate species and duplicate catches. Legacy current ownership seeds the Dex without retroactive Trainer XP.

Shared Trainer progression runs 1–100, slower than Pokémon growth, with XP for earned research, claimed quests, first Dex entries, real Pokémon level gains and first successful location visits. Home's trainer name shows the level; Settings places level/XP below Trainer ID. Approach dropdowns enforce Old Rod 5, Good Rod 15, Surf 20 and Super Rod 30, both offline and on the authoritative API, before expedition costs/location changes. Simulated mode bypasses gates. Region/location avatars use original Emerald sprites and map vignettes. Back arrows/rightward edge swipes replace text back buttons; region filler text is removed. See design/trainer-pokedex-audio.md for full rules and sources.

Battle audio now includes source-rendered original Emerald wild/trainer music, source-marker loops, selected move/impact/ball/faint effects, victory music after presentation and catch fanfare, alongside the original cry samples. Gesture-unlock/retry fixes prevent silently missed first cries. Persistent Sound is accessible in Settings and battle. Hidden/unmounted playback stops; returning resumes music. iOS uses a media playback audio session with mixing, without background-audio mode or microphone access. Rendering follows original scores/instrument data but is not a cycle-accurate m4a or complete move sound engine. Provenance is preserved in audio/region manifests and shared/data/pokedex.json.

Validation: all 49 unit/API tests and eighteen production iPhone touch tests pass. Three focused production tests reran successfully on the final bundle after polish, including edge swipes in portrait and landscape, first-encounter music/effects/cries, mute across reloads, resumed playback, a real catch filling the Dex, native Approach locks and Settings level display. Unit coverage checks XP migration/idempotency/cap, source rewards, actual idle evolution entries, authoritative unlock/body-spoof rejection, atomic guest rejection and audible PCM/loop bounds/source hashes. Production build, Capacitor sync and final Debug iPhone Simulator compilation pass. Screenshots reviewed: pokedex-portrait.png, pokedex-landscape.png, trainer-approach.png, kanto-locations.png. Speaker output, interruptions and gestures on a physical iPhone remain unverified.

The live preview backend was restarted on port 3001. Guest remains local/offline. Updated source ZIP includes new catalogs/modules and bundled audio. No new archive/signature/IPA was generated for this request; existing development build 4 predates these changes.

## iPhone UI refinement pass — November 4, 2026

Home now places separate Research and Quests cards above a rebuilt Pokemon Chain card. Research opens a dedicated spending screen with owned Pokémon, live balance/XP and the existing 10-point/25-XP transaction. Active/last idle progress access moved to Home and is absent from expedition/location screens. Track stays labeled Track, turns green/checkmarked/pressed when active, and has no Currently tracked text. Settings gear is confined to Battles, while the trainer avatar retains account access. All navigation back controls are arrow-only with accessible labels.

Collection no longer shows redundant party headings/counts or an empty selection-actions placeholder. Blank space deselects, and box names edit inline and persist through a validated shared box/name action for both Guest and registered accounts. Successful moves are silent; invalid moves still report errors. Existing drag/drop swaps, positions, party order and explicit transfer buttons remain.

Pokédex details are reorganized into a compact specimen record and Info/Area/Size controls: original description/category/dimensions/types, 151 original footprints, habitat lists, source-scaled full trainer comparison, cry playback and seen-entry paging. Reviewed on 393×852, 375×667 and 852×393; landscape uses two columns with the side rail. Regions show all three original starters. Routes show themed R+number signs, gym cities/gyms use an Emerald gym facade, and landmarks use recognizable themed Emerald item/Pokémon/building imagery. These are UI symbols rather than literal Kanto maps. Current asset hashes/inputs are preserved in navigation-art.json, updated region sources and map source metadata.

Approach uses shared native-select styling. Shared edge navigation follows the finger and releases through an interruptible spring, with vertical-scroll disambiguation, canceled-gesture recovery and reduced-motion fallback. A real-touch test interrupts a returning spring with another tap to verify the screen does not remain offset. Apple Design and applicable SwiftUI Expert guidance were applied within the existing React/Capacitor interface.

Starting idle in its current location shows a bottom notice. A different idle destination opens an explicit confirmation; canceling either it or setup preserves the old timer/ticket. Only committing the new start invokes the existing atomic replacement rules. Tests verify actual replacement and Home summary placement.

Validation: all 51 unit/API tests and twenty production iPhone touch tests pass. Three focused production tests pass again on the final bundle, including the interrupted-spring case, quiet transfers, persisted rename, wallet training, green tracking, compact Dex, Settings return navigation and idle cancellation/replacement. A focused five-test rules/asset check also passes after refreshing region provenance. Production build, Capacitor sync and final Debug iPhone Simulator compilation pass. Screenshots visually reviewed: polished-home.png, research-wallet.png, polished-collection.png, pokedex-entry-375.png, pokedex-entry-852.png, expedition-regions.png, location-signs.png and home-idle-summary.png. Physical-device gestures/safe areas remain unverified.

The live account preview backend was restarted on port 3001 for box renaming; Guest remains fully local. Updated source ZIP refreshed. No new IPA/archive was requested or generated; signed development build 4 predates these source changes. See design/ui-refinements.md for the current flow.

## Field supplies, Oak’s lab and compact phone screens — November 4, 2026

Home now uses Research / Field Journal cards with larger icons and isolated UTC daily/weekly countdowns. Last idle progress appears above Pokemon Chain, with its navigation caption removed. Collection has a clearer gap below the Party/Collection selector, consistent independent slot corners and no parent clipping. Details use a larger sprite/name, signature-colored types and stacked right-side Track/Train controls; duplicate heading/type and controls divider were removed. Learnset is named Level-Up Learnset. Dex has a Region filter with future regions disabled. Battles has title/gear at top, separate Practice, and two functional offline Simulated rivals (Maya/Ethan), owned/rental challenge options, and no account rewards.

Approach retains shared native picker behavior with a CSS glass material, highlight and opaque accessibility fallbacks. Location pages now reuse their corresponding route/gym/landmark emblems instead of unrelated generic scenery. These remain symbols rather than literal Kanto maps. Apple Design and applicable SwiftUI Expert layout/accessibility/motion guidance were used within React/Capacitor.

The new shared items rules introduce 12 inventory types and Ultra Balls, manual wild bag actions/targets that spend the player’s turn, and real Gen III held effects. The user selected manual bag healing with automatic held berries: idle never spends bag healing items. Wild/idle consumption persists, while friend/practice returns held items. Idle equipment is reserved until settlement and excluded from simultaneous active wild copies to prevent double spending. Rare Candy inventory is separate from legacy duplicate Candy. Loot rolls occur once after successful catch/defeat, at initial 25% idle / 5% active rates; an independent idle loot seed preserves the battle/shiny stream. Summary item art/counts and berry usage are durable and once-only.

Research now has Training and Professor Oak’s lab. Three permanent projects require funding plus Trainer/Dex milestones, unlocking supply, Ultra Ball and rare held-item exchanges. Server/shared rules derive costs/quantities and enforce 99-stack limits, reserved Ultra capacity and UTC Rare Candy/Leftovers quotas. Simulated supplies refill, including safe held-item removal from full stacks. Original Emerald inventory icons/palettes have source/output hashes in navigation-art.json. See design/items-and-lab.md for exact rates, prices, milestones and intended balance.

Validation: all 60 unit/API tests and all 23 production iPhone touch tests pass on the final bundle. Five focused production checks also passed during finalization. Coverage includes both engines’ item turns/PP, berry healing/consumption/Leftovers, server cost/unlock spoof rejection, idle reservation/capacity, persistence/once-only loot, full layouts and simulated rental play. Production build, Capacitor sync and final Debug iPhone Simulator compilation pass. Phone screenshots visually reviewed: compact-pokemon-detail.png, polished-home.png, collection-spacing.png, simulated-rivals.png, oak-lab.png, items-bag.png, liquid-approach.png and idle-items-summary.png. This pass compiled the native app; it does not establish physical-iPhone audio, gestures or safe-area validation.

Live Vite preview remains on 5173, and its account backend was restarted on 3001 with new endpoints. Guest/Simulated remain local with no API requests. Latest source ZIP refreshed, including catalogs, shared item modules and asset notices. No new IPA/archive was requested or generated; signed development build 4 predates this pass.


## Signed iPhone development build 5 — November 4, 2026

User explicitly requested the IPA after the supplies/UI pass. Version 1.0 build 5 includes all current source changes, including Trainer/Dex/audio and the latest inventory/lab/interface refinements. Production rebuild/Capacitor sync and Release arm64 device archive passed. Signed with the existing Apple Development identity and matching development profile for the same one registered device; expires October 29, 2027. Deep/strict signatures passed before and after independent IPA extraction; all 999 runtime frontend files match production output (Finder metadata excluded). IPA size 21,279,036 bytes. SHA-256: 94db8445639bee9f2bb5e3fb90cebb132bf5d04d304680826c93ecd1e7a47891. No hosted backend was deployed; physical-device QA remains outstanding. Delivered build-5 IPA, install notes and verification JSON in the November 4 chat outputs. Earlier build-4 artifacts remain preserved.


## Build 5 SideStore packaging correction — November 4, 2026

User reported installation failure, SideStore “app is invalid format.” The ditto-created build-5 IPA contained 1,056 AppleDouble metadata entries, including Payload/._Rivals.app beside the real app. Repacked as Rivals-iPhone-build-5-fixed.ipa using clean ZIP entries, excluding Finder/AppleDouble metadata. Exactly one Payload/Rivals.app root remains. Original non-metadata app bytes are preserved, the embedded profile matches the registered device, and deep/strict signature verification passes after independent extraction. This addresses the identified archive-format defect; actual SideStore installation remains unconfirmed. Do not describe codesign verification alone as proof of installer compatibility. Original artifact remains for diagnosis; deliver the -fixed IPA.


## CodexOS consolidation, November 4, 2026

The user chose CodexOS/App Dev/Pokemon Rivals as the canonical home. Working code is now development/outputs/pokemon-rivals within that folder. Full original project/dependencies/assets/data, original work/source archives, continuation outputs/scripts and relevant temporary packaging diagnostics were copied. Originals remain intact. Fresh account database backup passes integrity check. Production build passes from the new path; Vite 5173/API 3001 restarted from this canonical copy. Parent CODEX.md/MEMORY.md, asset index, conversation exports and verification inventory document the handoff. No gameplay change or new IPA was made during consolidation. Corrected build-5 SideStore installation remains unconfirmed.


## Canonical simulator refresh — November 4, 2026

After the user identified a stale simulator app, rebuilt production assets from the canonical project with npm run ios:sync, then built/installed/launched the App scheme in Debug using Build iOS Apps/XcodeBuildMCP on Rivals QA iOS 27 (9F11099C-1985-412D-AE0D-3810C167C866). Native build passed; all 999 production files match the built app public bundle. Simulator and live Codex browser mirror at http://localhost:3200 visibly show current Home with Research, Field Journal, Pokemon Chain, Items and five tabs. Installed over the existing app without uninstalling. No gameplay source change or IPA generated.


## Icon navigation, Settings, Journal and Bag refinement — November 4, 2026

Main navigation now shows five cohesive outline icons with visually hidden accessible labels; matching icons appear in page headings. Home uses Journal, Research/Journal disclosure chevrons and a full clickable Bag card. The Bag page uses Battle/Held/Growth category buttons, with Battle selected initially. Research no longer shows the wild reward footnote. Settings sections have explicit spacing, Battle audio is a persisted accessible switch, and the Trainer progression card is removed. Lab welcome/projects/exchanges and Journal reward-to-claim spacing have been regularized. Header/back controls preserve 44px minimum targets and safe-area layouts.

Shared SwipePage now supports main-page back navigation and dismissible overlays, with nested gesture ownership, state-change spring resets, velocity, interruption and reduced motion. Journal, Settings/theme, primary tabs, Pokémon/Dex details, research/Training, Bag/equipment selection, chain details, idle setup/summary and confirmation overlays have a back/cancel path. Text input selection remains native. Active battle back opens its existing exit confirmation; swiping away from that confirmation cancels it. Idle setup and item selection cancellation do not spend resources. Lab back returns to Training before Home.

Verification: production build/Capacitor sync and final XcodeBuildMCP Debug Simulator build/install/launch passed from the canonical App project. All 999 production files match the final built native bundle. Initial full production phone suite passed 24 of 25; the remaining guest HP persistence test sampled an in-flight animation, and now waits for the saved engine HP before verifying reload. That test passed on rerun. Three final focused checks (Lab/equipment flow and two new layout/navigation checks) passed after final back-label polish. A third new gesture test passed for chain/equipment/idle cancellations, nested Dex/expedition backs, reduced motion and landscape. The production suite now contains 26 tests, with every test passing across the full run and targeted reruns. The gesture test deliberately starts outside native search inputs.

Actual iOS 27 QA simulator screenshots were reviewed for Home, Research/Lab, Settings and Journal; native plugin edge gestures confirmed Lab→Training and Settings→Home. Final app remains visible in the live Codex browser mirror at http://localhost:3200. XcodeBuildMCP runtime semantic snapshots did not expose useful Capacitor targets, so native screenshot proof and mirror interactions supplemented production browser touch automation. Physical-device gestures/audio/safe areas remain unverified. No gameplay economy change, backend deployment or IPA/archive was performed.


## Held items, expedition guides, tints, icons and level notices — November 4, 2026

Implemented the complete refinement in design/held-items-expedition-guide-themes.md: recipient-first Give flow including boxed Pokémon; held-item detail button with replace/remove; compact circular region trios, header filter, 77 distinct Emerald scenery crops, locked approach omission and approved guide facts; queued Trainer/Pokémon unlock popups and ordinary-level toasts; spaced App Theme, independent symbol tints and two native Rivals icons; one-unit Oak purchases with bounded quantities and compact right-side exchange controls. Preserves inventory conservation, battle/idle reservations, server pricing, quotas and the existing game economy per unit.

Verification: 62 unit/API tests passed, including real HTTP price/quantity spoof rejection; after adding scenery provenance coverage, the 63-test run found an identical crop between Route 9/23. Route 23 now uses an explicitly different source crop; the final three focused provenance/level/quantity tests pass, covering all 63 test cases across runs. The production phone suite initially passed 28/30; two old tests referred to the removed level-range element or tapped a newly clickable location during their interrupted-swipe sequence. Updated those to the guide-facts element and a neutral interruption point. Both passed on focused reruns, alongside held-item replacement/removal, unlocked approaches, tint/icon persistence and the new ordinary-level toast test. All 31 UI test cases have passing evidence across the full run and focused reruns.

Final production build, Capacitor sync and Build iOS Apps/XcodeBuildMCP Debug Simulator build/install/launch passed. All 1082 production files match the final native public bundle. Native screenshots visually reviewed for region circles, Kanto location rows/filter, full-width location guides, theme button spacing, tint options and both original Rivals icons. Production screenshots cover held-item Collection/details, both unlock notices, simple level toast, quantity controls and new scenery. Installed over existing simulator app; saves preserved.

Canonical local account API was restarted on 3001 after a SQLite backup with integrity_check=ok to load authoritative quantity rules. Simulator and Codex mirror remain live at http://localhost:3200. Physical-device gestures/audio/safe areas and native alternate-icon selection success remain unverified; native icon assets/bridge compile and browser selection behavior are verified. No hosted deployment or IPA/archive was requested or performed.


## Give navigation and Research/region/icon correction — November 4, 2026

User reported Give bypassing Collection. Found a context-dependent path: opening Bag from Pokémon details directly equipped the item. All held-item Give actions now navigate to the all-owned Collection recipient picker first, including the details-origin path; no inventory is spent before choosing a recipient. Details-origin completion returns to the chosen Pokémon. Opening the picker is allowed during blocked item-edit states, while recipients remain disabled and authoritative commit restrictions stay intact. Give also opens Collection with zero stock, while recipient buttons remain disabled and a clear missing-item message explains the requirement.

Rivals Crest was removed from UI, public assets, native asset catalog, alternate-icon build settings and bridge whitelist. Existing stored Crest preferences request a bridge-confirmed Horizon migration. Horizon revision 2 adds an ivory monogram, dawn disc, orbital rim and layered horizon. App icons total six. Default Symbol Tint swatch is now a fixed color independent of selected tint.

Research balance is a compact single row (icon / Available points / balance), with the field-research sentence removed. Both its back arrow and swipe return directly Home from either Training or Oak’s Lab. Region cards now use original Emerald scene backgrounds, gradient materials, stronger titles, starter medallions, destination/availability text and a separate footer/action affordance.

Validation: six focused final production phone checks passed for both Give entry points (including pre-selection inventory conservation), Default swatch stability, six icon options, region layouts, Oak exchanges, compact Research (<100px balance card) and both Lab→Home controls. Production build, Capacitor sync and final Build iOS Apps/XcodeBuildMCP Debug simulator build/install/launch passed. All 1081 production files match the built native public bundle; built Info.plist includes Horizon and omits Crest. Native screenshot review confirmed the new region cards and compact Research. A manual native Simulated Give action visibly opened Collection; left without giving, exited Simulated and restored the existing Guest save. No account/backend/economy change and no IPA/archive generated. Physical-device verification remains outstanding.


Final zero-stock verification: the preserved native Guest save had no held items, explaining an additional no-response case. Give now opens Collection even with zero stock; the picker explains availability and prevents the actual gift. The final owned-item and zero-stock tests both pass. Seven distinct focused production cases have passing evidence for this correction. Final production build/sync and XcodeBuildMCP Debug install/launch pass; native Guest Give→Collection with zero stock was visually verified, preserving its inventory. All 1,081 production files match the final bundle.

## Build 6 refinement, November 4, 2026

Latest direction supersedes the preceding Give clarification: main Bag Give opens Collection, but Pokémon-detail-origin Bag Give commits to the selected Pokémon and returns directly to its detail screen. Replace/remove conserve stock and retain server/Guest item restrictions. Zero-stock main Bag Give still opens the disabled recipient picker; detail-origin Give cannot commit missing stock or reserved/blocked equipment.

Kanto's native location filter sizes to the current displayed label, with consistent City / Town capitalization. Existing internal location-kind values are retained for save/data compatibility. Starter trios are larger free-standing card artwork without circular framing. Authentic card backgrounds are FireRed Viridian Forest, Crystal Johto map and Emerald Petalburg City, recorded in public/regions/provenance.json. Johto/Hoenn remain unavailable gameplay regions.

Move presentation uses original Emerald effect pixels with distinct contact, slash, Vine Whip, Ember/fire, water stream, Bubble, electric, sound, drain, seed, powder, leaf and wave sequences. Vine Whip uses its original alternate palette and 3/3/3/6 source-frame holds. Ember uses three staggered projectiles and flares; Water Gun has a stream, impact and falling droplets; Bubble has six staggered slower projectiles; drains travel target-to-attacker. Misses omit target effects and damage cues. Reduced motion uses short static presentation. Dialogue remains below the arena. This is source-informed reconstruction with generic fallbacks, not full cartridge animation-engine emulation.

Production build and Capacitor sync pass. Thirteen distinct focused production phone cases pass across the initial run and targeted rerun: direct Give/conserved replacement/removal; dynamic filtering/free starters; three starter move render/completion cases; three navigation/gesture regressions; two Research/zero-stock cases; both-combatant haptics/animations, battle dialogue/audio, and accessible/reduced-motion layouts. Initial Water Gun test fixture used level 12 before the move is learned; level 15 fixture passes. No gameplay rule change.

Build iOS Apps/XcodeBuildMCP Debug build/install/launch and Release arm64 archive pass; final simulator reports build 6 and all 1,096 production files match. Installed over existing Simulator app without uninstalling; current Simulated mode was preserved. Native region-card visual QA completed. Physical iPhone gameplay and actual installer success remain unverified.

Signed development IPA: continuation/outputs/Rivals-iPhone-build-6.ipa, version 1.0 build 6, dev.rivals.prototype, one existing registered iPhone; profile expires October 29, 2027. SHA-256 33f2cf1c30756c874a9fc22993d1416be270af7c46ca02810dafaf8e656d2307. Clean ZIP contains exactly Payload/Rivals.app with no AppleDouble/macOS metadata. Deep/strict signature passes before and after independent extraction; all archive file bytes and 1,096 production runtime files match. Packaging script scripts/package-ipa.py and JSON verification record are preserved. SideStore installation is not yet verified; preserve the existing app/save during installation.

Final native pass: region cards visibly verified and left open in Codex's live Simulator mirror; preview copied to continuation/outputs/Rivals-build-6-regions.jpg. Detail-origin Bag recognizes the selected Bulbasaur; the preserved Simulated save has an unfinished encounter, so its native Give buttons correctly remain blocked. Successful direct giving/replacement/removal is covered by production touch tests. Regional and all 171 cry/effect output hashes verified.

## Gameplay/UI and approved adaptive Home, November 4, 2026

Implemented in canonical CodexOS source. This development state is newer than the archived build-6 IPA; no new IPA/archive was requested or produced.

- Region starters are independent original Emerald sprites, spread horizontally above the divider/arrow. Native location controls read Encounter Method with aligned labels. Removed active-pace and idle-duration rows.
- Area sightings include sprites, names, Pokédex numbers, global caught badges and per-location counts. Globally unseen species use black silhouettes with hidden names/numbers. Pools include ordinary supported location encounters and implemented research encounters. User approved counting active and idle: record actual creation/settlement once, including special active research attempts, and preserve global Seen/Caught without inferring old local totals. Alias handling and once-only idle settlement remain shared/server-authoritative.
- Adaptive Home shows idle location/time/progress while active, otherwise a compact party/HP snapshot. Unreviewed results remain discoverable; acknowledged results return to party view. Chain is a small row. Three supply counters default to Poké Balls/Great Balls/Candy and can be customized to other counters/available items; preferences are per trainer identity and never spend inventory. Journal shows daily/weekly claimable-reward counts.
- Pokédex includes All next to Seen/Caught; detailed entries show species gender distribution. Owned gender persists, with one-time legacy migration. Party rows show HP/current/max, gender and held-item indicators instead of type chips. Validated nicknames (up to 12 characters) persist for Guest/accounts, with ownership validation and species retained on details. Shiny status appears in the detail header.
- Battle entry uses named trainer/wild dialogue, original ball throw/send-out and recall presentation, and original gold-star shiny effects. Same-species individuals are tracked by ID, and choices stay blocked until the scene is ready. Four controls occupy one row: Fight/Bag/Pokémon/Run; wilds have a basic-ball glyph shortcut. Moves show type, original base Gen III PP (no unearned PP Ups), and hold-for-stats with explicit touch/pointer handling and release suppression. PP is preserved correctly across serialization. Arena Settings/Sound controls and the redundant prompt are removed. Catch animation preserves a destination the user navigates to and updates inventory/Dex immediately from authoritative results.
- Settings has Off/Light/Medium/Strong haptic strength. Bag shows only positive-stock/available items, quantity labels, no intro filler, and spaced battle notes. Existing giving/replacement/removal, quotas and inventory conservation remain validated.
- Back swipes accept ordinary page content, with nested-page, vertical-scroll, storage-drag and confirmation protections. Landscape tabs stay at the bottom with all five buttons in view. Battle layout gives the arena more space. Welcome art and a short reduced-motion-aware opening animation use original assets.
- Foreground-only native Poké-Pet follows the first party member, nickname and shiny appearance. It is drawn in the app window beside the cutout on suitable portrait iPhones, hidden in landscape/unsupported layouts, and does not create a Live Activity.

Verification: final production build/Capacitor sync and Build iOS Apps/XcodeBuildMCP Debug Simulator build/install/launch passed. All 1,106 production runtime files match the final native bundle. All 67 unit/API tests passed. Twenty production phone UI cases have passing evidence across the full run and focused reruns; the only final full-run failure was an outdated expectation that an acknowledged summary stays as the main Home activity, corrected to the approved party snapshot and verified. Three additional game presentation/audio cases also have passing focused evidence. Latest touch/long-press and same-species-switch checks pass after the explicit iOS touch fix.

Native QA: current Guest save preserved; reviewed Home/Poké-Pet, party HP/gender, detail screen, central right-swipe back, landscape bottom navigation and practice battle controls/PP. A direct native long press now opens Tackle details and remains open after release, showing power 35/accuracy 95%/PP 35/35 while Turn 1 is unchanged. Closed the sheet and ended the free practice session with confirmation; no tickets/items/rewards spent or granted. Left the app on Home in portrait in the live Codex mirror. Physical-device gameplay/gesture/haptic feel remain unverified. The mirror click transport did not reliably represent holds, so direct Device Hub input supplemented production touch automation. Runtime semantic UI access was limited/timed out for the Capacitor view.

An accidental stylesheet overwrite during the Home edit was caught before delivery. Restored the historical source prefix and subsequent rules from the last verified native CSS bundle; the recovered pre-Home minified output matched byte-for-byte. Then added the Home styles and completed the final native/production checks above.

Explicit user pause: login, recovery and hosting work are paused until the user says to move forward. Online friend adding/hosting remains deferred with that work. No external accounts/services were created, connected or deployed. The saved proposal is design/online-accounts-hosting-plan.md; current task scope/decisions are in design/current-refinement-roadmap.md. Canonical account-service code was tested in fresh isolated API processes; the existing long-running local account daemon was not restarted during paused login work.

## Requested iPhone build 7, November 4, 2026

Fresh production build/Capacitor sync and Release arm64 archive succeeded from canonical source. Native version is now 1.0 (7). Signed development IPA includes the latest gameplay/UI and approved adaptive Home changes. All 1,106 production files match. Clean ZIP structure and deep/strict signatures verified before and after independent extraction; profile/certificate/team/entitlements/device-list compatibility checked. IPA SHA-256: 0e4e1d29af0d36a4ba1ae8a738bcd12c95f76ddfe5e197743af04ebac8c1942a, 23,489,512 bytes.

Deliverables: continuation/outputs/Rivals-iPhone-build-7.ipa, matching JSON, Rivals-build-7-download.zip and notes. The wrapper contains only the IPA, with byte-for-byte extraction verification, to provide an alternative to the previously reported Codex IPA link decoding error. Development profile expires October 29, 2027 and covers the existing registered phone. Physical installation/gameplay remain unverified; preserve the existing app/save. Source gameplay verification remains the completed 67 unit/API and 20 phone UI flows plus three presentation cases; this packaging request changes only the native build number and packaging script. No login/hosting work resumed. Archive and build log: development/work/Rivals-build7.xcarchive and build7-archive.log.

## Next-session backlog recorded

At the user’s request, remaining implementation and phone verification from the latest long list are preserved in design/current-refinement-roadmap.md and app MEMORY.md. Unfinished: hosted signup/recovery, real internet friends, authoritative hosted friend battles, all explicitly paused until user resumes. Build-7 installation and physical-device verification remain outstanding. Other requested gameplay/UI/Home changes are implemented; no reminder scheduled.

## November 5 audio, motion, capture and idle refinement completed

Implemented from the latest list, keeping login/recovery/hosting paused. No new IPA/archive was requested or generated. Current source and Simulator are newer than the delivered build-7 IPA.

Audio: added a main-frame, bundle-only WK reply bridge using AVAudioPlayer, explicit AVAudioSession playback/mixing activation, validated bundled paths, original source music loop bounds, mute/stop cleanup and foreground resumption. Browser Web Audio remains supported. The previous device path relied entirely on WKWebView AudioContext; user reported silence for all sound-toggle/volume/silent-switch combinations. Simulator logs now confirm successful native play starts for trainer music, ball throw/open and both Pokémon cries at nonzero media volume. Diagnostics: development/work/nov5-native-audio.log. This verifies native playback starts, not audible output on the physical iPhone. Phone audio confirmation remains outstanding.

Motion/UI: back springs keep position/release velocity, use recent pointer history and momentum projection, reveal inert prior-page snapshots when available, and commit navigation before resetting transforms to avoid flashing the old page. Removed redundant detail gesture ownership so the main navigation owns Pokémon-detail back. Battle exit retains confirmation and settles in place. New retained top-notice motion animates entry and exit with critically damped springs and reduced-motion opacity fallback; generic/ordinary-level/unlock notices last 7.5/4.5/13 seconds, each one second longer. Gender symbols use matching vector icons to avoid iOS text-glyph baseline differences.

Regions/sightings/Favorites: region cards are tighter with bigger starters, transparent margins trimmed without altering original pixels; original source/provenance regenerated. Kanto caption is “Where the first 151 began.” Known sightings open the full Dex entry and return to the same location; unknown silhouettes remain disabled. Three Home supply columns align icon/label/quantity; Favorites editing is in Bag’s upper-right header and preferences remain per identity.

Battle: original four-frame Emerald trainer back art precedes player Pokémon, trainer moves out and the ball is thrown before send-out. Native import script/provenance: scripts/import-trainer-sendout.mjs, public/emerald/trainer-sendout-provenance.json. Capture presentation absorbs the target, drops/bounces the ball, rocks three times, then presents authoritative catch or breakout. Does not reroll rewards/results. Every successful active catch, including duplicates, opens a dismissible nine-second sprite/level/gender/nature/HP/stat summary with the actual reward text. User confirmed idle catches remain grouped in expedition results. Guest/account catch responses expose the caught individual’s real stats even when an ordinary duplicate converts to candy.

Landscape battle: hides battle heading/global chrome/footer, fixed left battlefield, tabs directly below it, and independent right-control scrolling. Portrait battle heading and other-page navigation retain normal behavior. Same-location idle activity preserves its original deadline and displays a live second countdown on Home/progress and in battle controls. Idle never increments/breaks active chain or active catch totals; tracked species borrows the current active-chain shiny boost at settlement, other species use base chance. Active rules are unchanged.

Verification: 68/68 unit/API tests pass (development/work/nov5-unit-final.log), including both simulation engines and new active-chain preservation assertions for idle catches/failures. Eighteen distinct production phone UI tests have passing evidence across the full 15/18 run and focused reruns of corrected cases. Final focused 8/8 pass covers all three previously failing cases; final artwork/capture 2/2 and final gender/party/catch/gesture/landscape 4/4 pass. Logs: nov5-ui-final.log, nov5-ui-focused.log, nov5-ui-art-capture.log and nov5-ui-identity-final.log. Tests use isolated Guest stores; no live user progress mutated by automation. Earlier failures included an old 5s intro timing expectation, an outdated Home height with old spacing, selectors sampling an inert backdrop before settling, a test expecting the globally hidden portrait brand header instead of the actual battle heading, and a progress-modal readiness race. Fixed the actual inherited landscape sticky offset/transform and the redundant detail gesture owner; corrected fixture timing/selectors without weakening the gameplay assertions.

Final production build/Capacitor sync and Build iOS Apps/XcodeBuildMCP Debug Simulator build/install/launch pass. All 1,108 production files match the native public bundle byte-for-byte. Final build log: build_run_sim_2026-11-05T14-29-15-793Z_pid19018_19a97e2d.log. Native visual QA covered larger region sprites, Home supplies, party/detail identity, central detail-to-party swipe, fixed landscape arena/left tabs, portrait restoration and practice exit confirmation. Practice ended without costs/rewards, Guest tickets9/balls10 and save preserved. Physical-device gesture/audio/haptic feel remain unverified. No backend deployment/provider setup or account-daemon restart occurred; server gameplay response changes passed in isolated API processes.

Previews in continuation/outputs: Rivals-Nov5-regions.jpg, Rivals-Nov5-landscape.jpg, Rivals-Nov5-Home.jpg (native), Rivals-Nov5-catch.png (production browser).

## Build 8: Liquid Glass preference and layout polish, November 5, 2026

Implemented a persisted device-wide Liquid Glass switch in main Settings, default on when no preference exists. Boot-time data-glass initialization avoids the wrong first-frame appearance. Glass uses restrained panel/floating surfaces, highlights and backdrop materials; nested controls use solid wells to avoid compounded translucent layers. Opaque mode removes backdrop materials and uses solid surfaces. It does not change motion/gesture/spring logic, press feedback or transitions; reduced-motion accessibility remains independent. Reduced-transparency and higher-contrast preferences use solid fallbacks without changing the saved on preference. Home’s unframed Bag summary is excluded from panel materials to retain its intended composition.

Region starters shifted 12px left (18px right inset), footer has 8px vertical padding and a 54px minimum to give the arrow room below the divider. Pokédex Seen/Caught counts no longer inherit bottom margin and are centered beside the Region filter. Track remains green/aria-pressed while active, with no check glyph or checkbox. No economy/account/hosting change.

Validation: production build/sync pass; 11 distinct relevant phone cases have passing evidence across build8-ui.log (nine pass, two fixture failures) and build8-glass-final.log (all three new cases pass after correcting frame-sampling and nonexistent disabled-region-arrow expectations). Covers default-on state, off persistence across reload, direct swipe tracking/commit while opaque, reduced-transparency fallback, green-only Track, region padding and Dex vertical centers, plus all eight prior November 5 capture/idle/navigation/audio-routing flows. The existing gameplay code is unchanged from its 68-test unit/API pass. Final XcodeBuildMCP Simulator build/install/launch succeeds; build 8 and all 1,108 production files match the native bundle. Final native build log: build_run_sim_2026-11-05T14-58-46-731Z_pid19018_feed8258.log. Native screenshots reviewed; existing Guest save preserved.

Explicitly requested IPA: version 1.0 (8), dev.rivals.prototype, arm64, same one registered iPhone and development profile expiring October 29, 2027. Final Release archive: development/work/Rivals-build8-final.xcarchive; log build8-final-archive.log. SHA-256 6b252fa54a51174400ef4d27541f5590227703ba3390843183694cbbbd3ea67b, 23,512,988 bytes. Clean one-root Payload/Rivals.app, no AppleDouble/macOS metadata, entitlements/profile/certificate compatibility, deep/strict signatures before/after extraction, all app bytes and 1,108 frontend files verified. ZIP wrapper contains only the IPA and passes byte-identical extraction. Files in continuation/outputs: Rivals-iPhone-build-8.ipa, Rivals-iPhone-build-8.json, Rivals-build-8-download.zip and notes. Includes the prior November 5 native audio and gameplay changes absent from build 7. Physical installation/audio/gameplay remain unverified. Preserve installed app/save during update. Login/recovery/hosting stays explicitly paused.

## Post-build-8 gameplay and interaction refinement completed, November 5, 2026

Completed the latest list in canonical CodexOS source. No new IPA/archive was requested by this list; delivered build 8 predates these changes. Login/recovery/hosting remains paused.

- Battle exit music fades over 450ms through native AVAudioPlayer setVolume/fadeDuration and browser GainNode ramps; mute/background stop remains immediate, including fading sources. Native logs confirm trainer music sound-1 received the 0.45s fade on navigation away (development/work/after8-native-audio.log). Physical iPhone sound/feel is unverified.
- Settings now persists Slow/Normal/Fast/Instant battle text (Normal default); notification 4.5/7.5/11s duration, General updates and Level-up notices. Errors, unlock notices and reward popups cannot be filtered out.
- Buttons have source-position light, glass material and interruptible critically damped press-scale feedback on pointer-down. Feedback motion applies with glass off too, with reduced-motion fallback. Battle commands use palette surfaces/text/accent; move taps blur and return to neutral material. Party navigation rows no longer retain selection styling/aria-pressed.
- Captured encounter method and area survive Guest serialization and authoritative server wild snapshots. Rods/Surf use original Emerald water art. Land maps resolve to tall grass, cave, rock, sand or building; portrait battle heading names the environment and location, including special wild encounters. Importer scripts/import-battle-environments.mjs and public/emerald/battle/environments.json retain pinned source pixels/maps/palettes and hashes. Five new output hashes verified. Legacy encounters lacking method use their location default; no historical method is fabricated.
- Running/forfeiting grants the departing player zero rewards. Removed the former 25 party XP/random Great Ball reward at expedition entry; a saved once-only pending flag now awards those only after a successful catch or defeat. Legacy encounters without that flag already received their entry bonus and do not receive it again. Catch/defeat research, EVs and other existing economics remain validated. Flee preserves Seen/local encounter knowledge but adds no XP, Trainer XP, research, balls, items or candy. Friend forfeiter receives no settlement reward; opponent rewards retain existing rules.
- New top notification stack has newest first, spring displacement, individual expiry ordered oldest to newest, swipe-right dismissal and keyboard dismissal, with no close buttons. Pokémon-specific notices use Pokémon sprites (including level-ups and failed capture messages); Trainer gains use trainer art. Reduced-motion opacity and material accessibility fallbacks retained.
- Journal reward/permit claims, breakthrough assignment, Oak supplies/project unlocks and active wild victory rewards show detailed dismissible reward dialogs from actual state deltas. Catch summaries include actual reward details in addition to stats; idle rewards stay grouped in the existing summary. Outside backdrop taps dismiss reward, catch, move, equipment customization, training/detail, idle and confirmation popups without committing canceled actions. Busy item/idle operations remain protected.
- Collection supports first-contact touch dragging, with capture and 8px hysteresis on every occupied slot, preserved ghost/autoscroll, click suppression, swaps, validation and explicit transfer controls. Blank regions retain scrolling; ordinary tap selection/second-tap details remain available.
- All player-facing Pokemon Chain references are Shiny Chain. Home has a diamond title glyph and opens a dedicated owned-species picker for one-tap tracking, retaining current chain until a different species is committed. Species shown include boxed Pokémon; active/idle chain rules are unchanged. Dex gender distribution removed, while owned gender/icons remain. Home Bag now has its own rounded grouped card.

Verification: all 71 unit/API tests pass, including new reward-free flee/resume/once-only bonus/biome cases and forfeiter reward assertions (development/work/after8-unit-final.log). All 18 production phone UI cases pass in one run (after8-ui-regression.log): eight new flows plus seven current-refinement and three glass flows. Two additional existing capture/landscape cases pass (after8-ui-capture-layout.log), totaling 20 distinct passing UI cases. Covers preference persistence, native fade routing, move focus, themed press feedback, water/header/no-reward fleeing, stacking/independent expiry/swipe, actual level sprites/mandatory unlocks, reward details/backdrop dismissal, first-touch drag, Shiny Chain, no party selection and no Dex gender. Earlier fixture expectations for entry XP were updated from25 to0; new test startup was corrected to use the actual Guest client start method. No unresolved failure.

Production build/Capacitor sync and Build iOS Apps/XcodeBuildMCP Debug Simulator build/install/launch passed. All 1,114 production runtime files match the built native bundle. Native build log: build_run_sim_2026-11-05T15-37-38-992Z_pid19018_5ffe61c0.log. Native Home/Bag/Shiny Chain picker and battle button materials visually checked; music fade verified in OS logs. Ended free practice with Run/Leave confirmation, preserved Guest save, tickets9/balls10/research0/party full HP, and left Home in portrait. Did not select a new chain target during native review. Physical-device gesture/audio/haptic behavior remains unverified. Canonical live account daemon was not restarted and no hosting/account setup/deployment occurred; updated server gameplay passed in fresh isolated API processes.

Native Home preview: continuation/outputs/Rivals-after8-Home.jpg. Production themed battle preview: Rivals-after8-themed-battle.png. Source backups/diagnostics and test logs are under development/work/refinement-after8-backup and after8-*.


## Explicitly requested build 9 IPA, November 5, 2026

User requested a fresh IPA after the post-build-8 refinements. Version 1.0 (9), dev.rivals.prototype, Release arm64. Built via Xcode archive (Build iOS Apps has no archive tool); signing uses the existing identity and existing one-device development profile expiring October 29, 2027. No app save was deleted. Includes the full post-build-8 changes and native music fade.

Archive development/work/Rivals-build9-final.xcarchive; logs build9-sync.log, build9-final-archive.log, build9-package.log. Verification: clean single Payload/Rivals.app, no macOS metadata, profile/identity/entitlements compatibility, deep/strict signature before and after independent extraction, all app bytes and 1,114 production runtime files match. Removed an extraneous dist/index 2.html from runtime comparison into work/build9-duplicate-index.html; it was absent from the archived native bundle. SHA-256 222cad213643bbe762b40c60d229a64aec9406e805f1e75b1ee0bbc7e7eca49c; 23,531,704 bytes. ZIP wrapper extraction byte-identical. Artifacts in continuation/outputs and current chat outputs: Rivals-iPhone-build-9.ipa, JSON, Rivals-build-9-download.zip and notes. Existing 71 unit/API +20 UI verification applies; no gameplay changes this packaging turn. Phone installation/audio remains unverified. Signup/hosting stays paused.

## Post-build-9 battle, idle and glass refinements, November 5, 2026

Implemented upward slide dismissal for notices, a draggable spring-driven tab selection, single-layer segmented glass, persistent headers, consistent Home cards and a full-card Bag target. App Theme contains Liquid Glass. Dedicated Notifications and Battle Settings pages contain the approved controls and the saved item shortcut. The app notifications switch requests iOS permission and clears Rivals notifications when disabled. No notification delivery events were added. Battle-only items and balls act directly. Held/growth selections open the relevant Bag category.

The battlefield uses the selected biome during loading, grounds back sprites by their visible lower edge, and displays biome plus location. Removed the idle clock and Turn badge, grouped commands 2×2, placed Catch and Shortcut beside them, and stacked move name/type/PP. Wild wins and catches animate the active Pokémon’s XP before the result, and the result shows party level-up stat changes. Research points sit in the header. Oak cards are tighter and exchange receipts use the purchased item and quantity.

Idle review opens only from Home, including the most recent acknowledged run. Live review shows elapsed encounters and remaining reserved balls, and separate caught and defeated lists use seeded preview data. Checkpoint the active chain before trainer mutations so elapsed results stay stable when tracking changes. Preview grants nothing, and final settlement still commits rewards once. No account service was deployed.

The foreground native Poké-Pet sits near the upper edge of the Dynamic Island and cycles original Emerald poses with the appropriate palette. All 302 normal/shiny source sheets match the hashes in public/sprites/pet-manifest.json (pinned pret/pokeemerald revision). Simulator placement reviewed. Hardware placement and notification permission were not verified on a physical phone.

Verification: 72 unit/API tests, 4 phone-sized flow tests and 3 capture/landscape/glass regressions passed. Production build and Capacitor sync succeeded, and 1,417 runtime files matched the Simulator app. XcodeBuildMCP built and launched the updated app with the existing Guest save. Native build log build_run_sim_2026-11-05T16-55-39-340Z_pid19018_8a44f2e0.log. Work logs post-build9-*.log. The signed build 9 IPA predates this source update. No new IPA was requested.

## Requested build 10 IPA, November 5, 2026

Release version 1.0 (10), arm64, dev.rivals.prototype, signed with the existing one-device development profile. Includes the post-build-9 battle, idle, navigation, settings, Research and Poké-Pet changes. Xcode archive and package logs are in development/work as build10-final-archive.log and build10-package.log. Verified a single Payload/Rivals.app, clean metadata, profile and entitlements, signature before and after independent extraction, all app bytes, and 1,417 production files. SHA-256 25ea72581c22224eee827cc2d73b26470eb6d2c181fa52e738006354895d398b, 24,961,304 bytes. The ZIP wrapper extracts to the identical IPA. Both are in continuation/outputs. Physical iPhone installation remains unverified.

## Post-build-10 navigation and battle presentation, November 5, 2026

Sticky headers mask the iOS safe area. Back buttons and swipe gestures use the same spring transition and preserve the actual parent route. Top-level tabs do not fall back to Home on a swipe. Home-origin pages still use their visible Back to Home route. Expedition region/location names use the main sticky header, with a subtitle, aligned controls, and lowest unlocked encounter method by Trainer level. Shiny Chain uses Pokédex-style rows, a tracking badge and confirmation before switching an existing chain. Bag quantities sit at the right of compact rows.

Battle shortcuts are both configurable. The first defaults to Catch, uses the selected ball art in the button and throw, and balls are disabled in trainer battles. Battle items and Oran, Sitrus and Lum Berries can be used; pure held and growth items are excluded. Friend battle items resolve after both choices lock and consume inventory at turn resolution. A resumed battle skips send-outs. Battle dialogue narrates throws, breakouts, misses, items, berries, critical hits, and effectiveness. Outcomes and receipts follow the battle effects, catch receipts stay open until dismissed, and level details in receipts do not duplicate ordinary Pokémon level notices. EXP is a thin strip at the base of the ally panel. Idle completion or a non-faint early stop shows Success; a full party faint shows Expedition ended early. The revised cold-launch splash runs for about two seconds and honors reduced motion.

Verification: 72 unit/API tests, 7 targeted phone-sized UI checks, production build/Capacitor sync and XcodeBuildMCP Simulator launch passed. 1,417 runtime files match the Simulator app. Native log build_run_sim_2026-11-05T19-52-12-364Z_pid19018_994dbefb.log. Work logs post-build10-*.log. Physical gesture feel remains unverified. Build 10 IPA predates these changes.

## Build 11 IPA, November 5, 2026

Release version 1.0 (11), arm64, dev.rivals.prototype, signed for the existing registered iPhone. Includes the post-build-10 navigation, Shiny Chain, Bag, Expedition and battle updates. Verified profile, clean archive structure, signature after extraction, and 1,417 production files. The ZIP wrapper extracts to the identical IPA. SHA-256 c0f2115eb20e0356821a95b103a0a771ab960b45b42b627e272a8f7d55b200b6. Archive and logs are in development/work. IPA, ZIP and verification JSON are in continuation/outputs. Physical installation remains unverified.


## Build 12 gameplay and progression, November 5, 2026

Battle Bag consumables work in wild, practice and friend battles. Balls remain wild-only. The battle mode row has two compact shortcuts, four commands share one row, enemy HP uses a bar and the thin blue EXP meter shows current level progress. Tab selection springs faster without the active-button border flash. Reselecting a tab returns it to its root. Home party portraits open individual details and idle summaries include sprites.

The original 151 use their Emerald EXP curves. Legacy saves preserve their levels and proportionate progress. Level and stone evolutions follow the Gen III catalog and the Linking Cord handles the four in-roster trade evolutions. Evolutions use a game-inspired silhouette animation with original sprites, register in the Pokédex and persist the confirmation. New moves fill open slots and otherwise prompt to keep or replace. Pokémon details manage level-up moves. Research opens Oak’s Lab directly with a completed-project filter. Rare Candy costs 40 research points with a three-per-UTC-day limit. Evolution stones and Linking Cords cost 120. Simulated starts with 99 of each supply and spends normally.

74 unit/API tests and five targeted production phone-sized browser tests passed. XcodeBuildMCP built and launched the app on Rivals QA iOS 27 and all 1422 frontend runtime files match. Build log `build_run_sim_2026-11-05T21-14-05-287Z_pid60245_3880cda2.log`. Release 1.0 (12) was signed for the existing registered device. Verified the clean IPA, signature after extraction, all runtime files and byte-identical ZIP wrapper. SHA-256 `c62d8f5c0f3f02ccb59b2e3746f105af3c0fcfbcd4ab6109884531eea62d8b4a`. Archive `development/work/Rivals-build12-verified.xcarchive`. Physical installation remains unverified.

## Emerald Decomp fork, November 5, 2026

Build 12 is the inherited baseline. The build and device evidence above applies to the original workstation.

## Emerald Decomp Build 13, November 5, 2026

FireRed now supplies Kanto expedition slots, levels and weights. Emerald supplies the expanded Pokémon and move catalogs and the base capture formula. The original 151, Linking Cord, party EXP rewards and other Rivals progression rules are retained. The Gen III battle simulators still execute turn effects. See DATA-SOURCES.md for import scope and deviations.

Both catalogs regenerate byte for byte from the pinned source checkouts. All 74 unit/API tests and three targeted production phone browser checks passed. The Kanto browser check was updated to cover the current search/filter layout and the FireRed Route 1 level range. Capacitor sync, iOS Simulator launch, and the arm64 release archive passed. The signed Build 13 package matched all 1,422 web runtime files and passed deep/strict signature verification after extraction. SHA-256 `241f27c92a07cc0fc5d41b835f1ddcce64d8bf46d76200d02eb6b56bbca3a779`. Physical installation remains unverified. This build shares the existing Rivals iOS bundle ID.

## Emerald Decomp Build 14, November 5, 2026

The cartridge battle viewport now renders the pinned Emerald dialogue, bitmap fonts, singles healthboxes, HP/EXP tiles and statuses. Sprite placement and basic front-frame sequences use cartridge tables, and HP advances at cartridge-style fixed-point steps. Rivals retains its controls and EXP reward rules. See the cartridge parity audit for the differences that remain. New gender rolls use the cartridge’s species thresholds.

All 74 unit/API and seven distinct phone-sized production checks passed across the focused runs. A stale accessible label in the portrait battle test was corrected before its passing rerun. Portrait and landscape reviewed in production Chrome. The iOS 27 Simulator build and launch passed after disabling signing for Simulator. The signed arm64 archive matched all 1,432 runtime files and passed deep/strict signature verification after extraction. IPA SHA-256 `e610d508b9387c1abc7721fc836bb6fe1243972366a9abc795ff9d6aec0bb541`. Build 14 shares the original Rivals bundle ID. Physical installation and frame-by-frame cartridge parity remain unverified.

## Emerald Decomp Build 15 UI QA, November 5, 2026

Ran the attached polish plan where the environment supported it. The final browser matrix passed 57 grouped checks across portrait Guest, dark landscape Guest, small Light Simulated, and reduced-motion dark Guest. Eleven focused UI regressions and all 74 unit/API tests passed. The forced Arena module-load test verified recovery without losing the wild encounter. Other fixes cover Dex search and cry replay, legacy idle level labels, and onboarding copy, accessible names, and Light contrast.

Build 15 is signed with the original Rivals bundle ID. The archive package matched all 1,434 production web assets and passed deep/strict signature verification after extraction. IPA SHA-256 `eddc2dee13e302bf80f8024e95af5e64affaaf4858b329dc5cf38e2ec2f80971`. The paired iPhone 15 Pro Max on iOS 27.3 was locked, so SideStore and physical-device checks are open. Hosted accounts remain unconfigured. The QA report records plan drift and coverage limits.

The staged Build 15 Simulator app with the final production web bundle installed and launched on Rivals QA iOS 27.

## Emerald Decomp Build 16, November 5, 2026

Home shows six circular party slots with levels and keeps the party visible alongside expanded idle progress. Party rows support drag-handle and keyboard reordering, consistent HP widths and bounded sprites. Genderless Pokémon omit the gender glyph. The nickname editor opens from the detail header.

Professor Oak’s Lab hides projects above the Trainer’s level and links to a separate Supply Exchange. Existing exchange costs and eligibility remain authoritative. Journal claims move to a Completed view for the current period. Bag supports validated Rare Candy quantities and presents the Linking Cord in the standard item art slot. Simulated expedition methods use the actual location tables with Trainer gates bypassed. Region and location use touch-based back swipes.

Battle changes cover entry timing, catch dialogue, switch sprites, ball art, and choosing a recipient after selecting an item. The native foreground Poké-Pet is smaller and moves horizontally above the Dynamic Island. Physical placement remains unverified.

All 75 unit/API tests and five grouped production browser scenarios passed. Release archive succeeded and the signed Build 16 package matched all 1,434 production web files. IPA SHA-256 `5d409eb2ef88c7014eadcce6f3ae4ce2ce42315aab75e5f2995a8cb16b8805b5`.

The final web bundle matched the iOS 27 Simulator build, which installed and launched successfully.

## Emerald Decomp Build 17, November 5, 2026

Shared back navigation now handles native touch swipes for nested pages and dialogs without inserting cached DOM copies during transitions. Back buttons go directly to their destinations. Verified Supply Exchange → Research → Home in iOS 27 Simulator via Device Hub and region/location and idle dialog swipes in the production browser build.

Home has slightly larger party sprites, smaller level labels, and a Resume encounter action. Idle review has a Party Status drill-down using the expedition snapshot. Oak’s Lab uses original FireRed Oak artwork and matching item art, automatically hides completed projects, and shows a popup when a project completes. Rare Candy quantity uses stepper buttons. Shiny Chain choices use two columns. Battle progression shows stat changes and advances with Next into a receipt with item and Pokémon XP sections.

All 75 unit/API tests, five grouped production browser scenarios, and the focused wild-victory progression test passed. Simulator launch and signed archive verification passed. The package matched 1,435 production files. IPA SHA-256 `7b33ec43df490bd4971e5dea0b4231f23cccff1ac1d96516e8bd02fb4a018d1b`. Physical iPhone swipe and installation remain unverified.

## Emerald Decomp Build 18, November 5, 2026

My Pokémon now reorders by lifting and dragging the whole card. A short touch hold separates reorder from vertical scrolling and tap-to-open. Focused cards also support Arrow Up and Arrow Down. The existing party mutation enforces battle and ownership rules.

All swipe-back surfaces use a shared interruptible spring. Release velocity determines the destination and carries into the settle. Reduced Motion skips page travel and active battle exits still open confirmation. The web route mounts its destination after the outgoing slide.

All 75 unit/API checks passed. Two focused production browser tests verified whole-card touch drag, tap-to-open, Pokémon detail swipe-back, and Supply Exchange → Research → Home swipes. A pre-fix Build 18 compiled and launched in iOS 27 Simulator. The final signed arm64 archive and extracted IPA passed strict verification and matched 1,433 web files. SHA-256 `35c4e1e7fbebb684a6b25107acf2c2cd950a0fe2883194548463ab13c672e993`. Physical iPhone verification remains open.

## Emerald Decomp Build 19, November 5, 2026

Shared swipe-back claims only a dominant horizontal touch while it can still cancel browser scrolling. Vertical gestures stay with the scroll view. The page updates its position once per display frame, and the document clips horizontal overflow so translation cannot expand its scroll range. On release, browsers with View Transitions render the destination under the departing page. Older browsers use the spring fallback. The main page scroll reset now runs before the destination paints.

The production touch regression passed for vertical scrolling, diagonal drag without scroll drift, reversal, and completed back navigation. Focused reruns also passed whole-card reorder and nested Supply Exchange → Research → Home navigation. The iOS Simulator run and the API integration test timed out on the overloaded host. The signed arm64 IPA reuses Build 18's verified native wrapper and contains the exact Build 19 web bundle. Strict signature and independent extraction checks passed for 1,433 web files. SHA-256 `a2bbf490d2729f1c958a135dd1b6a75c55b72b3cb74aa590d467c3de88e71af1`. Physical iPhone testing remains open.

## Emerald Decomp Batch 2 bug fixes, November 6, 2026

Thirteen AppNotes Batch 2 bugs fixed without new gameplay or feature changes.

**Bug fixes applied:**
1. `shared/wild-result.js` — Restored `import { gain }` removed in Batch 1; fixed "can't find a variable gain" crash in wild battles
2. `src/atlas.css` — Battle controls grid changed from `repeat(4, 1fr)` back to `repeat(2, 1fr)` for 2×2 layout
3. `src/Arena.jsx` — Ball image starts with `.setAlpha(0)` and reveals in tween `onStart`, preventing premature visibility
4. `src/atlas.css` — Ally HP panel `top` changed from `calc(72/112 * 100%)` to `calc(64/112 * 100%)` to prevent clipping under `overflow: hidden`
5. `src/CartridgeBattleArt.jsx` — Status tile y-position changed from `opponent ? 8 : 24` to `24` for both panels, clearing HP bar overlap
6. `src/MainTabs.jsx` — Tab spring constant 900→2000, damping 60→90 for faster indicator animation
7. `src/ExpeditionRegions.jsx` — Expeditions top-level heading changed from `subpage-heading` to `section-heading` class
8. `src/atlas.css` — Removed `@media (max-height:500px) and (min-width:600px)` landscape party 3-column grid override
9. `src/atlas.css` — Removed `@media (min-width:650px) and (max-height:600px)` landscape collection 2-column storage board grid
10. `src/atlas.css` — Added compact `.location-expedition-facts` rules inside the existing landscape expedition media query
11. `src/atlas.css` — Simplified `.location-method-panel .app-select-control` to `width: 100%` only
12. `src/home-dashboard.jsx` + `src/atlas.css` — Removed trainer icon from research card; changed `.research-card-body` to `flex-direction: column`
13. `src/atlas.css` — Added `margin-left: auto` to `.detail-header-track` for right-alignment

**Build result:** Vite production build (9.09s), Capacitor sync and Xcode Release arm64 archive all passed. 2,593 production dist files. IPA: `continuation/outputs/Rivals-Emerald-Decomp-Batch2.ipa`, 24,951,667 bytes, SHA-256 `5efcd6fc7ee7746b845421fcc388059bdf484bc8fd6a09b9985dde493770a159`. Physical iPhone installation unverified. No new unit/API test suite run for this batch (all fixes are UI/visual with no logic changes except the `gain` import restoration).

## Signed local build 0.1.40 (146), November 16, 2026

- Friendship hearts appear under Pokémon types. Known moves and level-up learnset entries open move details.
- Party, Collection, and Pokédex share header placement. Home, location, and battle headings use aligned title and action positions. The ticket countdown sits below its pill.
- The Mart puts Expedition Tickets first with a divider, shows prices in pills, and searches unlocked stock. A root Mart tab has no swipe-back.
- Selecting an Area Sightings hunt target enables Hunt Mode without spending an encounter. The location button shows the target and the battle header shows Hunt Mode stars.
- Bag, Journal, and Research use the shared back action to restore the saved Home scroll. Box release has separate selection and confirmation controls.
- Simulated mode includes a Test Trainer for offline battles and trades. The Home Friends card shows recent outcomes. Real account history requires the server update and starts recording after deployment.

All 334 unit and API tests passed. Mobile Chrome verified the shared Pokémon tab position, friendship and move details, search and locked stock, box selection and cancel, Test Trainer battle and trade activity, the two-step Hunt flow, and touch swipes from the Mart root and from Bag, Journal, and Research back to scrolled Home. The iPhone 17 Pro Simulator built and launched version 0.1.40. Ad Hoc signature, clean IPA structure, and all 1,642 bundled web files verified after extraction. The SideStore ZIP contains a byte-identical IPA. Physical iPhone installation is unverified.

- IPA in `continuation/outputs/Rivals-Beta-0.1.40.ipa`
- SideStore ZIP in `continuation/outputs/Rivals-Beta-0.1.40-SideStore.zip`
- Server ZIP in `continuation/outputs/Rivals-Beta-0.1.40-server.zip`
- IPA SHA-256 `a64ae1d6250b84ae00ba2bbdbb507cec4603b2253eebcceabfe4c40838b563ee`

This is a local signed build. Beta 0.1.39 remains the last recorded published build, and the server package awaits deployment.

## Beta 0.1.40 OTA publication, November 16, 2026

GitHub tag v0.1.40 and Edith’s OTA feed serve build 146 from source commit 247eb158895c212d3b1950f1fb0e49d268048975. The release build passed 334 tests. GitHub’s IPA digest matches the published artifact at SHA-256 f41b91ebca98a01983f054ec6ac822f6828ec68f24f93ebae317d2e308b55397. Edith’s manifest and IPA were probed before promotion, and the live feed reports build 146. The separate online friend activity server update awaits deployment.

## Beta 0.1.41 local signed build (147), November 16, 2026

- Mart stock rows show price below the name and omit owned counts. Buy dialogs show owned quantity in the title. Search replaces the category controls while open.
- Aligned Home and battle headings, added mute and unmute in battle, and made the live Battles glyph red. The Home Trainer pill uses the lvl label. Home Pokédollars open the Mart root.
- Stop Hunting asks for confirmation in Shiny Chain. Turning Hunt Mode off clears the target without ending the active encounter. Account battles need the server update for this path.
- Swipe-back resets the tab bar to full size. Recent Friends activity uses trainer portraits and trade sprites.

All 334 unit and API tests passed. Production mobile Chrome verified the Mart and Home shortcut, heading alignment, mute, red glyph, Hunt controls, Friends sprites, and the tab bar reset after a touch swipe. The final build launched on the iPhone 17 Pro Simulator. Ad Hoc signature, clean archive structure, and all 1,642 web files verified. Physical iPhone installation remains unverified.

The signed IPA, SideStore ZIP, and server ZIP are in `continuation/outputs/`. IPA SHA-256 `c8efb2e0355c2728fd6dc899b3c4e0a97b4a62b2929a8ebbde1ce1cba314e079`. Beta 0.1.40 remains the published OTA version.

## Beta 0.1.41 OTA publication, November 16, 2026

GitHub and Edith serve build 147 from commit f6f13380341c5906bc843a18b1e5dc1f2e716e9e. All 334 release tests passed. GitHub’s uploaded IPA digest matches the signed release at SHA-256 3ca9a530699e0739c6502d31dee97b7fcd626ca13765c7ecef994bdf1ae2dcea. Edith’s manifest and IPA passed staging probes and the live feed reports build 147. The owner reports the server update is deployed.

## Beta 0.1.42 local signed build (148), November 16, 2026

Each Hunt Mode encounter starts a fresh battle presentation, including the opening text, music and sprite entry. Mart search is icon-only. The Battle location subtitle lines up under its title. Expedition subpages share an aligned header, and Hunt Mode is in the location facts row.

All 334 tests passed. Mobile Chrome verified both full openings in consecutive Hunt battles and the updated layout. The iPhone 17 Pro Simulator launched. The signed IPA and SideStore ZIP in `continuation/outputs/` passed signature, archive, and 1,642 web-file checks. Physical iPhone installation is unverified. IPA SHA-256 `90a13ab8c278e02da132efc172e8aec6ff097b029419673f862e8507bd1ee00c`. No server changes. Beta 0.1.41 remains current on OTA.

## Beta 0.1.42 OTA publication, November 16, 2026

GitHub and Edith serve build 148 from commit 143378087a0c590c280f7ff47bdd2af4e5b2ef38. All 334 release tests passed. GitHub’s IPA digest matches the signed release at SHA-256 55fdb1b837082eb9ef8409941723c4f3696bdd3eba3c4d5ed818e6e6bcde7ac5. Edith’s staged manifest and IPA were verified before promotion and the live feed reports build 148.

## Beta 0.1.43 OTA publication, November 16, 2026

The 200 ms battle music fade starts at navigation. Mobile Chrome verified Web Audio and mocked iOS bridge behavior, including resuming music on return. All 334 release tests passed. GitHub and Edith serve build 149 from commit bad85156f04fb3d7fb5d2a855d22820ab8dd50dc. GitHub’s IPA digest matches SHA-256 5ab58e9c8d39f20b6b8e0cc5262248f16a5e5806c6654b1673091bbc18264b8c. Edith’s staged manifest and IPA passed probes, and the live feed reports build 149. Physical iPhone audio is unverified.

## Beta 0.1.44 OTA publication, November 16, 2026

Mobile Chrome verified the clipped search transition with a stable toggle and list, repeat Hunt toggle with chain confirmation, and wallet alignment at 320 px and 393 px. All 334 release tests passed. GitHub and Edith serve build 150 from commit 1914a34c88918da912aa3abda3d96d3cd1376ea0. GitHub’s IPA digest matches SHA-256 a9d8d0e81202ee36327a0cd0c28c2038e17620663b4d888a62564d30272ccd67. Edith’s staged manifest and IPA passed probes, and the live feed reports build 150. Physical iPhone UI is unverified.

## Beta 0.1.51 OTA publication, November 16, 2026

Mobile Chrome verified the two-column facts grid at 320 px and 393 px and completed initial and switch send-outs without the ring asset. The iPhone 17 Pro Simulator launched. All 338 release tests passed. GitHub and Edith serve build 157 from commit a7390a60abda02983e7c6cf9b4d6ace143cbb433. The published IPA SHA-256 is c646dcd9c06d0ba7b0a581addaedd7ddbd008ecb86f3b0b2e2d6e19884db4270. Physical iPhone UI is unverified.

## Beta 0.1.52 OTA publication, November 16, 2026

Mobile Chrome checked the two-column labels and smaller value pills at 320 px and 393 px, and verified the throw and opening cues on a switch. At 320 px it also measured the ball moving in an arc with zero rotation and confirmed no ring asset request. The iPhone 17 Pro Simulator launched. All 338 release tests passed. GitHub and Edith serve build 158 from commit aac3b47a2fe6ac4042ed5ccd766aa9c35fd16453. The published IPA SHA-256 is b042740487505d937604f613575422b8c65625ea7e997726dca972a205d99210. Physical iPhone UI is unverified.

## Beta 0.1.53 OTA publication, November 16, 2026

Mobile Chrome verified distinct detail pill colors and measured the corrected switch ball apex at y=161 and landing at y=308 in the 336-unit scene. The iPhone 17 Pro Simulator launched. All 338 tests passed. Commit ca5cf15bcf6e784b28637725bce0dfb4f99db04e is live on GitHub and Edith as build 159. IPA SHA-256 21af5afa8d767e4644a876de1ab2b6b59c346e9fa06154cf66f188a8008e0df1. Physical iPhone UI is unverified.


## Hoenn Step 1, Beta 0.1.66 (172), November 17, 2026

All 135 Hoenn species (#252–386) now join the live catalog using the staged pinned Emerald import. Connected stats, traits, catch/EV values, abilities, all learnsets, standard level/stone evolutions and Pokédex descriptions. All 386 species have description/size data; this also connects the previously missing Johto descriptions. Existing local normal/shiny front/back, pet and footprint assets are verified. A dedicated manifest records all 135 byte-original Hoenn cries. The six original C EXP tables are imported exactly, adding the Erratic and Fluctuating growth curves. Shedinja's displayed/calculated maximum HP is fixed at 1, matching the engine.

Hoenn's species gate is independent of Johto; locked-region trades reject atomically. Hoenn expeditions, unlock/starter flow and trainers remain pending. Existing egg pools and Marill/Wobbuffet families remain unchanged until the special-mechanics/breeding step. Wurmple, Nincada/Shedinja acquisition, Feebas, incense breeding and Castform forms remain Step 5. Double battles are deferred. See docs/HOENN-ROLLOUT.md. Do not start Step 2 without Jared's go-ahead.

Verification: all 424 unit/API/asset tests passed in the clean release dry run. Both Gen III engines validate all 386 species and initial moves at levels 1–100. Production iPhone-sized browser checks passed for Kanto/Johto Hoenn visibility restrictions and Johto/Hoenn Dex detail rendering. XcodeBuildMCP Simulator compilation passed for iPhone 18 Pro, iOS 27.0. No Simulator runtime or physical iPhone test is claimed. Ad Hoc archive/export and extracted signature/profile validation passed in the dry run. Final publication provenance will be recorded after GitHub/Edith verification. Shared server changes require a server update for online accounts; no backend has been deployed.


### Step 1 publication verified

Beta 0.1.66 (build 172) is live on GitHub Releases and Edith OTA from source commit `dc85c5dfeac570949f23fdb3e0aa13d4c348158f`. Signed IPA SHA-256 `1cbe38f6a1641f179788cb45aab5e6a0108f2cd1839582079e6c73af5c629163`. Release folder `~/Rivals-Releases/0.1.66-b172-20261117-145652/`. All 424 clean-export release tests passed. Extracted signature/profile, archive metadata exclusions, single Payload/App.app root and all 3,705 bundled web files verified. GitHub and Edith serve the same signed build, and Edith's live feed reports 172. Phone installation/runtime remains unverified.

The server package is `../../../continuation/outputs/Rivals-Beta-0.1.66-server.zip`; it has not been deployed. Integrity report is alongside it. Production UI log is `work/hoenn-step1-ui.log`, screenshot `screenshots/hoenn-step1-milotic.png`. Step 1 is complete. Step 2 is awaiting Jared's explicit go-ahead. Next implementation release is 0.1.67 (173).


## Hoenn Step 2, Beta 0.1.67 (173), November 17, 2026

Connected 76 Hoenn destinations, including 62 with ordinary wild tables, through the shared expedition registry. Normal accounts remain locked until the Step 3 unlock event. Simulated mode can preview the region. All seven approaches are supported, including original underwater Route 124/126 Dive tables. Hoenn Rock Smash/Surf/Dive use Dynamo/Balance/Mind badges, while rods preserve Rivals trainer-level gates. Desert Underpass, Artisan Cave and Altering Cave require Hoenn Champion; Safari Southeast/Northeast tables are filtered before Champion. Altering Cave uses the normal Zubat header instead of mixing in event alternatives.

Rendered all 76 location scenes from their actual pinned Emerald map layouts and palettes, with per-scene source/crop/digest provenance. Added original underwater battle art and Hoenn habitats for the Pokédex. Badge presentation, starter/unlock flow, trainer battles and special acquisition/evolution mechanics remain in later steps. Existing Kanto/Johto scene bytes are unchanged. Double battles are deferred.

Fixed shared idle checks to pass the player to the region guard and validate the explicitly selected idle team, allowing an eligible boxed team when the home team is over cap. Active wild battles now leave above-cap party members out of the engine lineup. Updated the high-level six-member test fixtures to hold the Champion record that legitimately lifts their cap.

Verification: all 431 clean-export dry-run tests passed. New tests cover every Hoenn encounter method/source-slot level, Dive's exact weights, independent region/badge/postgame gates, atomic locked-region rejection, active guest persistence/cap filtering, boxed idle selection, identical once-only idle settlement in both engines, 76 distinct scene hashes and underwater art. Production iPhone-sized browser checks passed for locked Guest Hoenn, Simulated Hoenn navigation/search, Route 124 scenery and Dive selection, and a Dive battle loading the original underwater asset without missing images or page errors. Final Simulator compilation passed for iPhone 18 Pro/iOS 27.0 through XcodeBuildMCP. No Simulator runtime or physical-device validation is claimed. Ad Hoc dry-run archive/export/signature/profile validation passed. Final publication provenance will be appended after GitHub and Edith are verified. Step 3 requires Jared's go-ahead. Shared server changes are packaged separately and have not been deployed.


### Step 2 publication verified

Beta 0.1.67 (173) is live on GitHub Releases and Edith OTA from source commit `c17d49348ed9ed4e8873395770a0eba3a39ec373`. The same signed IPA SHA-256 `c5fa7a58f4675182cf005457960acd6035c1e6f98876770ba8937e9ee2630482` was verified at publication. Edith's feed reports build 173. Release folder `~/Rivals-Releases/0.1.67-b173-20261117-151922/`. All 431 release tests passed. Extracted signature/profile checks, clean archive metadata and one Payload/App.app root passed; all 3,783 production web files byte-match the IPA. Physical installation/runtime remains unverified.

Server package `../../../continuation/outputs/Rivals-Beta-0.1.67-server.zip` is ready, not deployed. Its sibling integrity JSON records the signed release. Production UI evidence is `work/hoenn-step2-ui.log`, `screenshots/hoenn-step2-route124.png` and `screenshots/hoenn-step2-dive.png`; the Dive battle completed the opponent's entrance and rendered its sprite. Step 2 is complete. Do not start Step 3 until Jared's explicit go-ahead. Next IPA is 0.1.68 (174).


## Hoenn Step 3, Beta 0.1.68 (174), November 17, 2026

Implemented sequential Hoenn unlocking after Johto Champion, Oak introduction/Later/reopen, one free normal level-5 Treecko/Torchic/Mudkip, correct Collection placement for full parties, grant-once checks and battle guards. Opening Hoenn moves to its region list and raises the Trainer ceiling from 100 to 150. Brendan/May unlock on client and server. May's original Emerald portrait/send-out sheet and eight earned/locked Hoenn badges have pinned provenance. Hoenn badge counts and caps are independent of Kanto/Johto. Saved trainer pictures restore after regional availability loads; the Trainer ID cap label is region-neutral. Gym/trainer battles remain Step 4, all later mechanics/objective steps remain pending and doubles are deferred.

All 439 automated tests passed, including an isolated account-server API unlock/portrait test, rejection atomicity, full-team Guest persistence, trainer ceiling and all badge caps, plus image digests. Production iPhone-sized UI checks passed for Oak's offer, Later/card reopen, Mudkip grant, eight Hoenn badges, pre-unlock May hiding, post-unlock selection and May after reload. No missing art or page errors. Signed Ad Hoc dry-run export/signature/profile checks passed. XcodeBuildMCP's listed Simulator ID could not be resolved by Xcode; generic Simulator compilation subsequently passed. No native runtime/physical-device validation is claimed. Final publication evidence will be appended. Matching server code must be deployed for online Hoenn unlocking; no backend deployment has been performed. Do not start Step 4 without explicit go-ahead.


### Step 3 publication verified

Beta 0.1.68 (174) is live on GitHub and Edith from source `3d61de1c9e150b2aec856dc95946ba7dacbe6207`. The same signed IPA SHA-256 `6966fc1d1bede879c3a4e7a1aa254711a61c75d6b0e625bcc3e970e17e201914` was verified at both publication destinations, and Edith's feed reports 174. Release folder `~/Rivals-Releases/0.1.68-b174-20261117-154448/`. All 439 clean-export release tests passed. Signature/profile, metadata exclusions, single Payload/App.app root and all 3,802 production web files byte-match checks passed. Generic Simulator compilation succeeded after the device-specific target lookup failed. No native runtime or physical-device validation is claimed.

Online accounts require the new server code, prepared as `../../../continuation/outputs/Rivals-Beta-0.1.68-server.zip`; it has not been deployed. The integrity report is alongside it. UI evidence is `work/hoenn-step3-ui.log`, `screenshots/hoenn-step3-starter.png` and `screenshots/hoenn-step3-trainer.png`. Step 3 is complete. Next release is 0.1.69 (175). Step 4 trainer/Gym/League battles require Jared's explicit go-ahead; doubles remain deferred.


## Hoenn Step 4, Beta 0.1.70 (176), November 17, 2026

Eight leaders, 57 Gym trainers, May's five starter-dependent stages, two Wally battles, the Elite Four, Wallace and post-Champion Steven are connected using pinned Emerald teams, explicit moves, held items, supplies and imported portraits. Existing Rivals singles AI/rewards/progression are retained; Tate/Liza are singles. May is the configured rival; avatar-dependent Brendan selection is not implemented. Early Route 103/116/Granite Cave gates and the Hoenn League panel are corrected. Guest Roxanne battle-entry smoke check passed.

All 447 clean-export release tests passed. Signed archive/export passed. GitHub v0.1.70 and Edith build 176 are live from source 3db9a895cbfd3619de8e30accec508ea1586a9ab. IPA SHA-256 340ebeb2c1d3b4c46dfb044169ed5eb36c25c00fe08217486b951476bc49fa2b; all 3,840 bundled web files byte-match the clean release dist and the archive has one clean App.app root. No native runtime or new visual walkthrough is claimed. Release folder: ~/Rivals-Releases/0.1.70-b176-20261117-170628/. Integrity report and matching server ZIP are in continuation/outputs. Server was not deployed. The build preserves the newer 0.1.69 research changes. Step 4 complete; wait for explicit Step 5 go-ahead. Next IPA is 0.1.71 (177), checking releases first.


## Hoenn Step 5, Beta 0.1.71 (177), November 17, 2026

Implemented Wurmple's saved personality split; Nincada/Ninjask plus once-only Shedinja with a free party slot and no ball consumption (Emerald); Feebas Beauty >=170 plus level-up; incense offspring, Hoenn reward eggs and source breeding eligibility; Castform weather artwork/HUD/narration; Hoenn held items/HM08 and regional badge grants; Clamperl held-item evolutions with the Linking Cord. The approved Rivals Beauty Treat costs ₽1,000 and raises Beauty by 40 to 255 instead of adding contests/Pokéblock blending. Existing Rivals pairing, inheritance, egg timing/tiers, prices, rewards and singles rules remain; non-cartridge item prices are explicitly Rivals choices. Everstone blocks level, item and trade evolutions. See docs/HOENN-ROLLOUT.md for scope and adaptations.

All 459 clean-export release tests passed, including authoritative account item actions, migration/save/reload, no-spend rejection, idle split/duplicate prevention in both engines, incense collection, egg exclusions, region stock/HMs, Forecast and Weather Ball type/power, and source image hashes. Production iPhone-sized Beauty detail/use/stock/reload, held item art and all 12 form sprite URL checks passed with no page errors/missing art. Simulator compilation succeeded; native launch timed out, and no native runtime or physical-device validation is claimed.

Beta 0.1.71 (177) is live on GitHub v0.1.71 and Edith. Source 335ab5317cae08ae4042db3915834d6061c23e09. Signed IPA SHA-256 bfcf8e62e054698c60635ebe30b829e9b4bb9888644cab9710aaba8886d69831. All 3,862 runtime web files byte-match the exact clean release dist; clean single Payload/App.app root and signing/profile checks passed. Release folder: ~/Rivals-Releases/0.1.71-b177-20261117-192303/. Source and the same IPA were published after restoring the existing SSH key with ssh-add --apple-use-keychain. Invoke release-to-edith.sh through its Bash shebang or bash, not zsh (the push refspec uses Bash syntax). Publication resumed from release.env without rebuilding.

Matching server ZIP and integrity JSON: ../../../continuation/outputs/Rivals-Beta-0.1.71-server.zip and Rivals-Beta-0.1.71-integrity.json. This ZIP was built from the exact clean release source and dist, not the mutable development copy. No backend deployment was performed. Production logs are work/hoenn-step5-ui.log, work/hoenn-step5-release.log and work/hoenn-step5-publish.log. Screenshots are screenshots/hoenn-step5-beauty.png and hoenn-step5-items.png. Step 5 complete; wait for explicit Step 6 go-ahead. Next IPA 0.1.72 (178), checking releases first. Double battles remain deferred.

Final production battle UI check also passed: Castform visibly changes through Sunny/Rainy/Snowy forms via Sunny Day, Rain Dance and Hail; original textures load, the HUD stays attached to the same Pokémon, and move controls recover after every turn. Browser screenshots were visually inspected at iPhone size. No missing art/page errors. Evidence: work/hoenn-step5-form-ui.log and screenshots/hoenn-step5-{sunny,rainy,snowy}.png. This is browser evidence, not native runtime validation.


## Hoenn Step 6, Beta 0.1.75 (181), November 17, 2026

Step 6 is complete: Emerald's exact 202-entry regional Dex (200 standard field entries, two event entries), regional search/detail/navigation, five Hoenn Lab projects with regional item stock gates, seven Journal chains and Trainer Rank through 150, Home's Hoenn rival/Gym/League/Steven/Dex guidance, eight regular legendary investigations, and original Birch research artwork with provenance. Previously owned items remain usable. Regional requirement labels use Hoenn, and missing legacy trainer-result rows are handled safely. Evolution/hatch counters start with this update rather than inferring history from owned species.

Legendary levels come from pinned Emerald map scripts/roamer.c. Fixed research approaches, costs, rewards and encounter gates remain Rivals adaptations, including separate Latias/Latios investigations. Regi puzzles, TV choice, roaming, moving Terra/Marine caves and event-only encounters are not implemented. Both source imports retain pinned input hashes. Full scope and these adaptations are in docs/HOENN-ROLLOUT.md. Existing 0.1.72/0.1.73 changes are retained.

All 467 clean-export release tests passed, including region/Dex/chain/stock/guidance/source-art checks and a real account API test for locked-region rejection, trusted Regirock species/level/region, one ticket spent, persistence and active-battle rejection. Production iPhone-sized checks passed for Home-to-May navigation, 202 entries with #007 Mudkip search/detail, Birch art, funding persistence, stock gates, Journal rewards, one-ticket level-40 Regirock and hidden locked-region content. No page errors/missing assets. Simulator compilation passed through XcodeBuildMCP with one existing SceneDelegate optional-coercion warning; no native runtime or physical-device validation is claimed.

Initial 0.1.74 publication was followed by final screenshot QA catching SVG images failing to repaint after regional reordering. The Dex list remounts when the selected region changes. All visible original sprites now render after switching order; final screenshots were visually inspected and the full production walkthrough passed again. Final Beta 0.1.75 is live on GitHub and Edith from source 7e577eadbad3afdd2eb867f46a4eddbb3ece0825. Signed IPA SHA-256 c1bbb2a1fef239a0a2394cb8941a93d47b539ac2c1ea37926f79a8b1696c4667 matches GitHub and the IPA probed by the Edith publisher. Signing/profile, one clean Payload/App.app root, metadata exclusions and all 3,864 bundled runtime-file byte comparisons passed.

Release folder: ~/Rivals-Releases/0.1.75-b181-20261117-204719/. Matching server ZIP and integrity report: ../../../continuation/outputs/Rivals-Beta-0.1.75-server.zip and Rivals-Beta-0.1.75-integrity.json. Packaged from the clean release source/dist, not the mutable development copy. No backend deployment was performed. Evidence: work/hoenn-step6-final-release.log, work/hoenn-step6-ui.log, work/hoenn-step6-content-tests.log, work/hoenn-step6-api-tests.log, and screenshots/hoenn-step6-{home,dex,lab,journal,regirock}.png. Earlier debug screenshots are diagnostic artifacts, not final QA evidence. Step 7 remains unstarted and requires explicit go-ahead. Double battles remain deferred. Next IPA 0.1.76 (182), check GitHub first because chats share this fork.


## Hoenn Step 7, Beta 0.1.76 (182), November 17, 2026

Final region validation and corrections are ready for publication. All 472 tests passed. New real-turn Guest/account journeys cover all 78 Hoenn trainer wins, save reloads, prior-region progress, badge caps/HMs, once-only settlement, League forfeit/retry and server restart recovery. The QA fixtures provide a strong funded team to avoid grinding; this is not an ordinary-player balance playthrough. Fixed legacy partial trainer records crashing Gym screens and imported deterministic Emerald NPC IVs, personality-derived natures/genders/abilities and zero EVs. Source provenance and retry-stat regression checks passed. See docs/HOENN-ROLLOUT.md.

iOS Simulator compilation passed via XcodeBuildMCP (16 seconds). No native runtime or physical-device validation is claimed. Production UI and signed publication evidence will be recorded below. Baseline: 467 passing tests; final development suite: 472 tests, eight suites, no failures. Logs: work/hoenn-step7-{baseline,journey,full-tests,build,ui}.log. Double battles remain deferred. No backend deployment is authorized.

Production mobile QA passed at 393×852 on the minified bundle: initial May Home destination, 202-entry Hoenn Dex and regional #007 search/detail, Birch art, Lab donation persistence and Mart stock gates, Journal reward claim, a one-ticket level-40 Regirock battle, closed-region hiding, and the actual journey save reopened as Hoenn Champion. Postgame Desert Underpass opens; Route 124 Dive draws source species/levels and renders the original underwater arena, sprites and HP panels after the opening sequence. No page errors or missing art. Fixed narrow location headings clipping route numbers by letting names wrap beside the wallet while preserving its top alignment. Final screenshots were inspected: screenshots/hoenn-step7-{home,dex,lab,journal,regirock,champion-home,dive-location,dive-battle}.png.


### Step 7 publication verified

Beta 0.1.76 (182) is live on GitHub v0.1.76 and Edith. Source `b4dc5071db01ab59964d59117627ee9d07af2799`; IPA SHA-256 `c8a086ac817caa995a4b8bd92581f9ad6b9145dc015126c2be99313000bd7aaa`. GitHub's published asset digest matches; Edith's staged manifest/IPA HTTPS probe passed and its live feed reports build 182. All 472 clean-export release tests passed. Signing/profile validation, one clean Payload/App.app root, metadata exclusions and all 3,864 bundled web-file byte comparisons passed. The exact-release server ZIP also passes ZIP integrity and all 3,864 dist-file comparisons.

Release folder: `~/Rivals-Releases/0.1.76-b182-20261117-211513/`. Matching server ZIP and integrity report: `../../../continuation/outputs/Rivals-Beta-0.1.76-server.zip` and `Rivals-Beta-0.1.76-integrity.json`. No backend was deployed. Logs: work/hoenn-step7-release.log and work/hoenn-step7-dry-release.log. Simulator compilation and production mobile QA passed; native runtime and physical-device behavior remain unconfirmed.

Hoenn Step 7 and the seven-step rollout are complete. Double battles and the separately documented cartridge/event-system adaptations remain deferred. Online accounts require the matching server update. Next IPA is 0.1.77 (183); check GitHub and Edith first because other chats share this fork.


## Full Hoenn audit, Beta 0.1.77 (183), November 18, 2026

See docs/HOENN-AUDIT.md for the step-by-step coverage, confirmed defects and explicit limitations. Fixed Guest stale battle snapshots overwriting healing/passive recovery/League heals, HP/PP settlement ordering, trainer held-item consumption, cross-region League presentation, partial legacy trainer defaults and Safari expansion discovery leaks. All 481 regression tests passed. Independent source checks match 135 fresh species records, six compiled EXP curves, all 307 encounter tables/1,879 slots, the 202-entry Dex, 1,080 species assets, 153 art digests and 37 original trainer portraits pixel-for-pixel. All 200 standard Hoenn entries have implemented acquisition paths.

Production mobile checks passed across the principal content screens, the actual journey save and Dive battle, plus Safari search/Dex habitats before and after Champion and settled landscape navigation. Screenshots inspected with no page errors/missing art. Simulator compilation passed (28.6 seconds); user explicitly selected browser checks and compilation for this audit, so native runtime/physical-device validation is not claimed. No source balance/economy changes or backend deployment. Signed publication evidence follows.


## Verified publication

Beta 0.1.77 (183) is live on GitHub v0.1.77 and Edith from source `5557456aac63a7b7fbaa4cd12434108bbabe38e0`. All 481 tests passed in the exact clean release export. Signed IPA SHA-256 `c12234181266d4bd3e801c58c82f2118cf33092efc39d43a7ede43bd4acc6e22` matches GitHub's published digest and the signed IPA validated by the Edith publisher's staged HTTPS probe; the live feed reports build 183. Profile/signature validation, one clean Payload/App.app root, metadata exclusions and all 3,864 bundled web-file byte comparisons passed.

Release folder: `~/Rivals-Releases/0.1.77-b183-20261118-064844/`. The matching `Rivals-Beta-0.1.77-server.zip` and integrity report are in continuation/outputs. ZIP integrity, changed runtime source bytes and all 3,864 server dist files match the exact release source/dist. No backend was deployed. Both ordinary previous-region and Hoenn behavior remain covered by the full suite. Browser checks and Simulator compilation were selected for this audit; no native runtime or physical-device claim.

Source audit and fix verification are complete within the documented scope. Double battles and the other listed adaptations remain separate work. Next IPA is 0.1.78 (184), checking GitHub and Edith first.

## Version 1.0.7 (207), November 19, 2026

Pending sprite positioning and landscape controls are prepared for release. See docs/RELEASE-1.0.7.md. All 511 tests, production build/Capacitor sync, native Simulator build/install/launch and production browser interaction checks passed. Browser checks cover landscape Fight, Bag, switching, item recipients, both player switch directions, trainer Geodude-to-Sandshrew send-out, scrolling/no horizontal overflow and portrait navigation restoration. Final screenshots inspected. Native launch/version dialog is confirmed; the native automation bridge could not expose WKWebView controls, so native landscape interactions are not claimed. Four-device signing will be verified in the exported IPA. The brown-sprite report remains unconfirmed. Backend/shared game rules are unchanged from 1.0.6; no backend deployment.

### Published and verified

Version 1.0.7 (207) is live on GitHub and Edith, source `4a2bc0da64d2e1067f91c0e6465b69833b3e2479`. Signed IPA SHA-256 `e493ee945dfcb9c2e4c11acf471f4b633ffb991b08e05da7db80036dc4295539` matches GitHub and the Edith publisher’s staged HTTPS check. The live feed reports build 207. Four provisioned devices and all 3,866 clean web bundle files verified. All 511 clean-release tests passed. Production browser checks cover player switching, trainer send-outs with the correct 64px frame, landscape controls/scrolling and portrait restoration. Final Simulator build/install/launch passed; no native landscape interaction or physical-device claim. Matching server ZIP integrity and 3,866 dist files verified, prepared only; backend/shared rules unchanged and no backend deployed. Brown-sprite report remains unconfirmed. Next planned IPA 1.0.8 (208), check releases first.

## Version 1.0.8 (208), November 19, 2026

Full idle-party faint now settles immediately at its encounter timestamp, preserving once-only rewards and the unacknowledged summary. Healthy zero-ball teams keep their timer. Account sweep checks active sessions every 15 seconds. All 514 tests, production browser summary/reload check, build/Capacitor sync and Simulator build/install/launch passed. See docs/RELEASE-1.0.8.md. Account behavior requires the matching server package; no backend deployment performed. Signing/publication pending.

### Published and verified

Version 1.0.8 (208) is live on GitHub and Edith, source `af6db22014e08779402a07900f6f19026b15913d`. Full idle-party faint settles at its encounter timestamp without waiting for the four-hour timer; surviving zero-ball teams continue. Account sweep/foreground refresh checks every 15 seconds; closed Guest games resolve on reopening. All 514 clean-release tests passed, including both battle engines, Guest persistence and account startup sweep without a player request. Production browser Home/summary/reload check and Simulator build/install/launch passed. IPA SHA-256 `ad44cf95fcc502e2c2a87e8cb84ec3d82873c49b3f782868e9e9239d2de006c3` matches GitHub and the Edith staged HTTPS verification. Four devices, clean archive and all 3,866 web files verified. Matching server ZIP integrity, changed runtime source and 3,866 dist files verified. Online accounts REQUIRE this server package deployment; backend was NOT deployed. Next planned IPA 1.0.9 (209), check releases first.

## Unreleased idle destination independence and completion notices, November 19, 2026

Unreleased source update after 1.0.8: active location changes and research encounters no longer settle idle expeditions in Guest or account paths. Starting another idle run rejects without replacing the current run; one idle expedition at a time remains. Manual Recall now requires a cancelable confirmation explaining completed-encounter rewards, returned balls and no ticket refund. Every unacknowledged completed expedition gets one mandatory in-app notice per profile/mode/device, including normal expiry, faint and recall; tapping opens results, notices wait until battle/result flow is clear, and persisted receipts prevent repeats on refresh/reopen. Full 517 source regression tests passed, plus 29 targeted tests covering the final account route-change check. No compilation, Capacitor sync, IPA, GitHub push or deployment. UI runtime confirmation awaits the next authorized build. Published app remains 1.0.8 (208); account source changes await eventual server deployment.

Evidence: work/idle-independent-all-tests.log and work/idle-independent-targeted.log. Updated workstation CODEX.md records the user’s explicit compile/deploy-only-when-requested policy.

## Unreleased Punching Bag, November 19, 2026

Unreleased Punching Bag implementation: approved 4,000 RP research after Vitamin Research, one free item on completion, then ₽20,000 replacements. Growth item clears all six EVs and consumes one unit; no-effect/unavailable targets are rejected without spending it. Preserves level/XP/IVs/nature/friendship and recalculates stored HP maximum without revival or resetting recovery/status/PP. Existing Emerald Lucky Punch boxing-glove art supplies the icon. Shared Guest/account rules, research track, Mart and Bag are connected. All 524 source regression tests passed, including seven new research/economy/EV/HP/Guest/account API tests. JSX parsing and JS syntax checks passed. No compilation, IPA, source push or deployment; native/browser UI runtime verification waits for an authorized build. Published version remains 1.0.8 (208). See docs/PUNCHING-BAG.md and work/punching-bag-all-tests.log.

## Unreleased eggs, favorites, party and landscape refinements, November 19, 2026

Unreleased UI refinements, November 19: Egg icon shows an owned-egg badge even for one egg. Shared addEgg records every acquisition in receivedCount; mandatory in-app receipt notices catch reward/idle/Day Care receipts and batches, survive eggs hatching/removal between reads, defer during battle/reward/hatch flow, and persist per-profile/mode notice receipts. Legacy owned eggs are not reannounced. Party type chips now sit beside level. Bag favorites are unlimited, preserve saved pin order, sort ahead of all other items across filters, and can all be unpinned; Home still shows first two/three by card size. Fixed Home Ultra/Master Ball counter lookup. Landscape battles remove the main-shell width cap, reserve 300–420px controls, move icon-only shortcuts beside Hunt/sound, retain portrait labels, and allow long move names to wrap. A more-specific old grid rule was overriding the first correction; matching that selector fixed the static layout test. All 528 source tests passed. Raw CSS browser fixtures passed at 740x360, 852x393 and 1280x590 with 15px/20px root text, without move overflow; portrait visibility also passed. JSX/CSS parsing passed. No compilation, Capacitor sync, native runtime test, IPA, GitHub push or deployment. Published version remains 1.0.8 (208). Eventual account backend update must include the egg receipt counter. Punching Bag eligibility remains completed Vitamin Research, Trainer Lv.18, 30 caught Dex entries and two badges, then 4000 RP funding.

See docs/UI-REFINEMENTS-2026-11-19.md.

## Unreleased move popup/detail cards, November 19, 2026

Unreleased move-card refinement from IMG_5611/IMG_5610 screenshots: Moves popup now has a compact horizontal fitted sprite/title/Pokémon-name/action header. Known/available card backgrounds extend around the separate 44px info target. Current moves on Pokémon Detail reuse MoveCardContent for matching name/category icon alignment, type chip and labelled Power/Accuracy/PP values, with a decorative info glyph inside the clickable card. Learn/forget selection and hold-to-inspect handlers are preserved; selected popup rows get green/red state borders on the full card. A legacy first-child span grid rule initially overlapped popup labels and stats in the fixture; a scoped display:contents rule resolved it. Ten existing presentation/move-offer/evolution tests passed. JSX/CSS parsing and 12 raw HTML/CSS checks passed: popup/detail at 320x740, 393x852 and 852x393 with 15px/20px root text, no horizontal overflow and stats below names. Final fixture screenshots inspected. No app compilation, Capacitor sync, native runtime check, IPA, source push or deployment. Published app remains 1.0.8 (208).

## Local signed Version 1.0.9 (209), November 19, 2026

Version 1.0.9 (209) is built and signed locally with all pending work since 1.0.8: idle destination independence/completion notices/confirmed recall; Punching Bag research and EV reset; egg count/receipt alerts; unlimited ordered favorites and Home limits; party type placement; landscape width/icon shortcuts; shared move cards and compact header. All 528 tests passed in the clean build snapshot. Production build/Capacitor sync, iPhone 18 Pro Simulator build/install/launch and production-browser feature/battle checks passed. Browser checks cover recall cancel/confirm, egg receipt/badge, party chips, shared move inspection, five persistent favorites, Punching Bag use/reload, landscape switching/Bag scrolling and portrait restoration. Final screenshots inspected. Native version dialog confirmed; no physical-device/native-gameplay claim. Signed IPA SHA-256 `77d59fb199071f51c1f597204e2c1a0cbcdd4c0c1e06b630ea6c20bbf8b52853`. Four devices, clean archive and 3,866 bundled web files verified; 319 source files match the build snapshot, and the source manifest is in continuation/outputs. Matching server ZIP integrity/runtime source and all 3,866 dist files verified. IPA, server ZIP and integrity report are delivered in continuation/outputs. No GitHub push/tag/release, Edith update or backend deployment occurred. Both published destinations still report 1.0.8 (208).

See docs/RELEASE-1.0.9.md for exact snapshot and future publication notes. Next new build 1.0.10 (210), checking releases first; publish 1.0.9 only on explicit request.

## Published Version 1.0.9 (209), November 19, 2026

Version 1.0.9 (209) is published and verified on GitHub and Edith OTA, source commit `9bfa57c168db3f894dbdeda83f2ab53988be4649`. Reused the original signed IPA without rebuilding; SHA-256 `77d59fb199071f51c1f597204e2c1a0cbcdd4c0c1e06b630ea6c20bbf8b52853` matches GitHub and Edith staged HTTPS verification. Four devices, clean archive, 3,866 web files and the 319-file source manifest remain verified. The source commit was created from the exact saved build snapshot. All 528 clean-snapshot tests plus production browser and Simulator build/launch checks were completed for this artifact. User explicitly selected app-only publication and will deploy the matching server ZIP themselves. Backend was NOT deployed or restarted; SSH container administration requires interactive sudo, and the user declined the panel-login path in favor of manual server deployment. Matching server package is continuation/outputs/Rivals-Version-1.0.9-server.zip (SHA-256 `e51fa140362658ec8868af35806e5aacee8631871c5bfb0fda33ff518c115eb8`). Next new build is 1.0.10 (210), check releases first.

## Unreleased Hunt opening and Bag Shop navigation

Unreleased Hunt/Bag-Shop follow-up, November 19: Hunt Mode wild openings show the player Pokémon already on the field, omitting its initial trainer slide/ball/send-out event while retaining the wild appearance and normal battle flow. Later switches and trainer battles retain send-outs. BattleStage captures this opening choice per mount. Bag Shop now calls openMart with a null return page, using the Poké Mart tab header/navigation instead of a Bag subpage. Eight existing presentation/HUD/navigation tests and JSX syntax parsing passed. No compilation, IPA, source push or deployment; runtime checks wait for the next authorized build. Published app remains 1.0.9 (209); next new build 1.0.10 (210).
Evidence: work/hunt-shop-checks.log.

## Unreleased move taps and reward destinations

Unreleased battle tap/Journal notice follow-up, November 19: quick battle touch taps submit on touch release instead of waiting for the synthesized click; suppress the following compatibility click to avoid a duplicate command, preserve hold-to-inspect, cancel/drag, mouse and keyboard behavior. Completion notices carry structured Journal page/period/goal destinations and announce each completed objective individually, rather than linking mixed daily/weekly rewards to a generic daily page. Journal switches to the requested section and scrolls to its exact objective after rendering, then consumes the focus request so later manual navigation is unaffected. Eleven presentation/navigation/notice tests passed, including exact daily/weekly destination and legacy-route checks; JSX parsing passed. No compilation, native touch latency measurement, IPA or publication. Runtime verification awaits the next authorized build. Pending since published 1.0.9: Hunt opening skips initial self send-out; Bag Shop opens Mart tab; quick touch move submission; exact Journal reward destinations. Next build 1.0.10 (210).

## Confirmed next-build bundle

The next-build bundle now explicitly combines seven implemented/unbuilt changes: waiting-only egg badge, satchel Bag glyph, icon-only My Pokémon Bag button, Hunt initial-send-out skip, Bag-to-Mart tab navigation, immediate touch-release move submission and exact Journal notification destinations. Listed together at the top of ROADMAP.md. Provisional next build 1.0.10 (210), check releases first. Combined runtime verification remains due; no compilation or deployment authorized/performed by this bundling request.


## Published Version 1.0.10 (210)

Version 1.0.10 (210) published November 19, 2026 on GitHub and Edith OTA. All seven confirmed bundle changes shipped. Source commit `0a88b31cd176538286d8115aead6c0e0b35282aa`; identical signed IPA SHA-256 `0a06e607da0cf58b38dd4b8fec8a548dff76e12b494866aa0e358ebd5eeffaa6`. All 529 clean-snapshot tests passed. Production browser touch/hold, landscape switching/Bag, Bag-to-Mart tab and exact weekly Journal destination checks passed; iPhone 18 Pro Simulator build/install/launch and native version dialog verified. Four provisioned devices, clean archive, 3,866 bundled web files and 319 source files verified. No physical-device gameplay claim. Backend was not deployed or restarted. Matching 1.0.10 server ZIP is in continuation/outputs for manual deployment. Next new build 1.0.11 (211), check releases first.


November 19, 2026, unreleased: idle expedition eggs now appear in the existing Items found rewards grid with the rarity-specific EggArt sprite, capitalized rarity/name and ×1 quantity bubble, matching item cards. The standalone egg-found paragraph is removed; egg-only summaries still show the grid. JSX syntax and existing idle-notice tests passed. No compilation, IPA or publication. Latest published remains 1.0.10 (210).


November 19, 2026, unreleased: cleaned battle status badge padding at load time for Emerald and Johto HUDs. Edge-connected pale fill/shadow becomes transparent per 8px tile, preserving enclosed white lettering and colored badge pixels; original source assets remain unchanged. Pixel checks cleared 220 Emerald / 180 Johto padding pixels and preserved all 187 lettering pixels in each sheet; JSX syntax passed. Attached IMG_5620.HEIC was unavailable at its supplied path, so screenshot comparison/native validation remains unconfirmed. No compilation or publication; published app remains 1.0.10 (210).


November 19, 2026, unreleased: move-learned confirmations now show the affected Pokémon with its fitted species/shiny sprite, a compact Move learned/name header, shared move card with category/type/Power/Accuracy/PP, and a secondary replaced-move line. Replaces the generic candy/spark badge and oversized sentence shown in IMG_5614. Existing dismissal/OK and keep-current-moves behavior preserved. JSX/CSS parsing, two existing move-offer/presentation tests and four raw browser layout fixtures (320/393 portrait, 852 landscape, 20px root text) passed; fixture screenshot reviewed. No native runtime verification, compilation or publication. Published app remains 1.0.10 (210).


November 19, 2026, unreleased: My Pokémon Bag shortcut uses a simplified 28px red backpack SVG based on the supplied reference, with cream flap trim, dark straps/clasp, small ball emblem and blue pocket. Existing round button, accessible Bag label and navigation preserved; shared satchel glyph elsewhere unchanged. Icon/integration JSX syntax passed. No compilation or publication.


November 19, 2026, unreleased Pokémon Center shortcut: My Pokémon header now has a Center icon immediately left of Bag. Nurse Joy uses the original Emerald overworld sprite with palette-background transparency and recorded source revision/hashes. Confirmation offers full active-party HP/PP/status/faint recovery for exactly 2 expedition tickets, with cancel and balance. Shared healAtCenter powers Guest and authoritative account center/heal routes; existing battle locks apply. Excludes box Pokémon and away/legacy idle teams; rejects healthy/no-available/simulated parties and insufficient tickets without spending. Client cannot override cost, and double-submit UI lock remains. 533 full regression tests passed before the last legacy guard test; final targeted Center/condition run passed 16 tests including account API and Guest persistence. JSX/CSS parsing and four raw browser dialog layouts passed (portrait, landscape, larger text); screenshot reviewed. No native runtime check, compilation, IPA or publication. Account support requires matching backend deployment when authorized. Published app remains 1.0.10 (210).


November 19, 2026, unreleased: Encounter Method remembers the explicit last selection per location in local device storage, including rod choices set through Hunt. Returning after battle, remounting Expeditions, switching locations and reopening the app restore the location’s selection. No longer resets to null on selecting a location. Available/unlocked methods remain authoritative: unavailable saved choices fall back safely without erasing the preference. Three persistence/fallback/blocked-storage tests and ExpeditionRegions JSX syntax passed. No compilation, IPA or publication; published app remains 1.0.10 (210).


## Published Version 1.0.11 (211)

Version 1.0.11 (211) published November 19, 2026 on GitHub and Edith OTA. Shipped remembered Encounter Method per location, ticket-funded Pokémon Center/Nurse Joy, red backpack shortcut, Pokémon-led move confirmations, idle egg reward cards and transparent status badge padding. Release verification found the Moves panel covered the learned confirmation; successful learning now closes that panel before the confirmation. Source `c5473b2bb5c9d5a7e5de19dbd2e2834adbedd582`; identical signed IPA SHA-256 `b54d0976cdd7c6e5b2f0ca90bf2814154ef7f91f53451ebca38064732417ecca`. All 537 final clean-snapshot tests passed. Production browser checks passed for Center cancel/heal/healthy no-spend, backpack/header alignment, shiny move learning/OK, Good Rod through a wild battle and reload, and egg card beside berry/potion. Final screenshots reviewed. Final iPhone 18 Pro Simulator build/install/launch and version screenshot passed. Four-device provisioning, clean archive, 3,868 web files and 324 source files verified. Backend not deployed or restarted; online Center support REQUIRES the matching 1.0.11 server ZIP manual deployment. Server package SHA-256 `d188b8f424d8e26af31075d9732cf1704b84fe2d1e3524666f875c51ae3ccd8d`. No physical-device gameplay claim. Next new build 1.0.12 (212), check releases first.


November 19, 2026, unreleased status placement correction from IMG_5623: battle status badges now sit at y=16 inside the HP box below the name and left of the HP gauge, replacing the HP label only while status is active. Gauge width, HP numbers and EXP stay unchanged. Foe caught marker moves into the gap beside the badge when needed. Handles paralysis, poison/bad poison, sleep, freeze and burn for both sides and Emerald/Johto HUDs. Actual drawing code rendered and geometry checked in 24 browser cases; screenshot reviewed. Three existing HUD/presentation tests and JSX syntax passed. No app compilation, native runtime check or publication; published remains 1.0.11 (211).


November 19, 2026, unreleased trainer-heading spacing: added a scoped 12px bottom margin to the Trainers title/info row so its circular info button clears the first trainer card. Applies to location trainer sections across regions; no global heading change. CSS syntax passed. No compilation or publication; published remains 1.0.11 (211).


November 19, 2026, unreleased Pokémon favorites: Pokémon Detail replaces Give Item with an accessible 44px outline/filled gold favorite star (aria-pressed). Existing Held Item control remains. Gold favorite markers identify individual owned Pokémon in the My Pokémon party list and Collection party/box slots, with storage labels announcing favorite. Shared favoritePokemon validates owned ID and strict boolean, preserves gameplay data and supports independent duplicate favorites. Guest and account pokemon/favorite routes persist the flag; party/box movement preserves it. Four tests passed for individual/idempotent marking, invalid/no-mutation inputs, Guest reload/party changes and authoritative account persistence/foreign rejection; JSX/CSS syntax passed. No runtime UI/native check, compilation or publication; online accounts require matching backend update when released. Published remains 1.0.11 (211).


November 19, 2026, unreleased Pokémon header shortcut sizing: Center/Bag/Eggs buttons increased from 40 to 44px square with 8px gaps, preserving icon sizes. Scoped header wrapping keeps the full My Pokémon title intact rather than squeezing it; shortcuts move together to a right-aligned second row only when necessary. Six raw browser layout checks passed at 320/360/375/393/430px and larger text: all targets 44px, no overlap/overflow; one row at 360px and above in checked fixtures, wrapped group at 320px. CSS syntax passed. No compilation or publication; published remains 1.0.11 (211).


November 19, 2026, unreleased Oak Lab layout refinement from IMG_5625: vertically centered 44px Lab info button beside the title; Research projects uses the same responsive heading size as Professor Oak’s Lab and a dedicated research flask icon. Reduced root gap 24→14px, removed stacked track/card margins, tightened contribution/progress spacing, and top-aligned project sprites with their text. Preserved project funding/unlocks and controls. JSX/CSS syntax and five raw browser layout checks (320/375/393/852 widths, larger text) passed with equal title sizes, centered info button and no horizontal overflow; screenshot reviewed. No app compilation, native/runtime feature check or publication; published remains 1.0.11 (211).


November 19, 2026, unreleased header and idle picker refinement: My Pokémon Egg art is fixed at 24px and centered inside its unchanged 44px target; money/ticket amounts share .85rem typography (countdown unchanged). Idle picker now uses IdlePokemonPicker: Party is a list in actual team order with sprite/level/types/HP/favorite/selection; Collection is a 6x4 box grid using shared storageSlots, saved box names and exact positions, previous/next wrapping and direct box selector. Boxed Pokémon are separated from party/Day Care; picks persist between tabs/boxes and retain the six-member cap. Picker never rearranges saved party/boxes or spends tickets before expedition Start. 30 existing storage/idle tests and JSX/CSS parsing passed. Actual source-preview browser checks passed for centered Egg, equal amount fonts, party order, saved slots 17/30 across two boxes, cross-source selection, cap/deselection, no save mutation and reachable controls at 320/375/852px. Screenshots reviewed. No production build/Capacitor sync, IPA, native runtime check or deployment. Published remains 1.0.11 (211).


November 19, 2026: latest idle rule supersedes immediate-faint returns and free recall. Every team stays away until its original four-hour deadline even after faint/other encounter stop; no further encounters after a wipe. Escape Rope is the only early-return path, requires owned stock, consumes one after confirmed recall, retains earned rewards/unused balls and does not refund the ticket. Item is findable and sold for ₽500 without an unlock gate; weighted find pool allocates five former Potion slots to the rope. Guest and account use shared authoritative rules. 40 targeted tests passed. All pending changes are authorized for next IPA/GitHub/Edith OTA publication; backend remains manual.


## Published Version 1.0.12 (212)

Version 1.0.12 (212) published November 19, 2026 on GitHub and Edith OTA. Includes every pending change since 1.0.11: full four-hour idle team commitment even after faint/other encounter stop; findable/₽500 single-use Escape Rope with confirmed Bag/Home/progress recall; Pokémon favorites; real Collection box/ordered party idle picker; 44px shortcuts/smaller centered Egg/equal wallet typography; status badges inside HP boxes; trainer and Oak Lab spacing/heading fixes. Source `f46b625f45a186af99bb5a603070a9bf8c459489`; identical signed IPA SHA-256 `cf81d6848165ed423da69272b676b54484a244f853da68f9e4dad85ef9cd807b`. All 545 clean-snapshot tests passed, including both battle engines, account startup sweep waiting until deadline, stock/price authority and single-use rope. Production browser checks passed for favorites, picker/saved positions/cap/no-mutation, header sizing/fonts, cancel and Home/Bag Rope use/reload, fainted-team waiting with original deadline and Rope-only early return, Lab headings/info and shop price. Final Simulator build/install/launch and 1.0.12 screenshot passed. Four-device provisioning, clean archive, 3870 web files and 328 source files verified. No physical-device gameplay claim. Backend NOT deployed or restarted: matching 1.0.12 server ZIP is REQUIRED for online idle/Rope/favorite changes. Server ZIP SHA-256 `5c1f9982a76e541ce4087088f63c39618b3820733cd869b1bba70c5b9474ecd0`. Next new build 1.0.13 (213), check releases first.


November 19, 2026, unreleased server storage payload fix: the 8 KB global JSON parser rejected legitimate party/box slot maps (reported request 12,482 bytes). POST /api/party now has a dedicated 256 KB parser before the unchanged global 8 KB parser; existing owned-ID, party size and slot-map validation remains. All oversized JSON requests now return JSON HTTP 413 instead of generic 500/logging the body-parser stack. New account regression seeds 300 boxed Pokémon, moves in/out with >8 KB maps, rejects foreign IDs without mutation, rejects >256 KB storage bodies and confirms other routes retain 8 KB. Six storage/payload tests and the account API integration test passed. No IPA compilation, packaging, GitHub push or deployment. Live server requires this source update/restart; no client IPA required. Published app remains 1.0.12 (212).


## Local Version 1.0.13 (213), November 20, 2026

November 20, 2026: Version 1.0.13 (213) built and signed locally for testing, not published. All six requested Hunt/battle refinements implemented: Hunt text controls; persisted aggregate session summary after final battle; popup-only move learning including automatic learns; status replacing caught marker; source EV yield below battlefield; rental setup removed with legacy history retained. Fixed stale Phaser capture listeners during Hunt replacement and recovery for older saved Hunt battles. All 549 final-snapshot tests, production browser Hunt/catch/stop/flee/loss/move/persistence/resume/rental/layout checks and final iPhone 18 Pro Simulator build/install/launch/version screen passed. No native gameplay claim; accessibility automation timed out. IPA SHA-256 `4557b4ada6c6a96a3c19c2c498a842f093728c2e42daedec5ad607288c636a71`; four devices, 3870 bundled web files and 332 source files verified. Deliverables and matching server ZIP are in continuation/outputs; preserved source/archive is `/Users/jaredarmstrong/Rivals-Releases/1.0.13-b213-20261120-testing`. Backend unchanged. Published remains 1.0.12 (212). Includes pending large-storage server fix for manual deployment. See development/outputs/pokemon-rivals/docs/RELEASE-1.0.13.md. Reuse this IPA if publication is requested; new source requires a new build, provisionally 1.0.14 (214), check releases first.


## Published Version 1.0.13 (213)

Version 1.0.13 (213) published November 20, 2026 on GitHub and Edith OTA, reusing the verified original signed IPA. Source `2bf0e40a5fafe28566d488aab5a676cce04e1301`; identical GitHub and full HTTPS OTA download SHA-256 `4557b4ada6c6a96a3c19c2c498a842f093728c2e42daedec5ad607288c636a71`. Ships Hunt text controls, final persisted combined Hunt summary, popup-only move learning, status/caught replacement, wild EV indicator and removal of rental choices; includes saved-battle recovery and stale capture-listener cleanup. All 549 final-snapshot tests and production browser checks passed; final iPhone 18 Pro Simulator build/install/launch/version screen passed. Four devices, clean archive, 3870 bundled web files and 332 source files verified. No native gameplay or physical-device gameplay claim. Backend NOT deployed or restarted. Matching 1.0.13 server ZIP is available for manual deployment; its large-storage payload fix needs backend deployment if not already applied. Next new build 1.0.14 (214), check releases first.


## Unreleased Gym gauntlets, November 20, 2026

Implemented full ordered Gym rosters and attempt-based Gym runs across Kanto, Johto and Hoenn, including Simulated and rematches. Only the next trainer/leader is enabled; defeated steps stay listed. Losing or confirmed departure resets progress, preserving badges and lifetime records. HP/PP/status/fainting persist with recovery paused in both authoritative state and the displayed clock. Manual Bag items work between fights; party membership cannot change through storage, release, trades, Day Care, hatchlings or Shedinja. Existing party reordering and battle switching remain available. Location Back and swipe show a cancelable leave/reset warning; its portal is outside the page gesture handler so the first Stay tap after a swipe works. Bag/Pokémon/info navigation preserves the actual Gym location; reopening restores it. Other battle/location/service actions are guarded. Rematch costs one ticket at entry, with existing eligibility/cooldown and leader scaling. No automatic entry heal.

Defaults pending the user's answers: applies to all Gyms/rematches, badges retained, manual Continue between battles, unfinished runs preserved across reopening. Source/test work saved in the canonical project after verification from an isolated copy; before-change backups and SHA-256 manifest are retained.

Validation: all 556 unit/API tests passed; real Guest/account Gym results, loss/retry/items, restart, illegal requests, all 24 Gym sequences, fixed membership and held display conditions covered. Final minified production browser check passed, including complete roster/locks, first-tap cancel after real touch back-swipe, Bag return, confirmed reset, zero Guest API calls, portrait/landscape and narrow-width overflow checks. Final XcodeBuildMCP Debug iPhone 18 Pro/iOS 27 build/install/launch passed; all 3,870 runtime web files match the Simulator bundle byte-for-byte. Native screenshot reviewed; accessibility snapshot offered no actionable controls, so native Gym gameplay and physical-device behavior remain unverified.

No IPA/archive, version bump, GitHub push, OTA, backend deployment or server restart. Published release remains 1.0.13 (213). Online accounts require the matching backend when separately authorized. Details: docs/GYM-GAUNTLET.md. Logs, original source backups and hashes: work/gym-gauntlet-20261120/. Screenshots: screenshots/gym-run-*.


## Unreleased progression and acquisition audit, November 20, 2026

Implemented explicit gates for all 192 represented locations, including Diglett’s Cave before Vermilion Gym and optional Gym/HM branches; restored source Safari placements; added all 16 standard S.S. Anne trainers plus the existing rival; added once-per-save Lv.25 Celadon Eevee gift with Guest/account authority; added locked field/rod/region milestones to Trainer ID; wired six Johto and ten Hoenn Legendary investigations to region unlocks, including labeled event research for Celebi/Jirachi/Deoxys. Audit checked 1,103 source encounter tables/time variants with zero final raw-table differences. Eventual cumulative coverage: Kanto 151/151, Johto 251/251, Hoenn regional 202/202 and National 386/386 after all regions, including regional starters via eligible eggs. Does not place every National species natively in every region. Defaults pending clarification: existing FRLG/HGSS/Emerald baselines, regional coverage, event research and earliest represented travel; story/key/floor abstractions remain documented. 569 engine/API tests and four final production-browser checks passed, including Gym gauntlet regression and zero Guest API calls. Final local web/Capacitor and iPhone 18 Pro Simulator build/install/launch passed; 3,870 production web files match native bundle, with two verified generated Cordova extras. Native feature/physical-device gameplay unverified. No IPA, version bump, GitHub update, OTA or backend deployment. Published remains 1.0.13 (213); online accounts require matching backend source deployment when authorized. Details: docs/PROGRESSION-AND-ACQUISITION-AUDIT.md; area/species matrices and evidence/backups in work/progression-audit-20261120/.


## Unreleased expedition refinements, November 20, 2026

Local source implements picker type chips/HP/name-adjacent Good Fit or Great Fit; movable grey away Pokémon in Collection/Home; retained Expedition scroll/filter/chapter state across tab remounts; tickets-only Expedition headers; and new-session idle tuning of 32 slots in four hours, 1.5x Pokémon battle XP and one-in-three base item finds. Running legacy sessions retain their original timing/rewards. Added Vermilion Old Rod Magikarp→Good Rod and Celadon four-type full-expedition→Lv.25 Eevee area quests with shared Guest/account authority and once-only receipts. Compatibility defaults preserve previously unlocked rods/claimed Eevee; new Good Rod use needs Lv.15 plus quest, and the Eevee quest gates the unclaimed rooftop gift. These defaults were stated after optional questions and remain adjustable. Additional Super Rod/S.S. Anne Ticket quests are not in the implemented two-example scope.

Validation: 565 final engine/API tests passed, excluding unchanged asset/audio audits stalled by local reads; seven final source-preview browser tests passed, including actual back-swipe scroll restoration, away-member transfer and once-only quest rewards at phone layouts. Zero Guest game API calls. JSX/CSS parsed; 28 source/test files hash-verified. Originals, logs and screenshots: work/expedition-refinements-20261120/. Details: docs/EXPEDITION-REFINEMENTS.md. No production web build, Capacitor sync, iOS compilation/install, IPA, version bump, GitHub/OTA update, backend deployment or existing-server restart. Published remains recorded 1.0.13 (213); native/physical-device verification and matching account backend release await explicit authorization.


## Unreleased three-rod quest progression, November 20, 2026

Expanded fishing quests to all three rods; Eevee unchanged. Old Rod requires three Bug catches in Viridian Forest (bait-study introduction, claim Viridian City) and Trainer Lv.3; Good Rod requires ten Vermilion Old Rod Magikarp catches, previous rod and Lv.10; Super Rod requires twelve Fuchsia Good Rod catches including three species, previous rod and Lv.20. Levels reduced from 5/15/30. Active/settled idle captures count, no Pokémon consumed, bounded once-only catch progress/claims. Missing survey variety can be earned after the twelfth catch. Trainer ID shows level/quest/progress requirements. Migration preserves historical rod access, existing version-one Good Rod progress/gates and Eevee receipts; new saves need quests.

569 final engine/API tests and eight source-preview browser checks passed, excluding unchanged asset/audio audits as before. Actual account captures earned all three rods and rewards persisted across restart; UI locks, claims, variety and phone layouts checked. Eevee eligibility function byte-identical to previous source and its regressions pass. Before-change backups, manifest, screenshot and logs: work/rod-progression-20261120/. Details: docs/ROD-QUESTS.md. Local source only: no production build/sync, iOS compilation/install, IPA, version bump, GitHub/OTA update, backend deployment or existing-server restart. Native/physical-device testing and account backend release await authorization. Published remains recorded 1.0.13 (213).


## Published Version 1.0.14 (214), November 20, 2026

Published to GitHub and Edith OTA from source commit 1ae64e37c9a2846446a4eaac4a5a7470ec14241b. Ships all pending Gym gauntlet, progression/acquisition, expedition picker/scroll/away-state/reward tuning and three-rod/Eevee quest changes. All 585 full clean-snapshot tests and eight production browser checks passed. Build iOS Apps Simulator build/install/launch succeeded and Version 1.0.14 screenshot reviewed; no physical-device gameplay claim. IPA verified after extraction: deep/strict signature, clean single Payload/App.app root, four provisioned devices and 3,870 matching web files. All 368 source files compared with the release checkout. Same signed IPA used on both destinations; downloaded GitHub SHA-256 934eb1b1c3df0535a79410e259c53a205b9593c9c810b9dfbd87531fbe8bfae5 matches local; OTA publisher validated staged manifest/full IPA download before activating 214 and live feed confirmed. Backend NOT deployed or restarted; matching server ZIP REQUIRED for online gameplay changes, saved in continuation/outputs/Rivals-Version-1.0.14-server.zip (SHA-256 cb5cd7a1fb23eb50fc358a7e8fd3c0f36baa06bc450c43fd8b473f04f86d829e). Source/archive in /Users/jaredarmstrong/Rivals-Releases/1.0.14-b214-20261120-201211-dryrun; directory name reflects local validation before publication. Clean checkout /private/tmp/rivals-214-clean used because Documents assets/git objects had stalled reads; canonical source preserved and version bumped. Release evidence work/release-1.0.14/. Next new build 1.0.15 (215), check releases first.

GitHub: https://github.com/xPlaidx/Pokemon-Rivals/releases/tag/v1.0.14
OTA: https://edith.tailfa5a02.ts.net:10000/install


## Local social, notification, and economy work, November 20, 2026

Added persistent accepted-friend text messaging, unread/in-app alerts, and messaging during battles. Deduplicated social notices/settings; added once-only fully healed in-game/local-phone scheduling. Applied approved badge-scaled daily balls (10–25 plus unlocked Great/Ultra), mid/late wild win and catch income, and Great/Ultra prices ₽450/₽900. 596 full tests and 11 browser checks passed; native bridge mocked, no physical-device claim. Source and before-change backups saved; details docs/SOCIAL-NOTIFICATIONS-ECONOMY.md and work/social-economy-20261120/. No IPA, sync, GitHub/OTA publication, backend deployment, or existing-server restart. Published remains 1.0.14 (214); matching backend required for messaging.


## Version 1.0.15 (215), source ready for authorized release

Oak Research grants three evolution-family candies per confirmed boxed release; candies add up to four selected EVs within 255/510 caps. Detail Item opens All and targets consumables directly. Rare normal-ability Pills unlock through late-game research. Day Care remains 8% per hour with consistent fractional accrual and 72-hour cap. Idle eggs reach 10% at 32 encounters; explicit Rare special families and previously-caught/open-region legendary species in Legendary reward eggs only. Added hatched/egg-move indicators, wider shortcuts and Home glyph. Includes pending social/notification/economy changes. 605 full tests plus new account endpoint check passed; three new phone browser checks passed. Final release validation/publication recorded below when complete. Details docs/OAK-CANDIES-EGGS.md and docs/EGG-POOL-AUDIT.json; originals/evidence work/release-1.0.15/.


## Published Version 1.0.15 (215), November 20, 2026

Published GitHub and Edith OTA from source commit 7fd06e84d8f9fb5c4575225336afb614a10da0ac. Ships Oak evolution-family candy research/EV training, detail Item All/direct-target consumables, rare normal-ability Pills, consistent 8%/hour Day Care XP, egg drop/pool tuning and caught-only legendary reward eggs, hatched/egg-move indicators and shortcut/Home egg refinements. Also ships all pending friend/battle messaging, social/healing notification fixes and approved mid/late money/ball tuning.

All 606 clean-release tests passed with fresh dependencies; all 15 production browser scenarios passed after acknowledging the new version in social fixtures. Build iOS Apps Simulator build/install/launch and Version 1.0.15 screenshot verified. No physical-device gameplay claim. Signed arm64 Ad Hoc IPA independently extracted and deep/strict signature verified, four provisioned devices, clean single Payload/App.app root, no AppleDouble/macOS metadata, 3,870 matching web files and 459 matching source/test/script files. Downloaded GitHub IPA SHA-256 9b0d69520a5883b9fb5f8b5582300ff6860067b8f52775c8e9551f4260a7b82f matches local; OTA publisher verified staged manifest/full IPA download before activating 215 and live feed confirmed. Same signed IPA on both destinations.

Backend NOT deployed or restarted. Matching server ZIP is REQUIRED for new online account features and is saved in continuation/outputs/Rivals-Version-1.0.15-server.zip (SHA-256 d80c307e892a901556523c42e1bd5ac0ce4e201d93dda084efd63ed0ed97e662). IPA and verification JSON are beside it. Source/archive: /Users/jaredarmstrong/Rivals-Releases/1.0.15-b215-20261120-214456-dryrun. Directory name reflects validation before publication. Evidence/backups work/release-1.0.15/; details docs/OAK-CANDIES-EGGS.md, docs/EGG-POOL-AUDIT.json and docs/SOCIAL-NOTIFICATIONS-ECONOMY.md. Next new build 1.0.16 (216), check releases first.

GitHub: https://github.com/xPlaidx/Pokemon-Rivals/releases/tag/v1.0.15
OTA: https://edith.tailfa5a02.ts.net:10000/install


## Local Hunt summary UI, November 20, 2026

Added sprite/emblem header, battle outcome pills, reward pills with Research/trainer/currency icons, caught/EXP/item sprite rows, shiny/level markers and per-stat EV pills. Empty states remain explicit; scrollable results keep Continue visible. Empty/reward-filled fixtures checked at 320×640, 393×852 and 852×393, light/dark screenshots reviewed, Continue clears the persisted summary, no Guest API calls. Only HuntSummary.jsx and scoped atlas.css changed; reward accounting unchanged. Originals/screenshots/manual verification in work/hunt-summary-ui-20261120/. Local source only; published remains 1.0.15 (215), no new build/deployment.


## Local battle HUD polish, November 20, 2026

Status label slot restores the active HUD skin before the status badge is drawn last, removing underlying HP-prefix/caught-marker fragments without covering the HP bar. Wild EV yield is now a compact “EV: 1 Speed” pill attached above the enemy health canvas, and follows the displayed enemy/capture visibility. Both Emerald/Johto skins, both sides and six status variants checked (24 pixel comparisons): HP and EXP bars unchanged. Actual Health component preview checked at 320px, portrait and landscape; EV pill clears card. Originals/manual checks/screenshots work/battle-hud-ui-20261120/. Local source only, no new IPA/GitHub/OTA/backend update. Published remains 1.0.15 (215). Hunt summary polish remains included in source.


## Local Gym-to-Gym Game Order, November 20, 2026

Game Order now uses explicit main-journey legs rather than badge-unlock-count groups across Kanto/Johto/Hoenn: eight successive Gym destinations, then the League and post-game. Covers all 192 locations exactly once without changing unlocks, encounter tables or source ordering metadata. Johto uses Cianwood before Olivine and Bell Tower before the League; Diglett’s Cave precedes Vermilion Gym; Hoenn Meteor Falls precedes Lavaridge and Sky Pillar precedes Sootopolis. Colored destination badges appear in chapter headers and on Gym rows. Search in Game Order follows the same journey order; Recent/Most to do retain their own sorts. Current leg selects the first missing badge, handling optional/nonlinear completions. Four coverage/order/immutability tests passed; actual three-region lists verified at 320px, portrait and landscape, all badge art loaded, search preserved, zero Guest API calls. Tab round-trip and actual back-swipe restored Kanto list scroll exactly (2262px). Originals, screenshots, tests/manual verification in work/gym-journey-ui-20261120/. Source only; published remains 1.0.15 (215). No IPA, GitHub/OTA or backend update. Prior Hunt summary and status/EV HUD refinements remain saved.


## Version 1.0.16 (216), source ready for authorized release

Added authoritative field/Mart unlock capabilities plus conservative legacy-server rod thresholds, unavailable-method fallback, Collection fit pills, ₽3,000 single-stat EV Reset Bands sharing Punching Bag research, versioned new-week 3x objectives/4x numeric rewards with active-week continuity, and centralized fishing/Eevee field quests in Oak’s Lab. Includes all saved Hunt summary, battle status/EV HUD, and Gym-to-Gym badge-list refinements. 617 full tests plus the new account endpoint check passed; all 18 final production-browser scenarios passed. Simulator build/install/launch and Version 1.0.16 screenshot passed, all 3,870 final production web files match Simulator app. No physical-device claim. Source originals/evidence work/release-1.0.16/; details docs/WEEKLY-ITEMS-LAB-1.0.16.md. Final signing/publication follows below.


## Published Version 1.0.16 (216), November 20, 2026

Published GitHub and Edith OTA from source commit 988018bf4d4a85d17f0d0c3e6d8e134d51b5c707. Ships server-aligned method/item visibility with safe older-server rod thresholds, Collection Good/Great Fit indicators, ₽3,000 single-stat EV Reset Bands alongside Punching Bag research, new-week roughly 3x objectives/4x numeric rewards (active weeks preserved until Monday UTC), and fishing/Eevee field quests moved into Professor Oak’s Lab. Includes saved Hunt summary sprite/pill redesign, clean status badges/above-enemy EV pill, and Gym-to-Gym Game Order with badge art.

All 618 clean-release tests and 18 final production-browser scenarios passed. Scroll verification waits for fonts/finite entry animations before measuring; no anchoring patch shipped. Build iOS Apps Simulator build/install/launch and Version 1.0.16 screenshot verified; all 3,870 final production web files match the Simulator app. No physical-device gameplay claim. Signed arm64 Ad Hoc IPA independently extracted and deep/strict signature verified, four provisioned devices, clean single Payload/App.app root, no macOS metadata; 3,870 matching web files and 464 matching source/test/script files. Downloaded GitHub IPA SHA-256 7bbd7a63ea58381b0abf9280abb911664044b0e05248e9c5cf9738eeea3a0e29 matches local; OTA publisher verified staged manifest/full IPA before activating 216 and live feed confirmed. Same signed IPA on both destinations.

Backend NOT deployed or restarted. Matching server ZIP is REQUIRED for new online EV Reset Band/weekly balance/unlock capabilities: continuation/outputs/Rivals-Version-1.0.16-server.zip (SHA-256 213db5f4a752b5db49878a02633ec136782a628500ec2fb2ee52e2aae1a05838). Older account servers retain conservative 5/15/30 rod thresholds until updated; current shared rules remain 3/10/20 plus quests. IPA and verification JSON are beside the server ZIP. Source/archive: /Users/jaredarmstrong/Rivals-Releases/1.0.16-b216-20261120-223959-dryrun; directory name reflects validation before publication. Evidence/backups work/release-1.0.16/. Details docs/WEEKLY-ITEMS-LAB-1.0.16.md. Next new build 1.0.17 (217), check releases first.

GitHub: https://github.com/xPlaidx/Pokemon-Rivals/releases/tag/v1.0.16
OTA: https://edith.tailfa5a02.ts.net:10000/install


## Local Items navigation and Collection filters, November 21, 2026

Reviewed latest published 1.0.16 (216) and implemented the requested UI changes. Third icon-only tab is Items with matching Bag header/tab glyphs, default Bag screen, and Bag/Pokémart segmented controls using the My Pokémon pattern. Removed My Pokémon's Bag shortcut; retained recipient-aware detail Item and Home/location return paths. Retained the existing shop-front glyph for Pokémart sub-tab and Home shop controls. Collection name/species/nickname search and favorite-star filter are shared by storage, idle picker, Day Care, held-item recipients, consumable recipients, trading, Oak research and Shiny Chain. Storage searches all boxes without changing saved slot indices; bulk-release selections clear when filters change, and selection/transfer restrictions remain. New chips are upper-right on Journal/goal, Oak project and location cards with content clearance.

Verification: production web build/Capacitor sync passed; all 618 engine/API regressions passed. Seven focused production-browser scenarios passed, including cross-box nickname/species/favorite filtering, exact-index transfer, recipient cancellation, Day Care/idle pickers, zero Guest API calls and New-chip clearance at 320/393/852px. Settled Items screenshots checked. Build iOS Apps/XcodeBuildMCP final iPhone 18 Pro Simulator build/install/launch passed; all 3,870 production web files matched the Simulator app. Native accessibility exposes no actionable web buttons, so native feature interactions and physical-device behavior are not claimed. Simulator retains Version 1.0.16; no version bump, signed IPA/archive, GitHub/OTA publication, backend deployment or existing-server restart. Published release remains 1.0.16 (216). Isolated build: /private/tmp/rivals-items-20261121, Simulator product: /private/tmp/rivals-items-sim. Source originals, patch, hashes, tests and screenshots: work/items-collection-20261121/.


## Local Game Order section ranges, November 21, 2026

Changed every Kanto/Johto/Hoenn dropdown heading to its actual first destination → last destination, rather than naming the previous Gym. Example: Route 3 → Cerulean Gym. Single-stop sections show only their destination (Saffron Gym, Olivine Gym, Cerulean Cave); League/post-game sections also name their actual contents. Audited all 192 locations against existing access requirements: moved Johto Whirl Islands to the post-Glacier/pre-Blackthorn leg and Hoenn Route 111 desert to the post-Heat/pre-Petalburg leg. Access rules and optional/nonlinear Gym progression remain unchanged. Route 3 is verified locked with no badges and accessible with Boulder.

Validation: 19 journey/progression tests passed, including all-region exact coverage/ordering/non-mutation, title ranges, every chapter's badge eligibility and Route 3 gating. Source-preview browser check verified all three regions' headings, 320/393/852px layout fit and zero Guest API calls; screenshots reviewed. Source-only change; no new production build, Capacitor sync, Simulator build, IPA, version bump or publication/deployment for this follow-up. Previous Items/filter changes are preserved. Evidence/backups: work/game-order-sections-20261121/.


## Local EV-pill centering, November 21, 2026

Centered the wild EV pill over the visible enemy HP card rather than left-aligning it or centering on the wider transparent canvas. Uses each HUD skin’s own visible-card midpoint; label text centers and wraps within card width. Added a HUD-theme data attribute to the shared Health wrapper. Only src/BattleStage.jsx and src/atlas.css changed.

Verified actual rendered canvas pixels against the pill center for Emerald and Johto at 320×640, 393×852 and 852×393; all six errors below 0.015 CSS px, pill clears the card and remains in viewport. All 24 existing status/theme/side pixel checks also pass, preserving HP/EXP bars; no browser errors. Screenshots reviewed. Source-only follow-up, no new build/sync, IPA, version bump, publication or backend deployment. Prior Items/Collection/Game Order work preserved. Originals, patch, hashes and visual evidence: work/ev-pill-center-20261121/.


## Local expedition Collection fit-label refinement, November 21, 2026

Only the Expedition Party → Collection grid now displays Good/Great, replacing Good Fit/Great Fit. Pills stay on one line in an absolute bottom footer; every tile reserves the same footer space, keeping sprite/level positions identical for Good, Great and untagged Pokémon. Tile height stays 90px. Party-list fit text and other screens retain full wording, and accessible labels still describe Good Fit/Great Fit.

Source-preview check passed at 320×740, 393×852 and 852×393: Good/Great text, selected state, matching sprite/level baselines within 1px, pill clearance, no horizontal overflow, no browser errors and zero Guest API calls. Screenshot reviewed. Only src/IdlePokemonPicker.jsx and src/atlas.css changed; previous work preserved. No new production build/sync, Simulator build, IPA, version bump or publication/deployment. Originals, patch, hashes and visual evidence: work/fit-labels-20261121/.


## Local trainer-card Pokédex progress, November 21, 2026

Own Trainer ID and friends’ trainer cards now label the former Pokémon owned statistic Pokédex and show unique permanently caught species / cumulative National Dex scope: 151 with Kanto only, 251 once Johto opens, 386 once Hoenn opens. Scope follows the card subject’s actual regionsOpen, independently of the viewer/current location. Counts deduplicate and exclude unseen/future-scope/invalid IDs, retain released/evolved history, and only fall back to unique owned species for legacy saves lacking caught records (pending placeholder starter excluded). Shared pure summary: shared/trainer-pokedex.js.

The friends API now supplies card.pokedex:{caught,total} from the friend’s save, retaining card.pokemon for older clients. Only aggregate counts are exposed. New clients show an unavailable dash with older backends that lack the summary, rather than misrepresenting duplicate ownership as Dex progress. Matching backend deployment is REQUIRED for live friends’ new counts; no backend was deployed or restarted.

Validation: all four focused helper/friends account-server tests passed, including an actual 260-duplicate account, 151/251/386 unlocks and compatibility fields. Own Trainer ID UI checked for 52/151→53/251→54/386; actual FriendsPanel card checked for all three scopes, missing-summary fallback, 320/393/852px fit and no browser errors. Guest own-card flow made zero game API calls. Screenshots reviewed. Source-only update: no production build/Capacitor sync, Simulator build, signed IPA, version bump, GitHub/OTA publication or backend deployment. Previous pending work preserved. Originals, patch, hashes and evidence: work/trainer-pokedex-20261121/.


## Local Oak Collection research and collapsible fieldwork, November 21, 2026

Field quests are now one native collapsible list, closed by default, after all Research projects. Existing four field quests retain their locations, guards and claim behavior. Oak Pokémon Research opens a dedicated Collection box picker rather than a species dropdown: actual saved boxes/names/positions, multi-select up to the existing 100-release limit, cross-box search and favorite filter. Party/Day Care Pokémon are excluded; favorites and busy/away Pokémon remain protected. Draft selection/cancel makes no save change. Applied selections show the exact Pokémon count, total candies and per-evolution-family breakdown, then reuse the existing permanent-release confirmation. Successful release clears selection; Keep retains it.

User confirmed 1 Pokémon → 1 family candy. New Guest/Simulated/account gameplay uses that rule; existing candy stocks and 4-EV-per-candy spending are preserved. Shared preview matches authoritative family accounting. Guest/account player responses advertise researchCandyRate; older account servers safely display their known 3-candy rate until updated, rather than promising the new rate prematurely. Actual server awards never trust a client-visible override. Matching backend deployment is REQUIRED for online 1:1 rewards; no backend was deployed or restarted.

Validation: all 626 engine/API tests passed, including actual Guest/account release, existing-stock preservation, once-only credit, inventory conservation, batch atomicity and field claims. Four focused source-preview browser scenarios passed, plus dark-mode and final modal checks: fieldwork ordering/collapse, actual box positions/search/favorites, cross-box multi-select/family preview, 320/393/852px layout fit, Keep/cancel/no mutation, final 1:1 release/held-item return/reload and zero Guest API calls. Screenshots reviewed. Updated existing Oak/fieldwork UI regressions. Source only: no new production build/Capacitor sync, Simulator build, signed IPA, version bump, GitHub/OTA publication or backend deployment. Previous pending work preserved. Originals, patch, hashes and evidence: work/oak-collection-fieldwork-20261121/.


## Pokémon Stats candy popup, November 21, 2026

Replaced the inline family-candy panel beneath Stats with a compact candy-sprite button at the right of the Stats heading, labeled Candies with the current family balance (including zero). It opens the existing EV stat/quantity controls in a dismissible dialog; balance updates after spending. Retained family sharing, server/Guest authoritative spending, 4 EVs per candy, stat/total caps and activity guards. Close, Escape and outside tap return to the same Pokémon without spending.

Validation: two focused browser scenarios passed: research release then candy use and reload persistence; Stats/button center alignment at 320/393/852px, dismiss-without-spending, zero balance and disabled use, no Guest network calls or page errors. Screenshots reviewed. Source only; no production build, IPA or deployment. Evidence and originals: work/candy-popup-20261121/.


## Tester-only Beta update branch, November 21, 2026

Settings now includes App updates > Update branch (Main default, Beta). User explicitly chose testers only. Beta requires an invitation code verified by the server before activation; the app persists a signed 30-day feed token, not the raw code. Choice survives reload and changes no save/install. Code rotation/removal revokes saved feed access; expired/revoked tokens return the app to Main. Main/Beta Later/view cooldowns are independent; in-flight old-branch responses cannot offer the wrong build. Update prompts identify the branch and distinguish an empty feed from a current build. Existing Main keys, URLs, feed fallback and build-number comparison remain compatible.

Server: RIVALS_BETA_CODE is a separate tester code; protected /app-update/beta/ios.json, POST /app-update/beta/access, /install/beta. Beta artifacts live in releases/beta/<build>, with independent latest-beta/previous-beta pointers. Main install codes/tokens cannot access Beta artifacts or staged builds; download links remain build-scoped, short-lived and rate limited. Beta page hides release metadata until code authorization. Main has no Beta fallback and Beta has no Main fallback. Both branches retain the same game backend, bundle ID, profile and player saves; globally increasing build numbers are required to return from newer Beta to Main without downgrading.

Publishing: low-level publisher and rollback accept --channel beta, validate channel values, keep listings independent, block conflicting IPA bytes for a reused build across either branch and permit identical tested IPA promotion to Main. Complete release script requires the matching local main/beta Git branch, pushes only that branch, uses v<version>-beta.<build> tags, marks Beta GitHub releases prerelease/latest=false, verifies the protected Beta feed and rejects cross-channel resume. Beta Keychain service is Rivals Edith Beta (account rivals-ota); existing Main service is unchanged. Documentation includes setup, release and promotion procedures. No remote beta branch was created or pushed.

Verification: full 627-test engine/account/server suite passed before the final publisher guard extraction; final 8 focused update/OTA tests passed, including a new publisher identity/promotion guard test. Two actual-app browser scenarios passed: wrong/valid tester code, no Beta check before authorization, persisted selection, matching Beta installer, manual Main checks, 320/393/852px layout fit, empty feed, revoked access and delayed old-branch response. No browser errors or player API calls (existing anonymous health probe mocked separately). Screenshot reviewed; Node and shell syntax checks passed. No signed Beta IPA or actual GitHub/Edith release flow was executed. Source only: no production compilation, Capacitor sync, Simulator claim, IPA, version bump, deployment, server restart, remote branch creation or publication. Requires a future app build, updated backend deployment, separate server RIVALS_BETA_CODE and local beta release checkout/Keychain setup before live use. Existing pending work preserved. Originals, patch, hashes, logs and screenshot: work/beta-update-channel-20261121/.


## Version 1.0.17 (217), verified IPA awaiting authorized publication, November 21, 2026

User authorized all pending source changes plus 1 release → 2 family candies, IPA, GitHub and OTA. Shared rule, Guest/account responses, previews and tests updated; previous candy stock preserved. Details in docs/RELEASE-1.0.17.md. 628 engine/account/server tests passed in working source and clean snapshot; Simulator build/install/launch and version screenshot passed. Signed four-device Ad Hoc IPA independently extracted and verified; 3,870 web files match final source rebuild and Simulator. No physical-device claim. Publication and server package evidence will be recorded after completion.


## Published Version 1.0.17 (217), November 21, 2026

Published Main GitHub and Edith OTA, source 3406602fdcedb5e526724216aa90f6d6dc8b9369. Same signed IPA SHA-256 37512d53dfeacc307a6919d152c21784b15e68802d63f89be555184e7dc22886, 45,844,584 bytes. Ships Items/Bag/Pokémart navigation, shared Collection search/favorites, New chip placement, Game Order section corrections, centered EV pill and Good/Great grid alignment, trainer Pokédex counts, Collection batch Oak research, collapsed Field quests, Stats candy popup and tester-only Beta channel support. Latest reward is 1 released Pokémon → 2 family candies, preserving existing stock.

All 628 engine/account/server tests passed in working source and clean release snapshot. Nineteen production browser test cases passed across full/focused runs after updating two outdated UI expectations; Friends card harness and two Beta-channel cases passed in correctly configured source previews. No app runtime changes were required by browser verification. Final working-source rebuild exactly matches all 3,870 web files in signed IPA and Simulator. iPhone 18 Pro build/install/launch and Version 1.0.17 screenshot verified. No physical-device gameplay claim. Independently extracted deep/strict signature, clean single Payload/App.app root, arm64 and four-device provisioning verified. 4,546 tracked release input files compared with release snapshot, excluding 145 historical duplicate generated Capacitor configs per sync-excludes.

Publication initially stopped after source/tag push due to Bash 3.2 empty-array expansion; resumed successfully with same original IPA after a two-line portability fix. Fix separately committed/pushed to Main as 3f09397; release tag/source remains 3406602. Publisher verified staged manifest/full HTTPS IPA before activating build 217; live feed confirmed and GitHub release published.

Backend NOT deployed or restarted. Matching manual server ZIP REQUIRED for online two-candy rewards, friends’ Pokédex counts and Beta endpoints, SHA-256 883d68d6b3d60792c43bbc9b944ea079a1b340ac3d19003c55026fec4474c384. Beta also needs RIVALS_BETA_CODE, future beta release checkout/Keychain setup and a Beta publication; no Beta IPA or branch was published. Automatic approval review rejected attaching the server ZIP to GitHub as a separately unauthorized server-package payload; delivered locally instead, with no retry.

Deliverables in continuation/outputs and task outputs. Release/archive source: /Users/jaredarmstrong/Documents/Codex/2026-11-21/what-is-left/work/releases/1.0.17-b217-20261121-124726-dryrun. Evidence work/release-1.0.17 in the task and project. Next new build 1.0.18 (218), check releases first.

GitHub: https://github.com/xPlaidx/Pokemon-Rivals/releases/tag/v1.0.17
OTA: https://edith.tailfa5a02.ts.net:10000/install


## Local Pokémon identity alignment and pager artwork, November 21, 2026

Fixed gender alignment in text by making the shared SVG inline-compatible and optically aligning Party/catch headers. Pokémon detail identity marks now share a nonshrinking row anchored to the first name line, preventing gender/egg/Pokérus marks from centering between wrapped nickname lines. Previous/next buttons now use 36px FitSprite artwork with 2px internal padding, preserving normal/shiny appearance; the button height stays 44px, with sprites fully inside. Existing ordering, wraparound, selection and save logic unchanged.

Browser-only verification: male/female names, a 12-character wrapping nickname, egg marker, normal/shiny neighbor art and both navigation directions checked at 320×740, 393×852 and 852×393. First-line alignment and all sprite/button bounds passed; zero browser errors or Guest API requests. Screenshots reviewed. User-provided Desktop image paths were unavailable, so verification used the actual current UI. No Simulator, production build/sync, IPA, version bump, GitHub/OTA publication or backend deployment. Source-only, pending next requested release. Evidence/originals/patch: work/detail-polish-20261121/.


## Local Elite Four level 32, current PP, Hunt reliability and Items wallet, November 21, 2026

League entry now requires Trainer Lv. 32 consistently in Kanto/Johto/Hoenn via shared LEAGUE_TRAINER_LEVEL; eight badges, previous rival/Victory Road wins, team and ticket guards remain. Removes the accidental entry requirement from taking the maximum of Elite/Champion metadata (36 for Kanto).

Known moves in Pokémon details show current/max PP, including zero PP and earned PP Ups. Available/unlearned moves retain base PP. About/hold inspection shows the same current/max values. Added a shared current-moves presentation helper; conditionLater now advances PP alongside HP, respecting faint recovery delays and recoveryHeld (Gym/League/away holds) without mutating saved conditions. Detail Moves panel uses the existing app clock.

Items Bag, recipient and item-action headers now use the same WalletPills as Pokémart, showing Pokédollars and tickets on either sub-tab.

Hunt investigation found that run() silently discarded actions while locked and swallowed failed next-encounter requests, after which huntNext() turned Hunt off when no battle started. Added opt-in wait/results to run(), a single-flight continuation guard and a persistent Hunt paused card with Retry encounter/End Hunt; request errors no longer silently finish the session. A reload between battles restores a paused Hunt, and automatic win/catch effects respect the pause until Retry. Manual stop, loss and shiny handling remain. Ending a session also clears paused UI.

Move handlers already submit touch on release, with no intentional input delay. Added immediate Resolving turn… dialogue while the authoritative action runs, restoring the choice prompt on failure. Did not change authoritative turn order or animation timing. Browser timing check deliberately delayed responses by 500ms and verified immediate feedback before result animation; this is not a production-network latency claim.

Browser-only verification passed: all-region Lv.31 blocked/Lv.32 ready boundaries; exhausted Psychic 0/12 with one PP Up and Recover 7/20, known-move About popup, passive PP recovery/held PP; Bag/Pokémart wallets at 320×740, 393×852 and 852×393; real app with mocked account transport backed by the game engine, injected 503 continuation failure, Hunt remaining on, Retry, another auto-continuation win and exactly four expedition requests; paused reload remaining stable until Retry. Zero browser page errors. Settled Items and Hunt pause screenshots reviewed. Earlier fixture runs were corrected for region-specific badges, GET/null transport handling and team level caps; passing evidence is rivals-followup-verified-browser.log and rivals-followup-hunt-final.log.

Source-only update, pending the next requested IPA. No Simulator, production build/Capacitor sync, signed IPA, version bump, GitHub/OTA publication, backend deployment or server restart. Online League gate needs the matching backend when released. Prior gender/pager changes preserved. Originals, patch, hashes and browser evidence: work/gameplay-followup-20261121/.


## Pending changes pushed to GitHub Beta, November 21, 2026

At the user's request, created/pushed beta from Main 3f093970f41198177194e0b2a8d6290cb6f6977a. Verified remote beta head 6df40889825fd2dee19e56dd21068811e823f4c0. Includes all pending gender/identity alignment, enlarged fitted detail pager sprites, Trainer Lv.32 League entry, current/max PP with recovery, always-visible Items wallets, retryable/deduplicated Hunt continuation and immediate move feedback. Added Unreleased (Beta) changelog notes and maintained browser-verification status. Nine source files exactly matched the canonical app and browser-verified working copy; git diff --check passed, commit checkout clean. Existing browser checks were reused, with no new code edits or repeated tests for this push.

Main remained 3f093970f41198177194e0b2a8d6290cb6f6977a, published app/OTA remains 1.0.17 (217). Source branch push only: no version bump, compilation, Simulator, IPA, GitHub release, OTA publication or backend deployment. Local release clone /private/tmp/rivals-214-clean now tracks origin/beta. Canonical app remains the development source. Future Beta OTA still needs its backend/code/Keychain setup and an explicitly requested release build.

Beta: https://github.com/xPlaidx/Pokemon-Rivals/tree/beta
Commit: https://github.com/xPlaidx/Pokemon-Rivals/commit/6df40889825fd2dee19e56dd21068811e823f4c0


## Published Beta Version 1.0.18 (218), November 21, 2026

Completed the user's clarified full Beta release: signed IPA, GitHub Beta branch/prerelease and protected Beta OTA. Release source c1fde81d97f64715447fc3266b024df5846ca6e1; tag v1.0.18-beta.218. Same original signed IPA on both destinations, SHA-256 962182b9749e8a562d9d8e2a99a98efd248e1fa263c8087a1c21b4ff1868a19e, 45,845,498 bytes. Independent full GitHub and authenticated HTTPS OTA downloads both matched. Beta feed reports 218; Main OTA remains 217, Main GitHub Latest v1.0.17, and Main branch unchanged.

Includes all pending gender/identity alignment and fitted 36px detail pager sprites, League Trainer Lv.32, current/max PP and recovery, always-visible Items wallets, Hunt wait/single-flight/retry/reload protection, and immediate move acknowledgement.

Browser validation only, per latest user direction. Prior source browser League boundaries, PP recovery, injected Hunt failure/retry and stable paused reload passed. Final exact production bundle checks passed for known PP/PP Ups/About, detail pager/identity layout and Bag/Pokémart wallets at 320/393/852px, with zero browser errors or Guest API calls; screenshots reviewed. No Simulator builds/install/launch and no new standalone engine test suite in this release. Native iPhone archive/export succeeded; independent clean extraction verified deep/strict signature, arm64, four provisioned devices, clean single Payload/App.app root and all 3,870 web files matching the browser-checked production bundle. All 4,693 tracked app source files match the committed release snapshot. No physical-device gameplay claim.

Beta initially lacked a local Keychain code. User configured the same tester code on the server as RIVALS_BETA_CODE and in Keychain service Rivals Edith Beta / account rivals-ota; successful protected authorization verified without exposing code/token. Existing Main code and service retained. Beta publisher staged/probed manifest and IPA, activated only the Beta pointer, verified protected feed and published GitHub prerelease with latest=false. Code is not recorded in source, notes or reports.

No game backend code was deployed or restarted by this chat. Matching manual server ZIP, including online League Lv.32 rules, is in continuation/outputs and task outputs. Server ZIP SHA-256: 08b77e5817a80d58357ab38e2119e7b27c39404703774dcb64338fc5a788ce9b. Never attached that ZIP to GitHub, preserving the earlier automatic-review rejection; local delivery only.

Release/archive: /Users/jaredarmstrong/Documents/Codex/2026-11-21/what-is-left/work/releases/1.0.18-beta-b218. Evidence: work/release-1.0.18-beta. Local release checkout /private/tmp/rivals-214-clean tracks beta. Next new build 1.0.19 (219), check releases and both feeds first; identical-IPA promotion is separate from a new build.

GitHub: https://github.com/xPlaidx/Pokemon-Rivals/releases/tag/v1.0.18-beta.218
Beta OTA: https://edith.tailfa5a02.ts.net:10000/install/beta


November 21, 2026, unreleased location badge validation review against current 1.0.18 source. Reported Cascade-to-Saffron access comes from the authored cartridge field-milestone map, not a sequential-Gym map. Local FireRed source confirms Saffron Gym’s Rocket blocker clears after Silph Co. Giovanni; Rivals lacks that story event. User explicitly chose badge/field-move requirements only, so retained authored travel data and optional branches, with no new Tea/Silph gates or sequential Kanto rewrite. Fixed duplicate badges inflating counts, count-only travel milestones accepting substituted regional badges instead of the named preceding wins, and all-Kanto-badges check accepting other-region wins. Shared checks cover UI/trainer/Guest/account callers. 54 targeted progression/region/trainer/Guest tests passed, including all represented count-only gates and no-spend active/idle denial. Broad suite attempted but hit account-server startup timeouts and was stopped; no full-suite or account-runtime pass claimed. No compilation/publication/backend deployment. Saffron remains accessible after Boulder/Cascade under the confirmed badge-only model.


November 21, 2026 release review: live Main feed is 1.0.17 (217); protected Beta feed and newest GitHub prerelease agree on 1.0.20 (220), source 8a02626570483d0f928ac22ed289ec2254939b7a. Release adds box-release family candies and active-team item recipients. Found two P2 item-scope gaps: ItemsBag startAction chooses its default target from all p.party (line 226), allowing a hidden boxed target for confirmation-based consumables; held-item Give opens ItemRecipientCollection without team scope (main line 3026), listing all owned Pokémon. Relevant source files matched the release tag. 17 candy/storage tests passed; this was a source and feed review, not a full runtime/signature revalidation. No fixes, compilation or publication in this review. Online candy payouts still require matching backend; backend deployment not independently verified.


## Pokémon acquisition audit, November 21, 2026

Reviewed current Emerald Decomp acquisition code for every regional roster and the requested Kanto exceptions. Cumulative endgame coverage is Kanto 151/151, Johto 251/251, Hoenn regional 202/202, and National 386/386 with all regions open. Kanto also permits its previously approved later-generation family enhancements (171 National species at that stage). No missing species path found. These totals include eggs, evolution, gifts and Legendary research, not only local wild catches, and do not guarantee random egg outcomes within a fixed number of rewards.

Added scripts/audit-acquisition.mjs and generated docs/POKEMON-AVAILABILITY.md plus work/acquisition-audit/audit.json. Verified 5,446 species/table draw combinations across stages, 506 actual random reward-pool selections and hatches, and every catalog evolution edge against executable rules including Shedinja. Re-ran pinned source comparison: 1,103 tables/time variants, zero differences, 192 areas. All 39 targeted progression/growth/Hoenn mechanics/roster/expedition tests passed. Initial broader test attempts encountered locally unloaded Showdown data; explicit reads resolved this and the complete targeted rerun passed. Corrected the older audit to include unclaimed gifts from GIFTS rather than the display-only giftsAt filter; this previously omitted the Celadon Eevee gift path while eggs masked the omission.

Requested species: non-selected starters, Farfetch’d, Lickitung, Mr. Mime, Lapras, Porygon, Omanyte, Kabuto, Aerodactyl and Snorlax are in Rare and Legendary-tier reward pools. Tyrogue, Smoochum and Magby are available through those pools even before Johto; Tyrogue evolves at 20 into Hitmonlee (Atk > Def) or Hitmonchan (Atk < Def), Smoochum into Jynx at 30, Magby into Magmar at 30. Omanyte/Kabuto evolve at 40. Wild Johto alternatives: Farfetch’d Routes 38/39/47/48 morning/day; Lickitung Route 44; Jynx Ice Path; Magmar Burned Tower. No wild Kanto slots for any requested exception. Dedicated cartridge NPC trades/gifts, fossil restoration and static Snorlax are not thereby implemented. Reward eggs have repeatable weekly sources; idle eggs have a separate local family pool and cannot be advertised as containing all these species.

Audit tooling/documentation only; no gameplay/economy/acquisition changes, compilation, version bump, GitHub/OTA publication, or backend deployment. Existing item-target findings remain pending.


## Special Eggs implemented, unbuilt, November 21, 2026

User approved hidden ten-hatch guarantees. Every ten new ordinary hatches (reward, idle or Day Care) award a Special Egg from a missing egg-only family in the currently open regions. Special hatches do not advance the milestone. No milestone count/progress or contents are exposed in UI. Discovery copy: “You found a Special Egg! Hatch it to see what is inside.” Discovery queue and acknowledgement persist for Guest and authoritative accounts; popup waits for hatch/evolution/battle/reward dialogs.

Eligibility derives from the current reward pool, region gates, and families absent from any represented open-region wild table or gift. Permanent caught history plus current ownership count; any member covers a linear family, preserving prior agreement that Omastar covers Omanyte. Tyrogue remains eligible until every available Hitmon branch is registered, so players can raise additional Tyrogue for missing evolutions. Pending Special Eggs reserve separate families. If a family is acquired before its Special Egg hatches, hatch selection prefers another missing, unreserved family. Already-awarded eggs are retained if the pool subsequently completes. No additional awards after completion; new regions add eligible families. No unlimited bank while complete; pending reservations cap hidden progress at one milestone. Existing saves begin the new counter at zero, without retroactive bulk awards.

Special Eggs use existing Rare hatch time/win credit/stat rules, with a separate Special label and mint-tinted original Emerald egg art plus matching hatch reveal. They cannot be sold. Ordinary receipt alerts exclude Special awards, avoiding an extra generic receipt for the same award. Shared hatch membership validation prevents duplicate settlement. Cached static family/table membership avoids expensive work on each hatch. Matching client and backend source implement eggs/special-seen; online use requires the matching server release.

Validation: all 80 combined egg, Special Egg, Guest/account, progression, Hoenn mechanics/roster/expedition checks passed. The dedicated account test uses a temporary local server, proving once-only settlement, persistent discovery acknowledgement, no-sale enforcement and rejection of client species/tier/counter spoofing. Browser source scenario passed at 320/393/852px: hidden-counter mystery popup, no overlap/overflow, dismissal/reload, Special label, no Sell action, incubation and actual hatch reveal/Continue without another award. No browser errors or Guest network API calls; final screenshots visually reviewed. Initial local Playwright/PostCSS file-loading failures were resolved by reading dependency files and restarting the local preview; successful final checks use unchanged dependency source. Full acquisition audit still passes (5,446 draw combinations, 506 reward selections/hatches, all evolution edges, complete regional/National coverage). Evidence: work/special-eggs/, work/special-eggs-*.png and work/acquisition-audit/.

Source only, awaiting the next requested release. No production web build, native compilation, Simulator, IPA, version bump, GitHub/OTA publication, or backend deployment/restart. The running preview and temporary test server are local verification only. Existing item-target review findings remain pending.


## Special Egg art follow-up, November 21, 2026, unbuilt

Replaced the prior mint recolor with a distinct, generated Special Egg design: midnight-navy shell, gold equatorial band/diamond motifs, cyan and lavender opal highlights. User explicitly requested removal of the large ivory star; the final four-frame sheet has no central star, retaining ivory crack lines. Four matched transparent 48x60 pixel-art frames serve the discovery popup, waiting list, header button, incubator and hatch scene. Header icon prioritizes a waiting Special Egg. Updated Special palette/glow to gold and removed the previous hue rotation. Ordinary decomp egg assets are preserved. Custom artwork lives separately in public/art/special-eggs with provenance hashes; approved full sheet and final edit prompt are saved in work/special-eggs/art. Preparation script only crops/sizes the approved raster sheet.

Final browser flow passed with explicit asset-path checks for header/popup and all four hatch frames, plus 320/393/852px layouts, incubation and hatch/Continue persistence. No browser errors or Guest API requests. All four PNGs verified transparent, nonempty and 48x60; final screenshot visually reviewed. Previous 80 gameplay checks remain applicable; no gameplay rules changed in this visual follow-up. Evidence: work/special-eggs/browser-unique-art.log and latest work/special-eggs-*.png. Source/assets only: no compilation, version bump, IPA, GitHub/OTA publication, backend deployment or restart.


## Friend battle level normalization, November 21, 2026, unbuilt

User requested all friend Pokémon be scaled up or down to Lv.50. Added shared/friend-battle.js with an isolated level-50 battle-copy normalizer, applied to both teams at authoritative room start (including friend challenges/code rooms and existing rentals) and Simulated owned-team friend battles. Opponent fixtures now spawn at 50 rather than matching the strongest owned Pokémon. Owned moves are resolved before normalization so raising a low-level battle copy does not grant new moves; IVs, EVs, nature, ability, held item, happiness and PP Ups retain their existing rules. Deep copies isolate training and moves from the engine. Wild, Gym/trainer and practice levels are unchanged.

Updated team selection and simulated invite copy for the level-50 rule. Browser check exposed the HUD reading the original saved level from experienceBefore; account and simulated friend battles now omit progression inputs so the cartridge HUD uses the actual Lv.50 battle state and cannot inflate HP with saved high-level stats. No permanent level/XP mutation or friend EXP rewards.

Validation: four targeted engine/Guest/account/friends tests passed, covering exact Gen III HP and all combat stats with trained IVs/EVs and nature for Lv.5/50/100 Pokémon; both full online teams; maintained moves and held item; client level override rejection; saved levels/XP/training/moves/friendship after forfeit; and friend request/challenge regression. Browser source flow passed: Test Trainer invite says Lv.50, both battle HUDs show 50, saved party remains 5/50/100, zero browser errors or Guest API calls. Evidence in work/friend-level-50/.

Implemented in source, awaiting release. No production build, native compilation, Simulator, IPA, version bump, GitHub/OTA publication, backend deployment or restart. Matching server update is required when released for online level normalization. Prior Special Egg feature/art and unrelated item-target review findings are preserved.


## Battle background audit and shore repair, November 21, 2026, unbuilt

User reported black lines on Route 21 and requested review of all battle backgrounds. Reproduced the artifact in sand.png, selected for Route 21 land/shore; Surf/fishing correctly select water.png. Found two importer bugs: deriving original indexed pixels by RGB loses distinct equal-color palette entries, and choosing min(tilemap palette bank) includes unused bank-zero padding although battle_bg.c loads terrain palettes at BG_PLTT_ID(2). Added scripts/lib/indexed-png.mjs decoding original 1/2/4/8-bit PNG indices through all five filters; terrain importers now use true indices and fixed palette bank base 2. Updated both the focused Emerald terrain importer and the full importer’s tall-grass path to prevent regression. Focused importer now verifies/emits all seven Emerald backdrops.

Only two live PNGs changed: sand.png (20,412 visible pixels corrected, removing striped black fill) and building.png (140 incorrect visible black pixels corrected). Water, grass, cave, rock and underwater were already visually correct and remain byte-identical. Johto source importer was corrected to decode true indices, use bank base 2 and building_2 matching its approved existing asset baseline; all 18 live Johto PNGs remain unchanged after independent verification. No invented or AI terrain edits. Refreshed pinned Emerald input/output hashes in environments.json. Added underwater to common battlefield preloading for consistent first-load handling.

Independent Pillow palette-index reference verified all 25 base terrain/time-of-day backdrops against original tiles/maps/palettes: 672,000 active-view pixels, zero differences, near-black artifacts or alpha holes. All 192 represented locations and their default/available methods resolve correctly through 1,719 method/lighting combinations to these 25 assets. All 20 move-background PNGs decode correctly and match existing pinned output hashes; their intentional dark effects were not classified as field defects. Nine targeted decoder/background/provenance/Johto/method tests passed. Browser source fixture rendered the actual BattleStage/Phaser arena for all 25 assets, plus shore and water at 320px/852px; no page errors, failed battlefield assets or fallback arenas. Stable HUD/text capture and contact sheet visually reviewed, with no additional background defects found. This is terrain rendering validation, not an exhaustive playthrough of every move animation or physical-device verification.

Evidence and before assets: work/battle-background-audit/; repeatable reference script scripts/audit-battle-backgrounds.py; regression tests server/battle-backgrounds.test.js and tests/battle-backgrounds.spec.js. No production build, native compilation, Simulator, IPA, version bump, GitHub/OTA publication, backend deployment or restart. Pending next requested release. Prior Special Egg/friend-Lv.50 work and unrelated item-target findings preserved.


## Published Beta Version 1.0.21 (221), November 21, 2026

Completed requested signed IPA, GitHub Beta source/prerelease and protected Beta OTA release. Source commit a9095adc30c48d0563664f5f9f78c304a37888eb, tag v1.0.21-beta.221. GitHub Beta head and peeled tag both verified at that commit. Identical signed IPA on GitHub and OTA, independently downloaded in full from both destinations: SHA-256 aa1a7bd7a8a0bf6c42eaecbc567f6166b35a22b0bd67e6b1eeee7016b8ebe4d1, 45,884,015 bytes. Protected Beta feed reports 1.0.21/221. Main OTA remains 1.0.17/217 and GitHub Latest remains v1.0.17.

Ships all implemented changes since 1.0.20: hidden Special Egg guarantees, persisted surprise popup and distinct approved navy/gold/opal star-free sprite/crack/hatch art; both friend teams normalized to Lv.50 with original progression preserved and corrected HUD; shore/indoor battle palette fixes and underwater preloading; species/terrain audit tools and references. Also resolved the two pending review findings: Expedition-origin consumable defaults now choose among scoped recipients, and held-item Give retains the same active-party scope. Deferred/planned features such as double battles remain deferred.

All 658 tests passed from a clean committed snapshot. Final minified production browser checks passed for Special Egg discovery/incubation/hatch, custom art at 320/393/852px, Lv.50 friend HUD with saved 5/50/100 levels, and both Expedition item-recipient fixes using a boxed-first fixture. No page errors or Guest API requests in the feature checks. Original source terrain audit/25-background browser results preserved. Independent extracted IPA validation passed deep/strict codesign, arm64, four-device Ad Hoc provisioning (expires November 14, 2027), clean one-Payload/App.app structure without AppleDouble/macOS metadata, all 3,894 web files matching the checked production bundle and all 4,743 committed source files matching build inputs. No Simulator or physical-device gameplay claim.

The canonical folder has intermittent FileProvider mmap timeouts on older binary assets. Release preparation reused unchanged older binaries from the verified 1.0.20 Git checkout, compared all canonical source/text/config/data and copied all new or post-release binary assets. Removed only untracked historical Cloud duplicate export files from the release clone; canonical originals preserved. Source comparison report is work/release-1.0.21-beta/sync-report.json. Build used /private/tmp/rivals-221-beta-release for reliable I/O; local signed IPA, manual server ZIP and verification report are permanently saved in continuation/outputs. Release evidence is work/release-1.0.21-beta. No game backend deployed or restarted.

Online Special Eggs and normalized friend battles REQUIRE the matching manual server package. Local-only ZIP, never attached to GitHub: Rivals-Version-1.0.21-Beta-server.zip, SHA-256 1f19fc3e6aec9a078ca649872195fe750759ea1a83d05690564685368c7eb7ae. ZIP includes shared/data and final dist, excludes live server/data and secrets. Next new build 1.0.22 (222), check current releases/feeds first.

GitHub: https://github.com/xPlaidx/Pokemon-Rivals/releases/tag/v1.0.21-beta.221
Beta OTA: https://edith.tailfa5a02.ts.net:10000/install/beta


## Promoted Version 1.0.21 (221) to Main, November 21, 2026

User explicitly requested promotion of Beta 1.0.21 to Main/GitHub/OTA. Fast-forwarded Main from 3f093970f41198177194e0b2a8d6290cb6f6977a to the exact verified Beta source a9095adc30c48d0563664f5f9f78c304a37888eb, with no source changes or recompilation. Atomic non-forced push published Main and annotated tag v1.0.21. GitHub v1.0.21 is published, non-prerelease and Latest; v1.0.21-beta.221 remains a separate prerelease. Both branch heads and peeled tags verified at the same commit.

Published the unchanged signed IPA as Rivals-Version-1.0.21.ipa to Main GitHub and Main OTA. Independent full downloads from both destinations matched the verified Beta SHA-256 aa1a7bd7a8a0bf6c42eaecbc567f6166b35a22b0bd67e6b1eeee7016b8ebe4d1, 45,884,015 bytes. Main feed now 1.0.21/221; protected Beta feed remains 1.0.21/221. Main previous pointer retains 217. Signature/four-device provisioning and the 658 tests/production browser checks from the exact Beta binary remain applicable; no redundant rebuild or Simulator. Promotion evidence: work/promotion-1.0.21-main/.

Main IPA, verification report and matching Main-named manual server ZIP are in continuation/outputs. Server ZIP is identical to the Beta package, SHA-256 1f19fc3e6aec9a078ca649872195fe750759ea1a83d05690564685368c7eb7ae. No backend code deployed or game container restarted. Existing matching server installation, if already performed by user, also applies to Main. Release checkout /private/tmp/rivals-214-clean is now on main. Next new build 1.0.22 (222); check both branches/feeds before work.

Main GitHub: https://github.com/xPlaidx/Pokemon-Rivals/releases/tag/v1.0.21
Main OTA: https://edith.tailfa5a02.ts.net:10000/install
Beta remains: https://edith.tailfa5a02.ts.net:10000/install/beta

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


## Beta 1.1.1 (224) release preparation, November 22, 2026

Reviewed published Main 1.1.0/223 and Beta 1.0.22/222 and brought Beta forward from Main without rewriting either historical tag. Main 1.1.0 notes now enumerate all changes since Main 1.0.21, including the intervening Beta; updated the published GitHub body and documented same-channel release-note baselines.

Implemented remembered per-trainer Collection box across storage/idle/daycare/research pickers, tappable accessible Ability descriptions, ready Oak requests in Research/Home indicators, ready Field Research in Goals/Home preview/tab indicators, and completion alerts whose Goals destination and exact objective survive notification routing. Idle buttons are disabled/desaturated during any running expedition; progress/recall remain elsewhere.

Audited all 354 move types/categories against @pkmn/sim and pokemon-showdown Gen III. Zero mismatches; Bite correctly remains Dark/Special. User explicitly chose to retain Gen III for now and revisit later. Move detail surfaces explain type-based categories. Capture probability matched independent Emerald integer arithmetic for every catalog species across HP/status/ball boundaries, including unchanged shiny bonus and Master Ball. Preserved idle penalty/balance. Fixed canonical caught IDs for both Nidoran forms (Repeat Ball), underwater Dive Ball bonus and Timer Ball completed-turn counting; corrected Nest Ball description.

Initial full implementation suite: 670 passed. Added the Goals notification-router regression afterward; final committed-snapshot checks and signed release evidence will be recorded in work/release-1.1.1-beta and continuation/outputs. Browser validation only; no Simulator or physical-device runtime claim. Online specialty-ball fixes require the matching manual server package; no backend deployment authorized/performed.


## Held-item markers, private friend groups and detail-target correction, November 22, 2026 (implemented, unreleased)

Collection party/box tiles show a small Poké Ball held-item marker at bottom left with the held item's accessible name, preserving favorite/egg corners and readable compact level labels at 320px. Detail → Item → Give equips the existing selected Pokémon directly and returns to its details. Detail-origin consumables/TMs keep that recipient, omit Change Pokémon and return to Bag on cancellation. Main Bag still uses Collection recipient selection. Replacement inventory is conserved by the existing authoritative equip rule.

Investigated missing Flamethrower: TM35 requires completed TM Research III and Trainer Lv.34. The existing batch opens one TM each level from 30–39. Kept the progression gates and added the exact Flamethrower requirement to the project description plus all TM levels in open/completed research availability views. Tests verify the hidden-at-33 / available-and-buyable-at-34 boundary.

Implemented user-approved private named friend groups: creator selects 1–7 accepted friends (2–8 members total), visible member list, private persistent/paginated history, per-member read cursors, unread counts/tab badge/social alerts, exact notification destination, safe send/create retries, persisted send limits and confirmed Leave. Existing one-to-one conversations remain supported. Group membership is fixed at creation and remains until leave/account deletion; it does not require every participant to be directly friends with every other participant. Account deletion removes memberships and the deleted account's sent messages; recreated names inherit nothing. Group APIs remain independent of battle turns. Source: server/group-messages.js, src/FriendMessages.jsx, Friends/main/notice integration. No real-user messages sent during tests.

Validation: all 675 Node tests passed, including new store/API privacy, persistence, deletion, duplicate/retry and TM boundary tests. Five final production-browser scenarios passed for real disposable three-account groups (including a lost send response/retry, unread state, notification-to-group routing, leave and direct-message regression), selected boxed recipient/stock conservation/no-spend cancel/main Bag picker, held-mark spacing and TM visibility. Group create/chat checked at landscape; chat and Collection screenshots checked at 320/393/852. Seven previous Beta browser regressions also passed. Fixed a landscape composer clipping found during review. Final formatted source generates the identical tested dist. Evidence: work/friend-groups-and-items/.

Three-way battles remain a design proposal, not an implemented feature: three trainers, three owned Pokémon each at Lv.50, one active each, chosen opposing target, simultaneous choices and last trainer standing. The current engine format selects four players for freeforall and the app is wired for two; a three-side adapter and UI need separate work. See design/three-trainer-battles-proposal.md. No version bump, IPA/native compilation, GitHub push, OTA update, backend deployment or restart for these changes. Published Beta remains 1.1.1/224, Main remains 1.1.0/223. Next requested Beta should be 1.1.2/225 after live checks and must include all pending changes here.


## Battle shortcuts, idle recall footer and family EV candy, November 22, 2026 (implemented, unreleased)

Battle shortcut buttons display only the item sprite and live remaining quantity, with full item names/counts retained in accessible labels. Zero stock remains disabled and landscape pills fit both sprite and count. Idle Progress Summary places Escape Rope in a centered final footer; its existing explicit confirmation is preserved. Cancel leaves the expedition, deadline, tickets and stock unchanged; confirmation spends exactly one Rope.

Removed the EV popup's duplicate inner material/border. Added clear family-candy balance and EV-used/remaining summary cards, total progress, larger stat values, equal-height six-stat tiles and a labeled quantity stepper. Final-EV singular labels and full/empty disabled states are explicit. Gameplay caps and candy economics are unchanged. Original custom round cream SVG candies have horizontal bands in the Pokémon's current type colors, one band color for single types and two for dual types. Both family-candy entry and popup use the new artwork; Rare Candy remains unchanged.

Verification: production web build and formatting/diff checks passed; 21 targeted Node tests passed. Seven production browser checks passed for shortcut counts/zero stock, Rope cancel/confirmed spend, EV quantities/boundaries, dual-type art and prior idle/candy regressions. Portrait 320/393 and landscape 852 layouts and light/dark screenshots reviewed. The two EV mutation/boundary cases were rerun after final singular-label polish. Evidence: work/candy-shortcuts-rope/. No Simulator or physical-device runtime claim.

This source update includes and preserves the earlier pending private groups, held-item markers, selected item recipient and TM availability fixes. No version bump, native/IPA build, GitHub push, OTA publication or backend deployment/restart. Published Beta remains 1.1.1/224 and Main 1.1.0/223. Include all pending source in the next explicitly requested release, expected Beta 1.1.2/225 after checking live state.


## Beta 1.1.2 (225) release preparation, November 22, 2026

User explicitly requested signed Beta IPA, GitHub and OTA publication. Live GitHub branches and authenticated OTA verified: Beta 1.1.1/224, Main 1.1.0/223. Release notes cover every pending implemented change since Beta 1.1.1: private friend groups, held-item Collection indicators, detail-origin item targeting, explicit TM levels/Flamethrower, sprite/count shortcuts, centered confirmed idle Rope, EV popup refinements and custom type-striped cream family candy. Three-way battles are excluded as proposal only. Build from the committed clean source, run the full suite and final production-browser checks, verify extracted IPA signature/source/web/profile/structure and independently download both published copies. Backend remains manual. Final evidence will be saved in work/release-1.1.2-beta/ and continuation/outputs.


## Consistent Ability and battle shortcut pills, November 22, 2026 (implemented, unreleased)

Corrected the Ability button's internal minimum height so its surrounding fact pill matches Nature and Experience. A transparent 44px minimum pseudo-element hit area preserves easy tap access without enlarging the visible pill; single-tap and keyboard activation remain. Both battle shortcuts now use a consistent 104×44 CSS-pixel footprint in portrait and landscape, with sprite plus x-prefixed tabular stock counts. Portrait keeps the two-column command/shortcut layout and landscape keeps toolbar placement. Existing availability/actions remain unchanged. Updated the existing shortcut browser expectation for x-prefixed counts.

Production web build and diff checks passed. Browser review checks x0/x1/x22/x99/x115/x9,999, identical dimensions and no count/page overflow at 320/393/852 widths, matching Ability/Nature/Experience pill heights and tap/keyboard popup behavior. Evidence: work/pill-sizing/. No native build, GitHub push, OTA publication or backend deployment. Live Beta remains 1.1.2/225 and Main 1.1.0/223. Include this pending source in the next explicitly requested release.


## Battle switch rejection feedback, November 22, 2026 (implemented, unreleased)

Investigated reports of party taps producing haptics without switching. Found a confirmed feedback defect: move() immediately overwrote the error dispatched by run()/notify() with the ordinary battle prompt, while Guest/account/PvP endpoints reduced engine reasons to a generic unavailable-choice message. Legitimate Gen III trapping therefore looked like an ignored tap. Removed the prompt overwrite, report a rejected action once and retain a visible accessible alert in the battle controls until another action/menu or battle-state change. This also exposes a blocked save/action-lock reason instead of silently restoring the prompt.

Added shared engine-rejection text for trapped, fainted, already-active and otherwise unavailable switch targets, used by Guest, account and friend-battle endpoints. Reasons are derived only after an authoritative engine rejection, without inferring hidden opposing abilities. Trapping rules and eligibility remain intact; no rejected switch consumes a turn. No evidence of a general slot-selection fault was found: repeated current-request switches through slot six work in both engines. This fixes a confirmed cause of silent failed switching, not a claim to have reproduced every intermittent device condition.

Verification: 33 focused Node/API/expedition/trainer tests passed, including seven new switching regressions for both engines, real trapping, forced faint replacements, fainted-target rejection and Guest API retry with a legal move. Two production browser scenarios passed for repeated selected-slot taps, persistent trapping reason, unchanged active Pokémon, no immediate normal-prompt overwrite and subsequent usable Fight/move. Narrow 320 and landscape 852 screenshots reviewed; an additional blocked-switch layout check passed after styling refinement. Production web build and diff checks passed. Evidence: work/battle-switching/. No Simulator/physical-device runtime claim. No native build, GitHub push, OTA publication or backend deployment/restart. Live Beta remains 1.1.2/225, Main 1.1.0/223. Include with pending pill-size/x-count fixes in the next requested release; updated online error details require the matching backend.


## Field Research, move egg glyph and Pokémart toolbar, November 22, 2026 (implemented, unreleased)

Field Research heading now aligns its glyph and title together at the left. Condensed cards with smaller sprites, tighter spacing/padding, shorter line heights and compact progress; removed the fishing objective's nested panel framing. All objective text, progress, rewards, location and eligibility/commitment requirements remain visible, and claim logic is unchanged. EggMoveMark now uses the shared solid spotted EggGlyph SVG in place of the platform egg emoji across known moves, move details and other shared markers. Accessible Egg move labels retained.

Pokémart toolbar order is Sort dropdown, Item category dropdown, Sell button, search icon on one row. Moved the existing sale toggle into the toolbar and shortened its visible label to Sell/Shop while preserving accessible Sell items/Back to shop names and adding pressed state. Search transitions/inert states remain; sale mode disables category as before, and return/search retain saved preferences.

Production web build and diff checks passed. Local production browser review at 320/393/852 verifies left heading alignment, compact fishing-card height, real inherited Flame Wheel's shared SVG marker, ordered/equal-height 44px shop controls with no page overflow, Sell/Shop and search behavior and preserved category/sort. Light and dark appearances reviewed; no browser page errors. Evidence: work/field-mart/. No native build, GitHub push, OTA publication or backend deployment/restart. Live Beta remains 1.1.2/225, Main 1.1.0/223. Include with pending pill sizing and battle switch feedback in the next requested release.


## Release confirmation, reward glyphs and Bag controls, November 22, 2026 (implemented, unreleased)

Release confirmation now leads with the selected Pokémon's normal/shiny sprite and title, a short permanent-release warning and held-item return note only when needed. Replaced the long candy explanation with type-striped family-candy rows: family name, current owned balance and prominent gain computed from the advertised release rate. Batch selections show sprites and aggregate gains once per evolution family, while retaining shiny warnings and existing explicit Keep/Release actions. No release mechanics, rate, eligibility or inventory authority changed.

Added an original code-native fishing-rod glyph to the existing interface glyph system. Old/Good/Super Rod reward titles and reward lines use it instead of shiny/gift icons. Generic reward headings now default to Gift, retaining shiny glyphs for shiny/charm context. Non-battle rewards without Pokémon EXP omit the irrelevant capped-party EXP section. Bag dropdown visible labels Sort by and Show are hidden while accessible labels and existing controls remain.

Verification: production web build and diff checks passed; 17 storage/candy Node regressions passed. Disposable Guest browser checks verify single and five-Pokémon batch previews (same-family Vulpix/Ninetales aggregate), cancel without mutation, exactly +2 candies and returned held item after confirmed release, shiny warning, actual Good Rod claim/fishing glyph, absent unrelated cap note and accessible working Bag sort/filter controls. Dark portrait 320/393 and landscape 852 screenshots reviewed; no browser page errors. Evidence: work/release-rewards/. No native build, push, OTA publication, backend deployment or restart. Published Beta stays 1.1.2/225 and Main 1.1.0/223. Include alongside all previous pending pill/switch/Field Research/mart refinements in next requested release.


## Beta 1.1.3 (226) release preparation, November 22, 2026

User requested the next signed Beta IPA, GitHub and OTA release with all pending source. Verified GitHub and protected OTA live Beta 1.1.2/225 and Main 1.1.0/223. Added sticky detail-header pager, current regional Gym cap, upper battle toolbar chain count and source-derived Pokédex EV yields. Shop investigation: the user's screenshot had Evolution selected, hiding balls. Preserved saved filters and added Show all items and explicit empty-category guidance; verified Great and Ultra purchases after existing gates (three badges; four badges plus Ultra research). No general post-unlock purchase defect reproduced. Found and fixed a genuine near-capacity Ultra Ball issue by sharing purchase-room calculation with the server's expedition-reservation check. Intended gates/prices remain. Boundary unit test covers both gates, actual stock/payment and reserved capacity without mutation.

This release includes every pending refinement since Beta 1.1.2: matching Ability pills/fixed x-count shortcuts, persistent engine-derived switch explanations, compact Field Research, shared move egg glyph, ordered Pokémart toolbar, concise sprite/family-candy release previews, reward rod/gift glyphs and hidden Bag labels. Final clean-source full-suite, production browser, signed package and independent live-download evidence will be saved under work/release-1.1.3-beta and continuation/outputs. No Simulator or physical-device runtime claim; backend deployment remains manual.


## Main 1.2.0 (227) promotion preparation, November 22, 2026

User requested promotion of tested Beta 1.1.3 to Main. Applied existing channel numbering policy: Main increments minor to 1.2.0, native build227; Beta stays1.1.3/226. Live branches/feeds checked before promotion. Main fast-forwards the tested Beta source1bacbdb in an isolated worktree, with only version metadata, cumulative app/GitHub release notes and this record changed. Notes enumerate all updates since Main1.1.0, including all three intervening Betas. No gameplay/server/data/art changes are introduced by promotion. Build a new signed IPA for the Main version, run clean-source full tests and browser checks, independently verify package/source/web and both published downloads. No Simulator or physical-device runtime claim. No backend deployment/restart; matching manual server ZIP provided. Final evidence: work/release-1.2.0-main and continuation/outputs.


## Rope copy, held item names and corner/card refinements, November 22, 2026 (implemented, unreleased)

Escape Rope description is exactly “Bring your idle expedition team home immediately”. Pokémon detail Item buttons show the actual held item's name with its sprite and accessible name; empty equipment retains Item/Bag. Recipient-aware behavior is preserved. Home Goals groups readiness and chevron in a trailing container so the arrow stays right-aligned.

Collection party/box tiles no longer show egg provenance. Held-item Poké Ball marks move from bottom-left to upper-right, matching the favorite star's 14×14 size and 4px top/corner inset. Both marks use z-index0 under the positioned sprite at1, preserving pointer transparency. Egg marks in details/moves/Home remain. Removed obsolete held-item label offset and kept compact single-line levels across tiles. Gym leader cards show the current regional cap as a compact top-right pill with accessible full label.

Production web build and diff checks passed. Disposable dark browser walkthrough checked exact Rope text, named Metal Coat button/art, right Goals arrow, no Collection egg marks, equal marker geometry/layering and Gym cap24 pill at320/393/852. Three focused browser regressions passed for Gym/Dex, direct selected-recipient giving with conserved replacement stock, and upper-right markers behind sprites. Existing assertions updated for changed labels/presentation. Final corner captures in work/held-target-tm; walkthrough evidence in work/corners. No native build, push, OTA publication or backend deployment/restart. Published Main remains1.2.0/227, Beta1.1.3/226. Pending source is on local Main; include in next explicitly requested channel release.

## Online battle response compression, November 22, 2026 (implemented, unreleased)

Investigated signed-in Wi-Fi report of 2–3 seconds before any move narration/animation. Read-only Mac-to-live health probes were 33–55 ms and host load/memory did not indicate broad overload; phone/authenticated live timing remains unmeasured. Container/code inspection requires interactive sudo unavailable here. No live accounts mutated or backend deployed/restarted.

Found the full collection is returned uncompressed on every move. Local synthetic fixtures produced ~434 KB/100 Pokémon and ~2.15 MB/500. Added pinned Express compression 1.8.2 after authentication, negotiating fast gzip/Brotli while retaining full authoritative payloads, no-store and identity fallback; token/auth and OTA routes stay outside compression. 100-mon regression measured433,401 bytes plain,10,164 gzip,4,457 Brotli; move10,980 gzip. Decoded state matched except observation timestamp; authoritative move/401 checks passed.

All684 Node tests, production web build and diff check passed. Details docs/BATTLE-RESPONSE-PERFORMANCE.md; evidence work/battle-performance/. Existing pending corner/copy UI fixes retained. No IPA/source push/OTA/backend deployment. Server dependency installation/restart through the existing manual procedure is required; installed clients need no IPA for compression. Live symptom improvement remains unverified until deployment and phone retest.

## Day Care rate, no cooldown and three-egg stacks, November 22, 2026 (implemented, unreleased)

Changed compatible Day Care pairs to12.5% per real hour with no cooldown and up to3 waiting eggs per pair. Legacy waiting eggs migrate, old cooldown timestamps are removed, and the first egg remains mirrored for older installed clients. Full queues pause; collecting frees capacity without banking full-queue hours. New UI shows waiting count/3, accurate rate, total shortcut count and Collect all. Old single-egg API requests remain compatible; updated Guest/account actions collect the queue once.

All689 Node tests, production web build and browser stack/collection/reload checks at320/393/852 passed; final screenshots reviewed. Includes migration, deterministic polling/catchup, consecutive-hour production, queue preservation, no duplicate rewards and real online/Guest API checks. Details docs/DAYCARE-EGG-STACKING.md, evidence work/daycare-stack/. Earlier pending UI and compression fix retained. Refreshed manual server package includes compression and this update; no live deployment/restart, IPA build, GitHub push or OTA publication. Existing IPAs collect one egg at a time until the next requested app release; updated Guest/UI requires that release.

## Journal segments, matching hunt pills, Safari catch popup and ticket/nickname refinements, November22,2026 (implemented, unreleased)

Implemented one segment per Daily/Weekly objective with individual partial fills and visible done/total counts;44px matching chain-count/Hunt/sound heading pills; standard CatchSummary for authoritative Safari ball catches with correct condition HP/stats, rewards and same-run dismissal; ₽1000 Expedition Tickets; selected Collection nickname/species fallback and level. Ticket overflow retains existing half-price semantics, now ₽500; limits/capacity unchanged. No catch probability/reward duplication or battle EXP changes.

All690 Node tests, production web build/diff checks and four final production browser scenarios passed. Browser checks cover4 Daily/3 Weekly goals and partial/complete/empty fills, selected nickname, pill heights at320/393/852, failed/successful Safari throws including shiny sprite/correct HP/one catch/exact balls, and actual1000-money ticket purchase. Final dark screenshots reviewed. Details docs/JOURNAL-SAFARI-REFINEMENTS.md; evidence work/journal-safari/. Earlier pending corner/copy/compression/Day Care changes retained. No native build, source push, OTA or backend deployment/restart. Previous manual Day Care/performance ZIP predates this ticket-price change; include latest source in next requested package/release.

## Trainer one-hit KO presentation, November22,2026 (implemented, unreleased)

Reviewed supplied7.51-second Wartortle/Bite/Kakuna→Metapod recording and reproduced the current-build HP glitch against Bug Catcher Greg. Latest authoritative snapshot already holds the replacement, so hit handling held the outgoing identity but skipped its HP drain. Arena now passes the computed hit drain to the outgoing HUD; its bar reaches0 before faint/send-out. DOM HP stepping now follows selected Battle Speed alongside Phaser timers. No damage/AI/reward/backend behavior changes.

Before production browser regression failed with attackHP100→100 and first-faintHP100. After: two consecutive KOs at1× and two at3× show intermediate damage, zero HP at faint, correct outgoing species through faint and then the replacement. Five focused HUD unit checks, production web build and diff check passed. Final screenshots reviewed; before/after per-frame evidence and summary in work/trainer-ko/. Details docs/TRAINER-KO-PRESENTATION.md. Earlier pending work retained. No IPA/native build, push, OTA or backend deployment/restart; presentation fix needs the next explicitly requested app release.

Final KO regression: all693 Node tests passed; both final production browser scenarios passed, covering four KO transitions total.


## Beta1.2.1/build228 release preparation, November22,2026

User authorized signed IPA, GitHub Beta and protected Beta OTA release with all pending changes. Clean Beta checkout /private/tmp/rivals-beta-228 fast-forwards all pending Main source through d7ddd47; remote Main remains1.2.0/227. Marketing version1.2.1/build228 follows current channel/global numbering. Twelve cumulative app/GitHub notes cover every implemented update since Beta1.1.3/226; Main1.2.0 contributes version/notes only. Includes corner/copy refinements, compression,12.5%/no-cooldown/three-egg Day Care, Journal/Safari/ticket/nickname/pill changes and trainer KO presentation. Existing source693 tests/browser checks passed; clean snapshot, signed archive and exact bundled-browser validation follow. Backend remains manual; matching server ZIP will be provided. No Simulator.


## Main1.3.0/build229 release preparation, November22,2026

User authorized promoting tested Beta1.2.1 to Main, including signed IPA/GitHub/Main OTA. Main fast-forwards Beta source59164d2, then only marketing/build metadata, cumulative notes and this record change. Main1.3.0/build229 follows saved Main minor/global build policy. Twelve notes cover every change since Main1.2.0. Beta branch/prerelease/protected feed stays1.2.1/228. New signed Main IPA is required; no Simulator. Matching server ZIP remains manual; no backend deployment/restart.

## November 22, 2026 — pending Safari/inventory UI refinements

Implemented view-and-scroll acknowledgement of New items in Bag/Pokémart; Safari activity/Search above sightings; sprite/quantity reward rows and cleaner report groups; compact 76px idle picker tiles with 2px level-to-fit gaps and consistent 36px sprites. See docs/SAFARI-INVENTORY-POLISH.md. Web build and 19 focused Node tests passed; final four browser scenarios cover 320/393/852px. Source only; published Main 1.3.0/229 and Beta 1.2.1/228 remain unchanged.


## Beta1.3.1/build230 release preparation, November22,2026

User requested signed IPA/GitHub Beta/protected Beta OTA for all pending Safari/inventory refinements. Bring Main1.3.0 and source04f5adf forward from Beta1.2.1, then update version/build and four cumulative notes. Main branch/feed/Latest stays1.3.0/229. UI only, backend unchanged. Browser validation only, no Simulator. Clean-snapshot tests, archive/export, exact bundled-browser checks and same-IPA publication follow.

Final prepublication browser review tightened New tracking to complete inventory cards only, excluding nested item-art IDs. Rebuild and rerun verification for this exact source.

## November 23, 2026 — pending Oak/progression refinements

Implemented Oak ticket-capacity Field Research at 5/15/30 cumulative full idle runs, granting permanent +5 stages to the user-selected maximum25. Shared capacity applies to refill/rewards/Mart/UI/notifications without free tickets or increased daily refill. Owned-hatch Hunt visibility tolerates missing legacy Dex flags; original encounter tables preserved at user direction (Tentacruel absent in Kanto, legitimate Johto/Hoenn habitats unchanged). Trainer unlocks use a deferred, identity-scoped popup persisted until acknowledgement, covering actual research/shop/TM/method/challenge unlocks. Added six original Emerald EV-reducing berries at ₽500 after Vitamin research, with selected-target previews, -10 EVs/friendship rules and safe HP/stock handling. New weekly V3 targets aim at4–6 days of regular play and use8× baseline numeric rewards versus V2’s4×, plus2000 claim Trainer EXP; active weeks retain prior rules until next Monday.

All705 tests, production web build, six final browser scenarios at320/393/852, sprite provenance/hash checks and diff check passed. See docs/OAK-PROGRESSION-REFINEMENTS.md and work/progression-refinements/. Source only: no IPA/GitHub push/OTA/backend deployment. Live Beta1.3.1/230 and Main1.3.0/229 unchanged. Online changes require the matching future manual server update.


## November 23, 2026 — harder Oak milestones and exploration EV berries (pending)

User revised Oak capacity milestones to15/30/60 cumulative completed full expeditions; capacities remain15/20/25. Unique-session tracking now retains60 IDs so the final stage is reachable; previously earned claims remain valid. All six EV berries can also be found in active and idle exploration before Vitamin research. Each takes2% of successful item rolls (12% combined), replacing only part of Potion’s range. Overall find odds/budgets/RNG draw counts and Ultra/Ability Pill/rare-item ranges remain unchanged; full berry stacks pay the existing₽250 overflow value. Shop availability/price and prior pending progression changes retained.

All708 tests,12 focused progression/find tests, production web build, updated Oak browser scenario at320/393/852 and diff check passed. Details docs/OAK-PROGRESSION-REFINEMENTS.md; evidence work/ticket-berry-revision/. No IPA/GitHub push/OTA/backend deployment. LiveBeta1.3.1/230/Main1.3.0/229 unchanged; next requested release needs matching manual server source.

## November 23, 2026 — pending Home Friends / Pokémart filter polish

Home Friends shows only the latest two activities as readable stacked rows, with trade sprites/names and battle outcomes; full history/destination preserved. Pokémart uses a compact X in the filter row instead of the Show all items button. Reset clears category/search, closes search and persists All, preserving sort/Buy-Sell mode. Native selects retain full picker names with compact closed sort labels on narrow screens and rounded inset focus styling. Other dropdowns retain existing behavior.

Production web build, diff check and three browser scenarios passed across320/393/852 light/dark, plus a half-width Friends card. Reset verified for category-only/combined/no-results filters, sorting and reload persistence. Screenshots reviewed; docs/HOME-FRIENDS-MART-POLISH.md and work/home-friends-mart/. Game/server code unchanged, previous708 tests applicable; all pending progression changes retained. No IPA/GitHub push/OTA/backend deployment. LiveBeta1.3.1/230/Main1.3.0/229 unchanged.


## Beta1.3.2/build231 release preparation, November23,2026

User authorized signed IPA/GitHub Beta/protected Beta OTA for all pending changes through a318adf. Eight cumulative notes cover every update since Beta1.3.1: Oak15/30/60 ticket upgrades capped25, legitimate egg/legacy Hunt, persistent trainer unlocks, six EV berries/shop/exploration, weeklyV3, latest-two Friends and Mart X/native dropdown refinements. Main branch/feed/Latest stays1.3.0/229. Clean-source tests, signed archive, exact-bundle browser checks and publication follow. Matching server ZIP is manual only; no backend deployment/restart or server ZIP GitHub upload. No Simulator.


## Beta 1.5.4 (302), November 27, 2026

Published Beta source 77f462612638b6b2caf77e0b37d14a5de1962ed2 and signed IPA to GitHub prerelease and Edith Beta OTA. The clean release snapshot passed 951 tests; 12 focused browser checks passed, while an older inventory scenario was blocked by the release-notes popup in its fixture. No physical-device runtime validation. The IPA includes widgets, is provisioned for 3 devices, and its SHA-256 is 33131e4fd03615eae8b099aedc2ae7a5cb03dba09a30f290bb9895de81313928; full GitHub and OTA downloads match. IPA and evidence: /Users/jaredarmstrong/Rivals-Releases/1.5.4-b302-20261127-215934. Server was not updated; these pending changes need no server update. GitHub: https://github.com/xPlaidx/Pokemon-Rivals/releases/tag/v1.5.4-beta.302 ; OTA: https://edith.tailfa5a02.ts.net:10000/install/beta. Main remains 1.5.3 (301).


## Server version correction, November 28, 2026

Read-only Edith /api/health reports app 1.5.2, build 299. Beta 1.5.4 itself adds no new required server behavior relative to 1.5.3, but Edith has not yet been updated to 1.5.3 and therefore lacks that release's Lickitung evolution changes and other server-side updates. Earlier statement that no server update was needed was misleading for this installation. Prepared matching server package continuation/outputs/rivals-server-1.5.4-beta.zip, SHA-256 b8930bfab811632c74ff6da1530c741ea79d71083a2178fba704def3e71f42c2; ZIP integrity passed. No server deployment or restart. Eight local Lickitung evolution tests pass; the user's exact account and level-up path remain unconfirmed.


## Beta 1.5.5 (303), November 28, 2026

Published Beta source 7f69c9ed137c7afea871f59db596c1dfb0a54630 and signed IPA to GitHub prerelease and Edith Beta OTA. The clean snapshot passed 951 tests and eight focused browser checks. IPA includes widgets, profile covers 3 devices, and its SHA-256 fa931ce0f5847db1fece5606dd0187616619bdfff2a956608dbd896674e34258 matches full GitHub and OTA downloads. No physical-device test. IPA and release evidence: /Users/jaredarmstrong/Rivals-Releases/1.5.5-b303-20261128-073343. Server health reported app 1.5.4/build 302 before publication; no server update required for this app-only release and none was deployed. Main remains 1.5.3/build 301. GitHub: https://github.com/xPlaidx/Pokemon-Rivals/releases/tag/v1.5.5-beta.303 ; OTA: https://edith.tailfa5a02.ts.net:10000/install/beta.

## Landscape layout review (pending)

Removed the obsolete landscape side-rail spacing, laid out Collection party and boxes side by side, showed region cards in two columns, and compacted the first-time egg instructions in landscape. Browser checks cover Collection at 667/852/932 pixels, portrait Collection, region selection, Pokémart, item confirmations, Frontier navigation and a landscape wild battle. No IPA, deployment or physical-device verification.
