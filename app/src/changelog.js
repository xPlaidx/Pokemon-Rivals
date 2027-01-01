// Player-facing release notes, newest first. Add an entry for every IPA build:
// the "What's Changed" popup shows every entry newer than the last version the
// player has seen. `version` matches MARKETING_VERSION (e.g. "0.27").
// For new releases use "Feature / Short title: One or two short sentences."
// Repeat the exact feature name on related notes, including OTA notes, to render one shared section.
import { TOWN_MAPS_ENABLED } from "./town-map-data.js";
export const changelog = [
  {"version": "5.11.1", "items": ["Idle Expeditions / Elite and Master everywhere: Once you defeat the Sinnoh Champion and fund the 10,000 RP Elite Expeditions project, every ordinary accessible idle destination supports Standard, Elite and Master. Existing entry costs, duration, catch boosts and cache limits are unchanged.", "Idle Expeditions / Clear tier benefits: Choose a tier in the planner to compare tickets, duration, estimated encounters, catch chance and qualifying cache rewards. Destination buttons stay compact.", "Safari Zone / Compact entrances: All four Safari locations show the practical run stats and Start button. The full location-specific field guide appears on first visit and can be reopened from the round information button.", "Battle Frontier / Cleaner entry screens: Compact team and rental requirements remain visible while the full facility rules live in their information guide. First-time guide behavior is unchanged.", "World Tournament / Clearer registration: Solo and friend tournament team selection show the details needed for the next step, with full format rules available from the information button.", "Co-op Research / Rules guide: General membership and weekly rewards rules open on first visit and are always available from the information button. Eligibility, deadlines and claim controls stay visible.", "Interface / Consistent information buttons: Round information controls use one shared style across the app. The compact Ascension information button sits in the picker header and opens rules without expanding the picker."]},
  {"version": "5.11.0", "consolidatesSince": "5.10.0", "items": ["Battle Pyramid / Two daily challenges: Solo and Doubles co-op have separate shared daily seeds and independent BP-eligible first entries. Each first entry costs 1 Ticket, with free repeat climbs in that mode.", "Battle Pyramid / Shared personal BP cap: Both modes draw from the same 120 daily floor BP allowance. An eligible trainer can climb with a repeat partner; each trainer\u2019s entry, rewards and cap are tracked independently.", "Battle Pyramid / Clear daily header: The date appears above the left-aligned seed label. Doubles has its own seed numbering, and each entry shows eligibility, reset time and remaining personal BP.", "Battle Pyramid / Doubles information: Tap the information button beside Close for the full rules. The current seed, ticket, entry eligibility and remaining BP stay visible without opening it.", "Co-op Research / Join this week: Eligible trainers may join midweek and start contributing immediately. A group project becomes active once three trainers enroll; prior contributions do not count toward a new group.", "Co-op Research / Membership cooldown: Leaving takes effect at the next weekly reset. Spend seven full days outside a group before joining or creating another; the invitation and group screens show your eligibility date.", "Co-op Research / Reward protection: Qualified rewards remain claimable during the following week, and each trainer can claim each weekly reward tier only once, even when group membership changes."]},
  {"version": "5.10.2", "items": ["Co-op Research / Join this week: Eligible trainers may join midweek and start contributing immediately. A group project becomes active once three trainers enroll; prior contributions do not count toward a new group.", "Co-op Research / Membership cooldown: Leaving takes effect at the next weekly reset. Spend seven full days outside a group before joining or creating another; the invitation and group screens show your eligibility date.", "Co-op Research / Reward protection: Qualified rewards remain claimable during the following week, and each trainer can claim each weekly reward tier only once, even when group membership changes."]},
  {"version": "5.10.1", "items": ["Battle Pyramid / Two daily challenges: Solo and Doubles co-op have separate shared daily seeds and independent BP-eligible first entries. Each first entry costs 1 Ticket, with free repeat climbs in that mode.", "Battle Pyramid / Shared personal BP cap: Both modes draw from the same 120 daily floor BP allowance. An eligible trainer can climb with a repeat partner; each trainer\u2019s entry, rewards and cap are tracked independently.", "Battle Pyramid / Clear daily header: The date appears above the left-aligned seed label. Doubles has its own seed numbering, and each entry shows eligibility, reset time and remaining personal BP.", "Battle Pyramid / Doubles information: Tap the information button beside Close for the full rules. The current seed, ticket, entry eligibility and remaining BP stay visible without opening it."]},
  {"version": "5.10.0", "items": ["Competitive Teams / Workbench: Open a new team, new build or import directly. Edit the three most recently added builds or your latest team from one compact hub.", "Competitive Teams / Manual editing: Rotom AI actions are removed from competitive team and build screens. Manual editing, sharing and importing remain; Pok\u00e9mon details tools are unchanged.", "Battle Frontier / Smooth rankings: Stable placeholders keep boards in place while data loads. Rapid switches show only the selected board, including retry after a failed request.", "Battle Pyramid / Landscape: A compact expedition header, side-by-side route and team, and fitted room choices make better use of a wide screen without changing portrait play.", "Battle Pyramid / Daily seed number: The entry hub shows the shared daily seed number and date, advancing once at Central midnight. Repeat climbs retain independent seeds.", "Battles / Compact room controls: Collapse Battle Rooms to keep Stats visible. Join the only eligible room directly or choose explicitly among multiple rooms and seats.", "Battles / Consistent spacing: Friends and Battle Rooms have matching headers, the BP wallet has equal controls, and a clean divider separates venue cards."], "consolidatesSince": "5.9.0"},
  {"version": "5.9.1", "items": ["Competitive Teams / Workbench: Open a new team, new build or import directly. Edit the three most recently added builds or your latest team from one compact hub.", "Competitive Teams / Manual editing: Rotom AI actions are removed from competitive team and build screens. Manual editing, sharing and importing remain; Pok\u00e9mon details tools are unchanged.", "Battle Frontier / Smooth rankings: Stable placeholders keep boards in place while data loads. Rapid switches show only the selected board, including retry after a failed request.", "Battle Pyramid / Landscape: A compact expedition header, side-by-side route and team, and fitted room choices make better use of a wide screen without changing portrait play.", "Battle Pyramid / Daily seed number: The entry hub shows the shared daily seed number and date, advancing once at Central midnight. Repeat climbs retain independent seeds.", "Battles / Compact room controls: Collapse Battle Rooms to keep Stats visible. Join the only eligible room directly or choose explicitly among multiple rooms and seats.", "Battles / Consistent spacing: Friends and Battle Rooms have matching headers, the BP wallet has equal controls, and a clean divider separates venue cards."]},
  {"version": "5.9.0", "consolidatesSince": "5.8.1", "items": ["Battle Pyramid / Doubles co-op: Climb alongside a friend with independent Pokémon, rewards and supplies. Vote on the shared route, battle as partners and pause or resume the expedition together.", "Battle Pyramid / Ascensions: Reach the summit with a starting trio to unlock A1–A10. Higher ranks offer stronger opponents, larger floor BP potential and summit bonuses. Expand the compact rank picker to review difficulty.", "Battle Pyramid / Relics, rewards and shops: Discover 56 relics with permanent drop-pool unlocks, tactical rewards, premium rotating supplies and held items, paid training and move tutors.", "Battle Pyramid / Expedition strategy: Store or transfer held items, use compact Bag tiles and fully recover surviving Pokémon after Act I and II Champions. Manage the searchable permanent starting-move library and loadout.", "Battle Pyramid / Daily variety and route flow: Daily seeds rotate Champions, trainers, encounters and loot; earlier runs keep their saved rules. Choose a connected room directly, with pending actions prioritized ahead of the map.", "Battle Pyramid / Progress and recap: See earned, at-risk and secured run BP distinctly, recruit catches to reserves and review relics, floor log, Act progress, final team and mastery milestones in the expedition recap.", "Battle Frontier / Redesigned Battles hub: Centered gold BP wallet, compact venues and dedicated Battle Rooms and Stats. Larger Battle and Trade actions, active-trainer discovery and a shared Messages inbox.", "Battle Frontier / Rankings and Castle: Compare ordinary best streaks and career wins by format, Hall type records and verified Pyramid Ascension clears. Castle Doubles now awards 12 CP per win; Singles still awards 8.", "Pokémon details / Nature and ability training: Use Nature Mints or Ability Pills directly from the Pokémon details. Choose a new nature from a dropdown, or switch unlocked traits for free without changing saved builds.", "Battle presentation / Cartridge feedback: Status tags retain correct colors and Pokémon identity. Held-item activations, consumption, healing and recoil appear in actual battle dialogue; move names and resumed sprites remain readable.", "Safari / Encounter odds: Time-window arrows identify Pokémon with higher normal encounter odds in Johto and the Great Marsh. Static zones retain area advantages; catch and encounter rules themselves are unchanged.", "Navigation / Stable swipe-back: Battles cards retain their layout while dragging back from venues or stats. Cancel or complete without changing tab bar position, card sizing or saved scroll."]},
  {"version": "5.8.6", "items": ["Navigation / Battles swipe-back: Swipe back from Frontier, World Tournament, Competitive Teams and Battle Stats without the Battles cards changing size or stacking.", "Navigation / Stable gesture layout: The bottom tab bar remains anchored while the previous screen is revealed, with the same layout and scroll position when you release."]},
  {"version": "5.8.5", "items": ["Battles / Streamlined venues: A centered Battle Points wallet and distinct compact Frontier, Tournament and Competitive Teams cards make the Battles tab easier to scan.", "Battles / Friends & rooms: Larger Battle and Trade controls, a common Messages inbox, and a dedicated Battle Rooms and Battle Stats panel.", "Battles / Add friends: Find recently active eligible trainers directly under the Friends header, or add by exact trainer name.", "Pokémon details / Nature & ability: Unlock natures with a Nature Mint from the details screen using a dropdown, and unlock a legal alternate ability with an Ability Pill. Previously unlocked traits switch freely; saved builds stay unchanged.", "Battle Frontier / Friend rankings: Compare lifetime ordinary best streaks and career wins by format, Hall type records, and highest cleared Pyramid floor and Ascension. Ranked Seasons stay separate.", "Battle Frontier / Castle Doubles: Earn 12 Castle Points per win instead of 8. Singles stays at 8; prices and accumulated CP are unchanged.", "Safari / Encounter odds: Arrows now identify Pokémon that have higher normal encounter odds at the current time in Johto and the Great Marsh. Static zones show genuine area advantages; catch and encounter rules are unchanged."]},
  {"version": "5.8.4", "items": ["Battle Frontier / BP Shop: A larger centered gold BP balance, with earning rules tucked into the information button.", "Battle Pyramid / Ascension: A centered rank badge shows unlocked progress clearly; choose difficulty in Select Team.", "Battle Pyramid / Team selection: Collapse Ascension to its rank badge; view opponent strength, available ranks and BP potential when expanded.", "Battle Pyramid / Expedition header: Matching Ascension and run-money widths, and a single four-part BP strip with a gold secured balance.", "Battle Pyramid / Mastery and loadout: Streamlined progress and traits, direct starting-move editing, searchable move library and reorder controls.", "Battle presentation / Held-item dialogue: Berry consumption, healing, recoil, stat/status items and activations appear in cartridge dialogue in engine order."]},
  {"version": "5.8.3", "items": ["Battle Pyramid / Daily seeded variety: Rotating Champions and explorers, fresh encounter teams and loot profiles, with existing climbs preserved.", "Battle Pyramid / Expedition flow: Required choices and room outcomes take priority; completed shops, events and recovery collapse so the map is next.", "Battle Pyramid / Capture and rewards: Weakened wild Pokémon remain visible; compact sprite-only ball selection, clear reserve recruitment, distinct relic choices and expandable log details.", "Battle Pyramid / Expedition polish: Consistent BP position, clearer Ascension info and compact co-op readiness cards.", "Battle Pyramid / Expedition recap: Redesigned battle result and detailed recap, clearer BP settlement and lost BP, final team summary, relic milestone artwork and streamlined mastery.", "Battle presentation / Restored cartridge status tag colors across battle formats."]},
  {"version": "5.8.2", "items": ["Battle Pyramid / Ascensions: Clear a climb with a starting trio to unlock ranks A1–A10. Higher ranks offer larger floor BP potential and summit bonuses.", "Battle Pyramid / Expanded loot: Discover 12 additional relics, new floor rewards, premium rotating shop stock, paid training and move tutors.", "Battle Pyramid / Run bag: Tap item tiles to use supplies. Store or transfer held items and keep the previous item when replacing equipment.", "Battle Pyramid / Room flow: Pending choices take priority above the map; relic choices open as popups. Completed Day Care choices collapse. Surviving expedition Pokémon fully recover after Act I and II Champions.", "Battle Pyramid / Balance: Field Medic heals 4% in new climbs; previous climbs keep their original boon effect.", "Battle Pyramid / Doubles co-op: Invite a friend to climb together, vote on a shared route, fight as partners, and manage individual Pokémon, rewards and supplies. Pause and resume the same expedition.", "Battle presentation / Status pills: HP cards keep the correct status indicator attached to the Pokémon across switches, re-entry and all battle formats. Evolution move names and resumed sprites display correctly."]},
  {"version": "5.8.1", "items": ["Battle Pyramid / Expedition results: Distinct defeat, extraction and summit recaps show floors cleared, Act progress, Champions, relics, boons and the final team.", "Battle Pyramid / BP payout: Checkpoint BP is reserved for the current expedition, then transferred to your main BP wallet when the run ends. Act boons appear before the map.", "Friend battles / Fair lineups: Held items must be unique within your team. Resolve conflicts using the Battle Tower item picker without changing stored builds.", "Friend battles / Battle flow: Spread moves animate once, target buttons match battlefield positions, normal text and 1.25× playback are restored. The header shows the turn timer, with an expandable newest-first recap.", "Friend battles / Spectating: Landscape layouts now respect safe areas.", "Messages / Navigation: Swipe back from inside the conversation and use the header back arrow. Keyboard and draft continuity are preserved."]},
  {"version": "5.8.0", "consolidatesSince": "5.7.4", "items": ["Battle Pyramid / Single-step ascent: Choose the next connected room on the map and enter it in one step, without returning through a second screen.", "Battle Pyramid / Lineup: Fainted active Pokémon move to reserves following victory. Choose healthy replacements before ascending.", "Battle Pyramid / Expedition log: Review rewards, growth, catches and encounters grouped by floor, without a redundant reward card.", "Battle Pyramid / Expedition details: Secured BP stays in the header; Earned and At risk sit beneath Ascend. Inspect current relics and read clean evolution stat tiles.", "Messages / Group chat and keyboard: React to group messages with familiar emoji and live counts. Swipe back from a conversation to inbox Search without dismissing the keyboard.", "Friend battles / Spectating: Standard view with viewpoint selection, and access to an existing shared group chat without leaving the battle. The cinematic option has been removed."]},
  {"version": "5.7.4", "items": ["Battle Pyramid / Relic milestones: 44 relics, 32 available to start. Permanently unlock twelve future drops through completed climbs and Champion milestones.", "Battle Pyramid / Summit and rewards: No unusable reward choices after the final Champion. Better late-floor relic selection and clearer activation feedback. Existing climbs preserve their saved rules.", "Battle Pyramid / Supply shops: Rotating stock and quantity, cleaner catch and floor receipts, staircase glyphs and secured BP in the floor header.", "Battle Pyramid / Move comparison: Standard move cards show current PP and confirm replacement. More readable route, floor and result details.", "Interface / Regional handoffs: Persistent action buttons, landscape layout and improved light-mode readability.", "Interface / Day Care and settings: Link to required Oak research, fit Bag and Pokémart controls, separate celebrations from reduced motion, and show optional notices on Home.", "What’s New / Feature groups: Related updates appear under shared feature headers in prompts and history, with calibrated walkthrough highlights."]},
  {"version": "5.7.3", "items": ["Pyramid Boons: Choose from 24 distinct blessings, including battle, recovery, reserve training, capture and economy effects. New climbs offer different choices each Act.", "Relics: Choose one of two after Elites, one of three after every Champion, and occasionally discover relic choices in Mystery Events.", "Pyramid Collection: Search by Pokémon or nickname and filter by type and mastery rank. Cleaner entry hub keeps collection and relic counts aligned.", "Battle rewards: Gold money, cyan team EXP, and a gold BP pill distinguish earned rewards. Growth cards identify individual Pokémon; checkpoint totals and the expedition lineup use consistent spacing.", "Existing climbs retain their saved boon and relic rules; new climbs use the expanded rewards."]},
  {"version": "5.7.2", "items": ["Battle Pyramid roster: Recruit up to six Pokémon and choose three active battlers between rooms. Reserves grow at half EXP; a defeated active lineup ends the climb.", "Wild recruits: More varied encounters, useful legal moves, and full HP and PP when recruited. Compare recruits against your entire roster before choosing.", "Revives: Much rarer, without a hard cap. Plan your reserves and recovery rooms carefully.", "Day Care: Find optional rooms to train a living reserve, teach a legal move, or recover HP and PP. One service per visit.", "Expedition interface: Horizontal roster rows with Edit lineup next to Active battlers, detailed recruitment comparisons, and standard move cards in Day Care."]},
  {"version": "5.7.1", "items": ["Parallel Frontier runs: Keep independent saved runs across all six facilities. Save and pause in battle, then return to the same turn. An owned Pokémon can only be registered in one facility at a time.", "Pyramid Collection: The entry hub prioritizes your collection and quick access to your last-used team's saved loadouts. Team selection is unchanged.", "Friends: Messages moves into the Friends card header. Your Wishlist is centered at the bottom, with Pokémon beneath it.", "Battle controls: Larger move cards and tighter spacing make better use of available portrait space. Forced switches retain cartridge narration without a redundant heading."]},
  {"version": "5.7.0", "consolidatesSince": "5.6.0", "items": ["Introducing the Battle Pyramid: A new roguelike adventure in the Battle Frontier. Build your team, choose your path, and conquer 30 floors across three Acts, each ending with a powerful Champion.", "Explore: Randomized branching paths, wild encounters, named Elite Trainers, 18 Mystery Events, recovery rooms and supply shops.", "Build your run: Choose one of three rewards after battles, discover 41 passive relics, learn moves, evolve your Pokémon and manage limited supplies.", "Grow your collection: Begin with the three Kanto starters and permanently unlock new Pokémon by catching them during climbs.", "Master your Pokémon: Earn permanent progression, unlock natures, abilities and complete base-form starting movesets, and upgrade your starter kit through challenging milestones.", "Compete: A shared daily challenge with BP rewards, unlimited free repeat climbs and monthly Season rankings.", "Battle Frontier Redesign: A streamlined two-column facility layout, first-time guides, clearer run status and all-time Friend Rankings.", "Friend Battles & Competitive Play: Expanded 3v3 and 6v6 battle options, improved team selection and streamlined competitive builds.", "General Improvements: Improved battle animations, navigation, performance and overall stability."]},
  {"version": "5.6.11", "items": ["What’s New highlights: Restored precisely positioned cyan highlights across 81 recent walkthrough illustrations, and made a calibrated highlight a requirement for future releases. Screenshots remain aligned in portrait, narrow screens and landscape.", "Pyramid rewards: Reward choices clearly identify moves, held items, supplies and utility. Compact Floor Reward receipts identify the recipient and what changed, and permanent starting-move unlocks use less space.", "Mystery Events: Discover 18 different themed events with weighted rewards, hazards and recovery. New climbs avoid repeated events and crowded descriptions, while existing climbs preserve their original rules."]},
  {"version": "5.6.10", "items": ["Frontier cards: Resume has a cyan pill and outline. All six tiles stay the same size. Active-run options provide help and safe retirement; Castle and Arcade preparation appears in a popup.", "Pyramid entry: Last-used team is shown in compact horizontal rows with sprites, types, ranks and order. Team selection is unchanged.", "Reward details: Pokémon sprites identify reward recipients. Held items and moves explain their actual Generation IV effects before selection and after receipt, including move stats.", "Switch controls: The incoming Pokémon's Fight controls return as the send-out finishes, remaining inactive until the opposing turn completes. Forced replacements do not grant an additional attack.", "Act I balance: New climbs offer stronger, legal depth-appropriate moves and an early useful attack option when your team is under-equipped. Elite trainers retain their challenge and existing climbs keep their reward rules.", "Permanent Pyramid movesets: Mastery unlocks every legal base-form level-up move in progressively harder tiers. Configure and save one to four ordered starting moves for each family from its details page. At Lv. 5, the exact saved moveset starts future climbs; existing climbs and stronger later Move Memories remain intact."]},
  {"version": "5.6.9", "items": ["Frontier facilities: Six compact two-column location cards, centered Free / 1 Ticket / Resume pills, and the best record for each facility. Goals, Passport, Rankings and Seasons stay above the locations.", "Pyramid entry: Your first daily climb costs 1 expedition ticket and remains eligible for BP and Season ranking. Repeat climbs are free; resuming never spends a ticket.", "Slower Pyramid progression: New climbs cap the three Acts at Lv. 25, 45 and 65; Elite and Champion difficulty follows the slower growth curve. Existing climbs retain their original progression.", "Automatic evolution: Pokémon with unambiguous free evolutions evolve after earned EXP. See their stat gains, and choose or skip a separate legal evolution move. Branch and shard evolutions remain optional.", "Elite encounters: New climbs feature named Gym Leaders from four regions with specialty-themed, randomized lineups and battle intros.", "Room rewards: Short event descriptions and readable reward pills show actual supplies, recovery, trap damage, money, relics, learned moves and BP. Repeated BP labels are removed from repeat-climb screens.", "Resume and navigation: Resume an active saved climb directly. Follow connected nodes on the map without repeat destination text.", "Pyramid details: Tap or hold moves for familiar effect descriptions and current PP. No inset header shadow, ineligible supplies are dimmed when a Pokémon is selected, and Descend spacing is even.", "Frontier guides: Cleaner first-visit and manual how-to transitions, with one continuous backdrop and stable popup/header geometry across supported orientations."]},
  {"version": "5.6.8", "items": ["Pyramid variety: Every repeat climb gets a fresh saved seed. Different branches have independent encounter, loot, shop, relic and capture rolls. Ranked daily routes remain shared and existing climbs retain their saved rolls.", "Pyramid capture: A defeated wild Pokémon smoothly reappears after victory, then the ball throw, absorption, shakes and breakout or capture play cleanly. Successful balls remain visible and failed balls disappear before the Pokémon returns.", "Pyramid extraction: One contextual end action at the bottom; safe extraction banks eligible BP while abandonment warns about unbanked BP. Shorter Expedition details and no redundant carry-forward text.", "Climb results: Redesigned summaries show floor progress, Champions, relics, secured BP, per-Pokémon mastery and unlocks, and expandable run-money details.", "Team item targeting: Tap a team Pokémon to select it, tap again for its details. Use valid run supplies directly on the selected Pokémon; Ether opens a move picker. Your battle lead stays unchanged.", "Pyramid Pokémon details: Uses the same nickname editor and nature/ability dialogs as regular Pokémon details. Name a Pyramid family separately; nicknames persist into future climbs, recruitment and evolution.", "Repeat climbs: No BP is shown in entry, battle and results. Unlimited free repeat climbs still advance permanent collection and mastery, without ranked credit."]},
  {"version": "5.6.7", "items": ["Pyramid captures: Eligible wild Pokémon reappear after defeat, then use the regular Poké Ball throw and shake animation. Wild encounters no longer have an opposing trainer send them out. Saved encounters restore safely.", "Pyramid results: Clearer floor rewards, one compact capture card, ball count, aligned catch and flee chances, and team growth. No BP eligibility label; a dash indicates no BP reward.", "Pyramid routes: Previous rooms are muted, the current path is highlighted, and reachable next rooms use amber dashed outlines. Full Act map opens in a popup. Improved spacing without changing team selection.", "Frontier Friend Rankings: Compare ordinary best streaks by facility and format with accepted friends. Pyramid ranks all-time best floors, including practice. Season records remain separate.", "Frontier guides: Each facility explains its rules on first entry, with an info button to review later. Closing the guide does not start a run or charge entry costs.", "Frontier cards: Consistent compact single-column cards retain facility names, entry status and records. Removed redundant descriptions and Pyramid run-type/collection labels.", "Season rankings: The board selector now matches other in-game controls.", "Messages: Keep the native iOS keyboard open during a back swipe from a conversation to the inbox; unsent drafts remain intact."]},
  {"version": "5.6.6", "items": ["Battle Pyramid: A dedicated collection starts with Charmander, Squirtle and Bulbasaur. Catch defeated wild Pokémon to permanently unlock their base families, even if you keep your current team.", "Daily climb: Everyone shares a seeded 30-floor map with three Acts. Only the first valid climb each day awards BP and Season credit; unlimited free practice still advances permanent mastery.", "Choose your path: Branching randomized rooms, trainer and Elite battles, shops, recovery, events, and Champions at floors 10, 20 and 30. Bank BP at checkpoints, and pause/resume without losing the run.", "Rewards: Catch defeated wild Pokémon before you choose one of three encounter rewards. Common, Uncommon and Rare rewards have distinct colors and weighted drop rates.", "Pyramid mastery: Family milestones permanently improve starting IVs and unlock natures, abilities and remembered moves. Select legal unlocked traits before the climb.", "Starter supplies: Four automatic kit tiers improve medicines and Poké Balls through demanding permanent milestones. Discover 41 unique run-only relics; review discoveries and kit progress in the Relic Journal.", "Pyramid entry: A compact popup shows your last-used team, starter kit, daily BP eligibility and separate Collection and Relic Journal buttons. Select Team, drag cards to reorder, then Start Climb.", "Pyramid Seasons: Track monthly Pyramid rankings in Friends and All Trainers. Existing featured Season goals also remain available.", "Team order: Reorder selected rosters before locking across Friend Battles, Frontier facilities, saved competitive teams and tournament registration.", "Performance: Smaller Pyramid turn responses, clearer post-battle growth summaries, and reliable capture, reward, and saved-climb recovery."]},
  {"version": "5.6.5", "items": ["Battle Pyramid: Unlock as soon as you become Sinnoh Champion. A Silver Frontier Mark is no longer required; all other run rules, rewards and existing marks remain unchanged.", "Research: Oak's Lab progress summary comes first, active requests next, and the longer projects below a clear divider. Removed redundant Daily/Permanent headings and the claimed-request drawer.", "Co-op Research: Prefetch on entry and keep real project progress visible during refresh. Slower first connections show a neutral placeholder instead of a flashing loading message; retries stay available.", "Friend rooms: Tap Invite friend for a compact sheet with trainer portraits and online status. Send directly from the friend row; pending, unavailable and already-joined friends cannot be duplicated.", "Messages navigation: Back swipes remain stable if the keyboard interrupts the gesture; the inbox restores its prior search, scroll position and header actions.", "Message badges: Unread counts sit within the top edge of Battles and active battle header buttons, including 99+ counts."]},
  {"version": "5.6.4", "items": ["Co-op Research: Form a private group of 3–4 friends. Weekly projects rotate objectives, difficulty and prizes. Each member contributes a minimum to qualify; claim earned milestones individually.", "Research: Daily requests now sit above permanent Projects. New Co-op tab tracks invites, weekly progress, personal contribution and claimable rewards.", "Battle Pyramid: A 30-floor roguelike across three Acts. Bring three Pokémon/builds, start at their earliest form at Lv. 5 and grow through battles, evolution, moves and held items.", "Pyramid rooms: Choose branching battles, Elite encounters, supply shops, recovery and random events. Earn run-only Pokédollars, buy supplies and recruit defeated wild Pokémon with earned balls.", "Pyramid progression: Champions at floors 10, 20 and 30; select a run-long Boon at each Act start and collect Relics. Bank BP at checkpoints; up to 120 BP per full clear, subject to daily cap.", "Pyramid details: Inspect HP, stats, nature, ability, moves and held items between rooms. Rare Nature Mints and Ability Pills change only your current run. Continue is directly below the Floor card.", "Day Care: Tap the small X on a Pokémon card to withdraw immediately. Redundant slot/gender labels are removed; the compact gender symbols and held items remain."]},
  {"version": "5.6.3", "items": ["Battle presentation: Fight and other controls stay visible and inactive until damage, faint animations and battle text finish. The replacement picker appears only afterward, including in doubles, multiplayer and restored battles.", "Messages: Chat layout now follows the iOS keyboard’s opening and closing animation, keeping the header and composer aligned and avoiding duplicate or stale frame jumps. Sending retains focus and drafts."]},
  {"version": "5.6.2", "items": ["Battle Rooms: Centered format titles, with both players automatically entering after the last lineup locks. If you leave Battles, a Battle Ready popup offers Enter or Later without interrupting active battles or messages.", "Private lineup: After the six-Pokémon reveal, pick only from those six locked Pokémon/builds. Lead and slot order are clear; no extra Collection or Competitive tabs.", "Friend battles: Players and spectators now use the same 1.25× playback across all formats. Solo battle speeds are unchanged.", "Battle switching: Displays the actual reason a switch is rejected. A trapped Pokémon's message appears only in battle dialogue, without a duplicate control alert. Taunt alone does not prevent switching.", "EV training: Tap Max to select the most useful family candies for your chosen stat, limited by stock and the remaining EV capacity. Tap Use to apply them.", "Messages: Send with the native iOS keyboard kept open. The conversation stays anchored, and edits typed while sending remain in the next draft."]},
  {"version": "5.6.1", "items": ["Friend battles: Choose 3v3 or 6v6 in Singles, and 4v4 or 6v6 in Doubles inside the preview roster. Both support single matches and Best of Three. Competitive opens first; builds lock on reveal.", "Battle picker: Compact two-column portrait build cards and an information button for roster rules. Collection and saved teams still work.", "Frontier: Continue is above Rest in portrait, and to its left in landscape.", "Build imports: Edit the imported build name before saving without changing its loadout.", "Item feedback: A small bottom notification with haptic feedback confirms successful use, including nature mints and ability pills. No extra confirmation tap.", "Move Learner: Search across all compatible move sources, including Tutor and Day Care. Header stays visible above the keyboard."]},
  {"version": "5.6.0", "items": ["Expedition Focus: Unlock optional Training, Wildlife and Resources focus after Sinnoh Champion. Choose targeted EV training, shiny/IV/egg hunts or research, money and supplies. Rewards scale by trip tier.", "Competitive fairness: Pokémon on idle expeditions cannot enter other battles. Ordinary Tower uses fewer friend builds and preserves exact loadouts. Ranked Seasons exclude friend-derived opponents.", "Frontier Doubles: Tower, Castle and Arcade opponents ramp up more gradually; Silver Brains are less punishing. Factory early AI is gentler. Gold Brains, Singles, player Pokémon and rewards are unchanged.", "Messages: Dedicated searchable friend/group inbox with unread counts, reactions and drafts. Open Messages from Home or during solo/Frontier battles without leaving the fight.", "Native Messages: One tap opens the iOS keyboard without the web toolbar. Back swipes restore the inbox and game screen, including the Home header; seasonal notices wait until Messages closes.", "Trainer ID: A collectible profile features portrait, titles, level, accomplishments, badges and collection. Legacy links are prominent; preferences, cosmetics and account details collapse; Customize sits at the bottom.", "Pokérus: Infection expires after 1–4 local midnights, even in storage. Only adjacent battle-party members can spread it; new carriers get their own countdown. Permanent double EVs and Memories remain.", "Collection and Journal: Favorite, shiny, Pokérus and held-item marks occupy four corners behind sprites. Details show the Pokérus status pill alone. Journal Home badge counts ready legendary investigations and rewards.", "Battle transitions and What's New: Keep the old battlefield covered until the next is ready, avoiding duplicate reveals; release highlights align with the actual illustrated UI."]},
  {"version": "5.4.1", "items": ["Hunt recovery: If a saved Hunt summary blocks an active encounter, resume that encounter, then collect all banked rewards. No progress is discarded or extra encounter started.", "Battle entry: Keep the existing transition covered until the next arena has rendered its first frame, preventing an empty-field flash or duplicate reveal."]},
  {"version": "5.3.3", "items": ["Connection recovery: Recover interrupted or malformed profile and battle reads without losing the current battle. Safe reads retry once; battle actions are never automatically replayed.", "Stability diagnostics: Improved local reload and connection history to help diagnose unexpected returns to Home.", "Idle expeditions: Lightweight checks reduce data transfer while ongoing trips remain unchanged; the app refreshes fully when needed.", "Server performance: Skip redundant database writes when the saved player state has not changed."]},
  {"version": "5.3.2", "items": ["Cinematic spectating: Expanded neutral stadium cinematography and move-specific attack artwork, with the same 1× playback in portrait and landscape.", "Battle intros: Full-color legendary reveals and longer special trainer, AI and Champion entrances. Cartridge battle send-out follows the cinematic.", "Berry timing: See the initial attack and HP damage before healing berries activate and restore HP. Resist berries retain their normal timing.", "Pokérus: Distinct active and cured markers, dated infection history in Memories, and a permanent 2× EV-training benefit explanation."]},
  {"version": "5.3.1", "items": ["Settings: Cleaner groups, consistent spacing and easier access to frequently used options.", "Competitive play: Saved builds and teams remain available while your real Pokémon are on idle expeditions. Trips and their Pokémon are not changed by competitive battles.", "Bag limits: Fixed-price supply crates and Special Orders can be bought even with a full Bag; overflow is lost. Max and Restock only charge for items that fit.", "Spectating: Watch a neutral cinematic stadium or classic view at 1× speed, with a post-match winner screen.", "Friend battles: Lock Pokémon builds and held items at the initial pick-six stage; lineup selection and order remain editable after the reveal. Player and spectator playback use 1× speed.", "Training Camp: Pick an eligible boxed Pokémon with the full Collection picker.", "Safari: Keep searching the same area through empty walks and item or egg finds without leaving the encounter screen; unavailable action buttons are greyed out.", "Reward claims: Journal and Goals Claim All batch rewards into one request. Single claims and Safari responses transfer less repeated data.", "Performance and recovery: Bound large Collection searches to 48 results per page, reduce repeated network responses and requests, and restore the last valid screen or battle after supported reloads."]},
  {"version": "5.3.0", "consolidatesSince": "5.2.0", "items": ["Endgame progression: 33 new stages extend existing Goals after becoming Sinnoh Champion, with larger rewards across the existing milestone chains.", "Elite Expeditions: Research unlocks Elite and Master idle tiers with additional encounters, 25% and 50% higher catch probability, and tier-specific completion caches.", "Goals, Journal and Research: Organized categories, completed archives, live reset countdowns, centered actions and clearer milestone layouts.", "Research Exchange: Habitat Scanner in Field Supplies; targeted Rare Eggs and regional Legendary Eggs in Egg Research. New exchanges have no daily or weekly cap.", "Premium services: Pokémart crates and training camp; optional permanent Trainer ID cosmetics purchased with Pokédollars.", "Competitive builds: Capacity expands as you save builds. Search by build or Pokémon name and filter by type.", "Battle Bag: Select an eligible Pokémon to use one item directly during battle. Move-specific items still let you choose the move.", "Battle reliability: Recover stranded encounters, use the current Battles screen, keep status indicators visible, retain both forced replacement choices and restore missing Truant dialogue."]},
  {"version": "5.2.2", "items": ["Double replacements: Rapid taps after two Pokémon faint are retained in order; prevent duplicate and stale replacement choices.", "Battle presentation: Recover from an unavailable HUD canvas or a failed double-battle animation without blocking the next action.", "Truant: Slaking now displays the loafing-around dialogue on the correct turn, without changing its battle mechanics."]},
  {"version": "5.2.1", "items": ["Goals and Journal: New organized categories, distinct milestone cards, completed archives, live reset countdowns, centered actions and shiny-chain pills.", "Endgame Goals: 33 new stages extend existing goal chains after becoming Sinnoh Champion.", "Elite Expeditions: Unlock with 10,000 RP and Sinnoh Champion. Elite adds encounters with 25% higher catch probability; Master adds more with 50% higher catch probability. Earn tier caches.", "Research Exchange: Habitat Scanner targets an eligible species; targeted Rare Eggs cost 6,000 RP, regional Legendary Eggs cost 12,000 RP. No new daily or weekly exchange limit.", "Premium Services: Pokémart supply crates and training camp, plus permanent optional Trainer ID cosmetics.", "Competitive Builds: Capacity grows automatically as builds are saved. Search by build or Pokémon name and filter by type.", "Battle Bag: Use one item directly by selecting an eligible Pokémon during battle.", "Battle fixes: Remove the legacy empty Battle Arena, recover stranded encounters, and keep active Pokémon status indicators visible in cartridge battle HUDs."]},
  {"version": "5.2.0", "items": ["Idle expeditions: Save up to three preferred ball types and quantities, plus bike use, in Settings. Specialty balls use their actual catch mechanics, including one opening Quick Ball throw.", "Parallel expeditions: Complete the 10,000 RP research project after your first Pokémon League victory to unlock two concurrent trips. Teams and supplies remain separate.", "Safari Zone: Keep Searching continues in the same area for one step without returning to the map.", "Landscape battles: Full-width commands, readable move cards and scrollable, nonoverlapping summaries. Rest is on the left and Continue is on the right.", "Battle Castle: Open the service desk directly after a win. Battle Hall: Types beaten shows lifetime progress across normal runs."]},
  {"version": "5.1.0", "items": ["Christmas Special Delivery: Claim a guaranteed shiny Rare Egg, 25 Rare Candies, 100,000 Pokédollars, 5,000 RP, a Master Training Candy and a permanent Holiday 2026 keepsake once through January 1.", "Winter Theme: Gentle snowfall and snowy Home cards through Sunday night, December 27 at midnight Central. Reduced Motion is respected."]},
  {"version": "5.0.0", "consolidatesSince": "4.18.0", "items": ["Battle Frontier Seasons: Twelve monthly challenges begin January 1, 2027. Free daily ranked entry, seasonal leaderboards, rotating rewards and seven-day announcements. Lifetime progress stays intact.", "Hyper Training: Silver Cap 25 BP, Gold Cap 100 BP, Nature Mint and Ability Pill 40 BP, Macho Brace 15 BP. New Rusty Bottle Cap, Master Training Candy and Competitive Training Kit.", "Battle Frontier: 42 curated Doubles teams, shuffled to avoid repeat opponents within each round.", "Battle fixes: Slaking can act immediately when switching back in. Solar Beam and other charge-up moves restore first-turn dialogue.", "Special Orders: Live daily reset countdown.", "Rare Candy: Current and projected levels update as you change quantities.", "Pokédex search: Search by Pokémon name or Dex number, including seen-but-uncaught Pokémon. Existing filters stay in place.", "Hunt: Fixed a freeze when enabling Hunt after a completed encounter; Next Encounter now starts the next battle normally."]},
  {"version": "4.19.2", "items": ["Pokédex search: Search by Pokémon name or Dex number, including seen-but-uncaught Pokémon. Existing filters stay in place.", "Hunt: Fixed a freeze when enabling Hunt after a completed encounter; Next Encounter now starts the next battle normally."]},
  {"version": "4.19.1", "items": ["Frontier Seasons: Twelve monthly challenges begin January 1, 2027. Free daily ranked entry, seasonal leaderboards, rotating rewards and seven-day countdowns. Lifetime Frontier progress stays intact.", "Hyper Training: Silver Cap 25 BP, Gold Cap 100 BP, Nature Mint and Ability Pill 40 BP, Macho Brace 15 BP. Add Rusty Bottle Cap, Master Training Candy and Competitive Training Kit.", "Battle Frontier: 42 curated Doubles teams, shuffled to avoid repeat opponents within a round.", "Battle fixes: Slaking can act immediately when switching back in. Solar Beam and other charge-up moves restore first-turn dialogue.", "Special Orders: Live daily reset countdown.", "Rare Candy: Current and projected levels update as you change quantities."]},
  {"version": "4.18.0", "items": ["Incubator accelerator: Added clear spacing between the visual incubators and RP summary, with the selected egg’s progress note separated.", "Home Eggs: Incubators follow their physical slot order, including empty slots. Progress and rarity follow the correct egg.", "Evolution checklist: Rare Candy, Evolve and Find sit on the right beside the Pokémon and its requirement, saving vertical space."]},
  {"version": "4.17.0", "items": ["New Collection filter: Find individual Pokémon acquired in the last 24 hours. The filter combines with search and other filters and updates as Pokémon age out.", "Incubator accelerator: Tap the actual incubator to select its egg, with physical slot order preserved. No visible slot numbers.", "Hunt egg picker: Select an empty incubator and tap an egg in a visual grid without leaving the paused hunt.", "Hunt summary: Collect & continue is highlighted; Collect & run again remains available as a secondary action."]},
  {"version": "4.16.0", "items": ["Navigation: The tab bar stays hidden while the on-screen keyboard is open and returns to its normal position after dismissal.", "Collection: If no Pokémon match your search or filters, only the no-results card is shown; the party, box and selection controls return when matches exist."]},
  {"version": "4.15.0", "items": ["Shiny Charms: The Hoenn reward requires all 202 regional Pokédex entries, including Jirachi and Deoxys. The Champion charm now comes from defeating Cynthia in Sinnoh rather than becoming Grand Champion in Hoenn. Previously earned charms remain yours.", "Grand Champion: The shiny Legendary Egg, Shiny Incubator, Research Points and title are unchanged."]},
  {"version": "4.14.0", "items": ["Collection: The Move picker only lists boxes with available space. Mini summaries identify the Pokémon’s actual box or Party.", "Expeditions: Region cards keep their normal layout even when extra descriptions are hidden. Search for seen-but-uncaught Pokémon across regions, including named historical sightings.", "Bag and Pokémart: Matching compact dropdowns for Restock Favorites and Special Orders. Edit restock quantities inline; purchases still require review and confirmation.", "Shiny hunting: Base odds 1 in 8,192. Each charm doubles the chance; all four charms and a 40-chain reach 1 in 25. The online odds are controlled by the shared server.", "Live spectating: Watch animated Singles and Doubles battles, with live HP updates and a switch to either trainer’s viewpoint.", "Gen IV spread moves: Doubles, Triples and Quads use 75% when multiple targets remain; hit in Speed order, with full damage for a sole remaining target. Protect, misses and immunity still count.", "Tab bar: Navigation stays anchored to the screen while scrolling, including after keyboard changes."]},
  {"version": "4.13.0", "items": ["Restock Favorites: One compact row opens the same review and purchase flow. Other Bag sections are unchanged.", "Remember Pok\u00e9mon tab: An optional setting remembers Party, Collection or Pok\u00e9dex, their scroll positions and Pok\u00e9dex filters. The existing Collection filters setting stays independent.", "Journal progress: Completed daily and weekly segments always fill from left to right, followed by partial progress and empty segments."]},
  {"version": "4.12.0", "items": ["Expedition search: Search for places or Pok\u00e9mon across all regions. Results include region names and encounter methods, with locked destinations clearly marked.", "Ability and nature: Tap either pill in Pok\u00e9mon Details to select an unlocked trait at no cost. First-time unlocks still use an Ability Pill or Nature Mint. Saved builds are unchanged."]},
  {"version": "4.11.0", "items": ["Collection filters: Reset filters is now under Search alongside EV Max and IV Max, without the Training label.", "Move Pokémon: One Move button in Collection and details opens a Party or named-box destination picker. Full Party no longer blocks box-to-box moves.", "Battle Tower balance: Singles NPCs obey the 510-EV active limit; Doubles opponent difficulty is reduced.", "Community Tower: Friends' named builds and teams unlock after a played friend battle. AI visitors can assemble teams from known builds; no repeats within a seven-battle round."]},
  {"version": "4.10.0", "items": ["Expandable boxes: Begin with 30 boxes. Whenever five boxes with room remain, unlock five more automatically. Expanded capacity is permanent and free.", "Reorder boxes: Tap a box name, select Reorder, drag the handles and save the order. Each box name, Pokémon and empty slots stay together and sync across devices.", "Collection polish: Empty boxes no longer show a large message. The box selector opens and closes with a subtle slide and fade, and Rename and Reorder share a compact footer.", "Trainer reveals: Visiting AI trainers get a matchup card. Gym, rival, friend, Elite Four, Frontier Brain and Champion introductions linger for 2.2 seconds regardless of speed (2.6 for first Champions)."]},
  {"version": "4.9.0", "items": ["Next Trainer: Continue directly to the next eligible trainer at any adventure location after a victory. Paid rematches show the ticket cost; unavailable opponents are skipped.", "Collection filters: EV Max finds Pokémon with all six earned EV stats at 252. IV Max finds Pokémon with all six IVs at 31. Combine the filters or use them independently.", "Box navigation: Tap the current box name to jump to any box with its stored count. Hold the name to rename it in place. The previous and next arrows still work."]},
  {"version": "4.8.0", "consolidatesSince": "4.7.0", "items": ["Research Exchange: After completing Oak’s permanent projects across all four regions, exchange surplus RP for eggs, hatch acceleration, family EV candies, tickets or 20 Battle Points for 10,000 RP.", "Repeatable research: Daily and Weekly quests and Professor Oak’s rotating requests award approximately 25% more RP. Money, items, tickets and Trainer XP remain unchanged.", "Build Training: Collapsed by default with the current spread; drag EV sliders, enter exact values or hold +/−. The solo EV Spread popup uses the same controls.", "Battle presentation: Fixed successful attacks being called failures, charge-up and delayed attacks, and missing animations. Missed attacks still play their attempts.", "Day Care: Boarded Pokémon stay in their collection slots, dimmed and unavailable until returned.", "Battle Rooms: View your submitted roster while waiting, invite a friend into an open seat and cancel pending invites without closing the room.", "Special Orders: All 46 packs rebalanced. Specialty balls give 50 per 2 tickets; Common costs 1, Uncommon 2 and Rare 4 tickets.", "Quest rewards: Item and egg sprites are centered in Daily and Weekly reward pills, with no changes to their amounts."]},
  {"version": "4.7.2", "items": ["Research Exchange: Once Oak’s permanent research is complete across all four regions, spend RP on eggs, hatch acceleration, family EV candies, tickets and Battle Points.", "Repeatable research: Daily and Weekly quests and Professor Oak’s rotating requests now award about 25% more Research Points. Trainer XP and regular catch rewards are unchanged."]},
  {"version": "4.7.1", "items": ["Build Training: Collapsed by default with your current EV spread. Expand to drag sliders, enter exact values or hold +/−; the solo EV Spread popup uses the same controls.", "Battle playback: Corrected successful moves being called failures, charge-up and return animations, Bide and delayed attacks. Missed moves show their attempts without changing mechanics.", "Day Care: Boarded Pokémon stay in their original collection slots, dimmed and labeled. They remain searchable but cannot be moved, released or selected for battle until returned.", "Battle Rooms: See your own submitted roster immediately. Invite a friend into an open seat, or cancel a pending invite without closing the room. Opponent rosters remain private until reveal.", "Special Orders: 50 specialty balls for 2 tickets. Rebalanced all 46 packs with Common at 1 ticket, Uncommon at 2, Rare at 4. Three daily offers and at most one Rare remain."]},
  {"version": "4.7.0", "items": ["Gym battles: After winning a Gym trainer battle, tap Next Trainer at the top of the victory summary. Challenge Gym Leader appears after the last trainer. HP, PP and status still carry over.", "Full Generation IV learnsets: Day Care now includes 135 missing egg move permissions, including Wailmer teaching Water Spout to Octillery. Diamond/Pearl, Platinum and HeartGold/SoulSilver move access is combined.", "Move Learner: Earlier and additional Gen IV level moves and missing TM compatibility are available when eligible. Wild encounters and automatic Platinum level-up progression are unchanged.", "Volt Tackle: Breed a Pichu egg using a Pikachu or Raichu holding a Light Ball. The move is not an ordinary random egg reward."], "consolidatesSince": "4.6.0"},
  {"version": "4.6.0", "items": ["Battle Frontier team picker: Swipe sideways through saved Teams and scroll vertically through Builds without the popup trapping the gesture. The Start button and close control stay fixed.", "Competitive cards: Long build names, Pokémon names and held items fit inside each card and wrap when necessary. The grid adapts to the available screen width."], "consolidatesSince": "4.5.0"},
  {"version": "4.5.0", "items": ["Faster Battle Tower turns: Unchanged collections no longer travel back to your phone on every move. Your battle, stats, items, and rewards still use the authoritative server state.", "Faster community opponents: Saved player builds and teams are looked up efficiently, preventing long delays when large collections are present. Difficulty and battle animation speed are unchanged."], "consolidatesSince": "4.4.0"},
  {"version": "4.4.0", "items": ["Battle Frontier Doubles: Open Tower, Factory, Castle or Arcade and select Doubles inside its picker. Bring four Pokémon, choose two leads and track separate Doubles records. Battle Hall remains Singles.", "World Tournament Doubles: Choose Singles or Doubles inside each regional or World Cup picker. Bring four Pokémon in Doubles; register six and select four per match in the World Championship. Friend tournament hosts select the format.", "Community Battle Tower: AI-controlled opponents sometimes use other players’ competitive builds or full saved teams. Visiting trainers are marked AI. Your Pokémon, items and progress are unaffected.", "Battle status tags: HP cards stay synchronized with major status conditions, even after battle state refreshes. Both sides show consistent cartridge-style labels.", "Egg rarity labels: Incubator and waiting egg rarity labels stay centered on a single line, including Uncommon and Legendary."], "consolidatesSince": "4.3.0"},
  {version:"4.3.1",items:["Egg rarity labels: All incubator and waiting egg rarity labels fit on a single line and stay centered, including Uncommon and Legendary."]},
  {"version": "4.3.0", "items": ["Buy extra from Restock: Pokémart → Restock lets you buy the quantity you enter, even if you already have some in your Bag.", "Shinies in Battle Rooms: Revealed rosters now show shiny sprites when applicable. Private lineup picks, moves and held items stay hidden.", "See who led each stat: After a friend battle, Compare Battlers highlights the better number in each row. Less damage taken wins that row; ties are unmarked.", "Choose your active EV spread: Open a Pokémon’s Stats and tap EV Spread next to Candies. Allocate up to 510 of the EVs that specific Pokémon has earned. Builds keep their own spreads.", "Import builds with blank slots: Preview a build code, add or buy available parts if you want, and save unavailable slots blank. EVs in the code apply only up to what your Pokémon has trained."], "consolidatesSince": "4.2.0"},
  {version:"4.2.0",consolidatesSince:"4.1.5",items:[
    "Build Training: In Builds, choose an ability and nature that Pokémon has used. Train every stat up to 252 and save any earned EV spread up to 510 per build. Regular battles still use the active 510-EV spread.",
    "EV Berries: Pomeg, Kelpsy, Qualot, Hondew, Grepa and Tamato add up to 10 EVs. They are half as common in Expeditions and cost ₽5,000 in regular Pokémart stock.",
    "EV Reset Items: The EV Reset Band and Punching Bag have been retired. Existing copies convert at their former resale values. No Pokémon lose EVs.",
    "Opponent Recap: After a Battle Tower or solo Cup match, Battle Breakdown shows the opponent’s starting held items and moves they used."
  ]},
  {version:"4.1.7",items:[
    "Build Training: In Builds, choose an ability and nature that Pokémon has used. Train every stat up to 252 and save any earned EV spread up to 510 per build. Regular battles still use the active 510-EV spread.",
    "EV Berries: Pomeg, Kelpsy, Qualot, Hondew, Grepa and Tamato add up to 10 EVs. They are half as common in Expeditions and cost ₽5,000 in regular Pokémart stock.",
    "EV Reset Items: The EV Reset Band and Punching Bag have been retired. Existing copies convert at their former resale values. No Pokémon lose EVs."
  ]},
  {"version": "4.1.6", "items": ["Opponent Recap: After a Battle Tower or solo Cup match, open Battle Breakdown → Opponent to see starting held items and the moves each opponent used."]},
  {"version": "4.1.5", "items": ["Hunt Mode: Between encounters, the black-bar wipe covers the battlefield and dialogue box. Battle controls stay visible."]},
  {"version": "4.1.4", "items": ["World Events: The collapsed title stays on the left and is centered vertically. Hiding the last event removes the card until a new event appears."]},
  {"version": "4.1.3", "items": ["Hunt Mode: A quick black-bar wipe stays on the battlefield between encounters. The controls stay visible."]},
  {"version": "4.1.2", "items": ["Safari Zones: Caught Pokémon now show a larger Poké Ball without a dark circle."]},
  {"version": "4.1.1", "items": ["Battles: Special intros always play at 1×. The battle summary, Battle Breakdown, and Return to Expeditions now scroll together."]},
  {"version": "4.1.0", "consolidatesSince": "4.0.0", "items": ["World Tournament: Regional Cups bring tougher teams and smarter switching. Register six for the World Championship and choose three for each match.", "Battle Presentation: Special opponents get brief full-screen intros, and battle results show team and Pokémon stats. In friend matches, compare both trainers without exposing unrevealed moves or items. Settings → Sound lets you tune the mix.", "Competitive Builds and Parties: Share build codes with friends and save Competitive Teams of up to six. Save and switch regular lineups under Party.", "Trainer Legacy: Earn new Pokémon ribbons and open Trainer ID → Trophy Room to see milestones, records, and winning teams.", "Living World: Find rain, thunderstorms, Bug-Catching Contests, and Trainer Conventions in Expeditions. Swipe individual Home events to hide them.", "Special Orders and Tickets: Fund the 10,000 RP permit over time in Oak’s Lab, then use tickets on daily Pokémart offers. Fossil Revival costs one ticket.", "Pokémon and Interface: Compare stats, look up catch locations, check evolution requirements, and review Day Care compatibility. Settings → Layout lets you compact the interface or hide extra descriptions."]},
  {"version": "4.0.17", "items": ["Rivals crest: Removed the two curved highlights from the Poké Ball in the intro and Rivals icon.", "Special Order Permit: Contribute Research Points over time in Oak’s Lab. The permit still unlocks at 10,000 RP, and existing permits stay unlocked."]},
  {"version": "4.0.16", "items": ["Special Orders: After your first League win, unlock the 10,000 RP permit in Oak’s Lab. Pokémart rotates three ticket offers daily at midnight Central. Each offer can be bought once, and no day has more than one Rare offer.", "Shop and tickets: Fossil Revival costs one Expedition Ticket. Limited shop items now rotate as Rare Special Orders. Pokémart no longer sells tickets. Heart Scales convert to ₽200 each.", "Regional Conditions: Open a region in Expeditions for one-tap access to heavy rainfall, thunderstorms, Bug-Catching Contests and Trainer Conventions. Conditions don’t stack at a location, and seasonal events take precedence."]},
  {"version": "4.0.15", "items": ["Competitive Teams: Save up to six Pokémon per team and bring all six to friend battle preview. Match lineup limits are unchanged.", "Battles and Eggs: World Tournament loads with the Battles tab, and rarity tags are centered under incubators.", "Startup: Removed the Restoring your game Poké Ball. The Rivals intro and save restoration are unchanged."]},
  {"version": "4.0.14", "items": ["First catches and rarity: New species get a Pokédex entry in the catch result. Rarity pills use green for Common, blue for Uncommon, and purple for Rare.", "Interface and search: Settings → Layout adds optional Compact interface and Hide extra descriptions. Empty searches offer a way forward, and the Poké Ball loader appears only during slow loads.", "Alerts and confirmations: Day Care, battle invites, and Party alerts open the relevant place without pulling you out of battle. Review releases, purchases, and trades before committing."]},
  {"version": "4.0.13", "items": ["Competitive Build Codes: In Builds, use Share code to copy one preset. Paste it under Import code, review the moves and held item, and save it to a compatible Pokémon you own. Existing builds and Pokémon don’t change."]},
  {"version": "4.0.12", "items": ["Winter Festival: Visit an eligible route to see the snowy banner and how many days and hours the event has left.", "Route level caps: The notice shows the cap and no-EXP rule without listing Pokémon."]},
  {"version": "4.0.11", "items": ["Ribbons: Open a Pokémon’s Ribbons to see earned awards and progress. Earn Veteran by taking part in a major win in each of three regions.", "Trophy Room: Open Trainer ID to see your badges, Champion trophies, Frontier records, Pokédex certificates, seasonal medals, keepsakes, and recorded winning teams."]},
  {"version": "4.0.10", "items": ["World Events: Swipe left on a Home event and tap Hide. The button now has space beside the event, and Undo still brings it back."]},
  {"version": "4.0.9", "items": ["World Events: Swipe left on an individual Home event to dismiss that occurrence. Tap Undo to restore it. The event still runs and future rotations still appear."]},
  {"version": "4.0.8", "items": ["Battle Breakdown: After a Frontier or other trainer battle, open the result breakdown to see the MVP, team totals, and what each Pokémon contributed.", "Friend Battle Comparison: Compare both trainers and their Pokémon after a match, or switch between finished games in a best-of-three. Unused moves, held items, and benched Pokémon stay private.", "Adaptive Audio: Set separate Music, Pokémon Cries, Battle Effects, and Interface volumes in Settings → Sound. Gym cues and victory fanfares play automatically with Battle audio; low-HP music and route ambience are optional."]},
  {"version":"4.0.7","items":["Special Battle Intros: Rivals, Gym Leaders, the Elite Four, Champions, scripted Legendaries, and friends get a brief full-screen entrance. It plays over the existing battle entrance, not as an extra loading screen.","Shiny Pokémon: A distinct chime plays with the sparkle after the Pokémon appears. Ordinary wild encounters keep the classic black bars.","Friend Battles: The intro shows public Trainer Card avatars and colors only. Teams, moves, and held items still follow the existing reveal rules."]},
  {"version": "4.0.3", "consolidatesSince": "4.0.1", "items": ["Solo Cups: Regional opponents bring competitive teams and switch smarter in later rounds. In Worlds, register six and choose three after seeing each Champion’s preview.", "Compare Pokémon: See IVs, EVs, and Lv. 50 stats side by side without changing either Pokémon.", "Where to Find: Open a Pokémon’s Pokédex entry for unlocked routes and methods. Tap to open a route without starting an encounter.", "Day Care: Filter by breeding or move compatibility and review the exact move transfer before depositing. Eggs and incubators are unchanged.", "Saved Parties: Save and switch named, ordered lineups below the Party list. Moves and held items stay as they are.", "Evolution: Check what each path needs. A level-up path only offers Rare Candy when you have an applicable dose.", "Shiny Safeguards: Confirm before leaving a shiny or breaking an active hunt chain. Shiny odds and chain rules are unchanged."]},
  {"version": "4.0.2", "items": ["Solo Cups: Regional opponents bring competitive teams, with smarter switches in later rounds.", "World Championship: Register six Pokémon and choose three for each Champion match after seeing the opposing six. Your first pick leads."]},
  {"version": "4.0.1", "items": ["World Tournament: The Battles card no longer shows the cup count. Open World Tournament to see your regional progress. Pending friend invites still appear on the card."]},
  {"version": "4.0.0", "consolidatesSince": "3.9.0", "items": ["World Tournament: Clear the four regional cups to unlock the World Championship, or host a private bracket with up to three friends. Solo victories can earn titles, team ribbons, a Hall of Fame entry, and repeat-clear BP.", "Battle Frontier: Try Castle, where HP and PP carry between battles, and Arcade, where you set the opening weather before picking your lead. Track all ten facility stamps in the Frontier Passport.", "Battle Presentation: Champions, Frontier Brains, and friends get special intros. Champion music builds on the final opposing Pokémon, and results make BP earned and series scores easier to read."]},
  {"version": "3.9.5", "items": ["World Tournament: Tap a cup to see its matchups, rewards, and entry button right inside its card."]},
  {"version": "3.9.4", "items": ["Battle Frontier: All five facility cards are evenly spaced. The Retire button now sits inside the card for your active run."]},
  {"version": "3.9.3", "items": ["Battle Castle: HP and PP carry across your run. Spend Castle Points on healing, restoring PP, scouting, or a one-battle item loan.", "Battle Arcade: Stop the board to set the opening weather before picking your lead. A still-board option is available.", "Frontier Passport: The Passport and Goals & Achievements share a row in Battle Frontier. Open Passport to track all ten stamps and see how to earn the missing ones.", "World Tournament: Win four regional cups to unlock the World Championship. First wins earn Trainer ID titles, team ribbons, or a Hall of Fame entry. Repeat solo clears earn capped BP.", "Friends Brackets: Invite one to three friends and let CPU trainers fill open seats. Results are recorded; friend brackets do not award BP."]},
  {"version": "3.9.2", "items": ["Frontier Results: The running BP total is in a gold badge beside the win heading. BP earned from the battle is centered and highlighted below."]},
  {"version": "3.9.1", "items": ["Special Battle Intros: Champion, Frontier Brain, and friend battles get an opponent reveal in the existing portrait header. It plays alongside the normal entrance. Wild battles keep the classic black bars.", "Adaptive Music: In Champion battles, a new percussion layer joins the existing track when the last opposing Pokémon is sent out. The melody keeps playing, and the battle sound toggle still controls it.", "Battle Motion: An already-queued opposing Pokémon can enter sooner after a faint in supported trainer battles. Sprites, dialogue, slower pacing, and battle exits are unchanged.", "Battle Results: See Frontier BP earned and Continue first. Completed friend series put the score and Rematch series up front."]},
  {"version": "3.9.0", "consolidatesSince": "3.8.0", "items": ["World Events: The compact Home card shows daily swarms and visitors by name and sprite. Tap one to go straight to the location and see how to encounter it.", "Battle Rooms: The selected format stays highlighted. Tapping it again keeps your match length.", "What’s New: Use Previous to revisit the last slide without leaving the walkthrough."]},
  {"version": "3.8.4", "items": ["World Events: Tap a daily swarm or visitor on Home to open its location directly. The route card shows the Pok\u00e9mon, encounter details, and when the event rotates. Seasonal reward details stay the same."]},
  {"version": "3.8.3", "items": ["World Events: The Home card has a higher header and tighter padding to match the other cards. The full header still expands and collapses the card."]},
  {"version": "3.8.2", "items": ["Daily Visitors: See today’s Pokémon and its sprite in Home → World Events and on the Eterna Forest or Trophy Garden destination page. Visitors rotate at local midnight."]},
  {"version": "3.8.1", "items": ["What's New: Previous replaces Replay. Go back one slide without leaving the walkthrough.", "Battle Rooms: The selected format stays highlighted. Tapping it again keeps your match length."]},
  {"version": "3.8.0", "consolidatesSince": "3.7.0", "items": ["Friend Battles: Set your six-Pokémon preview roster from Party, Box, Builds, or a saved Team. Final lineups stay private. Rematch from the results or choose Best of three in Singles or Doubles.", "Battle Stats & Rivalries: Filter your friend-battle record by format and see games and series separately. Open a friend’s head-to-head record to see recent results and challenge them again.", "Living World: Seasonal catch challenges have themed rewards and announcements. Collapse, move, or hide World Events on Home. Route lighting follows the time of day, and regions open to their destination lists.", "Egg Hatching: Incubating eggs gain one wild catch worth of progress for each completed Tower, Factory, or Hall battle, win or lose. Hatch reveals run more smoothly.", "Expeditions: Targeted hunts never swap in a random encounter when your target is unavailable. Explore uses the classic black-bar transition, and leaving a wild hunt is quicker.", "EV Training: Use multiple vitamins at once or tap Max. Rivals uses only the doses needed to reach the stat or total EV cap."]},
  {"version": "3.7.12", "items": ["What's New: Walkthrough screenshots crop around what changed so Next and Done stay on screen.", "Battles: Battle Rooms keeps the Best of three toggle without the explanation, and Battle Stats has its own spacing.", "Egg Hatching: A completed Tower, Factory, or Hall battle counts like one wild catch or defeat, win or lose. Leaving early doesn't count."]},
  {"version": "3.7.11", "items": ["Rematches: After a friend battle, tap Rematch on the result. When everyone accepts, you return to team preview without opening another room.", "Best of Three: Open a Singles or Doubles room and choose Best of three. The first trainer to two wins takes the series. Keep your six and privately choose a lineup and leads for each game.", "Battle Stats: Open Battle Stats below Battle Rooms to see recent friend battles, records by format, and separate game and series totals.", "Rivalries: Open a friend’s matchup from Friends or Battle Stats to see your head-to-head record and challenge them again."]},
  {"version": "3.7.10", "items": ["Wild Battle Entry: The classic black bars start as soon as you tap Explore, while the encounter loads. The Pokémon entrance is unchanged.", "Wild Battle Exit: Confirming Run in a tracked Hunt now needs one server request instead of two. Chain rules, Hunt Summary, and rewards are unchanged."]},
  {"version": "3.7.9", "items": ["Wild Battles: The Explore-to-battle sweep is quicker. The Pokémon entrance, battle speed, and encounters are unchanged."]},
  {"version": "3.7.8", "items": ["Battle Entry: The route stays visible until the battle transition starts, without the Preparing battle message."]},
  {"version": "3.7.7", "items": ["World Events: See a themed popup when a seasonal event starts. Home shows only live events, and you can collapse the card to a single row.", "Friend Battles: New preview rosters start at zero. Choose Pokémon yourself or load a saved Team. Reopening a submitted roster keeps your choices."]},
  {"version": "3.7.6", "items": ["Competitive Picker: Start your six-Pokémon friend battle preview from Party, Box, saved Builds, or a saved Team. Final picks, moves, and held items stay private.", "World Events: Seasonal catch challenges run year-round with themed rewards, including Love Balls in February and a Master Ball for Snowpoint Lights.", "Targeted Hunt Mode: If your chosen Pokémon can’t appear right now, the hunt waits without starting a random battle, using Repel, or losing your chain.", "Batch Vitamins: Type a quantity or tap Max. Rivals uses only the doses needed, up to 252 EVs per stat and 510 total."]},
  { version: "3.7.5", items: ["Expeditions: Regions open directly to the destination list with no List or Map tabs. Interactive maps are paused for now."] },
  {"version": "3.7.4", "items": ["Town Maps: List stays the default, and a checkmark makes the selected view clear. Pinch to zoom, drag to pan, or use minus, plus, and Fit.", "World Events: Press and hold your trainer avatar to open Customize Home. Move, hide, or restore the World Events card without affecting events or rewards.", "Route Screens: Encounter-window labels are hidden. Lighting and encounter timing are unchanged."]},
  {"version": "3.7.3", "items": ["Egg Hatching: The animation waits until the intro and Pokémon artwork are ready. The shiny reveal runs more smoothly, including when several eggs hatch in a row."]},
  {"version": "3.7.2", "items": ["Town Maps: List still opens first. Switch to Map in Kanto, Johto, Hoenn, or Sinnoh to browse original cartridge maps with Rivals location pins.", "Time of Day: Route artwork changes from dawn through night. Battle visuals and encounter rules are unchanged.", "World Events: Home shows where events happen and when they end. Snowpoint Lights runs Dec 18–Jan 2 in Sinnoh, and First Catch runs Jan 1–2 on any unlocked wild route. Each has a one-time catch reward."]},
  { version: "3.7.1", items: ["What’s New: Highlights now frame each featured control or section precisely. In Hall of Fame, the highlight surrounds the entire winning team."] },
  {"version": "3.7.0", "consolidatesSince": "3.6.0", "items": ["Hall of Fame: Open it from Trainer ID to see your League wins. New clears save the exact winning team; past clears show what Rivals recorded.", "Pokémon Memories: Open Memories in a Pokémon’s details to revisit its catches, hatches, evolutions and League milestones.", "Champion Ribbons: Pokémon on a League-winning team earn a cosmetic ribbon that links back to their Hall of Fame entry.", "Adventure Log: Browse your milestones in Trainer ID, with Pokémon and badge sprites, your trainer avatar, and filters by region or event type. Swipe back within the popup.", "Appearance: Fresh installs use the navy-and-icy-blue Rivals theme. Existing color and icon choices stay as they are; switch themes in Settings → Appearance."]},
  { version: "3.6.9", items: ["Appearance: Rivals is the new default color theme, with navy and icy blue inspired by the app icon. Set Color theme to Rivals in Settings → Appearance to try it. Existing themes and icon choices are unchanged."] },
  { version: "3.6.8", items: ["Adventure Log: Timeline milestones are now in Adventure Log, with Pokémon and badge sprites and your avatar for Trainer level-ups. The separate Timeline button is gone.", "Trainer ID: A swipe from the left edge reveals the previous view inside the popup. Fast vertical scrolling no longer pulls the card sideways."] },
  { version: "3.6.7", items: ["Trainer ID history: Hall of Fame, Adventure Log, and Timeline use the standard Rivals background inside the popup. The lists fill the space below the fixed header and scroll to the last entry. Trainer ID cosmetics stay on the card."] },
  { version: "3.6.6", items: ["Trainer ID: Hall of Fame, Adventure Log, and Timeline open inside the same popup. Scroll the list without moving the header. Use Back or swipe right to go back one step; X closes the popup.", "Trainer ID navigation: Settings returns to the card if you opened it there. Dismissing Customize leaves the card open."] },
  { version: "3.6.5", items: ["Adventure Log: Pokémon and earned badges have their own sprites. Older entries show when the original form wasn’t recorded.", "What’s New: Highlights sit closer to what changed. Done closes the walkthrough and opens Home; Back to patch notes still returns to the notes."] },
  { version: "3.6.4", items: ["Trainer ID: Tap Back or swipe back from Timeline to return to your Trainer ID card instead of landing on Home."] },
  { version: "3.6.3", items: ["Trainer ID: Swiping back from Hall of Fame or Adventure Log returns to Trainer ID without flashing the wrong screen.", "Adventure Log: Past milestones are included when Rivals has a record. Hall of Fame shows known win dates, but won’t guess a winning team."] },
  { version: "3.6.2", items: ["What’s New: See all four Trainer Legacy screens in a short illustrated walkthrough. Tap See what changed after updating, or replay it in Settings → What’s New."] },
  { version: "3.6.1", items: ["Hall of Fame: Open it from Trainer ID to see the team you won the League with, saved as they were at the clear. Older wins show the region when a team was not recorded.", "Pokémon Memories: Open a Pokémon’s details for its catch, hatch, evolution, and League milestones. The Memories and Ribbons buttons match Moves and Held Item.", "Ribbons: Pokémon earn a cosmetic Champion Ribbon for winning the League. Open it to see the winning team.", "Adventure Log: Open it from Trainer ID to browse milestones by date, and filter by region or event type."] },
  { version: "3.6.0", consolidatesSince: "3.5.0", items: ["App Icons & Intro: Choose the original Classic Poké Ball or the new Rivals crest, which also appears in the opening animation.", "Welcome Back: Home highlights newly finished expeditions, egg updates, and ready Journal rewards. Choose one of three layouts or turn it off in Settings → Home.", "Expeditions: Rerun the same route and approach from Hunt Summary. In the idle party picker, sort by +EXP, +Catch, +Items, or +Rare.", "Collection: Open Builds and EV Training from a Pokémon. Settings can remember filters and protect favorites from release.", "Pokémart & Bag: Filter stocked items by Not Owned, or restock favorites with editable quantities and a total to review before buying.", "Rewards: Candy appears once per family with its Pokémon sprite. Done stays below the scrolling rewards. Purchases and claims respond faster.", "Battle Tower: The result screen stays reachable after a win, and held-item search stays above the keyboard.", "What’s New: See examples from Rivals in an optional walkthrough you can replay in Settings."] },
  { version: "3.5.11", items: ["Pokémart: Choose Not Owned to find stocked items you have none of. Items drop off the list after you buy them."] },
  { version: "3.5.10", items: ["What’s New: Replay illustrated walkthroughs from Settings, including recent QoL previews. Skipped updates keep their available walkthroughs."] },
  { version: "3.5.9", items: ["Welcome Back: Home can surface completed expeditions, egg updates, and ready Journal rewards from while you were away. Choose All ready actions, One-line recap, Top action first, or Off in Settings → Home. Dismissing the recap doesn’t collect rewards."] },
  { version: "3.5.8", items: ["Collection Filters: Turn on Remember Collection filters in Settings → Collection to restore your search, sort, and filters. Reset filters clears the view without turning memory off.", "Favorite Protection: Star Pokémon to protect them from single and batch release. Turn off protection in Collection settings if you want to release a favorite without unstarring it.", "Idle Expedition Filters: In Expedition Party → Collection, find +EXP, +Catch, +Items, and +Rare under Best Fit. Switch filters without losing your picks."] },
  { version: "3.5.7", items: ["What’s New: Tap See what changed for an optional walkthrough with examples captured in Rivals. You can still read the notes and tap Got it.", "Restock Favorites: Tap a quantity to type it, or use minus and plus. Set a saved target or edit this order; the total updates before you confirm."] },
  { version: "3.5.6", items: ["Goal Rewards: Family Candy is listed once per family, using the Pokémon sprite and the same earned quantity.", "Popup Layout: The Done button sits in a solid footer on reward and expedition results, with the content scrolling separately."] },
  { version: "3.5.4", items: ["Collection Shortcuts: Open Builds or EV Training for the selected Pokémon from its Collection card. Returning keeps your place in the Collection.", "Restock Favorites: Set stock targets for your Bag favorites and review quantities and cost before buying. If you’re short on funds, you can adjust the order without anything being purchased."] },
  { version: "3.5.3", items: ["Repeat Expeditions: Collect hunt rewards and go straight back to the same route and approach. You can still collect and stop as before.", "Rotom AI Unlocks: Jump from a recommendation to verified unlock requirements without losing the draft. Existing inline purchases still work.", "Held-Item Picker: Search and results stay in reach when the keyboard opens, without moving the picker header off-screen."] },
  { version: "3.5.2", items: ["Shopping and Frontier Rewards: Buy, Sell, and Claim show right away that Rivals is working. Confirmed purchases and BP claims finish with shorter animations."] },
  { version: "3.5.1", items: ["Battle Results: Battle Tower wins now show their result even when expedition notifications are waiting. If the next battle fails to load, you can retry without losing the result screen."] },
  { version: "3.5.0", consolidatesSince: "3.3.0", items: ["Competitive Builds: Compact cards give names more room, keep the four moves visible, and group actions in the three-dot menu.", "Opening and Motion: A mirrored Poké Ball seal reveals the Rivals swords. Refreshed Motion is on by default; switch back to Classic in Appearance. iOS Reduce Motion still applies.", "Menus and Navigation: Pages stay aligned from the first frame. Swipe-back, popups, and pickers recover more reliably when you rotate or open the keyboard.", "Bag and Pokémart: Item artwork is consistently centered and sized. Confirmed purchases animate into the updated Bag count.", "Frontier Rewards: Claimed BP animates into the balance. Reward amounts and daily limits are unchanged.", "Friend Battles and Day Care: Review partial lineup matches before applying them. Day Care pickers return you to the same slot, and landscape details stay beside the roster.", "Battle balls: Shortcut icons line up with their counts, and thrown balls stay readable without changing throw timing or catch odds.", "Shiny Pokémon: Plant Cloak Burmy and Wormadam, plus West Sea Shellos and Gastrodon, display their correct shiny colors. No need to catch them again.", "Soul Dew: Buy more than one in the same week after the same research unlock. Each copy still costs ₽10,000.", "Trick and Switcheroo: Battle dialogue names the items each Pokémon received and says if either is left empty-handed."] },
  { version: "3.3.8", items: ["Opening: The Poké Ball halves meet in the middle, the crossed swords swing in together, and the pulse stays centered.", "Navigation: Tabs and ordinary pages open at their final alignment. Sticky headers use the correct spacing from the first frame.", "Bag and Pokémart: Item artwork is consistently sized and centered in both sprite styles. New-item dots no longer shift the tab labels.", "Battle balls: Shortcut icons sit centered beside their counts, and thrown balls stay readable across battle layouts without changing throw timing.", "Shiny Pokémon: Restored the original colors for Plant Cloak Burmy and Wormadam and West Sea Shellos and Gastrodon, including their entry poses. Applies to Pokémon already caught."] },
  { version: "3.3.7", items: ["Bag purchases: A confirmed purchase stamps the Buy button in mint. When the sheet closes, the item sprite arcs to the updated Bag count.", "Frontier Rewards: The gold BP chip flies to your balance, followed by a count-up and a gold glint. Reward amounts and daily limits are unchanged.", "Pickers and keyboard: Item and move pickers return focus to the button you tapped. Search stays above the keyboard, and backing out of the Day Care picker returns you to the same slot.", "Navigation and popups: Interrupted swipes no longer change pages or lose your scroll position. Popups stay in place when the keyboard closes. Battle visuals and repeat-hunt pacing are unchanged."] },
  { version: "3.3.5", items: ["Capture Seal: A Poké Ball snaps shut and reveals the crossed Rivals swords on launch. The in-battle UI is unchanged.", "Motion preferences: Refreshed Motion is now the Beta default. Turn it off in Settings → Appearance for Classic. Existing Classic choices and iOS Reduce Motion are honored.", "Navigation: Competitive Teams, Builds, and Frontier screens now slide in with a full-page transition.", "Reward feedback: Confirmed purchases travel to the Bag count when you close the shop. Frontier BP counts up and glints when the reward lands."] },
  { version: "3.3.3", items: ["Refreshed Motion (Beta opt-in): Try the new motion in Settings → Appearance. Turn it off any time to return to Classic. iOS Reduce Motion still applies.", "Navigation and menus: Tabs glide; pages, menus, and editors have quicker handoffs. Collection highlights the destination during drag and drop.", "Launch and battle entry: A shorter intro and a route-to-battle wipe skip the extra shutter. Cartridge battle visuals, controls, effects, and pacing are unchanged.", "Confirmed feedback: See what changed after purchases, Frontier rewards, Day Care training, and friend room readiness. Private lineups stay private."] },
  { version: "3.3.2", items: ["Startup and recovery: Home still opens if Battle Rooms is unavailable. Reduce Motion shows a static restore status, and taps can no longer go through the intro.", "Friend Battle Lineups: Incompatible saved teams leave your picks alone. Partial matches show what will be left out before you confirm, and retained Pokémon keep their held-item selections.", "Competitive Builds: The actions menu stays visible in landscape, including when you rotate with it open.", "Day Care: In landscape, the selected Pokémon sits beside the roster instead of covering it. Held-item search stays reachable in the shorter layout."] },
  { version: "3.3.1", items: ["Competitive Builds: Saved build names have more room, moves stay visible in a compact grid, and Rotom AI, Edit, Duplicate and Delete are in the three-dot menu."] },
  { version: "3.3.0", items: ["Friend Battle Team Preview: Show up to six Pokémon in friend rooms and invites, then privately choose three for Singles, Triples or Quads, or four for Doubles. Pick leads in the order you want them sent out.", "Competitive Builds: Builds, lineups and their Pokémon pickers show Lv. 50 for battle planning. Your Pokémon keep their actual levels."] },
  { version: "3.2.0", items: ["Day Care: Egg-move training checks every earlier evolution, so Snorlax can teach Azumarill Belly Drum. Moves that also unlock by level can be trained early. Hatch rules are unchanged.", "Rotom AI (Beta): A valid ChatGPT session now survives app updates and relaunches. Disconnect removes the saved session; expired or revoked access still needs a new sign-in."] },
  { version: "3.1.0", items: ["Day Care: See which moves the current pair can pass and who receives them, without full Pokémon move lists on the overview."] },
  { version: "3.0.0", consolidatesSince: "2.12.0", items: [
    "Battle Rooms: Open or join a friends-only Singles, Doubles, Triples, or Quads room without a battle code. Choose a lineup and ready up; friend battles play at 1.5×.",
    "Competitive Teams & Builds: Put saved Moveset Builds directly into Lineups. The Teams and Builds pills open their lists, and back returns you to Battles without changing your Pokémon’s equipped moves or items.",
    "Battle Frontier BP: The three facilities share a 120 BP daily battle cap. Tower pays 1 BP per win plus a 5 BP bonus every seven wins; Factory and Hall payouts are about 10% higher, rounded to whole BP.",
    "Goals & Achievements: Open the illustrated Frontier Rewards screen above Battle Tower. Review 62 goals, track progress and claim one-time BP without using your daily cap.",
    "Trainer Card: See your Battle Tower, Factory and Hall records, Frontier Symbols, and claimed achievements.",
    "Reusable TMs: Buy each TM once at triple its former price. The move appears for every compatible Pokémon without a separate teaching step.",
    "EV Training: Use vitamins up to 252 EVs per stat and 510 in total. A final dose only fills the remaining room and cannot be used when full.",
    "Day Care: Switch between Breed eggs and Train moves with a checkmarked toggle. Compatible partners can share egg moves across species; equip them now or find them later in Tutor. See egg moves in the picker and swap Pokémon without losing queued eggs.",
    "Shiny Incubator: Open the Incubators info button to see how the Shiny Incubator works. The odds and hatch timing are unchanged.",
    "Trading: See your friend’s wishlist when choosing what to offer. Tap a wanted Pokémon to find matches you can trade.",
    "Rotom AI (Beta only): Choose an eligible ChatGPT account or Apple Intelligence on a compatible device. Opt in separately to My Pokémon and Suggested Pokémon. Chat about Gen 4 builds or teams, review missing items and moves, and save suggestions as named presets without changing your active Pokémon.",
  ] },
  { version: "2.12.19", items: ["Frontier Rewards: Goals & Achievements now matches the illustrated Frontier cards, with gold claim buttons and artwork for each facility."] },
  { version: "2.12.18", items: [
    "Day Care: Breed eggs and Train moves now share a toggle with a checkmark on the active mode.",
    "Frontier Rewards: Goals & Achievements opens a dedicated screen to review and claim bonus BP outside the daily cap.",
  ] },
  { version: "2.12.17", items: [
    "Rotom AI setup: Choose an eligible paid ChatGPT account or Apple Intelligence. Turn on My Pokémon and Suggested Pokémon separately.",
    "Rotom AI chat: Keep the header in place while scrolling and the message box above the iPhone keyboard.",
    "Battle Rooms: The Open Room button is centered on the card.",
    "Day Care: Egg sprites mark egg moves in the picker, and each Pokémon’s card lists its known egg moves. Tap a Pokémon to swap it without losing waiting eggs.",
  ] },
  { version: "2.12.16", items: [
    "Battle Rooms: Open a Singles, Doubles, Triples, or Quads room for friends. Pick your lineup and ready up together without sharing a battle code.",
    "Rotom AI providers: Use ChatGPT when connected, or run Rotom on-device with Apple Intelligence on a compatible iPhone. No ChatGPT sign-in needed for on-device chat.",
    "Rotom AI sharing: Choose whether Rotom can use your Party, Collection, both, or neither. Change your choices anytime in Chat options.",
    "Rotom AI chat: A larger Rotom sprite and a pinned header and composer keep long replies scrollable and the message box visible.",
    "Day Care egg moves: The picker shows equipped moves and marks egg moves. The Day Care card lists the new egg moves each Pokémon can learn from its partner.",
  ] },
  { version: "2.12.15", items: [
    "Friend battles: Singles, Doubles, Triples, and Quads now play at 1.5× for everyone, without changing your saved speed.",
    "Day Care: See each Pokémon’s equipped moves before leaving it and while it’s in a Day Care slot.",
    "Shiny Incubator: Tap the Incubators info button for the shiny odds and hatch time. Both work as before.",
    "Frontier Goals & Achievements: Open Battle Frontier to find the goals card above Battle Tower. Claimed rewards still don’t count toward the daily battle BP cap.",
    "Rotom AI chat: Only the conversation scrolls. The Rotom header and message box stay in place.",
    "Rotom AI recommendations: Tap a suggested build or team in the conversation to review and save it without changing your active Pokémon.",
    "Rotom AI roster: Opt in to use your party and collection for recommendations without sharing your full save.",
  ] },
  { version: "2.12.14", items: [
    "Battle Frontier: The shared daily battle limit is now 120 BP. Tower rounds award 5 bonus BP, and Factory and Hall payouts are about 10% higher, rounded to whole points.",
    "Frontier goals: Claim one-time bonus BP from 62 goals without using the daily battle cap. The Trainer Card shows your facility records, Symbols, and claimed goals.",
    "TMs: Buy once at triple the previous price to unlock the move for every compatible Pokémon. Unlocked moves appear in Moves, Builds, and Rotom AI without a separate teaching step.",
    "Day Care: Either slot accepts any Pokémon. Review compatible egg moves and equip them now or save them for later in Moves → Tutor. Training pauses new eggs.",
    "Lineups: Add saved Moveset Builds straight to your teams without changing active moves or held items.",
    "Trading: See your partner’s wishlist while choosing an offer and tap a wanted Pokémon to find your tradable matches.",
  ] },
  { version: "2.12.13", items: ["Rotom AI: A cleaner chat layout puts starter prompts around Rotom and the Pokémon picker next to the message box.", "EV Training: Vitamins now work up to 252 EVs per stat. The 510 total cap still applies."] },
  { version: "2.12.12", items: ["Rotom AI: Ask AI has a new name, and Review scrolls more reliably. Buy or teach compatible TMs from Review and get recommendations checked against Rivals’ Gen 4 rules."] },
  { version: "2.12.11", items: ["Ask AI: Chat scrolls with the keyboard open, and Rivals remembers your sharing choice. Start team planning with one Pokémon, check or buy missing items in chat, and name new builds and teams before saving."] },
  { version: "2.12.10", items: ["Ask AI: Chat on a full screen about Pokémon, builds, or teams. Review the full recommendation, check how to unlock missing moves and items, and save or update a preset without changing your Pokémon."] },
  { version: "2.12.9", items: ["Ask AI: The new compact bottom sheet puts your roster, quick questions, and message box up front. Permission appears when you first send, and recommendations open separately for review and saving."] },
  { version: "2.12.8", items: ["Ask AI: The Teams and Builds cards now match Battle Frontier. The popup uses Rivals’ chat layout and familiar Party and Collection picker, and recommendations look like saved builds. Canceling the picker keeps your conversation."] },
  { version: "2.12.7", items: ["Ask AI: Open the right planner from Teams or Builds. Preview moves and held items, and keep a recommendation while you ask follow-up questions.", "Battles: The Battle Frontier title and Explore button are back, with BP Shop beside your balance. Swiping back after opening Teams or Builds from a Battles shortcut returns to Battles."] },
  { version: "2.12.6", items: ["Battles: The BP Shop moves beside your balance, and Teams and Builds open directly from their pills.", "Ask AI: Invited Beta testers can sign in with their own eligible ChatGPT account. Open Ask AI from the top of Competitive Teams. The chat keeps your draft and last recommendation if you stop or retry."] },
  { version: "2.12.5", items: ["Competitive Teams: Ask AI on the Battles card to talk through a build or team, then create the saved presets in one tap. Your active moves, held items, and party stay unchanged."] },
  { version: "2.12.4", items: ["Ask AI: Rivals now accepts valid ChatGPT replies even when the stream header is missing."] },
  { version: "2.12.3", items: ["Ask AI: Connect your ChatGPT plan on your iPhone and ask for build suggestions without leaving Rivals. Preview and confirm before saving."] },
  { version: "2.12.1", items: ["Builds (Beta): Pick ChatGPT or Claude in Settings. Ask AI copies a prompt for your Pokémon, then you can paste back a reply, preview it, and save it as a new build or update a saved one. Your active moveset stays unchanged."] },
  { version: "2.12.0", consolidatesSince: "2.11.0", items: ["Friends & Messaging: Open the inbox and start new groups from the Battles header. Direct messages stay on friend rows. Wishlist sits next to Add and opens a three-slot sprite picker with region filters, optional search and Missing or All views.", "Battle Frontier: Team pickers have a close button and an inset scrollbar. Search for held items directly in the Tower picker, with results visible above the keyboard. Search boxes have no outer glow.", "Home Goals: Completed goals no longer fill the preview. Claimable rewards keep their indicator, and species research shows the remaining level requirement once its points are met."] },
  { version: "2.11.6", items: ["Friends: Wishlist now sits next to Add, with your wanted Pokémon below. Use the button on a friend’s row to message them directly.", "Messaging: Open the inbox from the Battles header. Start groups with New Group or choose a conversation without opening one automatically."] },
  { version: "2.11.5", items: ["Battle Tower: The held-item search stays visible above the keyboard.", "Friends: Messages, Wishlist, and wanted Pok\u00e9mon share one compact panel, with an unread message count.", "Search: Search boxes no longer show a heavy glow when focused."] },
  { version: "2.11.4", items: ["Friends: Messages and Wishlist now sit in a compact action row without oversized pills.", "Battle Tower: Open a held-item picker to search and select a result in the same place."] },
  { version: "2.11.3", items: ["Friends: Your trade wishlist has three sprite slots. Browse missing Pokémon by region, search by name, or switch to All to request one you already own. Messages and Wishlist buttons are more compact.", "Battle Tower: Tap the magnifying glass beside a held item to filter just that Pokémon’s dropdown without clearing its selection."] },
  { version: "2.11.2", items: ["Battle Frontier: Search for held items in the Tower without losing your selections. Tower and Hall pickers have a top-right close button and a scrollbar that stays clear of the controls."] },
  { version: "2.11.1", items: ["Friends: The online count and Add button sit beside Friends. Messages and Wishlist have labeled buttons below, followed by your wishlist Pokémon."] },
  { version: "2.11.0", items: ["Friends & Trades: Tap a friend’s wishlist Pokémon to open a trade and search your collection. The Friends controls are more compact.", "Battle Teams: Change held items for a Tower or friend battle while keeping your saved builds intact.", "Battle Moves: Smeargle keeps moves learned with Sketch. Slaking recharges and loafs on the same turn, and interrupted Focus Punch shows the correct message."] },
  {"version": "2.10.0", "items": ["Hunts: Claim banked rewards when the hunt ends. Pokémon EXP and catches still count immediately. Long hunt summaries load in batches, and a failed throw no longer looks like a catch.", "Legendary Catches: Every successful catch now adds that Pokémon to your Collection, even if you already own one.", "Friends & Trades: Show friends up to three Pokémon you’re looking for. The message header stays below the status bar, and opening an existing trade no longer flashes.", "Trainer Battles: Solo fights won’t get stuck waiting on a friend. Tower trainers sometimes switch for a better matchup.", "Sinnoh Battles: Platinum-style HP boxes, dialogue, battlefields, and Pokémon entrances are closer to the original.", "Battle Animations: Poké Balls stay visibly sized during throws and catches. Spread moves animate once, and Ember and other projectiles still play on misses.", "Shiny Incubator: If the egg’s normal shiny roll fails, the special incubator adds a separate 25% chance.", "Startup: Rivals goes from the animated intro straight into the game, with no second loading animation."]},
  {"version": "2.9.0", "items": ["Battle Tower: The same Pokémon can show up with different moves and held items. Expect more varied matchups and less reliance on Outrage.", "Item quantities: Hold + or − to feel one haptic tick per count change. Feedback stops at the limit and follows your Haptics setting."]},
  {"version": "2.8.0", "items": ["Hunt & Eggs: Hatch between encounters, refill an open incubator, then tap Resume Hunt. Your chain stays intact, and the pause survives reopening the app.", "Trading: A friend's Trade button reopens your existing offer. The recipient gets a notification that opens the exact offer.", "Friends Chat: The header and Send stay visible when the keyboard opens. If iPhone notification setup fails temporarily, Rivals retries when you return or reconnect.", "Collection & Pokédex: Compare two Pokémon of the same species side by side, even across boxes. Tap Seen for seen-but-uncaught Pokémon or Unknown for undiscovered entries.", "Legendary Encounters: Retry right away before your first catch. Each attempt still costs one ticket."]},
  {"version": "2.7.0", "items": ["Release Alignment: Beta now runs the same build as Main. No gameplay changes since Beta 2.6.1."]},
  {"version": "2.6.1", "items": ["Competitive Builds: Save the Pokémon’s current moves and held item right from the Builds dropdown. A changed setup saves as a new build, leaving earlier builds alone.", "EV Berries: Use several at once to raise friendship even at 0 EVs. Max stops when neither friendship nor EVs can change."]},
  {"version": "2.6.0", "items": ["Idle Expeditions: Pack as many Poké Balls as you own and try up to three throws per encounter. New trips roll encounters every 3–6 minutes on foot, with no fixed encounter cap.", "Elite Four: Start a League run while your expedition is out. Only Pokémon at home can join; your expedition keeps going.", "Catch Rewards: Every fifth repeat catch grants a Rare Candy. The other four grant candy for that Pokémon’s evolution family.", "Move Learner: Teach compatible Gen IV tutor moves, including Trick for Gardevoir. No TM is needed.", "Battles: Move cards show power and accuracy. Hold a shortcut to change its item, and the Hunt button stays steady during catches.", "Eggs: Incubators stay pinned while you scroll, so eggs farther down the list are easier to drag into a slot.", "Home Goals: See objectives you’re making progress toward instead of completed milestones.", "Pokémon Details: Smogon, PokémonDB, and Serebii links now use the same text size."]},
  { version: "2.5.0", items: ["Shiny Hunts: Reusing battle art reduces memory pressure over long chains. Battles with large collections also stutter less between encounters.", "Battle Bag: Expand collapsible pockets and item descriptions. Items can only target your battle party, and Poké Balls are shown only where you can catch Pokémon.", "Battle Sprites: Shinx, Luxio, and other Gen IV Pokémon now keep the right size when entering battle.", "Bag: Item-use confirmations show quantity beside the selected Pokémon without repeating the item description.", "Appearance: The Classic icon preview follows your background. On iPhone, turn on Match app theme to change its Home Screen icon too.", "Pokémon Details: Smogon opens the Pokémon’s Gen IV strategy guide. You can still send Pokémon to Day Care from Eggs."] },
  { version: "2.4.44", items: ["Collection: Select Pokémon across boxes to move or release them together. Gather previews the exact held items and quantities before you confirm.", "Bag: Buy / Sell opens a popup with separate Max limits for each tab. Use buttons are centered, and item confirmation lines up the recipient, quantity, and buttons.", "Level-up Moves: Keep All skips the remaining offers for that Pokémon without changing its current moves. You can relearn skipped moves later.", "Battles: Landscape puts Chain, Hunt, and Mute above bigger shortcuts with item counts. Friends Doubles shows one replacement prompt and only the opponent’s Poké Ball count.", "Shiny Hunts: If a hunt is interrupted, Rivals shows your saved chain and lets you resume without resetting it.", "Messages: Tap Message on a friend to open just their chat. The composer stays above the keyboard, and new messages don’t pull you away from older ones.", "Trainers: Collapse trainer lists to reach Area Sightings sooner. Gyms keep the rules in Info and the Bag button on the right during a run."] },
  { version: "2.1.46", items: ["Shiny hunts: Battle images are reused instead of piling up in memory across encounters, reducing memory pressure during long hunts.", "Battle performance: Large collections cause less stutter between encounters. An optional server update also makes online battle responses smaller."] },
  { version: "2.1.45", items: ["Battle Bag: Expand compact rows to read about an item before using it. Pockets remember what you close, items target only your battle party, and Poké Balls appear only in wild battles.", "Battle sprites: Shinx, Luxio and other Gen IV Pokémon stay the right size when sent out in singles, doubles and multi battles.", "Bag & menus: Beta now always uses the new Bag, Pokémart and Move Learner. When using an item, quantity sits beside the selected Pokémon and the description appears just once.", "Classic icon: The in-app preview follows your background. Turn on Match app theme under App icon to match the Classic iPhone Home Screen icon too.", "Pokémon Details: Tap Smogon beside Move to box for that Pokémon’s Gen IV guide. Sending Pokémon to Day Care is still available from Eggs."] },
  { version: "2.1.44", items: ["Messages: Tap Message on a friend to open just their chat. The keyboard no longer crowds the composer, and new messages won’t pull you away from older ones.", "Bag: Buy / Sell opens a popup without leaving the Bag. Each tab has its own Max, so you can buy what fits and you can afford, or sell what you own.", "Trainers: Tap the caret to collapse trainer lists and reach Area Sightings sooner. Gym rules are under Info, and Bag stays on the right during a run."] },
  { version: "2.1.43", items: ["Collection: Select Pokémon across boxes to move or release them together, or preview the exact items they’re holding before gathering them.", "Bag: Use buttons are centered. After choosing a Pokémon, the recipient, quantity, and confirmation controls line up.", "Level-up Moves: Keep All skips the remaining offers for that Pokémon while keeping its current moves. You can relearn skipped moves later.", "Battles: In landscape, the chain, Hunt, and mute sit above larger shortcuts with item counts. Friends Doubles shows one replacement prompt and only the opponent’s Poké Ball count.", "Shiny Hunts: An interrupted hunt shows your saved chain and lets you resume without resetting it."] },
  { version: "2.3.41", items: ["Friend Battles: Battle animations and text play at normal speed in all Friend Battles. Your saved solo speeds are unchanged.", "Gift Desk: Gift popups can now show a picture alongside the reward and message."] },
  { version: "2.1.41", items: ["Friend Battles: Battle animations and text play at normal speed in all Friend Battles. Your saved solo speeds are unchanged."] },
  { version: "2.1.40", items: ["Gift Desk: Add a JPEG or PNG to a gift and preview it before sending. The image appears with the reward in the player’s gift popup."] },
  { version: "2.2.39", items: ["Gift Desk: Receive gifts with custom messages. The owner can send items, shiny eggs, or Pokédollars to Beta, Main, or all existing accounts without shipping another update.", "Gift notifications: Gifts appear without restarting Rivals, and the popup waits until battle ends. Turn on Gifts in Notifications for an optional iPhone alert.", "Bag & Pokémart: Buy or sell from one Bag item screen with a shared quantity picker. Retap the active tab to open or close visible sections. The Type sort label now matches on both screens."] },
  { version: "2.1.39", items: ["Bag & Pokémart: Buy or sell from the same Bag item screen. Retap the active tab to open or close visible sections. The Type sort label now matches on both screens.", "Gift notifications: New gifts appear without restarting Rivals and wait until a battle ends. Turn on Gifts in Notifications for an optional iPhone alert."] },
  { version: "2.1.38", items: ["Gift Desk: The Gift Desk can send items or Pokédollars to Beta, Main, or all existing accounts. Branch-specific gifts use the player’s last synced update branch."] },
  { version: "2.1.37", items: ["Gift Desk: Signed-in trainers can receive a gift with a custom message. Once the server is set up, the owner can preview and send items or shiny eggs without another app update."] },
  { version: "2.0.36", items: ["Bag & Pokémart: Items bounce without flashing when tapped. Section and item carets point right when closed and down when open.", "Regional level caps: Train Pokémon with Rare Candy or in higher-cap regions regardless of where you caught them. A Pokémon temporarily scales down only when it battles in a region with a lower cap."] },
  { version: "2.0.35", items: ["Appearance: Foundry, Frostlight, and Canopy lead the picker, with four new themes: Nightbloom, Tidepool, Sunstone, and Stormglass. Appearance dropdowns stay above adjacent controls.", "App icons: Classic now sits on near-black charcoal. Safari Ball and Thunder Stone join the icon picker.", "Bag & Pokémart: Only the expanded item details change tint. Pokémart has round quantity buttons, Max beside plus, and a centered Buy button with the total.", "Liquid Glass: Turning off the shimmer keeps solid tab outlines and visible list dividers.", "What’s New: The close button sits inset at the top right and still scrolls with the header."] },
  { version: "2.0.34", items: ["Appearance: Canopy, Frostlight, and Foundry give pages, cards, and highlights distinct colors. New Poké Ball icons join Classic.", "Bag & Pokémart: Expanded items keep one tint and no longer open a second popup. Find Pokémon is centered, and quantity and Buy line up.", "Friends: The caret points right when closed and down when open. The green online badge is back to its original size, and friend cards have more room.", "What’s New: The close button scrolls with the header, Got it sits after the notes, and the scrollbar clears the rounded corners."] },
  { version: "2.0.33", items: ["Friends: Collapse the list and keep the online count, Messages, and Add visible. Each friend’s actions sit on the right in a shorter card.", "Eggs: Tap Info beside Incubators to see your upgrade. Drag an egg toward either screen edge to scroll while you hold it.", "Journal: The reset description, tabs, and first objective sit closer together. Legendary help is beside the description.", "Collection: Species sort shows the strongest total IVs first within each species. Species and IVs views show each boxed Pokémon’s total out of 186."] },
  { version: "2.0.32", items: ["Bag & Pokémart: Favorites and Limited Purchases collapse, headers stand out, and rows appear together. Both screens remember your setup, and Buy takes you straight from a Bag item to its exact listing."] },
  { version: "2.0.31", items: ["Bag & Pokémart: Favorites and limited purchases have their own cards. Hold to pin with haptic feedback, and choose All Items + Type to collapse item groups."] },
  { version: "2.0.30", items: ["Bag and Pokémart: the press highlight stays flush across each compact item row, without shrinking or clipping."] },
  { version: "2.0.29", items: ["Bag: New menus now uses compact rows matching Pokémart, with owned quantities at a glance. Search, sorting, pins, and item use work as before."] },
  { version: "2.0.28", items: ["Pokémart: compact rows show the owned count and price. Tap to see details, choose a quantity, and buy.", "Hunt: fixed a freeze when a catch finishes hatching an egg. Continue to the next encounter with working battle controls."] },
  { version: "2.0.27", items: ["Move Learner: see compatible TMs you own or can buy. Open the exact TM in Pokémart and return to the same move after buying it.", "Move Learner: fixed the jump when swiping back to Pokémon Details."] },
  { version: "2.0.26", items: ["Bag: Find Pokémon opens Party and Collection. Pick a recipient, then confirm on the item. Back or swipe cancels without spending it."] },
  { version: "2.0.25", items: ["Items: full-width Bag and Pokémart tabs, matching arrows, and cleaner expanded Bag rows.", "Move Learner: aligned back arrow, single-line Known moves button, and swipe back without losing your place."] },
  { version: "2.0.24", items: ["Move Relearner: standard page header, a rounded replacement panel, and distinct Learned, TM, and HM sections in All."]},
  { version: "2.0.23", items: ["Move learner: rounder cards, fewer labels, and TM stock shown inside the move description.", "Bag: press and hold to pin or unpin, and use Recent to see newly acquired items below your pins.", "Bag and Poké Mart: more compact controls and remembered filters and sort. The Mart keeps inline buying without the basket."]},
  { version: "2.0.22", items: ["Try New menus under Settings → Beta previews. Turn the switch off to get the original menus back.", "The move learner gets a full searchable page. The Bag opens in place and lets you search for an eligible Pokémon.", "Buy directly in a Poké Mart row, or put several items in a basket and check out together. Online basket checkout requires the matching game server."]},
  { version: "2.0.21", items: ["Battle rewards: the rewards card and catch summary are no longer white when Liquid Glass is off.", "Triples and Quads portrait: the battle screen now scrolls by touch, so the controls are no longer cut off."]},
  { version: "2.0.20", items: ["Collection: the Shiny and Favorites filter buttons now show a clear on or off state, a neutral outline when off and a gold glyph with a gold ring when on.", "Settings: the colour dropdowns (battle border, theme and tint colours) open upward and scroll when there is not enough room below, so no option is cut off near the bottom of the screen.", "Landscape battles: the chain count moved to the top right of the battle screen, so it no longer pushes the shortcut row over the Hunt button.", "Triples and Quads: they always play at Normal text and 1x battle speed (your saved settings are untouched), and the Quads ready bubbles no longer overlap.", "Triples and Quads portrait: the controls grow to fit their content and the battle screen scrolls to the bottom bar, and in Quads your ball row sits beside your first card instead of covering the opponents.", "Doubles and Quads: spread moves such as Earthquake, Surf and Explosion now animate on every Pokémon they hit, and moves with no target such as Reflect, Spikes and Rain Dance play on their user."]},
  { version: "2.0.19", items: ["Hunt mode: a Hunt paused for an egg hatch now resumes even if the hatch finished first, and a live battle never keeps its controls hidden.", "Collection: a new Shiny filter button sits left of Favorites and shows only your shiny Pokémon.", "Pokémon details: a shiny is now marked by the standard Shiny glyph beside its name, replacing the separate Shiny badge in the Hunt row."]},
  { version: "2.0.18", items: ["Catching: the Pokémon is no longer left standing under the ball. It now rises into the ball as it shrinks, and a break-out pops it back to its spot.", "Battle move animations follow your display's frame timing, so they run smoother on ProMotion iPhones, and no longer leave a listener behind for every move played."]},
  { version: "2.0.17", items: ["In portrait battles the heading no longer covers the top of the battle screen."]},
  { version: "2.0.16", items: ["Bottle Caps: Silver and Gold Bottle Caps no longer need a Pokémon of Lv. 50 or higher. Any Pokémon with an IV below 31 can be hyper trained.", "During a battle or wild encounter you can now use Eggs and Day Care, rearrange or release stored Pokémon in the Collection, and claim quests. Party changes, shopping, equipping and anything that adds or removes Bag items stay locked. Eggs that hatch mid-battle go to the Collection. Needs the matching server update.", "Catching: every ball is now thrown as itself, with its own sprite and name (Net, Dive, Nest, Repeat, Timer, Luxury, Premier and the rest, no longer a Poké Ball), Ultra Ball no longer reads \"a Ultra Ball\", and the Safari Zone logs \"You threw a Safari Ball!\".", "Portrait battles: the page no longer scrolls. The battle screen runs edge to edge and the Bag, Pokémon and move lists scroll inside the control box above the bottom bar.", "Liquid Glass off now gives a flat, solid-colour look with no outlines or drop shadows, keeping selected states, animations and Increased Contrast outlines.", "Hunt mode: fixed a freeze that left the battle controls hidden after Stop, a dropped connection or a missing saved location.", "Landscape: Hunt and sound now use the same pill corners as the ball and item shortcuts, and the notch side stays steady while you turn the phone, for less jitter."]},
  { version: "2.0.15", items: ["BP shop: tapping a price now opens a confirmation popup showing the item, its BP cost, your BP and your BP after. Cancel or a tap outside buys nothing, and Confirm is disabled if you are short.", "The Gen 1 and Gen 2 TMs in the Poké Mart are now named for their move (Body Slam, Fire Punch) instead of TM08 Body Slam (Gen 1). The game and TM number stay in the description. HMs no longer show in the Poké Mart and stay in the Bag.", "Landscape battles: the top row of ball and item shortcuts, Hunt and sound is now sprite-only pill buttons without counts, sized to the controls column so it sits right above the controls and no longer reaches over the battle screen.", "Battle HP boxes draw the app's Shiny glyph (three gold sparkles) instead of a pixel star, in Emerald and Sinnoh styles, solo and friend battles.", "Landscape on a Dynamic Island iPhone: every screen (Home, Pokémon, Expeditions, Battles, Research and their popups and sheets) now insets only the notch side, so content uses the full width on the free side.", "Also new on Main since 2.0.13, from Beta 2.0.14: glyph Rarity and Sort buttons for Eggs waiting, 47 Gen 1 and Gen 2 TMs in the Poké Mart, friend Doubles, Quads and Triples battle animations with trainer figures and shiny stars, and a larger landscape battle screen.", "Accounts need the matching server update for the Gen 1 and Gen 2 TMs."]},
  { version: "2.0.14", items: ["Eggs waiting: the Rarity and Sort controls are now two small glyph buttons on the Eggs waiting heading. Tap one for a small popup of choices. The Pokémon filter is gone, and Showing X of Y and Clear appear below the heading while a filter or sort is on.", "The Poké Mart sells 30 Gen 1 TMs (Kanto) and 17 Gen 2 TMs (Johto) for moves that had no machine, with the real game numbers, prices and learnsets. Gen 1 machines work on the original 151 species and Gen 2 machines on the first 251. They are stocked by TM research, can also drop in the wild and sell at half price.", "Friend Doubles, Quads and Triples now play the single-battle animations: a thrown Poké Ball and send-out, shiny sparkle, Emerald's animated foe frames, trainer and victory music, the Castform form change and the Foe prefix on opponent moves.", "Friend battles show trainer figures for the opponents and a shiny star in HP boxes, and your friend's chosen avatar stands across the field in friend Singles.", "Landscape battles: on Dynamic Island iPhones the inset now sits only on the notch side, so the battle screen grows into the other edge. Controls are narrower with tighter spacing, and Doubles, Quads and Triples screens fit short landscape screens.", "Accounts need the matching server update for the Gen 1 and Gen 2 TMs."] },
  { version: "2.0.13", items: ["Triples and Quads: ready bubbles show who has chosen (Ready or Choosing) for every trainer still in, with a turn timer countdown when the room has one, replacing the dashed waiting box.", "Triples and Quads: a Last turn recap panel can be reopened while you are choosing, waiting or out, and a trainer who is eliminated sees their placement right away.", "Triples: the gang-up -25% rule is switched off for now, so no tag shows on screen and the AI no longer plans around it.", "Triples: opponents sit lower so tall sprites like Dragonite are no longer cut off by the HP cards, and the header reads Friends: Triple, Quad, Double or Single Battle for friend battles without the Battle Hall or Tower BP and battle number.", "The host of a friend battle (Singles, Doubles, Triples or Quads) can now cancel it for everyone, after a confirm, any time before a winner is decided. Cancelling awards nothing, and the other trainers get a notification and a note that the host cancelled.", "Leaving a waiting friend battle now only removes you instead of closing it for everyone, and the host's Close on a waiting room cancels it and notifies invitees.", "Friend chat: delete your own message (both sides see Message deleted), mute a friend or group to silence alerts and the unread dot, and react to a message with a heart, thumbs up, laugh, surprise or sad.", "Friend chat: send a battle or trade invite card that opens the existing battle setup or trade screen, see when a friend is typing, get faster delivery while a chat is open, and tap quick replies like GG!, Rematch? and Thanks!.", "Accounts need the matching server update for friend battle cancel, Triples and Quads status and friend chat upgrades."] },
  { version: "2.0.12", items: ["Eggs waiting has Rarity, Pokémon and Sort controls above the grid when you have two or more eggs waiting, with a Showing X of Y count and a Clear button. Dragging to reorder pauses while a sort is active.", "Popup X buttons (incubator and egg sheets, Held item sheet and What's changed) now stay pinned in the upper right while the popup scrolls, and Cancel, Later, Not now, Skip and No thanks are pinned like Close and Done.", "Trainer AI understands more moves: Roost, Defog, Rapid Spin, Skill Swap, Role Play, Gastro Acid, Psycho Shift, Power, Guard and Heart Swap, U-turn, Baton Pass, Last Resort and self-lowering moves such as Close Combat and Draco Meteor.", "Kanto route and Gym trainers (144 Pokémon on 43 trainers) now carry FireRed and LeafGreen's hand-picked movesets.", "Battle Tower: Frontier Brain Anabel's Silver and Gold teams now use Emerald's own moves, items, natures, IVs and EVs.", "Accounts need the matching server update for the trainer AI, Kanto movesets and Anabel's teams."] },
  { version: "2.0.11", items: ["Competitive Teams builds: the Add a move, Held item and Choose a Pokémon sheets scroll properly by touch when they open on top of Edit build.", "Edit build popup: the scroll bar sits clear of the cards, move rows show full move names with up, down and remove in the corner, the Battle Frontier note is gone, and the Pokémon header is left-aligned with the level and types on one line.", "Builds and Teams lists: Edit is a small pencil next to duplicate and delete in the card corner, the held item sits underneath, and Delete? swaps the icons for Keep and Delete.", "The update popup keeps View Update and Later in view while the notes scroll inside it, with a compact layout in landscape.", "Pinching to zoom no longer squeezes popups into the top corner; the keyboard is only assumed when a text field is focused and the page is not zoomed.", "Moves it can learn uses the same move cards as Known moves, with category, power, accuracy, PP, type and TM/HM source, plus an (i) button for full details.", "Press-and-hold details only open on a deliberate hold; moving the finger or scrolling cancels them everywhere they are used.", "No server changes since 2.0.9."] },
  { version: "2.0.10", items: ["Search sheets stay above the keyboard: Choose a Pokémon, Held item and Add a move in Builds, and every other popup (Mart, Day Care, expeditions and more), now fit the visible area when the keyboard is up, with the list search pinned at the top.", "Goals, Journal and Research: section chevrons point right when closed and down when open, and the Species and areas heading is gone so Species research and Area mastery sit directly under Field Research.", "Removing a held item keeps the menu open: the Bag stays on the same Pokémon showing Holding nothing, and the Day Care or Egg held item sheet stays open showing No item, so you can assign another item right away.", "No server changes since 2.0.9."] },
  { version: "2.0.9", items: ["Swiping back now works from anywhere on screen, including the empty area below a short page. Popups still never swipe away.", "Locations: the grouped in-game-order list remembers which groups you opened or closed, separately for each region, and restores them when you reopen the app.", "Goals, Journal and Research share one look: the same header, section headings, cards with progress bars and reward chips, and empty state. Nothing about how they work changed.", "EV-reducing berries (Pomeg, Kelpsy, Qualot, Hondew, Grepa and Tamato) can be used several at a time, with a Quantity stepper and a Max button that stops at 0 EVs.", "Gen 4 Pokémon you catch before Sinnoh (Bidoof, Starly, Shinx and the rest) can now evolve by level, Rare Candy and trade. New Gen 4 evolutions of older species still wait for Sinnoh.", "Accounts need the matching server update for the multi-berry use and the earlier Gen 4 evolutions."] },
  { version: "2.0.8", items: ["Competitive Teams: swiping back from the Teams or Builds list now slides straight to Competitive Teams, with no flash of the Battle tab. With a sheet or editor open, the swipe closes it in place and still asks before discarding changes.", "Choose a Pokémon, Held item and Add a move now have an X in the upper right, so every build sheet can be closed the same way."] },
  { version: "2.0.7", items: ["Competitive Teams: swiping back now steps up one level at a time instead of leaving the whole section.", "The Team and Build editors have an X to close them. If you changed something, it asks before discarding.", "In the Build editor, the first option is now labelled Base instead of As it is."] },
  { version: "2.0.6", items: ["Battles now has a Competitive Teams card in the Battle Frontier style. Open it to reach your saved Teams and Builds.", "Team and Build cards are richer: each shows sprites, types, held items and moves at a glance, with Edit, one-tap Duplicate and two-tap Delete.", "The Build editor has no dropdowns: tap the item tile for a searchable item sheet, and tap each of the four move slots to pick a move, with reorder and remove.", "The Team editor shows four slots with a Collection-style Pokémon picker, a Build chip on each slot, and reorder and remove.", "The Battle Tower, Battle Hall and friend battles now pick from Collection or Competitive. When a battle brings fewer Pokémon than your saved team, it tells you which ones will be used.", "Popups no longer show a second Close button. Each long popup keeps its own Close, Done or Continue control pinned in view, and a tap outside still closes it."] },
  { version: "2.0.5", items: ["Friend battles: new Quads, a 2v2 multi battle. Pick a partner and fight two foes, each trainer sending one Pokémon at a time, on the Double battle stage. Play offline in the Simulator or challenge friends.", "Friend Doubles now need 4 Pokémon (2 on the field, 2 in reserve). Singles and Triples still take 3.", "The friend battle team picker now looks like the Collection, with filters, your party across the top and boxes below.", "New Builds: save a held item and up to 4 moves for a Pokémon, plus saved teams of builds, and use them in the Battle Tower, Battle Hall and friend battles. Nothing changes on the Pokémon itself, and no berries or items are used up. Find them on the Battles tab.", "Move Learner: owned TMs and HMs appear in the Moves popup, a dropdown replaces the long list, and a Reorder button sets your battle menu order.", "The Poké Mart’s TM filter now lists the HMs you own.", "Goals is split into collapsible sections with a Completed list. Oak’s ticket supplies now show only on Research.", "Mach Tuning shows its Acro Bike ride requirement as a counter, such as 7/15.", "Hunt pauses while an egg hatches and resumes when you close the hatch popup.", "Pokémon pulled in by Roar, Whirlwind, Dragon Tail and Circle Throw now show on the battle screen.", "Evolution requirements show a Poké Ball on species you have registered in the Pokédex.", "Every popup now has a capped height, a thin scrollbar and pinned Close bars, and no longer closes with a swipe. The Day Care held item sheet gains a search box.", "Accounts need the matching server update for Quads, Builds and Doubles with 4 Pokémon, plus the Move Learner and Goals changes."] },
  { version: "2.0.4", items: ["Friend battles: pick your team from your Party or your Collection.", "Friend Singles, Doubles and Triples now all take exactly 3 Pokémon. Doubles keeps one in reserve.", "Messages can be opened while you wait in a friend battle and from battle cards, with a green unread count.", "Friend Singles and Doubles show each team as a row of Poké Balls that turn grey as Pokémon faint.", "Trade: Pokémon in the Collection picker are centred in their tiles.", "Day Care: each parent shows its held item, and you can give, swap or take back items in one tap.", "Day Care: sprites no longer show through the selected Pokémon bar.", "Accounts need the matching server update for friend battles. Friend battles now need a team of 3."] },
  { version: "2.0.3", items: ["Destiny Knot no longer turns up in random item finds. Get it from Oak’s Red string research at the Poké Mart, once a week. Knots you already own are kept.", "Friend notices (requests, battles, messages and trades) now buzz, following your Haptics setting.", "You now get an in-app notice when someone accepts your friend request.", "With Push alerts on, messages, group messages, accepted battles and battle results now send phone alerts.", "Idle expeditions: the bike row is a simple switch with your Torkoal Coal count. The full explanation shows once, then behind the info button.", "Idle expeditions: the Collection tab has a new Best Fit sort that shows Pokémon rated Good or Great for the place.", "Singles: your HP card stays the same size and position at the level cap, so its bottom is no longer cut off.", "Accounts need the matching server update for the new phone alerts and the Destiny Knot change."] },
  { version: "2.0.2", items: ["Settings are reorganized: one consistent layout on every page, shorter descriptions, and nothing removed.", "New Sound page holds Interface sounds, Battle audio, Mute by default and Max volume.", "New Tips & guides page under Help holds Tips, How eggs work and the Gen 4 Mechanics reference.", "Battle Settings now covers Speed, Controls, After battle and Battle border. The Dynamic Island Pokémon and Reduce Motion switches are in Appearance.", "Notifications are grouped into Push alerts, Notify me when, Friends & party and In-game notices, and Check for Updates sits with Update branch.", "Text speed has finer steps: Slowest, Slow, Relaxed, Normal, Quick, Fast and Instant. Your saved choice carries over.", "Singles: your HP card sits higher, so the text box no longer covers your HP numbers.", "Oak’s Lab: a new Max button puts all your research points into a project, or just what it still needs, and no contribution spends more than that.", "Oak’s Lab: a project you add points to now moves to Working on the next time you open the screen, not while you are on it.", "Accounts need the matching server update for the Max button and capped contributions."] },
  { version: "2.0.1", items: ["Triples: a trainer both opponents aimed at last turn now takes 25% less move damage (it was 17%), and the tag on the screen says −25%. A move that missed still counts as aimed.", "Triples: when two Pokémon tie on Speed, the turn order rotates between the three seats instead of being random.", "Triples: a battle still going after 60 turns is called, and the trainer with the most HP left wins.", "Triples with friends: a turn nobody answers for two minutes is played by a trainer AI, and a player who lets that happen twice in a row forfeits.", "Accounts need the matching server update for the Triples turn timer."] },
  { version: "2.0.0", items: ["New Triples battles: three trainers with three Lv. 50 Pokémon each choose in secret, and the last one standing wins. Play two AI rivals in Simulator, or challenge a friend and add a second friend or an AI.", "In Triples you pick who each move hits. Spread moves hit both, Counter hits back at its attacker, and a trainer hit by both opponents takes 17% less move damage next turn.", "Triples has its own stage with HP cards and Poké Ball markers, full move animations, battle text and HP cards that show the target, and a Gold, Silver and Bronze podium.", "Rydel’s bikes shorten idle expeditions: the Acro Bike (3 hours), then after 15 rides the Mach Bike (2 hours). Rides burn Torkoal Coal found on expeditions.", "Sinnoh’s Team Galactic story battles are on, and the Sevii Islands open in Kanto after you beat the Champion, with 91 FireRed trainers.", "Great Marsh has daily visiting Pokémon and time-of-day encounters.", "New VS Seeker research makes the first trainer or Gym rematch each day free of tickets, and Oak’s orchard stocks the new Fiwapa Berry.", "Easier-to-read Battle Frontier result cards, tighter Safari Zone screens, and a Poké Ball on Safari encounters you have already caught.", "Slower battle text, with Battle speed now changing text and pauses too, and smoother move animations.", "Journal legendary cards are trimmed and explain shiny chains once. Oak’s Lab no longer hides projects, so anything you hid shows again.", "Accounts need the matching server update for Triples, bikes, Great Marsh visitors, VS Seeker and the Fiwapa Berry."] },
  { version: "1.6.11", items: ["Triples: battle text now names the target of single-target moves, adding the trainer’s name when two Pokémon share one.", "Triples: the targeted Pokémon’s HP card gets a pulsing red outline and a small crosshair until the move ends.", "Accounts need the matching server update to see the Triples target in battle text and on HP cards."] },
  { version: "1.6.10", items: ["Triples: a move aimed at a Pokémon that has already fainted now hits the opponent still standing.", "Battle text types and stays up more slowly, and Battle speed now changes the text and pauses too, not only the animations.", "Triples: target buttons show the Pokémon’s name and a larger picture.", "Triples: final standings are now a Gold, Silver and Bronze podium with each trainer’s avatar.", "Safari Zone: the “already caught” Poké Ball is now in the upper-right corner of the encounter card.", "Accounts need the matching server update for the Triples targeting fix."] },
  { version: "1.6.9", items: ["Rydel’s bikes swap order: Rydel’s Cycle Works now gives the Acro Bike (3-hour expeditions), and after 15 rides Rydel’s Mach Tuning upgrades it to the Mach Bike (2 hours). Finished projects are kept.", "The Rydel’s bike projects have the corrected spelling, shorter descriptions and a working bicycle icon.", "Oak’s Lab no longer has Hide buttons or a Hidden projects section; anything you had hidden shows again.", "Three-way battles are now called Triples.", "Smoother move animations: lunges and wind-ups travel toward the target, sprites keep their front-to-back order, and the hit shake is steadier.", "Accounts need the matching server update for the bike changes and the Triples wording in notifications."] },
  { version: "1.6.8", items: ["Rydel’s bikes for idle expeditions: Oak’s Rydel’s Cycle Works project gives a Mach Bike (3 hours), and after 15 rides Rydel’s Acro Tuning project upgrades it to an Acro Bike (2 hours). Rides burn Torkoal Coal found on expeditions.", "Team Galactic’s story battles are on in Sinnoh: grunts, Mars, Jupiter, Saturn and Cyrus, with more at Stark Mountain after the Champion.", "The Sevii Islands open in Kanto after you beat the Champion, with 91 FireRed trainers.", "Great Marsh now has daily visiting Pokémon, and its encounters follow the time of day.", "New Oak project, VS Seeker research: the first trainer or Gym rematch each day needs no ticket.", "New Fiwapa Berry: a held or Bag berry that restores a quarter of max HP at half HP or less. Oak’s orchard stocks it.", "Three-way battles now play the full move animations, aimed at the Pokémon they target; moves that hit both opponents play on each.", "Three-way stage redesign: the two opponents stand side by side on their own platforms with HP cards and Poké Ball markers above them, and target buttons show a small picture and the trainer’s name.", "Fixed a crash in three-way battles when the Gen 3 or Gen 4 visual style was selected.", "The Battle Tower, Battle Factory and Battle Hall result card is easier to read: large BP reward, round progress, Streak and Best tiles, and a bigger Next battle button on the Tower.", "Safari Zone screens are tighter, with one-row area and method pickers and the time of day as a small chip.", "A Poké Ball now marks Safari encounters you have already caught.", "Journal legendary cards are trimmed to what you need, and a one-time popup explains how legendary shiny chains work.", "Accounts need the matching server update for the new battles, Great Marsh visitors, VS Seeker, Fiwapa Berry and bikes."] },
  { version: "1.6.7", items: ["Three-way battles: three trainers with three Pokémon each at Lv. 50 choose in secret, and the last trainer standing wins.", "Pick which opponent each move hits. Spread moves hit both, and Counter hits back at the opponent who hit you.", "A trainer both opponents damaged last turn takes 17% less move damage on the next turn.", "Simulator accounts can play offline against two trainer AIs: open a rival’s Battle and choose Three-way.", "Accounts can challenge a friend to Three-way and add a second friend or a trainer AI. This needs the matching server update."] },
  { version: "1.6.6", items: ["Egg rarity no longer sets a minimum IV. Higher rarities now improve your odds instead: taking the better parent’s value, copying one more IV, and rolling uncopied stats twice. Rare and Legendary eggs still guarantee one and two perfect IVs.", "Egg moves now depend on rarity: Common eggs get none, Uncommon have a 50% chance of one, Rare get one (sometimes two) and Legendary get two (sometimes three).", "Egg moves a parent has equipped are passed down first. Eggs already waiting hatch under the new rules."] },
  { version: "1.6.5", items: ["The Battle Frontier adds Platinum’s Battle Factory (rent three Pokémon and swap after each win) and Battle Hall (one Pokémon, pick the challenger’s type), with their own streaks, bosses and Battle Point rounds.", "Gen 4 forms arrive: Rotom’s appliances, Giratina’s Origin Forme, Sky Shaymin, Arceus by Plate, Burmy and Wormadam cloaks, Cherrim in sunshine and East Sea Shellos and Gastrodon. Gen 4 art also shows female differences.", "Daily swarms: each region has one species crowding a route you have opened, shown at the top of the Expedition list.", "Trophy Garden and Eterna Forest get a different visitor each weekday, and Pokémon Day, Valentine’s Week, Halloween nights and the Winter Festival bring special wild Pokémon.", "The Pokémon leading your party now uses field abilities such as Synchronize, Static, Magnet Pull, Cute Charm, Compound Eyes, Keen Eye, Pressure, Pickup and Honey Gather.", "Many moves that only had a plain hit or hop, including the Gen 4 moves, now have their own battle animations.", "Sinnoh battles use Platinum’s text box and message font.", "Sinnoh trainers pay Platinum’s prize money.", "Sinnoh and Johto trainers, and Kanto’s Gym Leaders, Elite Four, Champion and rival, now use their cartridge movesets.", "Trainers understand Gen 4 move effects better and no longer waste turns on moves that would fail.", "Johto’s level cap no longer drops after Jasmine, and trainers whose teams are above your cap now need the badges that cover them."] },
  { version: "1.6.4", items: ["Unown now comes in all 28 forms (A to Z, ! and ?). Unown you already own are the A form.", "Substitute now shows Emerald’s Substitute doll in single and double battles: it drops in, takes hits, breaks, and is recalled on a switch.", "In Sinnoh, the Pokémon in Oreburgh Gate B1F now need the Coal Badge.", "Route 211’s western side now opens at 2 badges, along with Mt. Coronet. Its eastern side and trainers still need 5."] },
  { version: "1.6.3", items: ["The Journal has 17 new daily goals and 12 new weekly goals, covering types, the Safari Zone, the Battle Tower, trainers, time of day, evolutions, eggs, friends and more.", "21 new long-term Journal chains, such as Type Mastery, Tower Record, Safari Collector, Breeding Journal and Held-Item Hunter. Some start counting from this update.", "Three new Oak projects add Poké Mart stock: Oak’s orchard (berries), Revival ward (Max Revive, Revival Herb, Max Elixir and Sacred Ash) and Red string research (Destiny Knot).", "Rematch legendaries you have caught for 1 Expedition Ticket, with no new research or day-long wait.", "Each legendary has its own shiny chain: only catching it adds to the chain, and catching its shiny resets it. A shiny caught in a rematch is always kept."] },
  { version: "1.6.2", items: ["Post-game Pokémon stay locked until you beat that region’s Champion, including egg, Oak request, idle and hunt pools. Area sightings show them with a lock.", "Johto fishing and Rock Smash encounter rates now match HeartGold and SoulSilver, and Darkrai appears at Lv. 50.", "Johto battles now use Emerald’s battle boxes, backdrops and frame.", "iPhone widgets have a new Emerald look with framed panels, platforms for sprites and eggs, and a level badge and EXP bar for your Partner.", "The Battle Tower win card shows the defeated trainer, total Battle Points, round progress and your best streak.", "The Poké Mart has a new Berries filter.", "Battle Frontier shop sections can be collapsed, and the shop remembers which ones you closed.", "The Sell button matches the other toolbar buttons, and the Sell popup shows how many you own.", "Cleanup: removed stray duplicate files and updated the README, FAQ, game guide and roadmap for Sinnoh."] },
  { version: "1.6.1", items: ["Battles no longer refuse a move with “Another action is still saving” while the game is quietly saving in the background.", "The Day Care egg count now looks like the Eggs count.", "Update messages and the Walk to hatch question no longer wait until you open What’s New, and they take turns with celebrations."] },
  { version: "1.6.0", items: ["Safari areas and encounter methods fit on screen, with a count of the Pokémon available in the selected area and time of day.", "The Battle Frontier shop sells berries one at a time for 3 BP."] },
  { version: "1.5.11", items: ["Johto’s Safari Zone has four habitats with Pokémon that change by time of day, including rare finds from the original areas.", "Find missing Johto Headbutt, radio and swarm Pokémon as rare encounters. Hoenn’s Safari expansion opens after its Champion, and Route 119 Feebas use the correct levels.", "Safari fishing requires the matching rod unlocked in that region.", "Battle Tower results return to the Frontier without showing old screens on a back swipe.", "All berries in the BP shop cost 3 Battle Points each, with a clarified five-item purchase option.", "Pokémon details show normal or shiny evolution sprites, and the Day Care button counts eggs ready to collect.", "TM and HM teaching shows the move to learn and lets you choose a move to forget from visible move cards."] },
  { version: "1.5.10", items: ["Johto and Hoenn Safari Zones and Sinnoh’s Great Marsh use the Safari run, with their own regional Pokémon and encounter methods.", "Watch live battles between two friends in a read-only view, and tap items in the BP shop to read their descriptions.", "Pokémon Center Vouchers are limited to one a day and appear beside Expedition Tickets in the Poké Mart.", "Rare Candy is less common in random item finds; catch and expedition rewards are unchanged.", "Check and change held items in the Day Care picker, and favorite Pokémon from Collection quick details."] },
  { version: "1.5.9", items: ["Battle Tower pays ₽375 per win and ₽750 per completed round after the daily Battle Point limit.", "Defeated trainers and waiting rematches move below undefeated trainers while Gym challenge numbers stay in order.", "Ability Pills are available in the Battle Tower shop, instead of the Poké Mart.", "Landscape Collection, region selection and egg instructions use the available screen space better.", "Battle Frontier has a centered header, and the Tower card opens team selection or the next battle directly.", "Poké Mart filters and Sell controls are easier to use, with a cleaner header."] },
  { version: "1.5.8", items: ["Seven Apricorn Balls are available after Johto opens, with their individual capture effects.", "Macho Brace and competitive berries are available in the Battle Frontier shop; Silk Scarf, X Accuracy and X Sp. Def are in the Poké Mart.", "Battle Frontier and Tower cards show symbols, Battle Points, entry cost, streaks and highest floor with a cleaner layout.", "Item-use popups organize the selected Pokémon and quantity controls, and Bag search stays aligned with the filters.", "Completed Gyms show a green check beside the earned badge.", "Trade Pokémon using the Party and Collection picker, including box navigation and filters.", "Day Care has a cleaner layout with its information button in the header.", "Gym rival shortcuts open the correct location, including Azalea Town.", "TM and HM details show type, category, power, accuracy, PP and move descriptions."] },
  { version: "1.5.6", items: ["Battle Frontier has a more compact overview, and Battle Tower shows current and best streaks and the highest floor reached.", "Item-use popups organize the selected Pokémon and quantity controls, and Bag search stays aligned with the filters.", "Completed Gyms show a green check beside the earned badge."] },
  { version: "1.5.5", items: ["Trade Pokémon using the Party and Collection picker, including box navigation and filters.", "Day Care has a cleaner layout with its information button in the header.", "Gym rival shortcuts open the correct location, including Azalea Town.", "TM and HM details show type, category, power, accuracy, PP and move descriptions.", "Completed Gyms are marked in location lists.", "The Battle Frontier card has a simpler heading."] },
  { version: "1.5.4", items: ["Battle Frontier has its own overview and facility list, with Battle Tower and the BP shop.", "Region recommendations follow badge progression and available encounters, including in simulated games.", "Idle expedition cards keep their Home position, and level-cap guidance checks the selected party.", "TM and HM details show their move descriptions. Item-use popups no longer overlap their headings.", "Species research rewards show the name and sprite for each family candy.", "Safari Area Mastery remains on the location screen; Oak Research New tags align with project titles.", "The Eggs screen scrolls vertically, and redundant Pokémon level-up, move and evolution banners have been removed."] },
  { version: "1.5.3", items: ["Lickitung evolves after leveling up while knowing Rollout, with clearer evolution and move-learning prompts.", "Find Porygon through Celadon’s Digital Discovery and find Castform and other rare Pokémon in new locations.", "Breed Elekid, Magby, Igglybuff, Bonsly, Mime Jr. and Happiny from catchable parents.", "Battle Tower opponents include Sinnoh Pokémon; Battle Point purchases have no weekly limits, and Ability Pills are available.", "Wild held items use Platinum’s tables across all regions. Visual style now changes available Pokémon, item and battle artwork.", "Claim species and area research together from Goals, with clearer progress and Home notifications.", "Use the Bag between League battles; Poké Mart TM details show their move and type, and Bag and Mart have a New filter.", "Victory Road’s trainers must be beaten before the League. New egg badges clear after leaving the Eggs screen.", "The Battles tab shows tickets, and newly accessible journey sections stay visible. Route 204’s north side requires the Coal Badge."] },
  { version: "1.5.2", items: ["Required rival battles now block the appropriate Gyms and League, with a button to visit the next rival.", "Battle Tower battles show the floor and Battle Points in the header.", "New eggs are marked until viewed, and beaten trainers move to the bottom of location lists.", "Search the Bag, see owned quantities in the Poké Mart, and confirm item use in a popup.", "Favorites use paginated Collection boxes, the tab bar stays full size, and fainted Pokémon cannot join idle expeditions."] },
  { version: "1.5.1", items: [
    "Builds on Pokémon details now use Smogon’s Gen 4 sets. Before Sinnoh opens they only name items and evolutions you can already get.",
    "New Mechanics section under Settings, Appearance: abilities that act differently in Gen 4, species with different abilities and moves with new numbers.",
    "Players with Pokémon from before Gen 4 get a one-time popup showing what changes for their own Pokémon, their moves and their builds.",
    "Suggested builds now prefer strong Gen 4 abilities such as Magic Guard and Technician."
  ]},
  { version: "1.5.0", items: [
    "Sinnoh is here. Beat Hoenn’s Champion and Professor Oak and Professor Rowan welcome you: pick Turtwig, Chimchar or Piplup, then take on 8 Gyms, Barry, the Elite Four and Cynthia across 84 places from Platinum.",
    "More to find: 107 new Pokémon, 14 legendary investigations, new evolutions and baby Pokémon, a Sinnoh Pokédex and Shiny Dex, new Journal and long-haul goals, and Trainer levels up to 200.",
    "Battles now follow Gen 4 rules for everyone, with Platinum’s move changes, new moves, learnsets and abilities. Pokémon you already own keep their moves.",
    "With Sinnoh open: TM51 to TM92, HM Defog and HM Rock Climb, new held items, evolution items and balls, Skull and Armor Fossils, and new Oak research.",
    "New Pokémon sprites setting under Appearance: choose Gen 3 or Gen 4 art. Sinnoh battles use Platinum’s backgrounds and health boxes.",
    "Beating Cynthia now has its own Champion celebration.",
    "Johto double battles now use Johto’s battle boxes.",
    "You can hide individual research cards in Professor Oak’s Lab and bring them back from Hidden projects.",
    "Fixed: winning a Johto or Hoenn Gym badge showed an error instead of your rewards."
  ]},
  { version: "1.4.40", items: [
    "New iPhone widgets for your Home Screen and Lock Screen: Egg Incubators, Idle Expedition and your Partner Pokémon. They need iOS 17 or later.",
    "To add one, touch and hold your Home Screen or Lock Screen, add a widget and search for Rivals.",
    "Widgets show the game as it was when you last had the app open. Their countdowns keep running on their own."
  ]},
  { version: "1.4.39", items: [
    "Legendary clues: an idle expedition that gets through 12 encounters brings home a clue, and each legendary needs a few before its investigation opens. A new region brings its own legendaries and clues.",
    "Species research on Pokédex entries: catch, hatch and defeat a family to climb five ranks and earn Pokédollars, Family Candy and research points.",
    "Area mastery on every location: catch its Pokémon and keep encountering there to earn rewards at 25, 50, 75 and 100%.",
    "You can swap one unfinished daily objective for another, once a day.",
    "New Long haul section in Goals with big goals for veteran trainers, with more arriving in Johto and Hoenn.",
    "A Pokémon with maxed friendship no longer loses any when it faints, so Return keeps its full power."
  ]},
  { version: "1.4.38", items: [
    "A Pokémon’s details page now has PokémonDB and Serebii buttons under Builds that open its reference pages inside the app."
  ]},
  { version: "1.4.37", items: [
    "Builds on a Pokémon’s details page now show Smogon’s competitive sets for almost every Pokémon, labelled by tier.",
    "Builds now follow the physical and special move categories: where a move ended up on the weaker stat it is swapped out, and the card says which.",
    "Pokémon without a competitive set get better suggested builds, with moves chosen for the right stat and type coverage."
  ]},
  { version: "1.4.36", items: [
    "Happy Thanksgiving! Every trainer gets a gift: a Special Egg, a Legendary Egg that is guaranteed shiny, ₽20,000, 3 expedition tickets and a Master Ball. Both eggs hatch 1 minute after you put them in an incubator.",
    "Going back to the previous screen is smoother, especially with a large collection, and a strip of the old screen no longer sticks at the edge after a back swipe.",
    "Special Eggs now arrive after a random 10 to 20 ordinary hatches instead of exactly every 10."
  ]},
  { version: "1.4.35", items: [
    "Oak’s Lab now lists the projects you have put points into first, under Working on.",
    "Tap a group in Oak’s Lab to close it, including Fossil Revival, Researched TMs and Completed projects. What you close stays closed.",
    "The EV training boxes now show the 252 limit per stat instead of 255.",
    "Releasing a large number of Pokémon at once no longer fails with “Request is too large”."
  ]},
  { version: "1.4.34", items: [
    "Your Collection has a new IVs sort that lists the Pokémon with the highest total IVs first.",
    "The Species sort now shows the better IVs first within each species.",
    "A shiny hunt chain now pays research points for its first 40 catches only. Catches keep building the chain and still give their other rewards."
  ]},
  { version: "1.4.33", items: [
    "Pokémon Center Vouchers are only used by Nurse Joy. They no longer appear in the Bag, and they cannot be used while the Center is closed, such as during a Gym run."
  ]},
  { version: "1.4.32", items: [
    "Nurse Joy now holds your Pokémon Center Vouchers. A visit uses your free daily heal first, then a voucher, and a ticket only when you have neither. Vouchers no longer sit in the Bag, except during a Gym run when the Center is closed.",
    "Oak’s Punching Bag research is gone, since Punching Bags are Battle Tower prizes. Research points left in an unfinished project are returned to you.",
    "Every New tag is now a green pill."
  ]},
  { version: "1.4.31", items: [
    "A status condition (PSN, PAR, SLP, BRN, FRZ) no longer pushes the HP bar off its box: the status pill is smaller and the bar stays in its usual place.",
    "The parent picture on a bred egg is larger and sits in the upper right corner of the egg."
  ]},
  { version: "1.4.30", items: [
    "Route trainers in all three regions: every trainer the cartridges place in a location, including story battles against Team Rocket, Team Aqua, Team Magma, the Kimono Girls, Eusine, Red and others. Kanto Gyms now have all of their Gym trainers.",
    "Lance and Clair wait in the Dragon’s Den for a double battle after you beat the Johto League.",
    "Pokémon over a region’s level cap are no longer left behind. They fight at the cap in wild, trainer, Gym and League battles and on idle expeditions, and earn no EXP while capped.",
    "Johto and Hoenn have their own Old, Good and Super Rod lessons, needing 1, 4 and 6 of that region’s badges. Kanto rods now work only in Kanto. Rock Smash in Johto needs the Plain Badge.",
    "The 12-hour limits on battle rewards (items, research, Trainer EXP and Poké Balls) are gone.",
    "Daily and weekly resets now happen at midnight US Central time.",
    "Idle expeditions pay much more: more EXP, double battle Pokédollars, a wage for every encounter that grows with your badges, more item finds and extra Rare Candies.",
    "Battle Tower: once you reach the daily Battle Point limit, wins pay ₽500 each, with ₽1,000 more on every 7th win.",
    "Your Collection has a new Eggs filter that shows hatched Pokémon. Releasing Pokémon from a sorted view no longer leaves gaps in the Default view.",
    "Eggs from the Day Care show a small picture of their parent."
  ]},
  { version: "1.4.29", items: [
    "Fixed Battle Tower battles losing their move descriptions and animations as a run went on. Later battles could jump straight to the new HP with no text, so you could not tell which move was used or who moved first."
  ]},
  { version: "1.4.28", items: [
    "Revives and Ethers now work in battle from the Bag: Revive, Max Revive, Revival Herb, Ether, Max Ether, Elixir and Max Elixir. A Revive works on a fainted Pokémon waiting on your bench, and an Ether lets you pick the move. The Battle Tower still allows no items.",
    "Faster quantity buttons: hold + or − to keep counting, or tap the number to type the amount you want. This works in the Poké Mart, Rare Candy and idle expedition pickers and EV retraining.",
    "Fixed a double battle turn that could be refused when both of your Pokémon used a Bag item.",
    "Double battles: your two HP boxes sit a little further to the right."
  ]},
  { version: "1.4.27", items: [
    "Double battle HP boxes are bigger and sit closer together, with a small pointer on the outer side of each box instead of a shadow underneath.",
    "Your side’s double battle boxes now have rounded corners like the opponents’.",
    "The status chip (PSN, PAR, SLP, BRN, FRZ) is centered between the box’s left edge and the HP label, in every battle."
  ]},
  { version: "1.4.26", items: [
    "Day Care eggs can now inherit from their parents. A parent holding an Everstone can pass on its Nature (50% with one Everstone; always when both parents hold one and share a Nature; 50% either when they differ), otherwise the Nature is random. The egg also inherits 3 IVs from its parents, or 5 if a parent holds a Destiny Knot.",
    "Inherited IVs are lifted to the egg’s rarity minimum (Uncommon 8, Rare 16, Legendary 24). Rare eggs hatch with at least one perfect IV and Legendary eggs with at least two.",
    "New item: the Destiny Knot. Both it and the Everstone can now be found in any region (1% of item finds each). Wild Geodude, Graveler and Golem hold an Everstone 20% of the time, and wild Eevee and its evolutions hold a Destiny Knot 20% of the time.",
    "New Oak research, Comfier Beds, one for each Day Care pair: that pair makes eggs 50% more often (12.5% an hour becomes 18.75%). The first needs Trainer Lv. 50 and 120 Pokédex entries (3,200 RP), the second Lv. 60 and 150 (4,800 RP), the third Lv. 75 and 200 (7,200 RP).",
    "Egg Study level 3 now removes Common eggs from random finds. With every badge and all the study, eggs are about 60.6% Uncommon, 28.2% Rare and 11.3% Legendary."
  ]},
  { version: "1.4.25", items: [
    "Double battle HP boxes look like Emerald’s: every box is the same size, the two on each side touch, there is a small arrow on the outer edge instead of a shadow underneath, and your boxes no longer show HP numbers.",
    "Status chips (PSN, PAR, SLP, BRN, FRZ) now sit to the left of the HP label, so the label and the whole HP bar stay visible. This applies to every battle."
  ]},
  { version: "1.4.24", items: [
    "Simulated rivals can be fought in doubles: pick Singles or Doubles when you start a battle with Maya, Ethan or the test rival. Doubles uses your first four Pokémon.",
    "Fixed an HP bar draining early. A bar could drop to its final value while an earlier move was still being announced, when poison, a sandstorm or recoil finished the Pokémon later in the same turn. Each hit now drains the bar by its own damage, and that kind of damage gets its own line first (like “Foe MANKEY is buffeted by the sandstorm!”) and its own drop.",
    "Fixed a computer opponent that sometimes never took its turn in a double battle, which left you waiting: it tried to aim a Pokémon that was halfway through a two-turn move like Solar Beam. It now plays its turn, and the game picks a move for it if its plan is ever refused.",
    "The Online settings screen shows which app version the server matches, and says so when the server is older than the app. Online battles need the matching server for the “Hit N time(s)!” text and per-hit HP."
  ]},
  { version: "1.4.23", items: [
    "Multi-hit moves now say how many times they hit in the battle text, like “Hit 4 time(s)!”.",
    "Double battles: the target buttons use each Pokémon’s nickname, your two HP boxes are larger and sit together, and the EXP strip is gone from your Pokémon’s box in friend, Tower and double battles, where there is no EXP to show.",
    "The Messages button in friend battles is a squared-off button like the others, and the Messages window opens at a comfortable size instead of filling the screen."
  ]},
  { version: "1.4.22", items: [
    "Fixed double friend battles where both trainers were left waiting for each other. It happened when one of your two Pokémon had fainted with nothing to replace it. Your turn is now only treated as made once you have actually chosen, and the trainer who has nothing to choose sees “Waiting for your friend…”."
  ]},
  { version: "1.4.21", items: [
    "Double battle polish: the HP boxes are laid out like Emerald’s double battles (foes stacked at the top left, yours at the bottom right, each box about a third of the screen wide), your Pokémon stand flush with the text box, target buttons show the Pokémon above its centered name, and the Bag and the switch list look exactly like the ones in single battles.",
    "In friend battles the Messages button is as tall as the four battle buttons."
  ]},
  { version: "1.4.20", items: [
    "Multi-hit moves (Fury Swipes, Double Kick and the like) now play their animation once for every hit that lands, and the HP bar drops after each hit: animation, HP drop, animation, HP drop. Poison and other end-of-turn damage no longer count as an extra hit. This works in single and double battles.",
    "The Battle Tower buttons are Fight over Pokémon on the left three quarters, with a tall Retire button on the right. Trainer battles drop the shortcut buttons, so the battle buttons use the full width.",
    "The online-friends count on the Friends card is a rounded pill like the Messages and Add buttons."
  ]},
  { version: "1.4.19", items: [
    "Double battles look and play like single battles: the Pokémon are drawn in full with the real move animations, the controls are Fight, Bag, Pokémon and Forfeit, moves show PP, type and category, choosing a target shows the Pokémon’s picture and species name (and asks before you hit your own Pokémon), and sending out a replacement uses the normal switch screen. Each hit moves the HP bar, and a Pokémon that switches in and is hit starts from the HP it came in with.",
    "Battle text always finishes typing before the next line replaces it, at every text speed and battle speed. After a Pokémon faints the box asks you to choose your next Pokémon instead of asking what the fainted one will do.",
    "While you choose a replacement in a single battle, the Fight, Bag and Run buttons are hidden. In normal battles the buttons are Fight and Bag over Pokémon and Run (Forfeit in trainer and friend battles). In the Battle Tower, Retire takes Bag’s place. Catch shortcuts are gone from friend and Tower battles, and the Messages button takes their place in friend battles.",
    "Multi-hit moves such as Fury Swipes no longer animate more hits than they landed.",
    "The Messages window fills the visible screen and fits above the keyboard, with the conversation scrolling and the writing box pinned below it.",
    "Battle Tower and Nurse Joy visits cost 1 ticket each. A streak saved by an older version no longer sends out a fainted Pokémon.",
    "Day Care Pokémon no longer appear in battle and hunt EXP lists. Day Care training stops 10 levels above where a stay began.",
    "EV training stops at 252 per stat. Collection and details paging follow the Shiny and Species sort, and the Collection sort has a Shiny option."
  ]},
  { version: "1.4.18", items: [
    "Day Care training now stops 10 levels above where a stay began (the normal level caps still apply). Taking a Pokémon out and putting it back starts a new stay.",
    "Pokémon at the Day Care no longer show up in the EXP list of battle and hunt summaries (a Ditto at the Day Care kept appearing with +1 EXP).",
    "A gift for everyone: 6 tickets, enough for three extra Battle Tower runs. It shows once as a pop-up the first time you open the app after updating."
  ]},
  { version: "1.4.17", items: [
    "Going to the previous or next Pokémon on a details page now follows your Collection sort and filter, like it already did for Favorites and search: Shiny pages only through your shiny Pokémon, and Species pages through your party first and then your boxed Pokémon A to Z."
  ]},
  { version: "1.4.16", items: [
    "The Collection sort dropdown has a new Shiny option that shows only your shiny Pokémon. The Species and Shiny views name the boxes “Box 1 of 7” and show the stored count with the view beside it, like “24 stored (A-Z)” or “3 stored (Shiny)”."
  ]},
  { version: "1.4.15", items: [
    "The Battle Tower is open! Become Kanto Champion and a Battle Frontier card appears on the Battle tab, above Friends. Pick three Pokémon (all set to Lv. 50, no two the same species or holding the same item) and win battle after battle: seven battles make a round, and a Frontier Brain, Anabel, waits at 35 and 70 wins for the Silver and Gold Symbols. Your team is fully restored after every win and stays locked for the whole run. You get one free run a day, then runs cost 2 tickets.",
    "Battle Points (BP) come from Tower wins and are spent in the BP shop: Silver and Gold Bottle Caps, Nature Mint, EV Reset Band and Punching Bag. The EV Reset Band and Punching Bag are now sold only there, no longer in the Poké Mart. Vitamins, EV berries, Leftovers and Choice Band stay in the Mart.",
    "Tower Seals can be pinned to your Trainer ID, and the Tower card has a night-time look with a win-streak counter.",
    "Giving or using an item on a Pokémon now uses the same Party / Collection picker as idle expeditions and the Battle Tower, instead of a long list of cards.",
    "Collection search has a small × to clear it. The search box is slimmer, with a new sort dropdown beside it: Default (your own box arrangement) or Species (boxed Pokémon A to Z). Species is only a view, so your arrangement is untouched when you switch back."
  ]},
  { version: "1.4.14", items: [
    "The Battle Tower team picker no longer runs into the Dynamic Island or the top of the screen: it now fits inside the safe area, with the Pokémon list scrolling inside it."
  ]},
  { version: "1.4.13", items: [
    "EV training now stops at 252 per stat (it could reach 255): Oak’s research candies and battle EVs both follow the new cap. Pokémon already above 252 keep what they have.",
    "The Battle Tower card on the Battle tab has a new night-time look: a lit tower with flickering windows and sweeping searchlights, a glowing title, a big win-streak counter during a run and a shining gold main button."
  ]},
  { version: "1.4.12", items: [
    "The Battle Tower now fully restores your team after every win, so each battle starts with a healthy team. Your three Pokémon stay locked in for the whole run.",
    "Battle Point shop (Tower, when it opens): Silver and Gold Bottle Caps, Nature Mint, EV Reset Band and Punching Bag. Items that cost a few Battle Points can be bought five at a time. Vitamins, EV berries, Leftovers and Choice Band stay in the Poké Mart.",
    "PP Max now costs ₽20,000.",
    "You can scroll the Scenes and Seals lists when assigning them on your Trainer ID. The heading and tabs stay put while the list scrolls.",
    "Builds dropdown polish: green checks and red crosses, a little space under the Level-Up Learnset, and the held-item tip and reference line are gone."
  ]},
  { version: "1.4.11", items: [
    "Pokémon builds: a new Builds dropdown on the Pokémon details page, below the Level-Up Learnset. It shows up to three ways to build the Pokémon (for its final form, so a Charmander shows Charizard builds): Nature, EV spread, Ability, held item and four moves, and how well your Pokémon fits each one, with reasons. Ratings use your Nature, IVs, EVs and whether your attacking moves match its attacking stat after the move split. A few popular Pokémon have hand-picked builds; the rest are worked out from their stats and what they can learn. A handful (Ditto, Unown, Wobbuffet, Wynaut, Smeargle) have no standard build."
  ]},
  { version: "1.4.10", items: [
    "The quick card under the Collection box is simpler: tap anywhere on it to open the Pokémon’s details, and the party button is now a small “+ Party” in its title row (it says “Move to box” for a Pokémon already in your party).",
    "The Messages button on the Friends card looks the same as the Add button.",
    "The Eggs screen header has a small step counter showing the steps counted toward hatching today (on the iPhone app when Walk to hatch is on)."
  ]},
  { version: "1.4.9", items: [
    "Fixed checkmarks and icons on colored controls that were hard to see when a Symbol tint is chosen: the tint no longer paints a pale icon on a pale accent. This covers the selection checks in pickers, buttons, active tabs, reward bubbles and badges."
  ]},
  { version: "1.4.8", items: [
    "The Battle Tower is closed for now while it is being tested. The Battle Frontier card, its Seals and the Battle Point shop are hidden, and the server refuses new runs. Bottle Caps and Nature Mints will be sold again when the Tower opens.",
    "Checkmarks and small badges on the accent color are easier to read in every theme, palette and tint: the selection check in the idle expedition picker, the expedition list radio, Oak’s research check, the reward count bubble and the New badge."
  ]},
  { version: "1.4.7", items: [
    "Correction to 1.4.6: the Collection page picks up a Pokémon as soon as you drag it, like before, with no need to hold. Scrolling over Pokémon works in the pickers instead (idle expeditions, the Battle Tower team picker, Oak’s research and the Day Care), where a finger on a Pokémon now scrolls the page and a tap still chooses it."
  ]},
  { version: "1.4.6", items: [
    "You can scroll the Collection again when your finger starts on a Pokémon. A quick swipe scrolls the page; to move a Pokémon, rest your finger on it for a moment first, then drag.",
    "The Bag and Pokémart tabs stay pinned at the top with the Items heading while you scroll.",
    "The Battle Tower team picker keeps its Start button fixed at the bottom with the list scrolling above it, and its Collection boxes are shorter. The Silver and Gold Symbols are small medals next to your Battle Points on the Battle Frontier card.",
    "The Friends card header fits on one line: friends online, Messages, then Add."
  ]},
  { version: "1.4.5", items: [
    "Friends can now see how your Trainer ID looks: your card style, scene and Seals show on your trainer card when a friend opens it.",
    "The Friends card header is simpler: the number of friends online sits next to the title, and the mail button says Messages.",
    "Gym, League and rival fights were checked against the new move categories. A few Pokémon whose attacks got much weaker with the move split have new movesets: Lance’s and the Champion’s Gyarados and Aerodactyl, Will’s and Lorelei’s Jynx, Jasmine’s and the Johto rival’s Magnemite and Magneton, Koga’s and Janine’s Muk, Erika’s Tangela and Surge’s Voltorb."
  ]},
  { version: "1.4.4", items: [
    "Trainer ID customizing was reworked. Card styles now restyle the whole card (they were not showing before), and a Scene fills a band behind your picture and name. The Seals tab now holds achievements you earn and stick on your card, up to 6: region Champion, Grand Champion, all badges in a region, shinies, Pokédex milestones, Trainer level and Battle Tower Symbols. The old Poké Ball seals are gone.",
    "Trainer ID sections are rounded cards, all 8 badges of a region fit on one line, and swiping between regions’ badges is smoother.",
    "The Battle Tower team picker is the same Party and Collection picker as idle expeditions, with Start always in view, and the Battle Frontier card has a new look with labelled Silver and Gold Symbols.",
    "Buy 10 balls of any kind at the Poké Mart and the clerk adds a Premier Ball: one for every full 10 (50 Poké Balls give 5, 29 Repeat Balls give 2).",
    "The free retrain’s EV screen is easier to use: a pool of EVs to move between six stat bars with − and + buttons. On the battle screen, a wild Pokémon that gives several EVs no longer cuts off its badge, and long move names break at a natural point (Thunder-bolt)."
  ]},
  { version: "1.4.3", items: [
    "The Battle Tower opens for Kanto Champions: a Battle Frontier card on the Battle tab, above Friends. Pick three of your Pokémon (different species and items, all Lv. 50) and win battles in a row, 7 to a round. No Bag items, and your team keeps its HP and PP between battles until a round is finished. The Frontier Brain, Anabel, is the 35th and 70th opponent (Silver and Gold Symbols).",
    "Battle Points: 1 for each win, 4 for finishing a round and 10 for beating Anabel, up to 60 a day. The BP shop sells Silver and Gold Bottle Caps, Nature Mints, Punching Bags, Leftovers and Choice Band, with weekly limits. Each day’s first run is free; more cost 2 tickets.",
    "The Friends card on the Battle tab has the Add button and a mail icon for Messages and groups in its header, with a green dot for unread messages."
  ]},
  { version: "1.4.2", items: [
    "Silver and Gold Bottle Caps and Nature Mints are no longer sold in the Poké Mart. They will return as Battle Point purchases when the Battle Tower opens. Any you already own still work."
  ]},
  { version: "1.4.1", items: [
    "Moves now pick their own stat. Until now a move was physical or special by its type; each move has its own category now (Fire Punch, Bite, Waterfall and about 50 others changed). Everything you already own gets a free retrain for two days: move a Pokémon’s EV points between stats once, and change its Nature once, from its details page. You also get 1 Nature Mint and 1 Punching Bag. Pokémon you get later, and eggs that hatch after the update, already use the new rules.",
    "Trade offers in the Battle tab are compact rows that show the Pokémon being offered, and the Trainer ID card shows your chosen picture, with the Customize screen lined up properly."
  ]},
  { version: "1.4.0", items: [
    "Walk to hatch now reads your steps from Apple Health, so a watch or fitness tracker that syncs to Health counts too (the phone’s own counter is the fallback). After updating you are asked once whether to turn it on, and iOS asks to allow Health access. Settings has a Walk to hatch row to turn it on or off later. Only your step count is read, and it stays on your phone.",
    "Double battles are finished: you can use the Bag in a double battle (an item takes one Pokémon’s turn while the other still acts), and double-battle trainers now switch Pokémon and use their items like Emerald’s trainers.",
    "Hoenn’s double-battle pairs bring a stronger party each time you beat them again (Amy & Liv, Anna & Meg, Lila & Roy, John & Jay, Kira & Dan and Gina & Mia have later tiers), and Gabby & Ty wait on Route 111.",
    "Wild Pokémon no longer know Perish Song, and neither does one you catch from the wild. Pokémon you already own are unchanged."
  ]},
  { version: "1.3.9", items: [
    "Walk to hatch: on the iPhone, every 1,000 steps you walk with an egg in an incubator saves it an hour of hatching, up to 20,000 steps a day. You are asked once whether to turn it on (see Version 1.4.0), and only the step count is used.",
    "Guest is now called Local everywhere in the app: the sign-in tab, the Settings and Trainer ID account type, backups and messages. Existing Guest saves keep working, and the default trainer name “Guest” becomes “Local”.",
    "The Trainer ID is cleaner: your badges sit under Trainer Lv. and swipe sideways by region, Upcoming unlocks and Permanent upgrades collapse, Customize is at the bottom below Timeline, and the trainer pictures moved into Customize (a Pictures tab). The header is aligned.",
    "The Safari Zone start card is clearer: the steps, balls and ticket cost are tiles in one row, with a short description of the run, its four areas, the Warden’s research and the hidden finds.",
    "The card under the Collection box shows a sprite by the Pokémon’s name, colored type pills, and stats colored red or blue when its Nature raises or lowers them."
  ]},
  { version: "1.3.8", items: [
    "Double battles: friend battles can be Singles or Doubles (both friends pick the same, 2 to 4 Pokémon each, still Lv. 50). Hoenn’s double-battle trainers now wait on their routes and landmarks (Amy & Liv on Route 103, Gina & Mia, Lisa & Ray, Mel & Paul, Tori & Tia, Tyra & Ivy, Anna & Meg, Kate & Joy, Miu & Yuki, Lila & Roy, Kim & Iris, Reli & Ian, Dez & Luke at Mt. Pyre, John & Jay at Meteor Falls, Kira & Dan at the Abandoned Ship), and Tate and Liza fight as a double battle. Trainers play with Emerald’s double-battle AI.",
    "Nature Mint: choose any Nature for one Pokémon. Sold in the Poké Mart after becoming Johto Champion at Trainer Lv. 60 for ₽150,000 (one a week), and your first is a free gift when it unlocks.",
    "Silver and Gold Bottle Caps hyper train a Pokémon of Lv. 50 or higher: Silver sets one IV to 31, Gold sets all six. Sold after becoming Kanto Champion at Trainer Lv. 50.",
    "Gather items: next to Release in the Collection, pick several Pokémon and take their held items into your Bag. Selecting a Pokémon shows its types, nature, ability, stats and held item under the box.",
    "Fossils from caves and mountains, Oak’s Fossil Revival, and rare Snorlax, Lapras and Mr. Mime encounters (from 1.3.6) now sit with new Trainer ID cosmetics: buy card styles, backgrounds and Poké Ball seals with Pokédollars from Customize card on your Trainer ID.",
    "Online accounts can export their save from Settings > Backup and restore it as an offline Guest save if the game server is ever unavailable.",
    "The first Pokémon Center visit each day is free. The Trainer level-up popup lists the Elite Four and Champion at Trainer Lv. 32. Safari Zone shows a green arrow on Pokémon that are likelier in that area, and its Area Sightings no longer have Hunt buttons.",
    "Collection search stays when you open a Pokémon and the details page pages only through the matches. The chain counter in battle uses a chain icon, the idle picker’s Good and Great Fit labels line up, and green new-item dots are centered on tabs."
  ]},
  { version: "1.3.7", items: [
    "Oak’s Lab: completed research projects move to a Completed projects card at the bottom of the page, and finished tracks no longer take up space above.",
    "The Fossil Revival card now reads: Caves and mountains sometimes hold fossils. If you find one, bring it to Professor Oak!",
    "Pokémon details: the Ball line is removed, and there is a little less empty space above and below the sprite, name and type block."
  ]},
  { version: "1.3.6", items: [
    "Fossils: caves, tunnels and mountains have a 1% chance per encounter to turn up a fossil (Helix, Dome, Old Amber; Root and Claw once Hoenn is open), each only once. Professor Oak’s Lab has a new Fossil Revival: revive one fossil at a time for 500 research points and 6 hours into an egg of its Pokémon.",
    "Snorlax can wander onto a Route during a walked idle expedition (5% per expedition) until you have one registered. Lapras now surfs rarely on Routes 19 to 21, and Mr. Mime turns up rarely on Route 2.",
    "Silver and Gold Bottle Caps (Pokémart, after becoming Kanto Champion at Trainer Lv. 50) hyper train Pokémon of Lv. 50 or higher: Silver sets one chosen IV to 31, Gold sets all six.",
    "The Trainer level-up popup now announces the Elite Four and Champion when you reach Trainer Lv. 32.",
    "Safari Zone: area descriptions are replaced by a small green arrow on Pokémon that appear more often in that area, the activity message sits in a card above the search button, and Area Sightings no longer offers Hunt there.",
    "Collection: your search stays when you open a Pokémon’s details, and Previous/Next in the details page only through the matching Pokémon. Selecting a Pokémon shows its type, nature, ability, HP and held item under the box.",
    "The idle expedition picker’s Good and Great Fit labels line up in every slot, the green new-item dots are centered on their tabs, and online actions that stop getting an answer now time out after 25 seconds instead of freezing the screen."
  ]},
  { version: "1.3.5", items: [
    "Safari runs use Safari Balls, with their own icon. They exist only inside the Safari Zone, and Pokémon caught with one show a Safari Ball on their details.",
    "Safari rewards: the Warden pays 50 research per Pokémon caught, a research find in the grass pays 50 to 100 points in steps of 5, and a hidden find has a 2% chance to be an egg, the rarest find.",
    "A green dot marks a tab that holds something new you have not seen: Bag and Pokémart, the Journal’s Daily and Weekly tabs, and My Pokémon’s Collection and Pokédex tabs.",
    "Dropdown text is centered. On the Pokémart row the sort selector is wider and the category selector shorter, and the Pokédex header dropdowns are centered too."
  ]},
  { version: "1.3.4", items: [
    "Held items a wild Pokémon can carry (Thick Club, Lucky Egg, King’s Rock, Light Ball, Stick, Metal Powder, Dragon Scale, Sun Stone) are usable in any region and always show in your Bag.",
    "Johto and Hoenn items that cannot be found on a wild Pokémon stay locked until that region opens: if a traded Pokémon arrives holding one early, the item moves to your Bag instead of taking effect."
  ]},
  { version: "1.3.3", items: [
    "Thanks for playing! Existing players receive 2 of each EV berry (Pomeg, Kelpsy, Qualot, Hondew, Grepa, Tamato), 5 Expedition tickets and 1,000 research points once, shown in a popup after updating. New trainers are not included.",
    "Oak has three new requests between the ticket-capacity ones: after 20, 45 and 75 full idle expeditions your daily tickets rise from 2 to 3, 4 and 5. Existing capacity upgrades are kept.",
    "Weekly goals are gentler: Lv. 40+ wins, same-type catches and idle-expedition catches ask for 3 times the old weekly target instead of far more.",
    "Safari Zone: caught species show a Poké Ball in the corner of their tile, and the Search button is cleaner with its step cost beside it."
  ]},
  { version: "1.3.2", items: ["Oak’s expedition supplies expands ticket capacity from 10 to 15, 20 and 25 after 15, 30 and 60 completed full expeditions. Claim each permanent upgrade in Oak’s Lab or Field Research; daily refill remains two tickets.", "Owned egg-hatched Pokémon remain available to hunt at their original habitats, including when older Pokédex flags are missing. Original encounter tables and method unlocks are preserved.", "Trainer levels that unlock content now show a dedicated trainer portrait, level and unlock list. It includes newly usable methods, research, shop items, TMs and eligible challenges, waits behind other summaries, and stays saved until dismissed.", "Added Pomeg, Kelpsy, Qualot, Hondew, Grepa and Tamato Berries with original Emerald sprites. Each reduces its matching stat by up to 10 EVs and raises friendship, with a clear selected-Pokémon preview. Buy them for ₽500 after Vitamin research.", "All six EV-reducing berries can also be found during active and idle exploration, even before Vitamin research. Overall item-find odds and rare-item rolls are unchanged.", "New weekly assignments have longer objectives, larger numeric rewards and 2,000 Trainer EXP per claim. Existing weekly assignments keep their current targets, progress and rewards until the next weekly reset; daily goals stay unchanged.", "Home Friends shows the latest two activities as readable stacked rows, with trainer names, trade sprites and battle outcomes.", "Pokémart uses a compact X in the filter row to reset category and search to All while keeping sort order. Native dropdowns have rounded focus styling and compact closed sort labels on narrow screens."] },
  { version: "1.3.1", items: ["New item tags stay visible while you read, then clear after you scroll past the item or leave the list. Items you have not viewed stay marked New.", "Safari Zone activity and Search now appear above the Pokémon list.", "Safari summaries have clearer reward rows with item sprites and quantities, plus Pokémon sprites, levels and concise catch and escape details.", "Idle Collection tiles are shorter, with Good and Great directly beneath the level and consistent Pokémon sprite sizes."] },
  { version: "1.3.0", items: ["Trainer one-hit KOs now drain the defeated Pokémon’s HP to zero before its faint and replacement. HP animation follows the selected Battle Speed.", "Online gameplay responses use compression to reduce large collection and battle downloads while preserving authoritative results.", "Day Care pairs have a 12.5% egg chance per real hour, no cooldown, and room for three waiting eggs. The screen shows the stack and collects it together; existing waiting eggs are preserved.", "Home Journal bars have one segment per Daily or Weekly objective, with individual progress fills and completed/total counts.", "Safari catches open the regular detailed catch popup with sprite, stats, nickname controls and rewards, returning to the same run when closed.", "Expedition Tickets now cost ₽1,000. Existing purchase limits and the ten-ticket capacity remain; excess reward tickets convert at the usual half-price value.", "Selected Collection Pokémon show their nickname, falling back to their species name, with their current level.", "Pokémon Details shows the actual held-item name beside its sprite instead of the generic Item label.", "Escape Rope’s description is now “Bring your idle expedition team home immediately”.", "Collection held-item Poké Balls sit in the upper-right corner, replacing egg marks. They match favorite-star sizing, with both markers behind the Pokémon sprite.", "The Home Goals arrow aligns at the right edge, and Gym leader cards show the current level cap in an upper-right pill.", "The battle chain tracker, Hunt button and sound control now share a consistent height in portrait and landscape."] },
  { version: "1.2.1", items: ["Trainer one-hit KOs now drain the defeated Pokémon’s HP to zero before its faint and replacement. HP animation follows the selected Battle Speed.", "Online gameplay responses use compression to reduce large collection and battle downloads while preserving authoritative results.", "Day Care pairs have a 12.5% egg chance per real hour, no cooldown, and room for three waiting eggs. The screen shows the stack and collects it together; existing waiting eggs are preserved.", "Home Journal bars have one segment per Daily or Weekly objective, with individual progress fills and completed/total counts.", "Safari catches open the regular detailed catch popup with sprite, stats, nickname controls and rewards, returning to the same run when closed.", "Expedition Tickets now cost ₽1,000. Existing purchase limits and the ten-ticket capacity remain; excess reward tickets convert at the usual half-price value.", "Selected Collection Pokémon show their nickname, falling back to their species name, with their current level.", "Pokémon Details shows the actual held-item name beside its sprite instead of the generic Item label.", "Escape Rope’s description is now “Bring your idle expedition team home immediately”.", "Collection held-item Poké Balls sit in the upper-right corner, replacing egg marks. They match favorite-star sizing, with both markers behind the Pokémon sprite.", "The Home Goals arrow aligns at the right edge, and Gym leader cards show the current level cap in an upper-right pill.", "The battle chain tracker, Hunt button and sound control now share a consistent height in portrait and landscape."] },
  { version: "1.2.0", items: ["Pokémon Details keeps Previous and Next in the header while you scroll. Collection remembers the last-used box across navigation, launches and reused pickers, separately for each trainer.", "Tap an Ability once to read its description, with keyboard and screen-reader support. Ability pills now match the other detail pills.", "Collection shows a small held-item Poké Ball marker in the bottom-left corner of Pokémon tiles.", "Giving an item from Pokémon Details uses the already-selected Pokémon directly. Detail-origin consumables and TMs retain that recipient; the main Bag still lets you choose.", "Ready Oak requests mark Research and Home. Ready Field Research marks Goals and Home, appears in the preview and sends a completion alert to the correct objective. Field Research has a left-aligned heading and compact cards.", "Idle is greyed out while an expedition runs. Escape Rope remains available in progress, centered at the bottom with confirmation before use.", "Battle shortcuts show only the item sprite and remaining stock with an x prefix, using consistent button sizes in portrait and landscape.", "EV training has clearer candy and EV totals, a fixed inner border, equal stat tiles, gain previews, quantity controls and full/empty states. Family candy is round and cream-colored with horizontal stripes matching the Pokémon’s types; Rare Candy remains distinct.", "Create private named friend groups with persistent group messages, unread alerts, notification routing and a confirmed Leave group action.", "TM Research lists individual Trainer-level requirements and availability. Flamethrower unlocks at Trainer Lv. 34 after TM Research III.", "All 354 move types and categories were reviewed against both Gen III engines. Gen III type-based categories remain, including Bite as a Dark special attack, with an explanation in move details.", "Corrected Repeat Ball bonuses for both Nidoran forms, Dive Ball bonuses while diving and Timer Ball completed-turn counting. Capture formulas were reviewed with the intended balance preserved; the Nest Ball description is corrected.", "Blocked battle switches retain a visible explanation. Trapping, fainted and already-active choices now give clear reasons without changing battle rules.", "Gym locations show your current regional level cap. Pokédex entries show the EVs earned from defeating each species.", "Wild battles show an upper-toolbar pill with the active shiny-chain count.", "Pokémart controls appear in one row: Sort, Filter, Sell and Search. Show all items restores stock hidden by saved filters, and empty-category guidance is clearer. Ultra Ball quantities account for expedition-reserved stock; existing badge and research gates remain.", "Release confirmation shows Pokémon sprites, family-candy gains and current balances. Batch releases group candies by family and retain shiny warnings.", "Rod rewards use fishing-rod glyphs, generic reward headings use appropriate gift/research imagery, and rewards without Pokémon EXP omit unrelated level-cap notes.", "Egg-move indicators use the updated spotted egg glyph throughout moves and details.", "Bag dropdown headings are hidden while their accessible labels and controls remain."] },
  { version: "1.1.3", items: ["Previous and Next Pokémon controls now stay in the detail header while you scroll through stats and moves.", "Gym locations show your current regional level cap. Pokédex entries show the EVs earned from defeating each species.", "Wild battles show a pill with your active shiny-chain count in the upper toolbar.", "Pokémart has a Show all items action for stock hidden by saved filters, with clearer empty-category guidance. Great and Ultra Ball purchases were checked at their badge/research unlocks; Ultra Ball purchase quantities now account for expedition-reserved stock.", "Ability pills match the other detail pills. Battle shortcuts keep a consistent size and show sprite plus x-prefixed stock counts.", "Blocked battle switches retain a visible explanation instead of silently returning to the normal prompt. Trapping, fainted and already-active choices use clear reasons without changing battle rules.", "Field Research has a left-aligned heading and condensed cards with objectives, progress and requirements preserved.", "Egg-move indicators use the updated spotted egg glyph throughout moves and details.", "Pokémart controls appear in one row: Sort, Filter, Sell and Search. Bag dropdown headings are hidden while accessible labels remain.", "Release confirmation shows Pokémon sprites, family-candy gains and your current candy balances. Batch releases group candies by family and retain shiny warnings.", "Rod reward popups use fishing-rod glyphs. Generic rewards use matching gift/research imagery, and rewards without Pokémon EXP omit unrelated level-cap notes."] },
  { version: "1.1.2", items: ["Create private named groups with existing friends, persistent group messages, unread alerts and a confirmed Leave group action.", "Collection shows a small held-item Poké Ball indicator in the bottom-left corner of Pokémon tiles.", "Giving an item from Pokémon Details now uses that selected Pokémon directly. Detail-origin consumables and TMs retain the same recipient.", "TM Research now lists individual Trainer-level requirements and availability. Flamethrower unlocks at Trainer Lv. 34 after TM Research III.", "Battle shortcut buttons show the item sprite and remaining quantity, with compact layouts in portrait and landscape.", "Escape Rope is centered at the bottom of idle expedition progress and asks for confirmation before use.", "Improved EV training with a fixed inner border, clearer candy and EV totals, equal stat tiles, quantity controls and full/empty states.", "Family EV candy has a distinct round cream design with horizontal stripes matching the Pokémon’s type colors. Rare Candy keeps its separate artwork."] },
  {"version": "1.1.1", "items": ["Collection remembers your last-used box across details, navigation and app launches, separately for each trainer.", "Completed Oak requests now mark Research and the Home tab. Ready Field Research marks Goals and Home, appears in the Goals preview and sends a completion alert with the correct destination.", "Idle is greyed out while an expedition is running. Existing progress and Escape Rope remain available from Home and expedition details.", "Tap an Ability once to read its description, with keyboard and screen-reader support.", "Reviewed all 354 move types and categories against both Gen III battle engines. Move details explain the type-based categories, including Bite as a Dark special attack.", "Corrected Repeat Ball bonuses for both Nidoran forms, Dive Ball bonuses while diving, and Timer Ball completed-turn counting. Reviewed capture formulas and retained the intended catch balance.", "Main release notes now list every change since the previous Main version, including intervening Beta updates."]},
  {"version": "1.1.0", "items": ["Candy training shows all six EV stats, individual bars, total EVs out of 510, gain previews and quantity buttons.", "Targeted Bag items use the shared searchable, favorites-filtered Collection picker and a dedicated use page. Item recipients retain eligibility checks and battle-party scope.", "Idle-expedition catches open individual read-only details and return to the catch list. Escape Rope stays inside expedition details, and the ball allowance derives from the maximum encounter count.", "Field Research lives in Goals. Fishing lessons advance through Old Rod, Good Rod and Super Rod stages, claimed goals disappear, and Oak’s duplicate Next up project card is removed.", "Pokémart remembers category and sorting choices, including Most used. Actual item-use history drives sorting; new unlocked Bag and shop items show New until inspected.", "Day Care pairs have a 10% egg chance each eligible hour, with existing compatibility and cooldown rules preserved.", "Friends actions use equal-sized buttons and separate unread badges at narrow and landscape widths. Location New labels sit beside destination names.", "Battle status tiles preserve the rounded HP track edge and a clear gap in both battle themes.", "Egg origin glyphs match favorite-star size and sit opposite favorites. Home has a matching Eggs heading icon, and incubators show the actual egg rarity art.", "Fainted-party expedition errors now say “Your party is fainted! Heal up before exploring”.", "Main versions increment the minor component; Beta versions increment the patch component. Native build numbers keep increasing across channels."]},
  { version: "1.0.22", items: [
    "Improved candy training with all six EVs visible, gain previews and quantity buttons. Bag items now use a searchable Collection picker.",
    "Inspect individual idle-expedition catches. Escape Rope stays inside expedition details, and ball allowance follows the maximum encounter count.",
    "Fishing lessons are now a staged goal under Goals. Claimed field quests disappear, and Oak’s duplicate Next up card is removed.",
    "Pokémart has remembered category and sorting dropdowns, including Most used. Unseen items show New until inspected.",
    "Day Care pairs now have a 10% egg chance each eligible hour. Egg origin marks and Home headings use matching glyphs; incubators show the actual rarity sprite.",
    "Tidied Friends controls and location New tags, repaired battle status/HP spacing, and clarified the fainted-party expedition message."
  ]},
  { version: "1.0.21", items: [
    "Special Eggs can now appear as you hatch eggs, helping you discover missing Pokémon families from your unlocked regions. They have a unique navy-and-gold design and a surprise discovery popup.",
    "Friend battles now scale both teams to Lv. 50, including the simulated Test Trainer. Your Pokémon keep their saved levels, moves and training.",
    "Fixed black stripes on shore battle backgrounds, including Route 21, and stray black pixels indoors. Reviewed every regional battle backdrop.",
    "Fixed item selection from Expeditions so both consumables and held items consistently target your active party."
  ]},
  { version: "1.0.20", items: [
    "Releasing Pokémon from a box now gives 2 evolution-family candies each. Oak's Pokémon Research release is removed from the Research page.",
    "Items opened from the explore or battle screen only list your active team as targets."
  ]},
  { version: "1.0.19", items: [
    "Hold an Ability on Pokémon Details to read what it does in a small popup.",
    "Wild Pokémon can carry the items they hold in Emerald, with the cartridge chances (50% common, 5% rare, or always for some species), and you keep the item when you catch them. New items: Chesto, Pecha, Rawst, Aspear, Persim and Leppa Berries, Nugget, Pearl, Big Pearl, Stardust, Star Piece, Heart Scale, Big and Tiny Mushrooms, the four Shards and the Smoke Ball.",
    "Shiny Hunt chains now improve IVs: a chain of 20 guarantees 1 perfect IV, 30 gives 2, 40 gives 3 and 100 gives 5.",
    "Safari Zone runs are cheaper: 23 steps and 24 Safari Balls per ticket.",
    "Gym runs are no longer blocked by an idle expedition. Gym trainers are listed in order, each unlocked by beating the one before.",
    "Current and max PP show on the moves list on Pokémon Details. Messages only appears in battles with friends.",
    "Moves no longer show a \"Resolving turn\" message while a turn is processed."
  ]},
  { version: "1.0.18", items: [
    "Gender and identity badges align with wrapped Pokémon names. Previous/next buttons have larger fitted Pokémon sprites.",
    "Elite Four and League entry opens at Trainer level 32 in all regions, with other progression requirements preserved.",
    "Known moves show current/max PP, including PP Ups and passive recovery.",
    "Items shows Pokédollars and tickets in both Bag and Pokémart.",
    "Hunt waits for active saves and pauses for Retry after a failed continuation. Paused Hunts survive reload without starting duplicate encounters.",
    "Move input is acknowledged immediately while the authoritative turn resolves."
  ]},
  { version: "1.0.17", items: [
    "Items combines Bag and Pokémart, opens Bag by default, and uses matching Bag icons. Collection search and favorites are available throughout Pokémon selection.",
    "New labels sit in card corners. Game Order headings show their actual destination ranges, with corrected optional-area placement.",
    "Wild EV labels are centered above enemy health cards. Expedition Collection Good/Great labels keep Pokémon sprites and levels aligned.",
    "Trainer cards show unique caught Pokédex progress for each trainer’s unlocked regions.",
    "Oak Research selects Pokémon from Collection boxes with batch family-candy previews. Each released Pokémon grants 2 family candies, preserving existing candy stock.",
    "Field quests are collapsed below Research projects. The Candies button beside Stats opens EV allocation in a popup.",
    "Settings offers Main and invited-tester Beta updates with separate feeds, protected access and independent release handling."
  ]},
  { version: "1.0.16", items: [
    "Locked encounter methods and shop items stay hidden. Saved rod selections fall back to an available method, with server-authoritative unlocks and compatibility for older servers.",
    "Idle Expedition Collection shows Good Fit and Great Fit indicators using the location’s favored types.",
    "EV Reset Bands unlock with Punching Bag research and cost ₽3,000. Choose one stat to reset while preserving the other EVs.",
    "New weekly quests have roughly triple objectives and quadruple numeric rewards, with improved egg rewards. Active weeks keep their existing rules until the next reset.",
    "Fishing and Eevee field quests are now reviewed and claimed in Professor Oak’s Lab. Their field objectives and saved progress are preserved.",
    "Hunt summaries use Pokémon and item sprites, reward pills, and clearer growth and outcome groups.",
    "Battle status labels render cleanly, and wild EV yield appears in a compact pill above the enemy health card.",
    "Game Order follows Gym-to-Gym chapters in all three regions, with badge artwork in chapter headers and Gym rows."
  ]},
  { version: "1.0.15", items: [
    "Release boxed Pokémon through Oak Research for evolution-family candies, then use candies beside Stats to train EVs.",
    "The Pokémon detail Item button opens all Bag items. Consumables target that Pokémon directly, and Give equips it.",
    "Rare Ability Pills unlock through late-game research and switch between normal abilities.",
    "Day Care keeps fractional EXP and trains consistently whether checked often or left offline.",
    "Full idle expeditions have more egg finds. Special families use Rare eggs; Legendary reward eggs can include legendary Pokémon already caught in an open region.",
    "Hatched Pokémon and egg moves have egg indicators. Collection shortcuts are wider with a smaller egg sprite; Home eggs use a glyph.",
    "Friends can exchange messages, including during battles, with unread indicators and in-app alerts.",
    "Social notifications are deduplicated, and fully healed parties have a notification option.",
    "Daily ball gifts and wild-battle income grow with badges. Great Balls cost ₽450 and Ultra Balls ₽900."
  ]},
  { version: "1.0.14", items: ["Gym challenges now use full ordered rosters with progress preserved during a visit.", "Improved regional travel progression, encounter coverage and legendary investigations.", "Idle expeditions support up to 32 encounters over four hours, increased EXP and more item finds.", "Expedition party selection has type chips, HP bars and Good Fit or Great Fit indicators. Away Pokémon appear grey while remaining movable.", "Expedition lists preserve their scroll position after changing tabs. Headers show expedition tickets.", "Earn Old, Good and Super Rods through fishing quests with Trainer level requirements of 3, 10 and 20.", "Complete the Celadon four-type expedition quest to receive Eevee. Existing unlocked rods and claimed gifts are preserved."]},
  { version: "1.0.13", items: [
    "Hunt Mode buttons now say Hunt. Ending a Hunt shows one combined summary after the final battle, with battle totals, catches, EXP, EVs and rewards.",
    "Move learning always appears in a popup on the battle screen, including in Hunt Mode. The next encounter waits until move choices and confirmations are finished.",
    "Wild status chips replace the caught Poké Ball while a condition is active. Wild battles show the Pokémon’s EV yield below the battlefield.",
    "Rental battle choices have been removed. Friend battles use your owned party.",
    "Large Collection updates use a dedicated server request limit, fixing saves rejected when moving Pokémon between party and boxes."
  ] },
  { version: "1.0.12", items: [
    "Idle expedition teams stay away for the full four hours, even if they faint or stop encountering Pokémon.",
    "Escape Ropes can be found or bought in the Poké Mart for ₽500. Use one from the Bag or idle progress card to bring the team home early after confirmation.",
    "Favorite individual Pokémon with the star on their details. Gold stars identify favorites in your party and boxes.",
    "The idle party picker shows your ordered Party list and saved Collection boxes, keeping selections across tabs and boxes.",
    "Pokémon Center, Bag and Eggs buttons have larger touch targets. Egg art is smaller and centered, and money and ticket labels match.",
    "Status badges sit inside the HP box below the name and left of the bar. Trainer headings have more space above their cards.",
    "Oak’s Lab has aligned info controls, matching Research Projects headings with a flask icon, and tighter project spacing."
] },
  { version: "1.0.11", items: [
    "Encounter Method remembers your last selection for each location, including fishing rods, after battles and reopening the app.",
    "Visit Nurse Joy from the Pokémon Center button in My Pokémon to fully heal your available party for 2 expedition tickets.",
    "My Pokémon has a simplified red backpack Bag button. Move-learned confirmations show the Pokémon sprite and the move’s type and stats.",
    "Eggs found on idle expeditions appear as sprite reward cards alongside items.",
    "Battle status badges have clean transparent edges while preserving their original lettering and colors."
] },
  { version: "1.0.10", items: [
    "The egg badge counts waiting eggs outside incubators. Bag icons use a satchel, with an icon-only Bag button in My Pokémon.",
    "Hunt Mode skips the initial player Pokémon send-out, keeping the wild appearance and later switch animations.",
    "Shop from the Bag opens the Poké Mart tab directly with its normal header.",
    "Battle move taps submit on touch release without waiting for a generated click. Holding still opens move details.",
    "Reward notifications open the correct Daily or Weekly Journal section and scroll to the objective."
] },
  { version: "1.0.9", items: [
    "Idle expeditions continue when you explore elsewhere. Only one idle team can be out at a time. Recalling now asks for confirmation, and completed expeditions announce their results.",
    "Punching Bag research unlocks after Vitamin Research for 4,000 RP and awards one item. Each single-use Punching Bag resets all six EVs; replacements cost ₽20,000 in the Poké Mart.",
    "The egg icon shows how many eggs you own, including one egg, and receiving eggs shows an alert. Party type chips sit beside the Pokémon’s level.",
    "Pin as many Bag favorites as you like. They stay at the top of the Bag, while Home displays the first two or three based on card size.",
    "Landscape battles use the available width, with icon-only shortcuts beside Hunt Mode and room for move names to wrap.",
    "Move cards share a clearer layout in the popup and Pokémon details. Info icons sit inside cards, and the popup header fits the Pokémon sprite and name beside its title."
] },
  { version: "1.0.8", items: [
    "Idle Expeditions end as soon as the entire expedition party faints. Results are ready to review, and the team returns without waiting for the four-hour timer. Running out of Poké Balls alone still allows the expedition to continue."
  ] },
  { version: "1.0.7", items: [
    "Switching Pokémon preserves the outgoing sprite’s standing height and stops old animations from moving the incoming Pokémon away from its correct position. Later trainer Pokémon also use the correct cropped battle image.",
    "Landscape battles have four commands in one row, shortcuts underneath and an even two-by-two move grid. Bag items, Pokémon switching and item recipients use scrolling rows that fit the controls column."
  ] },
  { version: "1.0.6", items: [
    "Landscape battles use the whole screen: the title and tab bar are hidden, the battle screen fills the full height, and the controls are more compact so every move fits beside it. Turn the phone upright to reach the tabs."
  ] },
  { version: "1.0.5", items: [
    "A trainer now throws out every Pok\u00e9mon, not just the first: after one faints or is switched out, the trainer slides back in, throws the next ball and walks off. A fainted Pok\u00e9mon is no longer \u201crecalled\u201d, so the next one no longer appears before the last has finished fainting.",
    "Pok\u00e9mon now stand at the right height after a send-out. A walker such as Sandshrew no longer floats where the previous Pok\u00e9mon, such as Geodude, was hovering.",
    "Status moves now say what they do in battle: \u201cFoe SANDSHREW\u2019s DEFENSE fell!\u201d, \u201cSQUIRTLE\u2019s ATTACK sharply rose!\u201d, paralysis, burns, poison, confusion and more. Hold a move in battle to read its description.",
    "Choosing \u201cKeep current moves\u201d no longer shows a \u201clearned\u201d popup. The move stays available to learn later from the Moves screen."
  ] },
  { version: "1.0.4", items: [
    "Trainer battles show the trainer\u2019s team as a tray of Poké Balls under their HP box, using the original Emerald art. It fades in when one of their Pok\u00e9mon faints and fades away after the next one is sent out.",
    "Battle pacing: the next Pok\u00e9mon no longer pops in before the last one has fainted, the HP bar finishes draining before the next move or faint, and a faint holds a moment before the next send-out.",
    "A 1.5x battle speed option in Settings.",
    "Pok\u00e9mon at their level cap show their level in a red pill on the party card. Pok\u00e9mon away on an idle expedition have a greyed-out card, and tapping it tells you they are away.",
    "Your party order is now the battle order, even if you move Pok\u00e9mon around quickly.",
    "The learn-a-move screen shows the new move like the others, and you can hold any move to see what it does.",
    "Professor Oak\u2019s research projects only take points once you meet all their requirements.",
    "Kanto encounters use FireRed\u2019s tables, with LeafGreen-only Pok\u00e9mon added on top."
  ] },
  { version: "1.0.3", items: [
    "Idle expeditions: only the Pok\u00e9mon that went are affected. They are healed the moment the expedition ends (no need to tap Done), and the rest of your party and the boxes are never touched.",
    "A fainted Pok\u00e9mon\u2019s party card is now red, and the party sprites are bigger.",
    "Type chips use the cartridge colours everywhere: Bug green, Ghost purple, Fire orange and so on.",
    "Tapping the Pok\u00e9mon tab while you are already in it takes you back to your Party.",
    "A more compact Moves screen, and a small map symbol on party cards for Pok\u00e9mon out on an expedition instead of the words \u201cOn expedition\u201d.",
    "In the caught popup, tap the Pok\u00e9mon\u2019s name to give it a nickname.",
    "Fixes: no more flash when moving Pok\u00e9mon between the party and the collection, and the right Pok\u00e9mon is named when a trainer\u2019s Pok\u00e9mon faints."
  ] },
  { version: "1.0.2", items: [
    "The flat 25 EXP that every active encounter paid your whole team is gone. EXP now comes only from the normal split, so the Pok\u00e9mon that fought earn more than the ones that sat out.",
    "Moving Pok\u00e9mon between your party and the boxes is faster: the screen updates at once instead of waiting for the server.",
    "Finishing an idle expedition and tapping Done now heals only the Pok\u00e9mon that went on it.",
    "The party card EXP bar is thinner and sits right under the HP bar, with no percentage.",
    "The Moves screen has a new layout: the Physical, Special or Status icon beside the name, Power, Accuracy and PP underneath, and the type on the right. Battle move buttons are tidier too, with the name and icon on one line and the type and PP on the next."
  ] },
  { version: "1.0.1", items: [
    "A redesigned \u201cWhat\u2019s new\u201d and \u201cUpdate available\u201d popup: a big version badge, then each note on its own row with a topic icon, a bold headline and the detail.",
    "Using a Potion, Antidote or similar from the Bag is quicker: tap the Pok\u00e9mon in the list and it is used straight away, and the list stays open for the next one.",
    "Party cards show an EXP bar. A Pok\u00e9mon at the level cap earns no EXP and no longer takes a share, and a Pok\u00e9mon that levels up to the cap shows only its level-up.",
    "Pok\u00e9mon details has previous and next buttons to move between your Pok\u00e9mon. Box 1\u2019s previous button now goes to the last box.",
    "Moves show Physical, Special and Status icons in move lists, battle buttons and Pok\u00e9mon details.",
    "Pok\u00e9dex entries: tap the Caught or Shiny pill to switch Dex; the header reads \u201cShiny Pok\u00e9dex\u201d in the shiny view. Journal goals no longer give Pok\u00e9mon EXP, and reward chips group like rewards with a sprite each.",
    "Hunt works for any species you have caught, even if it has evolved or left your party. Hold the Hunt button or the Hunt mode switch to read how they work again, and Settings has a Tips section.",
    "Settings has a new Motion switch to play animations even when your phone\u2019s Reduce Motion is on.",
    "Page titles shrink to fit instead of breaking mid-word, and Area sightings line up.",
    "Battle fixes: the right Pok\u00e9mon sprite shows when a trainer sends out the next one, a sleeping Pok\u00e9mon keeps its remaining sleep turns between battles, and fainted Pok\u00e9mon earn no EXP.",
    "New sounds in the Pok\u00e9 Mart and Bag, and trainers\u2019 Pok\u00e9mon are no longer shown in location trainer lists."
  ] },
  { version: "1.0.0", items: [
    "Pok\u00e9mon Rivals 1.0.0: the first full release. Thank you for playing!",
    "This build is signed for more testers\u2019 devices."
  ] },
  { version: "0.1.93", items: [
    "Research cards now show only the green \u201cNew\u201d chip, without the green dot as well. The dot stays on Home cards."
  ] },
  { version: "0.1.92", items: [
    "Reward popups group like rewards: three Rare eggs show as \u201c\u00d73 Rare eggs\u201d, and repeated balls, tickets, research and items show one total. Every reward chip has a sprite (egg, ball, item, incubator, research) instead of a check mark, and Trainer EXP shows your trainer avatar with the amount.",
    "The Poké Mart has sounds: a bell when you walk in, a coin chime for Buy, a falling pair for Sell and a tick on the tabs. Opening the Bag rustles, and picking an item or changing its filter taps.",
    "The Gym tips now name the region whose badge opens more of it, instead of always saying Kanto.",
    "Test tools: a Simulated account has to beat the rival battle on the road to the League (and Kanto\u2019s Victory Road trainers) before it can start the League."
  ] },
  { version: "0.1.91", items: [
    "The silhouette of a Pok\u00e9mon you have no shiny of is now centred in the Shiny Pok\u00e9dex entry.",
    "When a level cap is showing, the badges are spread evenly across the space beside it."
  ] },
  { version: "0.1.90", items: [
    "My Pok\u00e9mon: the Party, Collection and Pok\u00e9dex tabs now stay in the header while you scroll. On the Pok\u00e9dex tab the Dex picker, the Dex / Shiny button and the Seen / Own counts stay put too.",
    "Pok\u00e9dex entries: the Caught (or Seen) pill is now a button, with a Shiny pill beside it when you own the shiny. Tap a pill to switch which Dex you are viewing; the header reads \u201cShiny Pok\u00e9dex\u201d in the shiny view and the shiny glyph appears by the name.",
    "Tapping a Pok\u00e9mon in the Shiny Dex that you have no shiny of now opens the Shiny Pok\u00e9dex entry, with its silhouette and a note that you haven\u2019t found a shiny yet, instead of the regular entry.",
    "Kanto\u2019s Victory Road trainers must now be beaten before the Pok\u00e9mon League opens, as in the games. The League tells you what is left to do before you can enter.",
    "The Pok\u00e9mon League location now always shows the League panel, and Simulated accounts list every story fight at its location.",
    "Test tools: running the Champion tool a second time works again, and any failure is shown in red instead of \u201cDone\u201d."
  ] },
  { version: "0.1.89", items: [
    "Egg hatching sounds are reworked: they now only play while the egg is moving, lined up with the wobble. Each swing knocks (harder as the swings grow), each crack makes a cracking sound exactly when it appears, and the burst has a boom, a crunch and a shimmer that grows with the egg\u2019s rarity. The chime after the Pok\u00e9mon appears is gone.",
    "Test tools: Beat the Hoenn (or Johto) Champion now works from a locked Simulated account, beating the earlier Champions and opening the regions in between."
  ] },
  { version: "0.1.88", items: [
    "Egg hatching has sound: knocks that grow stronger as the egg wobbles, a crack each time a crack appears, a burst when the shell breaks and a chime that depends on the egg\u2019s rarity (a shiny plays the shiny fanfare). Each comes with a matching haptic.",
    "More haptics: every popup gives a light tap when it opens, notification cards get a soft sound and a double tap, the catch in battle taps for the throw, the ball opening, each rock and the catch, and the region celebration, partner reveal and Grand Champion screen have their own fanfares and taps.",
    "The Grand Champion screen shows each region\u2019s starter trio and no longer describes the Shiny Incubator.",
    "The Shiny Dex button is darker and easier to read."
  ] },
  { version: "0.1.87", items: [
    "Trainer ID: the trainer picture row now handles sideways swipes itself, so scrolling it no longer competes with the card. A drag scrolls the row with a little momentum, a vertical drag still scrolls the card, and dragging never changes your picture by accident."
  ] },
  { version: "0.1.86", items: [
    "Egg hatching: the shell is back to breaking into two halves with a spray of chips, and they now fall out of the bottom of the box before fading."
  ] },
  { version: "0.1.85", items: [
    "Egg hatching: the shell now breaks into many irregular shards that are thrown out at different speeds and angles, tumble, fall, bounce and settle before fading, instead of an even pattern.",
    "A shiny hatch\u2019s gold stars now stay around the Pok\u00e9mon, drifting and twinkling slowly, until you continue.",
    "Trainer ID: the Trainer ID value is removed, Trainer Level sits beside your name, and Pok\u00e9mon owned sits beside your rival\u2019s name. The trainer picture carousel scrolls more smoothly and opens on your chosen picture."
  ] },
  { version: "0.1.84", items: [
    "Trainer ID redesign: trainer pictures scroll sideways in a carousel; tap your rival\u2019s name to edit it in place (no Save button); badges are listed by region, Kanto first and Johto and Hoenn as they open, all the same size with their own counts.",
    "The Trainer ID Shiny section is simpler: your shiny odds and Shiny Dex count. Permanent upgrades now also list the Shiny Incubator, incubator speed upgrades and better egg odds, and the Shiny Charm line shows the right number of charms.",
    "Egg hatching: the shell now bursts into many jagged pieces of the egg that are thrown outward, spin and fall away.",
    "Oak\u2019s Shiny research project no longer looks like it unlocks the Shiny Incubator, which comes only from becoming Grand Champion."
  ] },
  { version: "0.1.83", items: [
    "Shiny Dex rewards: once you hold a Shiny Charm, three Journal chains (one per regional Shiny Dex) pay research points, balls and tickets for owning shinies of 10, 25, 50, 100 and then every species. Completing a regional Shiny Dex also pays a Shiny Legendary Egg that always hatches shiny, and a Shiny Dex Master chain pays a large research prize for completing all of them.",
    "Your Trainer ID now shows your current shiny odds with your Shiny Charms, your Shiny Dex progress, and the frames you have earned. It also shows Shiny Hunter titles for 25, 100 and 250 different shinies, and a decorative frame for each completed regional Shiny Dex, plus an animated Master frame for completing them all.",
    "The Grand Champion bonus is now 1,000 research points, one Shiny Legendary Egg, a Shiny Incubator and a Shiny Charm. The Shiny Incubator is a fourth, gold incubator that always hatches a shiny but takes twice as long. Existing Grand Champions get it automatically.",
    "Oak has a new Shiny research project (it appears once you have a Shiny Charm and shinies of 10 different Pokémon) that makes eggs 25% more likely to hatch shiny.",
    "Egg hatching polish: the text and Continue button ease in after the reveal, the Pokémon is centred in the spotlight, the shell bursts into pieces that are thrown out and fall, a shiny hatch\u2019s stars drift slowly, and the egg\u2019s rarity tag uses the rarity colour."
  ] },
  { version: "0.1.82", items: [
    "Egg hatching is rebuilt as one smooth animation. The egg settles, wobbles harder as cracks spread and light gathers, then splits into two halves with a bloom of light, shockwave rings and shell shards before the Pokémon springs out of a white silhouette. Rarer eggs build for longer, and their sun rays now fade in smoothly instead of popping in.",
    "A shiny hatch is unmistakable: a gold bloom and rings, a burst of twinkling gold stars and a gold glow, with the shiny icon on the caption. The caption now reads \u201cX hatched from the egg!\u201d with the egg\u2019s rarity.",
    "You can now trade for Pokémon from a region you have not opened yet. They register in your Pokédex and wait in your collection, and the Pokédex lists species you have seen even before their region opens.",
    "The circled checkmark on reward, catch, idle expedition and What\u2019s Changed screens is bolder and easier to see.",
    "The partner you pick when a new region opens keeps its real colours in the reveal (it looked washed out), shows its shiny colours when shiny, and the stray blue circle on the Poké Ball is gone.",
    "On the location screen, the badge chip spreads the badges evenly across the chip when a region has no level cap."
  ] },
  { version: "0.1.81", items: [
    "Shiny odds are rebalanced. The base chance is now 1 in 4,096, a full 40-catch chain ends at 1 in 200, every Shiny Charm doubles your odds, and the best possible chance is capped at 1 in 25. Partners you choose now roll for shiny like any other Pokémon.",
    "Four Shiny Charms exist: one for completing each Pokédex and one for becoming a Grand Champion. All four make shiny odds 16 times higher.",
    "New Shiny Dex: once you hold your first Shiny Charm, a Dex / Shiny switch on the Pokédex page lets you collect a shiny of every species. Shinies you already own, and ones you released earlier that your timeline remembers, are counted.",
    "The Pokédex header now works like the games: tap the title to pick which dex to view, with Seen and Own counters under it.",
    "The final League now ends with a Grand Champion finale: a celebration, a Trainer ID title, 1,000 research points, three legendary eggs that hatch shiny and a Shiny Charm.",
    "Region unlocks are a celebration with confetti and Professor Oak, and choosing your next partner shows its type and personality, then a Poké Ball reveal when it joins your team. The picked starter card is a clean tint of its type colour.",
    "Notification cards now appear at the very top of the screen. Simulated accounts start with only the first region open, with Test tools to beat a Champion, unlock every region or lock them again."
  ] },
  { version: "0.1.80", items: [
    "In-game notification cards now appear at the very top of the screen instead of below the page header.",
    "The confetti in the region celebration and partner reveal now drops once instead of falling continuously."
  ] },
  { version: "0.1.79", items: [
    "Finishing a region is now a celebration: confetti, Professor Oak and all eight of the region\u2019s badges, with a look ahead to the next region.",
    "Choosing your next partner is more exciting. Each starter shows its type and personality, and taking one plays a Poké Ball reveal before it joins your team."
  ] },
  { version: "0.1.78", items: [
    "Simulated accounts now start with only Kanto open. Test tools has a Regions section: beat the Kanto or Johto Champion to see Professor Oak\u2019s offer and pick a partner, unlock every region, or lock them again. Existing Simulated accounts were locked once."
  ] },
  { version: "0.1.77", items: ["Fixed Guest healing and recovery being overwritten by an old battle, including the League’s starting heal. Battle HP and PP now save before rewards and level-ups.", "Trainer battles now keep consumed held berries and herbs spent. Practice and friend battles preserve them.", "Fixed regional League status, incomplete older trainer records, and Safari expansion species appearing in search and habitats before Hoenn Champion."] },
  { version: "0.1.76", items: ["Fixed older saves crashing when opening a Gym with an incomplete trainer record. Location headers also keep the full place name readable beside large wallet balances.", "Hoenn opponents now use Emerald’s fixed trainer IVs, natures, genders and abilities, so their stats stay consistent across retries.", "Verified the complete Hoenn trainer journey, League retry and save recovery in Guest and account play. Double battles remain deferred."] },
  { version: "0.1.75", items: ["Hoenn Pokédex sprites now repaint reliably when changing regional Dex order."] },
  { version: "0.1.74", items: [
    "Hoenn now has its Emerald regional Pokédex: 202 entries in cartridge order, with 200 standard entries counting toward field completion.",
    "New Hoenn Lab projects, Journal chains and Trainer Rank goals continue your journey to level 150. Hoenn item stock unlocks through its research projects; items you already own stay usable.",
    "Home guides your next Hoenn rival, Gym, League and Steven battle. Regular Hoenn legendary investigations use Emerald encounter levels and Rivals’ research-and-ticket rules; event-only Pokémon remain separate.",
    "Fixed the Shiny hunt and Journal card headers on Home, which had lost their bold title and sat at the wrong height."
  ]},
  { version: "0.1.73", items: [
    "Every card header on Home (icon, title and arrow) now sits in the same spot across all cards."
  ] },
  { version: "0.1.72", items: [
    "Legendary quests no longer need permits. Finish a legendary's investigation and research, then challenge it with one expedition ticket; there is still only one of each to catch.",
    "Item stacks now hold up to 999.",
    "Quest and research rewards are shorter: items and eggs show just their sprite and amount.",
    "The Poké Mart shows daily limits as a muted \"3/day\" beside the item name.",
    "On the location screen the level cap is now a pill at the right end of the badge row, and the badge row shows just the badge icons.",
    "Fixed the Research and Journal cards on Home so their headers line up, the Player picture jumping when swiping back to Home, and the screen flashing when tapping Expeditions."
  ] },
  { version: "0.1.71", items: [
    "Hoenn special evolutions are ready: Wurmple’s fixed personality branch, Nincada and Shedinja, and Feebas’s Beauty evolution. Beauty Treats in the Mart provide Rivals’ item-based alternative to Pokéblocks.",
    "Hoenn families can hatch from eggs after the region opens. Sea Incense and Lax Incense enable Azurill and Wynaut breeding; legendary Pokémon cannot hatch or breed.",
    "Castform now displays its original Emerald weather forms. Hoenn held items, Clamperl’s Linking Cord evolutions and HM08 Dive are available."
  ] },
  {version: "0.1.70", items: ["Hoenn Gym trainers, leaders, rival battles, the Elite Four, Wallace and Steven are now available through the regional singles progression.", "Hoenn trainers use Emerald teams, explicit moves, held items and trainer supplies."]},
  {
    version: "0.1.69",
    items: [
      "Research points are easier to earn: daily goals pay more (and the big ones now pay research too), weekly goals pay 40% more, a first catch pays 30, a repeat catch 15 and a defeat 5.",
      "Professor Oak's requests now also pay research points, a flat 25, 50, 75 or 100 depending on how hard they are.",
      "Most of Oak's later research projects cost about 20% less, so they are closer within reach.",
    ],
  },
  {
    version: "0.1.68",
    items: [
      "Professor Oak now offers Hoenn after you become Johto Champion, with one free level-5 Treecko, Torchic or Mudkip.",
      "Opening Hoenn unlocks Brendan and May trainer pictures and raises the Trainer level ceiling to 150.",
      "Hoenn now displays its original Emerald badges and its own Pokémon level cap. Gym and trainer battles are coming in the next Hoenn step.",
      "Your chosen trainer picture now restores correctly when you reopen the app.",
    ],
  },
  {
    version: "0.1.67",
    items: [
      "Hoenn’s 76 destinations now have their Emerald scenery and encounter tables, including fishing, Rock Smash and Dive. Available to preview in Simulated mode while the region unlock is being built.",
      "Hoenn field methods use its own badges, and postgame caves and Safari expansion encounters stay behind the Champion requirement.",
      "Idle expeditions now recognize opened regions correctly. Eligible boxed Pokémon can go even when the home party is above the local level cap.",
      "Pokémon above a location’s level cap now sit out active wild battles when you choose to go without them.",
    ],
  },
  {
    version: "0.1.66",
    items: [
      "Hoenn’s 135 Pokémon are prepared with Emerald data, artwork, cries and Pokédex descriptions. Hoenn travel will open in a later update.",
      "Pokémon now use all six original Emerald EXP curves, including Erratic and Fluctuating growth.",
      "Johto Pokédex entries now display their Emerald descriptions and size comparisons.",
    ],
  },
  {
    version: "0.1.65",
    items: [
      "The gender signs added to the Day Care screens in 0.1.64 are removed; the Male and Female slots work the same.",
    ],
  },
  {
    version: "0.1.64",
    items: [
      "Day Care pairs now have a Male slot and a Female slot. Choosing a Pokémon for a slot greys out the wrong gender, a Ditto fits either slot, and Pokémon tiles show their gender sign.",
    ],
  },
  {
    version: "0.1.63",
    items: [
      "Swiping back after a battle ends now shows the real previous screen instead of a black one.",
      "Most to do and Recently visited lists now have spacing between locations.",
    ],
  },
  {
    version: "0.1.62",
    items: [
      "Battle music and the catch fanfare now fade out quickly when you leave the battle screen or switch tabs.",
      "Swiping back inside Expeditions no longer flashes the wrong screen underneath (Home or the place you just left).",
    ],
  },
  {
    version: "0.1.61",
    items: [
      "Level caps now apply in every region, Kanto included, based on the badges you hold. A Pokémon is capped by the region it came from, and one above the cap can't explore or go on idle expeditions there.",
      "Using Rare Candies on a Pokémon at its level cap now shows an alert naming the region and the cap.",
      "The level cap popup is now \"Pokémon Above Level Cap\": it lists the Pokémon above the cap with their sprites and red levels, each with a Swap button that opens your collection, and a red Go without them button that turns into a green Continue once everyone is under the cap.",
      "Your Pokémon's health card in battle sits half as far above the text box.",
    ],
  },
  {
    version: "0.1.60",
    items: [
      "Back now always returns to the page you opened the current page from, in every part of the app, and the \"Back to …\" labels and swipe preview match.",
      "The current level cap is a banner under the badges on location lists. When you explore or go idle with Pokémon above the cap, a popup lets you swap them out.",
    ],
  },
  {
    version: "0.1.59",
    items: [
      "Tap a Pokémon's name on its details page to change its nickname. The Nickname button is now Give Item, which opens the Bag with that Pokémon's usable items.",
      "Bag: the Shop button is on the right, and Rare Candy and tickets are listed first with a line under them.",
      "New Sound settings in Battle Settings: Mute by default, and a Max game volume slider.",
      "Fixed sprites with a solid box or stray grey pixels behind them (Surskit, Baltoy, Seedot, Claydol, Charizard and others).",
      "Your Pokémon's health card in battle sits lower, closer to where the cartridge puts it.",
      "Swiping back no longer leaves the wrong screen showing for a moment when Back opens a different screen.",
      "Simulator accounts now follow the level caps from the badges they hold.",
    ],
  },
  {
    version: "0.1.58",
    items: [
      "Trainers now battle like Emerald's: they pick better moves, send out the teammate that matches up best, can switch Pokémon mid-battle, and Gym leaders, the Elite Four and the Champion use items such as Full Restore.",
      "Gen II evolutions and baby Pokémon of Kanto species join the game: Pichu, Cleffa, Igglybuff, Tyrogue, Smoochum, Elekid and Magby from eggs, plus Crobat, Espeon, Umbreon, Steelix, Scizor, Kingdra, Blissey, Porygon2, Bellossom, Politoed, Slowking and Hitmontop. Time-of-day and friendship evolutions follow your phone's clock.",
      "New held items: Lucky Egg, Amulet Coin, Soothe Bell, Sun Stone, King's Rock, Dragon Scale, Up-Grade and species items, found in the Poké Mart and rewards where they fit.",
      "The Pokédex shows only regions you have unlocked, and the Pokédex count follows Kanto's 151.",
      "Trades and eggs are checked so you only ever receive Pokémon your game has unlocked.",
    ],
  },
  {
    version: "0.1.57",
    items: [
      "Pokémon details: Friendship hearts and Caught in are now chips (replacing Height and Weight), and the hearts no longer sit under the types.",
      "A Pokérus symbol now sits next to the gender sign instead of a Pokérus chip.",
      "The Shiny hunt card no longer has a Stop button (stop from inside the Shiny page), and Chain lines up with the Pokémon's name.",
      "Home Eggs card: eggs fit inside their rings, and three incubators sit in a diamond at half width.",
      "Simulator accounts can open a Johto preview on Expeditions to browse places and the Pokémon found there.",
    ],
  },
  {
    version: "0.1.56",
    items: [
      "Poké Ball throws are back to the original arc and speed, for trainer send-outs and Pokémon switches.",
      "Pokémon details: the facts are ordered Nature, Ability, Experience, Trainer, Height, Weight.",
    ],
  },
  {
    version: "0.1.55",
    items: [
      "Switching Pokémon: the Poké Ball flies in a lower arc than 0.1.54.",
      "Pokémon details: the six facts sit in a 3 by 2 grid, each label centered over its colored pill.",
    ],
  },
  {
    version: "0.1.54",
    items: [
      "Switching Pokémon: the Poké Ball now flies in a medium arc, between the old low one and the last high one.",
      "Pokémon details: each label is centered over its colored value pill.",
    ],
  },
  {
    version: "0.1.53",
    items: [
      "Poké Balls fly higher when sending out or switching Pokémon.",
      "Pokémon detail value pills have distinct colors.",
    ],
  },
  {
    version: "0.1.52",
    items: [
      "Switching Pokémon throws a Poké Ball before the new Pokémon appears.",
      "Pokémon detail values use smaller, left-aligned pills.",
    ],
  },
  {
    version: "0.1.51",
    items: [
      "Removed the ring when a Poké Ball opens in battle.",
      "Pokémon detail labels now sit above colored value pills in a grid.",
    ],
  },
  {
    version: "0.1.50",
    items: [
      "Switching Pokémon in battle no longer shows a small spinning ball at the edge of the battlefield; the new Pokémon just appears.",
      "Pokémon details: the six facts are now bolder tiles with an accent bar, a coloured label and a larger value.",
      "The Hunt button on a Pokémon's details now has the shiny icon.",
      "Tapping Claim on the Home Ready card collects your daily and weekly rewards right there instead of opening the Journal.",
      "The Friends card on Home uses the full width when it is wide.",
      "Your Trainer ID card now lists your permanent upgrades: Shiny Charm, extra incubators, Day Care and other finished projects.",
    ],
  },
  {
    version: "0.1.49",
    items: [
      "The Timeline button on your Trainer ID card now just says Timeline.",
      "Pokémon details: each pill has its label back (Trainer, Nature, Ability, Experience, Height, Weight) above the value.",
      "Simulated accounts now have everything unlocked, including every region, the Pokédex region filter and all trainer pictures.",
    ],
  },
  {
    version: "0.1.48",
    items: [
      "Trainer levels now top out at 50 for Kanto, and the level curve is retuned so Lv. 36 (Champion) and Lv. 50 take less grinding. Your Trainer ID card shows \"Lv. N / 50\".",
      "Daily and weekly goal targets and rewards now scale up to Lv. 50.",
      "Johto and Hoenn stay hidden until you unlock them: their starters show as silhouettes and the Pokédex region filter only lists unlocked regions.",
      "Brendan is locked until Hoenn; Red is the default trainer picture, and anyone who had picked Brendan shows as Red.",
      "Every Pokémon now remembers the region it was caught, hatched or started in.",
    ],
  },
  {
    version: "0.1.47",
    items: [
      "Timeline: a new Timeline button at the bottom of your Trainer ID card shows your big moments, newest first: new Pokédex entries, shinies, hatches, evolutions, Trainer levels, badges, trades and more.",
      "The Pokédollar and ticket pills now sit in exactly the same spot in every header, including Kanto and location pages.",
    ],
  },
  {
    version: "0.1.46",
    items: [
      "Pokémon details: the facts are back in a grid, each value in its own pill.",
      "The Poké Mart card is gone from Home; the Mart tab is unchanged.",
      "The Eggs card in half width shows roomy rings two to a row instead of squeezed tiles.",
    ],
  },
  {
    version: "0.1.45",
    items: [
      "The Home greeting scrolls away with the page instead of staying under the header.",
      "A Home card saved as Half now always shows half width, pairing with the next Half card.",
      "The Research card lines up with the other Home cards.",
      "Pokémon details: Trainer, Nature, Ability and the rest are pills under the picture.",
      "The Pokémon you're hunting shows larger on the Explore button.",
      "The first time you turn on Hunt Mode, a short popup explains how it works.",
    ],
  },
  {
    version: "0.1.44",
    items: [
      "Poké Mart search slides within its own row and stays aligned with the item list.",
      "Tap the active Hunt button again to stop hunting that Pokémon.",
      "Pokédollars and tickets line up across Expedition headers.",
    ],
  },
  {
    version: "0.1.43",
    items: ["Battle music fades out quickly when you leave the battle screen."],
  },
  {
    version: "0.1.42",
    items: [
      "Every Hunt Mode battle plays its full opening, including the battle music, text and animations.",
      "The Hunt Mode control sits next to Levels, Idle and Explore. Expedition headers and battle location subtitles line up with their titles.",
      "The Mart search button uses only its search icon.",
    ],
  },
  {
    version: "0.1.41",
    items: [
      "Poké Mart prices sit below item names. See your owned count in the purchase dialog, and search in place of the shop tabs.",
      "Aligned Home and battle headers, added a battle mute button, and made the Battles glyph red during an active battle.",
      "Stopping Hunt Mode asks before clearing the target. Home Pokédollars open the Mart tab, and swipe-back restores the full tab bar.",
      "Recent friend activity now shows trainer portraits and the Pokémon involved in trades.",
    ],
  },
  {
    version: "0.1.40",
    items: [
      "Friendship fills hearts under a Pokémon’s types. Tap a known or level-up move to see its details.",
      "The Poké Mart has searchable unlocked stock, price pills, and a separate Expedition Ticket row.",
      "Choose a target at a location to enable Hunt Mode. Tap Explore or the target button when you’re ready to battle.",
      "Home shows recent friend battles and trades. Simulated mode has a local Test Trainer to battle or trade with.",
      "Aligned the headers and Pokémon tabs, tidied box release controls, and fixed back gestures on the Mart and returning to a scrolled Home.",
    ],
  },
  {
    version: "0.1.39",
    items: [
      "Surf now opens with the Soul Badge (and HM03 Surf) instead of a Trainer level.",
      "New items in the Poké Mart: Antidote, Paralyze Heal, Awakening, Burn Heal, Ice Heal, Max Potion, Full Restore, Max Ether, PP Up, PP Max, Repel, Super Repel, Max Repel, X Special, Dire Hit and Guard Spec.",
      "New Poké Balls: Net, Dive, Nest, Repeat, Timer and Luxury Balls. Buy 10 Poké Balls at once for a free Premier Ball.",
      "Pokérus: a rare virus that doubles the EVs your Pokémon gain, shown on its details page.",
    ],
  },
  {
    version: "0.1.38",
    items: [
      "TMs and HMs: FireRed's TM01-50 unlock through Oak's TM research and your Trainer level, and wild wins can drop one once you can buy them; HM01-07 come with Gym badges, never run out, and are taught from the Bag.",
      "Friendship: it rises and falls like the cartridge (level-ups, vitamins, battles, exploring, fainting) and shows on a Pokémon's details page with a mood; Return and Frustration use it.",
      "Trading: friends with online accounts can trade Pokémon, with the Gen III trade animation; Kadabra, Machoke, Graveler and Haunter evolve when traded.",
      "Bag: tap the star in an item's popup to put it on the Home Bag card; Use, Give and Teach moved into the popup; the Favorites header button is gone.",
      "Poké Mart: Bag-style item cards with the price on one line.",
      "Headers: Pokédollars and tickets are the same size everywhere, and every header button is the same height.",
      "Collection: Release Pokémon is a red button under the box.",
      "The Kanto list spacing is even, and changing tabs always brings the tab bar back to full size.",
      "Battles tab and Home: friend battle requests sit at the top of Home, friend records read \"1 win, 2 losses\" under each name, and newly unlocked research is marked with a green dot.",
    ],
  },
  {
    version: "0.1.37",
    items: [
      "The Poké Mart has its own tab, and the Pokédex now lives in My Pokémon next to Party and Collection.",
      "Poké Mart: just All, TMs, Vitamins and Sell, with Expedition Tickets at the top; compact one-line items, and you pick how many in the Buy/Sell popup.",
      "Your Pokédollars now sit right beside your tickets, in the header and on every location.",
      "Home: the Daily/Weekly rings are gone from the header; tap Daily or Weekly on the Journal card to jump straight to those quests. The Eggs card has bigger eggs and rings and no percentages.",
      "Shiny hunting: \"Track\" is now \"Hunt\"; stop a hunt from the Shiny hunt card or page; the shiny icon has three sparkles.",
      "Hunt mode: Explore says \"Hunt\" with your target's picture; running turns Hunt mode off instead of starting another battle; exploring somewhere your target can't be found asks before dropping the hunt; the Hunt mode marker is just the shiny icon.",
      "The tab bar shrinks and grows more gently while scrolling.",
      "Location pages: the name stays on one line and the spacing is even; while hunting, the places to find your target scroll sideways like Up next.",
    ],
  },
  {
    version: "0.1.36",
    items: [
      "The tab bar now shrinks while you scroll down and comes back to full size when you scroll up, reach the top or change tab.",
      "The tab bar sits lower on the screen, closer to the bottom edge.",
    ],
  },
  {
    version: "0.1.35",
    items: [
      "New Poké Mart: buy balls, medicine, battle items, TMs, evolution stones, vitamins, held items and expedition tickets with Pokédollars, and sell items for half price. Open it from the ₽ in the header, the Poké Mart card on Home, the Shop button in the Bag or Oak's Lab. Items you can't buy yet show what unlocks them.",
      "Pokédollars: trainer and Gym wins pay prize money (Emerald's formula), wild wins pay a little, and Oak's requests and battle goals pay ₽. Losing to a trainer costs 10% of your money (5% if an idle expedition loses its trainer fight); wild and friend battles never cost money.",
      "Research points now go only to Oak's Lab projects, which add new stock to the Poké Mart. The Supply Exchange is gone. New projects: Evolution stone studies, TM research I–III and Vitamin research.",
      "TMs 01–50 from Emerald: teach them from the Bag to any Pokémon that can learn the move (each TM is used up).",
      "Vitamins: HP Up, Protein, Iron, Calcium, Zinc and Carbos each add 10 EVs, up to 100 per stat.",
      "Safari Zone Bait and Rock now work exactly like FireRed: each Pokémon has its own flee rate, a Rock makes it easier to catch but much more likely to run next turn, and Bait keeps it around and doesn't lower the catch rate of rare Pokémon like Chansey, Tauros and Scyther.",
      "Pokémon details: Send to Day Care sits beside Move to box, and Release is full width.",
    ],
  },
  {
    version: "0.1.34",
    items: [
      "Release Pokémon: a Release button on a Pokémon's details page, and Release Pokémon in the Collection box view to pick several (or a whole box). It asks first, held items go back to your Bag and the Pokédex keeps its entries.",
      "Hunt mode catches now show their rewards (Trainer EXP, items, EXP and level-ups) with a Next Encounter button that starts the next battle.",
      "While shiny hunting, the Kanto list opens with every unlocked place your target can be found, and the Hunt mode switch is now a Hunt pill in the location header.",
      "The Battle tab turns red with a pulsing ring while a battle is in progress.",
      "On a location, Idle is now on the left and Explore on the right, and both buttons look the same.",
      "The Bag opened from My Pokémon now goes back to My Pokémon instead of Home.",
      "Fixes: the battle title no longer wraps (the place is a smaller line under it), Day Care and Release explain that you need to finish your battle first, the Collection says why it is locked during a battle, Settings keeps its tab highlighted, the gender symbol stays beside a Pokémon's name, status moves no longer show \"— power\", and the catch message no longer says \"Caught! Caught\".",
    ],
  },
  {
    version: "0.1.33",
    items: [
      "Hunt mode no longer flashes between battles: the finished battle stays on screen (controls hidden) until the next one loads, instead of dropping to the empty \"Ready to make your move?\" screen and rebuilding.",
    ],
  },
  {
    version: "0.1.32",
    items: [
      "Hunt mode now runs on its own: winning a wild battle or catching a Pokémon (a shiny excepted) goes straight into the next battle with no result or Caught screen, with a short notice of what happened. The next battle skips the opening so it starts at once.",
      "A shiny catch in Hunt mode turns Hunt mode off and shows the full Caught screen.",
      "You now get a \"Chain ended\" notice whenever a shiny chain ends: running, knocking the Pokémon out instead of catching it, losing, catching something else or switching your target.",
    ],
  },
  {
    version: "0.1.31",
    items: [
      "Every Kanto location picture is now drawn from the real FireRed map: Pallet Town, Route 1, Viridian Forest, Mt. Moon, the Safari Zone and the rest, instead of look-alike places from another region.",
      "Gym pictures are framed on the real Gym leader, with Brock, Misty, Lt. Surge, Erika, Koga, Sabrina, Blaine and Giovanni standing in their Gyms.",
    ],
  },
  {
    version: "0.1.30",
    items: [
      "New Hunt button on Area sightings: tap it beside a Pokémon you own to make it your shiny target, turn on Hunt mode and start the first battle. Switching or stopping while a chain is running asks first.",
      "Hunt mode lets you go from battle to battle without returning to the location page: Run starts the next wild battle in the same place at once, and after a battle the result card's button says Next encounter. Turn it off from the badge on the battle screen or the switch under Explore.",
      "Shiny chain warnings now come before an encounter starts: exploring somewhere your chained Pokémon can't be found asks \"End your chain?\" first, and Run in Hunt mode asks if it would end a running chain.",
      "Egg hatching rebuilt from the Emerald scene: a black screen, the egg on a sand platform, chips of shell flying off as it rocks, a flash, then the Pokémon fades in from a white silhouette, hops, and the message box says what hatched.",
      "Home: the egg inside each incubator ring is smaller, and the Pokédex card is gone.",
      "The Rival name step now starts with Blue filled in.",
      "Phone notifications no longer carry an extra picture on the right (iOS always shows the app icon on the left).",
      "The trainer's slide away in battle no longer leaves a see-through trail.",
    ],
  },
  {
    version: "0.1.29",
    items: [
      "Battle introduction rebuilt from the cartridge: each trainer slides in from their own side, then the trainer slides away as they throw. The ball leaves the hand and drops onto the spot with only a small rise, and the Pokémon grows out of the ball as a pink-white silhouette that fills in with color.",
      "Home Eggs card: each incubator is a progress ring around its egg with just the percentage underneath (the time to hatch is gone), and the incubators use the card's height.",
      "Home Pokédex card redone: a progress ring with your caught and seen counts, plus a mosaic of all 151 entries that fills in as you catch and see Pokémon.",
      "The first battle shortcut now shows the Poké Ball's name (for example Poké Ball) instead of \"Catch\".",
      "The Kanto search box now reads \"Search Kanto\" so it no longer cuts off.",
    ],
  },
  {
    version: "0.1.28",
    items: [
      "The highlighted Fight, Bag, Pokémon and Run tabs now show their icon and label in a high-contrast color in every theme (the same fix applies to primary buttons and active toggles).",
      "Trainer send-out: the trainer now steps out of the way as the ball leaves their hand, and the ball flies a lower, flatter arc with a gentler spin. The timing of the arm, ball and sound lines up even when a Pokémon is recalled first.",
    ],
  },
  {
    version: "0.1.27",
    items: [
      "My Pokémon: Nidoran no longer shows \"-M\" or \"-F\" next to its gender icon (and reads Nidoran♂ / Nidoran♀ where there is no icon). Type chips sit on the name line and can run to the card's edge, with the held item below, so HP bars stay the same length on every row.",
      "Shiny Pokémon now use a gold dual-sparkle marker, and a shiny's send-out sparkle is one twinkling burst instead of a ring of stars.",
      "Shiny hunting: after a few catches in a row of your tracked Pokémon, the game offers to skip the full Caught screen (a short notice shows instead) until you change location or stop tracking. A shiny always gets the full screen. The Shiny hunt card now shows your chain and exact odds.",
      "Catch confetti now bursts from the Pokémon, and a Master Ball catch is instant with no rocking.",
      "The trainer's Poké Ball throw has a shorter, more natural arc and tighter timing, and the highlighted Fight tab stays easy to read.",
      "After a Pokémon learns a move, a popup says \"[Pokémon] learned [move]!\" (and which move it forgot).",
      "Text, accent colors and buttons now keep strong contrast in every color theme, light or dark, and with every background color.",
      "Customize Home: Full cards fill their tile. Journal reward chips share one consistent style.",
    ],
  },
  {
    version: "0.1.26",
    items: [
      "Home: the Eggs card's incubators now spread evenly across the card and the text under them is gone. At full width each incubator shows its percentage and time remaining.",
      "Home: the Journal card's Daily and Weekly rows are lined up, with the label on the left, the countdown on the right and full-width bars right under the title.",
    ],
  },
  {
    version: "0.1.25",
    items: [
      "Home: a half-width Bag card spaces its 2 favorites evenly across the card.",
      "Home: the Eggs card's incubator slots stay inside the card, with smaller egg sprites.",
    ],
  },
  {
    version: "0.1.24",
    items: [
      "The Expedition Party picker uses bigger tiles on pages of 9: a strip of your 6 chosen Pokémon along the top, each tile with its sprite, level and type chips, a Good fit tag, and a search box when the list is long.",
      "Home: Party and Goals are always full width. The Shiny hunt card no longer overlaps at half width and shows the chain instead of the last shiny and shinies found. The Eggs card shows your incubators and their progress, the Pokédex card has a progress ring, and a half-width Bag card shows your top 2 favorites.",
    ],
  },
  {
    version: "0.1.23",
    items: [
      "EXP now follows the cartridge's Exp. Share rule in active play and idle expeditions. Half of a win's EXP is split among the Pokémon that fought, and the other half is split equally among your whole standing party, so benched Pokémon earn a small share.",
      "Pokémon that have fainted earn no EXP in active play (they also don't count in the split), matching the cartridge.",
    ],
  },
  {
    version: "0.1.22",
    items: [
      "Idle expedition EXP now follows the cartridge: base EXP x the wild Pokémon's level / (7 x the Pokémon that fought), with your type bonus on top. Only Pokémon still standing earn EXP, fainted ones get none, and standing Pokémon that did not fight get half a fighter's share.",
      "Catches pay half the EXP of a win, in active and idle play (so the Exp. Share on others is a quarter).",
      "An Expedition Party can have at most 6 Pokémon, chosen from your party or collection.",
      "The Expedition Party picker lines types up under each name, shows Good fit on the right, and has a search box when the list is long.",
      "Idle expedition screens can no longer be swiped away, and the \"Don't show this again\" checkbox and its Settings switch are gone.",
    ],
  },
  {
    version: "0.1.21",
    items: [
      "Idle expedition plan: each ball row now shows how many are left in your bag and counts down as you add balls to bring.",
      "The info button for idle expeditions moved up beside the title.",
      "The Expedition Party picker is a compact list: more Pokémon fit on screen, Pokémon that suit the place are listed first, and the explanation is shorter.",
    ],
  },
  {
    version: "0.1.20",
    items: [
      "Customize Home: Half cards now stay inside their half of the row (Shiny hunt, Bag, Friends and the others no longer spill past the edge or overlap the drop slot), and each Half tile's title is fully readable.",
      "My Pokémon: each Pokémon's types now sit on the name line next to its gender, so party cards are shorter.",
      "My Pokémon: the Bag shortcut now says \"Bag\" next to its glyph, with more space between it and the Eggs button.",
    ],
  },
  {
    version: "0.1.19",
    items: [
      "Idle expedition plan redone: one Expedition Party button to pick Pokémon from your party or your whole collection (nobody is pre-selected, at least one is required), a plain-language explanation of the type bonus, Poké Ball, Great Ball and Ultra Ball steppers with icons, and far less text.",
      "Kanto search now finds places by the Pokémon, trainers and Gym leaders found there, and each result says why it matched. Locked places stay hidden unless Show locked is on, and the search clears when you leave the list.",
      "The Kanto list has one dropdown beside the search box (Game order, New Pokémon, Recently visited, Most to do) instead of separate type, sort and Poké Ball controls.",
      "Customize Home: the layout preview is gone. Cards show in their real rows, so Half cards sit side by side, you drag a card by its title bar to move it, and Full/Half changes the width right away.",
      "Location pictures are framed better: Gyms focus on the leader, empty black borders are gone and Route 25's broken picture is fixed.",
      "Short first-time tips replace long explanations for trainers and Gyms, the Safari Zone, Oak's Lab, the Day Care, idle expeditions, Friends and Shiny hunting. Tap the (i) button to read one again.",
      "Scroll bars are hidden throughout the app, and the app can now run at up to 120 Hz on ProMotion iPhones.",
      "Phone notifications scheduled by the app (eggs, idle, goals) carry your chosen app icon as their picture.",
    ],
  },
  {
    version: "0.1.18",
    items: [
      "Idle expeditions now send a chosen set of Pokémon. The ones you send are away from active play until the expedition ends or you tap Recall team now, and the ones at home keep healing.",
      "Type bonuses on idle expeditions: Pokémon matching an area's wild types earn extra EXP, and Normal/Fighting, Grass/Water/Bug and Psychic/Flying Pokémon each add a perk (catch rate, extra finds, rarer Pokémon).",
      "Friend battles: tapping Battle opens a popup to choose Party or Rental, and for Party you pick up to 3 Pokémon from your party.",
      "Home: new optional cards for Eggs, Pokédex progress and Friends online (add them in Customize Home), and a richer Shiny hunt card.",
      "Home cards can be resized between Full and Half width in Customize Home, so two Half cards sit side by side. Research and Journal are now separate cards.",
      "My Pokémon party cards show each Pokémon's type(s).",
      "Home's Journal card shows daily and weekly progress bars, and the Research points number no longer recounts every time you return to Home.",
      "My Pokémon has a Bag shortcut next to Eggs.",
      "New Background color dropdown in Settings > Appearance with 16 labeled colors.",
      "Safari Zone is richer: 15 steps and 12 balls, hidden finds, a travel cost between areas, rustling grass and a Warden reward.",
      "Friend battles no longer pay tickets, EXP or items.",
      "Update messages show just the version, and notification wording says Pokemon Rivals.",
    ],
  },
  {
    version: "0.1.17",
    items: [
      "Background color: pick from 18 labeled colors in Settings > Appearance. The Color theme still controls buttons and highlights.",
      "My Pokémon has a Bag shortcut in the header, next to Eggs.",
      "Friend battles are just for fun now: they no longer pay tickets, EXP or items, and the reward note on the Battles tab is gone.",
      "The Appearance changes from 0.1.16 other than the background colors (section colors, type tints, card contrast, button colors) have been removed.",
    ],
  },
  {
    version: "0.1.16",
    items: [
      "New Colors options in Settings > Appearance: pick a background color and a button color separately, set card contrast (Standard, Strong or Bold), and turn on section colors and Pokémon type tints. \"Restore the previous look\" puts everything back.",
      "Safari Zone is richer: 15 steps and 12 Safari Balls. Walks can turn up hidden items or nothing, going to another area costs an extra step, rustling grass favours rare Pokémon, and the Warden rewards what you catch.",
      "Battle Requests, incoming battles and ready quests now stand out with a tinted fill and a colored edge.",
    ],
  },
  {
    version: "0.1.15",
    items: [
      "Update messages now show just the version, with no build number.",
      "Fixed a flash the first time you open the Battles tab after launching the app.",
      "A friend's trainer card now opens as a clean popup instead of being squashed inside the Friends card.",
      "Claimed Professor Oak requests now disappear from the list.",
      "Notification wording tidied: it now says \"Pokemon Rivals\", and battle requests no longer say \"Level 50\".",
    ],
  },
  {
    version: "0.1.14",
    items: [
      "Friends list is now at the top of the Friends card. Tap a friend's picture or name to open their trainer card (level, badges, Pokémon owned, your record) and remove them if you like.",
      "Each trainer's chosen picture now shows on the friends list, battle requests and Home.",
      "Friend battles now say \"Battle\" everywhere instead of \"Challenge\".",
    ],
  },
  {
    version: "0.1.13",
    items: [
      "Home has a new Battle Requests card at the very top when a friend wants to battle you, with Battle and Decline buttons.",
      "Your record against each friend is shown under their name in words, like \"1 win, 2 losses\".",
      "The Battles tab is tidier: Add a friend and Battle with a code fold away until you need them, and there is one rules switch.",
      "Research: newly unlocked projects get the green dot, and Oak's requests now sit above the research projects since they are timed.",
      "The test notification button now shows the time it was sent.",
    ],
  },
  {
    version: "0.1.12",
    items: [
      "Battles start faster: the screen wipe now begins the moment you tap while the battle is prepared behind it, and both Pokémon's pictures are loaded during the wipe.",
      "The Home heading is now the time-of-day greeting (Good morning, afternoon, evening or night) instead of \"Trainer overview\".",
      "New app versions now show up much sooner: Rivals checks when you open it, every 10 minutes while it is open, and right away when a new-version notification arrives.",
      "New switch in Settings > Notifications: New app versions. When a new build is published you get a notification, and tapping it shows the update. There is also a Send a test notification button to check that push works.",
    ],
  },
  {
    version: "0.1.11",
    items: [
      "Goals reward pills: the egg and incubator pictures are smaller and fit fully inside their pills instead of being cut off.",
      "Better egg odds is shown as just \"Better egg odds\" in Goals, Oak's lab and claim popups, without a level number.",
      "Reward pills for egg odds and incubator upgrades are gold, so they stand out from the grey ones.",
    ],
  },
  {
    version: "0.1.10",
    items: [
      "The green dot on Home's Journal and Goals cards is now one consistent style (same size, colour, glow and position beside the arrow), and \"N ready\" on Goals sits neatly at the right edge.",
      "Goals: the New badge no longer touches the quest title, reward pictures stay inside their pills, and the better-egg-odds and incubator reward pills are gold instead of grey.",
      "Better egg odds now counts from level 1 as the base, so the first upgrade reads level 2.",
    ],
  },
  {
    version: "0.1.09",
    items: [
      "New update prompt: when a newer build is available, Rivals shows Update available with the release notes, View Update (opens the install page in Safari) and Later. There is also Settings > Help > Check for Updates. It works without signing in, never blocks the app, and updates are optional.",
      "Friends can now install and update Rivals straight from Safari on their iPhone, using the install page the owner shares.",
    ],
  },
  {
    version: "0.1.08",
    items: [
      "This build is signed with the project's own Pokemon Rivals Ad Hoc profile, with push notifications enabled. No gameplay changes from 0.1.07.",
    ],
  },
  {
    version: "0.1.07",
    items: [
      "Friend requests, accepted requests and battle challenges can now reach you as real iPhone notifications, even when the app is closed. Turn on Settings > Notifications > App Notifications; there's a new \"Friend requests & challenges\" switch. (The game server needs push set up for this.)",
      "Friend and challenge notices in the game now show your trainer portrait instead of the stars icon.",
      "New Safari Zone run: one ticket buys 12 searches and 10 Safari Balls. Pick an area, search, then Throw Ball, Bait, Rock or Leave, and read the Pokémon's mood. You get a field report at the end.",
      "In-game notifications redesigned: quick confirmations are a small pill that disappears fast, and real events (level-ups, objectives, friend requests) are a compact card that opens what it is about.",
      "Going back from a location to the Kanto list now returns to where you were scrolled.",
      "Home greeting no longer repeats your name. The move info button and popup are cleaner, and Held Item shows just the item name.",
      "The Battles tab is tidier: each friend fits on one line, your name card is slimmer, and there is one compact rules picker in Create a challenge.",
      "App notifications that never appeared because iOS permission was not yet granted now retry once you allow them.",
    ],
  },
  {
    version: "0.1.06",
    items: [
      "The Getting Started card has less text, and its steps (Explore, Catch a Pokémon, ...) now line up: the checkmark and the circle sit the same distance from their labels.",
      "The Moves and Held Item labels on the Pokémon page are centered.",
    ],
  },
  {
    version: "0.1.05",
    items: [
      "The Up Next card has much less empty space. The Welcome card is shorter, with its first steps in a tidy 2×2 grid.",
      "The Moves and Held Item buttons on the Pokémon page have their arrows back and still fit.",
    ],
  },
  {
    version: "0.1.04",
    items: [
      "The Up Next card on Home is now a guide. New trainers see a Welcome card with first steps instead of Brock. After that it shows what's relevant to you: a Gym leader when you're ready or close, tickets about to be wasted, new places, and more. It learns from what you tap and dismiss (tap the × for Not now).",
      "Pokémon stats now highlight their Nature like the games: the raised stat is red with an up arrow, the lowered stat is blue with a down arrow. It shows on the Pokémon page, catch summary and level-up cards.",
      "Trainer names can now repeat. If your name is taken, a number is added (like Ash#4821). Add friends by their full name; your own name is shown in the Friends panel with a Copy button.",
      "In the welcome tour you can go Back and change your starter Pokémon any time before the tour finishes.",
      "The Moves and Held Item buttons on the Pokémon page fit, so Held Item is no longer cut off.",
      "Removed the Friends & battles sub header. If the game server doesn't support a feature yet, the app now says so instead of \"unable to connect\".",
    ],
  },
  {
    version: "0.1.03",
    items: [
      "Friends: add players by trainer name, answer requests, and challenge a friend with one tap. A friend's challenge appears in their Battles tab with a Battle button. Friends show Online or when they were last active.",
      "You get a banner (and a dot on the Battles tab) when a friend request or challenge arrives while the app is open. There's a new switch for it in Settings > Notifications.",
      "Win/loss record against each friend, plus your overall friend-battle record.",
      "While waiting on a friend's move, the battle says \"Waiting for [trainer]…\". After a win with no rewards, the Next button is no longer far below the battle screen.",
      "New accounts no longer have Bulbasaur in the Pokédex unless you actually pick it as your starter.",
      "Practice battle is removed from the Battles tab.",
      "Guest is now hidden with Simulated: tap the version label on the sign-in screen five times to show both.",
    ],
  },
  {
    version: "0.1.02",
    items: [
      "The sign-in screen no longer has an empty strip at the bottom, and New trainer / Sign in / Guest stay put when you switch between them. The per-mode descriptions are gone.",
      "The verification code box has a Paste code button and the regular keyboard, so pasting your code from the email is easy.",
      "Signing in with email shows a clear message if the game server hasn't been updated to support it yet.",
    ],
  },
  {
    version: "0.1.01",
    items: [
      "New Delete account option in Settings for online accounts. It asks for your password, then erases your trainer from the server so you can sign up again with the same email.",
      "Creating an account always starts a fresh trainer. Nothing from a guest or simulated game carries over.",
      "Sign in now uses your email address. Sign-up asks for Trainer name, then Email, then Password. You can paste the verification code.",
      "Skipping the welcome tour now still makes you choose your starter Pokémon and name your rival before you play.",
      "A nicer sign-in screen (field icons, Show/Hide password, sign-up progress) and welcome tour (progress bar, glow, glassier cards).",
    ],
  },
  {
    version: "0.1.00",
    items: [
      "Sign-up now confirms your email: enter your details, then the 6-digit code we email you. Codes last 10 minutes and a new one can be requested after 60 seconds.",
      "New \"Forgot your password?\" on the sign-in screen: get a code by email, then choose a new password.",
      "\"Restore from a backup\" is now only in Settings, not on the sign-in screen.",
    ],
  },
  {
    version: "0.0.84",
    items: [
      "The app now connects to the Rivals server automatically, so you don't need to type an address.",
      "Settings > Online now only shows whether you're connected to the server (with a Check again button). The option to enter a different server address is gone for now.",
    ],
  },
  {
    version: "0.0.83",
    items: [
      "You now stay signed in. The app keeps your sign-in on the device until you sign out, and remembers your trainer name on the sign-in screen (never your password).",
      "The Up Next card on Home is cleaner: it no longer lists the unlocks and rewards.",
      "Opening a goal from the Home card scrolls it fully into view instead of cutting off the top.",
      "Expeditions, Pokémon and Pokédex remember the page you were on when you switch tabs and come back. Tapping the tab you're already on goes back to its main screen.",
    ],
  },
  {
    version: "0.0.82",
    items: [
      "Creating an online trainer now asks for an email address, one account per email.",
    ],
  },
  {
    version: "0.0.81",
    items: [
      "New Settings > Online page: enter your game server's address, test the connection, and see its status. Online accounts and friend battles now work once a server is set.",
      "The app checks that its version matches the server's, and shows a clear message when the server can't be reached.",
      "Friend battle rooms are checked less often (every 2 seconds only inside a battle room, never in the background), to save data and battery.",
    ],
  },
  {
    version: "0.0.80",
    items: [
      "The Moves popup is clearer: the Pokémon's picture and name, a Known moves box, then Available moves. Pick a move to learn (green) and the move to forget (red), then tap Learn and confirm.",
      "Every move has an info button with its type, power, accuracy, PP and a description. Egg moves are marked with a little egg.",
      "Egg hatching: no more swaying. The egg jerks and cracks like the games, and the reveal changes with rarity, up to a golden show for legendary eggs. Egg moves show as pills.",
      "The Moves and Held Item buttons on the Pokémon screen just say Moves and Held Item.",
    ],
  },
  {
    version: "0.0.79",
    items: [
      "The Pokémon detail screen has a Moves button next to Held item. The move manager now works like the level-up screen: tap a move to learn, then tap the move to forget. The Manage moves button at the bottom is gone.",
      "An egg placed in the second or third incubator stays there instead of jumping to the first.",
      "Egg hatching follows the game: the egg rocks and cracks a few times, flashes, and the Pokémon appears. You can skip it.",
      "The Home card is now Up Next, and tapping it opens that Gym, the League or the Pokédex. Tapping a goal on the Goals card opens that goal.",
      "Oak's Lab Next up card no longer swaps between two projects while you fund them.",
    ],
  },
  {
    version: "0.0.78",
    items: [
      "The level cap card on Home is now a Next card. It shows your next main goal, starting with the next Gym leader: what you still need, what you win, and your level cap. After the Gyms it points to the Elite Four, then the Pokédex.",
      "Quest, chain and goal pictures suit what they are about: Gym Road shows Brock, Trainer Rank shows your own trainer, Catch report shows a Poké Ball, and so on. Everyday quests rotate through a small list of pictures.",
      "Sprites in the quest and goal tiles are fitted so none touch the edge.",
    ],
  },
  {
    version: "0.0.77",
    items: [
      "On the Home party card, each Pokémon has an HP ring around it (green, yellow or red). A fainted Pokémon's whole circle turns red.",
      "Claiming one of Oak's requests shows a reward popup, and claim popups now list eggs, better egg odds and incubator upgrades.",
      "The Goals page shows your milestones, and the Goals card on Home shows your two nearest chains with progress bars.",
      "Quest and goal pictures are a little larger.",
      "A swipe from the left edge in the Supply Exchange goes back to Oak's Lab.",
      "Simulated accounts: the test tools can now faint a Pokémon.",
    ],
  },
  {
    version: "0.0.76",
    items: [
      "Oak's Lab is simpler: a Next up card, then requests, then projects in three tracks with the locked ones folded away. What a project needs is shown as chips.",
      "New Goals page (a card on Home) with your chains and milestones. The Journal now has Daily, Weekly and Legendary.",
      "Quest cards are easier to read: reward chips with pictures, a thicker progress bar, and no \"In progress\" note. Quest pictures were updated too.",
      "Your first incubator upgrade is the Magma Armor incubator, and the top one is the Flame Body incubator: on fire, and twice as fast.",
      "Swipe egg popups down to dismiss them.",
      "Simulated accounts get Test tools in Settings, and buttons to finish Oak requests and chain steps.",
    ],
  },
  {
    version: "0.0.75",
    items: [
      "Boxes are 6 by 4 and every box tile is the same size, empty or not, so tiles no longer change size when a Pokémon is added. You start with 30 boxes.",
      "The egg button in the page header has some room around it, so it is no longer clipped when you scroll.",
    ],
  },
  {
    version: "0.0.74",
    items: [
      "The Collection box and the Day Care picker follow your app theme instead of staying green.",
    ],
  },
  {
    version: "0.0.73",
    items: [
      "The Day Care is back. Oak unlocks it (and a second pair later). Leave Pokémon there to train, and a male and a female of one species, or a Ditto with anything else, can leave an egg. Open it with the Day Care button on the Eggs page, or Send to Day Care on a Pokémon.",
      "Choosing a Day Care Pokémon uses a Collection-style page with your party and boxes. The Collection box has a new look to match.",
      "Eggs no longer come from a pair in your party. There is a new notification when the Day Care has an egg, and the 2-a-day limit on notifications is gone.",
      "Oak has two long egg quests in the Journal: Egg Study (better egg odds) and Incubator Trials (Silver, then Gold incubators that hatch eggs faster).",
      "Waiting eggs are small cards, three to a row, with Incubate and Sell in a popup. Drag eggs to reorder them or swap them with incubators.",
      "Fainted Pokémon show Revived in N min, then Fully healed in N min. In the Bag, the Pokémon picker appears under the item.",
    ],
  },
  {
    version: "0.0.72",
    items: [
      "Waiting eggs are small cards, three to a row. Tap one to Incubate or Sell it; the popups close with the X in the corner.",
      "Drag eggs to reorder them, drop one on an incubator to put it in or swap it, or drag an incubator egg onto a waiting egg to swap.",
      "Dragging an egg no longer swipes back.",
    ],
  },
  {
    version: "0.0.71",
    items: [
      "The yellow light on each incubator is now a progress bar that fills as the egg hatches.",
      "Waiting eggs sit a little lower in their cards, and the Breeding text is gone from the Eggs page.",
      "A fainted Pokémon shows 0 HP and \"Revived in N min\", then \"Fully healed in N min\", counting down on screen.",
      "In the Bag, the Pokémon picker for an item appears right under that item.",
    ],
  },
  {
    version: "0.0.70",
    items: [
      "Waiting eggs show how far along they are (for example 25% hatched) instead of a source tag.",
      "The egg picture sits level with the text on each waiting card.",
    ],
  },
  {
    version: "0.0.69",
    items: [
      "Eggs are named by rarity only (Common, Uncommon, Rare, Legendary), and the egg pictures in the waiting list fit their cards.",
      "Tapping Incubate when every incubator is full asks which egg to swap it with.",
    ],
  },
  {
    version: "0.0.68",
    items: [
      "Sell buttons for eggs are red, including the confirm button.",
      "In the incubator popup, Swap egg is now Swap and Take out is now Remove.",
      "The egg in the incubator and sell popups is smaller so it no longer touches the text.",
    ],
  },
  {
    version: "0.0.67",
    items: [
      "Eggs now float inside their incubators with a soft sway, and a new egg drops into place.",
      "Tapping an incubator opens a popup. An empty one lists your waiting eggs and one tap puts an egg in. A full one has Swap egg, Take out and Sell.",
      "Waiting eggs are shorter rows with Incubate and Sell side by side.",
    ],
  },
  {
    version: "0.0.66",
    items: [
      "The Eggs page has glass incubators: a dome on a warm pad for each slot, empty when free and holding the egg when in use.",
      "Tap an incubator to see the egg's progress, swap it for another egg, take it out or sell it. Tap an empty one to choose an egg to incubate.",
      "Eggs waiting are shown as simple rows with Incubate and Sell.",
    ],
  },
  {
    version: "0.0.65",
    items: [
      "Eggs no longer show how long they take to hatch or how much time is left. You still see the progress bar.",
      "Selling an egg asks you to confirm first, then tells you how many research points Professor Oak paid.",
      "The Eggs page shows an incubator for each slot: empty when free, with the egg inside when in use.",
      "Egg colours: only the spots change with rarity. Legendary eggs keep their glow. The egg is centred in its circle.",
      "Tapping a Finish your battle first notice takes you back to that battle.",
    ],
  },
  {
    version: "0.0.64",
    items: [
      "When all your Pokémon faint, the battle says your trainer name blacked out.",
      "Fixed a Pokémon coming back almost at once after fainting a second time. A fainted Pokémon now stays at 0 HP for 30 minutes, then heals over 30 more.",
      "Party HP bars are green, yellow or red, like in battle.",
      "Battle speed is now 0.5x, 1x, 2x or 3x.",
      "Eggs have a taller, more egg-like shape.",
    ],
  },
  {
    version: "0.0.63",
    items: [
      "Every move a Kanto Pokémon can learn now has its own battle animation, built from the Emerald game's own scripts (326 moves), with the original backgrounds for Psychic, Ghost, Dark, Thunder, Ice and more.",
      "Multi-hit moves play their animation once for each hit. Fly, Dig, Dive and Bounce hide the user until the attack lands.",
      "New Battle speed setting (Settings > Battle Settings): 1x, 1.5x, 2x or 3x for animations and pauses in battle.",
      "Eggs use the Emerald egg sprite, tinted by rarity, with crack frames as they near hatching. How eggs work shows once, then lives in Settings.",
      "Choose your trainer picture (Brendan, Red or Leaf) in the Trainer ID popup; it shows in the header, battles and the Pokédex.",
      "Oak's requests and projects have clearer labels (Progress, Reward, Time left, Funded, Needs).",
      "Home header rings back on one row, the Research card always opens Oak's Lab, the Kanto list filters line up, and the location page has a compact Levels / Explore / Idle row.",
      "Back swipe preview refreshes properly, and the Up next carousel no longer starts a back swipe.",
      "Status moves with no effect of their own no longer flash a blue ring, and battle text sizes are back to normal.",
    ],
  },
  {
    version: "0.0.62",
    items: [
      "The egg circle moved from the Home header to the top of My Pokémon, so the Home header no longer overlaps on smaller iPhones. The Eggs page has a clearer empty state and a How eggs work section.",
      "Welcome screen: on iPhone it now goes straight to Play as guest and Restore from a backup.",
      "If something goes wrong, you now see a Reload screen instead of a blank one. Your save is not touched.",
      "Trainer ID popup: a Settings button next to Close, and all eight badges on one row.",
      "Battles: the catch message names the Pokémon, the HP box shows the new max HP after a level-up, and stats that did not grow no longer show a 0.",
      "Popups for catches and rewards have a Done button at the bottom.",
      "Professor Oak no longer asks for Pokémon above your level cap or in places you cannot reach yet. A request you already have stays until it ends or you skip it.",
      "Up next no longer suggests places still locked by Trainer level.",
      "Journal: unfinished goals say In progress, and Claim All only shows when something is ready.",
      "Supply Exchange: a Buy button you cannot use is easier to read.",
      "Location pages: Explore is the main button, and a place with one encounter method shows it as plain text.",
      "Fixes for small iPhones: the Kanto badge strip, the welcome tour's badges and buttons, and small text across the main screens.",
      "Notices no longer cover the Back button on inner pages.",
    ],
  },
  {
    version: "0.0.61",
    items: [
      "iPhone notifications: turn on App Notifications in Settings to be told when an idle expedition finishes, new daily goals are ready (and on Mondays the new week), an egg is ready to hatch, tickets are full, a trainer is ready for a rematch, or you have been away 3 days. Each kind has its own switch, quiet hours (10 PM to 8 AM by default) and at most 2 a day. Tapping one opens the right screen.",
      "Eggs: a new egg circle in the top right of the header shows the egg closest to hatching and livens up as it gets close. Tap it to open the Eggs page. Eggs hatch with real time in an incubator plus your wins (every catch or defeat, idle too), so you can wait, grind or mix.",
      "Four egg rarities: Common, Uncommon, Rare and Legendary (the rarer, the longer they take). Better eggs hatch Pokémon with better stats, egg moves and a bigger shiny chance.",
      "Get eggs from breeding (a male and a female of one species, or a Ditto, in your team), idle expeditions (4% to 6%), Gym badges, the Champion, quests and Oak requests. Two new Oak projects add incubators. You can sell eggs to Professor Oak for research, but never buy them.",
    ],
  },
  {
    version: "0.0.60",
    items: [
      "Daily and weekly goals: each shows 4 goals drawn from a bigger pool (water, grass, bug and flying catches, Normal-type defeats, idle catches, collector and terrain goals and more). The set is picked by date, stays the same all day and avoids repeating yesterday's.",
      "Professor Oak's requests: two small asks at a time in Oak's Lab (sightings, Dex gaps, type, level, rarity, habitat and evolution), each open 3 days, with one free skip a day. They pay research and sometimes a rare item.",
      "Three new Journal chains: Away Team (idle expeditions), Trainer Circuit (trainer wins) and Shiny Hunter (shinies).",
      "Quest tuning: count goals grow with your level, rewards grow with level, Poké Balls become Great Balls from Lv. 30 and Rare Candy joins bigger goals from Lv. 40.",
      "Harder quests, chains, Oak requests, Gym badges, the Champion and finished Oak projects now pay Ultra Balls, Expedition tickets and other rare items. Ultra Balls arrive as Great Balls until Oak's Ultra Ball research is done.",
      "Anything that does not fit (tickets over 10, stacks over 99) is paid back as research points at its Supply Exchange price.",
      "Master Ball: never fails to catch a wild Pokémon. Only the rarest rewards give one: becoming Champion, finishing Field Notes, Trainer Rank or Shiny Hunter, Oak's Champion's gear project, or 30,000 research once a week.",
      "Oak's project cards show their completion bonus.",
    ],
  },
  {
    version: "0.0.59",
    items: [
      "Gym trainers: each Gym now has its trainers (Pewter 1, Cerulean 2, Vermilion 3, Celadon 4, Fuchsia 5, Saffron 5, Cinnabar 6, Viridian 6). Beat them in order, once, before the leader unlocks. Your Pokémon keep the HP and PP each fight leaves them.",
      "Elite Four run: the Pokémon League has a League run. It costs 1 ticket every attempt, gives one full heal, then the Elite Four and the Champion are fought back to back with HP and PP carried through and no recovery until the run ends. Items work between fights. A loss or leaving ends the run.",
      "Idle expeditions now start from your Pokémon's current HP, PP and status, and nobody in the party recovers while one is out. Tapping Done on the summary fully heals your party (right after a battle if you are in one).",
      "Legendary permit research now needs Gym badges (Articuno and Zapdos 6; Moltres, Mewtwo and Mew 8), shown as an objective in the Journal.",
    ],
  },
  {
    version: "0.0.58",
    items: [
      "Learning a move: the new move shows as a card and you tap one of your current moves to forget it, instead of using a dropdown. The buttons are evenly spaced.",
      "Locations: places you have not explored say Not explored yet, and each chapter explains what explored means. A Gym counts as explored once you earn its badge, and the Pokémon League once you beat the Champion.",
      "Locations: the pin button moved onto the location page, at the top right of the scenery.",
      "Locations: Expeditions now lines up under the Kanto or location title.",
      "Locations: Wild levels is now Encounter Levels, and Entry reads Explore: Free and Idle: 1 Ticket.",
    ],
  },
  {
    version: "0.0.57",
    items: [
      "Locations: the pin button is now a star (gold when pinned), and a pinned location is the first card in Up next.",
      "Up next now shows pinned places, places you have not visited and places with the most to catch or beat; recent places are gone from it.",
      "Locations: the Show locked button is gone. The note at the bottom of the list shows or hides locked locations, and a chapter that is fully locked shows a lock.",
      "Locations: New Pokémon here is now a Poké Ball button that highlights when it is on, and the sort options no longer start with “Sort:”.",
    ],
  },
  {
    version: "0.0.56",
    items: [
      "Ocean is now the default colour theme. If you already picked a theme, it stays.",
      "The opening loading screen now matches your colour theme.",
      "Locations: the Caught count was always 0; it now counts the Pokémon you have caught there.",
      "Locations: the Caught and trainers-left labels no longer run together.",
    ],
  },
  {
    version: "0.0.55",
    items: [
      "Locations: the Kanto page is now grouped into chapters by Gym progress (your current chapter open, earlier ones collapsed), with locked places hidden behind a Show locked switch.",
      "An Up next strip at the top shows new, pinned and recently visited locations; star a location to pin it.",
      "Each location shows how many of its Pokémon you have caught and how many trainers are left. New Pokémon here filters to places with Pokémon you have not caught, and you can sort by game order, recently visited or most to do.",
      "Status conditions (burn, paralysis, poison, sleep, freeze) now carry into the next battle and clear after 15 minutes; Full Heal cures them from the Bag.",
      "The Bag's Sort by dropdown now comes before Show.",
    ],
  },
  {
    version: "0.0.54",
    items: [
      "Lasting HP and PP: after a battle your Pokémon keep the HP and PP they have left, and recover to full over 30 minutes. A fainted Pokémon stays down for 30 minutes, then revives and heals over 30 more. Wild and trainer battles start from what you have left.",
      "Your Pokémon list shows live HP and how long until a Pokémon is fully recovered (or back up).",
      "The Bag has a Healing category. Potions, Super and Hyper Potions and the new drinks (Fresh Water, Soda Pop, Lemonade, Moomoo Milk) can be used from the Bag, along with Revive, Ether, Elixir, Max Elixir, Sacred Ash and the Pokémon Center Voucher.",
      "Professor Oak's Lab: a new Pokémon Center partnership project sells Vouchers that fully heal your whole party (up to 2 a day), and Revive, Ether, Elixir and the drinks join the Supply Exchange.",
      "Rare healing items (Max Revive, Max Elixir, Revival Herb, Sacred Ash) are now chain rewards.",
    ],
  },
  {
    version: "0.0.53",
    items: [
      "Shiny catches now burst twinkling stars instead of confetti.",
      "The battle result card no longer scrolls sideways; it only scrolls up and down.",
    ],
  },
  {
    version: "0.0.52",
    items: [
      "After a battle, rewards, EXP and level-ups now share one result card. Only the Pokémon that ended the battle shows its EXP; the rest are covered by “Your Pokémon gained EXP!”. A Pokémon that levels up gets a row with all six stats, anything it learned, and the keep-or-replace question if it already knows four moves. Prefer the old two screens? Turn off Single result card in Settings, Battle Settings.",
      "A sleeping Pokémon that tries to move now says it is fast asleep (plus fell asleep, woke up, paralyzed, frozen, flinch and recharge).",
      "Fixed the glitch where a trainer's next Pokémon showed up in the HUD before it was sent out.",
      "Battle text no longer runs several notices together; it just says what a Pokémon learned.",
      "Research complete, milestone and research objective notices wait until the battle is over instead of interrupting it.",
      "Confetti is only for catches, shinies, evolutions, badges and the welcome tour.",
      "Going back from the Supply Exchange returns to Professor Oak's Lab.",
      "Bag: a filter dropdown (default All) and a Sort by Type or Name.",
      "Learned moves read “<Pokémon> learned <Move>!”, and a Pokémon with four moves is asked whether to replace one.",
      "Manage moves no longer has the move-to-party button.",
    ],
  },
  {
    version: "0.0.51",
    items: [
      "Tap any item to see what it does: Supply Exchange, Bag, rewards, finds and more now open an item description.",
      "Shiny Charm: doubles your shiny odds, in active play and on idle expeditions. Earn it by finishing the Field Notes chain (complete the Kanto Pokédex). It lives in a new Charm tab in the Bag.",
      "Journal: Claim All replaces the Completed button and claims every ready daily, weekly and chain reward at once.",
      "Journal tab counts now sit on the corner of each tab so four tabs no longer crowd them.",
      "The green New badge is just the word NEW.",
    ],
  },
  {
    version: "0.0.50",
    items: [
      "Professor Oak's Lab: six new follow-up research projects open as you level up, earn Gym badges and reach milestones, unlocking 21 new Supply Exchange items (Hyper Potion, X Defend, X Speed, type-boosting held items, Shell Bell, Scope Lens, Quick Claw, Focus Band and Choice Band) and higher daily ticket and ball limits.",
      "Milestones: seven milestones (first badge, 10 locations, 50 Pokédex entries, a Lv. 50 Pokémon, a shiny, a legendary, all 8 badges) with a popup when you reach one.",
      "Journal: a new Chains tab (Field Notes, Trailblazer, Gym Road, Trainer Rank) where each step opens after the last, plus extra daily and weekly goals that open and grow as your Trainer level rises.",
      "New quests, chains and research projects show a green “New” badge, with a dot on the Home Research and Journal cards.",
      "Legendaries: only one of each can be caught, they use their cartridge levels (Mew is Lv. 30), and Mewtwo's investigation counts Pokédex entries.",
      "Idle expedition summary: a new “Trainers fought” card shows the trainer you faced, the result, rewards and their Pokémon.",
      "Popups no longer swipe away when you touch a scrolling area.",
      "Settings: you can now reset a guest account as well as a simulated one.",
      "The opening animation uses your Appearance, Color theme and tint.",
      "Pressing and holding no longer highlights the interface like text.",
    ],
  },
  {
    version: "0.0.49",
    items: [
      "Swiping back: the page now slides fully off the screen at speed instead of crawling and popping away at the right edge.",
    ],
  },
  {
    version: "0.0.48",
    items: [
      "Swiping back: fixed the flash at the end of the swipe. The screen you swipe back to now stays in place, tab bar included, until the real screen is ready.",
    ],
  },
  {
    version: "0.0.47",
    items: [
      "Swiping back: fixed a one-frame blank flash of the list you swipe back to.",
    ],
  },
  {
    version: "0.0.46",
    items: [
      "Swiping back no longer flashes at the end: the screen underneath stays steady until the real screen has finished painting.",
    ],
  },
  {
    version: "0.0.45",
    items: [
      "Supply Exchange: “Exchange limit reached” and similar notes now line up under the points cost.",
    ],
  },
  {
    version: "0.0.44",
    items: [
      "Supply Exchange: tapping Buy opens a confirmation screen showing the cost and your research points before and after.",
      "A line now separates Expedition Ticket and Rare Candy from the other Supply Exchange items.",
      "The Dynamic Island Pokémon toggle's Charmander sits in a green tile like the other toggles.",
      "Battle Settings description is shorter, and Liquid Glass moved above App icons in Appearance.",
      "The “A wild Pokémon is waiting!” card is back to its original size, with a slightly larger sprite.",
    ],
  },
  {
    version: "0.0.43",
    items: [
      "Welcome tour: screens fill the page, every new game picks its partner and names its rival there, and Next plays any example you skipped.",
      "The tour's set-up step now includes the Battle Border style and colour.",
      "Nine new Battle Border styles, with a live preview.",
      "Supply Exchange: “Expedition Ticket” with new art, shown first with Rare Candy.",
      "Settings: the sound, battle audio and Dynamic Island cards match the other rows, and the Dynamic Island icon is Charmander.",
      "Battle Controls dropdowns are all the same width and line up.",
      "Sounds, battle audio and Dynamic Island toggles were removed from the Appearance and Battle Settings pages.",
      "Log out is solid red in the confirmation popup.",
      "The “A wild Pokémon is waiting!” card has a larger sprite.",
      "The party-rearrange notice uses the battle icon.",
      "Reward values (research points, trainer EXP) line up.",
    ],
  },
  {
    version: "0.0.42",
    items: [
      "New Welcome tour: pick your partner, play with catching, badges, expeditions and the Journal, and set up themes, sounds and haptics.",
      "Settings has a new look with a profile card, quick switches and grouped sections, plus a What's New page.",
      "Log out is red and asks you to confirm.",
      "A green dot flags the Research card when the Supply Exchange has new items.",
      "“A wild Pokémon is waiting!” now has an exclamation point.",
      "The What's Changed popup shows right away on a new build, and the check marks in round badges are easier to read.",
      "Trying to rearrange your party during a battle shows a short notice.",
      "The trainer's Poké Ball throw is reworked toward the cartridge.",
      "Battle rewards: the scrollbar no longer overlaps the card, research uses the flask icon, and the “+” sits against the number.",
      "Back swipes are more reliable and no longer reveal the wrong screen after a quick tap.",
    ],
  },
  {
    version: "0.0.41",
    items: [
      "Your trainer is in the arena from the start of a battle.",
      "The Poké Ball is thrown from the trainer's hand when the arm swings, then the trainer steps away.",
    ],
  },
  {
    version: "0.0.40",
    items: [
      "Popups hold the page still: the screen behind them no longer scrolls.",
      "Swipe a popup away in any direction to dismiss it, in addition to the X, Done and tapping outside.",
      "Supply Exchange popups are simpler: “+1 Water Stone” with a green check.",
    ],
  },
  {
    version: "0.0.39",
    items: [
      "Expedition History: a new button at the bottom of Expeditions lists your past idle expeditions.",
      "The “Last idle expedition” card on Home goes away once you've reviewed it.",
      "Locked region cards and locations no longer flash bright and then dim when the page loads.",
    ],
  },
  {
    version: "0.38",
    items: [
      "With an encounter or battle in progress, the Battle tab opens that battle.",
      "The encounter popup shows the opponent's sprite, with Resume on the left and Run on the right.",
      "The Badges card no longer touches the in-progress encounter banner.",
    ],
  },
  {
    version: "0.37",
    items: [
      "Starting an Explore or Idle with a wild encounter in progress opens a Resume / Run popup.",
      "Using items, claiming rewards, buying at the lab or changing your party during a battle opens the same popup instead of showing a warning.",
      "The “A wild Pokémon is waiting” Resume / Run banner now shows on every Expeditions screen.",
    ],
  },
  {
    version: "0.36",
    items: [
      "The Resume button is back beside your name on Home, right-aligned.",
      "Header: the trainer name, Daily/Weekly labels and ticket timer are aligned and the same size; the rings and ticket pill are larger.",
    ],
  },
  {
    version: "0.35",
    items: [
      "Home: the Daily and Weekly rings moved into the header, between the logo and the ticket count.",
      "Fixed pages replaying their entrance animation shortly after swiping back.",
    ],
  },
  {
    version: "0.34",
    items: [
      "Swiping back to Home no longer glitches: the top bar shows during the swipe and Home doesn't replay its entrance animation afterwards.",
    ],
  },
  {
    version: "0.33",
    items: [
      "The Daily ring opens the Journal's Daily tab and the Weekly ring opens its Weekly tab.",
      "Customize Home: dragging a card no longer scrolls the page; drag near the top or bottom edge to scroll.",
    ],
  },
  {
    version: "0.32",
    items: [
      "Home: separate Daily and Weekly rings that fill as you finish quests.",
      "Customize Home: hold and drag cards to reorder them, like the Pokémon tab.",
      "The battle shutter is now a real transition: it closes over your screen, then opens onto the battle.",
      "Fixed error messages failing to appear.",
    ],
  },
  {
    version: "0.31",
    items: [
      "Home: a daily quest ring beside your name opens the Journal.",
      "Home: a Level cap strip shows your cap, your highest level and what raises it.",
      "Home: a Ready card appears when expedition results or quest rewards are waiting.",
      "Press and hold your trainer sprite on Home to move or hide cards.",
      "The battle shutter entrance is back and plays reliably.",
      "The “already caught” Poké Ball now sits at the start of the HP row.",
      "Logout and Reset simulated account moved from Trainer ID to Settings.",
    ],
  },
  {
    version: "0.30",
    items: [
      "Springy overscroll now moves only the content; the page heading row stays put.",
    ],
  },
  {
    version: "0.29",
    items: [
      "Evolutions now appear first, before level-ups, rewards and other popups.",
      "Battle entrance plays once and smoothly (the extra shutter animation is gone).",
      "Wild battles now show the Poké Ball for any species you have caught.",
      "Springy overscroll replaces pull-to-refresh; the Home \"Next up\" card is removed.",
      "Post-battle rewards card fits the space above Next / Return, and only the card scrolls.",
      "Fixed a stray border inside reward popups.",
    ],
  },
  {
    version: "0.28",
    items: [
      "Premium polish: richer haptics, soft interface sounds (switch in Appearance), confetti for rewards, level-ups, catches and badges, count-up numbers, springy popups and a shutter entrance into battles.",
      "Home has a time-of-day greeting, a \"Next up\" suggestion and a breathing lead Pokémon. Pull down to refresh.",
      "New players get a Welcome tour (replay it from Settings).",
      "Buy Expedition Tickets with research at Professor Oak's Lab, or tap the ticket count at the top.",
      "Rare Candy from catches and idle expeditions now lands in your Bag and can be used.",
      "Idle plan: the Don't show again checkbox now keeps a short Start popup with your balls; turn the full plan back on in Settings → Battle.",
      "Idle expedition card on Home shows the Pokémon caught so far.",
      "Wild battles show a Poké Ball by the name of Pokémon you have already caught.",
      "Multiple level-ups after a battle show on one scrolling screen; Next and Return stay pinned at the bottom.",
      "Dynamic Island Pokémon can be turned off in Appearance.",
      "Fixes: rival name Save, Appearance title alignment, Default symbol tint swatch, Trainer EXP icon size, catch ball position, landscape location page and header.",
      "Legendary Journal and Backup text condensed.",
    ],
  },
  {
    version: "0.27",
    items: [
      "What's Changed popup: see what is new after every update.",
      "Caught screen shows Pokémon sprites for EXP gained, plus the trainer portrait for Trainer EXP.",
      "Post-battle Next and Return buttons sit at the bottom while rewards scroll above them.",
      "Active exploring no longer costs tickets. Tickets are for idle expeditions and rematches (2 a day, up to 10).",
      "No more waiting after losing a trainer battle.",
      "Tap your trainer avatar to see your Trainer ID card; press and hold the Battle tab to jump to Settings.",
      "Level caps: Pokémon stop levelling at the strongest Pokémon of the next Gym leader until you earn that badge.",
      "Balls: 10 free Poké Balls each day, 2–5 from trainer wins, and Poké Balls and Great Balls can be bought with research at Oak's Lab.",
    ],
  },
  {
    version: "0.26",
    items: [
      "Name your rival: Settings → Trainer ID.",
      "Level-up and Caught cards share the new rewards card look.",
      "Idle expedition plan has a “Don't show this again” option and shows how many balls you own.",
      "Fixed the rival's next Pokémon appearing low and hidden after a faint.",
    ],
  },
  {
    version: "0.25",
    items: [
      "Gym locations show the leader and badge, e.g. “Brock · Boulder Badge”.",
      "Settings → Trainer ID shows your full badge case.",
    ],
  },
  {
    version: "0.24",
    items: [
      "Gyms and badges: beat the 8 Kanto Gym leaders, then the Elite Four and the Champion.",
      "New locations unlock as you earn badges and are marked “New”.",
    ],
  },
  {
    version: "0.23",
    items: [
      "Trainer portraits on trainer rows, send-outs, rewards and idle trainer results.",
    ],
  },
].map(entry => TOWN_MAPS_ENABLED ? entry : { ...entry, items: entry.items.filter(item => !item.startsWith("Town Maps:")) });
// Versions: alpha 0.0.x, beta 0.x.x, final x.x.x. Old two-part alphas such as
// "0.38" count as 0.0.38.
export const versionParts = (v) => {
  const p = String(v)
    .replace(/[^0-9.]/g, "")
    .split(".")
    .map((n) => parseInt(n, 10) || 0);
  return p.length >= 3 ? p.slice(0, 3) : [0, 0, p[1] || p[0] || 0];
};
export const versionNumber = (v) => {
  const [a, b, c] = versionParts(v);
  return a * 1e12 + b * 1e6 + c;
};
export const releaseLabel = (v) => {
  const [a, b] = versionParts(v);
  return a === 0 && b === 0 ? `Alpha ${v}` : a === 0 ? `Beta ${v}` : `Version ${v}`;
};
