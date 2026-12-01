# Development

How Pokémon Rivals is built. The app (frontend), the game server (backend) and the shared game rules are in the [`app/`](../app) folder of this repository, bundled artwork and audio included. Because those assets are third-party material (see [Credits & legal](CREDITS.md)), **this repository must stay private**: do not make it public without removing the bundled assets first. This page documents the architecture and release process for testers and for future contributors.

## Source in this repository

- `app/` holds one project: the React/Vite app and its iOS shell (`src/`, `ios/`, `public/`), the Node server (`server/`), the shared rules (`shared/`), tests and scripts. Everything under `app/` is copied from the working folder on the developer's Mac by `scripts/sync-to-github.sh`, which never pushes by itself.
- Not included: `node_modules/`, build output (`dist/`, the iOS build and archives), server data (`server/data/`, the SQLite database), `.env` files, screenshots and scratch work.
- To run it: `cd app && npm ci && npm run dev` (app), `npm start` (server, set `RIVALS_DATA_DIR`), `npm test`. See `app/README.md` and `app/.env.example`.


## Stack

| Layer | Technology |
| --- | --- |
| App UI | React 19, Vite 7, plain CSS |
| Native shell | Capacitor 8 (iOS, WKWebView) with a small Swift layer |
| Battle rules | `@pkmn/sim` (Pokémon Showdown simulator), Generation III for Kanto, Johto and Hoenn and Generation 4 for Sinnoh |
| Battle arena | Phaser 3 canvas, plus HTML/canvas info boxes drawn in the Gen III style |
| Game server (optional) | Node 22+ and Express 5, with SQLite (`node:sqlite`) |
| Tests | Node's built-in test runner (unit and API), Playwright (UI) |

## How the game is structured

- **Local first.** The guest game runs entirely in the app, using the same rules code as the server (`shared/`), with saves in on-device storage and automatic daily backups.
- **Shared rules.** Trainer progress, level caps, economy, items, idle expeditions, catching and research live in `shared/` and are used by both the on-device game (`src/guest.js`) and the server (`server/index.js`).
- **Game data.** Generated catalogs (species, learnsets, items, Kanto locations and encounters, trainers and Gyms) are produced by import scripts from pinned upstream revisions and checked into `shared/data/`.
- **Native bridges.** Haptics, the Dynamic Island companion, app icons, audio, mail, backups to Files and notification permission use small WKWebView message handlers in the Swift layer.

### Project layout

| Path | What's in it |
| --- | --- |
| `src/` | React app: `main.jsx` (shell and routing), screens (`OakLab`, `ResearchJournal`, `IdleExpeditions`, `Pokedex`, …), battle UI (`BattleStage`, `Arena`, `CartridgeBattleArt`), `guest.js`, styles in `atlas.css` |
| `shared/` | Rules and data shared by the app and server |
| `server/` | Express API, SQLite storage, unit and API tests |
| `ios/` | Capacitor iOS project and Swift code |
| `public/` | Bundled sprites, audio and map art |
| `scripts/` | Asset and data importers, host script for the server |
| `tests/` | Playwright UI tests |

## Versioning

Versions are **three whole numbers**. Earlier alphas were `0.0.x` and betas were `0.x.x`. **Main and Beta moved to 2.0.0 on December 1, 2026**, and Beta continues on the 2.0.x line (2.0.1, 2.0.2, and so on). Beta builds go first, and a Main release publishes the verified Beta IPA unchanged, so Main takes that Beta's version and build number. The minor and major numbers change only when the project owner asks. `MARKETING_VERSION` holds the version and `CURRENT_PROJECT_VERSION` is a separate, always increasing build counter shared by both channels. Each build adds an entry to the in-app changelog (`src/changelog.js`) and to the root [`CHANGELOG.md`](../CHANGELOG.md), which powers the **What's Changed** popup and the GitHub release notes. See `app/docs/RELEASING.md`.

