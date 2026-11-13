# Trainer Levels, Pokédex and expedition navigation — November 4, 2026

The preview/source now includes five tabs: Home, Pokémon, Pokédex, Expeditions, Battles. Development IPA build 4 predates this update. A future IPA needs a new explicit user request.

## Trainer progression

Trainer Level is separate from Pokémon levels. It appears with the trainer name beneath RIVALS on Home and below Trainer ID in Settings, with total XP/next threshold. Levels run from 1 to 100. Total XP to reach level L is `50 × (L − 1)² + 250 × (L − 1)`; level 5 requires 1,800 XP, level 100 requires 514,800 XP. This is a first balancing pass and substantially slower than Pokémon growth.

XP sources:
- Each earned research point: 1 Trainer XP (normal wild and quest research awards).
- Claimed daily assignment: 50 Trainer XP; weekly assignment: 250, additional to its research award.
- First caught/evolved Pokédex entry: 100 Trainer XP once per species.
- Each owned Pokémon level gained after this update: 5 Trainer XP. Catching an already-high-level Pokémon does not award its previous levels.
- First successful catch/victory at each Kanto location: 50 Trainer XP once. This rewards exploration without encouraging repeated visits for discovery bonuses.

Spending research never grants Trainer XP by itself. Practice/friend battles do not award research or quest credit; their existing Pokémon XP rewards can still contribute through real Pokémon level-ups. Reopening, save migrations, repeated reward claims and repeated Dex entries cannot award XP again. Existing collections seed their current species into the Dex without retroactive XP. Historical species no longer present in old saves are not fabricated. Trainer/Dex progress persists in the same save as its game rewards; server accounts enforce their own rules, and Guest remains offline.

## Expedition approaches

| Approach | Trainer Level |
| --- | ---: |
| Land / interior | 1 |
| Old Rod | 5 |
| Good Rod | 15 |
| Surf | 20 |
| Super Rod | 30 |

A location's native Approach dropdown includes only its real source encounter methods, with unavailable options showing their required Trainer Level. Gates apply to both active and idle expeditions, including direct API calls; rejected starts do not consume tickets/balls or end an existing idle session. Simulated mode bypasses the gates. An idle session already started before this update can finish normally.

Land includes grass, buildings and caves. Dive and Rock Smash are not in the current Kanto tables; they should be added with appropriate regions/encounter sources later, not invented for these areas. These unlock levels are Rivals progression rules, not original Kanto badge or rod-gift rules.

Regions show original Emerald-rendered Charizard, Typhlosion and Swampert avatars. Each location has a stable distinct Emerald map vignette; it is an interface avatar, not a claim that an Emerald map depicts Kanto. Inside a region/location, upper-left back arrows replace text back buttons. Rightward edge swipes also go back, follow the finger, preserve vertical scrolling, and respect reduced motion. Search/dropdown interactions retain their normal behavior. Region heading filler text is removed; Coming soon remains for Johto/Hoenn. Pools stay hidden.

## Pokédex

A permanent Kanto journal lists all 151 entries in National order, with unknown numbered rows, Seen/Caught counters, search and filters. Wild encounters become Seen, including idle encounters at settlement. Catching or evolving records Caught permanently, including duplicates converted by the existing collection economy. Evolution retains earlier entries, including intermediate idle evolutions.

Seen entries reveal the species and cry; catching reveals the original Emerald category/description, species-standard height/weight and types. The list uses original Emerald sprites and bundled cries. The text import is reproducible through `python3 scripts/import-pokedex.py /path/to/pinned/pokeemerald`; provenance/hashes are in shared/data/pokedex.json. Runtime play makes no external reference requests.

## Battle audio

The app now bundles Emerald wild/trainer battle themes, wild victory music, catch fanfare, ball throw/open, faint, impact and selected elemental move effects. Music loops at source MIDI markers. Cries remain the original 151 PCM samples. The new music/effects are rendered from the pinned original MIDI scores, voicegroups, programmable waves and PCM instruments; this is a source-based rendering, not cycle-accurate cartridge audio or every move's complete sound script.

Audio resumes inside touch/click/key gestures, retries pending cries after unlocking, and stops while hidden/unmounted. Music resumes when returning to the app. Muting is persistent and controls music, effects and cries; Settings now exposes the same control as battle. Victory music waits for queued effects and does not play on defeat. On iOS the audio session uses media playback volume and mixes with other audio; no microphone permission or background audio mode is enabled.

Rebuild audio with a build-only Python environment containing numpy and mido:

    python scripts/render-emerald-audio.py /path/to/pinned/pokeemerald

The manifest public/emerald/audio/battle/manifest.json records source hashes, score loop times and output hashes. Region art regeneration uses `npm run assets:regions -- /path/to/pinned/pokeemerald`. Pokémon art/audio/text remain third-party material with existing notices preserved.
