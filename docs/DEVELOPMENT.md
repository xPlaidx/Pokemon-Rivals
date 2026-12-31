# Development

**Current release:** Main 5.10.0 and Beta 5.10.1. [Feature and release details](CURRENT_RELEASE.md).

How Pokémon Rivals is built. The public app tree is synchronized to the corresponding live release’s game code with sanitized deployment configuration. The release is not a byte-for-byte copy of the signed app or server deployment; see [Public source notes](../app/PUBLIC_SOURCE.md). Third-party assets remain subject to their owners' rights; do not copy proprietary assets, server data, personal saves, signing assets or credentials into release documentation.

## Source in this repository

- `app/` holds one project: the React/Vite app and its iOS shell (`src/`, `ios/`, `public/`), the Node server (`server/`), the shared rules (`shared/`), tests and scripts. The public snapshot is prepared independently from the release source with deployment configuration and personal information removed.
- Not included: `node_modules/`, build output (`dist/`, the iOS build and archives), server data (`server/data/`, the SQLite database), `.env` files, screenshots and scratch work.
- To run it: `cd app && npm ci && npm run dev` (app), `npm start` (server, set `RIVALS_DATA_DIR`), `npm test`. See [public source notes](../app/PUBLIC_SOURCE.md) and `app/.env.example`.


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
| `public/` | Screened sprites and map art (audio excluded) |
| `scripts/` | Asset and data importers, host script for the server |
| `tests/` | Playwright UI tests |

## Versioning

Versions have three whole numbers, and a monotonically increasing build counter separate from the marketing version. Beta-only updates normally increment the patch component. Main promotions normally increment the minor component; when promoting a Beta to Main, re-release Beta at the same Main marketing version so both channels are aligned. Major versions are explicitly chosen. Each channel is verified independently.

The current live pair is Main 5.5.0 (567) and Beta 5.5.4 (574), with shared server 5.5.4 (573). See [Current release](CURRENT_RELEASE.md). Signed private builds are tested, staged and published only through the authorized installation workflow. The public repository documentation does not include current signing material or server deployment secrets.

## Building an IPA

The maintainer’s release workflow is kept private. The following are generic iOS build steps for your own environment.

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
6. Publish signed IPAs only through the private installer. Public GitHub release entries are text-only release notes tied to screened source commits. Never attach signed IPAs, provisioning profiles or credentials to a public release.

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

The game supports an optional private install service. The maintainer operates it separately from this public repository. Deployment runbooks, private host configuration, credentials, signing assets, device identifiers and release packages are maintained privately. Public copies should use their own environment and signing configuration.

### Push notifications

Push notification delivery requires an independently configured Apple Developer team, signing and APNs credentials. Keep all keys and live configuration private; see the server's generic configuration interface.

## Reporting problems

Use **Settings → Feedback** in the app or the [issue tracker](https://github.com/xPlaidx/Pokemon-Rivals/issues/new/choose).
