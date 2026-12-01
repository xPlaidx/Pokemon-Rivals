# Three-way battles (1v1v1)

Status: released to Beta in 1.6.7 (317). Design background: `design/three-trainer-battles-proposal.md` (Nov 22) and the brainstorm that led here.

## What it is
Three trainers, three Pokémon each at Lv. 50, one on the field each. Everyone chooses in secret, then the turn plays out. Last trainer standing wins; the others are ranked by elimination order. No XP, items, capture or money: only the friend record changes.

## Who plays
- **Simulator account:** Battles > a rival > Battle > **Three-way**, pick two of Maya, Ethan and the Test Trainer. They are played by trainer AIs. Works offline, nothing touches the server.
- **Accounts:** tap a friend's Battle, choose **Three-way**, pick the third trainer (another friend or a Trainer AI). Friends accept from their Battles tab; a declined invitation hands the seat to a trainer AI, and a room with no friends starts at once. API: `POST /api/ffa { opponents: [friendName | "ai", friendName | "ai"], mode, team }`, then the existing `rooms/*` accept/move/leave routes.

## Rules
- **Targeting:** a move that hits one opponent asks which of the two. Spread moves (Earthquake, Surf, Explosion) hit both. Counter-style moves hit the opponent who hit you that turn. If a target has already fainted when the move happens, the engine redirects it to the other opponent.
- **Hidden choices:** nobody sees a choice until the turn plays out.
- **Anti gang-up:** a trainer both opponents damaged last turn takes 17% less move damage this turn (`FOCUS_REDUCTION` in `shared/ffa.js`). The screen tags that trainer with "-17%".
- **Turn order:** the engine's: priority, then Speed, ties broken at random each turn.
- **Elimination and ranking:** a trainer with no Pokémon left is out and watches. Rank is the reverse of elimination order. If several trainers go out in the same turn, the one with more team HP at the start of that turn ranks higher. A last turn that removes everyone left is settled the same way (there is no draw).
- **Forfeit:** leaving takes that trainer out at once; the others play on and trainer AIs finish a battle with no people left. Settlement happens once.

## How it is built
`shared/ffa.js` holds everything: `@pkmn/sim` only has a 4-side free-for-all, so a three-way battle is a four-side free-for-all whose fourth side is a hidden one-Pokémon "ghost" knocked out before turn 1 (the engine already handles eliminated sides, adjacency and spread moves). The ghost never reaches a snapshot or log. The battle and the gang-up mark are plain data, saved and restored with the battle (`armFfa` after `Battle.fromJSON`). Moves are chosen with `side.choose` (never `battle.choose`, which would commit by itself and skip the bookkeeping in `commitFfa`).

Seats are `p1` to `p3` (`FFA_SEATS`). Nothing assumes one Pokémon per trainer except the `active[0]` helpers, so two per trainer (2v2v2) is an extension of the same module, not a rewrite.

## Tests
- `server/ffa.test.js`: rules, targeting, Counter, gang-up reduction, placements, forfeit, AI, save/restore, 120 random battles.
- `server/ffa-api.test.js`: three people on a real server, one person with two AIs, declined invitation.
- `tests/ffa.spec.js` (Playwright): the Simulator account plays a whole three-way battle in the real screens.
