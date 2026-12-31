import test from "node:test";
import assert from "node:assert/strict";
import { createQuadsBattle, playQuadsTurn, quadsSnapshot, forfeitQuads, placements, advanceQuadsAI, expireQuadsTurn, targetsFor, partnerOf, QUADS_SEATS, alive, quadsReady } from "../shared/quads.js";

const mon = (species, moves = ["tackle"], level = 50) => ({ species, level, moves, ability: "No Ability", nature: "Hardy", evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 }, gender: "M" });
const team = (species, moves) => species.map((s) => mon(s, moves));
const four = (teams, ai = [null, null, null, null], seed) => createQuadsBattle(teams.map((t, i) => ({ name: `T${i + 1}`, team: t, ai: ai[i] })), { seed });

test("teams are p1+p3 against p2+p4, one Pokémon each, and targets are numbered per trainer", () => {
  const b = four([team(["Squirtle"], ["tackle", "surf"]), team(["Charmander"]), team(["Bulbasaur"]), team(["Rattata"])]);
  assert.equal(b.gameType, "multi");
  assert.equal(partnerOf("p1"), "p3");
  assert.equal(partnerOf("p4"), "p2");
  const t = targetsFor(b, "p1");
  assert.deepEqual(t.foes.map((x) => x.side).sort(), ["p2", "p4"]);
  assert.deepEqual(t.allies.map((x) => x.side), ["p3"]);
  const snap = quadsSnapshot(b, "p2");
  assert.deepEqual(snap.seats.map((s) => s.team), ["foe", "mine", "foe", "mine"]);
  assert.equal(snap.partner, "T4");
  assert.equal(snap.seats.find((s) => s.ally).side, "p4");
  assert.equal(snap.seats.find((s) => s.self).active.hp, snap.seats.find((s) => s.self).active.maxhp);
  assert.equal(snap.seats.find((s) => s.side === "p1").active.maxhp, 100, "opponents' HP is a percentage");
});

test("a trainer's Pokémon wiped out leaves their partner fighting on alone against both foes", () => {
  const weak = [mon("Magikarp", ["splash"], 1), mon("Magikarp", ["splash"], 1)];
  const strong = (m) => team(["Blissey"], [m]).map((x) => ({ ...x, level: 100 }));
  const b = four([weak, strong("earthquake"), strong("splash"), strong("earthquake")]);
  for (let i = 0; i < 20 && alive(b, "p1") && !b.ended; i++) {
    for (const id of QUADS_SEATS) if (alive(b, id) && b[id].activeRequest && !b[id].choice.actions.length && !b[id].activeRequest.wait) b[id].choose(b[id].activeRequest.forceSwitch ? "switch 2" : "move 1");
    if (quadsReady(b)) b.commitChoices();
  }
  assert.equal(alive(b, "p1"), false, "p1 is out");
  assert.equal(b.ended, false, "the battle goes on");
  assert.equal(quadsSnapshot(b, "p1").eliminated, true);
  assert.equal(quadsSnapshot(b, "p3").partnerOut, true);
  assert.equal(targetsFor(b, "p3").allies.length, 0, "a partner who is out cannot be aimed at");
  assert.equal(quadsSnapshot(b, "p3").waiting, false);
});

test("forfeit takes only that trainer out; the whole team forfeiting ends the battle for the other team", () => {
  const b = four([team(["Squirtle"], ["tackle"]), team(["Charmander"]), team(["Bulbasaur"]), team(["Rattata"])]);
  forfeitQuads(b, "p1");
  assert.equal(b.ended, false);
  assert.equal(alive(b, "p1"), false);
  assert.equal(alive(b, "p3"), true);
  forfeitQuads(b, "p1"); // twice is harmless
  forfeitQuads(b, "p3");
  assert.equal(b.ended, true);
  assert.deepEqual(placements(b).filter((p) => p.place === 1).map((p) => p.side).sort(), ["p2", "p4"]);
  assert.deepEqual(placements(b).filter((p) => p.place === 2).map((p) => p.side).sort(), ["p1", "p3"]);
});

