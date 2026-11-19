# Punching Bag

Approved November 19, 2026. Unreleased source work only.

- Research: Punching Bag research, 4,000 RP, after Vitamin Research. Uses the same minimum eligibility as Vitamins: Trainer Lv. 18, 30 caught Dex entries and two badges.
- Completion awards one Punching Bag once. Subsequent units cost ₽20,000 in the Mart's Vitamins category. No daily purchase quota is added; normal inventory capacity applies.
- Bag: Growth category. Select an available owned Pokémon with nonzero EVs, then use one Punching Bag to reset all six EVs to zero. Boxed Pokémon are eligible; expedition-reserved Pokémon are not. Zero-EV Pokémon cannot waste the item. It cannot be used during a battle.
- Level, XP, IVs, nature, friendship and other traits are unchanged. Stats reflect the cleared EVs. Stored HP is clamped to the reduced maximum without revival or a recovery-clock/status/PP reset. Shedinja retains its one HP.
- This is a custom Rivals item. Its icon reuses the existing original Emerald Lucky Punch boxing-glove image, public/emerald/inventory/lucky_punch.png. No new artwork or cartridge-origin claim is made for Punching Bag itself.
- Shared rules handle both local Guest saves and authoritative accounts. The eventual account server update must include these changes.

Verification: seven new tests cover research requirements and once-only completion reward, stock/price validation, all-stat reset, invalid quantity and no-effect cases, unavailable targets, HP and Shedinja handling, Guest reload, and the actual account API. JSX syntax parsing and shared JS syntax checks passed. Full regression result is recorded in BUILD-STATUS.md.

No compilation, Capacitor sync, IPA packaging, source publication or deployment was performed. Published version remains 1.0.8 (208).
