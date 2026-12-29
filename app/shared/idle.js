import {noteCoopCounter} from "./cooperative-research.js";
import { validateFocus,focusShinyChance,applyFocusIVs,settleFocus } from "./expedition-focus.js";
import { assertIdleTier, idleTierHours, earnEliteCache, eliteCacheFor, idleTierCatchChance } from "./elite-expeditions.js";
import { ballMultiplier, caughtSpeciesBefore } from "./balls.js";
import { validateIdleSpecialBalls, chooseIdleBall, countIdleSpecialBalls } from "./idle-balls.js";
import { isDarkFor } from "./dark-place.js";
import { STACK_MAX } from "./stack.js";
import { creditOverflow } from "./rewards.js";
import { idleSessions, idleReservationIds, idleAwayIds, competitiveRunIds, removeIdleSession, idleBallReservation } from "./idle-sessions.js";
import { daycareIds } from "./daycare.js";
import { recordRibbonExpedition } from "./ribbon-progress.js";
import { recordLegacyPokemon } from "./trainer-legacy.js";
import { syncSketchedMoves } from "./sketch.js";
import { bump } from "./research-extra.js";
import { regionBadgeCount } from "./region-progress.js";
import { grantRewards } from "./rewards.js";
import { awardCatchCandy, isRepeatCatch } from "./catch-candy.js";
import { areaFor } from "./expeditions.js";
import { battleRegionFor, capInRegion, scaleSet, toBattleHp, realHp } from "./level-scale.js";
import { recordItemUse } from "./item-usage.js";
import { recordAreaCatch, recordAreaIdle } from "./area-quests.js";
import { recordAreaEncounter } from "./area-encounters.js";
import { stampRegion } from "./caught-region.js";
import { useBasePP } from "./battle.js";
import {
  ensureItems,
  heldName,
  consumeHeld,
  discoverItem,
  projectReady,
} from "./items.js";
import {
  ensureTrainer,
  syncTrainer,
  registerDex,
  assertApproach,
  addTrainerXP,
} from "./trainer-progress.js";
import { recordResearch, ensureResearch, awardLegendaryClue } from "./research-quests.js";
import { oakIdleResolved } from "./oak-requests.js";
import { idleEggRoll } from "./eggs.js";
import { consumeHabitatScanner } from "./research-contracts.js";
import { idleBonus, NO_BONUS, rarityShare, IDLE_PARTY_MAX, CATCH_XP_MULTIPLIER } from "./idle-bonus.js";
import { conditionNow, STATUS_MS, freezeCondition, releaseConditionHold, healWholeParty } from "./condition.js";
import { assertArea, tablesFor } from "./expeditions.js";
import { wildEncounter } from "./swarms.js";
import { fieldContext, applyFieldTraits } from "./field-abilities.js";
import { rollFossil, snorlaxEncounter, SNORLAX_LEVEL } from "./fossils.js";
import { wildMoves } from "./battle.js";
import { randomTraits, abilityFor, awardEVs } from "./individuals.js";
import {
  pools,
  shinyChanceFor,
  rollShiny,
  awardWildResearch,
  huntResearchDone,
  chainCountFor,
} from "./trainer-actions.js";
import { gainExperience, ownedMoves } from "./pokemon-growth.js";
import { speciesData, catalog } from "./game-data.js";
import { splitExperience } from "./wild-result.js";
import { valuesFor } from "./pokemon-details.js";
import { catchChance } from "./economy.js";
import { collectionSlots } from "./storage.js";
import { addMoney, loseMoney, wildPrize, trainerPrize, IDLE_LOSS_SHARE, catchPrize } from "./money.js";
import { luckyEggXp, prizeMultiplier } from "./held-effects.js";
import { timeOfDayFor } from "./time-of-day.js";
import { findTM } from "./mart.js";
import { adjustFriendship, friendshipOf } from "./friendship.js";
import { afterBattlePokerus } from "./pokerus.js";
import { logMoment } from "./timeline.js";
import {
  pickIdleTrainer,
  displayName,
  awardItems,
  trainerXpFor,
  TRAINER_XP_MULTIPLIER,
} from "./trainers.js";
import { formSpecies, setPlaceForm } from "./forms.js";
import { currentBike, FUEL, fuelCount } from "./bike.js";
export const IDLE_DURATION = 4 * 60 * 60 * 1000;
const IDLE_MIN_GAP_SECONDS = 3 * 60;
const IDLE_MAX_GAP_SECONDS = 6 * 60;
const IDLE_CATCH_ATTEMPTS = 3;
export const IDLE_XP_MULTIPLIER = 3;
// What makes a ticket worth spending on an expedition (raised Nov 25, 2026): double Pokédollars from its battles, a
// wage for every encounter that grows with the region's badges, and a Rare Candy for every 8 encounters.
export const IDLE_MONEY_MULTIPLIER = 2;
export const IDLE_WAGE = 100;
export const IDLE_WAGE_PER_BADGE = 50;
export const IDLE_ENCOUNTERS_PER_CANDY = 8;
export const idleWage = (p, region) => IDLE_WAGE + IDLE_WAGE_PER_BADGE * Math.min(8, regionBadgeCount(p, areaFor(region)?.region || "kanto"));
const copy = (x) => JSON.parse(JSON.stringify(x));

// Draw from a separate seeded stream so the schedule is stable across reloads,
// previews and settlement, without consuming any battle, shiny or loot rolls.
export function idleEncounterTimes(session, now = session.endsAt) {
  const elapsed = Math.max(0, Math.min(now, session.endsAt) - session.startedAt);
  const range = session.rules?.gapSeconds;
  if (!range) {
    // Expeditions started before this update finish on their original rules.
    const interval = session.rules?.intervalMs || 10 * 60 * 1000;
    const count = Math.min(session.rules?.encounters || 24, Math.floor(elapsed / interval));
    return Array.from({ length: count }, (_, i) => session.startedAt + (i + 1) * interval);
  }

  const [min, max] = range;
  const random = randomSource(session.seed ^ 0x41d119ac);
  // Bikes retain the same encounters as walking on a shorter timer.
  const nominalDuration = session.rules?.nominalHours === 6 ? 6 * 3600000 : session.rules?.nominalHours === 8 ? 8 * 3600000 : IDLE_DURATION;
  const scale = (session.endsAt - session.startedAt) / nominalDuration;
  if (!(scale > 0) || !(min > 0) || !(max >= min)) return [];
  const times = [];
  let elapsedSeconds = 0;
  for (;;) {
    elapsedSeconds += min + random(max - min + 1);
    const offset = Math.round(elapsedSeconds * 1000 * scale);
    if (offset > elapsed) return times;
    times.push(session.startedAt + offset);
  }
}

