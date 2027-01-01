# Current release — December 31, 2026

[Explore the screenshot showcase](SHOWCASE.md).

| Channel | Version | Build |
| --- | --- | --- |
| Main | **5.11.0** | **642** |
| Beta | **5.11.1** | **644** |
| Shared game server | 5.11.1 | 643 |
| Web | 5.11.0 | 642 |

This is the public game showcase and screened reference for privately distributed releases. Main 5.11.0 promotes the approved Beta gameplay features; the web channel now follows Main releases.

## Beta 5.11.1

### Idle Expeditions

- Elite and Master everywhere: Once you defeat the Sinnoh Champion and fund the 10,000 RP Elite Expeditions project, every ordinary accessible idle destination supports Standard, Elite and Master. Existing entry costs, duration, catch boosts and cache limits are unchanged.
- Clear tier benefits: Choose a tier in the planner to compare tickets, duration, estimated encounters, catch chance and qualifying cache rewards. Destination buttons stay compact.

### Safari Zone

- Compact entrances: All four Safari locations show the practical run stats and Start button. The full location-specific field guide appears on first visit and can be reopened from the round information button.

### Battle Frontier

- Cleaner entry screens: Compact team and rental requirements remain visible while the full facility rules live in their information guide. First-time guide behavior is unchanged.

### World Tournament

- Clearer registration: Solo and friend tournament team selection show the details needed for the next step, with full format rules available from the information button.

### Co-op Research

- Rules guide: General membership and weekly rewards rules open on first visit and are always available from the information button. Eligibility, deadlines and claim controls stay visible.

### Interface

- Consistent information buttons: Round information controls use one shared style across the app. The compact Ascension information button sits in the picker header and opens rules without expanding the picker.

Verification: 14 current actual renderer smoke checks passed; prior approved runtime represented 25 targeted renderer and 15 backend checks. Signed native Beta and shared server verified; physical-device testing outstanding. Web and Main unchanged.

## Main 5.11.0

### Battle Pyramid

- Two daily challenges: Solo and Doubles co-op have separate shared daily seeds and independent BP-eligible first entries. Each first entry costs 1 Ticket, with free repeat climbs in that mode.
- Shared personal BP cap: Both modes draw from the same 120 daily floor BP allowance. An eligible trainer can climb with a repeat partner; each trainer’s entry, rewards and cap are tracked independently.
- Clear daily header: The date appears above the left-aligned seed label. Doubles has its own seed numbering, and each entry shows eligibility, reset time and remaining personal BP.
- Doubles information: Tap the information button beside Close for the full rules. The current seed, ticket, entry eligibility and remaining BP stay visible without opening it.

### Co-op Research

- Join this week: Eligible trainers may join midweek and start contributing immediately. A group project becomes active once three trainers enroll; prior contributions do not count toward a new group.
- Membership cooldown: Leaving takes effect at the next weekly reset. Spend seven full days outside a group before joining or creating another; the invitation and group screens show your eligibility date.
- Reward protection: Qualified rewards remain claimable during the following week, and each trainer can claim each weekly reward tier only once, even when group membership changes.

Verification: 6 fresh renderer checks passed; previous 22 renderer and 15 backend (5.10.1), 5 renderer and 12 backend (5.10.2) checks remain applicable to the identical runtime. Signed native Main and matching web release verified. Shared server unchanged. Physical-device testing remains outstanding.

## Main 5.10.0

### Competitive Teams

- Workbench: Open a new team, new build or import directly. Edit the three most recently added builds or your latest team from one compact hub.
- Manual editing: Rotom AI actions are removed from competitive team and build screens. Manual editing, sharing and importing remain; Pokémon details tools are unchanged.

### Battle Frontier

- Smooth rankings: Stable placeholders keep boards in place while data loads. Rapid switches show only the selected board, including retry after a failed request.

### Battle Pyramid

- Landscape: A compact expedition header, side-by-side route and team, and fitted room choices make better use of a wide screen without changing portrait play.
- Daily seed number: The entry hub shows the shared daily seed number and date, advancing once at Central midnight. Repeat climbs retain independent seeds.

### Battles

- Compact room controls: Collapse Battle Rooms to keep Stats visible. Join the only eligible room directly or choose explicitly among multiple rooms and seats.
- Consistent spacing: Friends and Battle Rooms have matching headers, the BP wallet has equal controls, and a clean divider separates venue cards.

Verification: 10 fresh renderer checks (7 feature smoke and 3 walkthrough viewport checks) passed; prior 38 runtime and 3 seed tests remain applicable because runtime source is identical to Beta 5.9.1. Signed native Main and matching web release verified. Shared server unchanged. Physical-device testing remains outstanding.

## Main 5.9.0

### Battle Pyramid

