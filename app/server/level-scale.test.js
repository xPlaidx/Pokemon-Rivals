import test from "node:test";
import assert from "node:assert/strict";
import { createGuestClient, GUEST_KEY } from "../src/guest.js";
import { shareHp } from "../shared/level-scale.js";
import { levelCapIn } from "../shared/region-progress.js";

function client() {
  let raw;
  const store = { getItem: () => raw || null, setItem: (k, v) => (raw = v) };
  const c = createGuestClient(store);
  c.start("Bulbasaur");
  const edit = (fn) => { const d = JSON.parse(raw); fn(d.player); raw = JSON.stringify(d); };
  return { c, edit, player: () => JSON.parse(raw).player };
}

test("HP keeps its share between the real and the capped maximum", () => {
  assert.deepEqual([shareHp(0, 200, 40), shareHp(200, 200, 40), shareHp(100, 200, 40), shareHp(1, 200, 40), shareHp(199, 200, 40)], [0, 40, 20, 1, 39]);
});

test("a Pokémon above the cap fights at the cap, earns no EXP and keeps its HP share, in wild and trainer battles", () => {
  for (const kind of ["wild", "trainer"]) {
    const g = client();
    g.edit((p) => {
      p.tickets = 5;
      p.trainer = { xp: 100000, sources: {}, areas: [], monLevels: {} };
      Object.assign(p.party[0], { level: 60, xp: 0 });
      p.party.push({ ...structuredClone(p.party[0]), id: "low", level: 5 });
      p.teamIds = [p.party[0].id, "low"];
    });
    const cap = levelCapIn(g.player(), "kanto");
    const started = kind === "wild" ? g.c.api("expedition", { region: "route-1", method: "land" }) : g.c.api("trainer/battle", { id: "bug-catcher-doug" });
    const self = started.battle.self;
    assert.deepEqual([self.scaled, self.level], [true, cap], kind);
    assert.equal(started.battle.party.length, 2, "nobody is left behind");
    const realMax = self.maxhp;
    assert.ok(realMax < 80, `stats are worked out at the cap (${realMax} HP)`);
    let battle = started.battle;
    for (let i = 0; i < 150 && !battle.ended; i++) {
      let choice;
      if (battle.request?.forceSwitch) choice = `switch ${battle.request.side.pokemon.findIndex((m) => !m.active && !/fnt/.test(m.condition)) + 1}`;
      else {
        const usable = (battle.request?.active?.[0]?.moves || []).flatMap((m, k) => (!m.disabled && m.pp !== 0 ? [k] : []));
        choice = `move ${(usable.length ? usable[i % usable.length] : 0) + 1}`;
      }
      battle = g.c.api("move", { choice }).battle;
    }
    assert.ok(battle.ended, kind);
    const after = g.player().party;
    assert.deepEqual([after[0].level, after[0].xp], [60, 0], `${kind}: no EXP for the scaled one`);
    assert.ok(!after[0].cond || after[0].cond.maxhp > realMax, "saved HP is against the real maximum");
    assert.ok(after[1].level > 5 || after[1].xp > 0, `${kind}: the one within the cap still earns`);
  }
});

test("the same trained Pokémon uses the cap of the region it enters", () => {
  for (const [area, level, scaled] of [["route-1", 14, true], ["johto-route-29", 16, false]]) {
    const g = client();
    g.edit(p => {
      p.regionsOpen = ["johto"];
      p.badges = ["zephyr"];
      p.tickets = 5;
      const c = p.party[0];
      Object.assign(c, { level: 16, xp: 0, region: "kanto" });
    });
    const result = g.c.api("expedition", { region: area, method: "land" });
    assert.equal(result.battle.self.level, level);
    assert.equal(Boolean(result.battle.self.scaled), scaled);
    assert.equal(g.player().party[0].level, 16);
  }
});