export function checkpointIdleChain(p, now = Date.now()) {
  let changed = false;
  for (const session of idleSessions(p)) if (checkpointSession(p, session, now)) changed = true;
  return changed;
}
function checkpointSession(p, session, now) {
  if (!session) return false;
  const elapsed = idleEncounterTimes(session, now).length;
  const history = (session.chainHistory ??= []);
  const through = history.at(-1)?.through ?? 0;
  if (elapsed <= through) return false;
  const target = p.huntTarget || null;
  const count = chainCountFor(p);
  const previous = history.at(-1);
  if (previous?.target === target && previous.count === count)
    previous.through = elapsed;
  else history.push({ through: elapsed, target, count });
  return true;
}

// Preview runs the same seeded encounters on a copy. Only settlement grants rewards.
const previews = new Map();
export function idleView(p, engine, now = Date.now(), session = p.idleExpedition) {
  if (!session) return null;
  const { seed, chainHistory, ...view } = session;
  const elapsed = idleEncounterTimes(session, now).length;
  const key = `${session.id}:${seed}:${elapsed}:${JSON.stringify(session.rules)}:${JSON.stringify(chainHistory)}`;
  const cached = previews.get(session.id);
  let progress = cached?.key === key ? cached.progress : null;
  if (!progress) {
    if (elapsed) {
      const copyOfPlayer = copy(p);
      settleIdle(copyOfPlayer, engine, now, "Progress", session.id);
      const { encounters, ballsRemaining, specialBallsRemaining, party, catches } = copyOfPlayer.idleHistory[0];
      progress = {
        encounters, ballsRemaining, ...(specialBallsRemaining ? {specialBallsRemaining} : {}), party,
        catches: catches.map(c => {
          const species = engine.dex.species.get(formSpecies(c.species, c.form));
          return {
            ...c, ...valuesFor(c, engine.dex),
            types: species.types, number: species.num,
            ability: abilityFor(c, engine.dex),
            moves: ownedMoves(c).map(id => catalog.moves[id]),
          };
        }),
      };
    } else
      progress = {
        encounters: [],
        catches: [],
        party: session.team.map((c) => {
          const max = valuesFor(c, engine.dex).stats.hp,
            from = session.start?.[c.id];
          return {
            id: c.id,
            species: c.species,
            ...(c.form !== undefined ? { form: c.form } : {}),
            shiny: !!c.shiny,
            level: c.level,
            hp: from ? from.hp : max,
            maxhp: from?.maxhp ?? max,
          };
        }),
        ballsRemaining: session.balls + session.great + (session.ultra || 0) + countIdleSpecialBalls(session.specialBalls),
        ...(session.specialBalls ? {specialBallsRemaining: session.specialBalls} : {}),
      };
    if (previews.size >= 32) previews.delete(previews.keys().next().value);
    previews.set(session.id, { key, progress });
  }
  return { ...view, ...progress };
}
export function startIdle(
  p,
  body,
  now = Date.now(),
  id = crypto.randomUUID(),
  seed = crypto.getRandomValues(new Uint32Array(1))[0],
  dex = null,
) {
  const area = assertArea(body.region, body.method, p);
  assertApproach(p, body.region, body.method);
  const tier = assertIdleTier(p, body);
  const active = idleSessions(p);
  const max = projectReady(p, "parallelidle") ? 2 : 1;
  if (active.length >= max || (active.length && (!body.parallel || !Array.isArray(body.team))))
    throw Error(active.length >= 2 ? "Both idle expedition slots are in use." : "An idle expedition is already running.");
  if (active.some(s => !s.away)) throw Error("Wait for your current expedition to return first.");
  if (p.idleSummary && !p.idleSummary.acknowledged)
    throw Error("Review your completed expedition first.");
  if (p.encounter) throw Error("Finish your current encounter first.");
  if ((p.tickets || 0) < tier.tickets) throw Error(tier.tickets === 1 ? "No tickets left. Two more arrive day at midnight Central." : `This expedition needs ${tier.tickets} tickets.`);
  const balls = body.balls ?? Math.min(10, p.balls),
    great = body.great ?? 0,
    ultra = body.ultra ?? 0;
  if (
    ![balls, great, ultra].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    ) ||
    balls > p.balls ||
    great > p.great ||
    ultra > (p.ultra || 0)
  )
    throw Error("Choose a ball allowance within your available inventory.");
  if (ultra > 0 && !p.simulated && !projectReady(p, "ultra"))
    throw Error("Unlock Ultra Balls at Oak’s lab first.");
  const specialBalls = validateIdleSpecialBalls(p, body.specialBalls);
  if ([balls,great,ultra].filter(n=>n>0).length + Object.keys(specialBalls).length > 3) throw Error("Choose at most three ball types for an idle expedition.");
  // Who goes: the Pokémon the player picked from the party (or everyone but the last one when none were picked).
  // The ones that go are away from active play until they are back, so at least one has to stay home.
  const inParty = p.teamIds.map((id) => p.party.find((c) => c.id === id)).filter(Boolean);
  const picked = Array.isArray(body.team);
  let chosen;
  if (picked) {
    const ids = [...new Set(body.team.map(String))];
    if (!ids.every((id) => p.party.some((c) => c.id === id))) throw Error("Choose Pokémon from your collection.");
    if (ids.some(id => idleReservationIds(p).has(id))) throw Error("A chosen Pokémon is already on an idle expedition.");
    if (ids.some(id => daycareIds(p).includes(id))) throw Error("A chosen Pokémon is at the Day Care.");
    chosen = ids.map((id) => p.party.find((c) => c.id === id));
  } else chosen = inParty; // Older apps send no team; their entire team is reserved until return.
  if (!chosen.length) throw Error("Choose at least one Pokémon to send.");
  if (chosen.length > IDLE_PARTY_MAX) throw Error(`An Expedition Party has at most ${IDLE_PARTY_MAX} Pokémon.`);
  if (picked && inParty.length > 1 && inParty.every((c) => idleAwayIds(p).has(c.id) || chosen.some((x) => x.id === c.id))) throw Error("Keep at least one Pokémon home to play with.");
  const locked=competitiveRunIds(p);
  if(chosen.some(c=>locked.has(c.id)))throw Error("A chosen Pokémon is registered in an ongoing competitive run. Finish or retire that run first.");
  const team = chosen.map(copy);
  const focus = validateFocus(p, body, team);
  // A ride: one Torkoal Coal, spent now, shortens the expedition (see bike.js) without reducing encounters.
  const bike = body.bike ? currentBike(p) : null;
  if (body.bike && !bike) throw Error("Finish Rydel’s Cycle Works at Oak’s lab to get a bike.");
  if (bike && !fuelCount(p)) throw Error("You need a Torkoal Coal to ride.");
  const duration = idleTierHours(body.idleTier || "normal", bike) * 3600000;
  const bonus = idleBonus(team, body.region, body.method || area.defaultMethod, p);
  if (p.gymRun?.active) throw Error("Finish or leave your Gym run before starting an idle expedition.");
  if (p.leagueRun?.active)
    throw Error("Finish or end your League run before starting an idle expedition.");
  // The team heads out with the HP, PP and status it has right now.
  let start = null;
  if (dex) {
    const states = Object.fromEntries(team.map((c) => [c.id, conditionNow(c, now, dex)]));
    if (team.every((c) => states[c.id].hp <= 0))
      throw Error("Your party is fainted! Heal up before exploring");
    if (team.some((c) => states[c.id].hp <= 0))
      throw Error("Fainted Pokémon cannot go on an idle expedition. Heal them first.");
    if (!p.simulated) start = Object.fromEntries(team.map((c) => {
      const st = states[c.id];
      return [c.id, { hp: st.hp, maxhp: st.maxhp, status: st.status || "", pp: { ...st.pp } }];
    }));
  }
  ensureItems(p);
  delete p.idleHealPending;
  // Nobody in the party recovers while the expedition is out.
  // Only the team that goes is frozen; Pokémon at home are never touched by the expedition.
  if (dex) freezeCondition(p, now, dex, picked ? team.map((c) => c.id) : undefined);
  p.tickets -= tier.tickets;
  recordItemUse(p, "ticket", tier.tickets);
  if (bike) {
    p.items[FUEL] -= 1;
    recordItemUse(p, FUEL);
    p.bike = { ...p.bike, rides: (p.bike?.rides || 0) + 1 };
  }
  p.balls -= balls;
  p.great -= great;
  p.ultra -= ultra;
  for (const [id,n] of Object.entries(specialBalls)) p.items[id] -= n;
  p.expeditionLocation = body.region;
  const session = {
    id,
    seed,
    ...(tier.tickets > 1 ? { idleTier: body.idleTier, ticketCost: tier.tickets } : {}),
    rules: {
      ...(tier.tickets > 1 ? { nominalHours: tier.hours, catchMultiplier: tier.catchMultiplier } : {}),
      gapSeconds: [IDLE_MIN_GAP_SECONDS, IDLE_MAX_GAP_SECONDS],
      catchAttempts: IDLE_CATCH_ATTEMPTS,
      ...(bike ? { bike: bike.id } : {}),
      xpMultiplier: IDLE_XP_MULTIPLIER,
      itemFindDenominator: 2,
      moneyMultiplier: IDLE_MONEY_MULTIPLIER,
      wages: true,
      ...(focus ? {focus} : {}),
    },
    region: body.region,
    method: body.method || area.defaultMethod,
    startedAt: now,
    endsAt: now + duration,
    ...(picked ? { away: team.map((c) => c.id) } : {}),
    bonus,
    balls,
    great,
    ultra,
    ...(Object.keys(specialBalls).length ? {specialBalls} : {}),
    team,
    ...(start ? { start } : {}),
  };
  if (active.length) p.idleSecond = session;
  else p.idleExpedition = session;
  consumeHabitatScanner(p, session, now, idleEncounterTimes(session));
  return session;
}
function randomSource(seed) {
  let value = seed >>> 0 || 0x9e3779b9;
  return (max) => {
    value ^= value << 13;
    value ^= value >>> 17;
    value ^= value << 5;
    return (value >>> 0) % max;
  };
}
function asSet(c, dex) {
  return {
    name: c.id || c.species,
    rivalsId: c.id,
    gender: c.gender,
    item: heldName(c),
    species: formSpecies(c.species, c.form),
    level: Math.min(100, c.level),
    moves: ownedMoves(c),
    ability: abilityFor(c, dex),
    nature: c.nature || "Serious",
    ivs: c.ivs,
    evs: c.evs,
    happiness: friendshipOf(c),
    rivalsPpUps: c.ppUps || null,
    shiny: !!c.shiny,
  };
}
function autoChoose(b, side, dex) {
  const s = b[side],
    r = s.activeRequest;
  if (!r || r.wait) return;
  if (r.forceSwitch) {
    const i = s.pokemon.findIndex((c) => !c.fainted && !c.isActive);
    if (i >= 0) b.choose(side, `switch ${i + 1}`);
  } else if (r.active) {
    const enemy = b[side === "p1" ? "p2" : "p1"].active[0];
    const candidates = r.active[0].moves
      .map((m, i) => {
        const move = dex.moves.get(m.id);
        const effectiveness = enemy
          ? dex.getImmunity(move.type, enemy)
            ? 2 ** dex.getEffectiveness(move.type, enemy)
            : 0
          : 1;
        return {
          i,
          legal: !m.disabled && m.pp !== 0,
          score:
            move.basePower *
            (move.accuracy === true ? 1 : move.accuracy / 100) *
            effectiveness,
        };
      })
      .filter((m) => m.legal)
      .sort((a, b) => b.score - a.score || a.i - b.i);
    if (candidates.length) b.choose(side, `move ${candidates[0].i + 1}`);
  }
}
export function idleGrowth(c, amount, condition, dex, evolutions, encounter, cap = 100) {
  const before = condition.maxhp ?? valuesFor(c, dex).stats.hp;
  const species = c.species;
  gainExperience(null, c, luckyEggXp(c, amount), evolutions, encounter, condition.hp > 0, cap);
  const after = valuesFor(c, dex).stats.hp;
  if (condition.hp > 0)
    condition.hp =
      c.species !== species
        ? after
        : Math.min(after, condition.hp + after - before);
  condition.maxhp = after;
}

