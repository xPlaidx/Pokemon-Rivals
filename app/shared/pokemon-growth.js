import { rememberBuildTraits } from "./build-training.js";
import { recordLegacyPokemon } from "./trainer-legacy.js";
import { unlockedTMMoves } from "./mart.js";
import { idleReserved } from "./items.js";
import { campPokemonId } from "./idle-sessions.js";
import { recordItemUse } from "./item-usage.js";
import { bump } from "./research-extra.js";
import { regionOpen } from "./region-content.js";
import { GEN4_IDS } from "./gen4-species.js";
import { speciesData, evolutionLive, tutorMoveIds } from "./game-data.js";
import experience from "./data/experience.json" with { type: "json" };
import { isDaytime, localHour } from "./time-of-day.js";
import { movesFor } from "./battle.js";
import { registerDex } from "./trainer-progress.js";
import { noteHoennEvolution } from "./hoenn-journal.js";
import { noteEvolved } from "./johto-journal.js";
import { adjustFriendship, friendshipOf } from "./friendship.js";
import { logMoment } from "./timeline.js";
import { hasForms, formOf } from "./forms.js";

// Species growth groups and cumulative EXP follow Emerald's experience tables.
export function totalExperience(species, level) {
  if (level <= 1) return 1;
  return experience.tables[speciesData(species).growthRate][level];
}

export function experienceNeeded(c) {
  return c.level >= 100
    ? 0
    : totalExperience(c.species, c.level + 1) -
        totalExperience(c.species, c.level);
}

export function experienceProgress(c) {
  if (!c) return 0;
  if (c.level >= 100) return 100;
  return Math.min(
    100,
    (100 *
      (c.growthVersion
        ? c.xp
        : Math.floor((c.xp * experienceNeeded(c)) / 100))) /
      experienceNeeded(c),
  );
}

export function ownedMoves(c) {
  return c.moveIds || movesFor(c.species, c.level);
}

import { oakEvolved } from "./oak-requests.js";
export function evolvePokemon(p, c, target, evolutions, encounter) {
  rememberBuildTraits(c);
  const from = c.species;
  const previous = experienceNeeded(c);
  const progress = previous ? c.xp / previous : 0;
  c.moveIds ??= ownedMoves(c);
  c.learnedMoveIds ??= [...c.moveIds];
  c.species = target;
  // Burmy's cloak becomes Wormadam's, Shellos' sea Gastrodon's; a species without forms (Mothim) drops it.
  if (hasForms(target)) c.form = formOf(target, c.form);
  else delete c.form;
  c.ability =
    speciesData(target, c.form).abilities[c.abilitySlot || 0] ||
    speciesData(target, c.form).abilities[0];
  c.xp = Math.floor(progress * experienceNeeded(c));
  learnAtLevel(c);
  const event = {
    id: c.id,
    from,
    to: target,
    level: c.level,
    shiny: !!c.shiny,
  };
  evolutions?.push({ ...event, encounter });
  if (p) {
    logMoment(p, "evolve", { from, to: target, shiny: !!c.shiny });
    recordLegacyPokemon(p, "evolution", c, { previousSpecies: from });
    oakEvolved(p);
    registerDex(p, target, true);
    noteHoennEvolution(p, target);
    bump(p, "evolved");
    noteEvolved(p, target); // Johto's Evolution Research counts it
    (p.evolutionEvents ??= []).push({
      ...event,
      eventId: (p.evolutionSequence = (p.evolutionSequence || 0) + 1),
    });
  }
  // Emerald copies the newly evolved Ninjask when the party has a free slot.
  // Unlike later games, Emerald does not require or consume a Poké Ball.
  if (
    p &&
    from === "Nincada" &&
    target === "Ninjask" &&
    (p.teamIds || []).length < 6
  ) {
    const shedinja = structuredClone(c);
    shedinja.id = crypto.randomUUID();
    shedinja.acquiredAt = p.momentClock ?? Date.now();
    shedinja.species = "Shedinja";
    delete shedinja.form;
    shedinja.gender = "N";
    shedinja.abilitySlot = 0;
    shedinja.ability = "Wonder Guard";
    shedinja.heldItem = null;
    delete shedinja.trainedAbilities;
    delete shedinja.trainedNatures;
    delete shedinja.trainedEvs;
    delete shedinja.activeEVAllocationManual;
    delete shedinja.originalNature;
    delete shedinja.nickname;
    delete shedinja.cond;
    p.party.push(shedinja);
    if (!p.gymRun?.active) (p.teamIds ??= []).push(shedinja.id);
    registerDex(p, "Shedinja", true);
    noteHoennEvolution(p, "Shedinja");
    const extra = {
      id: shedinja.id,
      from: "Nincada",
      to: "Shedinja",
      level: c.level,
      shiny: !!c.shiny,
      appeared: true,
    };
    evolutions?.push({ ...extra, encounter });
    (p.evolutionEvents ??= []).push({
      ...extra,
      eventId: (p.evolutionSequence = (p.evolutionSequence || 0) + 1),
    });
    logMoment(p, "evolve", { from, to: "Shedinja", shiny: !!shedinja.shiny });
  }
}

