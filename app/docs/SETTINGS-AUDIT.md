# Settings audit and reorganization

Scope: every page reachable from Settings. All saved keys are unchanged (`rivals.game-preferences.v1`, `rivals.appearance`, `rivals.palette`, `rivals.tint`, `rivals.colors`, `rivals.liquidGlass`, `rivals.icon`, the haptic, motion, Island and sound keys), so no user loses a setting. Nothing was removed.

## Problems found

| Issue | Where | Fix |
| --- | --- | --- |
| Battle Settings was a dumping ground: border, sound, tips, motion, controls, result card, egg rules | Battle Settings | Split by topic (see table below) |
| Sound was split in three places (two switches on the home screen, mute and volume deep in Battle Settings) | Home, Battle Settings | New **Sound** page |
| Dynamic Island switch sat in the sound quick card | Home | Moved to Appearance, Display |
| Motion override and Gen 4 Mechanics reference sat in Battle Settings and Appearance | Battle Settings, Appearance | Motion to Appearance, Mechanics to Tips & guides |
| Tips and egg rules lived under Battle Settings, though they are help | Battle Settings | New **Tips & guides** page under Help |
| "Mute by default" and the motion label rendered almost invisible on the light theme (seen in the before screenshots) | Battle Settings | Replaced by shared rows |
| Notifications mixed push and in-game switches; friend and healed switches were hidden among push items | Notifications | Regrouped: Push alerts, Notify me when, Friends & party, In-game notices |
| Four different card styles (title+paragraph, title+toggle, title+select, bare) | All pages | One Section/Row layout (`settings-ui.jsx`) |
| Long explanatory paragraphs on most cards | All pages | Cut to a few words or a one-line hint |
| Check for Updates sat in Help, far from Update branch | Home | Moved beside Update branch |
| Stale text pointing at old locations ("Settings under Battle Settings", "Appearance → Mechanics") | Eggs, Gen 4 popup | Updated |

## Where each setting lives

| Setting | Before | After |
| --- | --- | --- |
| Text speed, Battle speed | Battle Settings > Battle Controls | Battle Settings > Speed |
| Haptic strength, Catch shortcut, Battle shortcut | Battle Settings > Battle Controls | Battle Settings > Controls |
| Single result card | Battle Settings | Battle Settings > After battle |
| Battle border style, colour | Battle Settings | Battle Settings > Battle border |
| Interface sounds, Battle audio | Home quick card | Sound > Play |
| Mute by default, Max game volume | Battle Settings > Sound | Sound > Volume |
| Dynamic Island Pokémon | Home quick card | Appearance > Display |
| Animations with Reduce Motion | Battle Settings > Motion | Appearance > Display |
| Mode, Color theme, Symbol tint, Background colour, Liquid Glass | Appearance | Appearance > Theme |
| Visual style | Appearance | Appearance > Pokémon art |
| App icon | Appearance | Appearance (unchanged) |
| Tips (re-read, reset) | Battle Settings | Tips & guides > Tips |
| How eggs work | Battle Settings | Tips & guides |
| Mechanics (Gen 4 changes) | Appearance | Tips & guides |
| Update branch, beta code, Check for Updates | Home (App updates) / Help | Home > App updates |
| Notifications, Backup, Online, Walk to hatch, What's New, Welcome tour, Feedback | unchanged pages | unchanged pages, shorter copy |

## Functional checks

Each preference key was searched for in the app and server code. All have a consumer except `skipIdlePlan` (migrated from an old key, has no switch) and `spriteStyle` (legacy value that `visualStyle` supersedes). Both are left alone for compatibility. Notes:

- Friend requests switch writes two keys (`appFriends`, `friendNotices`) by design; it is kept as one switch.
- Quiet hours and the "Notify me when" list only apply when App Notifications is on, so they only show then (as before).
- Display duration only shows when In-Game Notifications is on (as before).
- Not touched: Test tools (Simulated only), which is a developer page.

## Text speed

`textSpeed` already exists on beta and is in Battle > Speed. A separate thread is adding Text speed next to Battle speed; it should rebase onto this layout (use `SelectRow` in `BattleTextSettings`).
