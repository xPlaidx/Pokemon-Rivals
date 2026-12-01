# Releasing: one command

`scripts/release-to-edith.sh` builds and signs **one** Ad Hoc IPA on your Mac and publishes that exact file to GitHub
Releases and to Edith. Ordinary Xcode and Simulator builds never do any of this.

```
scripts/release-to-edith.sh --dry-run                       # build + validate everything, publish nothing
scripts/release-to-edith.sh --release 0.1.11                # a real release of exactly 0.1.11
scripts/release-to-edith.sh --release 0.1.11 --resume DIR   # finish a stopped release with the same IPA
```

A real release needs `--release <version>`, and that version must equal `MARKETING_VERSION`. With neither `--dry-run` nor
`--release` the script refuses to run.

## Version numbering (December 1, 2026)

Main and Beta moved to **2.0.0** (build 322). This replaces the November 21, 2026 rule.

- Beta releases continue on the 2.0.x line, incrementing the patch component: 2.0.1, 2.0.2, and so on.
- A Main promotion publishes the existing, verified Beta IPA unchanged, so Main takes that Beta's version and build
  number. Nothing is rebuilt or renumbered, and the minor component does not advance on promotion.
- A change to the minor or major component happens only when Jared asks for it.
- Native build numbers increase across both channels. Changing the marketing version requires signing a new IPA.
- Backend deployment stays manual.

## Release-note baseline

Each release’s notes must cover every implemented change since the previous published version on that same channel. For Main, compare with the previous Main tag and include all intervening Beta updates. For Beta, compare with the previous Beta tag and include any Main changes brought forward. Review the Git range, source changes and maintained build records; deferred plans are excluded. Write the complete list in both `src/changelog.js` and the root `CHANGELOG.md`, which supplies GitHub notes. Promotion notes must describe the shipped changes rather than merely saying they promote Beta.

## Before you run it

1. Bump `MARKETING_VERSION` and `CURRENT_PROJECT_VERSION` (the build number must beat Edith's live build; the update
   check compares build numbers).
2. Add the entry to `src/changelog.js` (`version: "0.1.11"`) and a `## Beta 0.1.11 (date)` section to the repository's
   `CHANGELOG.md` (the GitHub release notes come from it).
3. Run `--dry-run` first.

## What it does

1. **Preflight** (changes nothing): GitHub CLI signed in with write access; `ssh -o BatchMode=yes jared@edith true`;
   Edith's data folder writable; the Keychain item present; the Apple Distribution certificate and the "Pokemon Rivals"
   profile installed; version, build and changelog agree; the build is newer than Edith's live `/app-update/ios.json`;
   the tag `v<version>` and its GitHub release do not exist yet.
