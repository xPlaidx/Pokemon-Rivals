import { claimEliteCache } from "../shared/elite-expeditions.js";
import { PREMIUM_SERVICES_VERSION, premiumServiceAction } from "../shared/premium-services.js";
import { syncChampionCharm } from "../shared/charms.js";
import { RESEARCH_EXCHANGE_VERSION, buyResearchExchange } from "../shared/research-exchange.js";
import { RESEARCH_CONTRACTS_VERSION, buyResearchContract } from "../shared/research-contracts.js";
import { AI as FrontierAI } from "../shared/trainer-ai.js";
import { armBattleBreakdown, battleBreakdown, opponentRecap } from "../shared/battle-breakdown.js";
import { REGIONAL_CONDITIONS_VERSION, regionalConditionForArea } from "../shared/regional-conditions.js";
import { bugContestEncounter, enterRegionalActivity, finishRegionalActivity, awardBugContest, bugContestMessage, conventionOpponent, conventionTrainerCard } from "../shared/regional-activities.js";
import { buySpecialOrder, SPECIAL_ORDERS_VERSION } from "../shared/special-orders.js";
import { updateSavedParties } from "../shared/saved-parties.js";
import { startTournament, worldMatchPreview, isCompetitiveWorld, cupBattleSetup, settleSoloTournament, leaveSoloTournament, tournamentBattleView, TOURNAMENT_ENVIRONMENT } from "../shared/world-tournament.js";
import { grantLivingWorldCatch, livingWorldCatchMessage, markLivingWorldEncounter } from "../shared/living-world.js";
import { snapshotLegacyTeam, pruneTrainerLegacy } from "../shared/trainer-legacy.js";
import { creditHuntBank, markHuntRewardEncounter, withHuntRewards } from "../shared/hunt-reward-bank.js";
import { MONEY_CAP as HUNT_MONEY_CAP } from "../shared/money.js";
import { STACK_MAX as HUNT_STACK_MAX } from "../shared/stack.js";
import { addTrainerXP as addHuntTrainerXP } from "../shared/trainer-progress.js";
import { battleRegionFor, scaleSet } from "../shared/level-scale.js";
import { battleChoiceError, rejectBattleChoice } from "../shared/battle-choice.js";
import { caughtSpeciesBefore } from "../shared/balls.js";
import { assertFriendItems } from "../shared/friend-item-clause.js";
import { FRIEND_BATTLE_LEVEL, FFA_TEAM_SIZE, FRIEND_TEAM_SIZE, friendBattleSet, friendPool, checkFriendTeam } from "../shared/friend-battle.js";
import { fieldMethodUnlocks } from "../shared/trainer-progress.js";
import { claimChristmasGift } from "../shared/christmas-gift.js";
import { grantThanksGifts, markThanksSeen, skipThanksGifts } from "../shared/thanks-gift.js";
import { grantUnlockGifts } from "../shared/unlock-gifts.js";
import { buyCosmetic, equipCosmetic } from "../shared/cosmetics.js";
import { applyEggSteps } from "../shared/egg-steps.js";
import { grantSplitUpdate, skipSplitUpdate, markSplitSeen, retrainEVs, retrainNature } from "../shared/split-update.js";
import { allocateActiveEVs } from "../shared/ev-allocation.js";
import { selectActiveTrait } from "../shared/active-traits.js";
import { learnBuildMove } from "../shared/build-move-import.js";
import { splitItemChoice, prepareDoublesItems, chooseWithItems } from "../shared/doubles-items.js";
import { validBattleChoice } from "../shared/battle-choice.js";
import { releaseForResearch, releaseWithCandies, usePokemonCandy, CANDIES_PER_RELEASE } from "../shared/oak-research.js";
import { claimAreaQuest } from "../shared/area-quest-rewards.js";
import { keepGen3Moves } from "../shared/gen4-migration.js";
import { markGen4Seen } from "../shared/gen4-notice.js";
import { isDarkFor } from "../shared/dark-place.js";
import { claimSpeciesResearch, claimAreaMastery } from "../shared/field-research.js";
import { claimReadyRewards } from "../shared/reward-claims.js";
import { claimGift } from "../shared/gifts.js";
import { assertGymAction } from "../shared/gym-actions.js";
import { TEST_TRAINER, recordFriendActivity, recordTradeActivity } from "../shared/friend-activity.js";
import { executeTrade, tradeBlock } from "../shared/trades.js";
import {
  conditionNow,
  battleTeam,
  applyConditionToBattle,
  syncConditionFromBattle,
  healOutsideBattle,
  healAtCenter,
  awayIds,
} from "../shared/condition.js";
import { catalog } from "../shared/game-data.js";
import {
  manageMoves,
  normalizeGrowth,
  ownedMoves,
} from "../shared/pokemon-growth.js";
import { battleEnvironment } from "../shared/battle-environment.js";
import { recordAreaEncounter } from "../shared/area-encounters.js";
import { renamePokemon, favoritePokemon } from "../shared/pokemon-identity.js";
import { MART_ORDER_POLICY, buyItem, buyRestock, sellItem, teachTM } from "../shared/mart.js";
import { friendshipOf } from "../shared/friendship.js";
import { isBallId, spendBall, ballMultiplier } from "../shared/balls.js";
import { repelMinLevel, spendRepel } from "../shared/repel.js";
import {
  ensureItems,
  projectReady,
  donateResearch,
  equipItem,
  gatherHeldItems,
  useRareCandy,
  useBattleItem,
  spendCatchTurn,
  battleHeld,
  consumeHeld,
  discoverItem,
  ITEMS,
} from "../shared/items.js";
import { applyCatchRewards, catchMessage } from "../shared/catch-rewards.js";
import {
  settleWildResult,
  awardExpeditionBonus,
} from "../shared/wild-result.js";
import {
  syncTrainer,
  ensureTrainer,
  assertApproach,
  markAreaSeen,
} from "../shared/trainer-progress.js";
import {
  ensureResearch,
  recordResearch,
  claimResearch,
  rerollDaily,
  validateLegendary,
  consumePermit,
  legendEncounterChance,
  simulateResearch,
} from "../shared/research-quests.js";
import { assertArea, areaFor } from "../shared/expeditions.js";
import { wildEncounter } from "../shared/swarms.js";
import { rollFossil, startFossilRevival, collectFossilEgg } from "../shared/fossils.js";
import { openRegion } from "../shared/region-progress.js";
import { setCurrentRegion } from "../shared/caught-region.js";
import { trainerAiFlags, trainerItems, SIMULATED_FRIEND_AI } from "../shared/trainer-ai.js";
import { timeOfDayFor } from "../shared/time-of-day.js";
import { startSafari, safariSearch, safariKeepSearching, safariAct, endSafari, closeSafari, hasRun } from "../shared/safari.js";
import {
  beginTrainerBattle,
  trainerDef,
  startLeagueRun,
  endLeagueRun,
  endGymRun,
  settleTrainerResult,
  forfeitTrainer,
  displayName,
  trainerCard,
  renameRival,
  chooseStarter,
} from "../shared/trainers.js";
import {
  randomTraits,
  abilityFor,
  awardEVs,
  rememberParticipant,
  ensureTraits,
  refillSimulated,
} from "../shared/individuals.js";
import {
  changeIdle,
  settleIdle,
  acknowledgeIdle,
  applyPendingIdleHeal,
  idleView,
  checkpointIdleChain,
} from "../shared/idle.js";
import { applyParty, renameBox, releasePokemon, ensureBoxStorage, reorderBoxes, assertBoxLayoutRevision } from "../shared/storage.js";
import {
  pools,
  shinyChanceFor,
  rollShiny,
  shinyChance,
  trackSpecies,
  encounterSpecies,
  recordCatch,
  breakChain,
  awardWildResearch,
  applyChainIVs,
} from "../shared/trainer-actions.js";
import { giveWildHeld } from "../shared/wild-held.js";
import { retireHeartScales } from "../shared/retired-items.js";
import { fieldContext, applyFieldTraits, heldBoost } from "../shared/field-abilities.js";
import { valuesFor } from "../shared/pokemon-details.js";
import { Battle, Dex } from "@pkmn/sim";
import "../shared/custom-sim-items.js";
import { runTestTool, lockSimulatedRegions } from "../shared/test-tools.js";
import { ensureOakRequests, claimOakRequest, skipOakRequest, simulateOakRequests } from "../shared/oak-requests.js";
import { ensureEggs, incubateEgg, removeEgg, dismissHatch, dismissSpecialEgg, sellEgg, reorderEggs, swapEgg, depositDaycare, swapDaycare, withdrawDaycare, collectDaycareEgg, collectDaycareEggs, setDaycareMode, reviewDaycareTraining } from "../shared/eggs.js";
import { EEVEE_QUEST, PORYGON_QUEST } from "../shared/area-quests.js";
import { battleSafeBlock, setPartyLock, sameParty } from "../shared/battle-safe.js";
import { day, refresh, gain, catchChance } from "../shared/economy.js";
import { snapshot, advanceAI, banWildMoves, useBasePP } from "../shared/battle.js";
import { createQuadsBattle, armQuads, isQuads, quadsSnapshot, playQuadsTurn, advanceQuadsAI, placements as quadsPlacements } from "../shared/quads.js";
import { createFfaBattle, armFfa, isFfa, ffaSnapshot, commitFfa, forfeitFfa, playFfaTurn, advanceFfaAI, placements } from "../shared/ffa.js";
import { applyBuild, pickBuilds, saveBuild, deleteBuild, saveBuildTeam, deleteBuildTeam, saveBuildPlan, ensureBuildCapacity } from "../shared/builds.js";
// The Pokémon chosen for a simulated friend battle, each wearing its chosen build (the Pokémon themselves are not changed).
function pickBuiltTeam(p, ids, builds, size) {
  const chosen = [...new Set(ids.map(String))];
  if (chosen.length !== size) throw Error(`Pick exactly ${size} Pokémon for your team.`);
  checkFriendTeam(p,chosen,size===4?"doubles":"singles","collection");
  const worn = pickBuilds(p, chosen, builds);
  return chosen.map((id) => {
    const c = friendPool(p, "collection").find((x) => x.id === id);
    if (!c) throw Error("Choose Pokémon from your collection.");
    return applyBuild(p, c, worn[id]);
  });
}
import { claimFrontierGoals } from "../shared/frontier-goals.js";
import { towerOf, startTowerRun, beginTowerBattle, towerBattleSetup, applyTowerState, leaveTower, buyTowerItem, TOWER_ENVIRONMENT } from "../shared/battle-tower.js";
import { startFactoryRun, pickFactoryTeam, startHallRun, openFrontierBattle, settleFrontierResult, leaveFrontier, frontierBattleView, factoryOf, hallOf } from "../shared/frontier-facilities.js";
import { expansionFacility, startExpansionRun, castleService, stopArcadeBoard } from "../shared/frontier-expansion.js";
import { formSpecies, setPlaceForm } from "../shared/forms.js";
import { changeForm, settleForms } from "../shared/form-change.js";
export const GUEST_KEY = "rivals.guest.v1";
export const SIMULATED_KEY = "rivals.simulated.v1";
const dex = Dex.mod("gen4");