export function normalizeGrowth(c) {
  if (c.growthVersion) return;
  c.xp = Math.floor(
    (Math.max(0, Math.min(99, c.xp || 0)) * experienceNeeded(c)) / 100,
  );
  c.growthVersion = 1;
}

function learnAtLevel(c) {
  const record = speciesData(c.species, c.form);
  for (const { move } of (record.naturalLevelUp || record.levelUp).filter(
    (m) => m.level === c.level,
  )) {
    if (c.moveIds.includes(move) || c.learnedMoveIds.includes(move)) continue;
    c.learnedMoveIds.push(move);
    if (c.moveIds.length < 4) c.moveIds.push(move);
    else (c.pendingMoves ??= []).push(move);
  }
}

export function gainExperience(
  p,
  c,
  amount,
  evolutions,
  encounter,
  allowEvolution = true,
  maxLevel = 100,
) {
  if (amount <= 0) return;
  normalizeGrowth(c);
  c.moveIds ??= ownedMoves(c);
  c.learnedMoveIds ??= [...c.moveIds];
  // Only a battle/expedition caller supplies a local cap. Training is never limited by origin.
  const cap = Math.min(100, maxLevel);
  while (c.level < cap && amount >= experienceNeeded(c) - c.xp) {
    amount -= experienceNeeded(c) - c.xp;
    c.xp = 0;
    c.level++;
    // Friendship grows with each level (only on the live Pokémon; idle replays its EXP there).
    if (p) adjustFriendship(c, "levelUp");
    learnAtLevel(c);
    const evolution =
      allowEvolution && levelUpEvolution(c, localHour(Date.now(), p?.tzOffset), p, p?.encounter?.area || p?.expeditionLocation);
    if (evolution) evolvePokemon(p, c, evolution.target, evolutions, encounter);
  }
  if (c.level >= 100) c.xp = 0;
  else if (c.level < cap) c.xp += amount;
}

