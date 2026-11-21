# Oak Research, items, and egg audit

Implemented November 20, 2026 for Version 1.0.15 (215). Includes the previously completed friend messaging, notification and economy work described in SOCIAL-NOTIFICATIONS-ECONOMY.md. Backend deployment remains separate from app publication; package the matching server for the owner's manual deployment.

## Oak and candies

Research → Oak Pokémon Research releases a boxed Pokémon permanently after confirmation for two candies shared across its entire evolution family. Favorites, party members, Day Care Pokémon and expedition teams are protected. Active battles and Gym/League runs block research. Held items return to the Bag, preserving capacity and Pokédex records. Invalid multi-release requests are atomic; retrying an already-released ID cannot award again.

Pokémon details show the Candies button and family balance beside Stats; tapping opens EV training in a popup. Choose the stat and quantity. Each candy adds up to four EVs, bounded by 255 per stat and 510 total; the final candy may add fewer when reaching a cap. Candies never alter IVs, nature, level or shiny status, and cannot train busy Pokémon. This separate family-candy inventory does not convert or overwrite Rare Candy or legacy duplicate candies. Guest/Simulated actions remain local; registered accounts use authoritative endpoints.

## Item behavior and Ability Pill

The detail button is Item, opening the Bag with All items selected. Healing and ordinary growth consumables act on that Pokémon directly. Rare Candy quantity, PP move choice and TM replacement choices retain those necessary controls without a recipient list. Give equips the selected Pokémon and returns to details. Main Bag use retains its recipient picker. Existing idle reservations and no-spend eligibility rules apply.

Ability studies requires Vitamin research, Trainer Lv.30, 80 caught species, six badges and 6,000 Research points. Completion awards one Ability Pill. Afterward a Pill is 1% of item finds; it can also be bought for ₽20,000 once per UTC week. It switches the two legal normal ability slots, rejects single-ability species, and consumes exactly one item. Hidden abilities are excluded. Its icon reuses Emerald Zinc bottle artwork; no new game sprite is claimed.

## Day Care audit

Retained the approved 8% of a level's XP per real hour, approximately one level per 12.5 hours, and the 72-hour catch-up cap. Previously each check floored the XP award and discarded its fraction, so frequent checks could reduce training; offline awards also used only the initial level's requirement. Accrual now preserves fractional XP per Pokémon and integrates each crossed level separately. Frequent checks and a single offline settlement agree. Badge level caps and no automatic Day Care evolution remain. Unobserved time older than the catch-up window is still discarded; no retroactive compensation is fabricated.

## Egg audit and tuning

Idle egg chance grows from 4% to 10% with encountered slots, reaching 10% at 32 encounters. Rewards still settle once. Hatch times remain Common one day, Uncommon three days, Rare five days, Legendary seven to ten days; incubator upgrades and win credit remain unchanged. Day Care retains 2% breeding chance per hour, one waiting egg per pair, 12-hour cooldown and 48-hour breeding catch-up. Reward tier weighting, IV floors and shiny mechanics are unchanged; the app does not display shiny rates.

Base families use catch-rate tiers, with starter, Eevee, fossil and pseudo-legendary families explicitly Rare. See EGG-POOL-AUDIT.json for every tier and region's pool. Legendary quality eggs normally draw the Rare pool. Only Legendary-tier reward eggs add actual legendary species, and only when that exact species is already in the permanent caught Pokédex and its region is open. Seen-only knowledge, a different legendary catch, and a closed region do not qualify. Ordinary breeding and expedition eggs exclude legendary species. Existing stored eggs keep their assigned species/tier.

Hatched origin and actual egg-move IDs are persisted for new hatches and survive evolution. Legacy hatched Pokémon infer move indicators conservatively from their known egg-exclusive moves; no unrelated Pokémon is marked. Party, Collection and Home party show a small egg origin glyph. Detail and move-management lists show egg icons for inherited moves. Collection shortcuts are 48×44px, with an 18×20px egg sprite. Home Egg cards use egg glyphs.

## Verification

Shared-rule and account checks cover release atomicity/ownership/capacity, family sharing, EV caps, normal ability switching, rare find gating, exact caught-legendary eligibility, egg origin, Guest reload and frequency-independent Day Care accrual. Phone browser checks cover direct-target Bag use, no recipient list, held-item give, safe cancel/claim, candy use/reload, egg markers, wider shortcuts and 320px/portrait/landscape overflow. Final release logs and native verification are recorded in BUILD-STATUS.md and work/release-1.0.15/.