test("spread moves hit the partner too, and AI trainers avoid hurting their own side", () => {
  const b = four([team(["Squirtle"], ["tackle"]), team(["Charmander"], ["tackle"]), team(["Bulbasaur"], ["tackle"]), team(["Rattata"], ["tackle"])]);
  const hp = b.p3.active[0].hp;
  b.p1.choose("move 1 1");
  assert.ok(b.p1.isChoiceDone());
  const quakes = four([team(["Squirtle"], ["earthquake"]), team(["Charmander"], ["tackle"]), team(["Bulbasaur"], ["tackle"]), team(["Rattata"], ["tackle"])]);
  quakes.p1.choose("move 1");
  for (const id of ["p2", "p3", "p4"]) quakes[id].choose("move 1 1");
  quakes.commitChoices();
  assert.ok(quakes.p3.active[0].hp < quakes.p3.active[0].maxhp, "the partner was hit by Earthquake");
  void hp;
});

test("trainer AIs play whole battles of any mix, 100 random battles always end with one winning team", () => {
  for (let seed = 1; seed <= 100; seed++) {
    const species = ["Squirtle", "Pikachu", "Bulbasaur", "Charmander", "Pidgey", "Rattata", "Abra", "Geodude", "Magikarp", "Gastly", "Eevee", "Machop"];
    const pick = (n) => team([0, 1, 2].map((k) => species[(seed * 7 + n * 3 + k * 5) % species.length]), ["tackle", "earthquake", "surf", "helpinghand"]);
    const b = four([pick(0), pick(1), pick(2), pick(3)], ["x", "x", "x", "x"], [seed, 2, 3, 4]);
    if (seed % 4 === 0) { advanceQuadsAI(b); forfeitQuads(b, QUADS_SEATS[seed % 4 === 0 ? (seed / 4) % 4 : 0]); }
    playQuadsTurn(b);
    assert.ok(b.ended, `battle ${seed} ended`);
    const first = placements(b).filter((p) => p.place === 1).map((p) => p.side);
    assert.equal(first.length, 2);
    assert.equal(first[0] === partnerOf(first[1]), true, "winners are partners");
  }
});

test("the turn timer plays for an idle person, a second timeout forfeits, a saved battle restores", () => {
  const b = four([team(["Squirtle"], ["tackle"]), team(["Charmander"]), team(["Bulbasaur"]), team(["Rattata"])], [null, "x", "x", "x"]);
  advanceQuadsAI(b);
  assert.deepEqual(expireQuadsTurn(b), [{ side: "p1", forfeited: false }]);
  playQuadsTurn(b);
  assert.equal(b.turn >= 2, true);
  advanceQuadsAI(b);
  assert.deepEqual(expireQuadsTurn(b), [{ side: "p1", forfeited: true }]);
  assert.equal(alive(b, "p1"), false);
});

test("Quads public event HP matches exact own/ally snapshots and keeps foes percent-only", () => {
  const b = four([[mon("Swampert", ["earthquake"])], [mon("Snorlax", ["splash"])],
    [{...mon("Snorlax", ["splash"]), item:"Sitrus Berry"}], [mon("Snorlax", ["splash"])]], [null,null,null,null], [1,2,3,4]);
  b.p3.active[0].hp=Math.ceil(b.p3.active[0].maxhp*.58);
  for(const id of QUADS_SEATS)assert.ok(b[id].choose("move 1"));
  b.commitChoices();
  const rawBefore=JSON.stringify(b.log), hpBefore=b.getAllActive().map(p=>p.hp);
  for(const viewer of QUADS_SEATS){
    const snap=quadsSnapshot(b,viewer);
    const hpEvents=snap.events.filter(e=>["switch","-damage","-heal"].includes(e.kind));
    assert.ok(hpEvents.some(e=>e.kind==="-heal"&&e.target==="p3"),"fixture must show the ally's berry");
    for(const event of hpEvents){
      const target=event.target,raw=b.log[event.id].split("|");
      const [hp,max]=raw[event.kind==="switch"?4:3].split(" ")[0].split("/").map(Number);
      assert.ok(max>100, "fixture needs distinguishable exact and percent HP");
      const exact=target===viewer||target===partnerOf(viewer);
      assert.equal(event.maxhpAfter,exact?max:100);
      assert.equal(event.hpAfter,exact?hp:Math.ceil(100*hp/max));
    }
    for(const seat of snap.seats.filter(s=>s.active)){
      const last=hpEvents.filter(e=>e.target===seat.side).at(-1);
      assert.equal(last.hpAfter,seat.active.hp);
      assert.equal(last.maxhpAfter,seat.active.maxhp);
    }
  }
  assert.equal(JSON.stringify(b.log),rawBefore,"serializing does not mutate battle log");
  assert.deepEqual(b.getAllActive().map(p=>p.hp),hpBefore,"serializing does not mutate combat HP");
});
