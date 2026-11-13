# iPhone interface refinements — November 4, 2026

The current preview/source has this navigation. Signed development IPA build 4 is an earlier snapshot.

## Home and Research

Home starts with adjacent Research and Quests buttons. Research shows the current balance and opens a dedicated spending screen: choose any owned Pokémon and spend 10 points for 25 XP, with current level/XP and balance updating in place. Existing battle restrictions and reward rules are unchanged. Quests opens daily/weekly/legendary research directly.

Pokemon Chain is a full card with a partner portrait, species, consecutive catch count and tracking affordance. Empty tracking opens Collection; active tracking opens its detailed pane. No shiny probabilities appear. Pokémon details keep a Track button which turns green, shows a checkmark and exposes its pressed state while tracking; the redundant Currently tracked text is removed. Tapping Track again stops tracking through the existing chain rules.

Active and last idle expedition progress/summary cards live on Home. They are absent from the expedition browser and location pages. Final summaries still appear automatically after settlement and retain encountered sprites, shinies and evolutions.

## Collection

Party and Collection remain the two Pokémon modes. Redundant party headings/counts and visible drag-instruction filler are removed. The selected-Pokémon actions appear only after selection. Tapping blank space, an empty slot or changing boxes clears selection. A first tap selects and a second opens full details; pointer drag/drop and accessible transfer buttons preserve their existing validated behavior.

Successful moves are quiet. Errors still explain invalid actions. Tap a box name to edit it inline, then save or cancel; names accept 1–20 characters. Box names persist separately from party order/positions, for both offline and registered players. Renaming does not move Pokémon or end a battle.

## Navigation and expeditions

Navigation back buttons are arrow-only buttons with accessible labels. The shared edge-back view follows the finger, uses release velocity and an interruptible spring, yields to vertical scrolling, and supports reduced motion. It is used for region/location navigation, Pokémon details, the Research wallet and Pokédex details. Shared controls use 44-point minimum targets, visible selection/focus/pressed states, safe-area layouts and theme-aware colors. Apple Design and applicable SwiftUI Expert layout/state/navigation guidance inform these React/Capacitor components.

The Settings gear appears at the top right of Battles (including an active battle). The Home trainer avatar still opens Trainer ID/account settings. Settings and App Theme use the shared back controls and return to their originating screen.

Approach uses the shared styled native select, preserving platform picker/keyboard/accessibility behavior. Land/interior, rods and Surf still use location-specific source tables and existing Trainer unlocks.

Trying to start idle play in the same location shows a small bottom notice. Trying another location while idle play is active opens an explicit replacement confirmation. Cancel leaves the timer and ticket untouched. Continuing opens the new expedition setup; the old session ends only when the player commits the new start. The existing atomic settlement/start rules then apply, with completed encounters only and a new ticket cost.

## Pokédex details

A compact record now groups National number, caught/seen status, original sprite, name/category and types. Info shows the original Emerald entry, dimensions and footprint; Area shows known Kanto habitats or the research location; Size compares the original Pokémon/trainer sprites with Emerald's display scale metadata. Cry playback is an icon in the toolbar. Previous/next navigation follows seen entries. Uncaught entries retain the existing information restrictions.

The layout is reviewed at 393×852, 375×667 and 852×393. Landscape uses two columns and the side navigation rail; content adapts to larger text and remains scrollable rather than clipping controls.

## Navigation artwork and provenance

Each region avatar contains all three original starters: Bulbasaur/Charmander/Squirtle, Chikorita/Cyndaquil/Totodile, Treecko/Torchic/Mudkip. These are artwork only; the catchable roster remains the initial 151.

Routes have theme-aware R1–R25 navigation signs. Cities with gyms and gym destinations use an original Emerald gym facade; other destinations use recognizable houses, Pokémon or themed items such as fossils, a ship ticket, Silph Scope, Safari Ball, Magnet and keys. These are navigation symbols and visual shorthand, not literal Kanto map screenshots.

Original Emerald pixels/palettes are retained. The reproducible import is `npm run assets:navigation -- /path/to/pinned/pokeemerald`; `npm run assets:emerald` generates its Petalburg map input. Footprints and region/landmark assets are audited in public/emerald/navigation-art.json, with current region metadata in regions/sources.json and map decoding provenance in locations/map-sources.json. The Pokédex import also preserves Emerald comparison scales. Existing third-party notices still apply.
