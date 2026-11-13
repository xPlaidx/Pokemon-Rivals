# Idle expeditions proposal — November 4, 2026

Status: implemented November 4, 2026, development build 3. The sections below retain the design history. This implementation note supersedes earlier “proposal”, “needs review” and “before shipping” wording in the historical sections.

## Implemented behavior and decisions

Shared deterministic resolver: shared/idle.js; guest @pkmn/sim remains offline, registered pokemon-showdown remains server-authoritative. Complete at the four-hour deadline, with 24 maximum scheduled encounters. Account due-session sweep runs every 15 seconds and load-time recovery handles restarts. Offline guests resolve on reopening against the original deadline.

Idle party condition is separate from active battle condition. Earned XP merges additively into the current collection; party order and box slots remain intact. Chain effects use current state in settlement order, without rewriting previous active encounters. One ball at 35% HP or below, with half the equivalent active catch probability. Reserve up to 24 balls, default up to ten Basic Balls; unused balls return. No-ball runs continue battles. Automatic evolution covers actual level-triggered Gen 1 catalog evolutions, restores HP and appears in the summary; other evolution methods are not fabricated. Fainting ends the simulated sequence early.

Progress before completion shows elapsed/remaining time and scheduled slots. Persistent final summaries show catches, shinies, evolutions, research, XP, candy, ball use, chain and party condition, with explicit acknowledgment. No closed-app notifications. Same-location active play uses another ticket without changing idle's deadline; changing active or idle destination settles the previous session first. Tests cover these behaviors, engine parity, API recovery and shiny retention.

## Confirmed by the user

- Idle expeditions are opt-in, cost one ticket and last up to four hours.
- One encounter every ten minutes; at most 24 encounters per session.
- Existing chains may be risked, with a clear warning at start.
- Idle encounters draw from the chosen location's available species, rather than forcing the tracked species.
- Offline progress and automatic battles/catch attempts are the intended experience; active play should be more effective.
- Opening the app, checking progress, playing actively in the same location and closing the app do not end or restart the idle expedition. Its original deadline stays fixed.
- Active play in the same location costs another expedition ticket through the normal active expedition entry. This does not purchase or extend idle time.
- Choosing a different expedition location ends the current idle session early. Ordinary navigation or viewing another destination card is not a location change.
- A full idle-party faint also ends the session early. These are the early termination conditions; running out of balls must not silently end the session.
- Show a summary popup on the first app entry after the idle timer ends; include evolutions. Early termination also produces a summary.
- Shiny encounters use the existing chain boost only when the encountered species matches the tracked species. All other species use the base 1/2048 chance. Idle does not reduce shiny appearance chances. These numbers remain hidden from players.
- Idle encounters resolve only when the four-hour window finishes, whether the app is open or closed. This supersedes the previous resolve-on-every-visit proposal.
- Opening midway shows a Progress Summary for elapsed time so far; closing again preserves the session and its original deadline.
- No closed-app shiny notifications. When the user opens the app, highlight any resolved idle shiny catches in the idle expedition Progress Summary. This supersedes earlier push/catch-time notification proposals. Completion-only resolution remains unchanged; do not infer incremental simulation from this notification change.
- Level-ups restore the normal increase in maximum HP. Evolutions between encounters grant a full HP heal and appear in the final summary.

## Recommended first version — still proposals

### Starting and stopping

Each expedition card offers Active and Idle choices without revealing encounter-pool lists. Idle setup shows duration, party, ball allowance, normal-pool behavior and chain warning. No Home Start Expedition shortcut.

One idle session at a time. Session starts at confirmation; first encounter at +10 minutes, last at +4 hours. No automatic restart. App open/close and progress checks preserve the session and its original deadline. While time remains, show a Progress Summary rather than the final summary. Under completion-only resolution, that panel can show elapsed/remaining time, location, party and scheduled encounter count, but must not invent caught Pokémon, rewards, evolutions or battle outcomes before simulation.

An active expedition in the same location spends its own ticket and leaves idle running. Closing the app after active play resumes the same idle session without another idle ticket. Entering an expedition at a different location settles completed idle encounters up to that action, ends the old idle session and records “Location changed.” Starting another idle session at that location costs its own ticket. Merely previewing a location, changing tabs or opening settings must not cancel anything. The previous early-stop/manual-collect workflow is superseded.

Proposed resource/concurrency model (needs review before implementation): snapshot the idle party's member IDs and maintain its battle condition separately from the active battle's transient condition. Active play must not accidentally heal idle HP, refill idle PP or restore spent idle balls. Both modes still commit ownership, XP, species changes, balls, research and chain through one ordered settlement ledger. Do not settle idle rewards merely because a manual battle begins. Completion-time idle results and a simultaneous manual battle need explicit ordering and conflict handling before shipping; never mutate an in-progress simulator instance or overwrite roster changes from a stale snapshot. Training, party changes and evolutions require the same treatment. This replaces the earlier blanket ban on concurrent active play; the exact conflict policy remains an implementation decision.

