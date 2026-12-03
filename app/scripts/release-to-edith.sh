#!/bin/bash
# One command, run on the Mac that signs the builds: build and sign ONE Ad Hoc IPA, then publish that same file to
# GitHub Releases and to Edith (the game server). See docs/RELEASING.md.
#
#   scripts/release-to-edith.sh --dry-run                    # everything local, nothing published
#   scripts/release-to-edith.sh --release 0.1.11             # Main release
#   scripts/release-to-edith.sh --release 1.0.17 --channel beta # Beta branch + prerelease + Beta OTA feed
#   scripts/release-to-edith.sh --release 0.1.11 --resume DIR  # finish a release that stopped part-way (same IPA)
#
# A real release needs --release <version> and the version must match MARKETING_VERSION. Without it (or --dry-run)
# the script refuses to run, so it can never publish by accident.
#
# Order: preflight -> source commit -> build from that exact commit -> validate IPA -> push + tag + draft GitHub release
# with the IPA -> publish to Edith (staged, probed over https, then made latest) -> check Edith's feed -> publish the
# GitHub release. Nothing is built or published by ordinary Xcode/Simulator builds; only this script does it.
#
# Secrets: the install code is read from the login Keychain only for the Edith upload and handed to the publisher through
# the environment. It is never printed, logged, put on a command line, or written to a file.
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
APP_DIR="$(cd "$HERE/.." && pwd)"

BASE_URL="${RIVALS_PUBLIC_URL:-https://edith.tailfa5a02.ts.net:10000}"
DEST="${RIVALS_OTA_DEST:-jared@edith:/var/lib/pelican/volumes/289a96bc-e0b2-40ed-8aff-cd42ea553aa0/persistent-data}"
SSH_HOST="${DEST%%:*}"
DEST_PATH="${DEST#*:}"
GH_REPO="${RIVALS_GH_REPO:-xPlaidx/Pokemon-Rivals}"
DEFAULT_CLONE="$HOME/Documents/AI Agents/AgentOS/App Development/Pokemon Rivals - Emerald Decomp/github-page"
BUNDLE_ID="dev.rivals.prototype"
TEAM_ID="YJPE549SGN"
PROFILE_NAME="Pokemon Rivals"
KC_SERVICE="Rivals Edith OTA"
KC_ACCOUNT="rivals-ota"
RELEASE_ROOT="${RIVALS_RELEASE_ROOT:-$HOME/Rivals-Releases}"

DRY=0
WANT=""
RESUME=""
CHANNEL="main"
while [ $# -gt 0 ]; do
  case "$1" in
    --dry-run) DRY=1 ;;
    --channel) CHANNEL="${2:-}"; shift ;;
    --release) WANT="${2:-}"; shift ;;
    --resume) RESUME="${2:-}"; shift ;;
    -h|--help) sed -n 2,13p "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Unknown option: $1 (try --help)" >&2; exit 2 ;;
  esac
  shift
done
case "$CHANNEL" in main|beta) ;; *) echo "--channel must be main or beta" >&2; exit 2 ;; esac
[ "$CHANNEL" = main ] || KC_SERVICE="Rivals Edith Beta"
REQUESTED_CHANNEL="$CHANNEL"
FEED_PATH="/app-update/ios.json"
[ "$CHANNEL" = main ] || FEED_PATH="/app-update/beta/ios.json"
if [ "$DRY" = 0 ] && [ -z "$WANT" ]; then
  echo "Refusing to run: give --dry-run, or --release <version> to publish that exact version." >&2
  exit 2
fi
if [ "$DRY" = 1 ] && [ -n "$RESUME" ]; then echo "--resume is for real releases, not --dry-run." >&2; exit 2; fi

