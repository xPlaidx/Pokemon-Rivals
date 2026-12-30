# Current release — December 30, 2026

[Explore the full current-build screenshot showcase](SHOWCASE.md).

| Channel | Version | Build |
| --- | --- | --- |
| Main | **5.6.0** | **579** |
| Beta | **5.6.9** | **597** |
| Shared game server | 5.6.9 | 596 |

The public repository documents privately distributed releases. Main retains 5.6.0. Beta 5.6.9 adds a two-column Frontier, clear room rewards, slower Pyramid progression, automatic evolution moves and improved entry transitions. Earlier entries are historical.

## Beta 5.6.9 — build 597

**App and shared server**
- **Pyramid entry:** Your first daily climb costs 1 expedition ticket and remains eligible for BP and Season ranking. Repeat climbs are free; resuming never spends a ticket.
- **Slower Pyramid progression:** New climbs cap the three Acts at Lv. 25, 45 and 65; Elite and Champion difficulty follows the slower growth curve. Existing climbs retain their original progression.
- **Automatic evolution:** Pokémon with unambiguous free evolutions evolve after earned EXP. See their stat gains, and choose or skip a separate legal evolution move. Branch and shard evolutions remain optional.
- **Elite encounters:** New climbs feature named Gym Leaders from four regions with specialty-themed, randomized lineups and battle intros.

**App**
- **Frontier facilities:** Six compact two-column location cards, centered Free / 1 Ticket / Resume pills, and the best record for each facility. Goals, Passport, Rankings and Seasons stay above the locations.
- **Room rewards:** Short event descriptions and readable reward pills show actual supplies, recovery, trap damage, money, relics, learned moves and BP. Repeated BP labels are removed from repeat-climb screens.
- **Resume and navigation:** Resume an active saved climb directly. Follow connected nodes on the map without repeat destination text.
- **Pyramid details:** Tap or hold moves for familiar effect descriptions and current PP. No inset header shadow, ineligible supplies are dimmed when a Pokémon is selected, and Descend spacing is even.
- **Frontier guides:** Cleaner first-visit and manual how-to transitions, with one continuous backdrop and stable popup/header geometry across supported orientations.

**Verification:** 109 server tests and seven integrated guide transition browser checks passed; signed private OTA verified. Physical iPhone retesting remains recommended.

<p align="center"><img src="images/latest-5.6.9/frontier.png" width="193" alt="Frontier"><img src="images/latest-5.6.9/guide.png" width="193" alt="Guide"><img src="images/latest-5.6.9/resume.png" width="193" alt="Resume"></p>
<p align="center"><img src="images/latest-5.6.9/elite.png" width="193" alt="Elite"><img src="images/latest-5.6.9/growth.png" width="193" alt="Growth"><img src="images/latest-5.6.9/evolution.png" width="193" alt="Evolution"></p>
<p align="center"><img src="images/latest-5.6.9/event.png" width="193" alt="Event"><img src="images/latest-5.6.9/details.png" width="193" alt="Details"><img src="images/latest-5.6.9/supplies.png" width="193" alt="Supplies"></p>

## Beta 5.6.8 — build 595

**App and shared server**
- **Repeat climb variety:** The first ranked daily challenge shares a stable seed. Each free repeat climb gets a fresh private saved seed; paths use independent encounter and reward rolls, including shops, relics, events and capture outcomes. Existing active climbs keep their original deterministic content; repeat climbs cannot earn BP or ranked Season credit.
- **Pyramid nicknames:** Tap a Pokémon’s name for the same editor used in regular Rivals. Set a separate family nickname that persists through future climbs, recruitment and evolution, or clear it to use the species name. No owned Pokémon are renamed.

