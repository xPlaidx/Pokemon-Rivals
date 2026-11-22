# Journal, battle pills, Safari catches, tickets and Collection, November 22, 2026

Home Journal progress uses one separate segment per actual objective in Daily and Weekly, each filled by that objective's progress rather than combining completion into one continuous line. Completed/total counts stay visible with the reset clocks and existing accessible descriptions/navigation. Tests exercise four Daily and three Weekly objectives, including partial, complete and empty segments.

Battle heading chain-count, Hunt and sound controls share a44px height in portrait and landscape. The selected Collection strip uses nickname when present, falling back to species, with the current level retained.

Safari ball actions now open the existing regular CatchSummary after the authoritative returned collection contains that exact encountered Pokémon ID. Failed throws and other Safari actions do not show it. The existing popup shows sprite/shiny/gender, nickname action, level, nature, stats and earned reward changes, and closes back to the same Safari run. Its HP fields map from the returned condition, with stat fallback. No extra catch/reward roll, battle EXP or capture balance changes; quiet normal-Hunt screens do not suppress this Safari popup. Works with current Guest/account response shapes.

Expedition Ticket price is now ₽1,000 in the shared authoritative Mart data. Quantity/daily limits, ten-ticket capacity and ticket consumption remain unchanged. Existing overflow compensation follows its half-price rule automatically, now ₽500 per excess ticket; corresponding regression expectations updated.

Verification: all690 Node tests passed, production Vite build and git diff check passed. Four final production browser scenarios passed: Journal segments/counts and selected nickname at320/393/852; matching44px chain/Hunt/sound controls at those widths; failed Safari throw without popup followed by successful shiny catch with correct HP/stats and one collection entry, dismissal preserving the run and exact ball spend; actual one-ticket purchase with1000→0 money and0→1 tickets. Final dark screenshots reviewed. Evidence work/journal-safari/.

Unreleased source only. No IPA archive/build, GitHub push, OTA publication or live backend deployment/restart. Includes earlier pending corner/copy, compression and Day Care work. The previously supplied Day Care/performance server ZIP predates this ticket price change; package the latest source for the next requested server/app release.