# ---------- small helpers ----------
BLOCKERS=()
say() { printf '\n==> %s\n' "$*"; }
note() { printf '    %s\n' "$*"; }
warn() { printf '    warning: %s\n' "$*"; }
block() { BLOCKERS+=("$*"); printf '    NOT READY: %s\n' "$1"; }
die() { printf '\nstopped: %s\n' "$*" >&2; exit 1; }
need() { command -v "$1" >/dev/null 2>&1 || block "Missing tool: $1"; }
jget() { node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const v=JSON.parse(s)[process.argv[1]];console.log(v===undefined?"":v)}catch{console.log("")}})' "$1"; }
# Beta feed authentication stays in process memory; no code/token is printed or put in arguments.
get_feed() {
  local feed_code=""
  if [ "$CHANNEL" = beta ]; then
    feed_code="$(security find-generic-password -s "$KC_SERVICE" -a "$KC_ACCOUNT" -w 2>/dev/null)" || return 1
  fi
  RIVALS_FEED_CODE="$feed_code" node --input-type=module -e '
    const [base,channel,path] = process.argv.slice(1);
    try {
      let headers = {};
      if (channel === "beta") {
        const auth = await fetch(`${base}/app-update/beta/access`, {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code:process.env.RIVALS_FEED_CODE}),signal:AbortSignal.timeout(15000)});
        if (!auth.ok) process.exit(1);
        headers.Authorization = `Bearer ${(await auth.json()).token}`;
      }
      const r = await fetch(base+path,{headers,signal:AbortSignal.timeout(15000)});
      if (!r.ok) process.exit(1);
      process.stdout.write(await r.text());
    } catch { process.exit(1); }
  ' "$BASE_URL" "$CHANNEL" "$FEED_PATH"
}


# Live-state bookkeeping, so a failure can say exactly what is already out there.
ST_COMMIT=""; ST_TAG="no"; ST_DRAFT="no"; ST_ASSET="no"; ST_EDITH="no"; ST_GITHUB="no"
REL=""; VERSION=""; BUILD=""; LABEL=""; IPA=""; SHA=""; COMMIT=""
on_exit() {
  local rc=$?
  if [ "$rc" -ne 0 ] && [ "$DRY" = 0 ] && [ -n "$COMMIT" ] && [ -n "$REL" ] && [ -f "$REL/release.env" ]; then
    printf '\n---- Release stopped (exit %s). What is live right now ----\n' "$rc" >&2
    printf '  source commit %s pushed + tag v%s: %s\n' "${COMMIT:0:9}" "$VERSION" "$ST_TAG" >&2
    printf '  GitHub draft release: %s, IPA attached: %s, published: %s\n' "$ST_DRAFT" "$ST_ASSET" "$ST_GITHUB" >&2
    printf '  Edith (build %s live): %s\n' "$BUILD" "$ST_EDITH" >&2
    printf '  Resume with the same IPA (nothing is rebuilt):\n    %q --release %s --resume %q\n' "$HERE/release-to-edith.sh" "$VERSION" "$REL" >&2
  fi
}
trap on_exit EXIT

# ---------- where the source and the repository are ----------
TOP="$(git -C "$APP_DIR" rev-parse --show-toplevel 2>/dev/null || true)"
if [ -n "$TOP" ] && [ "$TOP/app" = "$APP_DIR" ]; then
  MODE="repo"; REPO="$TOP"            # run from the repository's own app/ folder
else
  MODE="dev"; REPO="${RIVALS_REPO:-$DEFAULT_CLONE}"  # run from the development copy; it is synced into the clone
fi

# ---------- versions (from the source being released) ----------
pbx="$APP_DIR/ios/App/App.xcodeproj/project.pbxproj"
vals() { grep -o "$1 = [^;]*" "$pbx" | sed "s/$1 = //" | sort -u; }
MV="$(vals MARKETING_VERSION)"; CV="$(vals CURRENT_PROJECT_VERSION)"
[ "$(printf '%s\n' "$MV" | wc -l)" -eq 1 ] || die "MARKETING_VERSION differs between build configurations: $MV"
[ "$(printf '%s\n' "$CV" | wc -l)" -eq 1 ] || die "CURRENT_PROJECT_VERSION differs between build configurations: $CV"
VERSION="$MV"; BUILD="$CV"
LABEL="$(cd "$APP_DIR" && node --input-type=module -e "import {displayVersion} from './shared/ota.js'; console.log(displayVersion(process.argv[1]))" "$VERSION")"
if [ -n "$WANT" ] && [ "$WANT" != "$VERSION" ]; then
  die "You asked for $WANT but the source is at $VERSION (MARKETING_VERSION). Fix the version first."