**App**
- **Capture choreography:** Smoothly restore an eligible defeated wild Pokémon after victory narration, then animate the ball throw, absorption, shakes and authoritative outcome. The ball disappears before breakout, remains visible on success, and zero-ball encounters remain fainted.
- **Cleaner climb controls:** Only one contextual bottom End run or Abandon run action; safe extraction preserves eligible BP, abandonment warns about unbanked BP. Removed redundant carry-forward text; compact Expedition details.
- **Expedition results:** Segmented floor progress, best floor, Champions, relics, secured BP, family mastery rows, unlocks and expandable run-money breakdown. Distinct safe extraction, abandonment and summit receipts.
- **Run item targeting:** Tap a team member to select it without changing the battle lead; tap again for details. Use compatible supply tiles directly, or choose a move for Ether.
- **Familiar details:** Regular Pokémon identity layout, nickname editor and native nature/ability popups now appear in Pyramid, with run-only item costs and legal options.
- **No BP labels:** Repeat climbs are identified by No BP rather than a separate mode label; they still advance permanent collection and mastery.

**Verification:** 111 exact release engine/API tests passed, 19 final integrated browser checks passed, signed app/widget and private OTA verified. Across 700 seeded maps, same-kind branch encounter duplicates decreased from 100% to 0.91%; Vulpix appeared 7 times out of 1,874 first-floor sampled encounter draws. Shop stock, weighted rarity and catch odds remained consistent with configured rates. Physical iPhone motion and keyboard retesting remain recommended.

<p align="center"><img src="images/latest-5.6.8/Repeat-climb.png" width="193" alt="Repeat climb"><img src="images/latest-5.6.8/Climb-controls.png" width="193" alt="Climb controls"><img src="images/latest-5.6.8/Extraction-receipt.png" width="193" alt="Extraction receipt"></p>
<p align="center"><img src="images/latest-5.6.8/Item-target.png" width="193" alt="Item target"><img src="images/latest-5.6.8/Pyramid-nickname.png" width="193" alt="Pyramid nickname"><img src="images/latest-5.6.8/Nature-popup.png" width="193" alt="Nature popup"><img src="images/latest-5.6.8/Capture-motion.png" width="193" alt="Capture motion"></p>

## Beta 5.6.7 — build 593

**App and shared server**
- **Pyramid capture:** Eligible defeated wild Pokémon reappear in the battle arena with normal Poké Ball animation and authoritative outcomes; unresolved catches can be restored. Wild encounters no longer have an opposing trainer throw.
- **Frontier Friend Rankings:** Compare ordinary all-time streaks by facility and format with accepted friends. Pyramid best-floor rankings include practice. Season competition remains separate; ties share placement and historical scores are conservative when ordinary and ranked history cannot be distinguished.

**App**
- **Pyramid presentation:** Flatter floor summaries, a compact capture card, ball-count pill, centered catch/flee odds, and a dash when no BP is earned. The route map distinguishes past, current and reachable next rooms; Full Act map opens in a popup. The original team selection screen stays unchanged.
- **Facility guides:** Each facility displays its how-to guide on first entry; reopen via the information button. Acknowledgement leads to setup, not an automatic paid run.
- **Frontier cards:** Consistent single-column tiles retain names, entry status and records, without redundant descriptions or Pyramid collection/run-type labels. Two-column concepts remain unimplemented.
- **Season rankings:** Uses the familiar themed in-game selector.
- **Messages:** Native keyboard stays open during a back swipe from a conversation to inbox Search, without discarding drafts.

**Verification:** 97 release-candidate server tests passed, along with 25 guide and compatibility browser checks, prior integrated Pyramid and Messages checks, production build, app/widget signature and OTA verification. Physical iPhone keyboard and capture animation retesting remains recommended.

<p align="center"><img src="images/latest-5.6.7/Frontier-cards.png" width="193" alt="Frontier cards"><img src="images/latest-5.6.7/Facility-guide.png" width="193" alt="Facility guide"><img src="images/latest-5.6.7/Friend-rankings.png" width="193" alt="Friend rankings"></p>
<p align="center"><img src="images/latest-5.6.7/Pyramid-capture.png" width="193" alt="Pyramid capture"><img src="images/latest-5.6.7/Pyramid-map.png" width="193" alt="Pyramid map"><img src="images/latest-5.6.7/Season-selector.png" width="193" alt="Season selector"></p>

## Beta 5.6.6 — build 591

