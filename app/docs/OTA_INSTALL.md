# Over-the-air installs from Edith (Ad Hoc)

Friends install or update Rivals from Safari on their iPhone, from a signed IPA you publish. Signing stays on your Mac.
The Ad Hoc profile decides **which phones can run** the app; the install code decides **who can download** it.
Sideloadly's Normal Install still works as a fallback (see `INSTALLATION.md`).

## What exists

| Piece | Where | Notes |
| --- | --- | --- |
| Bundle ID / team | `dev.rivals.prototype` / `YJPE549SGN` | in `ios/App/App.xcodeproj` |
| Version / build | `MARKETING_VERSION` / `CURRENT_PROJECT_VERSION` | the update check compares the **build number**, so it must go up every release |
| Signing | your Mac only | Apple Distribution certificate + the "Pokemon Rivals" Ad Hoc profile (standard profile, Offline support No) |
| Publish script | `scripts/publish-ota.mjs` (runs on your Mac) | validates the IPA, makes `manifest.plist`, uploads, tests, then flips "latest" |
| Server routes | `server/ota.js` | `/install`, `/releases/<build>/manifest.plist`, `/releases/<build>/Rivals.ipa`, `/app-update/ios.json` |
| Files on Edith | `<RIVALS_DATA_DIR>/releases/` | `<build>/Rivals.ipa`, `manifest.plist`, `release.json`; `latest.json`, `previous.json` |
| HTTPS | nginx on Edith (Let's Encrypt certificate, port 10000), proxying to the Rivals server | iOS only installs over https with a valid certificate |

Nothing secret goes to Edith or the repo: no Apple credentials, no certificate private key, no signing material. The IPA
contains the (public) provisioning profile, including the device IDs, so treat the IPA itself as private.

## One-time setup on Edith

1. Deploy the current server code to Edith (it needs everything in this folder's `server/` and `shared/`).
2. Set these where the server runs, then restart it:
   ```
   RIVALS_PUBLIC_URL=https://edith.tailfa5a02.ts.net:10000
   RIVALS_INSTALL_CODE=<a long phrase only your friends know>
   RIVALS_TRUSTED_PROXY_IPS=127.0.0.1      # nginx's address, so wrong-code attempts are counted per friend, not for everyone
   ```
3. nginx: the existing proxy is enough (Range requests pass through by default). Make sure it forwards `X-Forwarded-For`
   and does not cap downloads (the IPA is about 35 MB). No nginx upload limit matters, because files arrive over rsync.
4. Check `https://edith.tailfa5a02.ts.net:10000/install` in Safari: it says "No build yet" until the first publish.

### Reachability away from your Wi-Fi

`edith.tailfa5a02.ts.net` currently resolves to a **Tailscale address (100.x)**, so it is reachable **only from devices
on your tailnet**. Friends on cellular can install only while Tailscale is connected on their phone (the game server has
the same requirement). To make `/install` reachable without Tailscale you would use Tailscale Funnel or a public
hostname for Edith; that is a separate decision and it exposes the page publicly (the install code and the device
list still protect the download and the app). Not changed here.

## Publishing a build (every release)

1. Bump `MARKETING_VERSION` and `CURRENT_PROJECT_VERSION`, add the `src/changelog.js` entry, build, archive, and export with the
   Pokemon Rivals profile (`ios/App/export-options.plist`, see `DEVELOPMENT.md`).
2. Publish:
   ```sh
   export RIVALS_PUBLIC_URL=https://edith.tailfa5a02.ts.net:10000
   export RIVALS_INSTALL_CODE='the install code'
   node scripts/publish-ota.mjs /path/to/Rivals-Beta-0.1.09.ipa --dest edith:/path/to/rivals-data
   ```
   `--dest` is Edith's data folder (`RIVALS_DATA_DIR`) as `host:folder` (ssh + rsync from your Mac), or a local folder.
   Use `--notes "line one|line two"` for notes; by default it uses this version's in-app changelog entry. `--dry-run` only checks.
3. What the script does, in order: reads the bundle ID, version and build from the IPA; checks the signature, that the
   profile is Ad Hoc (devices listed, `get-task-allow` off), matches the team and bundle ID, and is not expired (warns under
   30 days); refuses a build that is not newer than the live one; uploads the IPA, `manifest.plist` and `release.json` under
   the versioned folder `releases/<build>/` (**not live yet**); fetches the manifest and the start of the IPA over https
   with only the install code; **only then** writes `previous.json` (the old listing) and `latest.json`; finally checks
   that `/app-update/ios.json` reports the new build.
4. Phones that have a build with update checking see "Update available" at their next launch (or Settings > Help > Check
   for Updates) and are taken to `/install`.

Old builds stay in `releases/<build>/`; nothing is deleted.

### If a publish goes wrong

- If the script stops before "now the latest", nothing changed for friends; fix the problem and run it again.
- **Restore the previous listing:** `node scripts/publish-ota.mjs --rollback --dest edith:/path/to/rivals-data`. This points the install page and the
  update check back at the previous build. It changes what *new installs and checks* offer.
- **That is not a downgrade.** A phone that already updated keeps the newer build: iOS will not install a lower build number
  over a higher one, and deleting the app to go back **deletes the on-device save**. To take a bad build away from phones,
  publish a **newer build number** that contains the old (good) code.

## How friends install the first time

1. Send you their iPhone's UDID privately (Finder/Apple Devices > iPhone > click the details line; see `INSTALLATION.md`).
2. You register it at developer.apple.com > Certificates, Identifiers & Profiles > Devices, then edit the **Pokemon Rivals** Ad Hoc
   profile (Offline support: No), tick the device, **Generate** and **Download**, and re-export + publish a **new build** (an IPA
   only runs on devices that were in the profile when it was exported).
3. The friend opens `https://edith.tailfa5a02.ts.net:10000/install` in **Safari** (on Tailscale), enters the install code, taps **Get Rivals**,
   then **Install Rivals**, and **Install** when iOS asks. On iOS 16+ they may need Settings > Privacy & Security > Developer Mode (restart).
4. Open Rivals from the Home Screen.

## How friends update

Rivals offers the update itself (launch, or Settings > Help > Check for Updates > **View Update**) and opens `/install`. They tap
**Install Rivals** again; the new build installs **over** the old one and keeps the Guest save and the signed-in account. They
must **not delete the app first**. Sideloadly's Normal Install over the existing app works the same way.

## Adding a device, or the profile expires

- **Add a friend's device:** register the UDID, add it to the Pokemon Rivals profile, regenerate, download, double-click the file (or place it in
  `~/Library/MobileDevice/Provisioning Profiles`), re-export, and publish a new build. The new phone installs from `/install`; others update normally.
- **Expiry:** the current profile expires **2027-11-14** (the script prints and records it for every publish and warns 30 days ahead). Before then,
  regenerate the profile (same steps), export and publish a new build; friends update through the prompt. If it lapses, installed apps stop opening
  until they install a build signed with a fresh profile (their saves stay on the phone). Distribution certificates also expire (check yours in the portal).
- Ad Hoc profiles hold up to 100 iPhones per year.

## Access: who can download, who can run

- **Download:** `/install` is public but shows only the version and notes. The manifest and IPA need a link signed by the server, which it
  hands out only for the correct install code (10 wrong tries per 10 minutes per address, then 429). The link works for 2 hours,
  for one build, with no cookies and no login, which is how iOS fetches it. Change the install code any time by changing the variable and restarting.
- **Run:** only phones listed in the Ad Hoc profile can open the app. Someone with the IPA but not in the profile cannot install it.

## Status of testing

Verified on the Mac (not on a phone): IPA validation of the real Beta 0.1.08 IPA; the publish flow end to end (stage, https manifest + IPA fetch
with only the install code, promote, update check, refusing a same-build publish) against a local server behind a local https proxy; access control,
token, rate-limit, range and path tests (`server/ota.test.js`); rollback logic. The in-app update prompt was checked in the iOS Simulator.

**Not yet verified (needs a physical registered iPhone, and the server deployed on Edith):** the Safari install from `/install` over cellular/another network;
that iOS accepts the manifest/IPA from Edith's real certificate; installing a newer build over an older one and the Guest save surviving and sign-in still working;
the update prompt appearing on an older build, clearing after updating, and behaving with Edith offline; Developer Mode prompts; install over the tailnet.

## Main and tester Beta branches

Settings > App updates > **Update branch** defaults to **Main**. Choosing **Beta** asks for an invitation code before enabling it. The choice is saved on that device, across Guest/account sessions and app updates. The code is exchanged for a signed 30-day feed token; the raw code is not saved by the app. Rotating or removing the server's beta code invalidates saved feed tokens. Invalid/expired access returns the app to Main. Changing branch never reinstalls or downgrades the app and does not erase a save. Main must reach a higher build number before a device on a newer Beta will be offered another update.

Beta requires deploying the updated server and setting **RIVALS_BETA_CODE** to a separate invitation code shared only with testers. Do not put it in source, release notes or a URL. Existing Main install configuration stays in place. Beta feed `/app-update/beta/ios.json` requires `Authorization: Bearer <tester-token>` obtained from `POST /app-update/beta/access` with `{code}`. Beta has no Main-feed fallback. `/install/beta` asks for the beta code and hides release details until authorized. Main's install code cannot obtain Beta downloads, including staged builds; both channels keep signed, build-scoped, two-hour download links and existing attempt limits.

| Channel | Update feed | Install page | Latest/previous pointers | Signed artifacts |
| --- | --- | --- | --- | --- |
| Main | `/app-update/ios.json` | `/install` | `releases/latest.json`, `releases/previous.json` | `releases/<build>/` |
| Beta | `/app-update/beta/ios.json` | `/install/beta` | `releases/latest-beta.json`, `releases/previous-beta.json` | `releases/beta/<build>/` |

A fallback manually maintained feed can use `app-update-beta.json`; it has the same tester authorization. Existing Main URLs and files are unchanged. Both channels use the same bundle ID, provisioning profile, game server and player saves. This separates app distribution, not game-server data or API versions. Beta testers still need their device included in the Ad Hoc profile.

For a signed IPA already exported, use the publisher with `--channel beta` and the beta code supplied as `RIVALS_INSTALL_CODE` in the process environment. Omitting the channel still publishes Main. `--rollback --channel beta` swaps only Beta's pointers. Keep build numbers globally increasing across both branches; never reuse a number for different IPA bytes. To promote tested code, merge it into Main and publish a Main release. An already verified IPA may be reused on Main if its build is newer than Main, preserving identical bytes.

The complete release command also supports `--channel beta` (see RELEASING.md): it requires the local repository to be on `beta`, pushes to `origin/beta`, uses a distinct `v<version>-beta.<build>` tag and marks the GitHub release as a prerelease without changing GitHub Latest. Main remains the default. A saved release can only be resumed with its original channel. No channel is automatically published by selecting it in Settings.
