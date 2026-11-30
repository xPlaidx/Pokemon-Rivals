# Research quests — build 4, November 4, 2026

Open Home → Research → Quests. Daily, Weekly and Legendary share a persistent journal. Registered accounts use server time and authoritative saves; guests use the same rules offline. Simulated saves remain separate.

## Daily and weekly

Daily objectives reset at 00:00 UTC; weekly objectives reset Monday at 00:00 UTC. Claims are explicit, keyed by period and assignment, and cannot be collected twice. Incomplete/unclaimed period objectives expire at reset; permanent investigations and stored permits never reset. Ordinary catch/defeat research rewards remain 10/6, and quest rewards are additional. Research points remain a training currency and are never charged for permits.

Daily objectives alternate between catching 1–2 wild Pokémon, defeating 2–3, and successfully exploring one location. They award 2–3 Poké Balls, 10–15 research and 10 party XP per assignment. Each assignment can be claimed independently.

Weekly assignments: successfully explore eight distinct locations (3 Great Balls, 60 research, 1 ticket), claim four daily assignments (3 Great Balls, 40 research, 50 party XP), and catch Pokémon covering four types (2 Great Balls, 40 research, 30 party XP). Each weekly assignment also awards one breakthrough. Ticket rewards respect the bank cap of ten.


Progress counts only real wild catches/victories, including idle outcomes when settled. Practice, friend battles, failed throws and fleeing do not advance objectives. Multiple successes in the same idle session count as one site expedition for a legendary investigation. Active-clear objectives require active play. New activity counters begin with this update; owned-species collection milestones use the existing collection.

## First legendary permits

- Articuno: discover at Seafoam Islands, collect 15 Water/Ice observations, complete three successful expeditions there and one active clear. Encounter level 50.
- Zapdos: discover at Power Plant; 15 Electric observations, three successful expeditions there and one active clear. Encounter level 50.
- Moltres: discover at Victory Road; 15 Fire observations, three successful expeditions there and one active clear. Encounter level 50.
- Mewtwo: discover at Cerulean Cave; successfully explore 20 distinct locations, own 60 unique species, and collect ten advanced reports from active Lv.40+ wild victories or breakthroughs. Encounter level 70.
- Mew: discover the mystery after successfully exploring five distinct locations. Complete 30 distinct locations, ten caught types, catches of all three birds through research encounters, and 50 mystery notes from wild catches/breakthroughs. Encounter at Pallet Town, level 50. This location/level is a custom Rivals quest finale, not a Gen I random encounter claim.

Each completed first investigation grants one permit. Starting a dedicated active encounter consumes one permit and one expedition ticket. No legendary is added to random/idle pools and capture is not guaranteed; existing Gen III battle and Rivals capture/shiny rules apply. Legendary duplicates are retained for individual IV/nature/shiny hunting rather than converted to candy.

## Retry/repeat permits

After an investigation is finished (no permit is granted), the permit research assignment is two successful expeditions at that legendary's location, five wild-victory observations, and one active clear there. Claiming a permit starts a fresh follow-up assignment; using a saved permit retains fieldwork already earned toward the next one.

Before the first catch, a retry permit becomes claimable 24 hours after the last attempt, once its objectives are complete. After the first catch, at most one additional permit per legendary can be earned per UTC week. Unused permits carry over, capped at two per legendary. Having a stored permit allows another attempt without re-earning it. A failed encounter never deletes an investigation.

## Simulated testing

Simulated mode includes Complete objectives (test) for daily/weekly categories and each legendary. It can bypass waiting/research objectives in the isolated test save; it still uses normal claim/permit/battle flows and respects permit storage capacity. These endpoints are absent on the account backend and unavailable to ordinary Guest mode. Finish 4 hours now remains available for idle testing.

## December 2026 additions

New counters live in `shared/research-extra.js` (`p.quests.extra`: lifetime, today and this week). They start counting with this update.

Daily goals (drawn from the same pool, so four a day): Type sweep (Water, Fire or Grass), Elemental foes, Rare-type foes, Double the types (dual-type catch), Fresh face (a species never caught), Landmark visit, Habitat hop, Seasoned catch (Lv. 30+), Johto/Hoenn/Sinnoh day, Around the clock (Johto and later, morning, day or night by date), Trainer tune-up, Tower run (after the Kanto Champion), Safari day, Training day (vitamins and EV berries).

Weekly goals (targets tripled like the other weekly goals): Type tour, Dual-type week, Pokédex push, Evolution week, Egg week, Gym grind, Tower week, Safari week, Shiny watch (one shiny, not tripled), Night and day, Unseen sightings, Bring a friend (account play only).

Chains (`shared/extra-journal.js`): Type Mastery, Type Scholar (Johto), Battle Study, Tower Record, Battle Points, Safari Collector, Breeding Journal, Nature Collection, Flawless Stats, Pokérus Carrier, Friendship Study, EV Training, Hyper Training, Berry Study, Ball Collector, Held-Item Hunter, Starter Hall, Roamer Tracker (Johto), Move Tutor, Trainer Gauntlet, Friends and Trades.

Oak projects: Oak's orchard (berries), Revival ward (Max Revive, Revival Herb, Max Elixir, Sacred Ash) and Red string research (Destiny Knot, one a week). Rare Candy stays a reward only. Items the Mart now stocks keep their old sell price.

Not built: weather studies. Expeditions have no weather, only move-made weather inside a battle, so there is nothing for a quest to count yet. Ball Collector counts active catches only (idle catches do not record the ball).
