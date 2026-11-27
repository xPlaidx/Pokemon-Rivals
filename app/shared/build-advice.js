// Build advice for the Pokémon details page: up to three ways to build a Pokémon, each with a Nature, an EV spread, moves, a held
// item and an ability, plus how well the Pokémon you own fits each one.
//
// Where Smogon has written competitive sets for a species (shared/data/competitive-sets.json, built by
// scripts/build-competitive-sets.mjs) those are shown. They were written for Gen 3, where a move's TYPE decided whether it was
// physical or special; this game gives each move its own category (the Gen 4 split), so a move that ended up on the set's weaker
// stat is swapped out and the card says so. Items and moves the game does not have are dropped. Every other species gets builds
// worked out from its base stats and learnable moves. Nothing needs the network.
//
// Moves, learnsets and abilities are Platinum's now; the competitive sets are still Gen 3's. Rebuild them from Smogon's
// Gen 4 file (and revisit these rules) when that is taken up.
// Advice is for the FINAL form: an unevolved Pokémon is judged by what it grows into (and an Eevee shows its best builds across
// every Eeveelution it can become).
import { catalog, speciesData } from "./game-data.js";
import { natureEffect } from "./natures.js";
import { ITEMS } from "./items.js";
import competitive from "./data/competitive-sets.json" with { type: "json" };
import moveSplit from "./data/move-split.json" with { type: "json" };

export const MAX_BUILDS = 3;
const STATS = ["hp", "atk", "def", "spa", "spd", "spe"];
export const STAT_LABEL = { hp: "HP", atk: "Attack", def: "Defense", spa: "Sp. Atk", spd: "Sp. Def", spe: "Speed" };
export const SETS_CREDIT = "Competitive sets from Smogon";

// --- evolutions ---------------------------------------------------------------------------------------------------------
// Every final form a Pokémon can end up as (itself when it does not evolve).
export function finalForms(species, seen = new Set()) {
  const data = speciesData(species);
  if (!data || seen.has(data.id)) return [];
  seen.add(data.id);
  const next = (data.evolutions || []).filter((e) => speciesData(e.target) && !e.region); // Sinnoh's come with Sinnoh
  if (!next.length) return [data.name];
  return [...new Set(next.flatMap((e) => finalForms(e.target, seen)))];
}

// --- moves a species can learn ------------------------------------------------------------------------------------------
// What each species evolves from, so a move learned before evolving counts (Perish Song for Gengar, Wish for Raichu).
const parents = new Map();
for (const data of Object.values(catalog.pokemon)) for (const e of data.evolutions || []) {
  const child = speciesData(e.target);
  if (child && !parents.has(child.id)) parents.set(child.id, data);
}
const learnCache = new Map();
export function learnableMoves(species) {
  const data = speciesData(species);
  if (!data) return new Set();
  if (!learnCache.has(data.id)) {
    const moves = new Set();
    const seen = new Set();
    for (let d = data; d && !seen.has(d.id); d = parents.get(d.id)) {
      seen.add(d.id);
      for (const m of [...(d.levelUp || []), ...(d.gen3Learnable || [])]) if (catalog.moves[m.move]) moves.add(m.move);
    }
    learnCache.set(data.id, moves);
  }
  return learnCache.get(data.id);
}

