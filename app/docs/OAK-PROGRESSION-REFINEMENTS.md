# Oak, hunting and progression refinements

Pending source changes after Beta 1.3.1/build 230. No version bump, IPA, GitHub push, OTA publication or backend deployment.

## Ticket capacity

Oak’s expedition supplies appears in Oak’s Lab and Goals → Field Research, with readiness indicators. Complete 15, 30, then 60 full four-hour idle expeditions, cumulatively, and claim each stage to expand capacity 10 → 15 → 20 → 25. The user explicitly selected 25 as the maximum. Progress starts with this feature; unique session IDs prevent duplicate credit. Empty runs and Escape Rope recalls do not count. A team that remains committed for the full four hours can count even if it stopped fighting earlier.

Capacity derives from sequential authoritative claims. Any already-claimed upgrades remain earned. Claiming adds storage room without supplying free tickets. Refill remains two per UTC day; ticket price and daily purchase limits are unchanged. Refill, rewards/overflow, purchases, wallet displays, item information, suggestions and scheduled full-wallet notifications use the same earned capacity. Claims remain blocked during battles/Gym/League runs; larger capacity does not change an existing expedition.

## Egg hatches and hunting

Hatching already registers permanent ownership and allows tracking. Tentacruel is absent from the original Kanto encounter tables; it exists in Johto/Hoenn. The user explicitly chose to preserve these tables. No species, habitat or encounter weight is added. Area Sightings now also recognizes owned Pokémon when legacy seen/caught flags are missing, so the Hunt control is not hidden by those flags. Real hatch registration/targeted Johto draws and a Super Rod hunt at New Bark Town are covered.

## Trainer unlock popup

Trainer gains that unlock usable features open a dismissible trainer portrait/level/unlock-list popup. Detection includes usable rods, newly available research, completed project gates, level-gated shop items/TMs, and eligible Gym/story/League challenges. Other requirements remain enforced, so locked content is not promised. Multi-level gains include crossed unlocks. Ordinary gains retain the existing optional notice.

Popups wait behind battles/rewards/notes/hatch presentation, persist locally until acknowledged, and use separate Guest/account/trainer keys. Continue, outside tap, Escape and swipe-back dismiss; keyboard focus remains in the popup. Reload does not repeat an acknowledged level. Existing snapshots migrate without announcing unrelated old shop/research stock.

## EV berries

Pomeg/HP, Kelpsy/Attack, Qualot/Defense, Hondew/Sp. Attack, Grepa/Sp. Defense and Tamato/Speed cost ₽500 each after Vitamin research. They are Growth items, used directly on the selected detail-origin Pokémon or through the normal Bag recipient picker. The preview shows exact before/after EVs.

Emerald rules: subtract up to 10 EVs from only the associated stat, clamped to zero; raise friendship by 10/5/2 according to its tier, with the existing Soothe Bell/Luxury Ball modifiers. No later-generation reset-to-100 shortcut. Friendship-only use is valid; a berry is not spent if neither EVs nor friendship can change. Reserved Pokémon and invalid quantities are rejected. HP maximum is recalculated for Pomeg, clamping current HP without healing/reviving. Level, IVs, nature and other EVs are unchanged.

All six original sprites were imported with original palettes from pinned pret/pokeemerald commit 731ad5bfd6e6f265508d0efcca0ba42f9dcf5881. Reproduce with scripts/import-ev-berries.mjs and the pinned source directory. public/emerald/ev-berries-sources.json records input/output hashes and provenance. All six berries can also be found after successful active or idle exploration encounters, including before Vitamin research. They share 12% of successful finds (2% each), replacing part of the Potion range. Overall find chances, active find budgets, Ultra Ball/Ability Pill/rare-item ranges and RNG draw counts are unchanged. Full berry stacks use the existing ₽250 overflow payout.

## Weekly balance V3

The user selected an approximate 4–6 days of regular play. These are volume goals, not a forced real-time cooldown. New weeks use V3; active older weeks keep their targets, frozen level, progress and rewards until the next UTC Monday. Four rotating quests, eligibility and daily objectives stay unchanged.

At Trainer Lv. 25, representative new targets are 20 daily claims (five full days), 24 species, 110 catches sharing a type, 55 idle catches, 275 wild catches, 375 wild defeats, or eight successful encounters in each of three terrain classes. Other targets scale with the frozen weekly level; none is lower than V2. New numeric reward multipliers rise from 4× to 8× baseline, with research rounded to multiples of five. Weekly claim Trainer EXP rises from 1,000 to 2,000. Existing egg-tier treatment, once-only claims and normal reward caps/overflow remain.

## Verification

The initial bundle passed 705 Node tests, including disposable authoritative account API progress/reward rejection, exact berry target/stock and restart persistence. Production web build and diff check passed. Six final production-browser scenarios passed at 320/393/852px: Oak claim/purchase above ten/reload; detail berry preview/use/loaded sprite; deferred/persistent/acknowledged trainer popup; ordinary-level notice; legacy-owned egg Hunt at a real location; and longer weekly cards/rewards. Screenshots reviewed; six original sprite output hashes verified. Evidence: work/progression-refinements/.

Account gameplay requires the matching future server deployment for capacity, berries and V3 weeks. Guest changes are local. No real accounts were mutated in tests, and no live backend was deployed or restarted.

November 23 follow-up: ticket milestones raised to 15/30/60 and the unique-session buffer extended to 60. All six berries now enter active/idle exploration finds through existing rolls 13–24, two slots each, replacing only Potion share. Overall item-find chances, budgets, Ultra/Ability Pill/rare-item ranges and RNG calls are unchanged. The revision passes 708 Node tests, 12 focused progression/find tests, production build and the updated Oak browser scenario at 320/393/852px. Revision evidence: work/ticket-berry-revision/. Still source only, no publication or deployment.
