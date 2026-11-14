<p align="center">
  <img src="docs/images/icon.png" width="112" alt="Pokémon Rivals app icon">
</p>

<h1 align="center">Pokémon Rivals</h1>

<p align="center">
  A Kanto adventure for iPhone and iPad with the look and feel of a Generation III Pokémon game,<br>
  built around short play sessions, idle expeditions and rival battles.
</p>

<p align="center">
  <a href="https://github.com/xPlaidx/Pokemon-Rivals/releases/latest"><img alt="Download the latest release" src="https://img.shields.io/badge/download-latest%20release-2f7fb8"></a>
  <img alt="Status: private beta" src="https://img.shields.io/badge/status-private%20beta-yellow">
  <img alt="Platform: iOS 15+" src="https://img.shields.io/badge/platform-iOS%2015%2B-blue">
  <img alt="Fan project, not for sale" src="https://img.shields.io/badge/fan%20project-not%20for%20sale-lightgrey">
</p>

> **Private beta.** Pokémon Rivals is an unofficial fan project in active development. It is shared privately with testers and is not on the App Store. Features, numbers and screens change from build to build. See [Credits & legal](docs/CREDITS.md).

<p align="center">
  <img src="docs/images/01-home.jpg" width="190" alt="Home tab">
  <img src="docs/images/05-battle.jpg" width="190" alt="Battle">
  <img src="docs/images/04-location.jpg" width="190" alt="Location">
  <img src="docs/images/06-journal.jpg" width="190" alt="Research Journal">
</p>

## What is it?

Pokémon Rivals takes the classic Kanto journey (starters, routes, wild encounters, trainers, Gym badges, the Elite Four) and reshapes it for a phone. You can play a few active minutes at a time, or send your team out on **idle expeditions** and collect the results later. Battles look and sound like the Generation III cartridge, while the rest of the app is a modern iOS interface.

## Highlights

- **Cartridge-style battles.** Gen III battle screen, info boxes, sprites, cries and music, driven by the Pokémon Showdown battle simulator, with one result card for rewards, EXP and level-ups.
- **All 151 Kanto Pokémon.** Real encounter tables for 53 locations, grouped into chapters by Gym progress, with shiny hunting (a shiny chain and the Shiny Charm), evolutions, EXP Share, Rare Candy and held items.
- **Trainers, Gyms and a rival.** 73 route trainers, 8 Gym leaders, the Elite Four and the Champion, and your rival Blue, with badges that open new locations.
- **Free active play with lasting HP.** Wild encounters cost nothing and Poké Balls are the limit on catching. Pokémon keep the HP, PP and status a battle leaves them and recover over 30 minutes, with potions, drinks and a Pokémon Center Voucher to speed it up.
- **Idle expeditions.** Send your team away for 4 hours and collect catches, EXP and items when you return.
- **Research & the Journal.** Daily and weekly objectives that grow with your level, quest chains, legendary investigations and milestones, plus Professor Oak's Lab with ten research projects and the Supply Exchange.
- **Polish.** Haptics, interface sounds, confetti for big moments, springy animations, a Dynamic Island companion, Ocean (default) and nine other colour themes, tints, app icons, landscape layouts and automatic backups.

<p align="center">
  <img src="docs/images/02-party.jpg" width="150" alt="Party">
  <img src="docs/images/03-kanto.jpg" width="150" alt="Kanto locations">
  <img src="docs/images/07-pokedex.jpg" width="150" alt="Pokédex">
  <img src="docs/images/09-bag.jpg" width="150" alt="Bag">
  <img src="docs/images/08-supply-exchange.jpg" width="150" alt="Supply Exchange">
</p>

## Get the app

1. Send the project owner your iPhone's **UDID** privately (the [installation guide](docs/INSTALLATION.md#step-1-get-your-device-id-udid-and-send-it-to-the-owner) shows how to find it). The IPA only installs on registered devices.
2. Open the [latest release](https://github.com/xPlaidx/Pokemon-Rivals/releases/latest) and download the `.ipa` file.
3. Install it with **Sideloadly → Advanced Options → Normal Install**. See the [installation guide](docs/INSTALLATION.md) for every step and other methods.

Requires iOS 15 or later (iPhone and iPad). Your progress is stored on your device, with automatic backups you can keep in iCloud Drive or Files.

## Documentation

| Guide | What's in it |
| --- | --- |
| [Game guide](docs/GAME_GUIDE.md) | How to play: every tab, battles, catching, expeditions, tickets, badges, research and settings |
| [Installation](docs/INSTALLATION.md) | Installing and updating the IPA, finding your device ID, backups, troubleshooting |
| [FAQ](docs/FAQ.md) | Quick answers to common questions |
| [Changelog](CHANGELOG.md) | What changed in every build |
| [Roadmap](docs/ROADMAP.md) | What is planned next |
| [Development](docs/DEVELOPMENT.md) | How the app is built, project layout and release process |
| [Credits & legal](docs/CREDITS.md) | Where the data, art and audio come from, and what this project is not |

## Feedback and bugs

In the app, go to **Settings → Feedback** to email a message with screenshots. You can also [open an issue](https://github.com/xPlaidx/Pokemon-Rivals/issues/new/choose) here. Please include your build number (shown at the bottom of Settings, for example "Beta 0.1.06") and your iOS version.

## Status

| | |
| --- | --- |
| Current version | See the [latest release](https://github.com/xPlaidx/Pokemon-Rivals/releases/latest) |
| Stage | Beta (versions 0.x.x, starting with 0.1.00; alphas were 0.0.x; final releases x.x.x, starting with 1.0.0). Alphas up to 0.38 used two decimals |
| Regions | Kanto playable. Johto and Hoenn are planned |
| Platforms | iOS and iPadOS 15+ |

## Source code

The app, the game server and the shared rules are in the [`app/`](app) folder. See [Development](docs/DEVELOPMENT.md).

## Disclaimer

Pokémon Rivals is an unofficial, non-commercial fan project. It is not affiliated with, endorsed or sponsored by Nintendo, Creatures Inc., GAME FREAK inc. or The Pokémon Company. Pokémon and Pokémon character names are trademarks of their respective owners. The bundled artwork and audio are third-party material and are **not** covered by any open-source license. See [Credits & legal](docs/CREDITS.md). Because of this, this repository is private and release files are for invited testers only.