## Building an IPA

`scripts/release-to-edith.sh --release <version>` does all of this in one command (build, Ad Hoc signing, GitHub release and the over-the-air install page); see `docs/RELEASING.md` in `app/`. The manual steps are:

1. Bump `MARKETING_VERSION` and `CURRENT_PROJECT_VERSION` in `ios/App/App.xcodeproj/project.pbxproj`.
2. Add the build's entry to `src/changelog.js`.
3. Run the tests and build the web app, then sync it into the iOS project:

   ```sh
   npm test
   npm run build
   npx cap sync ios
   ```

4. Archive and export with Xcode. Release builds are **Ad Hoc** (the "Pokemon Rivals" profile, which lists every registered friend device; see [Installation](INSTALLATION.md)). Register new UDIDs and add them to the profile first, or the IPA will not install on those phones:

   ```sh
   xcodebuild -project App.xcodeproj -scheme App -configuration Release \
     -destination 'generic/platform=iOS' -archivePath /tmp/rivals.xcarchive \
     -allowProvisioningUpdates DEVELOPMENT_TEAM=<team id> archive
   xcodebuild -exportArchive -archivePath /tmp/rivals.xcarchive \
     -exportPath /tmp/rivals-export -exportOptionsPlist export-options.plist \
     -allowProvisioningUpdates
   ```

   `export-options.plist` uses `<key>method</key><string>ad-hoc</string>`, the team ID and `signingStyle` automatic (or `manual` with the profile name `Pokemon Rivals`, the distribution certificate's SHA-1 as `signingCertificate` and the bundle ID `dev.rivals.prototype` in `provisioningProfiles`). Friends install the result with Sideloadly's **Normal Install**, which keeps this signature.

5. Verify: version and build in `Info.plist`, `codesign --verify --deep --strict`, and compare the app's web files with `dist/`.
6. Publish a GitHub release (a tag such as `v2.0.5-beta.327`) with the IPA attached and the changelog as the notes.

## Running locally

```sh
npm ci
npm run dev        # API on :3001 and Vite on :5173
```

Open <http://127.0.0.1:5173>, choose **Guest**, and play. Use **Simulated** for a stocked test account.

## Testing

```sh
npm test           # server, shared-rules and unit tests
npm run test:ui    # Playwright UI tests
```

## Hosting the optional game server

`npm run host` starts the server for friends (all interfaces, a data folder outside the repo, the Capacitor origin allowed). It exposes `/api/health` for monitoring. iOS requires HTTPS for non-local hosts, so a tunnel or HTTPS proxy is needed for phones. Accounts use salted scrypt password hashes.

### Over-the-air installs and update notices

`scripts/publish-ota.mjs` publishes a signed Ad Hoc IPA to the server so friends can install and update from Safari, and the app's update check reads the latest published build. Signing stays on the owner's Mac; the server only stores the IPA, a manifest and release notes. See [`app/docs/OTA_INSTALL.md`](../app/docs/OTA_INSTALL.md) (runbook) and [`app/docs/UPDATES.md`](../app/docs/UPDATES.md).

### Push notifications (friend requests and challenges)

The server can send real push notifications through Apple's push service. Create an APNs auth key in the Apple Developer account, save it as `.apns-key.p8` in the server's data folder, and set `RIVALS_APNS_KEY_ID`, `RIVALS_APNS_TEAM_ID` and `RIVALS_APNS_ENV`. **Ad Hoc and TestFlight builds use Apple's production push service, so set `RIVALS_APNS_ENV=production`** (`sandbox` is only for builds run straight from Xcode). `/api/health` reports `"push": true` when it is configured. Step by step: [`app/docs/PUSH_SETUP.md`](../app/docs/PUSH_SETUP.md).

## Reporting problems

Use **Settings → Feedback** in the app or the [issue templates](https://github.com/xPlaidx/Pokemon-Rivals/issues/new/choose).
