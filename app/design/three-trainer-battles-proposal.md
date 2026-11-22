# Three-trainer battles, proposal

Status: design response to the November 22 question. Not implemented or approved for release. Existing one-on-one battles and the deferred doubles roadmap are unchanged.

Recommended format: a private three-trainer free-for-all. Each trainer selects three owned Pokémon, scaled to Lv. 50 without changing saved progression, and fields one at a time. All three choose simultaneously; targeted moves include a choice of either opponent. Priority, Speed and ties resolve the turn. The last trainer with a surviving team wins; an all-teams simultaneous knockout is a draw. No capture, trainer XP or farming rewards. Use a separate three-trainer record.

For example, Alice targets Bob, Bob targets Cara, and Cara targets Alice. The server waits for all choices, resolves them in battle order, then asks for any required replacements and the next turn. If a chosen target is knocked out before the move resolves, the proposed default is that the move fails rather than hitting an opponent the player did not select. Spread moves and simultaneous knockouts require explicit Gen III compatibility tests.

A disconnected trainer should have a reconnect grace period and visible turn deadline, then forfeit without ending the remaining trainers' match. Forfeits and repeated polling must settle once.

The app currently wires rooms, battle requests, logs and the battlefield to two trainers. The pinned pokemon-showdown engine's sim/dex-formats assigns four players to freeforall/multi, two otherwise; declaring a three-person room alone does not create a correct three-sided battle. First prove a three-side Gen III adapter in isolation, including target mapping, spread damage, status/abilities/weather, eliminations, reconnects and exactly-once settlement in both server and local test engines. Do not silently add a fourth bot or reinterpret three-way as a two-versus-one battle.

The UI would need three named HP panels, clear target selection, three ready/waiting states and portrait/landscape layouts. The backend would need three authenticated invite/accept participants, per-trainer private requests and reconnect state.

Primary engine reference: https://github.com/smogon/pokemon-showdown/blob/master/sim/dex-formats.ts. Confirm against the pinned installed version before implementation.
