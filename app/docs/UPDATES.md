# In-app update notice

Rivals can tell players when a newer build is available. It is optional: the player can tap **Later** and keep playing.

## How it works

- On launch (a few seconds in) and when the app returns to the front after 6+ hours, the app asks the Rivals host for `GET /app-update/ios.json`. Settings > Help > **Check for Updates** asks on demand and always answers ("Update available", "You're up to date" or "Couldn't check").
- The app compares the file's `build` with its **installed native build number** (`CFBundleVersion`), so an update is offered even when the display version stays the same. A newer build shows **Update available** with the notes, **View Update** (opens the install page in Safari) and **Later** (not shown again for that build; Check for Updates still finds it).
- Never blocks: if the host is unreachable, returns an error or invalid data, nothing is shown and the app starts normally. The check is not part of the game API: no sign-in, no cookies, no player data is sent, so it works before sign-in and does not change the Guest rules (Guest play makes no game API requests). It only runs in the installed iOS app, not in the web preview.
- The automatic prompt waits until a battle or the What's Changed popup is closed.

## Publishing an update

Create `app-update.json` in the server's data folder (`RIVALS_DATA_DIR`). The server reads it on every request, so no restart is needed:

```json
{
  "build": 115,
  "version": "0.1.09",
  "displayVersion": "Beta 0.1.09",
  "notes": ["Short release note", "Another one"],
  "url": "https://your-install-page.example/"
}
```

- `build` must be a whole number higher than the installed build to prompt (`CURRENT_PROJECT_VERSION`).
- `url` must be `https`. It is the install page opened in Safari (for example the release page or a page on the host).
- `notes` is optional (up to 8 short lines). Remove the file to stop prompting.

## With over-the-air installs

When a release has been published with `scripts/publish-ota.mjs`, the server builds this file itself from the latest release (the install page is the link), so you do not write `app-update.json` by hand. See [OTA_INSTALL.md](OTA_INSTALL.md). A hand-written `app-update.json` is only used when no release is published.
