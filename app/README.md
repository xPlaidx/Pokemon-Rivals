# Rivals — playable private alpha 0.2

A modern, touch-friendly React interface, locally bundled original Pokémon Emerald artwork, a Phaser battle scene, and a server-authoritative Pokémon Showdown Gen III engine. Includes a Capacitor iOS project; browser and desktop use the same frontend.

## Emerald Decomp release

Build 19 is the current signed iPhone release. See [BUILD-STATUS.md](BUILD-STATUS.md) for release changes and test coverage, and the [fork README](../../../README.md#current-release) for downloads. The build notes below record earlier milestones.

## Play locally

Requires Node 22.13+ and npm. Node 24 LTS is a suitable baseline.

```sh
npm ci
npm run dev
```

Open **http://127.0.0.1:5173**. Select **Guest → Play as guest** for solo play without a name, password or account. Or create/sign in to an account for friend battles. Account progress is stored in `server/data/game.sqlite`; guest progress stays on the device.

For a built browser version, run `npm run build` then `npm start`; open **http://127.0.0.1:3001**. Express serves the built frontend and API from one origin. Stop the development API first so the port is free.

The development server listens on loopback by default. A second browser profile or incognito window can sign in as another trainer to test friend battles on the same machine. Friends on other devices need a shared reachable server; separate local servers do not share progress or battles.

## iPhone-first UI and local guests

The approved mobile layout is the reference: compact trainer/ticket header, informational Home with Pokemon Chain, Research and bag, four persistent bottom tabs (Home, Pokémon, Expeditions, Battles), full-page Pokémon details, touch storage transfers, and compact expedition cards. Browser previews use this same narrow phone layout rather than a desktop dashboard. Landscape adapts the battle and other screens into columns, with a side tab rail on short screens. Native rendering is checked in an iPhone 17 Pro simulator, not inferred solely from desktop screenshots.

Guest mode uses a lazily loaded browser-compatible Showdown Gen III simulator (`@pkmn/sim`). Account battles continue to run on the authoritative server. Guest collection, tickets, EXP, inventory, encounters and full battle state are serialized to browser/WebView local storage under `rivals.guest.v1`. There are no guest registration, authentication or game API requests. Initial browser code/assets still need to load from the local web server; this is not an offline-installed PWA. A packaged Capacitor build already contains those assets and the solo engine.

Guest mode resumes across reloads/relaunches on the same browser/device. Exit guest returns to the account welcome screen and retains the guest save. Guest progress is never merged/uploaded to an account and cannot be used for multiplayer. Clearing site/app data or uninstalling the iOS app removes the guest save; there is no cloud backup. Storage errors are shown rather than silently replacing a save.

## What works

- iPhone-first home, collection, expeditions, friends and account screens; buttons have depth, pressed/focus states and generous hit areas. Narrow portrait screens stack their content. Short landscape screens use a side navigation rail and place battlefield and controls side by side.
- Account registration, salted scrypt passwords, 24-hour bearer sessions and persistent SQLite progress. Sign out revokes the session. Server restart requires signing in again.
- One selected starter, seven opening tickets, two tickets per UTC day, bank capped at ten.
- Separate owned collection and active party of one to six. All active party members earn expedition EXP; wild/practice teams use up to six and friend PvP uses the first three. Standard maximum level 100.
- Kanto has 77 destinations backed by original Red/Blue/Yellow encounter tables. Johto and Hoenn are Coming soon. Gifts, fossils, trades and legendary/static encounters are separate future acquisition systems.
- Wild battles resolved by the Gen III simulator; species-specific starter moves, PP, HP, statuses, switching and fainting. Owned levels support 100; rental levels are set to 50.
- Capture during a wild battle. Lower HP improves catch probability. Basic and great balls; expedition great-ball drops. Shiny encounters use the shared tracked-species consecutive chain rule; numerical odds are hidden in the UI. Shiny catch probability is doubled subject to a 95% cap. Capture formula is provisional, not the cartridge formula. Failed catches currently consume a ball without advancing the battle turn.
- Every catch enters the collection as its own Pokémon (regular or shiny) and fills a party slot if one is free; only one of each legendary can be owned, except a rematch's shiny. A caught legendary can be challenged again for 1 expedition ticket; each catch of it slowly raises its own shiny chain (one more multiple of the normal odds per catch), which only its shiny catch resets. A first catch of a species gives 20 research; another copy of an owned species gives 10 research and 1 rare candy; every catch gives cartridge EXP to the Pokémon that fought.
- Practice battles without progression rewards.
- Private friend challenges: create/share an eight-character code, join from another account, and explicitly accept on BOTH accounts. Rental challenges require both players to accept the rental mode. Each player receives only their own move/team request; opponent HP is a percentage.
- Turn selection locks while waiting for the opponent. Polling synchronizes both clients. Forfeit resolves the winner. First five completed friend battles per UTC day award each player one ticket, EXP and basic balls; winners get more EXP, an extra basic ball and a great ball. Rewards settle once per completed room. This is an initial anti-farming cap, not a complete abuse prevention system.
- Friend names remain saved after joining a challenge together.

## Idle expeditions

Choose Idle on an expedition card, reserve a ball allowance, and spend one ticket for a four-hour session. One encounter is scheduled every ten minutes, up to 24. Opening midway shows elapsed progress without resolving results or restarting the timer. Active play in the same location costs another ticket and leaves idle running. Entering a different location ends the previous idle session; a full idle-party faint also ends the simulated sequence early.

Idle uses normal area encounters, the existing tracked-species shiny rules, reduced automatic catch attempts and unchanged catch/defeat research rewards. Its party snapshot retains HP/status/PP between encounters. Level-ups increase HP normally; supported level-triggered Gen 1 evolutions fully heal HP. Final summaries show catches, shiny finds, evolutions and resources, and persist until acknowledged. No closed-app shiny notifications are sent.

Registered sessions settle on the server at completion, with a 15-second sweep and restart recovery. Offline guests resolve overdue results on next execution, capped at the original four-hour deadline, without API calls. Active EXP merges additively; idle does not restore a stale collection or change current party order. See design/idle-expeditions-proposal.md and BUILD-STATUS.md.

## Scope still ahead

- Emerald-style opening sprite animations and additional audio/art. Original Emerald normal/shiny front/back Pokémon sprites are bundled for all 151 species, together with Emerald trainer portraits, item icons, map scenery and battle scenery. See `SPRITE-NOTICES.md` for sources and rights notices.
- Held items, broader item effects and non-level evolution methods. Research training is available (10 points for 25 EXP); idle participants can automatically evolve through supported level-triggered Gen 1 evolutions.
- Unrestricted rental team builder: current rental battles use three level-50 starter presets and limited moves.
- Full 151-species encounter coverage, rare encounters, encounter balancing, richer ball/item rewards and polished battle animations.
- Turn deadlines, background/resume testing, push notifications, persistent battle rooms and long-lived battle recovery. Active rooms/battles reset on server restart; an unfinished saved wild encounter can restart with fresh HP.
- Production account recovery, hardened session storage, observability, cloud hosting/backups and stronger anti-abuse rules. This is for local/private evaluation, not a publicly hardened service.

## Verification

```sh
npm test
npm run test:ui
npm run ios:sync
```

`npm test` covers the real Gen III simulator plus an isolated temporary API/SQLite server: accounts, ownership validation, encounter costs, wild turns/catch attempts, mutual rental consent, private requests, turn locking, correct forfeit winner, exactly-once rewards, and progress after restarting the server. Pure economy tests cover daily ticket caps, party EXP and shiny capture multipliers.

Browser tests require Google Chrome and the development server running. They use iPhone-sized touch sessions and cover sign-up, save/reload, collection details, expeditions, battle actions, portrait/landscape overflow, two-player rentals, and fully local guest play with every game API request blocked. Screenshots are saved in `screenshots/`. Set `PLAYWRIGHT_CHANNEL` to another installed Playwright channel if needed. No user account/password appears in source; test accounts get generated names.

The web build and iOS asset sync pass. The Phaser engine is loaded only when opening a battle; its chunk is large, so Vite reports a size warning. Native compilation status is recorded in `BUILD-STATUS.md`.

## iOS and sideloading

The native project already exists under `ios/` and enables portrait and both landscape orientations for iPhone/iPad. Do not run `cap add ios` again.

1. Provide a backend reachable from the iPhone. It must persist `server/data` (or `RIVALS_DATA_DIR`) across deployments. Use HTTPS. Set `RIVALS_HOST=0.0.0.0` only on the backend host where appropriate, and set `RIVALS_ORIGINS` to the actual browser origins and `capacitor://localhost`.
2. Set `VITE_API_URL=https://your-game-api.example` in `.env.local` **before building**. Browser development can leave it empty and use the Vite proxy. The bundled iOS app cannot use the browser-only proxy or your Mac's loopback address. API secrets never belong in `VITE_` settings.
3. Run `npm run ios:sync`, then `npx cap open ios`.
4. Add your Apple Account in Xcode Settings > Accounts. Select the App target, choose a unique bundle identifier and Team under Signing & Capabilities, and enable automatic signing. Xcode manages the signing certificate and development provisioning profile.
5. Connect/trust your iPhone, enable Developer Mode if requested, choose it as the destination, and Run. Confirm portrait and landscape behavior on the device.
6. Free Personal Team profiles expire after seven days; rebuild/reinstall when they expire. Paid developer membership supports development/ad hoc installs on registered devices. For ad hoc distribution, register each friend's device UDID, use a matching profile, archive, then export for the appropriate distribution method. An IPA is not universally installable simply because it was built.

Source downloads do not include signing credentials or provisioning profiles. A separately supplied development IPA is limited to devices in its embedded profile. Simulator/browser checks do not establish physical-device gameplay validation.

References: [Capacitor iOS](https://capacitorjs.com/docs/ios), [Apple automatic/development signing](https://developer.apple.com/help/account/provisioning-profiles/create-a-development-provisioning-profile), [Personal Team limitations](https://developer.apple.com/help/account/basics/about-your-developer-account), [registered-device distribution](https://developer.apple.com/documentation/xcode/distributing-your-app-to-registered-devices).

## Asset and software notices

Except for the explicitly authorized FireRed Kanto and Crystal Johto region-card backgrounds (see public/regions/provenance.json), game imagery comes from the original Emerald source assets at a pinned pret/pokeemerald revision: Pokémon, trainers, items, map tiles/palettes/layouts, and battle terrain. Only navigation/action icons and modern UI styling are custom. No generated background artwork is included. See `SPRITE-NOTICES.md`, `public/emerald/sources.json`, and `public/sprites/manifest.json` for source URLs and hashes.

604 Pokémon PNGs (151 species × normal/shiny × front/back) are served locally and copied into Capacitor builds. `node scripts/import-emerald.mjs /path/to/pokeemerald` regenerates these and all other game imagery from a source checkout. The game uses original palette colors; source pixels are not redrawn. The approved UI concept guides layout and styling; its generated landscapes are replaced with actual Emerald map artwork in accordance with the Emerald-only asset requirement.

Pokémon names, characters and designs remain third-party IP. Private sideloading is a distribution choice, not an IP license; this project does not claim otherwise. Showdown's software license does not grant Pokémon artwork/trademark rights. See [Pokémon's materials policy](https://support.pokemon.com/hc/en-us/articles/360000634094-Can-I-use-Pok%C3%A9mon-images-or-materials).

Dependency licenses remain with their respective authors: React (MIT), Phaser (MIT), Capacitor (MIT), Pokémon Showdown and @pkmn/sim (MIT; review their bundled notices/data). Review all dependency notices before distribution. [Showdown simulator documentation](https://github.com/smogon/pokemon-showdown/blob/master/sim/SIMULATOR.md).

Home is a trainer dashboard with daily ticket countdown, shiny encounter tracking, expedition location and bag totals. In Pokémon > Collection, select a stored or party Pokémon and use the transfer control above the 30-slot box. At least one party member must remain; transfers are blocked during battles. Shiny tracking and location recording begin with this update and persist for guests and accounts.

## Theme, trainer profile and local testing

Settings > App Theme contains appearance, ten color themes and five Emerald app icons. Trainer ID on the Settings landing page identifies the account/save. Native icon changes use the iOS alternate-icon API; browsers update the favicon. Icon provenance is recorded under public/app-icons and icons can be regenerated with `node scripts/build-app-icons.mjs`.

Choose Simulated on the welcome screen for a temporary, isolated local test save with unlimited tickets/items and Finish 4 hours now in idle Progress Summary. It uses rivals.simulated.v1 and never changes Guest or registered progress. Exit the current save through Settings to reach the welcome screen.

New individuals have random saved IVs, nature and a legal Gen III ability; species base stats, height and weight remain standard Emerald values. Defeated wild Pokémon grant their original EV yield to participating owned Pokémon (255 per stat, 510 total). Both active and idle battle paths use these rules.

## Kanto regions and difficulty

Expeditions opens Gen I Kanto, with Johto/Hoenn marked Coming soon. Browse 77 Kanto destinations, search/filter routes, towns and landmarks, then choose an available land/surf/fishing approach. Empty areas cost no ticket. Actual Red/Blue/Yellow encounter species, levels and table weights are bundled offline from pinned source revisions; combined version/floor selection is a Rivals adaptation. No Gen I graphics are used. See DATA-SOURCES.md for importer/provenance details.

Wild and practice battles use your whole party (up to six). Only friend PvP limits owned parties to three; rentals stay level 50. Owned growth, training, stats and learnsets now support level 100. Wild levels retain original values without player-relative scaling. Turn order is resolved by the Gen III engine using speed, priority, status modifiers and ties.

Legendaries, gifts, fossils and scripted static encounters are not ordinary random spawns. The proposed acquisition design is in design/legendary-and-rare-proposal.md and is not enabled yet.

## Research journal (build 4)

Home → Research → Quests offers daily/weekly rewards and permanent legendary investigations. Earn permits through fieldwork, then spend a permit and expedition ticket on an active legendary encounter. Research points remain available for training. Daily and weekly rewards reset at UTC midnight/Monday; permanent investigations and stored permits carry over. See [research quest rules](design/research-quests-implemented.md). Simulated mode includes isolated objective-completion controls for testing.

## Trainer progression, Pokédex and audio

The five-tab app includes a permanent Kanto Pokédex with Seen/Caught entries, original Emerald descriptions, dimensions, types and cries. Trainer Levels progress separately from Pokémon levels through earned research, quests, new Dex entries, Pokémon level-ups and first successful visits. Old Rod unlocks at 5, Good Rod at 15, Surf at 20 and Super Rod at 30; Simulated mode bypasses these locks. Expeditions use location-specific Approach dropdowns, avatars, back arrows and edge swipes.

Battles bundle source-rendered Emerald music and selected effects, with original PCM cries and a persistent Sound toggle in Settings/battle. See [the progression/audio guide](design/trainer-pokedex-audio.md) for rates, imports, provenance and limits. Development IPA build 4 predates this update; the live preview/source are current.

## Earlier iPhone navigation refinements

Home has separate Research spending and Quests buttons, a redesigned chain card and idle progress/last-summary access. Collection supports persistent inline box names, blank-space deselection and quiet moves. Pokédex details include Info/Area/Size, footprints, cry and entry paging. Regions show their three starters; location avatars use route signs, gyms and landmark symbols. Settings gear is in Battles. Idle replacement requires confirmation; same-location attempts show a bottom notice. See [the current UI guide](design/ui-refinements.md).

## Field supplies and Oak’s lab

Home now has Research and Field Journal cards with daily/weekly reset countdowns, idle progress above Pokemon Chain, and an Items inventory. Research includes training and permanent Oak projects for supply exchanges, Ultra Balls and rare held items. Successful encounters find items at a provisional 25% idle / 5% active rate. Bag healing/stat items stay manual and use a wild-battle turn; held berries activate under Gen III rules and are consumed in wild/idle. Twelve item types, capacity/UTC exchange quotas, reserved idle equipment and local simulated friend challenges are implemented. See design/items-and-lab.md for the balance table, costs, milestones and limitations. Five primary tabs include Pokédex; the earlier four-tab descriptions above are historical.
