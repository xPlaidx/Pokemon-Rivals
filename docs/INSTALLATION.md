# Installation

Pokémon Rivals is not on the App Store or TestFlight. It is distributed as an **`.ipa` file** attached to each [release](https://github.com/xPlaidx/Pokemon-Rivals/releases), and installed ("sideloaded") on your own device.

## Requirements

- iPhone or iPad running **iOS / iPadOS 15 or later**.
- About **100 MB** of free space (the download is about 33 MB).
- A Mac or Windows PC for installing, unless you use SideStore.
- Access to this private repository (ask the project owner to invite you).

## Before you start: how the IPA is signed

Release IPAs are signed with the project owner's Apple developer team using a **development** provisioning profile. That has two consequences:

1. The app installs directly **only on devices that were registered** to that profile when the build was made.
2. For any other device, the IPA has to be **re-signed with your own Apple ID**. The tools below do this for you.

Re-signing with a **free** Apple ID gives apps a **7-day** validity, after which they stop opening until you refresh them. A paid Apple Developer account gives a year. Your saved progress stays on the device when you reinstall or refresh over the existing app (see [Updating](#updating)).

If you'd rather not re-sign, send the project owner your **device ID (UDID)** (see [Find your device ID](#find-your-device-id)) so your device can be added. You'll then get an IPA built for it.

## Option A: SideStore or AltStore (re-sign on your phone)

These apps keep a re-signed copy refreshed automatically. They are third-party tools; follow their own setup guides.

1. Install **SideStore** (<https://sidestore.io>) or **AltStore** (<https://altstore.io>) and sign in with your Apple ID.
2. Download the `.ipa` from the release to your iPhone (Safari → Files).
3. In SideStore/AltStore, open **My Apps**, tap **+**, and choose the IPA.
4. When it finishes, open **Rivals** from your Home Screen.
5. On first launch iOS may ask you to trust the developer: **Settings → General → VPN & Device Management**, then tap your Apple ID and **Trust**.

## Option B: Sideloadly (from a Mac or PC)

1. Install **Sideloadly** (<https://sideloadly.io>) on your computer.
2. Connect your iPhone or iPad with a cable and trust the computer.
3. Drag the `.ipa` into Sideloadly, enter your Apple ID, and click **Start**.
4. Trust the developer profile on the device as in step 5 above.

## Option C: Xcode (Mac)

If your device is already registered to the build's team, or you have the project, Xcode can install an IPA directly:

1. Connect the device. In Xcode choose **Window → Devices and Simulators**.
2. Select your device and drag the `.ipa` into **Installed Apps** (or click **+**).

## Option D: Apple Configurator (Mac)

For registered devices: open **Apple Configurator**, select the device, choose **Add → Apps → Choose from my Mac**, and pick the `.ipa`.

## Turn on Developer Mode (iOS 16 and later)

Sideloaded apps need Developer Mode:

1. **Settings → Privacy & Security → Developer Mode** → on.
2. Restart when asked, then confirm **Turn On** after the restart.

The option appears once you have attempted a sideload or connected the device to a Mac with Xcode.

## Find your device ID

Needed if you ask to be added to the project's device list:

- **Mac:** connect the device, open **Finder**, select it in the sidebar, then click the line under the device name (it cycles through serial number and **UDID**). Right-click the UDID and choose **Copy**.
- **Windows:** use iTunes or Apple Devices, click the device, then click the serial number to reveal the UDID.
- Or open <https://get.udid.io> on the device and follow the steps.

## Updating

Each build has a new version number (for example Alpha 0.0.70). To update:

1. Download the newer IPA from the [releases](https://github.com/xPlaidx/Pokemon-Rivals/releases).
2. Install it **over the existing app** with the same method. **Do not delete the app first**: deleting removes your on-device save. Installing over it keeps your progress.
3. After an update, the app shows a **What's Changed** popup.

Your version is shown at the bottom of **Settings** ("Pokémon Rivals · Alpha 0.0.70").

## Protect your save

Before updating, deleting the app or changing phones, turn on a backup folder:

1. **Settings → Backup → Choose folder** and pick a place in **Files** (for example iCloud Drive).
2. Tap **Back up now** to save a backup immediately.

To restore on a new install: **Settings → Backup → Restore**, choose a backup (or **Import a backup file**), and confirm.

## Troubleshooting

| Problem | What to try |
| --- | --- |
| "Unable to install" or "integrity could not be verified" | The IPA isn't signed for your device. Use Option A or B to re-sign it, or send your UDID. |
| The app opens, then stops opening after about a week | A free Apple ID's 7-day limit. Refresh it in SideStore/AltStore, or reinstall over the existing app. |
| "Untrusted Developer" | **Settings → General → VPN & Device Management → your Apple ID → Trust**. |
| "Developer Mode required" | Turn it on (see above) and restart. |
| Installed over the old version but progress is gone | The app was deleted before reinstalling. Restore from a backup in **Settings → Backup**. |
| Black screen for a moment at launch | The opening animation. It plays for a few seconds on a cold start. |
| Sound doesn't play | Turn up the volume and check **Settings → Battle Settings → Battle audio** and **Appearance → Interface sounds**. The iPhone's silent switch may mute sound. |
| Something looks wrong or breaks | Use **Settings → Feedback** (it can attach screenshots) or [open an issue](https://github.com/xPlaidx/Pokemon-Rivals/issues/new/choose) with your build number and iOS version. |

## Uninstalling

Press and hold the app icon and choose **Remove App**. This deletes your local save, so make a backup first.
