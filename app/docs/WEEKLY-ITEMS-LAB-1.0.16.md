# Version 1.0.16: unlocks, EV reset, weekly quests and Lab

Implemented November 20, 2026. This release also includes the saved Hunt summary sprite/pill redesign, clean status slots and above-enemy EV pill, and Gym-to-Gym Game Order with badge artwork. Backend publication is separate; online changes require the matching manual server package.

## Locked methods and items

The authoritative player response now includes usable field methods by region and Poké Mart item unlocks. The location picker intersects local encounter tables with server permission, and stored unavailable methods fall back to the first usable method. Pure server action validation still uses actual player progress, never a client permission flag.

Current rod requirements remain Old Rod Lv.3, Good Rod Lv.10 and Super Rod Lv.20 plus their respective quests, preserving historical unlocks. An older account server that does not advertise capabilities may still require 5/15/30. The new picker conservatively retains those older thresholds until authoritative capabilities arrive, preventing the reported early Good Rod rejection. Guest/Simulated use local current rules. Location level ranges follow the same available-method list. The Mart hides locked stock; new EV Reset Bands stay hidden on older account servers. The Bag still shows obtained positive stock and now filters closed-region items. Research projects and quest rewards remain discoverable as future progression, without becoming usable item choices.

## Idle Collection fit

Stored Pokémon use the same favored-type calculation as the Party tab: one favored location type is Good Fit, both is Great Fit. Neither expedition perks nor unrelated traits count. Collection tiles show compact colored fit pills and accessible labels, wrap at narrow widths, and retain selection, box order, favorites and the six-member cap.

## EV Reset Band

Single-use growth item, ₽3,000 in the Mart, unlocked by the same Punching Bag research as the ₽20,000 full reset. Use the existing Item/Bag flow, choose a Pokémon when opening the main Bag, then choose one nonzero EV stat. From details, the current Pokémon stays selected and only the stat choice is requested.

The authoritative action validates ownership, stock, quantity, stat and idle reservations before spending. Only that stat becomes zero. HP resets recalculate stored maximum HP and clamp current HP without healing or reviving; other stats leave HP/PP untouched. Level, IVs, nature and other EVs are preserved. The icon reuses Emerald Focus Band artwork. Existing full Punching Bags retain their behavior and completion reward; already completed projects immediately unlock the new purchase without granting retroactive free items.

## Weekly research balance and migration

New weekly draws use balance version 2 and freeze their Trainer level for that week. Current saved weeks without the version marker retain the old objectives, progress, claimed receipts and reward rules until the next Monday UTC reset. Daily, permanent and legendary investigations are unchanged.

New weekly targets are roughly triple: 24 distinct locations, 12 daily claims, 12 types, 24 species, nine catches sharing a type, 15 idle catches, 45–90 catches for Field Marathon, 120–240 defeats for Wild Campaign, and 15 active Lv.40+ wins for Deep Survey. Varied Terrain requires three successful wild encounters in each of three classes (routes, settlements, landmarks), nine total; it never asks for nine nonexistent terrain classes.

Numeric payouts grow fourfold before normal rounding and inventory handling: balls, research, money, items and tickets. Weekly quest Trainer XP rises from 250 to 1,000 for version 2; associated research XP grows with rewards. Egg rewards improve one quality tier instead of duplicating the egg. Existing Ultra Ball conversion, inventory caps and overflow compensation remain. Claims are once-only and a stale period key is rejected.

## Professor Oak's Lab

All three fishing quests and Eevee’s expedition are now under the Lab header, alongside Oak’s requests/research. Cards identify their actual field locations; catches and expeditions still count only in those required areas. The location detail quest cards and duplicate Celadon Eevee gift claim are removed. Quest IDs, prerequisites, progress, migration and claim receipts are preserved, including once-only Eevee ownership. The Lab uses the existing authoritative claim route; moving the UI does not teleport or bypass field objectives.

## Validation

Engine/account regressions cover new-week tuning, old-week continuity, frozen targets, once-only claims, Band pricing/unlock/atomic reset/HP handling, Guest persistence and capability-based rod visibility. Production browser checks include direct-target stat selection, locked methods and stock, Collection fit pills, all Lab rod/Eevee claims, phone layouts, and prior social/Oak/Gym/progression flows. Release signing, exact source/web verification, Simulator evidence and publication status are recorded in BUILD-STATUS.md and work/release-1.0.16/.
