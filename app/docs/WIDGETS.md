# iPhone widgets

Three widgets (Egg Incubators, Idle Expedition, Partner Pokémon), each in small, medium and large Home Screen sizes and
circular, rectangular and inline Lock Screen sizes. They need iOS 17 or later; the app itself still runs on older iOS.

- Widget code: `ios/App/RivalsWidgets/`
- What they show: `src/widgets.js` writes a summary that the app saves in the app group `group.dev.rivals.prototype`.
  They show the game as it was when the app was last open; countdowns keep running on their own.

## One-time signing setup (Apple Developer portal)

Until this is done, `release-to-edith.sh` builds without the widgets and says so.

1. Identifiers > App Groups: add `group.dev.rivals.prototype`.
2. Identifiers > App IDs > `dev.rivals.prototype`: turn on App Groups and choose that group.
3. Identifiers > add an App ID `dev.rivals.prototype.widgets`, turn on App Groups and choose that group.
4. Profiles: regenerate the Ad Hoc profile "Pokemon Rivals" (same certificate and devices).
5. Profiles: add an Ad Hoc profile for the widgets App ID named exactly "Pokemon Rivals Widgets", same certificate and devices.
6. Download both and double-click them to install.

A device added later must be added to both profiles.
