# Popups audit and standard

Every popup, sheet and dialog in the app follows one standard. It lives in `src/popup-standard.jsx` (behaviour) and
`src/popups.css` (look, loaded last). Tests: `tests/popup-standard.spec.js` (fixture `tests/fixtures/popup-standard.html`).

## The standard

1. **Size.** A popup sizes to its content and is never taller than `--popup-max-h`: 85% of the screen, and never more than the
   screen minus both safe areas and 24px. Checked at 320, 393 and 430px wide and in landscape (852x393).
2. **Dismissing.** Swipe to dismiss is gone everywhere (the flick-away gesture in `SwipePage`, `SwipeSheet`, and the unused
   `SheetHandle`). A tap outside the popup closes it. A confirmation treats that tap as *cancel*, never as confirm.
3. **Long popups.** A popup that scrolls keeps its *own* close / continue control (Close, Done, Continue, Got it, its own X)
   pinned to the top or bottom edge so it never scrolls out of view. Nothing is added: no second X or Close. A long popup
   with no control of its own is closed by a tap outside.
4. **Scrollbar.** A scrolling popup shows a thin 5px scrollbar. iOS only keeps scrollbars visible when they are styled with
   `::-webkit-scrollbar`, so that is what we use (it also overrides the app-wide rule that hides scrollbars).

## How it applies to every popup

All popups are a dimmed backdrop (`.modal-backdrop`, `.catch-summary-backdrop`, `.reward-backdrop`, `.move-info-backdrop`)
holding one panel. `PopupStandard` (mounted once in `main.jsx`) watches for them, marks the panel `popup-panel`, notices when it
scrolls (the panel, or an area inside it), and pins the popup's own close / continue control (`data-popup-pin`). New popups need nothing extra: use one of the backdrop
classes with a `role="dialog"` panel and an outside-tap handler. Add `data-popup-standard="off"` to opt out.

## Inventory

| Popup | Where | Before | Now |
| --- | --- | --- | --- |
| Pokémon caught | CatchSummary | 90dvh cap, flick to dismiss | 85% cap, outside tap/Close, no flick |
| Trainer card, friend card, spectator view | TrainerCard, Friends | same | same standard |
| Battle setup, Tower, Factory Hall, Frontier shop | BattleSetup, BattleFrontier, FactoryHall | same | same standard |
| Cosmetics shop, Oak research picker | CosmeticsShop, OakResearchPicker | same | same standard |
| What's changed, Update prompt | WhatsChanged, UpdatePrompt | flick to dismiss | no flick, outside tap |
| Gen 4 changes (long), Move split | Gen4Popup, SplitPopup | **no outside tap**, Got it only at the bottom | outside tap closes, its own Got it stays pinned |
| Hunt summary | HuntSummary | no outside tap | outside tap continues |
| Champion celebration | GrandChampion | no outside tap | outside tap closes |
| Special Egg found | Eggs (SpecialEggPopup) | no outside tap | outside tap closes (not while busy) |
| Shiny hunting question | main.jsx (huntPrompt) | no outside tap | outside tap = "Keep showing them" (safe choice) |
| Incubator, egg details, swap egg, remove egg | Eggs | `SwipeSheet` swipe down | plain panel, outside tap |
| Held item sheet (Day Care) | HeldItemSheet | `SwipeSheet` | plain panel (same change as the Day Care search PR; no conflict) |
| Hatch | Eggs | outside tap only when done | unchanged (hatching can't be dismissed early) |
| Item info, item actions/recipient confirm | ItemInfo, ItemsBag | flick | no flick |
| Move details, move confirm | MoveManager, MoveButton | flick | no flick |
| Evolution, level up, trainer unlock, rewards, Thanksgiving gift | EvolutionPopup, LevelUpNotices, RewardPopup, ThanksgivingGift | flick | no flick, outside tap |
| Region unlock | RegionUnlock | outside tap on step 0 only | unchanged (later steps are a story) |
| Pokémon detail panels, Release, Hunt switch, chain warning, encounter blocked, idle recall, log out/delete/reset confirms | main.jsx | flick | no flick, outside tap cancels |
| Mart buy/sell sheet, Legend intro, Journal, Shiny chain, Ability popup, Bag favourites | PokeMart, ResearchJournal, ShinyChain, pokemon-values, home-dashboard | flick | no flick |
| Idle expedition sheets | IdleExpeditions | outside tap | no flick |
| Leave gym confirm | ExpeditionRegions | flick | no flick, outside tap cancels |
| Tips (one-time info) | Tips | outside tap | unchanged |

## Exceptions (deliberately not closing on an outside tap)

These need a choice or must finish, so they have no pinned control added:

- **Steps prompt** (StepsPrompt): turns on a permission; the player must answer.
- **Learn a move** (main.jsx): a Pokémon is waiting to learn a move; the player must choose.
- **Hatch** while hatching, **Special Egg** while saving, region unlock steps 1 and 2, and any confirmation while `busy`.

Not popups, left alone: the **Welcome tour** and **Trade animation** (full-screen sequences), **notifications** (toasts, swipe away
by design), and the **Messages sheet** (`message-sheet`, a full-height chat sized to the visible screen so the keyboard fits;
it keeps its own back/close). Full pages (Day Care picker, Collection pickers) are pages, not popups.

## Notes

- The iOS scrollbar styling can only be fully confirmed on a device or simulator; the browser tests check the styling is applied.
- `SwipeSheet` is still exported (a plain wrapper now) so the Day Care held-item PR merges cleanly; it can be deleted afterwards.

## X placement (Dec 2)

A popup's X close button always sits in the upper right of the popup. Audit of every popup with an X: Pokémon caught, trainer
card (own and friend), spectator, messages, move details, moves, candies, details, rewards, Battle setup, BP shop, Factory
and Hall dialogs, cosmetics shop, incubator and egg sheets, held item sheet, item confirmation and What's changed were already
in the upper right. The Competitive Teams sheets (Choose a Pokémon, Held item, Add a move) had no X at all; they now have
one in the upper right, and the editors keep theirs (one X per popup, never a second).
