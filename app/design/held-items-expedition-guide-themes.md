# Held items, expedition guides, themes and level notices

Implemented November 4, 2026.

## Held items

Bag retains Battle/Held/Growth categories and removes the bottom equipped-items section. Give on a held item opens a dedicated Collection recipient view covering every owned Pokémon, including boxed members. Current held items are shown; idle-reserved members cannot receive items. Replacement returns the previous item through the existing validated transaction. On Pokémon details, Held item is a button displaying the current item (or Give an item). It opens Bag with that Pokémon selected, a current-item card and Remove action. Give/replacement/removal return to the same details screen. Back/cancel spends nothing. Existing battle and idle ownership restrictions remain authoritative.

## Expeditions

Compact region cards omit generation labels and use enlarged original starter trios composed inside circular avatars. Kanto filtering is a native dropdown aligned to its heading. Locked approaches are omitted, with no Trainer-level requirement text in location pages. A destination with no accessible approach disables active/idle entry. Simulated retains its isolated unlock bypass.

Every destination has a distinct scenery crop from pinned Emerald map/palette sources, replacing route letters, generic gym icons and inventory-symbol placeholders. Hero imagery fills the scene container with no repeated City/town caption. These are terrain/purpose-matched Emerald vignettes, not literal Kanto map layouts. See public/emerald/expedition-scenes.json for every source map, crop and source/output hash; regenerate with npm run assets:scenes. All 77 hashes are distinct. No Gen I artwork or generated game scenery was introduced.

Approved compact guide facts: selected approach wild level range, one-ticket entry, active at-your-pace play, four-hour idle / up to 24 encounters. Encounter species/pool lists remain hidden.

## Level notices

Persistent, identity-separated last-observed snapshots detect Trainer and existing-Pokémon level gains across action responses and reopening. First-ever observation is a baseline; new catches do not fabricate level gains. Trainer notices include newly crossed Old Rod, Good Rod, Surf and Super Rod access and level-gated funded lab projects. Pokémon notices include level-up learnset availability and actual evolution. Unlocks use a larger dismissible popup; ordinary gains use a short small toast. Notifications queue, pause behind battle presentation or modal work, and do not replay after observation. They do not grant rewards or change gameplay progression.

## App Theme

Appearance, Color theme, Symbol tint and App icons use consistent card/button spacing. Tint persists independently of palette and appearance; six tints plus Default affect symbols/highlights with separate accessible light-mode colors. Original sprites/items keep their source pixels. Rivals Crest and Rivals Horizon are original geometric app marks, alongside the five existing icons. Their native assets are registered and bridge-whitelisted; icon selection persists only after native bridge success. Regenerate with scripts/build-app-icons.mjs (which includes build-custom-icons.mjs).

## Oak exchanges

Every exchange defaults to one item, with 44px decrement/increment targets and a compact Exchange button beside the item. Unit research prices preserve the former bundle economics: Potion 10, Super Potion 20, Full Heal 15, Ultra Ball 20; Rare Candy 40, Charcoal/Mystic Water/Miracle Seed 120, Leftovers 300. Quantity is a safe integer from 1 to 99; account and local Guest logic compute total price, capacity including reserved Ultra Balls, milestones and quotas atomically. Rare Candy remains three units per UTC day; Leftovers one unit per UTC week. Client prices/unlocks are ignored.


## Later November 4 corrections

Every Give opens Collection, including from a detail-selected Bag; the item is committed only after choosing a Pokémon. Detail-origin completion returns to the chosen details page. Research balance is now one compact row, and Lab back/swipe returns directly Home. Default tint swatch has a fixed color. Crest is removed, Horizon is enhanced (revision 2), leaving six app icons. Region cards use full scene-backed materials, starter medallions, metadata and footer actions instead of plain rows. These decisions supersede earlier descriptions in this document.

- Give remains available for navigating to Collection with zero stock. The recipient picker shows the missing-item explanation and disables actual gifts until inventory and eligibility permit them.

## Build 6 refinement, November 4, 2026

Latest direction supersedes the preceding Give clarification: main Bag Give opens Collection, but Pokémon-detail-origin Bag Give commits to the selected Pokémon and returns directly to its detail screen. Replace/remove conserve stock and retain server/Guest item restrictions. Zero-stock main Bag Give still opens the disabled recipient picker; detail-origin Give cannot commit missing stock or reserved/blocked equipment.

Kanto's native location filter sizes to the current displayed label, with consistent City / Town capitalization. Existing internal location-kind values are retained for save/data compatibility. Starter trios are larger free-standing card artwork without circular framing. Authentic card backgrounds are FireRed Viridian Forest, Crystal Johto map and Emerald Petalburg City, recorded in public/regions/provenance.json. Johto/Hoenn remain unavailable gameplay regions.

Move presentation uses original Emerald effect pixels with distinct contact, slash, Vine Whip, Ember/fire, water stream, Bubble, electric, sound, drain, seed, powder, leaf and wave sequences. Vine Whip uses its original alternate palette and 3/3/3/6 source-frame holds. Ember uses three staggered projectiles and flares; Water Gun has a stream, impact and falling droplets; Bubble has six staggered slower projectiles; drains travel target-to-attacker. Misses omit target effects and damage cues. Reduced motion uses short static presentation. Dialogue remains below the arena. This is source-informed reconstruction with generic fallbacks, not full cartridge animation-engine emulation.