**App and shared server**
- **Battle Pyramid:** A dedicated collection starts with Charmander, Squirtle and Bulbasaur. Catch defeated wild Pokémon to permanently unlock their base families, even if you keep your current team.
- **Daily climb:** Everyone shares a seeded 30-floor map with three Acts. Only the first valid climb each day awards BP and Season credit; unlimited free practice still advances permanent mastery.
- **Choose your path:** Branching randomized rooms, trainer and Elite battles, shops, recovery, events, and Champions at floors 10, 20 and 30. Bank BP at checkpoints, and pause/resume without losing the run.
- **Rewards:** Catch defeated wild Pokémon before you choose one of three encounter rewards. Common, Uncommon and Rare rewards have distinct colors and weighted drop rates.
- **Pyramid mastery:** Family milestones permanently improve starting IVs and unlock natures, abilities and remembered moves. Select legal unlocked traits before the climb.
- **Starter supplies:** Four automatic kit tiers improve medicines and Poké Balls through demanding permanent milestones. Discover 41 unique run-only relics; review discoveries and kit progress in the Relic Journal.
- **Pyramid entry:** A compact popup shows your last-used team, starter kit, daily BP eligibility and separate Collection and Relic Journal buttons. Select Team, drag cards to reorder, then Start Climb.
- **Pyramid Seasons:** Track monthly Pyramid rankings in Friends and All Trainers. Existing featured Season goals also remain available.
- **Team order:** Reorder selected rosters before locking across Friend Battles, Frontier facilities, saved competitive teams and tournament registration.
- **Performance:** Smaller Pyramid turn responses, clearer post-battle growth summaries, and reliable capture, reward, and saved-climb recovery.

**Verification:** 93 integrated engine/API and Season tests passed, plus focused browser playthroughs, signature and asset verification. Physical iPhone and long human Act III testing remain outstanding.

<p align="center"><img src="images/latest-5.6.6/Pyramid-entry.png" width="193" alt="Pyramid entry"><img src="images/latest-5.6.6/Pyramid-collection.png" width="193" alt="Pyramid collection"><img src="images/latest-5.6.6/Pyramid-team.png" width="193" alt="Pyramid team"></p>
<p align="center"><img src="images/latest-5.6.6/Pyramid-map.png" width="193" alt="Pyramid map"><img src="images/latest-5.6.6/Pyramid-capture.png" width="193" alt="Pyramid capture"><img src="images/latest-5.6.6/Pyramid-rewards.png" width="193" alt="Pyramid rewards"></p>
<p align="center"><img src="images/latest-5.6.6/Pyramid-mastery.png" width="193" alt="Pyramid mastery"><img src="images/latest-5.6.6/Pyramid-relics.png" width="193" alt="Pyramid relics"><img src="images/latest-5.6.6/Pyramid-seasons.png" width="193" alt="Pyramid seasons"></p>

## Beta 5.6.5 — build 589

**App + shared server**
- **Battle Pyramid:** The Sinnoh Champion unlock no longer requires a Silver Frontier Mark. All other entry rules and rewards remain unchanged.

**App**
- **Research Projects:** Oak's Lab progress summary comes first, followed by active requests and a clear divider before long-term projects. Removed redundant Daily/Permanent headings and the claimed-request drawer.
- **Co-op:** Prefetch project data on Research entry; the displayed real project remains visible during updates. A slow cold connection shows a neutral placeholder, and failures can be retried. Account data remains isolated.
- **Friend rooms:** Open a compact invite sheet with portraits, online-first availability and individual Invite buttons. Pending and unavailable friends are marked; a sent invite can be cancelled from the seat.
- **Messages:** Keyboard interruption no longer leaves a shifted swipe surface. Returning to the inbox preserves search, scroll position and header actions.
- **Message badges:** The unread count fits inside Battles and active-battle header controls, including 99+.

All six changes passed the combined production build; 35 integrated server/cache tests and 15 Messages browser checks passed, alongside focused Pyramid, Co-op and room invite browser tests. Physical iPhone navigation still needs retesting. Shared server 5.6.5 (588); Main remains 5.6.0 (579).

