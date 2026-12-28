import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { Battle, Dex } from "@pkmn/sim";
import { createGuestClient, GUEST_KEY } from "../src/guest.js";
import { setup } from "./test-support/hoenn-journey.js";
import {
  trainerList,
  trainersAt,
  trainerStatus,
  leagueInfo,
  rivalStepsOf,
  settleTrainerResult,
  forfeitTrainer,
} from "../shared/trainers.js";
import { areaFor, speciesAt, availableTables } from "../shared/expeditions.js";
import { regionBadges } from "../shared/region-progress.js";
import { conditionNow } from "../shared/condition.js";

function finishedGuestBattle() {
  const { store, client } = setup();
  client.api("region/open", { region: "hoenn", starter: "Mudkip" });
  const data = JSON.parse(store.getItem(GUEST_KEY));
  data.player.party[0].moveIds = [
    "recover",
    "psychic",
    "thunderbolt",
    "flamethrower",
  ];
  store.setItem(GUEST_KEY, JSON.stringify(data));
  client.api("trainer/battle", { id: "rival-hoenn-1" });
  const turn=client.api("move", { choice: "move 1" }); // Let the opponent attack before winning.
  const saved=turn.player.party.find(c=>c.id==="qa-0").condition;
  // The battle Pokémon is scaled to the cap, so compare the share of HP left.
  assert.ok(Math.abs(saved.hp/saved.maxhp-turn.battle.self.hp/turn.battle.self.maxhp)<0.03,"returned HP must match the current battle turn");
  const result = client.api("move", { choice: "move 2" });
  assert.equal(result.battle.winner, "JourneyQA");
  return { store, client };
}

test("Guest healing and passive recovery survive reads and reloads after a finished Hoenn battle", () => {
  const { store, client } = finishedGuestBattle();
  const before = JSON.parse(store.getItem(GUEST_KEY)).player;
  assert.ok(before.party[0].cond.pp.psychic < 10);
  client.api("center/heal", {}); // the first visit of the day is free
  for (const path of ["me", "battle", "me"]) createGuestClient(store).api(path);
  let saved = JSON.parse(store.getItem(GUEST_KEY)).player;
  assert.equal(
    saved.party[0].cond,
    undefined,
    "the old battle must not undo a Center heal",
  );
  assert.equal(saved.items.centervoucher, before.items.centervoucher);
  const data = JSON.parse(store.getItem(GUEST_KEY));
  data.player.party[0].cond = {
    hp: 1,
    maxhp: 345,
    pp: { psychic: 0 },
    at: Date.now() - 15 * 60 * 1000,
  };
  store.setItem(GUEST_KEY, JSON.stringify(data));
  const stamp = data.player.party[0].cond.at;
  client.api("me");
  client.api("battle");
  saved = JSON.parse(store.getItem(GUEST_KEY)).player;
  assert.equal(
    saved.party[0].cond.at,
    stamp,
    "viewing an ended battle must not reset recovery time",
  );
  assert.ok(conditionNow(saved.party[0], Date.now(), Dex.mod("gen4")).hp > 1);
});

test("Guest League entry heals once and preserves that heal instead of restoring the preceding battle", () => {
  const { store, client } = finishedGuestBattle();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  data.player.badges.push(...regionBadges("hoenn").map((b) => b.id));
  data.player.trainerBattles.rival.done.push(
    ...rivalStepsOf("hoenn")
      .filter((t) => t.kind === "rival" && t.id !== "hoenn-steven")
      .map((t) => t.id),
  );
  data.player.trainerBattles.trainers ??= {};
  for (const t of trainersAt("hoenn-victory-road")) data.player.trainerBattles.trainers[t.id] = { wins: 1 };
  store.setItem(GUEST_KEY, JSON.stringify(data));
  const tickets = data.player.tickets;
  client.api("league/start", {});
  const loaded = createGuestClient(store).api("me");
  const saved = JSON.parse(store.getItem(GUEST_KEY)).player;
  assert.equal(saved.party[0].cond, undefined);
  assert.equal(loaded.tickets, tickets - 1);
  assert.equal(loaded.leagueRun.region, "hoenn");
  const started = client.api("trainer/battle", { id: "hoenn-sidney" });
  assert.equal(started.battle.self.hp, started.battle.self.maxhp);
  assert.ok(
    started.battle.request.active[0].moves.every((m) => m.pp === m.maxpp),
  );
});

