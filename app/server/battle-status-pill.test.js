import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applyHudStatus, applyImpact, applyPresentationEnd, entryHudStatus,
  hudStatus, reconcileHudSnapshot,statusColors,
} from "../src/battle-hud.js";
import { quadsAsDoubles } from "../src/quads-view.js";
import { spectatorPerspective } from "../src/spectator-perspective.js";

const conditions = ["psn", "tox", "brn", "slp", "par", "frz"];
const mon = (id, status = "") => ({ id, species: "Test", name: "Ace", hp: 80, maxhp: 100, status });
const sendOut = { id: 4, actor: "p1", actorSlot: "a", kind: "switch", nick: "Ace", statusAfter: "" };
const change = (status, slot = "a", side = "p1") => ({
  id: 5, kind: "message", statusChange: { side, slot, nick: "Ace", status },
});

function choice(side, status) {
  const self = mon(0);
  return {
    side, self, opponent: mon("foe"), party: [{ ...self, active: true }],
    request: { active: [{}], side: { id: side, pokemon: [
      { active: true, ident: side + ": Ace", condition: "80/100 " + status },
    ] } },
  };
}

test("all major conditions are distinct and clear on cure, faint or replacement", () => {
  for (const code of conditions) {
    const hit = applyHudStatus(mon(1), { nick: "Ace", status: code.toUpperCase() });
    assert.equal(hudStatus(hit), code);
    assert.equal(hudStatus({ ...hit, hp: 0 }), "");
    assert.equal(hudStatus({ ...hit, fainted: true }), "");
    assert.equal(hudStatus(applyHudStatus(hit, change("").statusChange)), "");
    assert.equal(hudStatus(applyPresentationEnd({ self: hit }, { self: mon(2) }, {}).self), "");
  }
  for (const code of ["", "fnt", "confusion", "leechseed"]) assert.equal(hudStatus(mon(1, code)), "");
});

test("opening send-outs use restored conditions, without showing later events early", () => {
  for (const status of conditions) {
    const lead = mon(1, status);
    assert.equal(entryHudStatus(lead, sendOut, []), status);
    assert.equal(entryHudStatus(lead, sendOut, [change(status, "b"), change(status, "a", "p2")]), status);
    assert.equal(entryHudStatus(lead, sendOut, [change(status)]), "");
    assert.equal(entryHudStatus(lead, sendOut, [{ ...sendOut, id: 7 }]), "");
    assert.equal(entryHudStatus(mon(2), { ...sendOut, statusAfter: status }, [change("")]), status);
    assert.equal(entryHudStatus(lead, { ...sendOut, nick: "Someone else" }, []), "");
  }
});

test("a status-only refresh, hit, and cure track the Pokémon currently being presented", () => {
  const first = { self: mon(1), opponent: mon(2) };
  const latest = { ...first, opponent: mon(2, "slp") };
  let shown = applyPresentationEnd(first, latest, {});
  assert.equal(hudStatus(shown.opponent), "slp");
  for (const fraction of [0.65, null]) {
    shown = applyImpact(shown, first, "opponent", "hit", {}, fraction);
    assert.equal(hudStatus(shown.opponent), "slp");
  }
  assert.equal(hudStatus(applyPresentationEnd(shown, first, {}).opponent), "");
});

test("a second switch cannot lend its status or name to an intermediate battler", () => {
  const first = { ...sendOut, details: "First, L50", nick: "First", hpAfter: 50, maxhpAfter: 100 };
  const second = { ...sendOut, id: 10, statusAfter: "par" };
  const latest = { self: mon(1, "par"), events: [first, second] };
  const mid = applyImpact({}, latest, "self", "entry", {}, null, "", first);
  assert.equal(mid.self.name, "First");
  assert.equal(hudStatus(mid.self), "");
  assert.equal(hudStatus(applyHudStatus(mid.self, { nick: "First", status: "psn" })), "psn");
  assert.equal(hudStatus(applyImpact(mid, latest, "self", "entry", {}, null, "par", second).self), "par");
});

test("doubles replacement prompts repair only the surviving slot, even with duplicate names", () => {
  const state = choice("p2", "tox");
  state.selfActive = [state.self, { ...mon(2), hp: 0, fainted: true }];
  state.party.push({ ...state.selfActive[1], active: true });
  state.request.side.pokemon.push({ active: true, ident: "p2: Ace", condition: "0 fnt" });
  delete state.request.active;
  state.request.forceSwitch = [false, true];
  state.events = [change("", "b", "p2")];
  assert.deepEqual(reconcileHudSnapshot(state).selfActive.map(hudStatus), ["tox", ""]);
  state.events.push(change("", "a", "p2"));
  assert.equal(hudStatus(reconcileHudSnapshot(state).self), "");
  state.events.push({ ...sendOut, id: 7, actor: "p2" });
  assert.equal(hudStatus(reconcileHudSnapshot(state).self), "tox");
});

test("FFA and Quads resolve the owner before converting seats to display slots", () => {
  for (const side of ["p1", "p2", "p3", "p4"]) {
    const seats = [4, 2, 1, 3].map(n => ({
      side: "p" + n, self: side === "p" + n, active: side === "p" + n ? mon(0) : mon(n),
    }));
    const others = seats.filter(s => !s.self);
    const ffa = { ...choice(side, "frz"), seats: seats.filter(s => s !== others[2]) };
    const repaired = reconcileHudSnapshot(ffa).seats;
    for (const seat of repaired) assert.equal(hudStatus(seat.active), seat.self ? "frz" : "");
    others[0].ally = true;
    const quads = { ...choice(side, "brn"), seats, events: [change("par", "b", others[0].side)] };
    const mapped = quadsAsDoubles(quads);
    assert.deepEqual(mapped.selfActive.map(hudStatus), ["brn", ""]);
    assert.deepEqual(mapped.opponentActive.map(hudStatus), ["", ""]);
    assert.deepEqual(mapped.events[0].statusChange, change("par", "b", "self").statusChange);
    assert.equal(seats.find(s => s.self).active.status, "");
  }
});

test("spectators follow public conditions only, from either perspective", () => {
  const state = { ...choice("p1", "tox"), spectator: true, opponent: mon(3, "slp") };
  for (const view of [0, 1]) {
    const battle = reconcileHudSnapshot(spectatorPerspective(state, view));
    assert.deepEqual([battle.self, battle.opponent].map(hudStatus), view ? ["slp", ""] : ["", "slp"]);
  }
});

import { readFileSync } from "node:fs";
import { PNG } from "pngjs";
test("status label palette matches all three cartridge sprite sheets",()=>{
 for(const theme of ["","johto/","sinnoh/"]){const image=PNG.sync.read(readFileSync(new URL("../public/emerald/battle/hud/"+theme+"status.png",import.meta.url)));for(const [row,code] of ["psn","par","slp","frz","brn"].entries()){const counts=new Map();for(let y=row*8;y<(row+1)*8;y++)for(let x=0;x<19;x++){const k=(y*image.width+x)*4,hex="#"+image.data.subarray(k,k+3).toString("hex");counts.set(hex,(counts.get(hex)||0)+1);}assert.equal(statusColors[code],[...counts].sort((a,b)=>b[1]-a[1])[0][0]);}}assert.equal(statusColors.tox,statusColors.psn);
});