// Friendship evolutions happen on a level-up at 220 friendship or more (Gen 3's rule).
export const FRIENDSHIP_EVOLUTION = 220;
// Gen 3 stat formula pieces needed to compare Attack and Defense (Tyrogue's three evolutions).
const NATURE_STATS = {
  Lonely: ["atk", "def"],
  Brave: ["atk", "spe"],
  Adamant: ["atk", "spa"],
  Naughty: ["atk", "spd"],
  Bold: ["def", "atk"],
  Relaxed: ["def", "spe"],
  Impish: ["def", "spa"],
  Lax: ["def", "spd"],
  Timid: ["spe", "atk"],
  Hasty: ["spe", "def"],
  Jolly: ["spe", "spa"],
  Naive: ["spe", "spd"],
  Modest: ["spa", "atk"],
  Mild: ["spa", "def"],
  Quiet: ["spa", "spe"],
  Rash: ["spa", "spd"],
  Calm: ["spd", "atk"],
  Gentle: ["spd", "def"],
  Sassy: ["spd", "spe"],
  Careful: ["spd", "spa"],
};
function battleStat(c, key) {
  const base = speciesData(c.species, c.form).baseStats[key],
    iv = c.ivs?.[key] ?? 31,
    ev = c.evs?.[key] ?? 0,
    core =
      Math.floor(
        ((2 * base + iv + Math.floor(ev / 4)) * Math.min(100, c.level)) / 100,
      ) + 5,
    [plus, minus] = NATURE_STATS[c.nature] || [];
  return Math.floor(
    core *
      (plus === key && minus !== key
        ? 1.1
        : minus === key && plus !== key
          ? 0.9
          : 1),
  );
}
/**
 * The evolution a level-up causes, if any: a level, a friendship of 220+ (any time, by day or by night) or Tyrogue's
 * Attack-versus-Defense rule. `hour` is the phone's clock hour (only day/night evolutions read it).
 */
// An evolution that belongs to a region happens only for a player who has opened it.
// A Gen 4 species can be caught before Sinnoh opens (Johto Safari, swarms, special finds), so its own evolutions
// (Bidoof to Bibarel, Shinx to Luxio...) are never held back; only new Gen 4 evolutions of older species wait for Sinnoh.
export const evolutionOpen = (e, p, c = null) =>
  !e.region || regionOpen(p, e.region) || (!!c && GEN4_IDS.has(speciesData(c.species)?.id));
// Gen 4's three evolutions that need a place: level up while exploring there.
export const EVOLUTION_PLACES = { moss_rock: "sinnoh-eterna-forest", ice_rock: "sinnoh-route-217", magnetic_field: "sinnoh-mt-coronet" };
export function levelUpEvolution(c, hour = new Date().getHours(), p = null, place = null) {
  if (c.heldItem === "everstone") return undefined;
  const friendly = friendshipOf(c) >= FRIENDSHIP_EVOLUTION;
  return speciesData(c.species)?.evolutions.find((e) => {
    if (!evolutionLive(e) || !evolutionOpen(e, p, c)) return false;
    if (EVOLUTION_PLACES[e.method]) return place === EVOLUTION_PLACES[e.method];
    const level = c.level >= Number(e.parameter);
    switch (e.method) {
      case "level":
      case "level_ninjask":
        return level;
      case "level_silcoon":
        return (
          level && c.personality != null && (c.personality >>> 16) % 10 <= 4
        );
      case "level_cascoon":
        return (
          level && c.personality != null && (c.personality >>> 16) % 10 > 4
        );
      case "beauty":
        return (c.beauty || 0) >= Number(e.parameter);
      case "friendship":
        return friendly;
      case "friendship_day":
        return friendly && isDaytime(hour);
      case "friendship_night":
        return friendly && !isDaytime(hour);
      case "level_atk_gt_def":
        return level && battleStat(c, "atk") > battleStat(c, "def");
      case "level_atk_lt_def":
        return level && battleStat(c, "atk") < battleStat(c, "def");
      case "level_atk_eq_def":
        return level && battleStat(c, "atk") === battleStat(c, "def");
      // Gen 4 (the place-based ones are handled above).
      case "know_move":
        return ownedMoves(c).includes(e.parameter);
      case "held_item_day":
        return c.heldItem === e.parameter.replaceAll("_", "") && isDaytime(hour);
      case "held_item_night":
        return c.heldItem === e.parameter.replaceAll("_", "") && !isDaytime(hour);
      case "level_male":
        return level && c.gender === "M";
      case "level_female":
        return level && c.gender === "F";
      case "party_species":
        return (p?.teamIds || []).some((id) => id !== c.id && p.party.find((x) => x.id === id)?.species === e.parameter);
      default:
        return false;
    }
  });
}

