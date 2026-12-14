# Day Care egg-move audit

**Scope:** Rivals’ Gen IV Day Care training, not cartridge breeding. Compared
3.1.0 to the corrected training rule. No live player saves were inspected.

- **Platinum source:** Compared the 493 base species and 57 alternate-form
  states (including battle-only Sunshine Form Cherrim) against the pinned
  [pret/pokeplatinum snapshot](https://github.com/pret/pokeplatinum/tree/485c400f9d7bad10d906d556ba23e5e46d5b3e5e).
  The 1,711 base entries cover 280 distinct egg moves. All direct catalog lists
  agree, with no unknown IDs. At that source revision, alternate forms reference
  their original species' egg lists. The nine separately imported form
  learnsets also match the egg tags of their base species.
- **Training eligibility:** Across all 493 species and 56 additional owned
  forms, the full ancestor rule gives 3,655 eligible recipient/form + move
  combinations, before checking an individual Pokémon's level, move history, or
  partner. 3.1.0 missed 255 of those combinations (97 distinct moves) and
  incorrectly allowed one (Munchlax/Fissure); 173 species are affected in
  total. The corrected rule matches all 3,655 and offers no extra moves.
- **Examples:** Azumarill can receive Belly Drum via Marill, not Azurill.
  Blissey can receive Last Resort via Happiny and Roserade can receive
  Extrasensory via Budew. These baby evolution edges are in the learnset's
  ancestry graph even if the hatch rules choose a different offspring. A
  pre-evolution cannot inherit from a later stage: Snorlax's Fissure is not a
  Munchlax egg move. Infernape can pass Flare Blitz to a low-level Growlithe,
  but not once Growlithe can already select it by level. Pelipper cannot pass
  TM-only Roost to Crobat or Gliscor.
- **Deliberate boundaries:** Training considers equipped donor moves, not
  unlocked or remembered-but-unequipped moves. The recipient's own learnset and
  actual earlier evolution stages count, not downstream stages or siblings.
  Known or already selectable level-up moves are not offered. Previously
  learned moves are untouched. The picker uses the same data as Review
  Training for eligibility. A saved-for-later choice goes to the Move Tutor
  without displacing a current move. Breeding, incense, and hatching retain
  their existing balance rules; a hatch selects from the actual offspring's
  own egg-only pool, not the broader training pool.

**Regression coverage:** The catalog test builds an independent forward
evolution graph directly from the generated Platinum data. It compares all
owned form states, checks training before and after level unlock, and separately
checks the hatch pool and Sea Incense outcome. Browser and local server tests
exercise Snorlax → Azumarill through training review, save and Tutor.