<p align="center"><img src="images/latest-5.6.5/Projects.png" width="193" alt="Projects"><img src="images/latest-5.6.5/Coop-refresh.png" width="193" alt="Coop refresh"><img src="images/latest-5.6.5/Pyramid-unlock.png" width="193" alt="Pyramid unlock"></p>
<p align="center"><img src="images/latest-5.6.5/Friend-invite.png" width="193" alt="Friend invite"><img src="images/latest-5.6.5/Invite-sent.png" width="193" alt="Invite sent"><img src="images/latest-5.6.5/Messages-inbox.png" width="193" alt="Messages inbox"><img src="images/latest-5.6.5/Unread-badge.png" width="193" alt="Unread badge"></p>

## Beta 5.6.4 — build 587

**App + shared server**
- **Cooperative Research:** Private groups of 3–4 friends can complete rotating weekly projects. Standard, Advanced and Master objectives and rewards vary; individual contributions determine reward eligibility. Daily requests are now at the top of Projects.
- **Battle Pyramid:** Three Acts spanning 30 floors. Start with three owned Pokémon or builds in their earliest form at level 5. Earn EXP, learn and swap moves, evolve, equip items, recruit defeated wild Pokémon and progress through branching room choices. Keep run-only supplies and money separate from your collection.
- **Pyramid progression:** Act Champions on floors 10, 20 and 30; one persistent Boon at each Act start; unique passive Relics. Elite battles, shops, recovery and random events. Bank up to 120 BP at checkpoints (subject to the shared daily cap). Nature/ability changes only affect the current run.
- **Day Care (app):** Small corner X withdraws a Pokémon immediately, without losing its held item or queued egg. Gender symbols remain; slot labels are removed.

The integrated new modes passed 101 targeted server checks and 19 browser checks; the Day Care update passed 11 browser checks. Signed app and widget verified; shared server 5.6.4 (586). Main remains 5.6.0 (579). Physical iPhone and a complete human 90-room run remain to be tested.

<p align="center"><img src="images/latest-5.6.4/Projects.png" width="193" alt="Projects"><img src="images/latest-5.6.4/Cooperative-research.png" width="193" alt="Cooperative research"><img src="images/latest-5.6.4/Day-care.png" width="193" alt="Day care"></p>
<p align="center"><img src="images/latest-5.6.4/Pyramid-boons.png" width="193" alt="Pyramid boons"><img src="images/latest-5.6.4/Pyramid-champion.png" width="193" alt="Pyramid champion"><img src="images/latest-5.6.4/Pyramid-relic.png" width="193" alt="Pyramid relic"><img src="images/latest-5.6.4/Pyramid-shop.png" width="193" alt="Pyramid shop"></p>

## Beta 5.6.3 — build 585

**App only:**
- **Battle presentation:** Existing controls stay visible but inactive throughout damage, faint animation and battle narration. Replacement choices and outcome indicators appear only when their events have been presented, including in doubles, multiplayer and restored battles.
- **Messages:** Chat layout follows native keyboard opening and closing, ignores duplicate or stale frame updates, and keeps the header and composer aligned; sending keeps keyboard focus and drafts.

The battle and messaging regression suites passed, including 10 battle timeline checks, 9 Messages browser checks, native iOS compilation and two integrated renderer checks. The physical iPhone keyboard animation still needs retesting. No server restart is required; the shared server stays 5.6.2 (583), and Main remains 5.6.0 (579).

<p align="center"><img src="images/latest-5.6.3/Faint-animation.png" width="193" alt="Controls remain during faint"><img src="images/latest-5.6.3/Replacement.png" width="193" alt="Replacement selection after faint"><img src="images/latest-5.6.3/Messages-layout.png" width="193" alt="Stable Messages conversation"></p>

## Beta 5.6.2 — build 584

**App + server:** Accurate switch rejection messages preserve the battle engine's reason. Trapping is explained only in the battle dialogue; no duplicate control alert. Taunt alone does not prevent switching.

**App improvements:**
- Centered Battle Rooms titles. When all lineups lock, both trainers enter automatically from Battles; a Battle Ready popup offers Enter or Later elsewhere without interrupting active encounters or Messages.
- After the six-Pokémon reveal, only the six locked Pokémon/builds appear for private lineup and lead order. No extra Collection or Competitive tabs.
- Friend battles and spectating share 1.25× playback across formats; solo settings are unchanged.
- Max selects the useful family candies for the selected EV stat, capped by stock and available capacity. Use applies the selection.
- Sending keeps the native iOS keyboard open and preserves edits while a message is sending.