fi

# ---------- resume state ----------
if [ -n "$RESUME" ]; then
  [ -f "$RESUME/release.env" ] || die "No release.env in $RESUME"
  # shellcheck disable=SC1091
  . "$RESUME/release.env"
  [ "${RELEASE_CHANNEL:-main}" = "$REQUESTED_CHANNEL" ] || die "Resume channel differs. Use --channel ${RELEASE_CHANNEL:-main}."
  REL="$RESUME"
  [ "$VERSION" = "$WANT" ] || die "That release folder is for $VERSION, not $WANT."
  [ -f "$IPA" ] || die "The saved IPA is missing: $IPA"
  [ "$(shasum -a 256 "$IPA" | cut -d' ' -f1)" = "$SHA" ] || die "The saved IPA no longer matches its recorded SHA-256."
fi

echo "Pokémon Rivals release: $LABEL (version $VERSION, build $BUILD)  [$([ "$DRY" = 1 ] && echo DRY RUN || echo REAL RELEASE)$([ -n "$RESUME" ] && echo ", resuming")]"
echo "Source: $APP_DIR ($MODE mode) -> repository $REPO ($GH_REPO)"
echo "Edith:  $BASE_URL   dest $DEST"

# ================= 1. Preflight =================
say "1. Preflight"
for t in node npm npx git gh xcodebuild rsync ssh curl security plutil unzip shasum awk; do need "$t"; done

# GitHub
if gh auth status >/dev/null 2>&1; then
  perm="$(gh repo view "$GH_REPO" --json viewerPermission --jq .viewerPermission 2>/dev/null || true)"
  case "$perm" in ADMIN|MAINTAIN|WRITE) note "GitHub: signed in, $perm access to $GH_REPO" ;;
    *) block "GitHub CLI has no write access to $GH_REPO (got '${perm:-none}'). Run: gh auth login" ;; esac
else
  block "GitHub CLI is not signed in. Run: gh auth login"
fi

# Edith over SSH, and the folder the publisher writes into
if ssh -o BatchMode=yes -o ConnectTimeout=10 "$SSH_HOST" true 2>/dev/null; then
  note "Edith SSH: key login works ($SSH_HOST)"
  if ssh -o BatchMode=yes "$SSH_HOST" "if [ -d '$DEST_PATH/releases' ]; then test -w '$DEST_PATH/releases'; else test -w '$DEST_PATH'; fi" 2>/dev/null; then
    note "Edith data folder is writable by $SSH_HOST"
  else
    block "$SSH_HOST cannot write to $DEST_PATH (it is owned by another user). On Edith run, once:
        ssh -t $SSH_HOST 'sudo setfacl -m u:${SSH_HOST%%@*}:x \"$(dirname "$DEST_PATH")\" && sudo setfacl -R -m u:${SSH_HOST%%@*}:rwX,d:u:${SSH_HOST%%@*}:rwX \"$DEST_PATH/releases\"'
      then re-run. (Or point RIVALS_OTA_DEST at a folder $SSH_HOST can write that the server also reads.)"
  fi
else
  block "SSH to $SSH_HOST failed in batch mode. Check 'ssh -o BatchMode=yes $SSH_HOST true' (key login, tailnet connected)."
fi

# Install code is only checked for presence here; its value is read later, only for the Edith upload.
if security find-generic-password -s "$KC_SERVICE" -a "$KC_ACCOUNT" >/dev/null 2>&1; then
  note "Keychain: install code item present ($KC_SERVICE / $KC_ACCOUNT)"
