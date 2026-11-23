# Trainer one-hit KO playback, November 22, 2026

Reviewed the supplied7.51-second recording: Wartortle uses Bite against Bug Catcher Greg's Kakuna; its HP remains full through the attack, then the display advances to Metapod. Reproduced the same HP/replacement failure in the current production bundle with a disposable Guest save against the same trainer.

The simulator settles the entire turn, including the trainer's replacement, before sending the snapshot. The existing HUD correctly keeps the outgoing Pokémon's identity, but normal hit handling ignored the move's zero-HP drain whenever latest.opponent was already a different Pokémon. The outgoing bar therefore stayed full until its faint began. Separately, Phaser animation timers followed Battle Speed while the DOM HP bar always ran at normal speed.

Arena now passes the move's already-computed drain fraction at impact. The HUD applies that fraction to the outgoing Pokémon without taking the replacement's identity/stats. Faint/send-out behavior still controls when the next Pokémon is shown. The displayed HP stepping clock now follows the selected Battle Speed, including interrupted updates. No damage, AI selection, rewards, game state or server API changes. Existing reduced-motion immediate HP behavior remains.

A production browser test failed before the change: the outgoing Weedle stayed at100 throughout the attack and was still100 on the first faint frame. Afterward, two consecutive one-hit KOs at1× and two at3× each show intermediate HP during the attack, reach0 before the faint, keep the defeated species through its faint message, and only then show the replacement. Screenshots reviewed. Unit tests cover one-hit outgoing state, same-species distinct identities, ordinary authoritative damage, missing drain and existing faint/entry behavior. Evidence: work/trainer-ko/, including before traces, per-frame after traces and summary.json. Web build and diff check passed.

Source only, pending a requested app release. No native IPA build, GitHub push, OTA publication or backend deployment/restart. The existing manual server packages do not update the installed client's presentation code.

Final regression run: all693 Node tests passed. Both final production browser scenarios passed (four KO transitions total).