Let the player reserve a ball budget from their bag (default: up to ten Basic Balls; Great Balls only if explicitly selected). No automatic purchases or use beyond this allowance. Reserved balls cannot also be spent in active play; unused reservations return when the session ends. With no allotted balls remaining, continue auto battling without catch attempts. This can reset the chain and must be explained in setup.

The session ends at four hours, when the user actually changes expedition location, or when the entire idle party faints. No early stop merely for opening the app, playing actively in the same location, exhausting balls or changing mode. There is no permanent Pokémon death. Ending between encounters does not itself reset a chain; ending an unresolved encounter without a catch follows the ordinary chain-reset rule.

### Resolution algorithm

At completion (or an allowed early termination), simulate the scheduled encounter sequence in order, stopping at full idle-party faint. The timeline is one encounter per ten minutes, up to 24; these are simulated timestamps, not permission to grant rewards before the completion boundary. For each encounter:

1. Draw a species using the location's normal pool. Tracking must not force species in this mode. Use the existing shared chain boost only if the encountered species matches the tracked species; all other species use base 1/2048. Evaluate the chain state for this encounter in the ordered outcome sequence. Keep shiny appearance independent of the weaker auto-catch probability. Do not expose shiny probabilities.
2. Create a real Gen III wild battle using the same engine, levels and move legality as active play. Use a deterministic automated policy: select a legal damaging move using visible type effectiveness and accuracy; switch to a healthy teammate when required. Use a legal fallback if no damaging move exists. Retain idle party HP/status/PP between encounters during the session, with the progression exceptions below. No automatic full heal after each ordinary fight.
3. When the wild Pokémon reaches 35% HP or less, attempt one allotted ball. Its success probability is half the current active catch probability for the same ball, wild HP and shiny state. Keep the existing cap and modifiers inside the active calculation, then halve. This is a starting balance parameter, not an approved final value. A failed throw alone preserves the chain; the policy then finishes the battle, which resets the chain if it ends without a catch.
4. A wild faint before the throw counts as a defeat. Party defeat or a defensive turn limit counts as an unsuccessful encounter. Never invent an arbitrary battle win roll or automatically catch a shiny. A configurable defensive turn limit prevents endless status battles; an unresolved battle at that limit ends with no catch, no defeat research and a chain reset.
5. On a catch, reuse existing collection/duplicate/shiny, research and XP settlement. On an actual wild defeat, reuse defeat settlement. Record each outcome once in the result ledger, and apply rewards/resources once at session settlement; intermediate app visits do not grant them. A caught shiny is recorded durably for highlighting in the next available idle Progress Summary; an encountered-but-uncaught shiny is not reported as caught. No closed-app notification is sent.
6. Apply earned levels and eligible evolutions between encounters, then check whether the idle party can continue. Level-up HP follows Emerald stat recalculation: a conscious Pokémon gains the difference between its new and old maximum HP, capped at the new maximum. Example: 12/30 HP becomes 14/32 HP. Level-up does not revive a fainted Pokémon. Preserve status and remaining PP on level-up.
7. An eligible evolution recalculates stats and restores full HP as the user's Rivals rule. This full heal is custom behavior, not a claim that Emerald evolution fully heals. Record previous species, new species, level and encounter index for the summary. Eligibility must use actual catalog requirements: no auto-consuming evolution stones, inventing trade partners or bypassing friendship conditions. For a first implementation, automatic level-triggered evolution of conscious participants is proposed; stone/trade/choice evolution policy remains to be specified. Evolution full heal means HP restoration; status cure and PP restoration are not assumed. Stop immediately when a resolved encounter leaves the entire idle party fainted; do not create a later encounter or revive the party to bypass termination.

Catches still grant exactly 10 research, defeats exactly 6, and an encounter can never earn both. Failed throws, fleeing, timeout and party loss grant no research. Preserve level cap 50 and duplicate candy/XP behavior. Large research/candy output per ticket needs simulation and tuning before shipping; change session pacing/limits or catch policy rather than silently reducing the established research rewards.

### Chain behavior

Active and idle events affect one shared chain in their committed order. An idle result can therefore break a chain grown during active play when idle results settle. With completion-only settlement and concurrent active play, the exact shared-chain ordering must be fixed before implementation: no retroactive replacement of already observed active shinies or stale-snapshot overwrite. Incremental simulation with deferred rewards would require a separately approved timing change. Successful tracked-species catches extend or restart the chain. Catching another species or any encounter ending without a catch resets it. A new chain can grow later in the same session. Changing mode and closing/reopening do not reset it on their own. Idle mode is therefore poor for protecting a long chain: the normal species pool and weaker catches make breaks likely, not a rare edge case. Present that clearly rather than suggesting this is safe shiny farming.

Start warning example: “Idle encounters use this area's normal Pokémon. Catching another species or finishing an encounter without a catch resets your [species] chain of [count].” Show “Start idle expedition · 1 ticket” only after this explanation. Do not add shiny odds or pool lists to the UI.

### Offline architecture