// --- how good an attack is --------------------------------------------------------------------------------------------------
// Moves that are never a build's plain attack: one-off, conditional, fixed damage or needing a partner condition.
const SKIP = new Set(["explosion", "selfdestruct", "focuspunch", "dreameater", "hiddenpower", "frustration", "naturepower", "secretpower", "rollout", "iceball", "counter", "mirrorcoat", "endeavor", "snore", "spitup", "present", "magnitude", "psywave", "seismictoss", "nightshade", "sonicboom", "dragonrage", "superfang", "flail", "reversal", "painsplit", "bide", "mimic", "metronome", "sleeptalk", "uproar", "lowkick", "beatup", "falseswipe", "smellingsalt", "revenge", "furycutter", "triplekick", "snatch"]);
// How much of its power a move is really worth: a turn lost to recharging or charging, or a price paid for using it.
const DRAWBACK = {
  hyperbeam: 0.45, blastburn: 0.45, frenzyplant: 0.45, hydrocannon: 0.45,
  solarbeam: 0.4, skyattack: 0.4, skullbash: 0.4, razorwind: 0.4, fly: 0.55, dig: 0.6, dive: 0.55, bounce: 0.55,
  futuresight: 0.55, doomdesire: 0.6,
  overheat: 0.75, psychoboost: 0.8, outrage: 0.75, thrash: 0.75, petaldance: 0.75, eruption: 0.7, waterspout: 0.7,
  doubleedge: 0.8, takedown: 0.75, submission: 0.7,
};
const acc = (m) => (m.accuracy === true || m.accuracy == null ? 100 : m.accuracy);
const isAttack = (id) => {
  const m = catalog.moves[id];
  return !!m && m.category !== "Status" && m.power >= 50 && !SKIP.has(id);
};
function attackScore(id, types) {
  if (!isAttack(id)) return 0;
  const m = catalog.moves[id];
  return m.power * (acc(m) / 100) ** 1.5 * (types.includes(m.type) ? 1.5 : 1) * (DRAWBACK[id] ?? 1);
}
// What each attacking type is super effective against.
const STRONG = {
  Normal: [], Fire: ["Grass", "Ice", "Bug", "Steel"], Water: ["Fire", "Ground", "Rock"], Electric: ["Water", "Flying"], Grass: ["Water", "Ground", "Rock"],
  Ice: ["Grass", "Ground", "Flying", "Dragon"], Fighting: ["Normal", "Ice", "Rock", "Dark", "Steel"], Poison: ["Grass"], Ground: ["Fire", "Electric", "Poison", "Rock", "Steel"],
  Flying: ["Grass", "Fighting", "Bug"], Psychic: ["Fighting", "Poison"], Bug: ["Grass", "Psychic", "Dark"], Rock: ["Fire", "Ice", "Flying", "Bug"], Ghost: ["Psychic", "Ghost"],
  Dragon: ["Dragon"], Dark: ["Psychic", "Ghost"], Steel: ["Ice", "Rock"],
};
// Up to `count` attacks of one category: the best of the species' own types first, then whatever adds the most new super
// effective targets for its strength. Never two of one type.
function bestAttacks(species, category, count, taken = []) {
  const types = speciesData(species).types;
  const pool = [...learnableMoves(species)].filter((id) => catalog.moves[id].category === category && attackScore(id, types) > 0 && !taken.includes(id));
  const out = [];
  const used = new Set(taken.filter(isAttack).map((id) => catalog.moves[id].type));
  const covered = new Set([...used].flatMap((t) => STRONG[t] || []));
  const add = (id) => {
    out.push(id);
    used.add(catalog.moves[id].type);
    for (const t of STRONG[catalog.moves[id].type] || []) covered.add(t);
  };
  const value = (id) => {
    const type = catalog.moves[id].type;
    const fresh = (STRONG[type] || []).filter((t) => !covered.has(t)).length;
    return attackScore(id, types) * (1 + 0.14 * fresh) * (type === "Normal" && !types.includes("Normal") ? 0.85 : 1);
  };
  for (const stab of types) {
    const own = pool.filter((id) => catalog.moves[id].type === stab && !used.has(stab) && attackScore(id, types) >= 70).sort((a, b) => attackScore(b, types) - attackScore(a, types))[0];
    if (own && out.length < count) add(own);
  }
  while (out.length < count) {
    const next = pool.filter((id) => !used.has(catalog.moves[id].type)).sort((a, b) => value(b) - value(a))[0];
    if (!next) break;
    add(next);
  }
  return out;
}
const firstOf = (species, list, taken = []) => list.find((id) => learnableMoves(species).has(id) && !taken.includes(id));
const PHYSICAL_SETUP = ["dragondance", "swordsdance", "bulkup", "curse", "meditate", "howl"];
const SPECIAL_SETUP = ["calmmind", "tailglow", "growth"];
const PRIORITY = { Physical: ["extremespeed", "machpunch", "quickattack"], Special: [] };
const RECOVERY = ["recover", "softboiled", "slackoff", "milkdrink", "moonlight", "morningsun", "synthesis", "wish"];
const UTILITY = ["thunderwave", "willowisp", "toxic", "sleeppowder", "spore", "hypnosis", "leechseed", "substitute", "encore", "taunt", "protect"];
const SUPPORT = ["spikes", "willowisp", "thunderwave", "toxic", "leechseed", "healbell", "aromatherapy", "reflect", "lightscreen", "rapidspin", "roar", "whirlwind", "haze", "knockoff", "encore", "taunt", "stunspore", "sleeppowder", "spore", "protect"];

