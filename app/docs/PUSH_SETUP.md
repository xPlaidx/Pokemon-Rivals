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
