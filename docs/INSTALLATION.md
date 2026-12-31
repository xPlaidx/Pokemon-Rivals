# Installation

**Current release:** Main 5.10.0 and Beta 5.10.1. [Feature and release details](CURRENT_RELEASE.md).

**Current private channels (Dec 30, 2026):** Main 5.6.0 (579), Beta 5.6.9 (597). The shared server is 5.6.9 (596). Ask the project owner for the correct private install link; no installer credentials or signed packages are supplied on this documentation page.

Pokémon Rivals is not on the App Store or TestFlight. Current signed builds are shared through a **private Safari installer**. The project owner can also provide a signed **`.ipa` file** for manual installation. GitHub lists current versions and release notes only; signed installation packages are never attached to public releases.

## Requirements

- iPhone or iPad running **iOS / iPadOS 15 or later**.
- Enough storage for the download and install.
- The owner-provided installer link, install code, and access to its network. A computer is only needed for the manual installation option.
- **Your device registered with the project** (step 1 below). Release IPAs only install on registered devices.

## How the IPA is signed

Release IPAs are exported from Xcode with the project owner's Apple developer team using an **Ad Hoc** provisioning profile (the "Pokemon Rivals" profile). That profile lists the devices that may run the app, so:

1. The IPA installs **only on devices whose UDID is in the profile** when that build was made. A new friend or a new phone means the owner adds the UDID and exports a **fresh IPA**.
2. Because the IPA is already properly signed, you install it **without re-signing**. You do not need to give anyone your Apple ID, and there is **no 7-day refresh**. The profile lasts about a year, after which the owner exports a new build.
3. Ad Hoc profiles hold up to 100 iPhones per year, so there is room for a group of friends.

If you'd rather not register your device, the SideStore and AltStore options below re-sign the IPA with your own Apple ID instead (7-day validity on a free account, refreshed automatically).

## Step 1: Get your device ID (UDID) and send it to the owner

Connect the iPhone by USB, unlock it, and tap **Trust This Computer** if prompted.