// --- items and abilities --------------------------------------------------------------------------------------------------
const TYPE_ITEM = { Fire: "charcoal", Water: "mysticwater", Grass: "miracleseed", Electric: "magnet", Ice: "nevermeltice", Rock: "hardstone", Ground: "softsand", Flying: "sharpbeak", Bug: "silverpowder", Dark: "blackglasses", Fighting: "blackbelt", Poison: "poisonbarb", Ghost: "spelltag", Psychic: "twistedspoon", Dragon: "dragonfang", Steel: "metalcoat" };
const SIGNATURE_ITEM = { marowak: "thickclub", cubone: "thickclub", pikachu: "lightball", farfetchd: "stick", latias: "souldew", latios: "souldew", clamperl: "deepseatooth" };
const ABILITY_RANK = ["Huge Power", "Pure Power", "Speed Boost", "Intimidate", "Guts", "Natural Cure", "Thick Fat", "Levitate", "Magnet Pull", "Shed Skin", "Marvel Scale", "Water Absorb", "Volt Absorb", "Flash Fire", "Swift Swim", "Chlorophyll", "Sturdy", "Clear Body", "Synchronize", "Inner Focus", "Early Bird", "Hustle"];
function bestAbility(species) {
  const list = speciesData(species).abilities || [];
  return ABILITY_RANK.map((a) => list.find((x) => x === a)).find(Boolean) || list[0] || "";
}