30 focused server tests and 6 current-build browser checks passed, plus the earlier combined battle-room, Messages and interface regression suites. The signed app and widget were verified; shared server 5.6.2 (583) is active. Main remains 5.6.0 (579). Physical iPhone keyboard animation still needs a device retest.

<p align="center"><img src="images/latest-5.6.2/Battle-ready.png" width="193" alt="Battle Ready popup"><img src="images/latest-5.6.2/Private-lineup.png" width="193" alt="Locked roster"><img src="images/latest-5.6.2/Candy-Max.png" width="193" alt="Candy Max"></p>

## Beta 5.6.1 — build 582

**App + server:** Full-team 6v6 Singles and Doubles alongside 3v3 Singles and 4v4 Doubles. Choose Single match or Best of Three, then team size inside the preview roster. Competitive opens first, builds lock on reveal, and the shorter roster instructions expand via an information button. Portrait build cards use two compact columns. Existing Triples and Quads remain unchanged.

**App improvements:** Continue is above Rest in portrait (left in landscape) in Frontier; rename an imported competitive build before saving; successful item use gives a bottom notification and haptic feedback without an extra confirmation; Move Learner searches all compatible sources including Tutor and Day Care, with the header visible above the keyboard.

15 combined browser and 6 focused server/unit checks passed. App and widget signed and verified; shared server 5.6.1 (581) is active. Both players need the updated app for 6v6. Main remains 5.6.0 (579).

<p align="center"><img src="images/latest-5.6.1/Friend-roster.png" width="193" alt="Full-team roster"><img src="images/latest-5.6.1/Build-picker.png" width="193" alt="Compact build picker"><img src="images/latest-5.6.1/Move-search.png" width="193" alt="Global move search"></p>

## Rivals 5.6.0 — Main and Beta

**Main build 579 · Beta build 580 · shared server build 577.** The latest tested Beta is promoted to Main, and Beta receives the same marketing version with its own signed build. No server restart is required.

- **Expedition Focus:** Optional Training, Wildlife and Resource Focus for Standard, Elite and Master trips after Sinnoh Champion; earned EVs and candies, shiny/IV/egg bonuses, RP, money and supplies scale with tier.
- **Competitive fairness:** Idle Pokémon remain reserved across all battle modes; fewer friend-derived Tower opponents retain exact saved builds; ranked Seasons use generated opponents only. Frontier Doubles progression and Silver Brains are more approachable while Gold, Singles, rewards and rental sets remain unchanged.
- **Messages:** Searchable friend/group inbox, unread counts and optional Home shortcut, in-battle access, native iOS keyboard on first tap and smoother back swipes. Seasonal notices wait until the Messages screen is closed.
- **Trainer ID:** Collectible trainer showcase with achievements, collection and badge summaries, quick legacy links, collapsible detail and cosmetic controls, centered Customize.
- **Pokérus:** Active infections expire after 1–4 local midnights everywhere, including storage; active neighboring battle-party members can spread it and new carriers receive their own countdown. Permanent double EVs and Memories remain. Status pill no longer has extra description.
- **Interface polish:** Consistent collection corner marks, Journal readiness badges, smoother next-battle transitions, accurate What's New illustrations.

The release uses the verified 5.5.6 gameplay runtime unchanged; both packages independently signed and verified. Twelve promotion-specific browser checks passed, including the full illustrated update on three screen sizes, with the previous Beta's 52 server/unit checks and 19 UI checks plus real iOS simulator QA retained.


<p align="center"><img src="images/latest-5.6.0/Trainer-ID.png" width="193" alt="Trainer ID"><img src="images/latest-5.6.0/Messages.png" width="193" alt="Native Messages"><img src="images/latest-5.6.0/Pokerus.png" width="193" alt="Pokérus rotation"></p>

## 5.5.6 · Beta · build 578 · Trainer ID, Messages and Pokérus