test("League status and previous outcomes stay with their own region, including legacy Kanto runs", () => {
  const p = {
    regionsOpen: ["johto", "hoenn"],
    currentRegion: "johto",
    leagueRun: { active: true, region: "hoenn", step: 3 },
    teamIds: [],
  };
  assert.equal(leagueInfo(p, "hoenn").active, true);
  assert.equal(leagueInfo(p, "hoenn").step, 3);
  assert.equal(leagueInfo(p, "johto").active, false);
  assert.equal(leagueInfo(p, "johto").step, 0);
  p.leagueRun = { active: false, region: "hoenn", outcome: "lost" };
  assert.equal(leagueInfo(p, "hoenn").last, "lost");
  assert.equal(leagueInfo(p, "johto").last, null);
  p.leagueRun = { active: true, step: 2 };
  assert.equal(leagueInfo(p, "kanto").active, true);
  assert.equal(leagueInfo(p, "hoenn").active, false);
});

test("all legacy partial trainer-record shapes render Hoenn rivals, Gyms and League without mutation", () => {
  for (const record of [
    {},
    { trainers: {} },
    { rival: {} },
    { rival: { done: [] } },
  ]) {
    const p = {
      regionsOpen: ["johto", "hoenn"],
      trainerBattles: record,
      badges: regionBadges("hoenn").map((b) => b.id),
      teamIds: [],
    };
    const before = JSON.stringify(p);
    for (const place of [
      "hoenn-route-103",
      "rustboro-gym",
      "hoenn-pokemon-league",
      "hoenn-meteor-falls",
    ])
      assert.doesNotThrow(() => trainerList(p, place));
    assert.equal(trainerStatus(p, "rival-hoenn-1").state, "ready");
    assert.equal(JSON.stringify(p), before);
  }
});

test("Hoenn Safari discovery and search species exclude expansion tables until Champion, and update immediately", () => {
  const area = areaFor("hoenn-safari-zone"),
    p = { regionsOpen: ["johto", "hoenn"] };
  const before = speciesAt(area, p);
  const post = speciesAt(area, { ...p, regionChampions: ["hoenn"] });
  const extras = post.filter((s) => !before.includes(s));
  assert.ok(extras.length > 0);
  assert.ok(availableTables(area, p).every((t) => !t.requiresChampion));
  for (const s of extras) assert.ok(!speciesAt(area, p).includes(s));
  p.regionChampions = ["hoenn"];
  assert.deepEqual(speciesAt(area, p), post);
  assert.deepEqual(speciesAt(area, { simulated: true }), post);
});

const online = createRequire(import.meta.url)("pokemon-showdown");
for (const [name, Cls] of [
  ["Local", Battle],
  ["Account", online.Battle],
]) {
  test(`${name}: Hoenn species-specific held boosts use Gen III effects`, () => {
    const stats = (species,item) => {
      const b=new Cls({formatid:"gen4customgame",seed:[1,2,3,4]});
      b.setPlayer("p1",{name:"QA",team:[{species,level:50,moves:["splash"],item,nature:"Serious",ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31}}]});
      b.setPlayer("p2",{name:"Foe",team:[{species:"Magikarp",level:5,moves:["splash"]}]});
      try {return [b.p1.active[0].getStat("spa"),b.p1.active[0].getStat("spd")];}finally{b.destroy();}
    };
    const clamperl=stats("Clamperl","");
    assert.equal(stats("Clamperl","deepseatooth")[0],clamperl[0]*2);
    assert.equal(stats("Clamperl","deepseascale")[1],clamperl[1]*2);
    for(const species of ["Latias","Latios"]){
      const base=stats(species,"");
      assert.deepEqual(stats(species,"souldew"),base.map(n=>Math.floor(n*1.5)));
    }
    assert.deepEqual(stats("Pikachu","souldew"),stats("Pikachu",""));
  });
  test(`${name}: a trainer-consumed White Herb stays spent after a turn or forfeit, while practice restores ownership`, () => {
    function battle() {
      const b = new Cls({ formatid: "gen4customgame", seed: [1, 2, 3, 4] });
      b.setPlayer("p1", {
        name: "QA",
        team: [
          {
            species: "Mewtwo",
            level: 30,
            moves: ["psychic"],
            item: "whiteherb",
            rivalsId: "owned",
          },
        ],
      });
      b.setPlayer("p2", {
        name: "Rival",
        team: [
          {
            species: "Mightyena",
            ability: "Intimidate",
            level: 30,
            moves: ["tackle"],
          },
        ],
      });
      b.makeChoices("move 1", "move 1");
      assert.equal(b.p1.active[0].item, "");
      return b;
    }
    for (const action of ["turn", "forfeit", "practice"]) {
      const b = battle(),
        p = { party: [{ id: "owned", heldItem: "whiteherb" }], money: 100 };
      const e = {
        kind: action === "practice" ? "practice" : "trainer",
        trainerId: "rival-hoenn-1",
        battle: b,
        settled: false,
      };
      try {
        if (action === "forfeit") forfeitTrainer(p, e);
        else settleTrainerResult(p, e, () => 1);
        assert.equal(
          p.party[0].heldItem,
          action === "practice" ? "whiteherb" : null,
        );
      } finally {
        b.destroy();
      }
    }
  });
}