Use a fixed four-hour completion boundary. Opening before it shows progress and leaves results unresolved; opening after it loads/resolves the completed result exactly once. If the app remains open, completion still happens at the same deadline. Location changes remain an explicit early-settlement exception. Full-party faint stops the simulated sequence early; with completion-only simulation, that stop cannot be discovered live before the simulation runs.

Registered accounts: persist server-owned start/end times, seed, party/resource reservation and an idempotent outcome ledger in SQLite. A scheduled server job is needed to resolve at the deadline while the client is closed; opening the app is also a recovery path for an overdue job. Commit results/resources/chain and pending-summary/notification events atomically. Never accept client-authored outcomes. App visits and retries cannot duplicate or reroll results.

Guests: retain @pkmn/sim and all state within rivals.guest.v1, without API calls or merging. A fully closed offline app cannot be guaranteed to execute JavaScript at the four-hour instant. Preserve the logical end time and resolve on the next execution opportunity, capped at that deadline, without creating extra encounters for the additional elapsed time. Do not claim exact closed-app computation or shiny-alert delivery for guests without a separate native execution/precomputation design. Save the seed and cursor, clamp negative elapsed time, and process bounded chunks without blocking UI. Device-controlled guest saves/clocks do not offer server anti-tamper guarantees.

### Progress, final summary and notifications

Opening the app before the deadline shows a Progress Summary of elapsed/remaining time and known session state without stopping the session or opening a final summary. With completion-only simulation, label elapsed ten-minute slots as scheduled encounters, not resolved catches or defeats. Active play in the same location remains available for another ticket. Closing again continues toward the original deadline.

At the first app entry/resume after the timer expires, resolve outstanding results and show a summary popup once. If the user is already playing when it expires, queue the summary until a safe UI boundary outside an active battle rather than covering battle controls. Early termination by location change or party faint also queues the final summary. Preserve a durable pending-summary flag until acknowledged so a crash or disconnect cannot lose it. Acknowledgment never awards rewards again.

Show time explored, completed encounters, catches, retained new/shiny Pokémon, evolutions (for example “Bulbasaur → Ivysaur, level 16”), duplicate rewards, research/XP, balls spent, party condition, stop reason and starting/current chain. An encounter history can explain the first chain break using what actually happened; do not reveal future pool lists. No early Stop and collect action or retroactive undo/reroll.

When the user opens the app, the idle expedition Progress Summary prominently lists any resolved shiny catches, including species and a shiny sprite. Preserve these results through relaunch and include them again in the final expedition summary. Do not send push or local shiny alerts while the app is closed, and do not request system notification permission for this feature. Use saved encounter IDs so retries cannot duplicate catches or rewards.

This notification decision does not change the approved completion-only simulation timing. Before completion, the Progress Summary shows time/known session state; it cannot report catches that have not been simulated. On the first app entry after completion (or allowed early settlement), resolve/load outcomes and highlight any shiny catches in that summary. No extra notification confirmation remains pending. Active catch feedback remains immediate within the game; no closed-app shiny alerts are introduced for active play either.

## Validation before implementation ships

- Zero/partial/exact/end-of-session time boundaries; no idle reward before completion or an allowed early termination; 24 maximum. Mid-session Progress Summary does not settle outcomes.
- Opening/checking/closing repeatedly preserves the deadline and session; same-location active entry consumes one additional active ticket and never restarts idle.
- Actual location changes settle and end the previous idle session; viewing cards does not.
- Active/idle concurrent party progression, resource reservation and chain events cannot overwrite or duplicate each other.
- Final summary appears once after completion/early termination, includes evolutions and survives reconnect/crash before acknowledgment.
- Resolved idle shiny catches are highlighted in the Progress Summary on app entry and retained in the final summary. No closed-app shiny notification, permission prompt, invented mid-session catch or duplicate reward.
- Level-up HP delta, no revival, level cap, evolution eligibility and full HP healing between encounters.
- No-ball sessions continue battling; a full idle-party faint ends the session immediately.
- Identical seed/snapshot produces identical results across local/server simulators.
- Party level/move rules, HP/PP attrition, forced switches, full party defeat and defensive timeout.
- Weaker catch sampling boundaries; one allotted ball maximum per encounter; no unauthorized Great Ball use.
- Every chain reset/preservation case, including breaks and new tracked catches within one session.
- Catch/defeat rewards once only, duplicate/shiny retention, box placement and level cap.
- Network reconnect/retry, concurrent requests, process restart, clock rollback and failed guest saves.
- Guest operation with all API traffic blocked.
- Production iPhone setup, stop/return summary, large text, safe areas and orientation; hardware smoke test.
- Simulate many sessions to compare rewards/ticket with active play before accepting balance parameters.

## Source check for level-up HP

Verified against the project's pinned Emerald source checkout: work/pokeemerald/src/pokemon.c, CalculateMonStats. It adds newMaxHP - oldMaxHP to current HP when current HP is nonzero, and leaves fainted Pokémon fainted. The user-requested full evolution heal is a separate Rivals rule; the Emerald evolution scene calls stat recalculation rather than guaranteeing a full heal.