- **Mac:** open **Finder**, select the iPhone in the sidebar, and click the device details under its name until **UDID** appears. Right-click the identifier to copy it. ([Apple's device ID guide](https://help.apple.com/xcode/mac/current/en.lproj/dev93ef696c6.html))
- **Windows:** open **Apple Devices**, select the iPhone in the sidebar, and click the model and storage line below its name until **UDID** appears. If you use classic iTunes, select the iPhone, open **Summary**, and click **Serial Number** until it shows UDID. ([Windows UDID guide](https://imazing.com/guides/how-to-find-your-itunes-backup-location#find-the-udid-with-apple-devices-windows))
- Or open <https://get.udid.io> on the device and follow the steps.

**Send your UDID to the project owner privately** (a direct message, not a public post). You'll get a build that includes your phone once the owner has registered it.

### For the project owner: adding a friend's phone

1. In the Apple Developer account, open **Certificates, Identifiers & Profiles → Devices** and register the UDID.
2. Add the device to the **Pokemon Rivals** provisioning profile (edit the profile, tick the new device, save and regenerate it). ([Apple's Ad Hoc profile guide](https://developer.apple.com/help/account/provisioning-profiles/create-an-ad-hoc-provisioning-profile/))
3. Export a **fresh `.ipa`** from Xcode with that profile (method **Ad Hoc**), then publish it to the private installer. An IPA built before a device was added will not install on that device.

## Step 2 (easiest): Install from Safari on your iPhone

Once your device is in the build's profile (Step 1) and the project owner has published the build:

1. Open the install page the owner gave you in **Safari**. Use the private access instructions supplied by the maintainer.
2. Enter the **install code** the owner gave you and tap **Get Rivals**, then **Install Rivals**, then **Install** when iOS asks.
3. If prompted, turn on **Settings → Privacy & Security → Developer Mode**, restart, and confirm.
4. Open **Rivals** from the Home Screen.

**Updating:** Rivals tells you when a newer build is available (**Update available** at launch, or **Settings → App updates → Check for Updates**). Tap **View Update**, then **Install Rivals** again. Install over the existing app; do not delete it first, so your save is kept.

The Sideloadly method below is the fallback if Safari install isn't working.

## Step 2 (alternative): Install from a Mac or Windows PC (Sideloadly)

1. Install **Sideloadly** from <https://sideloadly.io/#download>. On Windows, follow its download page's instructions for the web versions of iTunes and iCloud.
2. Connect and unlock the iPhone, select it in Sideloadly, and drag in the new Rivals `.ipa`.
3. Choose **Advanced Options → Normal Install**, then click **Start**. This keeps the IPA's existing signature, so your friends don't need the owner's Apple credentials and there is no weekly refresh. ([Sideloadly install modes](https://sideloadly.io/changelog))
4. If prompted, enable **Settings → Privacy & Security → Developer Mode** on the iPhone, restart, and confirm. ([Apple's Developer Mode guide](https://developer.apple.com/documentation/xcode/enabling-developer-mode-on-a-device))
5. Open **Rivals** from the Home Screen.

> Do **not** use Sideloadly's default re-signing mode with your own Apple ID for these builds unless you mean to: it replaces the Ad Hoc signature, brings back the 7-day limit on a free account, and **push notifications will not work** because they need the project's own signing.

## Other ways to install

### Xcode (Mac)

If your device is registered to the build's team, Xcode can install an IPA directly: connect the device, choose **Window → Devices and Simulators**, select it, and drag the `.ipa` into **Installed Apps** (or click **+**).

### Apple Configurator (Mac)

For registered devices: open **Apple Configurator**, select the device, choose **Add → Apps → Choose from my Mac**, and pick the `.ipa`.

### SideStore or AltStore (re-sign on your phone, no registration needed)

These apps re-sign the IPA with **your own Apple ID** and keep it refreshed. They are third-party tools; follow their own setup guides. Push notifications (friend requests and challenges while the app is closed) do not work with this method.

1. Install **SideStore** (<https://sidestore.io>) or **AltStore** (<https://altstore.io>) and sign in with your Apple ID.
2. Ask the project owner for an appropriate `.ipa` and save it to Files.
3. In SideStore/AltStore, open **My Apps**, tap **+**, and choose the IPA.
4. On first launch iOS may ask you to trust the developer: **Settings → General → VPN & Device Management**, then tap your Apple ID and **Trust**.

## Turn on Developer Mode (iOS 16 and later)

Apps installed outside the App Store need Developer Mode:

1. **Settings → Privacy & Security → Developer Mode** → on.
2. Restart when asked, then confirm **Turn On** after the restart.

The option appears once you have attempted a sideload or connected the device to a Mac with Xcode.

## Updating

Open **Settings → App updates → Check for Updates**. To update manually:

1. Get the newer signed IPA from the project owner.
2. Install it **over the existing app** with the same method (Sideloadly, Normal Install). **Do not delete the app first**: deleting removes your on-device save. Installing over it keeps your progress.
3. After an update, the app shows a **What's Changed** popup.

The app also checks for new builds when you open it and every 10 minutes while it is open. When one is published you see **Update available** (and a notification if **Settings → Notifications → New app versions** is on). Tap it to open the install page the project owner set up, enter the install code they gave you, and install over the existing app.

Your version is shown at the bottom of **Settings** (for example, Main 5.6.0 or Beta 5.6.9).

## Protect your save

Before updating, deleting the app or changing phones, turn on a backup folder:

1. **Settings → Backup → Choose folder** and pick a place in **Files** (for example iCloud Drive).
2. Tap **Back up now** to save a backup immediately.

To restore on a new install: **Settings → Backup → Restore**, choose a backup (or **Import a backup file**), and confirm.

## Troubleshooting

| Problem | What to try |
| --- | --- |
| "Unable to install" or "integrity could not be verified" | Your phone isn't in this build's profile. Send the owner your UDID (Step 1) and install the fresh IPA they send, or use SideStore/AltStore to re-sign it. A build made before you were added will not install. |
| The app opens, then stops opening after about a week | You re-signed it with a free Apple ID (7-day limit). Refresh it in SideStore/AltStore, or install the Ad Hoc IPA with Normal Install instead. |
| Installing again fails after the owner added you | You have an old IPA. Request the newest signed build from the maintainer or private installer. |
| No notification when someone sends a friend request | Push needs the Ad Hoc IPA installed with **Normal Install**, **Settings → Notifications** on, iOS notifications allowed for Rivals, and the game server set up for push (see [Development](DEVELOPMENT.md)). |
| "Untrusted Developer" | **Settings → General → VPN & Device Management → your Apple ID → Trust**. |
| "Developer Mode required" | Turn it on (see above) and restart. |
| Installed over the old version but progress is gone | The app was deleted before reinstalling. Restore from a backup in **Settings → Backup**. |
| Black screen for a moment at launch | The opening animation. It plays for a few seconds on a cold start. |
| Sound doesn't play | Turn up the volume and check **Settings → Sound** (Battle audio and Interface sounds). The iPhone's silent switch may mute sound. |
| Something looks wrong or breaks | Use **Settings → Help → Feedback** (it can attach screenshots) or [open an issue](https://github.com/xPlaidx/Pokemon-Rivals/issues/new/choose) with your build number and iOS version. |

## Uninstalling

Press and hold the app icon and choose **Remove App**. This deletes your local save, so make a backup first.