export function settleIdle(
  p,
  { Battle, dex },
  now = Date.now(),
  reason = null,
  id = null,
) {
  if (reason) {
    const session = id ? idleSessions(p).find(s => s.id === id) : p.idleExpedition;
    if (!session) {
      if (id && reason === "Recalled") throw Error("That expedition has already returned.");
      return false;
    }
    if (reason === "Recalled" && !id && idleSessions(p).length > 1) throw Error("Choose which expedition to recall.");
    return settleSession(p, { Battle, dex }, now, reason, session);
  }
  let changed = false;
  for (const session of idleSessions(p).sort((a,b) => a.endsAt - b.endsAt)) {
    if (now >= session.endsAt && settleSession(p, { Battle, dex }, now, null, idleSessions(p).find(s=>s.id===session.id))) changed = true;
  }
  return changed;
}
function settleSession(p, { Battle, dex }, now, reason, session) {
  if (!session) return false;
  if (now < session.endsAt && reason !== "Progress" && reason !== "Recalled") return false;
  const useRope = reason === "Recalled" && now < session.endsAt;
  if (useRope && !(p.items?.escaperope > 0)) throw Error("You need an Escape Rope to bring your team home early.");
  if (reason === "Recalled" && !useRope) reason = null;
  checkpointSession(p, session, now);
  const draft = copy(p),
    s = idleSessions(draft).find(x => x.id === session.id);
  draft.momentClock = Math.min(Number.isFinite(now) ? now : Date.now(), s.endsAt);
  ensureTrainer(draft);
  ensureItems(draft);
  if (useRope) { draft.items.escaperope--; recordItemUse(draft, "escaperope"); }
  const lootRand = randomSource(s.seed ^ 0xa53f019d),
    initialHeld = Object.fromEntries(s.team.map((c) => [c.id, c.heldItem]));
  const encounterTimes = idleEncounterTimes(s, now);
  const count = encounterTimes.length;
  const catchAttempts = s.rules?.catchAttempts ?? 1;
  const bonus = s.bonus || NO_BONUS;
  const focusRand = randomSource(s.seed ^ 0x9f14b23d);
  const rand = randomSource(s.seed),
    team = s.team;
  // Pokémon above the region's level cap fight at the cap and earn no EXP (see level-scale.js).
  const capRegion = battleRegionFor(draft, s.region);
  const cap = capInRegion(draft, capRegion);
  const canEarnXp = (c) => c.level < cap;
  const battleSet = (c) => scaleSet(draft, c, asSet(c, dex), capRegion, dex);
  const conditions = Object.fromEntries(
    team.map((c) => {
      const from = s.start?.[c.id];
      return [
        c.id,
        {
          hp: from ? from.hp : valuesFor(c, dex).stats.hp,
          maxhp: from?.maxhp ?? valuesFor(c, dex).stats.hp,
          status: from?.status || "",
          pp: from ? { ...from.pp } : {},
        },
      ];
    }),
  );
  const startingTypes = team.flatMap(c => speciesData(c.species, c.form).types);
  const earned = Object.fromEntries(team.map((c) => [c.id, []]));
  const summary = {
    id: s.id,
    region: s.region,
    startedAt: s.startedAt,
    endedAt: Math.min(now, s.endsAt),
    reason: reason || "Time completed",
    ...(s.idleTier ? { idleTier: s.idleTier, ticketCost: s.ticketCost, plannedHours: (s.endsAt - s.startedAt) / 3600000 } : {}),
    ...(s.rules?.bike ? { bike: s.rules.bike } : {}),
    ...(s.habitatScanner ? { habitatScanner: { ...s.habitatScanner } } : {}),
    encounters: [],
    catches: [],
    evolutions: [],
    items: {},
    fossils: [],
    itemsUsed: {},
    research: 0,
    money: 0,
    moneyLost: 0,
    candies: 0,
    familyCandies: {},
    xp: 0,
    ballsSpent: 0,
    greatSpent: 0,
    ultraSpent: 0,
    chainBefore: chainCountFor(draft),
    acknowledged: false,
  };
  let balls = s.balls,
    great = s.great,
    ultra = s.ultra || 0;
  const specialBalls = copy(s.specialBalls || {});
  const enhanced = Object.keys(specialBalls).length > 0;
  if (enhanced) summary.specialBallsSpent = {};
  const hasEncounterTable = tablesFor(s.region, s.method, undefined, p).length > 0;
  if (!hasEncounterTable) summary.reason = "Location changed";
  const snorlaxAt = snorlaxEncounter(draft, s, count);
  for (let index = 0; hasEncounterTable && index < count; index++) {
    const healthy = team.filter((c) => conditions[c.id].hp > 0);
    if (!healthy.length) {
      summary.reason = "Party fainted";
      break;
    }
    // Morning, day or night by the player's own clock at the moment of this encounter (Johto's tables only).
    const at = encounterTimes[index],
      time = timeOfDayFor(draft, at);
    // The expedition's lead (first Pokémon) can use its field ability: Static, Synchronize, Keen Eye, Pressure...
    const field = fieldContext(p, team[0]);
    let found = wildEncounter(s.region, rand, { method: s.method, time, player: p, field, at, now: at, weightSpecies: s.habitatScanner?.species });
    // Scouts (Psychic and Flying) sometimes spot something rarer: take the rarer of two sightings.
    if (bonus.rare > 0 && rand(100) < Math.round(bonus.rare * 100)) {
      const other = wildEncounter(s.region, rand, { method: s.method, time, player: p, field, at, now: at, weightSpecies: s.habitatScanner?.species });
      if (rarityShare(s.region, s.method, other.species, p) < rarityShare(s.region, s.method, found.species, p)) found = other;
    }
    // A wandering Snorlax, until the trainer has one registered.
    if (index === snorlaxAt && !draft.pokedex?.caught?.includes(speciesData("Snorlax")?.id)) found = { ...found, species: "Snorlax", level: SNORLAX_LEVEL };
    const species = found.species;
    registerDex(draft, species);
    recordAreaEncounter(draft, s.region, species, "idle");
    const boost = s.chainHistory?.find(
      (checkpoint) => checkpoint.through > index,
    );
    const chain = boost
      ? {
          huntTarget: boost.target,
          huntChain: { species: boost.target, count: boost.count },
          items: draft.items,
        }
      : draft;
    const wild = {
      id: `${s.id}-${index}`,
      species,
      level: found.level,
      xp: 0,
      shiny: rollShiny(focusShinyChance(shinyChanceFor(chain, species), s.rules?.focus), rand),
      ...randomTraits(species, rand),
      moveIds: wildMoves(species, found.level),
    };
    setPlaceForm(wild, found.map);
    applyFieldTraits(wild, field, rand);
    applyFocusIVs(wild, s.rules?.focus, focusRand);
    const memberIds = Object.fromEntries(
      healthy.map((c, i) => [`Slot${i + 1}`, c.id]),
    );
    const b = new Battle({
      formatid: "gen4customgame",
      seed: [rand(65536), rand(65536), rand(65536), rand(65536)],
    });
    const participants = new Set([healthy[0].id]);
    let caught = false,
      attempts = 0, caughtBall = null;
    try {
      b.setPlayer("p1", {
        name: "Idle trainer",
        team: healthy.map((c, i) => ({
          ...battleSet(c),
          name: `Slot${i + 1}`,
        })),
      });
      b.setPlayer("p2", { name: "Wild encounter", team: [asSet(wild, dex)] });
      useBasePP(b);
      for (const mon of b.p1.pokemon) {
        const state = conditions[memberIds[mon.name]];
        mon.hp = toBattleHp(mon, state.hp, state.maxhp);
        if (state.status) mon.setStatus(state.status);
        for (const slot of mon.moveSlots)
          if (state.pp[slot.id] !== undefined)
            slot.pp = Math.min(slot.maxpp, state.pp[slot.id]);
      }
      b.makeRequest("move");
      for (let turn = 0; turn < 80 && !b.ended; turn++) {
        const enemy = b.p2.active[0];
        const context = {
          species, level: wild.level, method: s.method,
          leadLevel: b.p1.active[0]?.level,
          leadSpecies: b.p1.active[0]?.species?.name,
          leadGender: b.p1.active[0]?.gender, wildGender: enemy.gender,
          turns: Math.max(0, b.turn - 1),
          caughtBefore: caughtSpeciesBefore(draft, species),
          dark: isDarkFor(draft, {area:s.region}, at),
        };
        const stock = () => ({basic:balls,great,ultra,...specialBalls});
        const throwBall = (ball) => {
          attempts++;
          if (ball === "basic") { balls--; summary.ballsSpent++; }
          else if (ball === "great") { great--; summary.greatSpent++; }
          else if (ball === "ultra") { ultra--; summary.ultraSpent++; }
          else {
            specialBalls[ball]--;
            summary.specialBallsSpent[ball] = (summary.specialBallsSpent[ball] || 0) + 1;
          }
          recordItemUse(draft, ball);
          const mult = enhanced ? ballMultiplier(ball,context) : null;
          const activeChance = catchChance(species, enemy, ball, wild.shiny, mult);
          caught = rand(100000) / 100000 < idleTierCatchChance(activeChance, bonus.catch, s.rules);
          if (caught) caughtBall = ball;
        };
        // A Quick Ball gets its first-turn bonus before any attacks (one per encounter).
        if (enhanced && attempts === 0 && b.turn <= 1 && !b.p1.activeRequest?.forceSwitch && enemy.hp > 0) {
          const quick = chooseIdleBall(stock(),context,enemy,wild.shiny,{opening:true});
          if (quick) throwBall(quick);
        }
        // The other 2–3 throws are reserved for the usual weakened target.
        // Old runs retain their original Poké → Great → Ultra behavior.
        while (!caught && attempts < catchAttempts && !b.p1.activeRequest?.forceSwitch &&
          enemy.hp > 0 && enemy.hp / enemy.maxhp <= 0.35) {
          const ball = enhanced ? chooseIdleBall(stock(),context,enemy,wild.shiny) :
            balls > 0 ? "basic" : great > 0 ? "great" : ultra > 0 ? "ultra" : null;
          if (!ball) break;
          throwBall(ball);
        }
        if (caught) break;
        const oldTurn = b.turn;
        participants.add(memberIds[b.p1.active[0].name]);
        autoChoose(b, "p1", dex);
        autoChoose(b, "p2", dex);
        participants.add(memberIds[b.p1.active[0].name]);
        if (
          !b.ended &&
          b.turn === oldTurn &&
          !b.p1.activeRequest?.forceSwitch &&
          !b.p2.activeRequest?.forceSwitch
        )
          break;
      }
      syncSketchedMoves({ party: team }, b.p1);
      for (const mon of b.p1.pokemon) delete mon.rivalsSketchSynced;
      syncSketchedMoves(draft, b.p1);
      for (const mon of b.p1.pokemon)
        conditions[memberIds[mon.name]] = {
          ...realHp(mon),
          status: mon.status,
          pp: Object.fromEntries(mon.moveSlots.map((m) => [m.id, m.pp])),
        };
      const heldBefore = Object.fromEntries(
        team.map((c) => [c.id, c.heldItem]),
      );
      consumeHeld({ party: team, itemUsage: draft.itemUsage ??= {} }, b);
      for (const c of team)
        if (heldBefore[c.id] && !c.heldItem)
          summary.itemsUsed[heldBefore[c.id]] =
            (summary.itemsUsed[heldBefore[c.id]] || 0) + 1;
      const defeated = !caught && b.p2.pokemon.every((c) => c.fainted);
      // Repeat catches pay reduced research and advance the shared candy cycle.
      const duplicate = caught && isRepeatCatch(draft, wild.species);
      if (caught) {
        if (enhanced && caughtBall) {
          wild.ball = caughtBall;
          if (caughtBall === "friendball") wild.friendship = 200;
          if (caughtBall === "healball") delete wild.cond;
        }
        summary.money += addMoney(draft, catchPrize(wild.level, draft) * (s.rules?.moneyMultiplier || 1));
        recordAreaCatch(draft, { id: `${s.id}:${index}`, species: wild.species, area: s.region, method: s.method });
        // Idle borrows the active chain at each encounter without mutating it.
        // The expedition shares the active chain, so it stops paying research for the hunted species at the same point.
        summary.research += awardWildResearch(
          draft,
          duplicate ? "catch" : "firstCatch",
          { capped: duplicate && huntResearchDone(chain, species) },
        );
        const { candy, familyCandy } = awardCatchCandy(draft, wild.species, duplicate);
        summary.candies += candy;
        if (familyCandy)
          summary.familyCandies[familyCandy] = (summary.familyCandies[familyCandy] || 0) + 1;
        registerDex(draft, wild.species, true);
        stampRegion(draft, wild, s.region);
        recordLegacyPokemon(draft, "catch", wild, { label: s.region });
        draft.party.push(wild);
        if (wild.shiny) logMoment(draft, "shiny", { species: wild.species, idle: true });
        summary.catches.push({ ...wild, duplicate });
      } else {
        if (defeated) {
          summary.research += awardWildResearch(draft, "defeat");
          summary.money += addMoney(draft, wildPrize(wild.level, draft) * (s.rules?.moneyMultiplier || 1));
        }
      }
      if (caught || defeated) {
        const fossil = rollFossil(draft, s.region, lootRand);
        if (fossil) summary.fossils.push(fossil);
        const foundItem = discoverItem(draft, lootRand, true, null, s.rules?.itemFindDenominator || 4);
        if (foundItem)
          summary.items[foundItem] = (summary.items[foundItem] || 0) + 1;
        const tm = findTM(draft, lootRand, true);
        if (tm) summary.items[tm] = (summary.items[tm] || 0) + 1;
        // Foragers (Grass, Water and Bug) can turn up a second find.
        if (bonus.find > 0 && lootRand(100) < Math.round(bonus.find * 100)) {
          const extra = discoverItem(draft, lootRand, true, null, s.rules?.itemFindDenominator || 4);
          if (extra) summary.items[extra] = (summary.items[extra] || 0) + 1;
        }
      }
      if (caught || defeated)
        recordResearch(
          draft,
          {
            kind: caught ? "catch" : "defeat",
            species,
            level: wild.level,
            area: s.region,
            expeditionId: s.id,
            coopAt: at,
            active: false,
            ...(caught && enhanced && caughtBall ? {ball:caughtBall} : {}),
            shiny: !!wild.shiny,
          },
          Number.isFinite(now) ? now : Date.now(),
        );
      summary.encounters.push({
        ...(caught ? { pokemonId: wild.id } : {}),
        species,
        ...(wild.form !== undefined ? { form: wild.form } : {}),
        level: wild.level,
        shiny: wild.shiny,
        result: caught
          ? "Caught"
          : defeated
            ? "Defeated"
            : healthy.every((c) => conditions[c.id].hp <= 0)
              ? "Party fainted"
              : "No catch",
        at: at,
      });
      if (defeated) {
        awardEVs({ party: team }, species, [...participants]);
        awardEVs(draft, species, [...participants]);
      }
      // Cartridge experience, exactly as in active play (see splitExperience): half split among the Pokémon that
      // fought, half among the whole standing team. Fainted Pokémon get nothing. The type bonus and the catch
      // discount multiply it.
      let xp = 0;
      if (defeated || caught) {
        const standing = team.filter((c) => conditions[c.id].hp > 0 && canEarnXp(c)).map((c) => c.id),
          fighters = standing.filter((id) => participants.has(id)),
          amounts = splitExperience({
            base: speciesData(wild.species)?.baseExperience ?? 65,
            level: wild.level,
            multiplier: (s.rules?.xpMultiplier || 1) * bonus.xp * (caught ? CATCH_XP_MULTIPLIER : 1),
            fighters,
            standing,
          });
        const lead = fighters.find((id) => amounts.has(id));
        xp = lead ? amounts.get(lead) : 0;
        summary.xp += xp;
        for (const c of team) {
          const amount = amounts.get(c.id);
          if (!amount) continue;
          earned[c.id].push({ xp: amount, encounter: index + 1, conscious: true });
          idleGrowth(c, amount, conditions[c.id], dex, summary.evolutions, index + 1, cap);
        }
      }
      if (team.every((c) => conditions[c.id].hp <= 0)) {
        summary.reason = "Party fainted";
        summary.stoppedAt = at;
        break;
      }
    } finally {
      b.destroy();
    }
  }
  // A long enough expedition can bring home a legendary clue from its region.
  const clue = awardLegendaryClue(draft, areaFor(s.region)?.region || "kanto", summary.encounters.length, Number.isFinite(now) ? now : Date.now());
  if (clue) summary.clue = clue;
  // The expedition's own pay, for every encounter it got through (an early return or a fainted party earns less).
  if (s.rules?.wages) {
    const done = summary.encounters.length;
    summary.wages = addMoney(draft, done * idleWage(draft, s.region));
    summary.money += summary.wages;
    const candies = Math.floor(done / IDLE_ENCOUNTERS_PER_CANDY);
    if (candies > 0) {
      grantRewards(draft, { items: { rarecandy: candies } });
      summary.items.rarecandy = (summary.items.rarecandy || 0) + candies;
    }
  }
  // A completed expedition can end with a trainer challenging the team. It
  // auto-resolves from the team's remaining strength; there is no replay.
  if (hasEncounterTable && summary.reason === "Time completed") {
    const trainerRand = randomSource((s.seed ^ 0x7a31c4d5) >>> 0),
      trainer = pickIdleTrainer(s.region, count, trainerRand, draft),
      fighters = team.filter((c) => conditions[c.id].hp > 0);
    if (trainer && fighters.length) {
      const foes = trainer.party.map((m, i) => ({
        id: `${s.id}-trainer-${i}`,
        species: m.species,
        level: m.level,
        xp: 0,
        shiny: false,
        ...randomTraits(m.species, trainerRand),
      }));
      const ids = Object.fromEntries(
        fighters.map((c, i) => [`Slot${i + 1}`, c.id]),
      );
      const b = new Battle({
        formatid: "gen4customgame",
        seed: [
          trainerRand(65536),
          trainerRand(65536),
          trainerRand(65536),
          trainerRand(65536),
        ],
      });
      let won = false;
      try {
        b.setPlayer("p1", {
          name: "Idle trainer",
          team: fighters.map((c, i) => ({ ...battleSet(c), name: `Slot${i + 1}` })),
        });
        b.setPlayer("p2", {
          name: displayName(trainer),
          team: foes.map((c) => asSet(c, dex)),
        });
        useBasePP(b);
        for (const mon of b.p1.pokemon) {
          const state = conditions[ids[mon.name]];
          mon.hp = toBattleHp(mon, state.hp, state.maxhp);
          if (state.status) mon.setStatus(state.status);
          for (const slot of mon.moveSlots)
            if (state.pp[slot.id] !== undefined)
              slot.pp = Math.min(slot.maxpp, state.pp[slot.id]);
        }
        b.makeRequest("move");
        for (let turn = 0; turn < 300 && !b.ended; turn++) {
          const oldTurn = b.turn;
          autoChoose(b, "p1", dex);
          autoChoose(b, "p2", dex);
          if (
            !b.ended &&
            b.turn === oldTurn &&
            !b.p1.activeRequest?.forceSwitch &&
            !b.p2.activeRequest?.forceSwitch
          )
            break;
        }
        syncSketchedMoves({ party: team }, b.p1);
        for (const mon of b.p1.pokemon) delete mon.rivalsSketchSynced;
        syncSketchedMoves(draft, b.p1);
        for (const mon of b.p1.pokemon)
          conditions[ids[mon.name]] = {
            ...realHp(mon),
            status: mon.status,
            pp: Object.fromEntries(mon.moveSlots.map((m) => [m.id, m.pp])),
          };
        won = b.p2.pokemon.every((c) => c.fainted);
      } finally {
        b.destroy();
      }
      const report = {
        id: trainer.id,
        name: displayName(trainer),
        pic: trainer.pic,
        party: trainer.party,
        won,
        xp: 0,
        trainerXp: 0,
        items: {},
      };
      if (won) {
        const xpFighters = fighters.filter(canEarnXp);
        const ids = xpFighters.map((c) => c.id);
        report.xp = trainer.party.reduce(
          (sum, m) =>
            sum +
            (splitExperience({
              base: speciesData(m.species)?.baseExperience ?? 65,
              level: m.level,
              multiplier: TRAINER_XP_MULTIPLIER * (s.rules?.xpMultiplier || 1),
              fighters: ids,
              standing: ids,
            }).get(ids[0]) || 0),
          0,
        );
        report.trainerXp = trainerXpFor(trainer.party);
        addTrainerXP(draft, report.trainerXp, "trainers");
        report.items = awardItems(
          draft,
          trainerRand,
          Math.round(trainer.party.reduce((n, m) => n + m.level, 0) / trainer.party.length),
          false,
        );
        report.money = addMoney(draft, trainerPrize(trainer, trainer.party) * prizeMultiplier(draft));
        summary.money += report.money;
        summary.xp += report.xp;
        // Only the Pokémon that fought earn it (fainted ones get nothing).
        for (const c of xpFighters)
          earned[c.id].push({
            xp: report.xp,
            encounter: count + 1,
            conscious: true,
          });
        for (const mon of trainer.party)
          recordResearch(
            draft,
            {
              kind: "defeat",
              species: mon.species,
              level: mon.level,
              area: s.region,
              expeditionId: s.id,
              active: false,
            },
            Number.isFinite(now) ? now : Date.now(),
          );
        bump(draft, "trainerWins", 1, Number.isFinite(now) ? now : Date.now());
      }
      if (!won) {
        // Losing an idle trainer fight costs 5% of your money (never below zero).
        report.moneyLost = loseMoney(draft, IDLE_LOSS_SHARE);
        summary.moneyLost = report.moneyLost;
      }
      summary.trainer = report;
    }
  }
  // Replay EXP on the live party so overlapping active growth is preserved.
  summary.evolutions = [];
  for (const c of team) {
    const live = draft.party.find((mon) => mon.id === c.id);
    if (!live) continue;
    if (initialHeld[c.id] && !c.heldItem && live.heldItem === initialHeld[c.id])
      live.heldItem = null;
    for (const { xp, encounter, conscious } of earned[c.id])
      gainExperience(draft, live, luckyEggXp(live, xp), summary.evolutions, encounter, conscious, cap);
    // Friendship: the expedition counts as walking (a 50% chance of +1 for every 4 encounters), and a
    // Pokémon that fainted out there loses a little.
    for (let i = 0; i < Math.floor(summary.encounters.length / 4); i++) adjustFriendship(live, "walking", lootRand);
    if (conditions[c.id]?.hp <= 0) adjustFriendship(live, "faintSmall");
  }
  // Pokérus: one roll per idle battle for the separate expedition team.
  // Use the actual return time so a late claim cannot extend an infection.
  for (let i = 0; i < summary.encounters.length; i++)
    afterBattlePokerus(draft, lootRand, summary.endedAt, team.map((c) => c.id));
  for (const c of team) {
    const live = draft.party.find((mon) => mon.id === c.id);
    if (!live) continue;
    // What the expedition left is what the Pokémon has now (and recovers from).
    const k0 = s.start?.[c.id];
    const changed =
      !k0 ||
      conditions[c.id].hp !== k0.hp ||
      (conditions[c.id].status || "") !== (k0.status || "") ||
      JSON.stringify(conditions[c.id].pp) !== JSON.stringify(k0.pp);
    // A Pokémon that did not fight keeps its own recovery clock.
    if (!draft.simulated && s.start && changed) {
      const k = conditions[c.id],
        endedAt = summary.endedAt;
      // Anything it took in active battles while away counts too: keep the lower of the two.
      const cur = live.cond?.hold && live.cond.at !== s.startedAt ? live.cond : null,
        hp = cur ? Math.max(0, Math.min(k.hp, cur.hp ?? k.hp)) : k.hp,
        pp = { ...k.pp };
      if (cur?.pp) for (const id of Object.keys(pp)) pp[id] = Math.min(pp[id], cur.pp[id] ?? pp[id]);
      const status = hp > 0 ? k.status || cur?.status || "" : "";
      live.cond = {
        hp,
        maxhp: k.maxhp,
        pp,
        at: endedAt,
        ...(status ? { status, statusUntil: endedAt + STATUS_MS } : {}),
      };
    }
  }
  if (summary.encounters.length) {
    oakIdleResolved(draft, s.region, now);
    ensureResearch(draft, now).totals.idleRuns++;
    // A finished expedition can turn up an egg of something that lives there.
    const egg = idleEggRoll(draft, s.region, summary.encounters.length, s.seed, now);
    if (egg) summary.egg = { tier: egg.tier };
  }
  if(summary.reason==="Time completed"&&now>=s.endsAt&&summary.encounters.length)noteCoopCounter(draft,"idle",1,summary.endedAt);
  recordAreaIdle(draft, s, { fullTime: !reason && now >= s.endsAt, encounters: summary.encounters.length, types: startingTypes });
  recordRibbonExpedition(draft, team, { fullTime: summary.reason === "Time completed" && now >= s.endsAt, encounters: summary.encounters.length }, summary.endedAt);
  // End the expedition's hold, but keep a concurrent Gym or League run's hold.
  removeIdleSession(draft, s.id);
  releaseConditionHold(draft, summary.endedAt);
  // Back home, the Pokémon that went on this expedition are fully healed. The rest of the party and the boxes are not
  // affected by the expedition at all (they recover on their own clock the whole time).
  if (!draft.simulated) {
    const went = new Set(team.map((c) => c.id));
    for (const c of draft.party) if (went.has(c.id)) delete c.cond;
    summary.healed = true;
  }
  summary.ballsRemaining = balls + great + ultra + countIdleSpecialBalls(specialBalls);
  if (enhanced) summary.specialBallsRemaining = {...specialBalls};
  for (const [id,n] of Object.entries(specialBalls)) {
    const room = Math.max(0, STACK_MAX - (draft.items?.[id] || 0) - idleBallReservation(draft,id));
    const returned = Math.min(n,room);
    draft.items[id] = (draft.items[id] || 0) + returned;
    if (returned < n) summary.money += creditOverflow(draft,id,n-returned);
  }
  draft.balls += balls;
  draft.great += great;
  draft.ultra += ultra;
  draft.boxSlots = collectionSlots(draft);
  summary.chainAfter = chainCountFor(draft);
  summary.party = team.map((c) => ({
    id: c.id,
    species: c.species,
    ...(c.form !== undefined ? { form: c.form } : {}),
    shiny: !!c.shiny,
    level: c.level,
    ...conditions[c.id],
  }));
  settleFocus(draft, s, summary, now, reason, focusRand);
  earnEliteCache(draft, s, summary, now, reason);
  // Keep a record of finished expeditions for Expedition History (newest first).
  const record = JSON.parse(JSON.stringify(summary));
  delete record.acknowledged;
  draft.idleHistory = [record, ...(draft.idleHistory || [])].slice(0, 20);
  if (draft.idleSummary && !draft.idleSummary.acknowledged) {
    (draft.idleSummaryQueue ??= []).push(summary);
  } else draft.idleSummary = summary;
  syncTrainer(draft);
  delete draft.momentClock;
  Object.assign(p, draft);
  if (!draft.idleSecond) delete p.idleSecond;
  return true;
}
// Reviewing a finished expedition only marks it as seen: the Pokémon that went were already healed when it resolved.
export function acknowledgeIdle(p, id) {
  if (!p.idleSummary || p.idleSummary.id !== id)
    throw Error("Expedition summary not found.");
  const cache = eliteCacheFor(p, id);
  if (cache && !cache.receipt) throw Error("Choose your expedition cache reward first.");
  p.idleSummary.acknowledged = true;
  if (p.idleSummaryQueue?.length) {
    p.idleSummary = p.idleSummaryQueue.shift();
    if (!p.idleSummaryQueue.length) delete p.idleSummaryQueue;
  }
}
// Kept for older callers: nothing is pending any more.
export function applyPendingIdleHeal(p) {
  delete p.idleHealPending;
  return false;
}

// Starting another destination never replaces or ends the team already away.
export function changeIdle(p, body, engine, now = Date.now()) {
  return startIdle(p, body, now, undefined, undefined, engine?.dex);
}
