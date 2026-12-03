# Triples (three-way 1v1v1 battles)

Status: released to Beta in 1.6.7 (317); move animations and the rebuilt stage in 1.6.8 (318); fairness rules completed in 2.0.1 (323). Design background: `design/three-trainer-battles-proposal.md` (Nov 22) and the brainstorm that led here.

## What it is
Three trainers, three Pokémon each at Lv. 50, one on the field each. Everyone chooses in secret, then the turn plays out. Last trainer standing wins; the others are ranked by elimination order. No XP, items, capture or money: only the friend record changes.

## Who plays
- **Simulator account:** Battles > a rival > Battle > **Triples**, pick two of Maya, Ethan and the Test Trainer. They are played by trainer AIs. Works offline, nothing touches the server.
- **Accounts:** tap a friend's Battle, choose **Triples**, pick the third trainer (another friend or a Trainer AI). Friends accept from their Battles tab; a declined invitation hands the seat to a trainer AI, and a room with no friends starts at once. API: `POST /api/ffa { opponents: [friendName | "ai", friendName | "ai"], mode, team }`, then the existing `rooms/*` accept/move/leave routes.

## Rules
- **Targeting:** a move that hits one opponent asks which of the two. Spread moves (Earthquake, Surf, Explosion) hit both. Counter-style moves hit the opponent who hit you that turn. If a target has already fainted when the move happens, the engine redirects it to the other opponent.
- **Hidden choices:** nobody sees a choice until the turn plays out.
- **Anti gang-up (switched off Dec 2, `GANG_UP_RULE = false` in `shared/ffa.js`):** a trainer both opponents aimed at last turn (a move that missed still counts, a spread move counts for both) takes 25% less move damage this turn (`FOCUS_REDUCTION` in `shared/ffa.js`). The screen tags that trainer with "-25%". It lasts one turn and is re-earned each turn.
- **Turn order:** priority, then Speed. A full tie (same priority and Speed) is not random: the seat order rotates, so p1 goes first on turn 1, p2 on turn 2, p3 on turn 3, and so on (`seatRank` in `shared/ffa.js`).
- **Elimination and ranking:** a trainer with no Pokémon left is out and watches. Rank is the reverse of elimination order. If several trainers go out in the same turn, the one with more team HP at the start of that turn ranks higher. A last turn that removes everyone left is settled the same way (there is no draw).
- **Turn cap:** after 60 turns (`FFA_TURN_CAP`) the battle is called. Trainers are ranked by share of team HP left, then Pokémon left, then the rotating seat order, and the result card says so.
- **Turn timeout (accounts, two or more people):** two minutes after a turn or replacement round opens (`RIVALS_FFA_TURN_MS` on the server), anyone who has not chosen gets a trainer AI's choice. Two timeouts in a row forfeit that seat. Rooms with one person and AIs have no timer, and neither do Simulator battles.
- **Forfeit:** leaving takes that trainer out at once; the others play on and trainer AIs finish a battle with no people left. Settlement happens once.

## How it is built
`shared/ffa.js` holds everything: `@pkmn/sim` only has a 4-side free-for-all, so a three-way battle is a four-side free-for-all whose fourth side is a hidden one-Pokémon "ghost" knocked out before turn 1 (the engine already handles eliminated sides, adjacency and spread moves). The ghost never reaches a snapshot or log. The battle and the gang-up mark are plain data, saved and restored with the battle (`armFfa` after `Battle.fromJSON`). Moves are chosen with `side.choose` (never `battle.choose`, which would commit by itself and skip the bookkeeping in `commitFfa`).

Seats are `p1` to `p3` (`FFA_SEATS`). Nothing assumes one Pokémon per trainer except the `active[0]` helpers, so two per trainer (2v2v2) is an extension of the same module, not a rewrite.

## The battlefield
`src/FfaStage.jsx` plays the battle's events like the double-battle stage and drives `src/FfaArena.jsx`, a Phaser field (720 x 500) with three spots: the two opponents side by side across the top (`foe0`, `foe1`, in seat order) and you at the bottom (`mine`). Each spot has a platform of its own, evenly spaced, and a DOM name tag with the HP card above the opponents' Pokémon (yours sits beside yours). Moves use the cartridge animations (`move-animation-player.js`): the attacker's animation flies at the trainer it was aimed at, and a move that hits both opponents plays once on each.

Every battle backdrop has one platform baked in, so `src/ffa-backdrop.js` repaints the backdrop without it (and without the half-visible one at the lower left) and cuts the platform's own art out to draw under each Pokémon. Emerald, Johto and Sinnoh backdrops are all handled. The targeting buttons in `src/FfaControls.jsx` show a small picture and the trainer's name only.

![Before and after](images/three-way-stage-before-after.png)

## Tests
- `server/ffa-backdrop.test.js`: every backdrop gets a platform cut-out and loses its baked-in platforms.
- `server/ffa.test.js`: rules, targeting, Counter, gang-up reduction, placements, forfeit, AI, save/restore, 120 random battles.
- `server/ffa-api.test.js`: three people on a real server, one person with two AIs, declined invitation.
- `tests/ffa.spec.js` (Playwright): the Simulator account plays a whole three-way battle in the real screens, checks the evenly aligned layout, compact targeting buttons and move animations, and a Sinnoh-style battle plays a turn.
