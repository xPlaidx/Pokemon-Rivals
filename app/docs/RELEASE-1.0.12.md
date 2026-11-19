# Version 1.0.12 (212)

November 19, 2026.

- Idle expedition teams stay away for the full four hours, even if they faint or stop encountering Pokémon.
- Escape Ropes can be found or bought in the Poké Mart for ₽500. Use one from the Bag or idle progress card to bring the team home early after confirmation.
- Favorite individual Pokémon with the star on their details. Gold stars identify favorites in your party and boxes.
- The idle party picker shows your ordered Party list and saved Collection boxes, keeping selections across tabs and boxes.
- Pokémon Center, Bag and Eggs buttons have larger touch targets. Egg art is smaller and centered, and money and ticket labels match.
- Status badges sit inside the HP box below the name and left of the bar. Trainer headings have more space above their cards.
- Oak’s Lab has aligned info controls, matching Research Projects headings with a flask icon, and tighter project spacing.

IPA, GitHub and Edith OTA publication authorized. Backend deployment excluded; matching server package required for online favorites and deadline/Escape Rope rules. Verification and publication evidence follows.

Version 1.0.12 (212) published November 19, 2026 on GitHub and Edith OTA. Includes every pending change since 1.0.11: full four-hour idle team commitment even after faint/other encounter stop; findable/₽500 single-use Escape Rope with confirmed Bag/Home/progress recall; Pokémon favorites; real Collection box/ordered party idle picker; 44px shortcuts/smaller centered Egg/equal wallet typography; status badges inside HP boxes; trainer and Oak Lab spacing/heading fixes. Source `f46b625f45a186af99bb5a603070a9bf8c459489`; identical signed IPA SHA-256 `cf81d6848165ed423da69272b676b54484a244f853da68f9e4dad85ef9cd807b`. All 545 clean-snapshot tests passed, including both battle engines, account startup sweep waiting until deadline, stock/price authority and single-use rope. Production browser checks passed for favorites, picker/saved positions/cap/no-mutation, header sizing/fonts, cancel and Home/Bag Rope use/reload, fainted-team waiting with original deadline and Rope-only early return, Lab headings/info and shop price. Final Simulator build/install/launch and 1.0.12 screenshot passed. Four-device provisioning, clean archive, 3870 web files and 328 source files verified. No physical-device gameplay claim. Backend NOT deployed or restarted: matching 1.0.12 server ZIP is REQUIRED for online idle/Rope/favorite changes. Server ZIP SHA-256 `5c1f9982a76e541ce4087088f63c39618b3820733cd869b1bba70c5b9474ecd0`. Next new build 1.0.13 (213), check releases first.

GitHub: https://github.com/xPlaidx/Pokemon-Rivals/releases/tag/v1.0.12

OTA: https://edith.tailfa5a02.ts.net:10000/install

Evidence: work/release-1.0.12-{build,publish,ui,wait-ui,polish-ui}.log; continuation/outputs/Rivals-Version-1.0.12-{integrity,source-manifest}.json. Snapshot: ~/Rivals-Releases/1.0.12-b212-20261119-150828-dryrun/src/app.
