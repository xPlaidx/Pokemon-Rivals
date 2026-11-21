## Version 1.0.17 (November 21, 2026)

- Items combines Bag and Pokémart, opens Bag by default, and uses matching Bag icons. Collection search and favorites are available throughout Pokémon selection.
- New labels sit in card corners. Game Order headings show their actual destination ranges, with corrected optional-area placement.
- Wild EV labels are centered above enemy health cards. Expedition Collection Good/Great labels keep Pokémon sprites and levels aligned.
- Trainer cards show unique caught Pokédex progress for each trainer’s unlocked regions.
- Oak Research selects Pokémon from Collection boxes with batch family-candy previews. Each released Pokémon grants 2 family candies, preserving existing candy stock.
- Field quests are collapsed below Research projects. The Candies button beside Stats opens EV allocation in a popup.
- Settings offers Main and invited-tester Beta updates with separate feeds, protected access and independent release handling.


Verification: all 628 engine/account/server tests passed both in the working copy and clean release snapshot. Production checks cover Items/Collection, Game Order, EV Reset Bands and fit labels, Oak batch release (2 candies per Pokémon), candy popup/spending/reload and trainer progress. Friends card and Beta update checks use their source test previews; native Simulator build/install/launch and Version 1.0.17 screenshot passed. Physical-device gameplay is unverified.

Signed IPA: 45,844,584 bytes, SHA-256 37512d53dfeacc307a6919d152c21784b15e68802d63f89be555184e7dc22886. Independently extracted deep/strict signature, arm64, four provisioned devices, clean single Payload/App.app root and 3,870 byte-matching web files. Final working-source rebuild produces the identical web files in the signed IPA and Simulator app.

Backend is not deployed/restarted by the app publication. Matching server ZIP is required for online two-candy rewards, friend Pokédex summaries and Beta routes. Beta requires a separate RIVALS_BETA_CODE, protected feed deployment and future beta branch/Keychain setup before a Beta publication. This release distributes channel support on Main; no Beta IPA is published.