**Messages (app):** First tap opens the genuine iOS keyboard. Swiping back with the keyboard open dismisses it and restores the real inbox; a second swipe returns to the same Home scroll position without shifting the permanent header. Seasonal announcements wait until Messages closes. Drafts remain intact.

**Trainer ID (app):** A collectible trainer profile emphasizes portrait, title, level, achievements, Pokédex, badges and shiny collection. Hall of Fame, Trophy Room and Adventure Log are immediately accessible. Progress, preferences, account details and cosmetic purchases are organized in collapsible groups; Customize is centered at the bottom. Existing cosmetics and unlocks remain.

**Pokérus (app + server):** Newly infected Pokémon have their own 1–4 local-midnight countdown. Boxed Pokémon cannot transmit infection but continue counting down. Players can rotate freshly infected Pokémon through their party to sustain the chain, and cured Pokémon permanently retain double battle EVs. Separate idle expedition teams spread only among themselves. The detail screen shows only its active/cured status pill; Memories and collection icons remain. Existing spontaneous infection rate is unchanged.

52 combined server/unit tests and 19 browser checks verified, including one test-fixture retry. An actual iOS 27 simulator XCTest confirmed the one-tap native keyboard and both back swipes. Main app remains 5.5.0 (build 567), shared server 5.5.6 (build 577) is active. No further restart required.


<p align="center"><img src="images/latest-5.5.6/Messages-Keyboard.png" width="193" alt="Native iOS keyboard"><img src="images/latest-5.5.6/Trainer-ID.png" width="193" alt="Trainer ID showcase"><img src="images/latest-5.5.6/Pokerus.png" width="193" alt="Pokérus status pill"></p>

## 5.5.5 · Beta · build 576 · Frontier Doubles and native Messages

**App:** Native iOS text entry in Messages removes the web-form arrow/Done toolbar. The system keyboard provides suggestions, emoji, dictation and rounded corners. Interactive back swipe reveals the real inbox or returns to the preserved game screen; drafts are retained and the keyboard settles before navigation.

**Shared server (5.5.5, build 575):** Early Frontier Doubles opponents in Tower, Castle and Arcade use gentler training, items and coordinated tactics, increasing progressively with rounds. Silver Brain battles are less abrupt. Factory early AI is more approachable without changing rental sets, stats or trades. Singles, Gold Brains, exact saved friend builds, rewards and player Pokémon are unchanged.

144 server/unit checks and 6 browser UI checks passed; native iOS simulator compilation passed. Physical-device keyboard and swipe retesting remains recommended. Main app remains 5.5.0 (build 567). The server update is active on both channels; no further restart is required.


<img src="images/latest-5.5.5/Messages-Inbox.png" width="193" alt="Updated Messages inbox"><img src="images/latest-5.5.5/Messages-Back-Swipe.png" width="193" alt="Interactive conversation back swipe">

## Beta 5.5.4 — Messages and readiness

- **Messages:** Search conversations with friends and groups, view the latest message and time, and see unread counts. The dedicated full-screen conversation uses game-themed bubbles, grouped dates, a pinned composer, and the existing reactions, quick replies, drafts and mute controls.
- **Battle access:** Open the envelope during a solo or Frontier battle, in portrait or landscape. Closing Messages returns to the same fight without a battle action.
- **Unread counts:** Battles tab and message buttons display unread counts. A separate social indicator remains for other notifications. Add the optional Messages Home card in Customize Home.
- **Journal:** The Home card counts ready uncaught legendary investigations and claimable quest rewards; caught rematches do not create a persistent ready badge.
- **What's New:** Align highlights with calibrated release screenshots; older uncalibrated images no longer show guessed rectangles.
- **Expedition Focus:** Removed the “Postgame” wording; eligibility and rewards are unchanged.

<p align="center">
<img src="images/latest-5.5.4/Messages-Inbox.png" width="193" alt="Inbox with search, message previews and unread badges">
<img src="images/latest-5.5.4/Messages-Conversation.png" width="193" alt="Full-screen chat">
<img src="images/latest-5.5.4/Messages-Home.png" width="193" alt="Optional Messages Home card">
<img src="images/latest-5.5.4/Journal-Ready-Badge.png" width="193" alt="Journal readiness badge">
</p>