// --- rule-based builds ----------------------------------------------------------------------------------------------------
function attackerBuild(F, category) {
  const d = speciesData(F), s = d.baseStats, physical = category === "Physical";
  const key = physical ? "atk" : "spa";
  // Huge Power and Pure Power double Attack.
  const power = s[key] * (physical && /Huge Power|Pure Power/.test(bestAbility(F)) ? 1.6 : 1);
  const setup = firstOf(F, physical ? PHYSICAL_SETUP : SPECIAL_SETUP);
  const attacks = bestAttacks(F, category, setup ? 3 : 4);
  if (!attacks.length) return null;
  const moves = [...(setup ? [setup] : []), ...attacks].slice(0, 4);
  // Anything left over: a priority move for slow hitters, healing for sturdy ones, then something useful.
  const bulky = s.hp + s.def + s.spd >= 240;
  const extras = [...(s.spe < 80 ? PRIORITY[category] : []), ...(bulky || setup ? RECOVERY : []), ...UTILITY];
  while (moves.length < 4) {
    const next = firstOf(F, extras, moves);
    if (!next) break;
    moves.push(next);
  }
  for (const id of learnableMoves(F)) if (moves.length < 4 && catalog.moves[id].category === category && attackScore(id, d.types) >= 60 && !moves.includes(id)) moves.push(id);
  const speed = s.spe >= 80 ? "fast" : s.spe >= 55 ? "middle" : "slow";
  const natures = speed === "fast" ? (physical ? ["Jolly", "Adamant"] : ["Timid", "Modest"]) : speed === "middle" ? [physical ? "Adamant" : "Modest"] : physical ? ["Adamant", "Brave"] : ["Modest", "Quiet"];
  const evs = speed === "fast" ? { [key]: 252, spe: 252, hp: 4 } : speed === "middle" ? { [key]: 252, spe: 128, hp: 128 } : { [key]: 252, hp: 252, [s.def <= s.spd ? "def" : "spd"]: 4 };
  const damaging = moves.filter(isAttack);
  const top = damaging[0] && catalog.moves[damaging[0]];
  const sameType = damaging.filter((id) => catalog.moves[id].type === top?.type).length;
  const item = SIGNATURE_ITEM[d.id]
    || (physical && !setup && damaging.length === moves.length && s.spe >= 55 ? "choiceband"
      : moves.includes("overheat") || moves.includes("psychoboost") ? "whiteherb"
      : setup ? (bulky ? "leftovers" : "lumberry")
      : damaging.length <= 2 || sameType > 1 ? TYPE_ITEM[top?.type] || "leftovers"
      : bulky ? "leftovers" : speed === "fast" ? TYPE_ITEM[top?.type] || "sitrusberry" : "sitrusberry");
  const word = speed === "fast" ? "Fast " : speed === "slow" ? "Bulky " : "";
  const name = `${word}${category.toLowerCase()} ${setup ? "setup sweeper" : "attacker"}`.replace(/^./, (c) => c.toUpperCase());
  const strength = attacks.reduce((n, id) => n + attackScore(id, d.types), 0) / attacks.length;
  return {
    id: `${category.toLowerCase()}-attacker`, name, kind: category.toLowerCase(), category, key: speed === "fast" ? [key, "spe"] : [key, "hp"],
    natures, evs, moves, item, ability: bestAbility(F), form: d.name,
    note: setup ? `Boost with ${catalog.moves[setup].name}, then attack.` : `Attacks with ${category.toLowerCase()} moves${speed === "fast" ? " and strikes first against most foes" : ""}.`,
    base: power * (0.5 + strength / 200) + (setup ? 10 : 0) + (speed === "fast" ? 15 : 0),
  };
}
function mixedBuild(F) {
  const d = speciesData(F), s = d.baseStats, fast = s.spe >= 80;
  const physical = bestAttacks(F, "Physical", 2), special = bestAttacks(F, "Special", 2, physical);
  if (!physical.length || !special.length) return null;
  const moves = [s.atk >= s.spa ? physical[0] : special[0], s.atk >= s.spa ? special[0] : physical[0], physical[1], special[1]].filter(Boolean).slice(0, 4);
  const key = s.atk >= s.spa ? ["atk", "spa"] : ["spa", "atk"];
  return {
    id: "mixed-attacker", name: "Mixed attacker", kind: "mixed", category: "Mixed", key: ["atk", "spa"],
    natures: fast ? ["Naive", "Hasty"] : key[0] === "atk" ? ["Lonely", "Brave"] : ["Mild", "Quiet"],
    evs: { [key[0]]: 252, [key[1]]: 128, [fast ? "spe" : "hp"]: 128 },
    moves, item: SIGNATURE_ITEM[d.id] || (fast ? "shellbell" : "leftovers"), ability: bestAbility(F), form: d.name,
    note: "Hits from both sides, so a foe cannot wall it with just one kind of defense.",
    base: Math.min(s.atk, s.spa) + 20,
  };
}
function wallBuild(F) {
  const d = speciesData(F), s = d.baseStats;
  const phys = s.def >= s.spd + 15, spec = s.spd >= s.def + 15;
  const recovery = firstOf(F, RECOVERY);
  // Without a healing move, Rest does the job, with Sleep Talk to keep acting.
  const healing = recovery ? [recovery] : [firstOf(F, ["rest"]), firstOf(F, ["sleeptalk"])].filter(Boolean);
  const attack = bestAttacks(F, s.atk >= s.spa ? "Physical" : "Special", 1);
  const moves = [...attack, ...healing];
  for (const id of SUPPORT) if (moves.length < 4 && learnableMoves(F).has(id) && !moves.includes(id)) moves.push(id);
  for (const id of bestAttacks(F, s.atk >= s.spa ? "Physical" : "Special", 3, moves)) if (moves.length < 4) moves.push(id);
  // Train the weaker defense harder, so the wall has no soft side.
  const evs = s.hp >= 130 ? { def: 252, spd: 252, hp: 4 } : phys ? { hp: 252, def: 168, spd: 88 } : spec ? { hp: 252, spd: 168, def: 88 } : { hp: 252, def: 128, spd: 128 };
  const natures = phys ? [s.atk >= s.spa ? "Impish" : "Bold"] : spec ? [s.atk >= s.spa ? "Careful" : "Calm"] : s.atk >= s.spa ? ["Impish", "Careful"] : ["Bold", "Calm"];
  return {
    id: "wall", name: phys ? "Physical wall" : spec ? "Special wall" : "Defensive support",
    kind: "wall", category: "Wall", key: ["hp", "def", "spd"], natures, evs,
    moves: moves.slice(0, 4), item: healing[0] === "rest" && !healing.includes("sleeptalk") ? "chestoberry" : "leftovers", ability: bestAbility(F), form: d.name,
    note: recovery ? `Takes hits and heals with ${catalog.moves[recovery].name}.` : healing.length ? "Takes hits and rests when it needs to." : "Takes hits; pair it with a healer.",
    base: s.hp * 0.4 + (s.def + s.spd) * 0.4 + (recovery ? 30 : 0) - Math.max(s.atk, s.spa) * 0.2,
  };
}
export function rulesBuilds(F) {
  const d = speciesData(F), s = d.baseStats;
  const atk = s.atk * (/Huge Power|Pure Power/.test(bestAbility(F)) ? 1.6 : 1);
  const off = Math.max(atk, s.spa);
  const out = [];
  // A side is worth building when its stat is close to the better one.
  if (atk >= 70 && atk >= off * 0.85) out.push(attackerBuild(F, "Physical"));
  if (s.spa >= 70 && s.spa >= off * 0.85) out.push(attackerBuild(F, "Special"));
  if (atk >= 75 && s.spa >= 75 && Math.abs(atk - s.spa) <= 20) out.push(mixedBuild(F));
  if (s.hp + s.def + s.spd >= 230 || Math.max(s.def, s.spd) >= 100) out.push(wallBuild(F));
  const usable = () => out.filter((b) => b && b.moves.length >= 2);
  if (!usable().length) out.push(attackerBuild(F, atk >= s.spa ? "Physical" : "Special"), wallBuild(F));
  return usable().sort((a, b) => b.base - a.base);
}

