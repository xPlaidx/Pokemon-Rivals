import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { Battle as AppBattle } from "@pkmn/sim";
import { applyCustomSimItemsTo } from "../shared/custom-sim-items.js";
import { PROJECTS, PROJECT_TRACKS, PROJECT_BONUS, ITEMS, projectLock, projectReady, ensureItems, prepareBattleItem, battleUsable, lockBattleItem } from "../shared/items.js";
import { MART, buyItem, sellItem, sellPrice } from "../shared/mart.js";
import { trainerThreshold } from "../shared/trainer-progress.js";
import { trainerStatus, vsSeekerFree, REMATCH_COOLDOWN_MS } from "../shared/trainers.js";
import { gameDay } from "../shared/reset-clock.js";
import { createGuestClient } from "../src/guest.js";
import { KANTO_DEX_IDS as KANTO_SET } from "../shared/kanto-dex.js";

const KANTO_DEX_IDS = [...KANTO_SET];

const online = createRequire(import.meta.url)("pokemon-showdown");
applyCustomSimItemsTo(online.Dex);

// ---------------------------------------------------------------- VS Seeker
const project = PROJECTS.find((g) => g.id === "vsseeker");
const noon = Date.parse("2026-12-02T18:00:00Z");

test("VS Seeker research is an Oak project that sits after the Pokémon Center partnership", () => {
  assert.ok(project);
  assert.equal(project.requires, "center");
  assert.ok(PROJECT_TRACKS.find((t) => t.id === "supplies").ids.includes("vsseeker"));
  assert.ok(project.cost > PROJECTS.find((g) => g.id === "center").cost, "dearer than the project it follows");
  assert.deepEqual(PROJECT_BONUS.vsseeker, { tickets: 1 });
  assert.equal(MART.vsseeker, undefined, "it is a research unlock, not a shop item");
  assert.equal(ITEMS.itemfinder, undefined, "Itemfinder stays out of the game");
});

function seekerPlayer(over = {}) {
  const p = {
    name: "Seeker",
    party: [{ id: "a", species: "Bulbasaur", level: 5, xp: 0 }],
    teamIds: ["a"],
    tickets: 0, balls: 0, great: 0, research: 0, money: 0,
    items: {}, badges: ["a", "b", "c", "d"],
    pokedex: { caught: [...KANTO_DEX_IDS].slice(0, 80), seen: [] },
    trainer: { xp: trainerThreshold(40), sources: {} },
    oak: { projects: {}, trades: {} },
    ...over,
  };
  for (const id of ["supplies", "center", "vsseeker"]) p.oak.projects[id] = PROJECTS.find((g) => g.id === id).cost;
  return p;
}

test("the VS Seeker needs the Center project, level 30, 60 Pokédex entries and 4 badges", () => {
  const p = seekerPlayer();
  assert.equal(projectLock(p, project), null);
  assert.equal(projectReady(p, "vsseeker"), true);
  const noCenter = seekerPlayer();
  delete noCenter.oak.projects.center;
  assert.match(projectLock(noCenter, project), /Pokémon Center partnership/);
  assert.match(projectLock(seekerPlayer({ badges: ["a", "b", "c"] }), project), /badge/);
  assert.match(projectLock(seekerPlayer({ trainer: { xp: trainerThreshold(29), sources: {} } }), project), /Trainer Lv\. 30/);
  assert.match(projectLock(seekerPlayer({ pokedex: { caught: KANTO_DEX_IDS.slice(0, 59), seen: [] } }), project), /60 Pokédex/);
});

test("it frees one rematch a day, only once the research is finished, and not for Simulator accounts", () => {
  const p = seekerPlayer();
  assert.equal(vsSeekerFree(p, noon), true);
  p.vsSeeker = { day: gameDay(noon) };
  assert.equal(vsSeekerFree(p, noon), false, "used today");
  assert.equal(vsSeekerFree(p, noon + 24 * 3600 * 1000), true, "back the next day");
  const unfinished = seekerPlayer();
  unfinished.oak.projects.vsseeker = project.cost - 50;
  assert.equal(vsSeekerFree(unfinished, noon), false);
  assert.equal(vsSeekerFree(seekerPlayer({ simulated: true }), noon), false, "Simulator accounts never pay tickets anyway");
});