- Doubles co-op: Climb alongside a friend with independent Pokémon, rewards and supplies. Vote on the shared route, battle as partners and pause or resume the expedition together.
- Ascensions: Reach the summit with a starting trio to unlock A1–A10. Higher ranks offer stronger opponents, larger floor BP potential and summit bonuses. Expand the compact rank picker to review difficulty.
- Relics, rewards and shops: Discover 56 relics with permanent drop-pool unlocks, tactical rewards, premium rotating supplies and held items, paid training and move tutors.
- Expedition strategy: Store or transfer held items, use compact Bag tiles and fully recover surviving Pokémon after Act I and II Champions. Manage the searchable permanent starting-move library and loadout.
- Daily variety and route flow: Daily seeds rotate Champions, trainers, encounters and loot; earlier runs keep their saved rules. Choose a connected room directly, with pending actions prioritized ahead of the map.
- Progress and recap: See earned, at-risk and secured run BP distinctly, recruit catches to reserves and review relics, floor log, Act progress, final team and mastery milestones in the expedition recap.

### Battle Frontier

- Redesigned Battles hub: Centered gold BP wallet, compact venues and dedicated Battle Rooms and Stats. Larger Battle and Trade actions, active-trainer discovery and a shared Messages inbox.
- Rankings and Castle: Compare ordinary best streaks and career wins by format, Hall type records and verified Pyramid Ascension clears. Castle Doubles now awards 12 CP per win; Singles still awards 8.

### Pokémon details

- Nature and ability training: Use Nature Mints or Ability Pills directly from the Pokémon details. Choose a new nature from a dropdown, or switch unlocked traits for free without changing saved builds.

### Battle presentation

- Cartridge feedback: Status tags retain correct colors and Pokémon identity. Held-item activations, consumption, healing and recoil appear in actual battle dialogue; move names and resumed sprites remain readable.

### Safari

- Encounter odds: Time-window arrows identify Pokémon with higher normal encounter odds in Johto and the Great Marsh. Static zones retain area advantages; catch and encounter rules themselves are unchanged.

### Navigation

- Stable swipe-back: Battles cards retain their layout while dragging back from venues or stats. Cancel or complete without changing tab bar position, card sizing or saved scroll.

Verification: 33 backend smoke checks, 9 release metadata checks, 14 integrated renderer checks and 3 release-tour checks passed. Signed native Main and matching web release verified. Two extended older Pyramid UI fixtures did not pass; physical-device testing remains outstanding. Shared server unchanged.

## Main 5.8.1

- Battle Pyramid: roguelike branching paths over 30 floors and three Acts, a separate collection, permanent mastery and starting moves, named Elite trainers, daily seeded routes, 24 Boons and milestone-unlocked relics.
- Expedition flow: choose from six-member active/reserve rosters, recruit wild Pokémon, review the expanded event and reward choices, and track the expedition log. The recap presents floors cleared, Acts, final team, BP settlement and mastery progress.
- Battle Frontier: redesigned facilities and all-time friend rankings, six independent runs with shared ownership safeguards, ranked Seasons, and first-visit guides.
- Friend battles and messaging: expanded 3v3 and 6v6 team choices, unique held-item checks, targeting aligned with the battlefield, standard speed, expandable newest-first turn log and group reactions. Landscape spectating uses safe areas; messaging navigation and keyboard flow were improved.

## Beta 5.8.3 (includes 5.8.2)

- Ascensions: clear a climb with a starting trio to unlock A1–A10, with progressively more challenging battles and summit BP bonuses.
- Doubles co-op: invite a friend, choose a shared route and fight side by side, with individual expedition teams, supplies, rewards and records.
- Expedition strategy: expanded relic pool and milestones, paid training and tutors, held-item storage and transfers, compact bag, rare Revives and recovery after the first two Champions.
- Refined expedition interface: required actions before the map, relic-choice popups, collapsible completed room cards, sprite-only ball selection, clear recruitment into reserves, expandable expedition log and a more readable final recap.
- Daily seed variety: rotating Champions, trainers, encounters, shop inventory and rewards; saved expeditions retain their original rules. Correct cartridge status colors across battle formats.
- Web performance: compressed, fingerprinted JS/CSS and long-lived caching for those files; HTML and account APIs stay uncached.

5.8.3 verification: 205 backend checks and 25 browser checks passed; signed app and matching web deployment verified. Physical-device testing remains recommended.


## 5.8.1 screenshots

<p align="center"><img src="images/latest-5.8.1/recap.png" width="193" alt="Recap"><img src="images/latest-5.8.1/payout.png" width="193" alt="Payout"><img src="images/latest-5.8.1/summit.png" width="193" alt="Summit"></p>
<p align="center"><img src="images/latest-5.8.1/item.png" width="193" alt="Item"></p>