export function evolutionFor(c, item, p = null) {
  if (c.heldItem === "everstone") return undefined;
  return speciesData(c.species)?.evolutions.find(
    (e) =>
      evolutionLive(e) && evolutionOpen(e, p, c) &&
      ((e.method === "item" && e.parameter === item) ||
        (e.method === "item_male" && e.parameter === item && c.gender === "M") ||
        (e.method === "item_female" && e.parameter === item && c.gender === "F") ||
        (e.method === "trade" && item === "linking_cord") ||
        (e.method === "trade_item" &&
          item === "linking_cord" &&
          c.heldItem === e.parameter.replaceAll("_", ""))),
  );
}

export function manageMoves(p, { id, move, replace, dismiss, order, dismissOffers }) {
  if (id===campPokemonId(p)) throw Error("Collect this Pokémon from Training Camp first.");
  const c = p.party.find((mon) => mon.id === id);
  if (!c) throw Error("Choose an owned Pokémon.");
  if (dismissOffers !== undefined) {
    if (move || replace || dismiss || order || !Array.isArray(dismissOffers) || !dismissOffers.length ||
        dismissOffers.some((value) => typeof value !== "string" || !value))
      throw Error("Choose the pending move offers to skip.");
    // Only dismiss the offers seen by this client. A newer level-up may have queued more since.
    const seen = new Set(dismissOffers);
    c.pendingMoves = (c.pendingMoves || []).filter((id) => !seen.has(id));
    return;
  }
  c.moveIds ??= ownedMoves(c);
  // Reordering: the same moves in a new order (the order is the battle menu order). Nothing is learned or forgotten.
  if (order) {
    const same =
      Array.isArray(order) &&
      order.length === c.moveIds.length &&
      new Set(order).size === order.length &&
      order.every((m) => c.moveIds.includes(m));
    if (!same) throw Error("Choose the moves it already knows.");
    c.moveIds = [...order];
    return;
  }
  const pending = c.pendingMoves?.includes(move);
  const tutor = tutorMoveIds(c.species, c.form).includes(move);
  const available = tutor ||
    c.learnedMoveIds?.includes(move) ||
    speciesData(c.species, c.form).levelUp.some(
      (entry) => entry.move === move && entry.level <= c.level,
    );
  const machine = !available && !dismiss && unlockedTMMoves(p, c).find(({ id }) => id === move);
  if (machine && idleReserved(p, id)) throw Error("Choose an owned Pokémon that is available.");
  if (!(available || machine) || c.moveIds.includes(move) || (dismiss && !pending))
    throw Error("Choose an available move.");
  if (!dismiss) {
    if (machine) c.learnedMoveIds ??= [...c.moveIds];
    const learned = available && !c.learnedMoveIds?.includes(move) ? c.learnedMoveIds || [...c.moveIds] : null;
    if (c.moveIds.length < 4 && !replace) c.moveIds.push(move);
    else {
      const index = c.moveIds.indexOf(replace);
      if (index < 0) throw Error("Choose a move to forget.");
      c.moveIds[index] = move;
    }
    if (learned) c.learnedMoveIds = [...new Set([...learned, move])];
    if (machine) {
      recordItemUse(p, machine.item);
      bump(p, "tmsTaught");
      adjustFriendship(c, "learnTMHM");
    }
  }
  c.pendingMoves = (c.pendingMoves || []).filter((id) => id !== move);
  // A level-up move can need a replacement choice after the level-up has finished.
  // Complete the deferred move-based evolution only for that pending choice.
  if (pending && !dismiss) {
    const evolution = levelUpEvolution(c, localHour(Date.now(), p?.tzOffset), p, p?.encounter?.area || p?.expeditionLocation);
    if (evolution?.method === "know_move" && evolution.parameter === move)
      evolvePokemon(p, c, evolution.target);
  }
}