function guest() {
  let raw;
  const store = { getItem: () => raw || null, setItem: (k, v) => (raw = v) };
  const c = createGuestClient(store, { simulated: false });
  c.start("Bulbasaur");
  const edit = (fn) => {
    const d = JSON.parse(raw);
    fn(d);
    raw = JSON.stringify(d);
  };
  edit((d) => {
    d.player.party[0].level = 100;
    d.player.trainerBattles = { version: 1, trainers: {}, rival: { done: ["champion"] } };
    d.player.trainer = { ...d.player.trainer, xp: trainerThreshold(40) };
    d.player.pokedex = { ...d.player.pokedex, caught: KANTO_DEX_IDS.slice(0, 80) };
    d.player.badges = ["a", "b", "c", "d"];
    d.player.oak = { projects: {}, trades: {}, bonuses: {} };
    for (const id of ["supplies", "center", "vsseeker"]) d.player.oak.projects[id] = PROJECTS.find((g) => g.id === id).cost;
  });
  return { c, edit, read: () => JSON.parse(raw).player };
}
// Win a route trainer once, then wind its cooldown back so it is ready for a rematch.
function rematchable(g, id) {
  g.c.api("trainer/battle", { id });
  g.c.api("flee", {});
  g.edit((d) => {
    d.player.trainerBattles.trainers[id] = { wins: 1, losses: 0, lastWin: Date.now() - REMATCH_COOLDOWN_MS - 1000 };
  });
}

test("a rematch with the VS Seeker costs no ticket the first time each day, then a ticket", () => {
  const g = guest();
  rematchable(g, "bug-catcher-doug");
  rematchable(g, "bug-catcher-rick");
  g.edit((d) => (d.player.tickets = 1));
  const listed = trainerStatus(g.read(), "bug-catcher-doug");
  assert.equal(listed.ticket, false);
  assert.equal(listed.seeker, true);
  g.c.api("trainer/battle", { id: "bug-catcher-doug" });
  assert.equal(g.read().tickets, 1, "the VS Seeker paid");
  assert.equal(g.read().vsSeeker.day, gameDay());
  g.c.api("flee", {});
  const second = trainerStatus(g.read(), "bug-catcher-rick");
  assert.equal(second.ticket, true, "the next rematch the same day needs a ticket");
  assert.equal(second.seeker, undefined);
  g.c.api("trainer/battle", { id: "bug-catcher-rick" });
  assert.equal(g.read().tickets, 0);
  g.c.api("flee", {});
});

test("with no tickets left, the day's VS Seeker rematch still goes ahead; later ones are refused", () => {
  const g = guest();
  rematchable(g, "bug-catcher-doug");
  rematchable(g, "bug-catcher-rick");
  g.edit((d) => (d.player.tickets = 0));
  g.c.api("trainer/battle", { id: "bug-catcher-doug" });
  g.c.api("flee", {});
  assert.throws(() => g.c.api("trainer/battle", { id: "bug-catcher-rick" }), /ticket/);
});

test("without the research a rematch costs a ticket as before", () => {
  const g = guest();
  rematchable(g, "bug-catcher-doug");
  g.edit((d) => {
    d.player.tickets = 2;
    delete d.player.oak.projects.vsseeker;
  });
  const listed = trainerStatus(g.read(), "bug-catcher-doug");
  assert.equal(listed.ticket, true);
  g.c.api("trainer/battle", { id: "bug-catcher-doug" });
  assert.equal(g.read().tickets, 1);
  assert.equal(g.read().vsSeeker, undefined);
});

// ------------------------------------------------------------ Fiwapa Berry
test("the Fiwapa Berry is one held berry that stands in for Figy, Wiki, Mago, Aguav and Iapapa", () => {
  const item = ITEMS.fiwapaberry;
  assert.equal(item.name, "Fiwapa Berry");
  assert.equal(item.kind, "held");
  assert.equal(item.consumable, true);
  for (const old of ["figyberry", "wikiberry", "magoberry", "aguavberry", "iapapaberry"]) {
    assert.equal(ITEMS[old], undefined, `${old} was never an item in the game`);
    assert.equal(MART[old], undefined, old);
  }
  // Not a name the games already use for a berry.
  const real = ["cheri","chesto","pecha","rawst","aspear","leppa","oran","persim","lum","sitrus","figy","wiki","mago","aguav","iapapa","razz","bluk","nanab","wepear","pinap","pomeg","kelpsy","qualot","hondew","grepa","tamato","cornn","magost","rabuta","nomel","spelon","pamtre","watmel","durin","belue","liechi","ganlon","salac","petaya","apicot","lansat","starf","enigma","micle","custap","jaboca","rowap"];
  assert.ok(!real.includes("fiwapa"));
});

