# Push notifications setup

Friend requests, accepted requests and battle challenges can reach a phone even when Pokémon Rivals is closed.
This needs a one-time setup in your Apple Developer account and on the server. Nothing is sent until it is done.

## 1. Create an APNs key (Apple Developer account)

1. Sign in at developer.apple.com, then **Certificates, Identifiers & Profiles > Keys > +**.
2. Name it (for example "Rivals push"), tick **Apple Push Notifications service (APNs)**, continue, and register.
3. **Download** the `AuthKey_XXXXXXXXXX.p8` file (Apple only lets you download it once) and note the **Key ID**
   (the 10 characters in the file name).
4. Your **Team ID** is `YJPE549SGN`.

## 2. Put the key on the server

Copy the file into the server's data folder (`RIVALS_DATA_DIR`) and name it `.apns-key.p8`. Make it readable only by
the server user (`chmod 600`). Then set these where the server runs and restart it:

```
RIVALS_APNS_KEY_ID=<the Key ID>
RIVALS_APNS_TEAM_ID=YJPE549SGN
RIVALS_APNS_ENV=production
```

Use **`production` for the Ad Hoc IPAs your friends install** (and TestFlight/App Store builds). Use `sandbox` only for
an app run straight from Xcode or a development-signed build. A key works for both; the setting is just which Apple
server the server talks to. A phone only gets pushes from the matching environment, so a mix of builds needs the
matching setting. The topic defaults to `dev.rivals.prototype` (the app's bundle ID).

Check it worked: `GET /api/health` now includes `"push": true`.

## 3. On the phone

Install a build that includes push (Beta 0.1.07 or later). In **Settings > Notifications** turn on **App
Notifications**, allow notifications when iOS asks, and leave **Friend requests & challenges** on. The app registers
the phone with the server; signing out removes it.

## What is sent

- A friend request arrives: "Friend request: <name> wants to be your friend."
- Your request was accepted: "Friend request accepted."
- A friend challenges you to a battle: "Battle challenge: <name> challenged you to a ... battle!"

Tapping a notification opens the Battles tab. Tokens Apple reports as invalid are forgotten automatically.

## New-version pushes and how fast an update shows up

- **Announcements.** The server watches `releases/latest.json` (every 15 seconds). When a newer build becomes latest
  (`scripts/release-to-edith.sh` / `publish-ota.mjs` flips it last), every phone that registered for update pushes gets
  one notification, "Beta 0.1.12 is available", with the first release note. Each build is announced once
  (`<data>/update-announced.json`); the first start only records the current build, so deploying the server never
  announces an old release, and a rollback is never announced. Tapping it opens the app and shows the update prompt.
- **Who gets it.** Trainers signed in to the server with Settings > Alerts > App Notifications on and **New app
  versions** on (default). Guests don't talk to the server, so they aren't registered; they still see the in-app prompt.
- **In the app without a push.** The update check runs a few seconds after launch, whenever the app comes to the front
  (if the last look was over a minute ago) and every 10 minutes while it is open, and at once when an update push
  arrives while the app is open. "View Update" keeps the prompt quiet for an hour; "Later" skips that build.
- **Test it.** Settings > Alerts > **Send a test notification** (signed in, App Notifications on) sends a push to your own
  phones and says what happened ("Push isn't set up on the server yet", "not registered yet", or sent). Leave the app
  to see it: iOS shows no banner while Rivals is open.
- **Needed on Edith (once):** the APNs key `.apns-key.p8` in the data folder, `RIVALS_APNS_KEY_ID`,
  `RIVALS_APNS_TEAM_ID`, and `RIVALS_APNS_ENV=production` (Ad Hoc builds use Apple's production push service), then the
  current server code, then restart. `GET /api/health` shows `"push": true` when it is ready.