2. **Source revision.** From the development copy, it syncs into the `Pokemon-Rivals` clone's `app/`, commits locally and
   builds from `git archive` of **that commit**, so the tag identifies exactly what was built. (Run from the clone's own
   `app/` folder instead, and it uses the clone's HEAD, which must be committed.)
3. `npm ci`, `npm test`, `npm run ios:sync`, then `xcodebuild archive` (project `ios/App/App.xcodeproj`, scheme `App`,
   Release, `generic/platform=iOS`) and `-exportArchive` with `ios/App/export-options.plist`. The archive and the single
   IPA go into `~/Rivals-Releases/<version>-b<build>-<time>/` (override with `RIVALS_RELEASE_ROOT`); the path and SHA-256
   are printed. `scripts/publish-ota.mjs --dry-run` validates the IPA (bundle ID, team, version/build, signature,
   profile name, device count, expiry).
4. **GitHub.** Pushes the commit to `main`, pushes the annotated tag `v<version>`, creates a **draft** release with notes
   from `CHANGELOG.md`, attaches the IPA (an existing asset is verified by SHA-256 instead).
5. **Edith.** Runs `publish-ota.mjs` with `--public-url` and `--dest` (HTTPS checks stay on): uploads, probes the staged
   manifest and IPA over HTTPS with the install code, then makes the build latest. The script then checks that
   `/app-update/ios.json` reports the expected build.
6. **Publishes the GitHub draft** only after Edith checked out.
7. Prints the source commit, release link, version, build, IPA path, SHA-256 and Edith's feed result.

`--dry-run` does steps 1 to 3 (building from a snapshot of the source instead of a commit) and stops. It exits 3 and
lists the prerequisites if a real release would be blocked.

## Disk cleanup

After every 5th successful release, `scripts/prune-releases.sh` removes dry-run folders and the `src/` and `server-src/`
copies of older releases. IPAs, Xcode archives, logs and `release.env` stay. The count is kept in
`~/Rivals-Releases/.releases-since-cleanup`. An older release that stopped part-way can no longer be resumed once its
source is cleared.

## If it stops part-way

The script prints what is already live (tag, draft, asset, Edith) and the exact command to resume, for example:

```
scripts/release-to-edith.sh --release 0.1.11 --resume ~/Rivals-Releases/0.1.11-b117-20261115-101500
```

Resuming never rebuilds: it re-checks the saved IPA's SHA-256 and continues with the same file. Edith already live and
GitHub failed? Resume finishes GitHub with that IPA. A build that is already live on Edith is skipped. To undo an Edith
publish use `node scripts/publish-ota.mjs --rollback --dest "$RIVALS_OTA_DEST"` (see `OTA_INSTALL.md`: phones already on the
new build are not downgraded).

## One-time prerequisites

- **GitHub:** `gh auth login` (account with write access to `xPlaidx/Pokemon-Rivals`).
- **SSH to Edith:** key login for `jared@edith` (tailnet connected).
- **Edith folder permissions:** the publisher writes into the server's data folder
  `/var/lib/pelican/volumes/289a96bc-e0b2-40ed-8aff-cd42ea553aa0/persistent-data`, which belongs to the `pelican` user. If
  `jared` can't write there, grant it once on Edith (needs sudo):
  ```
  ssh -t jared@edith 'sudo setfacl -m u:jared:x /var/lib/pelican/volumes && sudo setfacl -R -m u:jared:rwX,d:u:jared:rwX /var/lib/pelican/volumes/289a96bc-e0b2-40ed-8aff-cd42ea553aa0/persistent-data/releases'
  ```
- **Install code in the login Keychain** (service `Rivals Edith OTA`, account `rivals-ota`). It must equal the server's
  `RIVALS_INSTALL_CODE`. Add it without echoing it:
  ```
  security add-generic-password -s "Rivals Edith OTA" -a rivals-ota -w
  ```
  The script reads it only for the Edith upload and passes it to the publisher through the environment; it is never
  printed, logged, put on a command line, written to a file, or sent to GitHub.
- **Signing:** the Apple Distribution certificate named in `export-options.plist` and the "Pokemon Rivals" Ad Hoc profile
  (friends' devices must be in the profile *before* the build).

## Overrides

`RIVALS_PUBLIC_URL`, `RIVALS_OTA_DEST`, `RIVALS_GH_REPO`, `RIVALS_REPO` (the clone), `RIVALS_RELEASE_ROOT`.

## Refresh the Rivals Roadmap Review artifact (every release)

Every Beta or Main release must refresh the Rivals Roadmap Review artifact, <https://claude.ai/artifact/1VxQQEf4teTePvWZd2gXtV> (id `040af81a-84a2-49ec-8b24-9c07afbd870a`). `release-to-edith.sh` cannot do this: the artifact is published through Claude's Artifact tool, not a shell command. So the Claude release thread does it as the last step, after the release is live:

1. Read the live artifact (`Artifact` action `read`, then `read` with `path: items.json`). Do not rebuild from memory.
2. In `items.json`, add one `To validate` entry per line of the new `CHANGELOG.md` section: `id` `v-<version>-<n>`, `area` `<version>`, `status` `open`, and an `order` lower than the newest existing validate entry so the group sits on top.
3. Move roadmap items the release shipped and built into To validate: set `section` to `validate`, `area` to `<version>`, `status` to `open` (also in Jared's `edits` entry for that id, keeping his note), and `order` into the new group. They become `done` only after Jared validates them on a device. Fix text that is now stale (versions, "waiting on you" details). Compare with `docs/ROADMAP.md`.
4. Update `release.json` (`asOf`, `beta`, `main`, `build`). The page header is built from it.
5. Publish a new version of the same artifact (pass `url`, `index.html`, and `files` for `items.json` and `release.json`) so the link never changes.
6. Jared's statuses and notes live in the artifact database, collection `edits`, and override `items.json` per item id. Never delete or overwrite them. If a shipped item has an edit that says "Do next", ask Jared before changing it, or leave it and say so in the release reply.
7. Say in the release reply what changed in the artifact.

## Tester Beta releases

Deploy the updated update/OTA server first and configure a separate `RIVALS_BETA_CODE`. Invite testers with that code; they enable Beta in Settings > App updates > Update branch. The new settings and routes must ship before testers can use them.

Use a local release checkout on the `beta` Git branch. If it does not exist yet, create it from the desired Main commit before syncing beta changes. Store the beta code in a separate login Keychain item, service **Rivals Edith Beta**, account **rivals-ota**. The existing **Rivals Edith OTA** item remains Main's code. Do not include the code in shell history or repository files.

When explicitly authorized to build/publish:

```sh
scripts/release-to-edith.sh --release 2.0.1 --channel beta
```

Use the intended version, not necessarily the example above. This command pushes only `beta`, creates a GitHub prerelease tagged `v<version>-beta.<build>`, leaves GitHub Latest alone, and publishes the same signed IPA only to Beta's protected OTA feed. The local clone must already be on `beta`; the script does not switch branches or merge work. To resume, include the same `--channel beta` and `--resume <release-folder>`. A Main resume cannot use a Beta release record. Omitting `--channel` keeps all existing Main behavior.

After testing, merge the chosen changes into Main and publish Main explicitly. Use increasing build numbers across both channels. Selecting Main in the app will offer the next newer Main build, preserving the installed save. To promote an existing verified IPA without recompiling, the low-level `publish-ota.mjs` accepts that IPA with `--channel main` (or no channel); keep its bytes unchanged and ensure its build is newer than the current Main listing. GitHub Main publication and source merge remain explicit release steps. See OTA_INSTALL.md for independent storage, access controls and rollback.