## Beta 5.5.3 — Expedition Focus and Frontier balance

Complete **Expedition Specialization** for 12,000 RP after becoming Sinnoh Champion. Choose one optional focus for an idle expedition, at no additional ticket cost:

| Focus | Standard | Elite | Master |
| --- | --- | --- | --- |
| Training, per Pokémon | +32 EVs, 4 family candies | +48 EVs, 6 family candies | +64 EVs, 8 family candies |
| Shiny pursuit | 2× odds | 3× | 4× |
| IV specimens | 1 perfect IV | 2 | 3 |
| Egg search | 25% bonus Rare Egg | 50% | 100% |
| Research | +600 RP | +1,200 RP | +2,000 RP |
| Money | +₽25,000 | +₽50,000 | +₽80,000 |
| Field supplies | 8 Rare Candies; 10% Silver Bottle Cap | 14; 20% | 22; 35% |

Training selects one stat for every expedition Pokémon. Pokérus doubles extra earned EVs, within existing limits. Shiny pursuit and perfect IV effects apply per encounter; shiny odds remain subject to the existing 1-in-25 cap. Training, egg and resource completion bonuses require a full trip with at least 16, 24 or 36 encounters, respectively. Existing tier rewards and catch mechanics remain intact.

<p align="center">
<img src="images/latest-5.5.4/training.png" width="193" alt="Individual training stat selection">
<img src="images/latest-5.5.4/wildlife.png" width="193" alt="Wildlife focus">
<img src="images/latest-5.5.4/resources.png" width="193" alt="Field supply focus">
</p>

**Tournament fairness:** Ordinary Tower opponents target 85% generated NPCs, 10% community builds, and 5% visiting friend AI when eligible. Ranked Seasons exclude friend-derived opponents. A legal friend-derived build retains its exact moves, IVs, EVs, ability, nature, item and appearance at the standard Tower level 50 regardless of difficulty.

**Idle reservations:** Pokémon assigned to either active trip cannot participate in other battles, including competitive and friend battles. Saved builds remain intact and can be used when the Pokémon returns.

<p align="center">
<img src="images/latest-5.5.4/away-builds.png" width="340" alt="Two away builds disabled while a third remains selectable">
<img src="images/latest-5.5.4/away-pokemon.png" width="340" alt="Away Pokémon with disabled Add to team button">
</p>

## Beta 5.5.1 — Collection and Hunt transition

Favorite, shiny, Pokérus and held-item indicators sit behind the sprite in their respective corners, above level and IV totals. The next-battle transition holds the field until the new arena is ready.

<p align="center">
<img src="images/latest-5.5.4/Collection-indicators.png" width="193" alt="Collection tile indicators">
<img src="images/latest-5.5.4/Messages-Battle-Tower.png" width="193" alt="Battle Tower portrait">
</p>

## Main 5.5.0 — Previous stable channel

Main includes the previous Frontier expansion, Seasons schedule, Hyper Training economy, Elite/Master expeditions, expanded goals and Research Exchange, organized Journal, competitive builds and teams, cinematic spectator mode, battle intro and berry timing improvements, Safari continuous search, faster reward claims, and recovery for stranded Hunt encounters. Main 5.5.0 specifically fixes Hunt summary recovery and next-battle handoffs. The additional Beta app changes above have not yet been promoted.

The first ranked Frontier Season starts January 1, 2027. Each scheduled monthly season offers up to 300 BP from season goals in addition to regular battle rewards, with rotating additional rewards. Ranked entry is daily; ordinary Frontier progress remains separate.

## Testing and distribution

Latest Beta passed 23 targeted server/unit checks and 21 compiled browser checks, including chat delivery, unread status, private group membership, keyboard viewport changes, returning to battles, expeditions and illustration alignment. Physical device playtesting continues. A swipe-back/keyboard transition glitch on iOS was reported after this release; it is under investigation.

All screenshots use synthetic test data. Update through **Settings → App updates** or the private install link supplied to your registered device. No signed IPA, personal save, credentials or private installer URL are provided here.

[Full changelog](../CHANGELOG.md) · [Game guide](GAME_GUIDE.md) · [Installation](INSTALLATION.md)
