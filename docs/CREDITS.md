# Credits & legal

## What this project is

Pokémon Rivals is an **unofficial, non-commercial fan project**. It is not affiliated with, endorsed, sponsored or approved by Nintendo, Creatures Inc., GAME FREAK inc. or The Pokémon Company. Pokémon, Pokémon character names and related marks are trademarks of their respective owners.

## Third-party material

Most of what you see and hear in the game is third-party Pokémon material. It is **not original project work and is not covered by any open-source license**:

- **Artwork:** Pokémon sprites (with their original normal and shiny palettes), trainer portraits, battle backgrounds, map scenery, item icons and Gym badges, imported from Pokémon Emerald and FireRed/LeafGreen through the pret source reconstructions.
- **Audio:** Pokémon cries, battle sound effects and selected battle music rendered from original game data.
- **Names and game data:** species, moves, items, encounter tables, trainers and Gym teams.

The rights to this material belong to their owners, including Nintendo, Creatures Inc. and GAME FREAK inc. That a source repository is publicly visible is not a license to use it, and sharing this app privately with testers is a distribution choice, not a grant of rights. This public repository contains screened source and documentation; signed release files are only for invited testers, and the project is never sold. If a rights holder objects, the material will be removed.

The Pokémon Company's policy on fan use of its materials: <https://support.pokemon.com/hc/en-us/articles/360000634094-Can-I-use-Pok%C3%A9mon-images-or-materials>

## Original work

The app code, user interface design, navigation and action icons, game rules for expeditions, tickets, research and idle play, and the documentation in this repository are original to this project.

## Software and data sources

| Source | Used for |
| --- | --- |
| [pret/pokeemerald](https://github.com/pret/pokeemerald) | Emerald art, audio and battle presentation data (pinned revision) |
| [pret/pokefirered](https://github.com/pret/pokefirered) | Kanto wild encounters, trainers, Gyms and trainer pictures (pinned revision) |
| [pret/pokered](https://github.com/pret/pokered), [pret/pokeyellow](https://github.com/pret/pokeyellow) | Early Kanto encounter data (pinned revisions) |
| [pret/pokeplatinum](https://github.com/pret/pokeplatinum) | Sinnoh's Platinum battle text box, message font and trainer prize values (see source data credits) |
| [Pokémon Showdown](https://github.com/smogon/pokemon-showdown) (`@pkmn/sim`) | Battle rules and simulation |
| [Phaser](https://phaser.io) | The battle arena canvas |
| [React](https://react.dev), [Vite](https://vite.dev), [Capacitor](https://capacitorjs.com) | App, build tooling and the iOS shell |
| [Express](https://expressjs.com) | Optional game server |
| [Pokémon Database](https://pokemondb.net) | A human reference for spot-checking Generation III facts. Its content is not copied. |

Each of these is used under its own license. Thanks to the pret and Pokémon Showdown communities for the decompilation and simulation work that makes projects like this possible.

## Privacy

The app has no ads, analytics or tracking. Guest saves stay on your device. If you use **Settings → Help → Feedback**, your message and any screenshots you choose to attach go to the project owner (by email, or uploaded to the game server if you use that option). If an account is used, its username and a salted password hash are stored on the game server.