function randomInt(max) {
  const a = new Uint32Array(1),
    limit = Math.floor(2 ** 32 / max) * max;
  do {
    crypto.getRandomValues(a);
  } while (a[0] >= limit);
  return a[0] % max;
}
function creature(species, level = 5, chance = shinyChance()) {
  return {
    ...randomTraits(species, randomInt),
    id: crypto.randomUUID(),
    species,
    level,
    xp: 0,
    shiny: rollShiny(chance, randomInt),
  };
}
function toSet(c) {
  return {
    rivalsId: c.id,
    name: c.nickname || c.species,
    gender: c.gender,
    species: formSpecies(c.species, c.form), // Unown's letter, so the battle shows it
    level: Math.min(100, c.level),
    ability: abilityFor(c, dex),
    moves: ownedMoves(c),
    item: c.heldItem || undefined,
    nature: c.nature || "Serious",
    ivs: c.ivs,
    evs: c.evs,
    happiness: friendshipOf(c), // Return and Frustration
    rivalsPpUps: c.ppUps || null,
    shiny: c.shiny,
  };
}
function details(p) {
  ensureBoxStorage(p);
  ensureBuildCapacity(p);
  retireHeartScales(p, true);
  grantThanksGifts(p);
  grantUnlockGifts(p);
  grantSplitUpdate(p);
  ensureItems(p);
  ensureOakRequests(p);
  ensureEggs(p);
  syncTrainer(p);
  ensureResearch(p);
  const { buildPlanRequests: _receipts, tournamentPrivate: _tournamentPrivate, ...view } = refillSimulated(p);
  return {
    ...view,
    idleExpedition: idleView(p, { Battle, dex }),
    idleSecond: p.idleSecond ? idleView(p, { Battle, dex }, Date.now(), p.idleSecond) : null,
    parallelIdleVersion: 1, idleSpecialBallsVersion: 1, eliteExpeditionsVersion: 1, eliteExpeditionLocationsVersion: 1, expeditionFocusVersion: 1,
    guest: true,
    expandableBoxes: 1,
    expandableBuilds: 1,
    endgameGoalsVersion: 1,
    rewardClaimsVersion: 1,
    savedPartiesVersion: 1,
    activeEVAllocation: 1, activeTraitSelection: 1,
    buildImportV2: 1,
    regionalConditionsVersion: REGIONAL_CONDITIONS_VERSION,
    fossilTicketsVersion: 1,
    specialOrdersVersion: SPECIAL_ORDERS_VERSION,
    researchExchangeVersion: RESEARCH_EXCHANGE_VERSION,
    researchContractsVersion: RESEARCH_CONTRACTS_VERSION,
    premiumServicesVersion: PREMIUM_SERVICES_VERSION,
    martOrderPolicy: MART_ORDER_POLICY,
    frontierExpansion: 1, frontierDoubles: 1,
    ribbonProgress: 1,
    worldTournamentCompetitive: 1,
    tournamentMatchPreview: worldMatchPreview(p),
    researchCandyRate: CANDIES_PER_RELEASE,
    releaseCandies: CANDIES_PER_RELEASE, // candies paid for each Pokémon released from a box
    fieldMethods: fieldMethodUnlocks(p),
    party: p.party.map((c) => {
      const s = dex.species.get(formSpecies(c.species, c.form));
      return {
        ...c,
        ...valuesFor(c, dex, false),
        types: s.types,
        ability: abilityFor(c, dex),
        number: s.num,
        nature: c.nature || "Serious",
        moves: ownedMoves(c).map((id) => catalog.moves[id]),
        condition: conditionNow(c, Date.now(), dex, p.simulated),
      };
    }),
  };
}
function team(p) {
  const away = awayIds(p);
  return p.teamIds
    .filter((id) => !away.has(id))
    .map((id) => p.party.find((c) => c.id === id))
    .filter(Boolean);
}
function view(e) {
  return e
    ? {
        ...(isFfa(e.battle) ? ffaSnapshot(e.battle, "p1") : isQuads(e.battle) ? quadsSnapshot(e.battle, "p1") : snapshot(e.battle)),
        ...(e.battle.ended ? { breakdown: battleBreakdown(e.battle), opponentRecap: opponentRecap(e) } : {}),
        kind: e.kind,
        environment: e.environment,
        ...(e.kind === "tower" ? frontierBattleView(e) : {}),
        ...(e.kind === "tournament" ? tournamentBattleView(e) : {}),
        ...(e.kind === "trainer" ? { trainer: e.regionalConventionDef ? conventionTrainerCard(e.regionalConventionDef) : trainerCard(e.trainerId, e.trainerName) } : {}),
        ...(e.kind === "trainer" && e.result?.moneyLost ? { moneyLost: e.result.moneyLost } : {}),
      }
    : null;
}
export function createGuestClient(
  storage = localStorage,
  { simulated = false } = {},
) {
  const key = simulated ? SIMULATED_KEY : GUEST_KEY;
  function read() {
    let raw;
    try {
      raw = storage.getItem(key);
    } catch {
      throw Error(
        "This device could not open your save. Close Pokemon Rivals and open it again.",
      );
    }
    if (!raw) return null;
    try {
      const data = JSON.parse(raw);
      if (
        data.version !== 1 ||
        !Array.isArray(data.player?.party) ||
        !Array.isArray(data.player?.teamIds)
      )
        throw Error();
      ensureTrainer(data.player);
      ensureBuildCapacity(data.player);
      data.player.trainerId ??= crypto.randomUUID();
      // The mode used to be called Guest: its default trainer name follows the new name.
      if (data.player.guest && !data.player.simulated && data.player.name === "Guest") data.player.name = "Local";
      keepGen3Moves(data.player);
      for (const c of data.player.party) {
        ensureTraits(c, randomInt);
        normalizeGrowth(c);
      }
      settleForms(data.player);
      refillSimulated(data.player);
      lockSimulatedRegions(data.player);
      return data;
    } catch {
      throw Error(
        "Your local save could not be read. It has been kept unchanged.",
      );
    }
  }
  function write(data) {
    ensureBoxStorage(data.player);
    ensureBuildCapacity(data.player);
    pruneTrainerLegacy(data.player);
    syncTrainer(data.player);
    try {
      storage.setItem(key, JSON.stringify(data));
    } catch {
      throw Error(
        "Your device could not save progress. Free some storage on this device and try again.",
      );
    }
  }
  function start(starter = "Bulbasaur") {
    const previous = read();
    if (previous) return details(refresh(previous.player));
    if (!["Bulbasaur", "Charmander", "Squirtle"].includes(starter))
      throw Error("Choose a starter.");
    const first = { ...creature(starter), region: "kanto", acquiredAt: Date.now() }; // same shiny odds as any other Pokémon
    const p = {
      starter: starter.toLowerCase(),
      starterPending: true,
      rivalPending: true,
      name: simulated ? "Simulated" : "Local",
      trainerId: crypto.randomUUID(),
      simulated,
      guest: true,
      tickets: 7,
      day: day(),
      gen4Rules: true,
      party: [first],
      teamIds: [first.id],
      research: 0,
      candies: 0,
      balls: 10,
      great: 0,
      encounter: null,
      friends: [],
      rewards: [],
    };
    skipThanksGifts(p);
    skipSplitUpdate(p);
    refillSimulated(p);
    write({ version: 1, player: p, battle: null });
    return details(p);
  }
  function api(path, body) {
    const data = read();
    if (!data) throw Error("Start your local adventure first.");
    const p = refresh(data.player);
    syncChampionCharm(p);
    grantThanksGifts(p);
    grantUnlockGifts(p);
    grantSplitUpdate(p);
    let entry = null;
    let recoveryNotice = data.notice;
    function begin(kind, opponent) {
      // Wild battles start from what the team has left; practice stays at full.
      const now = Date.now();
      if (kind === "wild") banWildMoves(opponent); // no Perish Song on a wild Pokémon, nor on one caught from it
      const lineup = kind === "wild" ? battleTeam(p, now, dex) : team(p);
      entry?.battle.destroy();
      const raw = new Battle({ formatid: "gen4customgame" });
      const b = kind === "wild" ? raw : armBattleBreakdown(raw);
      const capRegion = kind === "wild" ? battleRegionFor(p, opponent?.area) : null;
      b.setPlayer("p1", {
        name: p.name,
        team: lineup.map((c) => scaleSet(p, c, { ...toSet(c), item: battleHeld(p, c) }, capRegion, dex)),
      });
      b.setPlayer("p2", {
        name: kind === "wild" ? "Wild encounter" : "Practice rival",
        team: [toSet(opponent)],
      });
      if (kind === "wild") applyConditionToBattle(b, p, now, dex);
      entry = {
        kind,
        battle: b,
        participants: [],
        environment: kind === "wild" ? battleEnvironment(p.encounter, p) : null,
      };
      rememberParticipant(entry);
      syncConditionFromBattle(p, entry);
    }
    if (data.battle) {
      try {
        entry = {
          kind: data.battle.kind,
          environment:
            data.battle.environment ||
            (data.battle.kind === "wild"
              ? battleEnvironment(p.encounter)
              : null),
          participants: data.battle.participants || [],
          settled: data.battle.settled,
          battle: armBattleBreakdown(armQuads(armFfa(Battle.fromJSON(data.battle.state))), { restore:true }),
          ...(data.battle.kind === "tournament" ? { tournament:data.battle.tournament, trainer:data.battle.trainer, towerBattle:data.battle.towerBattle } : {}),
          ...(data.battle.kind === "tower"
            ? { facility: data.battle.facility, trainer: data.battle.trainer, towerBattle: data.battle.towerBattle, result: data.battle.result }
            : {}),
          ...(data.battle.kind === "trainer"
            ? {
                trainerId: data.battle.trainerId,
                regionalConventionDef: data.battle.regionalConventionDef,
                regionalActivity: data.battle.regionalActivity,
                legacyLineup: data.battle.legacyLineup,
                trainerName: data.battle.trainerName,
                party: data.battle.party,
                rematch: data.battle.rematch,
                settled: data.battle.settled,
                result: data.battle.result,
              }
            : {}),
        };
        if (
          !entry.battle.p1.active.every(
            (mon) => mon && typeof mon.getMoveRequestData === "function",
          )
        )
          throw Error("Legacy preview state");
      } catch {
        entry = null;
        if (!isCompetitiveWorld(p.tournament?.run)) {
          if (p.encounter) {
            // An unstartable saved encounter stays saved until the party can fight.
            try { battleTeam(p, Date.now(), dex); begin("wild", p.encounter); } catch { entry = null; }
          } else begin("practice", { species: "Rattata", level: 5 });
        }
        recoveryNotice =
          "This encounter restarted after an app update. Your collection and inventory were kept.";
      }
    }
    if (!entry && isCompetitiveWorld(p.tournament?.run) && p.tournament.run.phase === "battle") {
      p.tournament.run.phase = "ready";
    }
    let result;
    try {
      if (body !== undefined) assertGymAction(p, path);
      retireHeartScales(p, true);
      checkpointIdleChain(p);
      settleIdle(p, { Battle, dex });
      refillSimulated(p);
      if (path === "me") result = details(p);
      else if (path === "rooms" && body === undefined) result = [];
      else if (path === "battle" && body === undefined) {
        if (p.encounter && (!entry || entry.battle.ended)) {
          let ready = false;
          try { battleTeam(p, Date.now(), dex); ready = true; } catch {}
          if (ready) begin("wild", p.encounter);
        }
        result = entry && !(p.encounter && entry.battle.ended)
          ? {
              ...view(entry),
              ...(recoveryNotice ? { notice: recoveryNotice } : {}),
            }
          : null;
      }
      else if (path === "idle/start") {
        if (entry && !entry.battle.ended)
          throw Error("Finish your battle before starting idle play.");
        changeIdle(p, body, { Battle, dex });
        result = details(p);
      } else if (path === "idle/recall") {
        if (!p.idleExpedition) throw Error("No idle expedition is running.");
        settleIdle(p, { Battle, dex }, Date.now(), "Recalled", body?.id);
        result = details(p);
      } else if (path === "idle/finish" && simulated && p.simulated) {
        if (!p.idleExpedition) throw Error("Start an idle expedition first.");
        const session = body?.id ? [p.idleExpedition,p.idleSecond].find(s => s?.id === body.id) : p.idleExpedition;
        if (!session) throw Error("That expedition is not running.");
        const shift = Math.max(0, session.endsAt - Date.now());
        session.startedAt -= shift;
        session.endsAt -= shift;
        settleIdle(p, { Battle, dex });
        result = details(p);
      } else if (path === "idle/claim-cache") {
        claimEliteCache(p, body);
        result = details(p);
      } else if (path === "idle/ack") {
        acknowledgeIdle(p, body.id, !p.encounter && !(entry && !entry.battle.ended));
        result = details(p);
      } else if (path.startsWith("testtools/") && simulated && p.simulated) {
        if (p.encounter || (entry && !entry.battle.ended)) throw Error("Finish your battle first.");
        const testMessage = runTestTool(p, path.slice("testtools/".length), body, dex);
        result = { ...details(p), testMessage };
      } else if (path === "quests/simulate" && simulated && p.simulated) {
        if (p.encounter || (entry && !entry.battle.ended))
          throw Error("Finish your battle first.");
        simulateResearch(p, body);
        result = details(p);
      } else if (path === "quests/claim-all") {
        const receipt = claimReadyRewards(p, body);
        result = { player: details(p), ...receipt };
      } else if (path === "quests/claim") {
        claimResearch(p, body);
        result = details(p);
      } else if (["quests/reroll", "species-research/claim", "area-mastery/claim"].includes(path)) {
        const given = path === "quests/reroll" ? rerollDaily(p, body)
          : path === "species-research/claim" ? claimSpeciesResearch(p, body?.species || null)
          : claimAreaMastery(p, body?.id || null);
        result = { player: details(p), given };
      } else if (path === "quests/encounter") {
        if (entry && !entry.battle.ended)
          throw Error(
            "Finish your battle before starting research encounters.",
          );
        const quest = validateLegendary(p, body.id);
        consumePermit(p, body.id);
        p.encounter = {
          ...creature(
            quest.species,
            quest.level,
            legendEncounterChance(p, quest),
          ),
          legendaryQuest: quest.id,
          region: quest.region || "kanto",
          area: quest.area,
        };
        p.expeditionLocation = quest.area;
        recordAreaEncounter(p, quest.area, p.encounter.species, "active");
        begin("wild", p.encounter);
        result = { player: details(p), battle: view(entry) };
      } else if (path === "region/open") {
        if (entry && !entry.battle.ended) throw Error("Finish your battle before opening a new region.");
        const starter = String(body?.starter || "");
        openRegion(p, String(body?.region || ""), starter, { ...creature(starter, 5, shinyChanceFor(p, starter)) });
        result = details(p);
      } else if (path === "region") {
        setCurrentRegion(p, String(body?.region || ""));
        result = details(p);
      } else if (path === "track") {
        if (!(body.species === null && p.huntTarget) && (p.encounter || (entry && !entry.battle.ended)))
          throw Error(
            "Finish your battle before changing tracking or training.",
          );
        trackSpecies(p, body.species);
        result = details(p);
      } else if (
        [
          "lab/donate",
  "lab/research-exchange",
  "lab/research-contract",
          "mart/buy",
          "mart/restock",
          "mart/premium",
          "mart/special-order",
          "mart/sell",
          "items/teach",
          "items/equip",
          "items/gather",
          "cosmetics/buy",
          "cosmetics/equip",
          "eggs/steps",
          "items/candy",
          "items/heal",
          "center/heal",
          "league/start",
          "league/abandon",
          "gym/abandon",
          "oak/claim",
          "oak/skip",
          "oak/simulate",
          "oak/fossil-start",
          "oak/fossil-start-ticket",
          "oak/fossil-collect",
          "eggs/incubate",
          "eggs/remove",
          "eggs/reorder",
          "eggs/swap",
          "daycare/deposit",
          "daycare/swap",
          "daycare/withdraw",
          "daycare/collect",
          "daycare/mode",
          "daycare/review-training",
          "eggs/seen",
          "eggs/special-seen",
          "eggs/sell",
          "pokemon/moves",
          "pokemon/evolution-seen",
          "pokemon/release",
  "oak/release",
  "pokemon/candy",
  "thanks/seen",
  "christmas/claim",
  "split/seen",
  "gen4/seen",
  "pokemon/retrain",
  "pokemon/ev-allocation",
  "pokemon/active-trait",
  "pokemon/build-move",
        ].includes(path)
      ) {
        const inBattle = p.encounter || (entry && !entry.battle.ended);
        let strandedCenter = false;
        if (path === "center/heal" && p.encounter && (!entry || entry.battle.ended)) {
          try { battleTeam(p, Date.now(), dex); } catch { strandedCenter = true; }
        }
        if (inBattle && !strandedCenter && battleSafeBlock(p, path, body))
          throw Error(
            path.startsWith("lab/") || path.startsWith("oak/")
              ? "Finish your battle before using the lab."
              : path.startsWith("items/")
                ? "Finish your battle before changing items."
                : path.startsWith("mart/")
                  ? "Finish your battle before shopping."
                : "Finish your battle first.",
          );
        setPartyLock(inBattle);
        if (path === "lab/donate") donateResearch(p, body);
      else if (path === "lab/research-exchange") buyResearchExchange(p, body);
      else if (path === "lab/research-contract") buyResearchContract(p, body);
        else if (path === "mart/premium") premiumServiceAction(p, body);
        else if (path === "mart/restock") buyRestock(p, body?.lines, body?.total, Date.now(), body?.martPolicy);
        else if (path === "mart/special-order") buySpecialOrder(p, body);
        else if (path === "mart/buy") buyItem(p, body.item, body.quantity === undefined ? 1 : body.quantity, Date.now(), body?.martPolicy);
        else if (path === "mart/sell") sellItem(p, body.item, body.quantity === undefined ? 1 : body.quantity);
        else if (path === "items/teach") teachTM(p, body.id, body.item, body.replace ?? null);
        else if (path === "items/equip")
          equipItem(p, body.id, body.item ?? null);
        else if (path === "items/gather") gatherHeldItems(p, body.ids, body.expected);
        else if (path === "eggs/steps") applyEggSteps(p, body);
        else if (path === "cosmetics/buy") buyCosmetic(p, body.kind, body.id);
        else if (path === "cosmetics/equip") equipCosmetic(p, body.kind, body.kind === "seals" || body.kind === "pins" ? body.ids : body.id);
        else if (path === "items/heal") healOutsideBattle(p, body, dex);
        else if (path === "center/heal") healAtCenter(p, dex);
        else if (path === "eggs/incubate") incubateEgg(p, body.id, Date.now(), Number.isInteger(body.slot) ? body.slot : undefined);
        else if (path === "eggs/remove") removeEgg(p, body.id);
        else if (path === "eggs/reorder") reorderEggs(p, body.ids || []);
        else if (path === "eggs/swap") swapEgg(p, body.inId, body.outId);
        else if (path === "daycare/deposit") depositDaycare(p, body.id, body.pair, Date.now(), body.slot || null);
        else if (path === "daycare/swap") swapDaycare(p, body.id, body.pair, body.slot, body.expected);
        else if (path === "daycare/withdraw") withdrawDaycare(p, body.id);
        else if (path === "daycare/mode") setDaycareMode(p, body.pair, body.mode);
        else if (path === "daycare/review-training") reviewDaycareTraining(p, body.pair, body.choices);
        else if (path === "daycare/collect") (body.all === true ? collectDaycareEggs : collectDaycareEgg)(p, body.pair);
        else if (path === "eggs/seen") dismissHatch(p, body.eventId);
        else if (path === "eggs/special-seen") dismissSpecialEgg(p, body.eggId);
        else if (path === "eggs/sell") sellEgg(p, body.id);
        else if (path === "oak/claim") claimOakRequest(p, body.id);
        else if (path === "oak/skip") skipOakRequest(p, body.id);
        else if (path === "oak/simulate") simulateOakRequests(p);
        else if (path === "oak/fossil-start") startFossilRevival(p, body.id);
        else if (path === "oak/fossil-start-ticket") startFossilRevival(p, body.id, Date.now(), { ticket: true });
        else if (path === "oak/fossil-collect") collectFossilEgg(p);
        else if (path === "league/start") startLeagueRun(p);
        else if (path === "league/abandon") endLeagueRun(p, "abandoned");
        else if (path === "gym/abandon") endGymRun(p, "left");
        else if (path === "pokemon/moves") manageMoves(p, body);
        else if (path === "pokemon/release") releaseWithCandies(p, body.ids, body.closeGaps === true, body.protectFavorites === true);
        else if (path === "oak/release") releaseForResearch(p, body.ids); // older clients still call this route
        else if (path === "pokemon/candy") usePokemonCandy(p, body);
        else if (path === "christmas/claim") claimChristmasGift(p);
      else if (path === "thanks/seen") markThanksSeen(p, body.id);
        else if (path === "split/seen") markSplitSeen(p);
        else if (path === "gen4/seen") markGen4Seen(p);
        else if (path === "pokemon/ev-allocation") allocateActiveEVs(p, body.id, body.evs, dex);
        else if (path === "pokemon/active-trait") selectActiveTrait(p, body.id, body.kind, body.value);
        else if (path === "pokemon/build-move") learnBuildMove(p, body.id, body.move);
        else if (path === "pokemon/retrain") (body.kind === "nature" ? retrainNature(p, body.id, body.nature) : retrainEVs(p, body.id, body.evs));
        else if (path === "pokemon/evolution-seen")
          p.evolutionEvents = (p.evolutionEvents || []).filter(
            (event) => event.eventId !== body.eventId,
          );
        else useRareCandy(p, body.id, body.item, body.quantity, body.stat);
        result = details(p);
      } else if (path === "items/use") {
        if (entry?.kind === "tower" && !expansionFacility(entry.facility)) throw Error("No items in the Battle Tower.");
        if (entry?.kind === "tower" || entry?.kind === "tournament") throw Error("No Bag items in this battle.");
        rememberParticipant(entry);
        useBattleItem(p, entry, body);
        markHuntRewardEncounter(p, entry?.kind, body.huntRewards);
        rememberParticipant(entry);
        syncConditionFromBattle(p, entry);
        settleWildResult(p, entry, randomInt);
        settleTrainerResult(p, entry, randomInt);
        result = { player: details(p), battle: view(entry) };
      } else if (path === "pokemon/favorite") {
        favoritePokemon(p, body.id, body.favorite);
        result = details(p);
      } else if (path === "pokemon/form") {
        if (entry && !entry.battle.ended)
          throw Error("Finish your battle before changing a Pokémon’s form.");
        changeForm(p, body);
        result = details(p);
      } else if (path === "pokemon/name") {
        if (entry && !entry.battle.ended)
          throw Error("Finish your battle before renaming Pokémon.");
        renamePokemon(p, body.id, body.name);
        result = details(p);
      } else if (path === "rival/name") {
        renameRival(p, body.name);
        result = details(p);
      } else if (path === "starter") {
        chooseStarter(p, body.starter, {
          ...creature(body.starter),
          shiny: false,
        });
        result = details(p);
      } else if (path === "party/saved") {
        updateSavedParties(p, body, { battleInProgress: !!entry && !entry.battle.ended });
        result = details(p);
      } else if (path === "box/name") {
        assertBoxLayoutRevision(p, body.boxLayoutRevision);
        renameBox(p, body.index, body.name);
        result = details(p);
      } else if (path === "box/reorder") {
        reorderBoxes(p, body.order, body.boxLayoutRevision);
        result = details(p);
      } else if (path === "party") {
        const ids = body.ids;
        if (entry && !entry.battle.ended && !sameParty(p, ids))
          throw Error("Finish your battle before changing your party.");
        if (body.boxSlots !== undefined) assertBoxLayoutRevision(p, body.boxLayoutRevision);
        applyParty(p, ids, body.boxSlots);
        result = details(p);
      } else if (path === "expedition") {
        if (p.encounter) throw Error("Finish your current encounter first.");
        if (entry && !entry.battle.ended) throw Error("Finish your current battle first.");
        assertArea(body.region, body.method, p);
        assertApproach(p, body.region, body.method);
        const encounterAt = Date.now(), field = fieldContext(p);
        battleTeam(p, encounterAt, dex);
        const condition = regionalConditionForArea(p, body.region, encounterAt);
        const weather = (condition?.kind === "heavy-rain" || condition?.kind === "thunderstorm") ? condition : null;
        if (body.regionalWeather && (!weather || weather.id !== body.regionalWeather || weather.method !== body.method))
          throw Error("That regional weather has ended. Check the region for the latest conditions.");
        let regionalContest;
        if (body.regionalActivity !== undefined) {
          regionalContest = bugContestEncounter(p, body.region, body.regionalActivity, randomInt, encounterAt);
        }
        const found = regionalContest?.found || wildEncounter(body.region, randomInt, {
          field,
          player: p,
          method: body.method,
          target: p.huntTarget,
          minLevel: repelMinLevel(p),
          time: timeOfDayFor(p, encounterAt),
          at: encounterAt,
          now: encounterAt,
          regionalCondition: weather,
          livingWorld: true,
        });
        if (!regionalContest) spendRepel(p);
        p.encounter = creature(
          found.species,
          found.level,
          shinyChanceFor(p, found.species),
        );
        applyChainIVs(p, p.encounter, randomInt);
        setPlaceForm(p.encounter, found.map);
        applyFieldTraits(p.encounter, field, randomInt);
        giveWildHeld(p.encounter, randomInt, p.currentRegion, heldBoost(field), p);
        p.encounter.area = body.region;
        p.encounter.method = found.method;
        if (regionalContest) p.encounter.regionalActivity = { ...enterRegionalActivity(p, regionalContest.event) };
        else {
          markLivingWorldEncounter(p, p.encounter, found, encounterAt);
          p.encounter.expeditionBonusPending = true;
        }
        recordAreaEncounter(p, body.region, p.encounter.species, "active");
        p.expeditionLocation = body.region;
        p.hunt ||= { encounters: 0, sinceShiny: 0, shinies: 0 };
        p.hunt.encounters++;
        if (p.encounter.shiny) {
          p.hunt.shinies++;
          p.hunt.sinceShiny = 0;
        } else p.hunt.sinceShiny++;
        begin("wild", p.encounter);
        result = { player: details(p), battle: view(entry) };
      } else if (path.startsWith("safari/")) {
        // The Safari Zone: a short run with no battles (the same rules as the server).
        const step = path.slice(7);
        if (step === "start") startSafari(p, { location: body.location });
        else if (step === "search") safariSearch(p, { area: body.area, mode: body.mode }, { creature, randomInt });
        else if (step === "keep-searching") safariKeepSearching(p, { encounterId: body.encounterId }, { creature, randomInt });
        else if (step === "act") safariAct(p, body.action, { randomInt });
        else if (step === "leave") {
          if (!hasRun(p)) throw Error("You are not on a Safari run.");
          endSafari(p, "left");
        } else if (step === "close") closeSafari(p);
        else throw Error("Unknown Safari step.");
        result = { player: details(p) };
      } else if (path === "locations/seen") {
        markAreaSeen(p, body.id);
        result = details(p);
      } else if (path === "area-quests/claim") {
        if ([EEVEE_QUEST, PORYGON_QUEST].includes(body.id) && entry && !entry.battle.ended) throw Error("Finish your battle before claiming an area quest.");
        const reward = claimAreaQuest(p, body.id, (species, level) => creature(species, level, shinyChanceFor(p, species)));
        result = { player: details(p), ...reward };
      } else if (path === "gifts/claim") {
        if (entry && !entry.battle.ended) throw Error("Finish your battle before receiving a gift.");
        const pokemon = claimGift(p, body.id, (species, level) => creature(species, level, shinyChanceFor(p, species)));
        result = { player: details(p), pokemon };
      } else if (path === "trainer/battle") {
        if (p.encounter) throw Error("Finish your current encounter first.");
        if (entry && !entry.battle.ended)
          throw Error("Finish your current battle first.");
        // Check the team can fight before a ticket or cooldown is spent.
        const now = Date.now();
        const lineup = battleTeam(p, now, dex);
        if (body.regionalActivity === undefined && trainerDef(body.id)?.double && lineup.length < 2) throw Error("A double battle needs at least 2 Pokémon that can fight.");
        const { def, party, rematch, event } = body.regionalActivity === undefined
          ? beginTrainerBattle(p, body.id, now, dex)
          : conventionOpponent(p, body.area, body.regionalActivity, lineup, now);
        entry?.battle.destroy();
        const b = armBattleBreakdown(new Battle({ formatid: def.double ? "gen4doublescustomgame" : "gen4customgame" }));
        b.setPlayer("p1", {
          name: p.name,
          team: lineup.map((c) => scaleSet(p, c, { ...toSet(c), item: battleHeld(p, c) }, areaFor(def.area)?.region || def.region || "kanto", dex)),
        });
        b.setPlayer("p2", {
          name: displayName(def, p),
          team: party.map((m) =>
            toSet({ ...creature(m.species, m.level), ...m, shiny: false }),
          ),
        });
        applyConditionToBattle(b, p, now, dex);
        b.rivalsAI = trainerAiFlags(def); // Emerald's AI tier for this kind of trainer
        b.rivalsItems = trainerItems(def);
        b.rivalsItemCount = b.rivalsItems.length;
        p.expeditionLocation = def.area;
        entry = {
          kind: "trainer",
          legacyLineup: def.kind === "champion" ? snapshotLegacyTeam(lineup) : undefined,
          battle: b,
          participants: [],
          environment: battleEnvironment({ area: def.area, method: "land" }, p),
          trainerId: def.id,
          ...(event ? { regionalConventionDef: def, regionalActivity: { ...enterRegionalActivity(p, event) } } : {}),
          trainerName: displayName(def, p),
          party,
          rematch,
          settled: false,
        };
        rememberParticipant(entry);
        syncConditionFromBattle(p, entry);
        result = { player: details(p), battle: view(entry) };
      } else if (path === "tournament/solo/start") {
        if (p.encounter || p.gymRun?.active || (entry && !entry.battle.ended)) throw Error("Finish your current battle first.");
        startTournament(p,body?.cup,body,Date.now(),randomInt);
        result = { player:details(p) };
      } else if (path === "tournament/solo/next") {
        if (p.encounter || p.gymRun?.active || (entry && !entry.battle.ended)) throw Error("Finish your current battle first.");
        const run = p.tournament?.run;
        if (!run) throw Error("Enter a cup first.");
        const setup = cupBattleSetup(p,run,toSet,body);
        const b = armBattleBreakdown(new Battle({ formatid:setup.format==="doubles"?"gen4doublescustomgame":"gen4customgame" }));
        b.setPlayer("p1",{ name:p.name, team:setup.playerTeam });
        b.setPlayer("p2",{ name:setup.trainer.name === p.name ? `CPU · ${setup.trainer.name}` : setup.trainer.name, team:setup.opponentTeam });
        useBasePP(b);
        b.rivalsAI = setup.ai | (setup.format==="doubles"?FrontierAI.DOUBLES_PARTNER:0);
        b.rivalsItems = [];
        b.rivalsItemCount = 0;
        run.phase = "battle";
        const lineup = snapshotLegacyTeam(setup.lineup.map(mon => ({ ...p.party.find(c => c.id === mon.id),level:50 })));
        entry?.battle.destroy();
        entry = { kind:"tournament", battle:b, trainer:setup.trainer, towerBattle:run.wins + 1, tournament:{ id:run.id,cup:run.cup,match:run.wins,lineup,...(run.rules ? { rules:run.rules } : {}),...(run.format?{format:run.format}:{}) }, environment:TOURNAMENT_ENVIRONMENT, participants:[], settled:false };
        result = { player:details(p), battle:view(entry) };
      } else if (path === "tournament/solo/leave") {
        if (entry?.kind === "tournament") {
          entry.battle.destroy();
          entry = null;
        }
        leaveSoloTournament(p);
        result = { player:details(p) };
      } else if (path === "tower/start" || path === "tower/next") {
        if (p.encounter) throw Error("Finish your current encounter first.");
        if (entry && !entry.battle.ended && (entry.kind !== "tower" || entry.facility)) throw Error("Finish your current battle first.");
        if (path === "tower/start") {
          if (entry && !entry.battle.ended) throw Error("Finish your current battle first.");
          startTowerRun(p, body?.ids, randomInt(0x100000000), Date.now(), body?.builds,body?.format);
        } else if (!towerOf(p).run) throw Error("Start a streak first.");
        try {
          const run = beginTowerBattle(p, !!(entry && entry.kind === "tower" && !entry.battle.ended));
          const setup = towerBattleSetup(p, run, toSet);
          const b = armBattleBreakdown(new Battle({ formatid: setup.format==="doubles"?"gen4doublescustomgame":"gen4customgame" }));
          b.setPlayer("p1", { name: p.name, team: setup.playerTeam });
          b.setPlayer("p2", { name: setup.opponentName, team: setup.next.team });
          useBasePP(b);
          applyTowerState(b, run);
          b.rivalsAI = setup.ai | (setup.format==="doubles"?FrontierAI.DOUBLES_PARTNER:0);
          b.rivalsItems = [];
          b.rivalsItemCount = 0;
          entry?.battle.destroy();
          entry = { kind: "tower", battle: b, participants: [], environment: TOWER_ENVIRONMENT, trainer: setup.next.trainer, towerBattle: setup.next.battle, settled: false };
        } catch (error) {
          if (path === "tower/start") leaveTower(p);
          throw error;
        }
        result = { player: details(p), battle: view(entry) };
      } else if (path === "tower/leave") {
        if (entry?.kind === "tower" && !entry.facility) {
          entry.battle.destroy();
          entry = null;
        }
        leaveTower(p);
        result = details(p);
      } else if (/^(?:(?:factory|hall)\/(?:start|pick|next)|(?:castle|arcade)\/(?:start|next)|castle\/service|arcade\/stop)$/.test(path)) {
        // The Battle Factory and Battle Hall: same battle screen as the Tower; their runs and rules are in shared/frontier-facilities.js.
        const [facility, action] = path.split("/");
        if (p.encounter) throw Error("Finish your current encounter first.");
        if (entry && !entry.battle.ended && (entry.kind !== "tower" || entry.facility !== facility || ["start", "service", "stop"].includes(action))) throw Error("Finish your current battle first.");
        let arg = {}, opens = true;
        if (facility === "factory" && action === "start") { startFactoryRun(p, randomInt(0x100000000),Date.now(),body?.format); opens = false; }
        else if (facility === "hall" && action === "start") { if(body?.format && body.format!=="singles")throw Error("Battle Hall is Singles-only."); startHallRun(p, body?.ids, randomInt(0x100000000), Date.now(), body?.builds); opens = false; }
        else if (expansionFacility(facility) && action === "start") { startExpansionRun(p, facility, body?.ids, randomInt(0x100000000), toSet, Date.now(), body?.builds,body?.format); opens = false; }
        else if (facility === "castle" && action === "service") { castleService(p, body?.action, body?.id, body?.battle, body?.runId, toSet); opens = false; }
        else if (facility === "arcade" && action === "stop") { stopArcadeBoard(p, body?.tile, body?.battle, body?.runId); opens = false; }
        else if (expansionFacility(facility)) arg = { lead: body?.lead,leads:body?.leads };
        else if (facility === "factory" && action === "pick") pickFactoryTeam(p, body?.indexes);
        else if (!(facility === "factory" ? factoryOf(p) : hallOf(p)).run) throw Error("Start a run first.");
        else if (facility === "factory") arg = { swap: body?.swap && Number.isInteger(body.swap.give) ? { give: body.swap.give, take: body.swap.take } : null };
        else arg = { type: String(body?.type || "") };
        if (opens) {
          const setup = openFrontierBattle(p, facility, { live: !!(entry && entry.kind === "tower" && !entry.battle.ended), arg, toSet });
          const b = armBattleBreakdown(new Battle({ formatid: setup.format==="doubles"?"gen4doublescustomgame":"gen4customgame" }));
          b.setPlayer("p1", { name: p.name, team: setup.playerTeam });
          b.setPlayer("p2", { name: setup.opponentName, team: setup.next.team });
          useBasePP(b);
          setup.init?.(b);
          b.rivalsAI = setup.ai | (setup.format==="doubles"?FrontierAI.DOUBLES_PARTNER:0);
          b.rivalsItems = [];
          b.rivalsItemCount = 0;
          entry?.battle.destroy();
          entry = { kind: "tower", facility, battle: b, participants: [], environment: setup.environment, trainer: setup.next.trainer, towerBattle: setup.next.battle, settled: false };
        }
        result = { player: details(p), battle: opens ? view(entry) : null };
      } else if (/^(factory|hall|castle|arcade)\/leave$/.test(path)) {
        const facility = path.split("/")[0];
        if (entry?.kind === "tower" && entry.facility === facility) {
          entry.battle.destroy();
          entry = null;
        }
        leaveFrontier(p, facility);
        result = details(p);
      } else if (path === "builds/save") {
        saveBuild(p, body);
        result = details(p);
      } else if (path === "builds/plan" || path === "builds/plan-update") {
        if (path === "builds/plan-update" && !body?.target) throw Error("Choose which saved preset to update.");
        saveBuildPlan(p, path === "builds/plan" ? { ...body, target: null } : body);
        result = details(p);
      } else if (path === "builds/delete") {
        deleteBuild(p, body?.id);
        result = details(p);
      } else if (path === "buildteams/save") {
        saveBuildTeam(p, body);
        result = details(p);
      } else if (path === "buildteams/delete") {
        deleteBuildTeam(p, body?.id);
        result = details(p);
      } else if (path === "frontier/goals/claim") {
        const bp = claimFrontierGoals(p, body?.ids);
        result = { player: details(p), bp };
      } else if (path === "tower/buy") {
        buyTowerItem(p, body?.id, Number(body?.quantity) || 1);
        result = details(p);
      } else if (path === "simulated/trade" && simulated && p.simulated) {
        if (p.encounter || (entry && !entry.battle.ended)) throw Error("Finish your current battle first.");
        const block = tradeBlock(p, body.mon);
        if (block) throw Error(block);
        const mon = p.party.find((c) => c.id === body.mon);
        const received = creature("Abra", mon.level);
        const backup = creature("Pikachu", 5);
        const trainer = { name: TEST_TRAINER, party: [received, backup], teamIds: [received.id, backup.id] };
        const receipt = executeTrade(p, mon.id, trainer, received.id)[p.name];
        recordTradeActivity(p, TEST_TRAINER, receipt);
        result = { player: details(p), receipt };
      } else if (path === "simulated/friend" && simulated && p.simulated) {
        if (p.encounter || (entry && !entry.battle.ended))
          throw Error("Finish your current battle first.");
        if (!["maya", "ethan", "test"].includes(body.rival))
          throw Error("Choose a simulated rival.");
        // Singles or, like a real friend, Doubles (two on the field at a time): 3 Pokémon each for Singles, 4 for Doubles (see FRIEND_TEAM_SIZE).
        const doubles = body.style === "doubles";
        const b = armBattleBreakdown(new Battle({ formatid: doubles ? "gen4doublescustomgame" : "gen4customgame" }), { hpUnit:"percent" }),
          level = FRIEND_BATTLE_LEVEL;
        const species =
          body.rival === "maya"
            ? ["Squirtle", "Pikachu", "Bulbasaur", "Pidgey"]
            : body.rival === "ethan" ? ["Charmander", "Pidgey", "Squirtle", "Rattata"] : ["Pikachu", "Abra", "Bulbasaur", "Geodude"];
        const size = FRIEND_TEAM_SIZE[doubles ? "doubles" : "singles"].min;
        if (!body.rental && !body.team?.length && friendPool(p, "party").length < size) throw Error(`A friend battle needs ${size} Pokémon in your party.`);
        const own = body.rental
          ? ["Bulbasaur", "Charmander", "Squirtle", "Pikachu"].slice(0, size).map((s) =>
              toSet({ ...creature(s, 50), shiny: false }),
            )
          : (Array.isArray(body.team) && body.team.length
              ? pickBuiltTeam(p, body.team, body.builds, size)
              : friendPool(p, "party").slice(0, size)
            ).map(toSet);
        assertFriendItems(own.map(m=>m.item));
        b.setPlayer("p1", { name: p.name, team: own.map(friendBattleSet) });
        b.setPlayer("p2", {
          name: body.rival === "maya" ? "Maya" : body.rival === "ethan" ? "Ethan" : TEST_TRAINER,
          team: species.slice(0, size).map((s) =>
            toSet({ ...creature(s, level), shiny: false }),
          ),
        });
        b.rivalsAI = SIMULATED_FRIEND_AI;
        entry = { kind: "simulated-friend", battle: b, participants: [] };
        result = { player: details(p), battle: view(entry) };
      } else if (path === "simulated/ffa" && simulated && p.simulated) {
        // A three-way battle (1v1v1) against two simulated rivals, who are played by trainer AIs.
        if (p.encounter || (entry && !entry.battle.ended)) throw Error("Finish your current battle first.");
        const rivals = [...new Set(Array.isArray(body?.rivals) ? body.rivals : ["maya", "ethan"])];
        if (rivals.length !== 2 || !rivals.every((r) => ["maya", "ethan", "test"].includes(r))) throw Error("Choose two different simulated rivals.");
        const roster = {
          maya: { name: "Maya", species: ["Squirtle", "Pikachu", "Bulbasaur"] },
          ethan: { name: "Ethan", species: ["Charmander", "Pidgey", "Rattata"] },
          test: { name: TEST_TRAINER, species: ["Abra", "Geodude", "Pikachu"] },
        };
        const own = body.rental
          ? ["Bulbasaur", "Charmander", "Squirtle"].map((s) => toSet({ ...creature(s, 50), shiny: false }))
          : (Array.isArray(body.team)&&body.team.length?pickBuiltTeam(p,body.team,body.builds,FFA_TEAM_SIZE):friendPool(p, "party").slice(0, FFA_TEAM_SIZE)).map(toSet);
        if(own.length!==FFA_TEAM_SIZE)throw Error("Choose three available Pokémon for your team.");
        assertFriendItems(own.map(m=>m.item));
        const b = createFfaBattle([
          { name: p.name, team: own.map(friendBattleSet) },
          ...rivals.map((r) => ({ name: roster[r].name, ai: SIMULATED_FRIEND_AI, team: roster[r].species.map((s) => toSet({ ...creature(s, FRIEND_BATTLE_LEVEL), shiny: false })) })),
        ]);
        entry = { kind: "simulated-ffa", battle: b, participants: [] };
        // The AI trainers pick their first moves while the player picks theirs.
        advanceFfaAI(b);
        result = { player: details(p), battle: view(entry) };
      } else if (path === "simulated/quads" && simulated && p.simulated) {
        // A Quads battle (2v2 multi): you and a simulated partner against two simulated rivals, all played by trainer AIs.
        if (p.encounter || (entry && !entry.battle.ended)) throw Error("Finish your current battle first.");
        const roster = {
          maya: { name: "Maya", species: ["Squirtle", "Pikachu", "Bulbasaur"] },
          ethan: { name: "Ethan", species: ["Charmander", "Pidgey", "Rattata"] },
          test: { name: TEST_TRAINER, species: ["Abra", "Geodude", "Pikachu"] },
        };
        const partner = String(body?.partner || "test"), rivals = [...new Set(Array.isArray(body?.rivals) ? body.rivals : ["maya", "ethan"])];
        const all = [partner, ...rivals];
        if (rivals.length !== 2 || new Set(all).size !== 3 || !all.every((r) => roster[r])) throw Error("Choose a partner and two different rivals.");
        const own = body.rental
          ? ["Bulbasaur", "Charmander", "Squirtle"].map((s) => toSet({ ...creature(s, 50), shiny: false }))
          : (Array.isArray(body.team)&&body.team.length?pickBuiltTeam(p,body.team,body.builds,FFA_TEAM_SIZE):friendPool(p, "party").slice(0, FFA_TEAM_SIZE)).map(toSet);
        if(own.length!==FFA_TEAM_SIZE)throw Error("Choose three available Pokémon for your team.");
        assertFriendItems(own.map(m=>m.item));
        const ai = (r) => ({ name: roster[r].name, ai: SIMULATED_FRIEND_AI, team: roster[r].species.map((s) => toSet({ ...creature(s, FRIEND_BATTLE_LEVEL), shiny: false })) });
        // Seats: p1 you, p2 first rival, p3 your partner, p4 second rival.
        const b = createQuadsBattle([{ name: p.name, team: own.map(friendBattleSet) }, ai(rivals[0]), ai(partner), ai(rivals[1])]);
        entry = { kind: "simulated-quads", battle: b, participants: [] };
        advanceQuadsAI(b);
        result = { player: details(p), battle: view(entry) };
      } else if (path === "battle") {
        if (p.encounter) throw Error("Finish your current encounter first.");
        begin("practice", { species: "Rattata", level: 5 });
        result = view(entry);
      } else if (path === "move") {
        if (!entry || entry.battle.ended) throw Error("Start a battle first.");
        if (isQuads(entry.battle)) {
          // A Quads battle: your choice, the three trainer AIs' choices, then the turn (and any replacement they owe).
          if (!validBattleChoice(body.choice, false))
            throw Error(battleChoiceError(entry.battle, "p1", body.choice, ""));
          if (!entry.battle.p1.choose(body.choice))
            throw Error(rejectBattleChoice(entry.battle, "p1", body.choice));
          playQuadsTurn(entry.battle);
          result = { player: details(p), battle: view(entry) };
        } else if (isFfa(entry.battle)) {
          // A three-way battle: your choice, the AI trainers' choices, then the turn (and any replacement they owe).
          if (!validBattleChoice(body.choice, false))
            throw Error(battleChoiceError(entry.battle, "p1", body.choice, ""));
          if (!entry.battle.p1.choose(body.choice))
            throw Error(rejectBattleChoice(entry.battle, "p1", body.choice));
          playFfaTurn(entry.battle);
          result = { player: details(p), battle: view(entry) };
        } else {
        if (
          !validBattleChoice(body.choice, entry.battle.gameType === "doubles")
        )
          throw Error(battleChoiceError(entry.battle, "p1", body.choice, ""));
        // In a double battle a Pokémon's turn can be spent on a Bag item ("item <id> <Pokémon id>").
        const doublesTurn = entry.battle.gameType === "doubles",
          { engine, items } = doublesTurn ? splitItemChoice(body.choice) : { engine: body.choice, items: [] },
          commitItems = prepareDoublesItems(p, entry.battle, "p1", items);
        if (!chooseWithItems(entry.battle, "p1", engine, items))
          throw Error(rejectBattleChoice(entry.battle, "p1", body.choice));
        commitItems();
        markHuntRewardEncounter(p, entry.kind, body.huntRewards);
        rememberParticipant(entry);
        advanceAI(entry.battle);
        rememberParticipant(entry);
        syncConditionFromBattle(p, entry);
        settleWildResult(p, entry, randomInt);
        settleTrainerResult(p, entry, randomInt);
        settleFrontierResult(p, entry);
        settleSoloTournament(p,entry);
        result = { player: details(p), battle: view(entry) };
        }
      } else if (path === "catch") {
        if (
          !p.encounter ||
          !entry ||
          entry.kind !== "wild" ||
          entry.battle.ended
        )
          throw Error("There is no wild encounter to catch.");
        if (entry.battle.p1.activeRequest?.forceSwitch)
          throw Error("Switch to a healthy Pokémon first.");
        if (body.ball === "ultra" && !p.simulated && !projectReady(p, "ultra"))
          throw Error("Unlock Ultra Balls at Oak’s lab first.");
        const ballId = isBallId(body.ball) ? body.ball : "basic";
        spendBall(p, ballId);
        if (!p.encounter.regionalActivity) markHuntRewardEncounter(p, entry.kind, body.huntRewards);
        const wild = entry.battle.p2.active[0];
        const chance = catchChance(
          p.encounter.species,
          wild,
          ballId,
          p.encounter.shiny,
          ballMultiplier(ballId, {
            species: p.encounter.species,
            level: p.encounter.level,
            leadLevel: entry.battle.p1.active[0]?.level,
            leadSpecies: entry.battle.p1.active[0]?.species?.name,
            leadGender: entry.battle.p1.active[0]?.gender,
            wildGender: wild?.gender,
            method: p.encounter.method,
            turns: Math.max(0, entry.battle.turn - 1),
            caughtBefore: caughtSpeciesBefore(p, p.encounter.species),
    dark: isDarkFor(p, p.encounter),
          }),
        );
        const caught = randomInt(100000) / 100000 < chance;
        let caughtPokemon = null, eventRewards = [];
        let message =
          "It broke free. You can try another ball, fight or leave.";
        if (caught) {
          syncConditionFromBattle(p, entry);
          const c = p.encounter;
          c.ball = ballId;
          if (ballId === "friendball") c.friendship = 200;
    if (ballId === "healball") delete c.cond; // a Heal Ball catch is fully restored
          caughtPokemon = {
            ...c,
            ...valuesFor(c, dex, false),
            hp: wild.hp,
            maxhp: wild.maxhp,
          };
          rememberParticipant(entry);
          const banked = !!c.bankHuntRewards;
          const reward = withHuntRewards(p, () => {
            awardExpeditionBonus(p, randomInt);
            const reward = applyCatchRewards(p, c, entry.participants || [], entry.battle);
            recordCatch(p, c);
            recordResearch(p, {
              kind: "catch",
              species: c.species,
              level: c.level,
              area: c.area || p.expeditionLocation,
              expeditionId: c.id,
              active: true,
              legendary: c.legendaryQuest,
              shiny: !!c.shiny,
              ball: ballId,
              held: !!c.heldItem,
            });
            discoverItem(p, randomInt, false);
            rollFossil(p, c.area || p.expeditionLocation, randomInt);
            return reward;
          });
          if (c.shiny && p.huntRewardBank && c.bankHuntRewards) p.huntRewardBank.ready = true;
          delete c.bankHuntRewards;
          eventRewards = grantLivingWorldCatch(p, c);
          p.party.push(c);
          if (p.teamIds.length < 6) p.teamIds.push(c.id);
          message = banked ? `Caught ${c.species}! Rewards are saved for the end of your hunt.` : catchMessage(c.species, reward);
          message += livingWorldCatchMessage(eventRewards) + bugContestMessage(awardBugContest(p, c, wild));
          delete c.regionalActivity;
          delete caughtPokemon.regionalActivity;
          p.encounter = null;
          entry.battle.destroy();
          entry = null;
        }
        if (!caught) {
          rememberParticipant(entry);
          spendCatchTurn(entry);
          rememberParticipant(entry);
          syncConditionFromBattle(p, entry);
          settleWildResult(p, entry, randomInt);
        }
        result = {
          player: details(p),
          battle: view(entry),
          message,
          caught: caughtPokemon,
          ...(eventRewards.length ? { eventRewards } : {}),
        };
      } else if (path === "hunt/finish") {
        if (p.encounter) throw Error("Finish your current encounter first.");
        creditHuntBank(p, body?.id, { moneyCap: HUNT_MONEY_CAP, stackMax: HUNT_STACK_MAX, addTrainerXP: addHuntTrainerXP });
        result = details(p);
      } else if (path === "flee") {
        if (entry?.kind === "tournament" && !entry.battle.ended) leaveSoloTournament(p);
        forfeitTrainer(p, entry);
        if (entry?.kind === "tower") leaveFrontier(p, entry.facility); // leaving a Frontier battle ends the streak
        if (entry?.kind === "simulated-friend" && !entry.battle.ended)
          recordFriendActivity(p, { kind: "battle", friend: entry.battle.p2.name, won: false });
        if (p.encounter) {
          if (p.encounter.regionalActivity) finishRegionalActivity(p, p.encounter.regionalActivity, "ended");
          else breakChain(p);
          if (body?.stopTracking === true && p.huntTarget) trackSpecies(p, null);
        }
        if (p.huntRewardBank) p.huntRewardBank.ready = true;
        p.encounter = null;
        entry?.battle.destroy();
        entry = null;
        result = details(p);
      } else
        throw Error(
          "Friend battles require an account. Local progress stays on this device.",
        );
      if (entry?.kind === "simulated-ffa" && entry.battle.ended && !entry.settled) {
        entry.settled = true;
        const first = placements(entry.battle)[0];
        recordFriendActivity(p, { kind: "battle", friend: entry.battle.p2.name, won: first?.side === "p1" });
        if (result?.player) result.player = details(p);
      }
      if (entry?.kind === "simulated-quads" && entry.battle.ended && !entry.settled) {
        entry.settled = true;
        const mine = quadsPlacements(entry.battle).find((x) => x.side === "p1")?.place === 1;
        // The record is against the rival team: the first rival stands in for both.
        recordFriendActivity(p, { kind: "battle", friend: entry.battle.p2.name, won: mine });
        if (result?.player) result.player = details(p);
      }
      if (entry?.kind === "simulated-friend" && entry.battle.ended && !entry.settled) {
        entry.settled = true;
        if (entry.battle.winner) {
          recordFriendActivity(p, { kind: "battle", friend: entry.battle.p2.name, won: entry.battle.winner === p.name });
          if (result?.player) result.player = details(p);
        }
      }
      refillSimulated(p);
      // A review that happened mid-battle heals the party as soon as the battle is over.
      if (applyPendingIdleHeal(p, !!p.encounter || !!(entry && !entry.battle.ended)) && result?.player)
        result.player = details(p);
      write({
        version: 1,
        notice: path === "battle" && body === undefined ? null : recoveryNotice,
        player: p,
        battle: entry
          ? {
              kind: entry.kind,
              environment: entry.environment,
              participants: entry.participants,
              settled: entry.settled,
              ...(entry.kind === "tournament" ? { tournament:entry.tournament, trainer:entry.trainer, towerBattle:entry.towerBattle } : {}),
              ...(entry.kind === "tower"
                ? { facility: entry.facility, trainer: entry.trainer, towerBattle: entry.towerBattle, result: entry.result }
                : {}),
              ...(entry.kind === "trainer"
                ? {
                    trainerId: entry.trainerId,
                    regionalConventionDef: entry.regionalConventionDef,
                    regionalActivity: entry.regionalActivity,
                    legacyLineup: entry.legacyLineup,
                    trainerName: entry.trainerName,
                    party: entry.party,
                    rematch: entry.rematch,
                    settled: entry.settled,
                    result: entry.result,
                  }
                : {}),
              state: entry.battle.toJSON(),
            }
          : null,
      });
      return result;
    } finally {
      setPartyLock(false);
      entry?.battle.destroy();
    }
  }
  return { start, api, hasSave: () => !!read() };
}
