import { daycareEggMovesOf } from "./eggs.js";
import { catalog, speciesData, tutorMoveIds } from "./game-data.js";
import { ITEMS, PROJECTS, projectLock } from "./items.js";
import { buildItemOk, buildMovePool, itemsOwned } from "./builds.js";
import { TOWER_SHOP, towerOpen } from "./battle-tower.js";
import { MART, TM_MOVES, canLearnTM, machineMoves, martLock, martRemaining } from "./mart.js";
import { itemAvailable, itemRegion } from "./region-content.js";
import { isRetiredItem } from "./retired-items.js";
import { HMS, hmId } from "./mart-data.js";
import { HOENN_HMS } from "./hoenn-hms.js";
import { SINNOH_HMS } from "./sinnoh-hms.js";
import { regionBadges } from "./region-progress.js";
import { regionOpen } from "./region-content.js";
import { wildHeldTable } from "./wild-held.js";

const nameOf = id => ITEMS[id]?.name || id;
const priorRegion = { johto: "Kanto", hoenn: "Johto", sinnoh: "Hoenn" };
const capital = name => name[0].toUpperCase() + name.slice(1);
function shopRequirement(player, id) {
  if (!itemAvailable(player, id)) {
    const region = itemRegion(id);
    return `Open ${capital(region)}: become ${priorRegion[region]} Champion, then choose your next partner.`;
  }
  const lock = martLock(player, id);
  if (lock?.startsWith("Oak: ") && MART[id]?.project) {
    const project = PROJECTS.find(entry => entry.id === MART[id].project);
    if (project) {
      const gate = projectLock(player, project);
      const need = Math.max(0, project.cost - (player.oak?.projects?.[project.id] || 0));
      return `Oak’s Lab → ${project.name}. ${gate ? `Requirement: ${gate}. ` : ""}${need ? `Contribute ${need.toLocaleString("en-US")} more research points.` : "Complete the research requirements."}`;
    }
  }
  if (lock) return lock.startsWith("Badge ") ? `Earn Badge ${lock.slice(6)}.` :
    lock.startsWith("Trainer Lv. ") ? `Reach ${lock}.` : lock.endsWith("Champion") ? `${lock}.` : `Unlock: ${lock}.`;
  if (player.itemUnlocks?.[id] === false) return "The game hasn’t unlocked this listing for your trainer.";
  if (martRemaining(player, id) <= 0) return "Your purchase limit is used up. Wait for the shop to restock.";
  return null;
}
function martSource(player, id) {
  const lock = shopRequirement(player, id);
  return lock ? { text: lock, ...(martLock(player, id)?.startsWith("Oak: ") && MART[id].project ? { project: MART[id].project } : {}) } : { shop: "mart", id, text: `Pokémart · ₽${MART[id].price.toLocaleString("en-US")}` };
}
let wildIndex;
function wildCarriers(id) {
  if (!wildIndex) {
    wildIndex = new Map();
    for (const mon of Object.values(catalog.pokemon)) for (const held of wildHeldTable(mon.name)) {
      if (!ITEMS[held.item]) continue;
      const names = wildIndex.get(held.item) || [];
      if (names.length < 3 && !names.includes(mon.name)) names.push(mon.name);
      wildIndex.set(held.item, names);
    }
  }
  return wildIndex.get(id);
}
export function heldItemAcquisition(player, id) {
  if (isRetiredItem(player, id)) return { text: "This item is no longer available in Rivals." };
  if (buildItemOk(player, id)) return null;
  const item = ITEMS[id];
  if (!item || item.kind !== "held" || item.valuable) return { text: "This item can’t be used in a saved Rivals build." };
  if (itemsOwned(player, id) > 0 && !itemAvailable(player, id)) return { text: shopRequirement(player, id) };
  const mart = MART[id] ? martSource(player, id) : null;
  if (mart?.shop) return mart;
  const bp = TOWER_SHOP[id]?.bp;
  if (bp && towerOpen(player)) return { id, shop: "bp", text: `BP Shop · ${bp} BP` };
  const carriers = wildCarriers(id);
  if (carriers?.length) return { text: `${mart && !/Battle Tower prize/i.test(mart.text) ? `${mart.text} ` : ""}Wild ${carriers.join(", ")} can carry this item.` };
  if (mart && !/Battle Tower prize/i.test(mart.text)) return mart;
  if (bp) return { text: `Become Kanto Champion to open the Battle Frontier BP Shop (${bp} BP).` };
  return { text: itemAvailable(player, id) ? "No source for this item could be verified in Rivals." : shopRequirement(player, id) };
}
// Planner and game use the same full Gen IV catalog, expanded tutor data,
// and Rivals machine compatibility. Pre-evolution moves are not teachable
// again on the evolved specimen unless already learned.
const parents = new Map();
for (const species of Object.values(catalog.pokemon)) for (const evolution of species.evolutions || []) {
  const child = speciesData(evolution.target);
  if (child) parents.set(child.id, [...(parents.get(child.id) || []), species]);
}
function directMoveIds(data, form) {
  if (!data) return [];
  return [...(data.levelUp || []).map(row => row.move), ...tutorMoveIds(data.name, form),
    ...Object.keys(TM_MOVES).filter(tm => canLearnTM(data.name, tm, form)).map(tm => TM_MOVES[tm]),
    ...daycareEggMovesOf(data.name,form)];
}
const movePools = new WeakMap();
function movePaths(mon) {
  const data = speciesData(mon.species, mon.form);
  if (!data) return { direct: new Set(), inherited: new Map() };
  if (movePools.has(data)) return movePools.get(data);
  const direct = new Set(directMoveIds(data, mon.form));
  const inherited = new Map(), seen = new Set([data.id]);
  const visit = child => {
    for (const parent of parents.get(child.id) || []) {
      if (seen.has(parent.id)) continue;
      seen.add(parent.id);
      for (const move of directMoveIds(parent)) if (!direct.has(move) && !inherited.has(move)) inherited.set(move, parent.name);
      visit(parent);
    }
  };
  visit(data);
  const result = { direct, inherited };
  movePools.set(data, result);
  return result;
}
export function plannerMoveOptions(mon) {
  const { direct, inherited } = movePaths(mon);
  return { direct: [...new Set([...buildMovePool(mon), ...(mon.pendingMoves || []), ...direct])].filter(id => Object.hasOwn(catalog.moves,id)),
    inherited: [...inherited.keys()].filter(id => Object.hasOwn(catalog.moves,id)) };
}
export function moveAcquisition(player, mon, id) {
  if (buildMovePool(mon, player).includes(id)) return null;
  const data = speciesData(mon.species, mon.form);
  const level = Math.min(...(data?.levelUp || []).filter(row => row.move === id).map(row => row.level));
  const canTutor = tutorMoveIds(mon.species, mon.form).includes(id);
  const machines = Object.keys(TM_MOVES).filter(key => TM_MOVES[key] === id && canLearnTM(mon.species, key, mon.form));
  if (level <= mon.level || mon.pendingMoves?.includes(id)) return { text: "Teach this in Move Learner → Learned." };
  if (canTutor) return { text: "Teach this in Move Learner → Tutor. No item needed." };
  const owned = machineMoves(player, mon, new Set(buildMovePool(mon, player))).find(row => row.id === id && row.hm);
  if (owned) return { teach: owned.item, text: `You own ${nameOf(owned.item)}.` };
  const listed = machines.filter(key => MART[key]).map(key => ({ key, ...martSource(player,key) }));
  const available = listed.find(source => source.shop);
  if (available) return { id: available.id, shop: available.shop,
    text: `${nameOf(available.key)} · ₽${MART[available.key].price.toLocaleString("en-US")}. Unlock it to use this move immediately.` };
  if (Number.isFinite(level)) return { text: `Reach Lv. ${level} with this Pokémon, then learn it on level-up or in Move Learner.` };
  if (listed.length) return { ...(listed[0].project ? { project: listed[0].project } : {}), text: `${nameOf(listed[0].key)}: ${listed[0].text}` };
  if (machines.length) {
    const machine = machines[0];
    if (!itemAvailable(player,machine)) return { text: shopRequirement(player,machine) };
    if (ITEMS[machine]?.kind === "hm") {
      const number = HMS.find(([n]) => hmId(n) === machine)?.[2];
      const hoenn = regionOpen(player, "hoenn") && HOENN_HMS.find(([key]) => key === machine)?.[1];
      const sinnoh = SINNOH_HMS.find(entry => entry.id === machine)?.badgeName;
      const badge = sinnoh || (machine === "hm_whirlpool" ? "Glacier Badge" : null) ||
        (hoenn && regionBadges("hoenn").find(entry => entry.id === hoenn)?.name) ||
        (number && regionBadges("kanto").find(entry => entry.number === number)?.name);
      if (badge) return { text: `Earn the ${badge} to get ${nameOf(machine)}, then teach it in Move Learner.` };
    }
    return { text: `Find ${nameOf(machine)}, then teach it in Move Learner.` };
  }
  if (id === "volttackle" && daycareEggMovesOf(mon.species, mon.form).includes(id))
    return { text: "Breed a Pichu egg from a Pikachu or Raichu holding a Light Ball, or train with a partner that has Volt Tackle equipped." };
  if (daycareEggMovesOf(mon.species, mon.form).includes(id))
    return { text: "Train with a partner that has this move equipped in the Day Care, or hatch a Pokémon that knows it." };
  const ancestor = movePaths(mon).inherited.get(id);
  if (ancestor) return { text: `Teach ${catalog.moves[id].name} to ${ancestor} before evolving. It can’t be taught to this ${data.name}.` };
  return { text: "Not a verified move for this Pokémon under Rivals’ Gen 4 rules." };
}
