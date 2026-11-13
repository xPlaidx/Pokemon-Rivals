# Field supplies and Professor Oak’s lab

Implemented November 4, 2026. This is the initial Rivals balance; the find rates and research prices are tuning values rather than cartridge item-distribution rules.

## Playing with items

Home → Your bag → Items opens the inventory. Filter by Battle, Held or Growth. Equip one held item per owned Pokémon, replace it to return the previous item, or remove it. The Pokémon details page shows its held item. Stacks hold 99.

During active wild battles, Bag lets you choose a conscious party target and use a Potion, Super Potion, Full Heal or X Attack. A valid use consumes one item and the trainer’s turn; the opponent attacks and the engine resolves end-of-turn effects. It uses no player move PP. Full-HP healing, status cures without status, capped boosts, foreign targets and fainted targets reject without spending the item. X Attack applies only to the active Pokémon. Forced switches must be resolved first. Bag items do not operate in friend/practice battles.

**Idle never spends bag healing or battle items.** Held berries activate through the real Gen III simulator. Oran/Sitrus recover fixed amounts at the Gen III end-of-turn trigger; Lum cures status. Consumed berries are removed from ownership in wild and idle battles. Practice/friend simulations restore held items afterward. Permanent held items stay equipped.

Items carried by the starting idle party are reserved until settlement. Their ownership cannot be changed or used in a simultaneous active wild battle. This avoids spending one berry twice while completion-only idle simulation has not yet run. Active play in the same location still works, with its own ticket. Equipping other owned Pokémon remains available outside a current battle. Old idle sessions without equipment remain compatible.

Rare Candy raises one Pokémon by one level (maximum 100), resets that level’s XP and follows legal level-triggered evolution, preserving Dex entries and awarding normal Trainer level-up credit. It does not fabricate stone/trade evolution. It is distinct from the existing duplicate-catch Candy counter; legacy Candy is not silently converted.

## Initial finds

A successful wild catch or defeat offers at most one find. Failed throws, fleeing, losses, practice and friend battles offer none. A catch cannot subsequently award defeat loot from the same battle.

- Idle: 25% chance per successful encounter.
- Active: 5% chance per successful encounter.
- A fully successful 24-encounter idle session averages six items before full-stack losses. Short runs and fainted parties earn less.
- Full stacks discard that find. Reserved idle Ultra Balls count toward the capacity, so refunds stay available.
- Idle loot has a separate seeded random stream, preserving the encounter/battle/shiny random stream. Summary acknowledgement/reload never re-awards finds.

| Find | Share of finds | Effect |
| --- | ---: | --- |
| Potion | 30% | Restore 20 HP manually |
| Super Potion | 15% | Restore 50 HP manually |
| Full Heal | 6% | Cure major status manually |
| X Attack | 3% | Raise active Attack one stage |
| Oran Berry | 20% | Held, restore 10 HP once |
| Sitrus Berry | 10% | Held, restore 30 HP once |
| Lum Berry | 5% | Held, cure status once |
| Charcoal | 3% | Held, Fire move damage +10% |
| Mystic Water | 3% | Held, Water move damage +10% |
| Miracle Seed | 3% | Held, Grass move damage +10% |
| Leftovers | 1% | Held, restore 1/16 maximum HP each turn |
| Rare Candy | 1% | Gain one level |

Once Ultra Ball research is fully unlocked, Ultra Balls take 5 percentage points from Potion’s share (Potion 25%, Ultra 5%). Ultra uses the existing provisional capture calculation with a 2× ball modifier; idle retains its reduced capture success. This changes neither shiny generation nor chain rules. Numerical shiny probabilities remain absent from player UI.

Idle summaries list found items with original Emerald item art/counts and consumed held berries. Encounter sprites, shiny highlights, evolutions and existing research/XP/chain accounting remain.

This first set deliberately keeps healing common, berries useful in idle attrition, and permanent rare held items scarce. Revives, PP restorers, higher-tier healing and a larger competitive held-item catalog are future tuning options; they are not implemented in this pass.

## Permanent lab projects

Home → Research keeps normal 10-point/25-XP training and adds Professor Oak’s lab. Fund projects in 50/100/250-point contributions. The final contribution charges only the remaining funding. Research is spent permanently; milestones must also be met before exchanges unlock. Existing research quests remain separate from project funding.

| Project | Funding | Trainer level | Caught Dex entries | Unlock |
| --- | ---: | ---: | ---: | --- |
| Field supply research | 600 | 5 | 10 | Supplies and Rare Candy |
| Ultra Ball research | 1,000 | 10 | 20 | Ultra exchanges and finds |
| Held item studies | 2,000 | 15 | 40 | Reliable rare held-item exchanges |

| Exchange | Research | Limit |
| --- | ---: | --- |
| 3 Potions | 30 | Stack capacity |
| 2 Super Potions | 40 | Stack capacity |
| 2 Full Heals | 30 | Stack capacity |
| 1 Rare Candy | 40 | Three per UTC day |
| 3 Ultra Balls | 60 | Stack capacity |
| 1 Charcoal / Mystic Water / Miracle Seed | 120 each | Stack capacity |
| 1 Leftovers | 300 | One per UTC Monday week |

The server derives prices, quantities, unlocks and quotas; clients cannot submit discounted costs or bypass milestones. Guest runs the same shared rules locally. Simulated mode has infinite item displays and refill, bypasses level/Dex milestones, but still allows testing project funding and exchange quotas. It stays isolated from Guest/account saves.

## UI refinements in this pass

Home has compact Research and Field Journal cards with larger icons, live UTC daily/weekly journal countdowns, and last idle progress above Pokemon Chain. Collection has consistent spacing and independently rounded bottom slots. Pokémon details combine a larger sprite/name and signature type colors with Track/Train stacked on the right; the learnset is named Level-Up Learnset. Dex adds a Region picker with future regions disabled. Battles has its title/Settings row, a separate Practice button and two local simulated rivals (Maya and Ethan), including owned and level-50 rental challenge previews.

Location pages use the same location-specific emblem as their list row instead of unrelated reused scenery. Route signs, Emerald gym facade and thematic landmark symbols are navigation shorthand, not literal Kanto cartridge maps. Approach uses the shared native select with a translucent, blurred glass material, highlight and opaque accessibility fallbacks. This is web rendering in Capacitor, not a native SwiftUI glassEffect. Apple Design and applicable SwiftUI Expert layout/accessibility/motion guidance inform the existing React UI.

## Sources and verification

Gen III held effects execute in the existing pinned pokemon-showdown/@pkmn/sim engines. Original item graphics/palettes come from the pinned Emerald source; scripts/import-navigation-art.mjs and public/emerald/navigation-art.json preserve hashes and provenance. Third-party rights notices continue to apply.

Automated coverage includes both engines’ manual bag turns/PP, fixed Gen III berry healing and consumption, Leftovers, project spending/quotas, authoritative API rejection, offline persistence, idle reservation/capacity/once-only loot, production touch layouts and simulated friend play. Physical iPhone speaker output, gestures and safe areas still require hardware QA. No new IPA was requested for this pass.