test("it is stocked by Oak's orchard like the other berries and sells back for less than it costs", () => {
  assert.deepEqual({ ...MART.fiwapaberry }, { section: "held", price: 1000, project: "orchard" });
  const p = {
    name: "Shop", party: [], teamIds: [], money: 10000, tickets: 0, items: {}, research: 0,
    trainer: { xp: trainerThreshold(50), sources: {} }, badges: ["a", "b", "c", "d", "e", "f", "g", "h"],
    pokedex: { caught: [...KANTO_DEX_IDS].slice(0, 150), seen: [] },
    oak: { projects: {}, trades: {} },
  };
  assert.throws(() => buyItem(p, "fiwapaberry", 1), /./, "locked until the orchard is finished");
  for (const id of ["supplies", "orchard"]) p.oak.projects[id] = PROJECTS.find((g) => g.id === id).cost;
  buyItem(p, "fiwapaberry", 2);
  assert.equal(p.items.fiwapaberry, 2);
  assert.ok(MART.fiwapaberry.price > sellPrice("fiwapaberry"));
  const before = p.money;
  sellItem(p, "fiwapaberry", 1);
  assert.equal(p.money - before, 200);
});

const sets = (item) => ({
  hurt: [{ name: "Tank", species: "Snorlax", moves: ["recover"], item, nature: "Bold", level: 50, ability: "Immunity", evs: { hp: 0 } }],
  foe: [{ name: "Foe", species: "Machamp", moves: ["splash"], level: 50, ability: "No Guard" }],
});
for (const [label, make] of [
  ["the bundled engine", (opts) => new AppBattle(opts)],
  ["the server's engine", (opts) => new online.Battle(opts)],
]) {
  test(`the Fiwapa Berry heals a quarter of max HP at half HP or less, once, with no confusion (${label})`, () => {
    const b = make({ formatid: "gen4customgame" });
    const { hurt, foe } = sets("Fiwapa Berry");
    b.setPlayer("p1", { name: "A", team: hurt.map((s) => ({ ...s })) });
    b.setPlayer("p2", { name: "B", team: foe });
    const mon = b.p1.pokemon[0];
    assert.equal(mon.item, "fiwapaberry");
    // Above half: nothing happens.
    mon.sethp(Math.floor(mon.maxhp / 2) + 5);
    b.makeChoices("move 1", "move 1");
    assert.equal(mon.item, "fiwapaberry", "still held while above half HP");
    // At or below half: eaten at the end of the turn.
    mon.sethp(Math.floor(mon.maxhp / 2) - 10);
    const hp = mon.hp;
    b.makeChoices("move 1", "move 1");
    assert.equal(mon.item, "", "eaten");
    assert.equal(mon.ateBerry, true);
    assert.ok(mon.hp >= hp + Math.floor(mon.maxhp / 4) - 1, `healed a quarter (${hp} -> ${mon.hp} of ${mon.maxhp})`);
    assert.equal(mon.volatiles.confusion, undefined, "Bold dislikes spicy food, but this berry never confuses");
  });
}

test("it works as a battle item from the Bag: a quarter of max HP, only for a hurt Pokémon", () => {
  assert.equal(battleUsable("fiwapaberry"), true);
  const b = new online.Battle({ formatid: "gen4customgame" });
  const { hurt, foe } = sets(undefined);
  hurt[0].rivalsId = "a1";
  b.setPlayer("p1", { name: "A", team: hurt });
  b.setPlayer("p2", { name: "B", team: foe });
  const p = { name: "Egg", party: [], items: { fiwapaberry: 2 } };
  const mon = b.p1.pokemon[0];
  assert.throws(() => prepareBattleItem(p, b, "p1", { item: "fiwapaberry", id: "a1" }), /full HP/);
  mon.sethp(Math.floor(mon.maxhp / 3));
  const before = mon.hp;
  lockBattleItem(p, b, "p1", { item: "fiwapaberry", id: "a1" })();
  assert.equal(mon.hp - before, Math.floor(mon.maxhp / 4));
  assert.equal(p.items.fiwapaberry, 1);
});

test("saves that never had the old five berries are untouched, and the project list keeps its other ids", () => {
  const p = { items: { sitrusberry: 2, oranberry: 1, lumberry: 1 }, oak: { projects: {}, trades: {} }, party: [] };
  ensureItems(p);
  assert.deepEqual({ ...p.items }, { sitrusberry: 2, oranberry: 1, lumberry: 1 });
  for (const id of ["center", "orchard", "logistics", "revival", "knot"]) assert.ok(PROJECTS.some((g) => g.id === id), id);
});
