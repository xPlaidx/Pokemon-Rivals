import test from "node:test";
import assert from "node:assert/strict";
import { Dex } from "@pkmn/sim";
import { createGuestClient, GUEST_KEY } from "../src/guest.js";
import { setup, battleChoice } from "./test-support/hoenn-journey.js";
import { gymLeadersOf, gymTrainersAt, trainerStatus, beginTrainerBattle, awardTrainerWin, endGymRun, recordTrainerLoss } from "../shared/trainers.js";
import { regionBadges } from "../shared/region-progress.js";
import { conditionNow, conditionLater, healOutsideBattle } from "../shared/condition.js";
import { applyParty, releasePokemon } from "../shared/storage.js";
import { tradeBlock } from "../shared/trades.js";
const dex = Dex.mod("gen3");
function fixture(region = "kanto", badges = []) {
  const { store, client } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player, { currentRegion: region, regionsOpen: ["johto", "hoenn"], badges,
    pokedex: { seen: [], caught: Array.from({length: 80}, (_,i) => `qa-${i}`) } });
  store.setItem(GUEST_KEY, JSON.stringify(data));
  return { store, client, read: () => JSON.parse(store.getItem(GUEST_KEY)).player };
}
function win(client, id) {
  let b = client.api("trainer/battle", { id }).battle;
  for (let i = 0; !b.ended && i < 160; i++) b = client.api("move", { choice: battleChoice(b) }).battle;
  assert.equal(b.winner, "JourneyQA");
  return b;
}
test("all 24 Gyms enforce every step in both ordinary and simulated runs", () => {
  for (const region of ["kanto", "johto", "hoenn"]) for (const leader of gymLeadersOf(region)) for (const simulated of [false, true]) {
    const f = fixture(region, regionBadges(region).filter(b => b.id !== leader.badge).map(b => b.id));
    const p = f.read(); p.simulated = simulated;
    const trainers = gymTrainersAt(leader.id), steps = [...trainers, leader];
    for (let i = 0; i < steps.length; i++) {
      assert.equal(trainerStatus(p, steps[i].id).state, "ready", steps[i].id);
      for (const later of steps.slice(i + 1)) assert.equal(trainerStatus(p, later.id).state, "locked");
      beginTrainerBattle(p, steps[i].id, Date.now(), dex);
      awardTrainerWin(p, { trainerId: steps[i].id, party: steps[i].party }, [], () => 0);
      assert.equal(p.gymRun.step, i + 1);
    }
    assert.equal(p.gymRun.active, false);
    assert.equal(p.gymRun.outcome, "won");
    assert.ok(p.badges.includes(leader.badge));
  }
});
test("Guest run resumes after reload, uses manual items and holds HP/PP/status with a fixed party", () => {
  const f = fixture("kanto", ["boulder"]), first = gymTrainersAt("cerulean-gym")[0];
  win(f.client, first.id);
  const after = f.read(), raw = JSON.parse(f.store.getItem(GUEST_KEY));
  const c = raw.player.party[0], now = Date.now();
  c.cond = { hp: 1, maxhp: conditionNow(c, now, dex).maxhp, pp: { psychic: 1 }, status: "par", statusUntil: now + 100, at: now, hold: true };
  raw.player.items = { ...raw.player.items, potion: 2, ether: 1, fullheal: 1 };
  f.store.setItem(GUEST_KEY, JSON.stringify(raw));
  const resumed = createGuestClient(f.store), p = resumed.api("me");
  assert.equal(p.gymRun.step, 1);
  assert.equal(conditionLater(p.party[0].condition, now + 86400000).hp, 1);
  assert.equal(conditionLater(p.party[0].condition, now + 86400000).status, "par");
  assert.equal(conditionNow(f.read().party[0], now + 86400000, dex).hp, 1);
  assert.equal(conditionNow(f.read().party[0], now + 86400000, dex).status, "par");
  const healed = resumed.api("items/heal", { id: c.id, item: "potion" });
  assert.equal(healed.party[0].condition.hp, 21);
  assert.ok(f.read().party[0].cond.hold);
  resumed.api("items/heal", { id: c.id, item: "ether", move: "psychic" });
  resumed.api("items/heal", { id: c.id, item: "fullheal" });
  assert.equal(f.read().items.potion, 1);
  assert.equal(f.read().party[0].cond.pp.psychic, 10);
  assert.equal(f.read().party[0].cond.status, undefined);
  const locked = JSON.stringify(f.read());
  assert.throws(() => resumed.api("party", { ids: after.teamIds.slice(1) }), /party is locked/);
  for (const path of ["battle", "expedition", "center/heal", "idle/start", "league/start", "safari/start", "quests/encounter", "mart/buy"])
    assert.throws(() => resumed.api(path, {}), /Gym run/);
  assert.equal(JSON.stringify(f.read()), locked);
  assert.match(tradeBlock(f.read(), c.id), /Gym/);
  assert.throws(() => releasePokemon(f.read(), [c.id]), /Gym/);
  resumed.api("gym/abandon", {});
  const ended = f.read();
  assert.equal(ended.gymRun.outcome, "left");
  assert.equal(ended.party[0].cond.hold, undefined);
  assert.equal(ended.gymRun.active, false);
  assert.equal(trainerStatus(ended, first.id).state, "ready");
  assert.equal(trainerStatus(ended, "cerulean-gym").state, "locked");
  assert.deepEqual(ended.badges, ["boulder"]);
});
test("loss resets every trainer and a complete retry awards the badge once", () => {
  const f = fixture("kanto", ["boulder"]), [first, second] = gymTrainersAt("cerulean-gym");
  win(f.client, first.id);
  f.client.api("trainer/battle", { id: second.id });
  f.client.api("flee", {});
  assert.equal(f.read().gymRun.outcome, "lost");
  assert.equal(trainerStatus(f.read(), first.id).state, "ready");
  f.client.api("items/heal", { item: "centervoucher" });
  win(f.client, first.id); win(f.client, second.id); win(f.client, "cerulean-gym");
  const p = f.read();
  assert.equal(p.gymRun.outcome, "won");
  assert.equal(p.badges.filter(b => b === "cascade").length, 1);
  createGuestClient(f.store).api("battle");
  assert.equal(f.read().trainerBattles.trainers["cerulean-gym"].wins, 1);
});
test("rematches repeat trainers, charge only at entry and preserve badges on departure", () => {
  const f = fixture("kanto", regionBadges("kanto").map(b => b.id)), p = f.read();
  const trainers = gymTrainersAt("cerulean-gym"), before = p.tickets;
  beginTrainerBattle(p, trainers[0].id, Date.now(), dex);
  assert.equal(p.tickets, before - 1);
  awardTrainerWin(p, {trainerId: trainers[0].id, party: trainers[0].party}, [], () => 0);
  endGymRun(p, "left");
  assert.equal(p.badges.length, 8);
  assert.equal(trainerStatus(p, trainers[0].id).state, "ready");
  beginTrainerBattle(p, trainers[0].id, Date.now(), dex);
  for (const t of trainers) {
    if (t !== trainers[0]) beginTrainerBattle(p, t.id, Date.now(), dex);
    awardTrainerWin(p, {trainerId: t.id, party:t.party}, [], () => 0);
  }
  assert.equal(trainerStatus(p, "cerulean-gym").ticket, false);
  beginTrainerBattle(p, "cerulean-gym", Date.now(), dex);
  assert.equal(p.tickets, before - 2);
  recordTrainerLoss(p, {trainerId:"cerulean-gym"});
  assert.equal(p.gymRun.active, false);
  assert.equal(p.badges.length, 8);
});

test("hatching during a run preserves empty party slots", async () => {
  const { addEgg, hatchEgg } = await import("../shared/eggs.js");
  const f = fixture(), p = f.read(); p.teamIds = p.teamIds.slice(0, 3);
  const first = gymTrainersAt("pewter-gym")[0];
  beginTrainerBattle(p, first.id, Date.now(), dex);
  const ids = [...p.teamIds], egg = addEgg(p, {species:"Pidgey",tier:"common"});
  const mon = hatchEgg(p, egg);
  assert.ok(p.party.some(c => c.id === mon.id));
  assert.deepEqual(p.teamIds, ids);
});

test("held fainted conditions also stay fainted on the client clock", () => {
  const p = fixture().read(), c = p.party[0], now = Date.now();
  c.cond = { hp: 0, maxhp: 100, at: now, hold: true, pp: {} };
  const k = conditionNow(c, now, dex);
  assert.equal(conditionLater(k, now + 86400000).hp, 0);
  assert.equal(conditionLater(k, now + 86400000).fainted, true);
});