// --- competitive sets ----------------------------------------------------------------------------------------------------
const TIER_LABEL = { ou: "OU", uu: "UU", ru: "RU", nu: "NU", pu: "PU", zu: "ZU", ubers: "Ubers" };
const idOf = (text) => String(text).toLowerCase().replace(/[^a-z0-9]/g, "");
const parseMove = (token) => {
  const [id, hpType] = token.split(":");
  return { id, hpType };
};
export const moveName = (id, hpType) => (hpType ? `Hidden Power ${hpType}` : catalog.moves[id]?.name || id);
// Did the split move this attack onto a stat the set does not use?
function stranded({ id }, species, evs) {
  const m = catalog.moves[id];
  if (!m || m.category === "Status" || !(id in moveSplit.moves) || !(m.power > 1 || id === "hiddenpower")) return false;
  const s = speciesData(species).baseStats;
  const mine = m.category === "Physical" ? "atk" : "spa", other = mine === "atk" ? "spa" : "atk";
  const invested = (k) => evs[k] || 0;
  // Trained for the other side only: stranded unless this stat is nearly as good anyway.
  if (invested(other) >= 100 && invested(mine) <= 4) return s[mine] < s[other] * 0.95;
  if (invested(mine) >= 100) return false;
  // Defensive or even spreads: stranded only if this stat is clearly the weak one.
  return s[mine] < s[other] * 0.75;
}
function replacement(species, move, evs, taken) {
  const d = speciesData(species), s = d.baseStats;
  const side = (evs.atk || 0) > (evs.spa || 0) ? "Physical" : (evs.spa || 0) > (evs.atk || 0) ? "Special" : s.atk >= s.spa ? "Physical" : "Special";
  const type = move.hpType || catalog.moves[move.id].type;
  const covered = new Set(taken.filter(isAttack).map((id) => catalog.moves[id].type));
  // The same type if it can, or one of the species' own types, whichever hits hardest.
  const near = [...learnableMoves(species)]
    .filter((id) => !taken.includes(id) && catalog.moves[id].category === side && attackScore(id, d.types) >= 55)
    .filter((id) => catalog.moves[id].type === type || (d.types.includes(catalog.moves[id].type) && !covered.has(catalog.moves[id].type)))
    .sort((a, b) => attackScore(b, d.types) - attackScore(a, d.types))[0];
  return near || bestAttacks(species, side, 1, taken)[0] || null;
}
function competitiveBuild(F, set, index) {
  const d = speciesData(F), legal = learnableMoves(F);
  const moves = [], options = [], labels = {}, swaps = [];
  let dropped = 0;
  for (const slot of set.moves) {
    const all = slot.map(parseMove).filter((m) => legal.has(m.id));
    const good = all.filter((m) => !stranded(m, F, set.evs));
    const taken = [...moves];
    let pick = good.find((m) => !taken.includes(m.id));
    if (!pick) {
      // Every option is something this Pokémon cannot learn here: the set cannot be built as written.
      if (!all.length) return null;
      // The slot is already covered by another of the set's moves.
      if (good.length) continue;
      const was = all[0];
      const id = replacement(F, was, set.evs, taken);
      dropped++;
      if (!id) return null;
      swaps.push(`${moveName(was.id, was.hpType)} → ${moveName(id)}`);
      pick = { id };
    }
    moves.push(pick.id);
    if (pick.hpType) labels[pick.id] = moveName(pick.id, pick.hpType);
    options.push([pick.id, ...good.map((m) => m.id).filter((id) => id !== pick.id)]);
    for (const m of good) if (m.hpType) labels[m.id] ??= moveName(m.id, m.hpType);
  }
  // Two slots can come down to the same move; fill the gap.
  while (moves.length && moves.length < Math.min(4, set.moves.length)) {
    const side = (set.evs.atk || 0) >= (set.evs.spa || 0) ? "Physical" : "Special";
    const next = bestAttacks(F, side, 1, moves)[0] || firstOf(F, [...UTILITY, "rest"], moves);
    if (!next) break;
    moves.push(next);
    options.push([next]);
  }
  // A set that lost most of its moves is no longer that set.
  if (!moves.length || dropped > 2 || (set.moves.length >= 3 && moves.length < set.moves.length - 1)) return null;
  const evs = set.evs;
  const item = set.items.map(idOf).find((id) => ITEMS[id]) || (set.items.length ? "leftovers" : "");
  const abilities = d.abilities || [];
  const key = STATS.filter((k) => (evs[k] || 0) >= 100);
  const alternatives = [...new Set(options.flatMap((o) => o.slice(1)))].filter((id) => !moves.includes(id));
  const defensive = !(evs.atk >= 100) && !(evs.spa >= 100);
  const category = defensive ? "Wall" : evs.atk >= 100 && evs.spa >= 100 ? "Mixed" : evs.atk >= 100 ? ((evs.spa || 0) > 4 ? "Mixed" : "Physical") : (evs.atk || 0) > 4 ? "Mixed" : "Special";
  return {
    id: `smogon-${index}`, name: set.name, kind: category === "Wall" ? "wall" : category.toLowerCase(), category, key,
    natures: set.natures, evs, moves, options, alternatives, labels, item,
    ability: set.abilities.find((a) => abilities.includes(a)) || bestAbility(F), form: d.name,
    source: `Smogon ${TIER_LABEL[set.tier] || set.tier}`,
    note: swaps.length ? `Adjusted for the physical/special split: ${swaps.join(", ")}.` : "",
    swaps,
  };
}
function competitiveBuilds(F) {
  const sets = competitive.species[speciesData(F).id] || [];
  const seen = new Set(), out = [];
  for (const [i, set] of sets.entries()) {
    const build = competitiveBuild(F, set, i);
    if (!build) continue;
    const same = [...build.moves].sort().join() + JSON.stringify(build.evs);
    if (seen.has(same)) continue;
    seen.add(same);
    out.push(build);
  }
  // Smogon's order: the standard set first.
  return out;
}

