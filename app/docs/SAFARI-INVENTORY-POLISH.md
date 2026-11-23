# Safari and inventory refinements

Unreleased source changes following Main 1.3.0/build 229.

- Bag and Pokémart track rows that become at least half visible. New stays while reading; scrolling completely away, filtering a viewed row out, or leaving acknowledges it for the next view. Unseen rows retain New. Existing trainer/Guest storage keys and explicit item-info acknowledgement remain compatible. Inventory is unchanged.
- Safari activity and Search are above the species list. Search/travel costs, locks and API actions are unchanged.
- Safari reports keep Pokémon sprites, shiny marks, levels, new-entry indicators and grouped escape outcomes. Finds and Warden rewards use readable sprite/name/quantity rows. Structured granted rewards take priority over legacy descriptions; older text reports still render. No reward is granted by rendering a report. Duplicate location sightings stay hidden until Done closes the report.
- Idle Collection tiles are 76px tall with Good/Great directly below level (2px gap); sprites remain 36px regardless of badge. Selection, filters, favorite marks and six-Pokémon limit are unchanged.

Validation: production web build; 19 focused Node tests (Safari and reward formatting); four production-browser scenarios at 320/393/852px, covering New persistence, real Search step spend, report icons/quantities/no repeat grant on Done, and badge spacing/sprite size/selection. Screenshots reviewed. Evidence: work/safari-polish/.

No native IPA build, GitHub push, OTA publication or backend deployment was requested for this source update.
