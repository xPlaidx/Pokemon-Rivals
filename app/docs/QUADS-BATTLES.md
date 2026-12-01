# Quads (2v2 multi battles)

Status: built on beta after 2.0.4, not released. Server update required for account mode.

## What it is
Four trainers in two teams of two. Each trainer plays **one** Pokémon on the field at a time and picks that Pokémon's moves; their partner's Pokémon stands beside it and the two opponents face them. This is the cartridge Multi Battle (Gen 4 Battle Frontier / Tower multi, and Platinum's Wi-Fi Multi Battle). Everyone brings the same 3 Pokémon as every friend battle (Lv. 50, scaled), hidden choices, no XP, items, capture or money: only the friend record changes.

## Who plays
- **Simulator account:** Battles > a rival > Battle > **Quads**. Pick your partner; the other two simulated rivals are the opposing team. All three are trainer AIs. Offline, nothing touches the server.
- **Accounts:** tap a friend's Battle, choose **Quads**. The friend you tapped is the first opponent; pick **your partner** and the **second opponent** (each a friend or a Trainer AI). API: `POST /api/quads { opponents: [partner, foe1, foe2], mode, team, source }` (`"ai"` for a trainer AI), then the usual `rooms/*` join, accept, decline, move and leave routes. Seats: p1 host, p2 first foe, p3 partner, p4 second foe.

## Rules
- **Teams:** the host chooses partners (seats are fixed when the room opens). Friends see "wants a Quads battle" or "wants you as their Quads partner" in their Battles tab.
- **A trainer whose Pokémon all faint is out** and watches, as on the cartridge. Their partner fights on alone against both foes. The battle ends only when both trainers of a team are out. The engine's own multi game type (`@pkmn/sim` `multi`) decides this.
- **Targets:** each Pokémon's single-target moves ask which foe; an ordinary attack can also be aimed at the partner (it asks for a yes), and partner moves (Helping Hand) aim at the partner. Spread moves (Earthquake, Surf, Explosion) hit every adjacent Pokémon including the partner, as in doubles.
- **Hidden choices:** nobody sees a choice until the turn plays out.
- **Turn order:** priority, then Speed; a full tie rotates the seat order each turn (same as Triples).
- **Turn cap:** after 60 turns the battle is called and the team with more HP left wins.
- **Turn timeout (rooms with two or more people):** two minutes (`RIVALS_FFA_TURN_MS`); whoever has not chosen gets a trainer AI's choice, and two timeouts in a row forfeit that seat.
- **Forfeit:** leaving takes only that trainer out. The partner keeps fighting; a trainer AI finishes the battle if no person is left. Nobody's forfeit ends the other team's match unless it leaves their whole team out.
- **Declined invitation:** the seat becomes a trainer AI, so the others are not left waiting. A room with no friends starts at once.
- **Settlement (once):** a friend record against each opposing person (win if your team won). A partner is not a rival and gets no record.

## How it is built
`shared/quads.js` mirrors `shared/ffa.js` call for call (create, snapshot, forfeit, play, AI, expire, placements). The server rooms for Triples and Quads share one code path: `r.quads` picks the engine (`ffaEngine(r)` in `server/index.js`). The engine's `lose()` would end the match for the whole team, so forfeit knocks the seat out the way a free-for-all does. The battle and its bookkeeping (`rivalsQuads`) are plain data, saved and restored with it (`armQuads`).

The stage is the Double battle stage (`DoublesStage`): your Pokémon on the left of your side and your partner's beside it, the two opponents on the other side, the same HP cards, Poké Ball rows, backdrop and move animations. `src/quads-view.js` turns a Quads snapshot into the shape that stage plays (your team is "self", the opponents "opponent"), and your own HP card has a blue glow so you know which Pokémon you command. Your partner's HP is shown exactly (same team); the opponents' as a percentage. The controls (`FfaControls`) handle foe and partner targeting and the team result card.

## Design choices (guesses, easy to change)
- 3 Pokémon per player (the friend battle rule), one active at a time. 2 each is a one-line change (`QUADS_TEAM_SIZE`, `FRIEND_TEAM_SIZE.quads`).
- The host picks partners; invited friends do not choose seats.
- The 60-turn cap and 2-minute timer are copied from Triples.

## Tests
`server/quads.test.js` (rules, wipe, forfeit, AI, 100 random battles), `server/quads-api.test.js` (four people on a real server, solo with three AIs, decline, turn timer), `tests/quads.spec.js` (Simulator battle at 320, 393 and 430px, targeting, forfeit prompt, Sinnoh style).