// --- putting it together -------------------------------------------------------------------------------------------------
// The builds for a species' final form(s): Smogon's sets where it has them, otherwise rule-based; at most MAX_BUILDS.
export function buildsFor(species) {
  const finals = finalForms(species);
  const byForm = finals.map((F) => {
    const sets = competitiveBuilds(F);
    return sets.length ? sets : rulesBuilds(F).map((b) => ({ ...b, source: "Suggested" }));
  });
  // Several final forms (Eevee): the first build of each, then the rest.
  const picked = [];
  for (let round = 0; picked.length < MAX_BUILDS; round++) {
    let added = false;
    for (const list of byForm) if (list[round] && picked.length < MAX_BUILDS) { picked.push(list[round]); added = true; }
    if (!added) break;
  }
  return { finals, builds: picked.map((b, i) => ({ ...b, id: `${b.id}-${i}` })) };
}
const keyOf = (b) => Object.entries(b.evs || {}).filter(([, v]) => v >= 100).map(([k]) => k);

// --- how well a Pokémon you own fits a build ------------------------------------------------------------------------------
const grade = (n) => (n >= 85 ? "Great fit" : n >= 65 ? "Good fit" : n >= 45 ? "Okay fit" : "Poor fit");
export function fitFor(mon, build) {
  const reasons = [];
  const key = (build.key || keyOf(build)).filter((k) => STATS.includes(k));
  const eff = natureEffect(mon.nature || "Serious");
  let nature = 14;
  if (build.natures?.includes(mon.nature)) { nature = 30; reasons.push({ ok: true, text: `${mon.nature} is a great Nature for this build.` }); }
  else if (eff.minus && key.includes(eff.minus) && eff.minus !== "hp") { nature = 0; reasons.push({ ok: false, text: `${mon.nature} lowers ${STAT_LABEL[eff.minus]}, which this build needs. Try ${build.natures?.[0]}.` }); }
  else if (eff.plus && key.includes(eff.plus)) { nature = 24; reasons.push({ ok: true, text: `${mon.nature} raises ${STAT_LABEL[eff.plus]}, which this build uses.` }); }
  else { reasons.push({ ok: false, text: `${mon.nature || "Your"} Nature does not help this build (better: ${build.natures?.join(" or ")}).` }); }
  const ivKeys = key.filter((k) => k !== "hp").length ? key.filter((k) => k !== "hp") : key;
  const ivAvg = ivKeys.reduce((n, k) => n + (mon.ivs?.[k] ?? 15), 0) / Math.max(1, ivKeys.length);
  let iv = ivAvg >= 28 ? 25 : ivAvg >= 22 ? 20 : ivAvg >= 15 ? 12 : 5;
  reasons.push({ ok: ivAvg >= 22, text: ivAvg >= 28 ? `Excellent IVs in ${ivKeys.map((k) => STAT_LABEL[k]).join(" and ")}.` : ivAvg >= 22 ? `Good IVs in ${ivKeys.map((k) => STAT_LABEL[k]).join(" and ")}.` : `Low IVs in ${ivKeys.map((k) => STAT_LABEL[k]).join(" and ")} (average ${Math.round(ivAvg)}).` });
  const evTotal = STATS.reduce((n, k) => n + (mon.evs?.[k] || 0), 0);
  const evKey = Object.entries(build.evs || {}).filter(([, v]) => v >= 100).map(([k]) => k);
  const evShare = evTotal ? evKey.reduce((n, k) => n + (mon.evs?.[k] || 0), 0) / evTotal : 0;
  let ev = evTotal < 60 ? 8 : evShare >= 0.7 ? 20 : evShare >= 0.45 ? 14 : 6;
  reasons.push({ ok: evTotal >= 60 && evShare >= 0.45, text: evTotal < 60 ? "Barely any EVs trained yet." : evShare >= 0.7 ? "EVs are in the right stats." : `Only ${Math.round(evShare * 100)}% of its EVs are in ${evKey.map((k) => STAT_LABEL[k]).join(" and ")}.` });
  const known = (mon.moves || mon.moveIds || []).map((m) => (typeof m === "string" ? m : m.id)).filter(Boolean);
  // A slot counts when the Pokémon knows any of its options.
  const have = (build.options || build.moves.map((m) => [m])).map((slot) => slot.find((m) => known.includes(m))).filter(Boolean);
  const dmg = (id) => catalog.moves[id]?.category !== "Status" && (catalog.moves[id]?.power || 0) >= 50;
  const wanted = build.category === "Physical" || build.category === "Special" ? build.category : null;
  const good = wanted ? known.filter((m) => dmg(m) && catalog.moves[m].category === wanted).length : known.filter((m) => dmg(m)).length;
  const wrong = wanted ? known.filter((m) => dmg(m) && catalog.moves[m].category !== wanted && catalog.moves[m].category !== "Status").length : 0;
  let moves = Math.round(25 * Math.min(1, (have.length / Math.max(1, build.moves.length)) * 0.6 + (good >= 2 ? 0.4 : good === 1 ? 0.2 : 0)) - Math.min(8, wrong * 4));
  moves = Math.max(0, moves);
  reasons.push({ ok: have.length >= 2 || good >= 2, text: have.length ? `Knows ${have.length} of the ${build.moves.length} suggested moves (${have.map((m) => catalog.moves[m].name).join(", ")}).` : "Knows none of the suggested moves yet." });
  if (wanted && wrong) reasons.push({ ok: false, text: `${wrong} of its attacking moves ${wrong > 1 ? "use" : "uses"} the other attacking stat (${wrong > 1 ? "they are" : "it is"} weaker for this build).` });
  const score = Math.max(0, Math.min(100, nature + iv + ev + moves));
  const extras = [];
  if (Object.values(build.labels || {}).length) extras.push("Hidden Power's type depends on this Pokémon's IVs, so check it before relying on it.");
  if (build.ability && mon.ability && mon.ability !== build.ability) extras.push(`Ability: ${build.ability} suits this build (yours is ${mon.ability}).`);
  return { score, grade: grade(score), reasons, extras };
}

// Everything the details page shows: the builds, and how the Pokémon you own fits each one.
export function buildAdvice(mon) {
  const { finals, builds } = buildsFor(mon.species);
  const own = speciesData(mon.species)?.name;
  const note = finals.length === 1 && finals[0] === own ? null : finals.length === 1 ? `Builds are for ${finals[0]}, what ${own} grows into.` : `Builds are for what ${own} can grow into: ${finals.join(", ")}.`;
  return { note, builds: builds.map((b) => ({ ...b, fit: fitFor(mon, b) })) };
}
