# Special Eggs

Implemented November 21, 2026, pending release.

Every ten ordinary eggs hatched awards one Special Egg while an eligible missing family remains. The counter and threshold are intentionally hidden from players. All ordinary acquisition sources count; Special Eggs do not count. Existing saves start the new counter at zero. While the eligible pool is complete, hatches do not accumulate for future regions.

The popup says “You found a Special Egg!” with “Hatch it to see what is inside.” Contents stay hidden until the hatch. Its acknowledgement is saved, independently from owning or incubating the egg. It waits until higher-priority battle, reward, evolution and hatch presentation has finished.

Eligibility uses unlocked regions and the actual reward-egg families. A family with a wild or gift route anywhere in those regions is excluded. Registering any member completes a linear family, so evolving or releasing that Pokémon cannot make the family eligible again. Current ownership supplements legacy caught history. Tyrogue is an exception: missing Hitmon branches keep it eligible so players can evolve more Tyrogue.

Waiting Special Eggs reserve families to avoid duplicate pending awards. If the family becomes registered before the egg hatches, it prefers a still-missing, unreserved family. Once the pool is complete, an already-awarded egg is retained, but no further Special Eggs are awarded until region unlocks add eligible families. Special Eggs cannot be sold.

Special is an acquisition distinction, using Rare egg hatch duration, win credit and stat rules. It uses custom midnight-navy pixel artwork with a gold band and cyan/lavender opal highlights, with matching crack stages and a gold-lit hatch reveal. The user explicitly removed the central ivory star. Custom assets and provenance are under public/art/special-eggs; ordinary cartridge egg assets remain unchanged. It remains compatible with ordinary incubator, swap, reorder, speed and Shiny Incubator behavior. No new species, cartridge data changes or economy prices.

Shared implementation is in shared/eggs.js. Guest and account acknowledgement uses eggs/special-seen; authority never accepts a requested species, tier or counter. Matching client/backend release required for account use.

Verification: 80 targeted checks including temporary account server and saved Guest settlement passed. Browser flow passed for discovery at 320/393/852px, acknowledgement/reload, incubation and a Special hatch reveal; zero browser errors or Guest API requests. See work/special-eggs/tests.log and browser.log. No build, publication or production deployment.