else
  block "Keychain item \"$KC_SERVICE\" (account $KC_ACCOUNT) is missing. Add it (it prompts for the code, nothing is echoed):
        security add-generic-password -s \"$KC_SERVICE\" -a $KC_ACCOUNT -w
      The code is the server's RIVALS_INSTALL_CODE (or the .install-code file in its data folder)."
fi

# Signing: the Apple Distribution certificate named in export-options.plist, and the Ad Hoc profile
cert="$(plutil -extract signingCertificate raw -o - "$APP_DIR/ios/App/export-options.plist" 2>/dev/null || true)"
if [ -n "$cert" ] && security find-identity -v -p codesigning | grep -q "$cert"; then note "Signing certificate $cert is in the keychain"
else block "The signing certificate ${cert:-from export-options.plist} is not in your keychain (Keychain Access > My Certificates)."; fi
found=""
for d in "$HOME/Library/MobileDevice/Provisioning Profiles" "$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"; do
  for f in "$d"/*.mobileprovision; do
    [ -f "$f" ] || continue
    n="$(security cms -D -i "$f" 2>/dev/null | plutil -extract Name raw -o - - 2>/dev/null || true)"
    [ "$n" = "$PROFILE_NAME" ] && found="$f"
  done
done
if [ -n "$found" ]; then note "Provisioning profile \"$PROFILE_NAME\" is installed"; else block "The \"$PROFILE_NAME\" Ad Hoc profile is not installed. Double-click the .mobileprovision from the Apple Developer portal."; fi
# Widgets: included only when the app's profile carries the app group and the widgets have their own profile.
app_group=""; widget_profile=""
for d in "$HOME/Library/MobileDevice/Provisioning Profiles" "$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"; do
  for f in "$d"/*.mobileprovision; do
    [ -f "$f" ] || continue
    plist="$(security cms -D -i "$f" 2>/dev/null || true)"
    n="$(printf '%s' "$plist" | plutil -extract Name raw -o - - 2>/dev/null || true)"
    case "$plist" in *group.dev.rivals.prototype*) ;; *) continue ;; esac
    [ "$n" = "$PROFILE_NAME" ] && app_group=1
    [ "$n" = "$PROFILE_NAME Widgets" ] && widget_profile=1
  done
done
WIDGETS=off
if [ -n "$app_group" ] && [ -n "$widget_profile" ]; then WIDGETS=on; note "Widgets will be included"
else warn "Widgets are left out of this build: install the updated \"$PROFILE_NAME\" and new \"$PROFILE_NAME Widgets\" profiles (docs/WIDGETS.md)."; fi

# Version agreement
if grep -q "version: \"$VERSION\"" "$APP_DIR/src/changelog.js"; then note "src/changelog.js has an entry for $VERSION"
else block "src/changelog.js has no entry for version $VERSION."; fi
CLOG_ROOT="$REPO"
NOTES_TMP="$(mktemp -t rivals-notes)"
awk -v h="## $LABEL " 'index($0,h)==1{f=1;next} /^## /{f=0} f' "$CLOG_ROOT/CHANGELOG.md" | sed -e '/./,$!d' > "$NOTES_TMP" 2>/dev/null || true
if [ -s "$NOTES_TMP" ]; then note "CHANGELOG.md has a \"$LABEL\" section ($(grep -c '^- ' "$NOTES_TMP") items) for the release notes"
else block "$CLOG_ROOT/CHANGELOG.md has no \"## $LABEL\" section (the GitHub release notes come from it)."; fi

# Build number must beat what Edith serves now
feed="$(get_feed 2>/dev/null || true)"
LIVE="$(printf '%s' "$feed" | jget build)"
if [ -z "$LIVE" ]; then warn "Edith's /app-update/ios.json did not answer; can't compare build numbers (the publisher still refuses a non-newer build)."
elif [ "$BUILD" -gt "$LIVE" ]; then note "Build $BUILD is newer than Edith's live build $LIVE"
elif [ -n "$RESUME" ] && [ "$BUILD" = "$LIVE" ]; then note "Edith already serves build $BUILD (resuming)"
else block "Build $BUILD is not newer than Edith's live build $LIVE. Bump CURRENT_PROJECT_VERSION."; fi

# GitHub tag/release must not already exist (unless resuming)
TAG="v$VERSION"
[ "$CHANNEL" = main ] || TAG="v$VERSION-beta.$BUILD"
rtag="$(git -C "$REPO" ls-remote --tags origin "refs/tags/$TAG" 2>/dev/null | awk '{print $1}' | head -1 || true)"
rel_state="$(gh release view "$TAG" --repo "$GH_REPO" --json isDraft --jq 'if .isDraft then "draft" else "published" end' 2>/dev/null || true)"
if [ -z "$RESUME" ]; then
  [ -z "$rtag" ] || block "Tag $TAG already exists on GitHub ($rtag). Pick a new version, or resume with --resume if this release stopped part-way."
  [ -z "$rel_state" ] || block "A GitHub release for $TAG already exists ($rel_state)."
  [ -n "$rtag" ] || [ -n "$rel_state" ] || note "Tag and release $TAG do not exist yet"
fi

# Repository state
if [ -d "$REPO/.git" ]; then
  if [ "$DRY" = 0 ] && [ -z "$RESUME" ]; then
    br="$(git -C "$REPO" symbolic-ref --short HEAD 2>/dev/null || echo detached)"
    [ "$br" = "$CHANNEL" ] || block "The repository clone is on '$br', not $CHANNEL. Switch to the intended release branch first."
    git -C "$REPO" fetch -q origin 2>/dev/null || warn "could not fetch origin"
    if git -C "$REPO" rev-parse -q --verify origin/"$CHANNEL" >/dev/null 2>&1 && ! git -C "$REPO" merge-base --is-ancestor origin/"$CHANNEL" HEAD 2>/dev/null; then
      block "The local repository is behind origin/$CHANNEL. Pull first."
    fi
    if [ "$MODE" = "repo" ] && [ -n "$(git -C "$REPO" status --porcelain)" ]; then block "The repository has uncommitted changes. Commit them first."; fi
  fi
else
  block "$REPO is not a git clone of $GH_REPO (set RIVALS_REPO)."
fi

if [ "${#BLOCKERS[@]}" -gt 0 ] && [ "$DRY" = 0 ]; then
  printf '\nNot ready to release. Fix these and run again:\n' >&2
  for b in "${BLOCKERS[@]}"; do printf ' - %s\n' "$b" >&2; done
  exit 1
fi

# ================= 2. Source and build =================
if [ -z "$RESUME" ]; then
  STAMP="$(date +%Y%m%d-%H%M%S)"
  REL="$RELEASE_ROOT/$VERSION-b$BUILD-$STAMP$([ "$DRY" = 1 ] && echo -dryrun || true)"
  mkdir -p "$REL/src"
  SRC_OUT="$REL/src"

  say "2. Source revision"
  if [ "$DRY" = 1 ]; then
    # Same files the release commit would hold, without touching the repository.
    mkdir -p "$SRC_OUT/app"
    rsync -a --exclude-from="$APP_DIR/scripts/sync-excludes.txt" "$APP_DIR/" "$SRC_OUT/app/"
    if [ "$MODE" = "dev" ] && [ -d "$REPO/app" ]; then
      n="$(rsync -ani --delete --exclude-from="$APP_DIR/scripts/sync-excludes.txt" "$APP_DIR/" "$REPO/app/" | grep -c '^[<>c*]' || true)"
      note "Dry run: the development copy differs from the repository's app/ in $n path(s); a real release would commit them first."
    fi
    note "Dry run: building a snapshot of the source (no commit, no tag)."
  else
    if [ "$MODE" = "dev" ]; then
      "$HERE/sync-to-github.sh" "$REPO" >/dev/null
      git -C "$REPO" add -A
      if git -C "$REPO" diff --cached --quiet; then note "Repository already holds this source."
      else
        git -C "$REPO" commit -q -m "Source and docs for $LABEL

Co-Authored-By: Codex <noreply@openai.com>"
        note "Committed the release source locally (not pushed yet)."
      fi
    fi
    COMMIT="$(git -C "$REPO" rev-parse HEAD)"
    note "Release commit: $COMMIT"
    git -C "$REPO" archive "$COMMIT" app | tar -x -C "$SRC_OUT"
    note "Building from a clean export of exactly that commit."
  fi
  BUILD_APP="$SRC_OUT/app"
  # The build input must agree with what we checked in preflight.
  [ "$(grep -o 'CURRENT_PROJECT_VERSION = [^;]*' "$BUILD_APP/ios/App/App.xcodeproj/project.pbxproj" | sort -u)" = "CURRENT_PROJECT_VERSION = $BUILD" ] || die "The exported source's build number differs from $BUILD."

  say "3. Install, test, sync web into the iOS project"
  (cd "$BUILD_APP" && npm ci --no-audit --no-fund >"$REL/npm-ci.log" 2>&1) || { tail -20 "$REL/npm-ci.log" >&2; die "npm ci failed (log: $REL/npm-ci.log)"; }
  note "npm ci ok"
  (cd "$BUILD_APP" && npm test --silent >"$REL/tests.log" 2>&1) || { tail -30 "$REL/tests.log" >&2; die "Tests failed (log: $REL/tests.log)"; }
  note "$(grep -E '^ℹ (pass|fail)' "$REL/tests.log" | tr '\n' ' ')"
  (cd "$BUILD_APP" && npm run ios:sync >"$REL/ios-sync.log" 2>&1) || { tail -20 "$REL/ios-sync.log" >&2; die "npm run ios:sync failed (log: $REL/ios-sync.log)"; }
  sleep 2
  if diff -rq "$BUILD_APP/dist" "$BUILD_APP/ios/App/App/public" | grep -v 'DS_Store\|cordova'; then die "The iOS web bundle does not match dist after sync."; fi
  note "dist matches ios/App/App/public"
  (cd "$BUILD_APP" && node scripts/widgets-release.mjs "$BUILD_APP" "$WIDGETS") || die "Could not prepare the widgets setting."
  note "Widgets: $WIDGETS"

  say "4. Archive and export (Ad Hoc, signed on this Mac)"
  ARCHIVE="$REL/Rivals-$VERSION.xcarchive"
  (cd "$BUILD_APP/ios/App" && xcodebuild -project App.xcodeproj -scheme App -configuration Release \
    -destination generic/platform=iOS -archivePath "$ARCHIVE" -allowProvisioningUpdates DEVELOPMENT_TEAM="$TEAM_ID" archive >"$REL/archive.log" 2>&1) \
    || { tail -30 "$REL/archive.log" >&2; die "Archive failed (log: $REL/archive.log)"; }
  note "Archive: $ARCHIVE"
  (cd "$BUILD_APP/ios/App" && xcodebuild -exportArchive -archivePath "$ARCHIVE" -exportOptionsPlist export-options.plist \
    -exportPath "$REL/export" -allowProvisioningUpdates >"$REL/export.log" 2>&1) \
    || { tail -30 "$REL/export.log" >&2; die "Export failed (log: $REL/export.log)"; }
  n_ipa="$(find "$REL/export" -maxdepth 1 -name '*.ipa' | wc -l | tr -d ' ')"
  [ "$n_ipa" = 1 ] || die "Expected exactly one exported IPA, found $n_ipa in $REL/export"
  IPA="$REL/Rivals-$(printf '%s' "$LABEL" | tr ' ' '-').ipa"
  mv "$(find "$REL/export" -maxdepth 1 -name '*.ipa')" "$IPA"
  SHA="$(shasum -a 256 "$IPA" | cut -d' ' -f1)"

  say "5. Validate the IPA (publisher dry run)"
  (cd "$BUILD_APP" && node scripts/publish-ota.mjs "$IPA" --public-url "$BASE_URL" --dest "$DEST" --channel "$CHANNEL" --dry-run) || die "The IPA did not validate."
  {
    printf 'RELEASE_CHANNEL=%q\n' "$CHANNEL"
    printf 'VERSION=%q\nBUILD=%q\nLABEL=%q\nCOMMIT=%q\nIPA=%q\nSHA=%q\nBUILD_APP=%q\n' "$VERSION" "$BUILD" "$LABEL" "$COMMIT" "$IPA" "$SHA" "$BUILD_APP"
  } > "$REL/release.env"
  note "IPA: $IPA"
  note "SHA-256: $SHA"
  note "Release folder: $REL"
else
  say "2-5. Resuming: reusing the IPA and source recorded in $REL"
  note "IPA: $IPA"; note "SHA-256: $SHA"; note "Commit: $COMMIT"
  [ -d "$BUILD_APP" ] || die "The saved build source $BUILD_APP is gone; the Edith step needs scripts/publish-ota.mjs from it."
fi

if [ "$DRY" = 1 ]; then
  say "Dry run complete. Nothing was pushed, tagged, uploaded or published."
  echo "  Would release : $LABEL ($TAG), build $BUILD, over Edith's live build ${LIVE:-unknown}"
  echo "  IPA           : $IPA"
  echo "  SHA-256       : $SHA"
  echo "  Release folder: $REL"
  echo "  A real release would then: push the source commit + tag $TAG, create a draft GitHub release with this IPA,"
  echo "  publish the same IPA to Edith (stage, probe over https, make latest), check the feed, then publish the release."
  if [ "${#BLOCKERS[@]}" -gt 0 ]; then
    printf '\nNOT READY for a real release. Prerequisites to complete:\n'
    for b in "${BLOCKERS[@]}"; do printf ' - %s\n' "$b"; done
    exit 3
  fi
  exit 0
fi

# ================= 6. GitHub: push, tag, draft release, IPA =================
say "6. GitHub: push the source, tag $TAG, draft release with the IPA"
if [ -n "$rtag" ]; then
  [ "$rtag" = "$COMMIT" ] || [ "$(git -C "$REPO" rev-parse "$TAG^{commit}" 2>/dev/null || true)" = "$COMMIT" ] || \
    [ "$(git -C "$REPO" ls-remote --tags origin "refs/tags/$TAG^{}" | awk '{print $1}')" = "$COMMIT" ] || die "Tag $TAG exists but does not point at $COMMIT."
  ST_TAG="yes"; note "Tag $TAG already points at $COMMIT"
else
  git -C "$REPO" push -q origin "$COMMIT:refs/heads/$CHANNEL" || die "Could not push the source commit to $CHANNEL."
  git -C "$REPO" tag -a "$TAG" "$COMMIT" -m "$LABEL" 2>/dev/null || true
  [ "$(git -C "$REPO" rev-parse "$TAG^{commit}")" = "$COMMIT" ] || die "Local tag $TAG does not point at $COMMIT (delete the stray local tag and resume)."
  git -C "$REPO" push -q origin "refs/tags/$TAG" || die "Could not push tag $TAG."
  ST_TAG="yes"; note "Pushed $COMMIT and tag $TAG"
fi
if [ -n "$rel_state" ]; then
  ST_DRAFT="yes"; note "GitHub release $TAG already exists ($rel_state)"
else
  GH_CHANNEL_ARGS=()
  [ "$CHANNEL" = main ] || GH_CHANNEL_ARGS=(--prerelease --latest=false)
  gh release create "$TAG" --repo "$GH_REPO" --draft --verify-tag --title "$LABEL" --notes-file "$NOTES_TMP" ${GH_CHANNEL_ARGS[@]+"${GH_CHANNEL_ARGS[@]}"} >/dev/null
  ST_DRAFT="yes"; note "Created the draft release $TAG"
fi
ASSET="$(basename "$IPA")"
have_size="$(gh release view "$TAG" --repo "$GH_REPO" --json assets --jq ".assets[]|select(.name==\"$ASSET\")|.size" 2>/dev/null || true)"
if [ -n "$have_size" ]; then
  tmpd="$(mktemp -d)"; gh release download "$TAG" --repo "$GH_REPO" --pattern "$ASSET" --dir "$tmpd" >/dev/null
  [ "$(shasum -a 256 "$tmpd/$ASSET" | cut -d' ' -f1)" = "$SHA" ] || die "The $ASSET already on the release differs from this IPA. Delete that asset on GitHub (or use a new version) and resume."
  rm -rf "$tmpd"; note "The IPA already on the release matches (SHA-256 verified)"
else
  gh release upload "$TAG" "$IPA" --repo "$GH_REPO" >/dev/null
  have_size="$(gh release view "$TAG" --repo "$GH_REPO" --json assets --jq ".assets[]|select(.name==\"$ASSET\")|.size")"
  [ "$have_size" = "$(stat -f %z "$IPA")" ] || die "The uploaded asset's size ($have_size) does not match the IPA."
  note "Attached $ASSET to the draft release (size verified)"
fi
ST_ASSET="yes"

# ================= 7. Edith =================
say "7. Edith: publish the same IPA"
now_live="$(get_feed 2>/dev/null | jget build || true)"
if [ "$now_live" = "$BUILD" ]; then
  ST_EDITH="yes"; note "Edith already serves build $BUILD; skipping the upload."
else
  code="$(security find-generic-password -s "$KC_SERVICE" -a "$KC_ACCOUNT" -w 2>/dev/null)" || die "Could not read the install code from the Keychain."
  if (cd "$BUILD_APP" && RIVALS_INSTALL_CODE="$code" node scripts/publish-ota.mjs "$IPA" --public-url "$BASE_URL" --dest "$DEST" --channel "$CHANNEL"); then :; else
    unset code; die "Publishing to Edith failed."
  fi
  unset code
fi
for i in 1 2 3 4 5; do
  got="$(get_feed 2>/dev/null | jget build || true)"
  [ "$got" = "$BUILD" ] && break; sleep 2
done
[ "$got" = "$BUILD" ] || die "Edith's feed reports build '${got:-nothing}', expected $BUILD."
ST_EDITH="yes"
feed="$(get_feed)"
note "Edith feed: $(printf '%s' "$feed" | jget displayVersion) (build $(printf '%s' "$feed" | jget build)) at $(printf '%s' "$feed" | jget url)"

# ================= 8. Publish the GitHub release =================
say "8. Publish the GitHub release"
GH_CHANNEL_ARGS=()
[ "$CHANNEL" = main ] || GH_CHANNEL_ARGS=(--prerelease --latest=false)
gh release edit "$TAG" --repo "$GH_REPO" --draft=false ${GH_CHANNEL_ARGS[@]+"${GH_CHANNEL_ARGS[@]}"} >/dev/null
ST_GITHUB="yes"
URL="$(gh release view "$TAG" --repo "$GH_REPO" --json url --jq .url)"

say "Released $LABEL"
echo "  Source commit : $COMMIT"
echo "  GitHub release: $URL"
echo "  Version/build : $VERSION / $BUILD"
echo "  IPA           : $IPA"
echo "  SHA-256       : $SHA"
echo "  Edith feed    : $(printf '%s' "$feed" | jget displayVersion), build $(printf '%s' "$feed" | jget build)"
rm -f "$NOTES_TMP"

# Every 5th release, clear old release files. A cleanup problem never fails a finished release.
"$HERE/prune-releases.sh" "$REL" || warn "Old release files were not cleared."
