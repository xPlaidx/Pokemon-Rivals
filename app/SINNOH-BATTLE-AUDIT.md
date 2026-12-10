# Sinnoh battle presentation audit

Reference: the project’s private copy of the Pokémon Platinum decompilation, pinned at
[`485c400f`](https://github.com/pret/pokeplatinum/tree/485c400f9d7bad10d906d556ba23e5e46d5b3e5e).
No ROM or player save is required for these checks.

| Area | Cartridge comparison and Rivals decision |
| --- | --- |
| Single HP panels | Retain Platinum's short foe and tall player body art. Use the source system font, gender/level tiles, numeric HP, status, caught icon, and the 48-pixel HP and 96-pixel EXP fills from the `healthbox.c` transfer tables. Long Rivals nicknames are fitted with an ellipsis; the app's shiny marker stays. Caught and status icons no longer displace one another. |
| Doubles | Keep the original short art with no singles EXP row, not a sliced and vertically compressed card. Stagger the four boxes and raise the opposing pair and its terrain platform together so near-side cards do not cover either sprite. This is Platinum-inspired composition within the existing phone viewport, not an exact DS screen coordinate conversion. |
| Dialogue | Use the default Platinum message frame at its 256 px width, with a 27-tile text window and the cartridge message font. Use the app's existing two-line typing and accessible announcement. |
| Backdrops | Preserve the 18 Platinum terrains and their day, twilight, and night palettes. Single battles keep the shipped crop; doubles use an alternate viewport composed from the same source terrain, with the raised foe platform. |
| Entrances and swaps | The previous Gen IV path froze at frame zero. Use the original alternate fronts and backs, lead delay, frame holds and horizontal shifts for matching species, forms, gender and shiny palettes. Decode/cache the atlas page on demand; missing data or Reduce Motion uses the base pose. Earlier-region animation is unchanged. |
| HP/EXP and send-out timing | Keep the existing turn and reward state authoritative. Check HP movement only after impact. Slide Sinnoh's opening HP cards in from their respective screen edges; don't expose entry-dependent HUDs early. |
| Move effects, capture, switches, fainting | The existing battle player owns attack timing and impact, HP transitions, hit flash, throws, and timing of recalls/faints. Emerald scripts remain in use for shared moves, while the composed Gen IV catalog derives timing from Platinum scripts and uses substitute effect art. The separate outgoing-projectile and spread-playback patches are not bundled here. |
| Remaining DS differences | The original SPA particle renderer (attack and ball particles), affine species motion programs, DS sub-screen battle controls, and DS-specific ball trajectories are not ported. Keep mobile controls, accessibility, routing and battle rules intact rather than claiming a cartridge emulator. |

Verification: app rendering fixtures cover portrait and landscape doubles, single battle
HP change on impact, the unchanged Emerald HUD, and source entrances in all three arena
renderers (including shiny/female art, missing assets and Reduce Motion).
