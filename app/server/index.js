import { createPyramidDailySeedStore } from "./pyramid-daily-seed.js";
import {createCooperativeResearchStore} from "./cooperative-research.js";
import { PYRAMID_EXPEDITION_VERSION, PYRAMID_VERSION, PYRAMID_REWARD_DRAFT_VERSION, PYRAMID_DAILY_SEED_VERSION, PYRAMID_COLLECTION_VERSION, PYRAMID_STARTER_KIT_VERSION, PYRAMID_ENVIRONMENT, pyramidAct, pyramidActFloor, pyramidAccess, pyramidDailyEntry, pyramidBattleSeed, startPyramid, requirePyramidRun, pyramidBattleSetup, pyramidAscendToRoom, autoBenchPyramidFainted, applyPyramidConditions, syncPyramidConditions, settlePyramidBattle, pyramidAction, abandonPyramid, savePyramidStartingLoadout } from "../shared/battle-pyramid.js";
import { competitiveRunIds } from "../shared/idle-sessions.js";
import { claimEliteCache } from "../shared/elite-expeditions.js";
import { PREMIUM_SERVICES_VERSION, premiumServiceAction } from "../shared/premium-services.js";
import { syncChampionCharm } from "../shared/charms.js";
import {captureTowerLineups, recordTowerSeen, forgetTowerSeen} from "./tower-seen.js";
import { RESEARCH_EXCHANGE_VERSION, buyResearchExchange } from "../shared/research-exchange.js";
import { RESEARCH_CONTRACTS_VERSION, buyResearchContract } from "../shared/research-contracts.js";
import { readTowerCommunityPlayers, towerCommunityOpponent, forgetTowerCommunityOpponent } from "./tower-community.js";
import { AI as FrontierAI } from "../shared/trainer-ai.js";
import { armBattleBreakdown, battleBreakdown, opponentRecap } from "../shared/battle-breakdown.js";
import { REGIONAL_CONDITIONS_VERSION, regionalConditionForArea } from "../shared/regional-conditions.js";
import { bugContestEncounter, enterRegionalActivity, finishRegionalActivity, awardBugContest, bugContestMessage, conventionOpponent, conventionTrainerCard } from "../shared/regional-activities.js";
import { buySpecialOrder, SPECIAL_ORDERS_VERSION } from "../shared/special-orders.js";
import { updateSavedParties } from "../shared/saved-parties.js";
import { createTournamentBrackets } from "./tournament-brackets.js";
import { startTournament, worldMatchPreview, isCompetitiveWorld, cupBattleSetup, tournamentBattleSetup, tournamentTeam, settleSoloTournament, leaveSoloTournament, tournamentBattleView, TOURNAMENT_ENVIRONMENT } from "../shared/world-tournament.js";
import { towerPlayerTeam } from "../shared/battle-tower.js";
import { applyBuild as seasonApplyBuild } from "../shared/builds.js";
import {seasonStandings,annualFromFinal} from "./season-standings.js";
import { FRONTIER_FRIEND_RANKINGS_VERSION, parseFriendRankBoard, frontierFriendRankRows, friendRankMetricBoards } from "../shared/frontier-friend-rankings.js";
import { seasonsEnabled, prepareSeasonStart, seasonSeed, commitSeasonStart, runOf as seasonRunOf, recordSeasonWin, recordSeasonSwap, seasonView, claimSeasonGoal, claimSeasonRibbon, acknowledgeSeasonAnnouncement, rankRows, seasonCrowns, annualRanks, seasonById } from "../shared/frontier-seasons.js";
import { grantLivingWorldCatch, livingWorldCatchMessage, markLivingWorldEncounter } from "../shared/living-world.js";
import { snapshotLegacyTeam, pruneTrainerLegacy } from "../shared/trainer-legacy.js";
import { BATTLE_ROOM_FORMATS, checkRoomPreview } from "../shared/battle-rooms.js";
import { configureGeminiBuilds } from "./gemini-builds.js";
import { applyTruantRechargeFix } from "../shared/truant-recharge.js";
import { syncSketchedMoves } from "../shared/sketch.js";
import { creditHuntBank, markHuntRewardEncounter, withHuntRewards } from "../shared/hunt-reward-bank.js";
import { MONEY_CAP as HUNT_MONEY_CAP } from "../shared/money.js";
import { STACK_MAX as HUNT_STACK_MAX } from "../shared/stack.js";
import { addTrainerXP as addHuntTrainerXP } from "../shared/trainer-progress.js";
import { bump as bumpResearch } from "../shared/research-extra.js";
import { battleRegionFor, scaleSet } from "../shared/level-scale.js";
import { applyMoveSplitTo } from "../shared/move-split.js";
import { applyCustomSimItemsTo } from "../shared/custom-sim-items.js";
import { claimFrontierGoals } from "../shared/frontier-goals.js";
import { towerOf, towerOpen, startTowerRun, beginTowerBattle, towerBattleSetup, applyTowerState, leaveTower, buyTowerItem, TOWER_ENVIRONMENT } from "../shared/battle-tower.js";
import { startFactoryRun, pickFactoryTeam, startHallRun, openFrontierBattle, settleFrontierResult, leaveFrontier, frontierBattleView, factoryOf, hallOf } from "../shared/frontier-facilities.js";
import { EXPANSION_FACILITIES, startExpansionRun, castleService, stopArcadeBoard } from "../shared/frontier-expansion.js";
import { friendChoiceVersion, staleFriendChoice } from "./friend-choice-version.js";
import { createPyramidCoopPreview } from "./pyramid-coop-preview.js";
// Prototype available only to disposable test servers, not production.
const pyramidCoopPreviewEnabled = process.env.NODE_ENV === "test" && process.env.RIVALS_PYRAMID_COOP_PREVIEW === "1";
import {pyramidCoopProductionEnabled} from "./pyramid-coop-enable.js";
// `build` is the app version this server was packaged with (scripts/package-server.sh writes server/build-info.json).
let serverBuild = null;
try {
  serverBuild = JSON.parse(readFileSync(fileURLToPath(new URL("./build-info.json", import.meta.url)), "utf8"));
} catch {}
const pyramidCoopOptedIn=pyramidCoopProductionEnabled(process.env,serverBuild);
let coopPyramid=null;

import { battleChoiceError, rejectBattleChoice } from "../shared/battle-choice.js";
import compression from "compression";
import { constants as zlibConstants } from "node:zlib";
import { createGroupMessageStore } from "./group-messages.js";
import { caughtSpeciesBefore } from "../shared/balls.js";
import { BUILD_TEAM_SLOTS, applyBuild, buildItemOk, pickBuilds, saveBuild, deleteBuild, saveBuildTeam, deleteBuildTeam, saveBuildPlan, pruneBuilds, ensureBuildCapacity } from "../shared/builds.js";
import { assertFriendItems, friendChosenItems, friendItemKey, friendItemProblem } from "../shared/friend-item-clause.js";
import { friendBattleSet, FRIEND_TEAM_SIZE, FRIEND_STYLES, FFA_TEAM_SIZE, friendPool, checkFriendTeam, isFullTeamFriendFormat, isDoublesFriendFormat } from "../shared/friend-battle.js";
import { createQuadsBattle, quadsSnapshot, forfeitQuads, playQuadsTurn, advanceQuadsAI, expireQuadsTurn, placements as quadsPlacements, QUADS_SEATS, winnerSeats as quadsWinnerSeats, partnerOf as quadsPartnerOf } from "../shared/quads.js";
import { friendTurnRecap } from "../shared/friend-turn-recap.js";
import { createFfaBattle, ffaSnapshot, forfeitFfa, playFfaTurn, advanceFfaAI, expireFfaTurn, placements as ffaPlacements, FFA_SEATS } from "../shared/ffa.js";
import { validBattleChoice } from "../shared/battle-choice.js";
import { trainerPokedex } from "../shared/trainer-pokedex.js";
import { fieldMethodUnlocks } from "../shared/trainer-progress.js";
import { createGiftDesk, registerGiftDesk } from "./gift-desk.js";
import { claimChristmasGift } from "../shared/christmas-gift.js";
import { grantThanksGifts, markThanksSeen, skipThanksGifts } from "../shared/thanks-gift.js";
import { grantUnlockGifts } from "../shared/unlock-gifts.js";
import { guestSaveFromAccount } from "../shared/save-export.js";
import { buyCosmetic, COSMETICS, equipCosmetic, equippedCosmetics } from "../shared/cosmetics.js";
import { battleSafeBlock, setPartyLock, sameParty } from "../shared/battle-safe.js";
import { applyEggSteps } from "../shared/egg-steps.js";
import { grantSplitUpdate, skipSplitUpdate, markSplitSeen, retrainEVs, retrainNature } from "../shared/split-update.js";
import { allocateActiveEVs } from "../shared/ev-allocation.js";
import { selectActiveTrait } from "../shared/active-traits.js";
import { learnBuildMove } from "../shared/build-move-import.js";
import { splitItemChoice, prepareDoublesItems, chooseWithItems } from "../shared/doubles-items.js";
import { releaseForResearch, releaseWithCandies, usePokemonCandy, CANDIES_PER_RELEASE } from "../shared/oak-research.js";
import { createMessageStore } from "./messages.js";
import { claimAreaQuest } from "../shared/area-quest-rewards.js";
import { keepGen3Moves } from "../shared/gen4-migration.js";
import { markGen4Seen } from "../shared/gen4-notice.js";
import { isDarkFor } from "../shared/dark-place.js";
import { claimSpeciesResearch, claimAreaMastery } from "../shared/field-research.js";
import { claimReadyRewards } from "../shared/reward-claims.js";
import { claimGift } from "../shared/gifts.js";
import { assertGymAction } from "../shared/gym-actions.js";
import { ALL_AVATARS, avatarAvailable, avatarRegion } from "../shared/trainer-portraits.js";
import { recordFriendActivity, recordTradeActivity } from "../shared/friend-activity.js";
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
import { setTradeWishlist, tradeWishlistOf } from "../shared/trade-wishlist.js";
import { ensureOakRequests, claimOakRequest, skipOakRequest, simulateOakRequests } from "../shared/oak-requests.js";
import { ensureEggs, incubateEgg, removeEgg, dismissHatch, dismissSpecialEgg, sellEgg, reorderEggs, swapEgg, depositDaycare, swapDaycare, withdrawDaycare, collectDaycareEgg, collectDaycareEggs, setDaycareMode, reviewDaycareTraining } from "../shared/eggs.js";
import { EEVEE_QUEST, PORYGON_QUEST } from "../shared/area-quests.js";
import {
  manageMoves,
  normalizeGrowth,
  ownedMoves,
} from "../shared/pokemon-growth.js";
import { battleEnvironment } from "../shared/battle-environment.js";
import { recordAreaEncounter } from "../shared/area-encounters.js";
import { renamePokemon, favoritePokemon } from "../shared/pokemon-identity.js";
import { MART_ORDER_POLICY, buyItem, buyRestock, sellItem, teachTM, martLock, MART } from "../shared/mart.js";
import { friendshipOf } from "../shared/friendship.js";
import { tradeBlock, tradeCard, executeTrade } from "../shared/trades.js";
import { isBallId, ballCount, spendBall, ballMultiplier } from "../shared/balls.js";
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
  prepareBattleItem,
  battleHeld,
  consumeHeld,
  discoverItem,
  ITEMS,
} from "../shared/items.js";
import {
  settleWildResult,
  awardExpeditionBonus,
} from "../shared/wild-result.js";
import { applyCatchRewards, catchMessage } from "../shared/catch-rewards.js";
import {
  syncTrainer,
  ensureTrainer,
  assertApproach,
  markAreaSeen,
  trainerLevel, trainerLevelCap,
} from "../shared/trainer-progress.js";
import {
  ensureResearch,
  recordResearch,
  claimResearch,
  rerollDaily,
  validateLegendary,
  consumePermit,
  legendEncounterChance,
} from "../shared/research-quests.js";
import { assertArea, areaFor } from "../shared/expeditions.js";
import { wildEncounter } from "../shared/swarms.js";
import { rollFossil, startFossilRevival, collectFossilEgg } from "../shared/fossils.js";
import { openRegion } from "../shared/region-progress.js";
import { setCurrentRegion } from "../shared/caught-region.js";
import { regionOpen } from "../shared/region-content.js";
import { trainerAiFlags, trainerItems, SIMULATED_FRIEND_AI } from "../shared/trainer-ai.js";
import { timeOfDayFor } from "../shared/time-of-day.js";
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
  grandChampion,
} from "../shared/trainers.js";
import {
  abilityFor,
  awardEVs,
  rememberParticipant,
  ensureTraits,
} from "../shared/individuals.js";
import {
  changeIdle,
  settleIdle,
  acknowledgeIdle,
  applyPendingIdleHeal,
  idleView,
  checkpointIdleChain,
  idleEncounterTimes,
} from "../shared/idle.js";
import { applyParty, renameBox, releasePokemon, ensureBoxStorage, reorderBoxes, assertBoxLayoutRevision } from "../shared/storage.js";
import {
  pools,
  shinyChanceFor,
  trackSpecies,
  encounterSpecies,
  recordCatch,
  breakChain,
  awardWildResearch,
  applyChainIVs,
} from "../shared/trainer-actions.js";
import { giveWildHeld } from "../shared/wild-held.js";
import { RETIRED_ITEMS_VERSION, retireHeartScales, retireEVResetItems } from "../shared/retired-items.js";
import { fieldContext, applyFieldTraits, heldBoost } from "../shared/field-abilities.js";
import { valuesFor } from "../shared/pokemon-details.js";
import { snapshot, advanceAI, banWildMoves, useBasePP, choiceLocked } from "../shared/battle.js";
import { spectatorBattle } from "../shared/spectator-battle.js";
import express from "express";
import { DatabaseSync } from "node:sqlite";
import {
  randomBytes,
  createHash,
  scryptSync,
  timingSafeEqual,
  randomInt,
} from "node:crypto";
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve, basename, sep } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { day, refresh, creature, gain, catchChance } from "./game.js";
import { cleanUpdate } from "../shared/app-update.js";
import { configurePush, createPush } from "./push.js";
import { createUpdateAnnouncer } from "./update-announcer.js";
import { tradeWaitingOn } from "../shared/trade-notice.js";
import { createOta } from "./ota.js";
import { startSafari, safariSearch, safariKeepSearching, safariAct, endSafari, closeSafari, hasRun } from "../shared/safari.js";
import {
  authRateLimit,
  configureAuthProxy,
  migrateAccounts,
  normalizeEmail,
} from "./accounts.js";
import { configureEmailCodes, createEmailCodes } from "./email-codes.js";
import { createSessionStore } from "./sessions.js";
import { friendBattleStats, recordBattleStat, forgetBattleOpponent } from "./friend-battle-stats.js";
import { formSpecies, setPlaceForm } from "../shared/forms.js";
import { changeForm, settleForms } from "../shared/form-change.js";

const { Battle, Dex } = createRequire(import.meta.url)("pokemon-showdown");
applyTruantRechargeFix(Dex);
applyMoveSplitTo(Dex);
applyCustomSimItemsTo(Dex);
const dex = Dex.mod("gen4");
const dataDir =
  process.env.RIVALS_DATA_DIR ||
  fileURLToPath(new URL("./data/", import.meta.url));
mkdirSync(dataDir, { recursive: true });
// The account-writing integration is doubly gated and accepts only a
// disposable fixture directory, never the normal server's data directory.
const pyramidCoopAccountPreviewEnabled=pyramidCoopPreviewEnabled&&process.env.RIVALS_PYRAMID_COOP_ACCOUNT_TEST==="1"&&process.env.RIVALS_TEST_REGISTRATION==="1"&&!!process.env.RIVALS_DATA_DIR&&resolve(dataDir).startsWith(resolve(tmpdir())+sep)&&basename(dataDir).startsWith("rivals-battle-rooms-");
const pyramidCoopAccountEnabled=pyramidCoopAccountPreviewEnabled||pyramidCoopOptedIn;
const pyramidCoopEnabled=pyramidCoopPreviewEnabled||pyramidCoopOptedIn;
const db = new DatabaseSync(`${dataDir}/game.sqlite`);
const pyramidDailySeed=createPyramidDailySeedStore(db);
migrateAccounts(db);
db.exec("CREATE TABLE IF NOT EXISTS frontier_season_final (id TEXT PRIMARY KEY, data TEXT NOT NULL)");
const giftDesk = createGiftDesk(db);
const messages = createMessageStore(db);
const groupMessages = createGroupMessageStore(db);
const sessions = createSessionStore(db);
const mail = configureEmailCodes(dataDir);
const emailCodes = mail && createEmailCodes(db, mail);
// Push notifications to phones (friend requests and challenges) when an APNs key is set up; see server/push.js.
// A mistake in the push settings must never take the game server down: report it and run without push.
let pushConfig = null;
try {
  pushConfig = configurePush(dataDir);
} catch (error) {
  console.error(`Push notifications are off: ${error.message}`);
}
const push = createPush(db, pushConfig);
const ota = createOta({ dataDir });
// New builds published to the release host are announced to phones that asked for update pushes (see server/update-announcer.js).
const announcer = createUpdateAnnouncer({ dataDir, ota, push });
if (process.env.NODE_ENV !== "test" || process.env.RIVALS_ANNOUNCE_MS) announcer.start(Number(process.env.RIVALS_ANNOUNCE_MS) || 15000);
const registrationOpen = emailCodes && process.env.RIVALS_OPEN_REGISTRATION === "1";
const battles = new Map(),
  rooms = new Map();
const host = process.env.RIVALS_HOST || "127.0.0.1";
// Registration stays closed until email ownership can be verified.
// Integration tests may exercise registration on an isolated, ephemeral listener.
const testRegistration =
  process.env.NODE_ENV === "test" &&
  process.env.RIVALS_TEST_REGISTRATION === "1" &&
  process.env.PORT === "0" &&
  host === "127.0.0.1";
const app = express();
configureAuthProxy(app, process.env.RIVALS_TRUSTED_PROXY_IPS);
app.disable("x-powered-by");
app.use((req, res, next) => {
  const origin = req.headers.origin;
  const allowed = (
    process.env.RIVALS_ORIGINS ||
    "capacitor://localhost,http://localhost:5173,http://127.0.0.1:5173"
  ).split(",");
  if (origin && allowed.includes(origin)) {
    res.set("Access-Control-Allow-Origin", origin);
    res.set("Vary", "Origin");
    res.set("Access-Control-Allow-Headers", "Authorization, Content-Type, X-Rivals-Living-World");
    res.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  }
  if (req.method === "OPTIONS") return res.sendStatus(204);
  res.set("Cache-Control", "no-store");
  next();
});
ota.register(app, express);
// The latest iOS build, for the app's "Update available" notice. Not part of the game API: no sign-in, and
// nothing about the caller is used. The owner writes app-update.json in the data folder (see docs/UPDATES.md).
for (const channel of ["main", "beta"]) app.get(channel === "beta" ? "/app-update/beta/ios.json" : "/app-update/ios.json", (req, res) => {
  if (channel === "beta" && !ota.betaAccess(req.get("Authorization")?.replace(/^Bearer /, ""))) return res.status(403).json({ error: "Beta access required." });
  let update = ota.update(channel); // a published release (served from the install page) wins
  if (!update) try {
    update = cleanUpdate(JSON.parse(readFileSync(join(dataDir, channel === "beta" ? "app-update-beta.json" : "app-update.json"), "utf8")));
  } catch {}
  if (!update) return res.status(404).json({ error: "No update information has been published." });
  res.set("Cache-Control", channel === "beta" ? "no-store" : "no-cache").json(update);
});
// Unauthenticated liveness check for the host script and uptime monitoring.
app.get("/api/health", (req, res) => res.json({ ok: true, version: "0.2.0", apiVersion: 1, expandableBoxes: 1, expandableBuilds: 1, endgameGoals: 1, buildTraining: 1, activeEVAllocation: 1, activeTraitSelection: 1, buildImportV2: 1, buildPlans: 3, competitiveTeamSlots: BUILD_TEAM_SLOTS, battleRoomPreview: 1, battleRoomBuildLock: 1, fullTeamRooms: 1, notificationLinks: 1, tradeReviewVersion: 1, friendIntroCards: 1, martRestock: 1, martOrderPolicy: MART_ORDER_POLICY, fossilTickets: 1, retiredItemsVersion: RETIRED_ITEMS_VERSION, specialOrders: SPECIAL_ORDERS_VERSION, researchExchange: RESEARCH_EXCHANGE_VERSION, researchContracts: RESEARCH_CONTRACTS_VERSION, premiumServices: PREMIUM_SERVICES_VERSION, trainerLegacy: 1, livingWorld: 2, regionalConditions: REGIONAL_CONDITIONS_VERSION, regionalConditionsExclusive: 1, regionalConditionsGlobal: 1, vitaminBatch: 1, wildFlee: 1, friendRivalries: 1, frontierHatch: 1, frontierExpansion: 1, frontierDoubles: 1, frontierFriendRankings: FRONTIER_FRIEND_RANKINGS_VERSION, frontierParallelVersion: 1, pyramidVersion: PYRAMID_VERSION, pyramidExpeditionVersion: PYRAMID_EXPEDITION_VERSION, pyramidRewardDraftVersion: PYRAMID_REWARD_DRAFT_VERSION, pyramidDailySeedVersion: PYRAMID_DAILY_SEED_VERSION, pyramidDailyModesVersion: 1, pyramidCollectionVersion: PYRAMID_COLLECTION_VERSION, pyramidStarterKitVersion: PYRAMID_STARTER_KIT_VERSION, pyramidNextFloorVersion: 1, pyramidAscensionVersion: 1, cooperativeResearchVersion: 1, cooperativeResearchMembershipVersion: 2, frontierSeasons: seasonsEnabled()?1:0, christmasGift2026: 1, safariKeepSearching: 1, parallelIdleVersion: 1, idleSpecialBallsVersion: 1, eliteExpeditionsVersion: 1, eliteExpeditionLocationsVersion: 1, expeditionFocusVersion: 1, competitiveIdleLock: 1, towerFriendPolicy: 1, messageInboxVersion: 1, towerCommunity: 1, towerCommunityIdentity: 1, towerSeenBuilds: 2, towerCompactTurns: 1, gen4Learnsets: 1, ribbonProgress: 1, worldTournament: 1, worldTournamentCompetitive: 1, savedParties: 1, battleBreakdown: 1, push: push.configured, ...(pyramidCoopEnabled?{pyramidCoopVersion:1}:{}), ...(serverBuild ? { app: serverBuild.app, build: serverBuild.build } : {}) }));
// Player feedback: a message plus a few screenshots, saved as files for review.
const feedbackHits = new Map();
app.post("/api/feedback", express.json({ limit: "14mb" }), (req, res) => {
  const now = Date.now(),
    hits = (feedbackHits.get(req.ip) || []).filter((t) => now - t < 3600000);
  if (hits.length >= 10) return fail(res, 429, "Too much feedback. Try again later.");
  const b = req.body || {},
    message = typeof b.message === "string" ? b.message.trim().slice(0, 4000) : "",
    shots = Array.isArray(b.screenshots) ? b.screenshots.slice(0, 4) : [];
  if (!message && !shots.length) return fail(res, 400, "Add a message or a screenshot.");
  const images = [];
  for (const shot of shots) {
    const m = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/=]+)$/.exec(shot || "");
    if (!m || m[2].length > 4_500_000) return fail(res, 400, "A screenshot could not be accepted.");
    images.push({ ext: m[1] === "jpeg" ? "jpg" : "png", bytes: Buffer.from(m[2], "base64") });
  }
  feedbackHits.set(req.ip, [...hits, now]);
  const id = `${new Date(now).toISOString().replace(/[:.]/g, "-")}-${randomBytes(3).toString("hex")}`,
    dir = `${dataDir}/feedback/${id}`;
  mkdirSync(dir, { recursive: true });
  const text = (v, n) => (typeof v === "string" ? v.slice(0, n) : "");
  images.forEach((img, i) => writeFileSync(`${dir}/screenshot-${i + 1}.${img.ext}`, img.bytes));
  writeFileSync(
    `${dir}/feedback.json`,
    JSON.stringify(
      {
        id,
        receivedAt: new Date(now).toISOString(),
        message,
        name: text(b.name, 60),
        trainerId: text(b.trainerId, 80),
        app: text(b.app, 40),
        details: text(b.details, 1000),
        screenshots: images.length,
      },
      null,
      2,
    ),
  );
  res.json({ ok: true });
});
app.post(
  ["/api/auth", "/api/auth/verification", "/api/auth/recovery", "/api/auth/reset", "/api/account/delete"],
  authRateLimit(),
);
// Storage sends the full validated slot map. Even the default 720 slots can
// exceed 8 KB once occupied, so only this endpoint gets the larger bound.
app.post("/api/party", express.json({ limit: "256kb" }));
app.post("/api/box/reorder", express.json({ limit: "32kb" }));
// Releasing or gathering from a whole selection sends one id per Pokémon, which passes 8 KB at about 200.
app.post(["/api/pokemon/release", "/api/oak/release", "/api/items/gather"], express.json({ limit: "256kb" }));
registerGiftDesk(app, giftDesk, {
  digestFile: join(dataDir, "gift-desk-admin.sha256"),
  onSent: (names, campaign) => push.notifyGifts(names, campaign),
});
app.use(express.json({ limit: "8kb" }));

const roster = dex.species
  .all()
  .filter((s) => s.num > 0 && s.num <= 151 && !s.forme);

const fail = (res, code, error) => res.status(code).json({ error });
const userDataByName = db.prepare("SELECT data FROM users WHERE name=?");
const cooperativeResearch = createCooperativeResearchStore(db,{readProfile:name=>{const row=userDataByName.get(name);return row?JSON.parse(row.data):null},saveProfile:save});
const writeUserData = db.prepare("UPDATE users SET data=? WHERE name=?");
const writeChangedData = db.prepare("UPDATE users SET data=:data WHERE name=:name AND data IS NOT :data");
function readCoopAccount(name){const row=userDataByName.get(name);if(!row)return null;const p=JSON.parse(row.data);p.trainerId??="trainer-"+p.name;return p;}
function writeCoopAccount(p){writeUserData.run(JSON.stringify(p),p.name);}
function canEnterCoop(p){return !!p&&!p.encounter&&!p.gymRun?.active&&!p.leagueRun?.active&&!p.tournament?.run&&!(battles.get(p.name)?.battle&&!battles.get(p.name).battle.ended)&&![...rooms.values()].some(r=>r.names.includes(p.name)&&r.battle&&!r.battle.ended);}

function load(name, adoptRetiredItems = false) {
  const row = userDataByName.get(name);
  if (!row) return null;
  const p = refresh(JSON.parse(row.data));
  const championCharmChanged = syncChampionCharm(p);
  const retired = retireHeartScales(p, adoptRetiredItems);
  const evResetsRetired = retireEVResetItems(p);
  ensureItems(p);
  keepGen3Moves(p);
  for (const c of p.party) {
    ensureTraits(c, randomInt);
    normalizeGrowth(c);
  }
  p.teamIds ??= p.party.slice(0, 6).map((c) => c.id);
  settleForms(p);
  p.rewards ??= [];
  p.friends ??= [];
  p.trainerId ??= "trainer-" + p.name;
  ensureTrainer(p);
  ensureResearch(p);
  const thanked = grantThanksGifts(p) | grantUnlockGifts(p) | grantSplitUpdate(p);
  const active = activeBattle(p.name);
  const gifted = !p.encounter && (!active || active.ended) && giftDesk.deliver(p);
  cooperativeResearch.sync(p);
  const checkpointed = checkpointIdleChain(p);
  const boxStorageChanged = ensureBoxStorage(p);
  const buildStorageChanged = ensureBuildCapacity(p);
  const pyramidRun=p.tower?.pyramid?.run;
  const pyramidLineupChanged=autoBenchPyramidFainted(pyramidRun);
  if(pyramidLineupChanged)pyramidRun.revision++;
  if (settleIdle(p, { Battle, dex }) || checkpointed || thanked || gifted || retired || evResetsRetired || boxStorageChanged || buildStorageChanged || championCharmChanged || pyramidLineupChanged) save(p);
  return p;
}
function save(p, readOnlyRefresh = false) {
  ensureBoxStorage(p);
  ensureBuildCapacity(p);
  if (!p.tower?.run) delete p.towerCommunityPrivate;
  for(const facility of Object.keys(p.frontierBattlePrivate||{})){
    const run=seasonRunOf(p,facility);
    if(!run||run.id!==p.frontierBattlePrivate[facility].runId||run.phase!=="battle")clearFrontierCheckpoint(p,facility);
  }
  retireHeartScales(p);
  retireEVResetItems(p);
  syncTrainer(p);
  ensureOakRequests(p);
  ensureEggs(p);
  // A review that happened mid-battle heals the party as soon as the battle is over.
  const live = activeBattle(p.name);
  applyPendingIdleHeal(p, !!p.encounter || (!!live && !live.ended));
  pruneTrainerLegacy(p);
  pruneBuilds(p); // released or traded Pokémon take their builds with them
  // Compare the entire final representation inside SQLite after all maintenance.
  // Only explicit refreshes may skip a byte-identical row.
  const data = JSON.stringify(p);
  if (readOnlyRefresh === true) writeChangedData.run({data, name:p.name});
  else writeUserData.run(data, p.name);
  if (readOnlyRefresh === true) return data;
}
function ownTeam(p) {
  const away = awayIds(p);
  return p.teamIds
    .filter((id) => !away.has(id))
    .map((id) => p.party.find((c) => c.id === id))
    .filter(Boolean);
}
// A trainer's chosen battle team: the format's exact number (FRIEND_TEAM_SIZE) of different Pokémon from their party or collection (ids). Returns the ids, or throws.
function pickTeam(p, ids, style = "singles", source = "party") {
  return checkFriendTeam(p, ids, style, source ?? "party");
}
// Check the effective item after the chosen build and temporary override, never the stored base item alone.
function pickFriendBuilds(p, ids, submitted) {
  const choices = pickBuilds(p, ids, submitted);
  assertFriendItems(friendChosenItems(p, ids, choices));
  return choices;
}
// The picked Pokémon as they are now (a collection pick may have been released or traded since). Order follows the pick.
function pickedMons(q, ids, builds = null) {
  const pool = friendPool(q, "collection");
  return (ids || []).map((id) => pool.find((c) => c.id === id)).filter(Boolean).map((c) => applyBuild(q, c, builds?.[c.id])).filter(c => ownedMoves(c).length > 0);
}
function details(c, simulated = false, includeReferenceData = true) {
  const s = dex.species.get(formSpecies(c.species, c.form));
  return {
    ...c,
    ...valuesFor(c, dex, includeReferenceData),
    condition: conditionNow(c, Date.now(), dex, simulated),
    types: s.types,
    ability: abilityFor(c, dex),
    number: s.num,
    nature: c.nature || "Serious",
    moves: ownedMoves(c).map((id) => catalog.moves[id]),
  };
}
function readSeasonPlayers() {
  return db.prepare("SELECT name,data FROM users").all().flatMap(row=>{
    try {const q=JSON.parse(row.data);return q.simulated?[]:[{name:row.name,avatar:AVATAR_IDS.includes(q.avatar)?q.avatar:"red",friends:q.friends,frontierSeasons:q.frontierSeasons}];}catch{return [];}
  });
}
let seasonFinalCache={month:"",final:{},annual:[]};
function seasonPortal(p,now=Date.now()){
 const view=seasonView(p,now);
 if(!view||view.day<"2027-02-01")return view;
 const month=view.day.slice(0,7);
 if(seasonFinalCache.month!==month){
   const players=readSeasonPlayers(),final=seasonStandings(db,players,now);
   seasonFinalCache={month,final,annual:annualFromFinal(final,players)};
 }
 const {final,annual}=seasonFinalCache;
 return {...view,crowns:Object.entries(final).filter(([id,snap])=>snap.crowns.some(r=>r.name===p.name)).map(([id])=>id),annualChampion:view.day>="2028-01-01"&&annual.some(r=>r.name===p.name&&r.rank===1)};
}
function lockedCompetitionIds(p) {
  const ids=competitiveRunIds(p);
  for(const r of rooms.values()) {
    if(!r.names.includes(p.name)||r.battle?.ended)continue;
    for(const id of r.picks?.[p.name]||[])ids.add(id);
    for(const mon of r.lobby?.previews?.[p.name]||[])ids.add(mon.id);
  }
  for(const id of tournamentBrackets.reservedIds(p.name))ids.add(id);
  return ids;
}
function player(p, includeReferenceData = true, knownPartyRevision = null, stored = false) {
  if (!stored) {
    ensureBoxStorage(p);
    ensureBuildCapacity(p);
  }
  syncTrainer(p);
  ensureOakRequests(p);
  ensureEggs(p);
  const { buildPlanRequests: _receipts, friendBattleStats: _rivalHistory, tournamentPrivate: _tournamentPrivate, towerCommunityPrivate: _towerCommunityPrivate, towerSeenPrivate: _towerSeenPrivate, pyramidPrivate: _pyramidPrivate, frontierBattlePrivate: _frontierBattlePrivate, ...view } = p;
  const run = p.tournament?.run;
  const local = battles.get(p.name);
  // If the server restarted and lost the in-memory simulator, reopen the same preview
  // with the original hidden CPU lineup rather than dead-ending the saved bracket.
  const restorePreview = isCompetitiveWorld(run) && run.phase === "battle" &&
    (!local || local.tournament?.id !== run.id || local.tournament?.match !== run.wins);
  const visibleRun = restorePreview ? { ...run, phase:"ready" } : run;
  // Tower turns only need the battle snapshot and current non-collection
  // fields when the entire owned collection is unchanged. Hash authoritative
  // raw Pokémon data (and the simulated-condition flag); never trust a client
  // revision unless it exactly matches the current save. Old clients get the
  // same full player object they always did.
  const collectionRevision=p.tower?.run||p.tower?.pyramid?.run||knownPartyRevision
    ? createHash("sha256").update(JSON.stringify([!!p.simulated,p.party])).digest("hex") : null;
  const partyUnchanged=!!(collectionRevision&&knownPartyRevision===collectionRevision);
  return {
    ...view,
    expandableBoxes: 1,
    expandableBuilds: 1,
    endgameGoalsVersion: 1,
    compactActionsVersion: 1,
    rewardClaimsVersion: 1,
    frontierExpansion: 1, frontierDoubles: 1, frontierFriendRankings: FRONTIER_FRIEND_RANKINGS_VERSION, frontierParallelVersion: 1, pyramidVersion: PYRAMID_VERSION, pyramidExpeditionVersion: PYRAMID_EXPEDITION_VERSION, pyramidRewardDraftVersion: PYRAMID_REWARD_DRAFT_VERSION, pyramidDailySeedVersion: PYRAMID_DAILY_SEED_VERSION, pyramidDailyModesVersion: 1, pyramidCollectionVersion: PYRAMID_COLLECTION_VERSION, pyramidStarterKitVersion: PYRAMID_STARTER_KIT_VERSION, pyramidNextFloorVersion: 1, pyramidAscensionVersion: 1, cooperativeResearchVersion: 1, cooperativeResearchMembershipVersion: 2,
    tower: { ...(p.tower||{}), pyramid: {...(p.tower?.pyramid||{best:0,symbols:{},run:null}),...pyramidAccess(p,Date.now(),{legacyDoublesDay:coopPyramid?.legacyDoublesDay(p)})} },
    ...(pyramidCoopEnabled ? {pyramidCoopVersion:1,pyramidCoopStatus:coopPyramid?.status(p)||null,...(pyramidCoopPreviewEnabled?{pyramidCoopPreviewVersion:1,pyramidCoopAccountPreview:pyramidCoopAccountPreviewEnabled}:{})} : {}),
    seasonView: seasonPortal(p),
    ribbonProgress: 1,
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
    worldTournamentCompetitive: 1,
    ...(restorePreview ? { tournament:{ ...p.tournament,run:visibleRun } } : {}),
    tournamentMatchPreview: worldMatchPreview(p,visibleRun),
    researchCandyRate: CANDIES_PER_RELEASE,
    releaseCandies: CANDIES_PER_RELEASE, // candies paid for each Pokémon released from a box
    fieldMethods: fieldMethodUnlocks(p),
    itemUnlocks: Object.fromEntries(Object.keys(MART).map(id => [id, !martLock(p,id)])),
    idleExpedition: idleView(p, { Battle, dex }),
    idleSecond: p.idleSecond ? idleView(p, { Battle, dex }, Date.now(), p.idleSecond) : null,
    parallelIdleVersion: 1, idleSpecialBallsVersion: 1, eliteExpeditionsVersion: 1, eliteExpeditionLocationsVersion: 1, expeditionFocusVersion: 1,
    competitiveReservedIds:[...lockedCompetitionIds(p)],
    ...(collectionRevision?{collectionRevision}:{}),
    ...(partyUnchanged?{partyUnchanged:true,party:undefined}:{party:p.party.map(c=>details(c,p.simulated,includeReferenceData))}),
  };
}
// Only clients that advertise the bundled Dex can skip the repeated static
// reference data. All owned Pokémon and battle state still come from the server.
const sendDexReference = (req) => req.query.dex !== "local-v1";
function occupied(name) {
  if(pyramidCoopAccountEnabled&&coopPyramid?.activeBattle(readCoopAccount(name)))return true;
  const room = [...rooms.values()].find(
    (r) => r.names.includes(name) && r.battle && !r.battle.ended,
  );
  return !!room;
}
function activeBattle(name) {
  const room = [...rooms.values()].find(
    (r) => r.names.includes(name) && r.battle && !r.battle.ended,
  );
  return room?.battle || battles.get(name)?.battle;
}
const validPassword = (password) =>
  typeof password === "string" && password.length >= 10 && password.length <= 128;
const findEmail = db.prepare(
  "SELECT name, email_verified_at FROM users WHERE email=? COLLATE NOCASE",
);

for (const [route, purpose] of [["verification", "verify"], ["recovery", "reset"]]) {
  app.post(`/api/auth/${route}`, async (req, res) => {
    if (!emailCodes || (purpose === "verify" && !registrationOpen))
      return fail(res, 403, "This feature is temporarily unavailable.");
    const email = normalizeEmail(req.body?.email);
    if (!email) return fail(res, 400, "Enter a valid email address.");
    try {
      await emailCodes.issue(purpose, email, () => {
        const account = findEmail.get(email);
        return purpose === "reset" ? account?.email_verified_at != null : !account;
      });
    } catch (error) {
      // Use the same response for delivery failures and ineligible addresses.
      console.error("Account email delivery failed:", error.message);
    }
    return res.sendStatus(204);
  });
}

app.post("/api/auth/reset", (req, res) => {
  if (!emailCodes) return fail(res, 403, "This feature is temporarily unavailable.");
  const { code, password } = req.body ?? {};
  const email = normalizeEmail(req.body?.email);
  if (!email || !validPassword(password))
    return fail(res, 400, "Enter a valid email address and a password of 10–128 characters.");
  const reset = emailCodes.redeem("reset", email, code, () => {
    const user = findEmail.get(email);
    if (user?.email_verified_at == null) return false;
    const salt = randomBytes(16).toString("hex");
    const hash = scryptSync(password, salt, 64).toString("hex");
    db.prepare("UPDATE users SET salt=?, hash=? WHERE name=?").run(salt, hash, user.name);
    db.prepare("DELETE FROM sessions WHERE name=?").run(user.name);
    return true;
  });
  if (!reset) return fail(res, 400, "Invalid or expired code.");
  return res.sendStatus(204);
});

const nameTaken = db.prepare("SELECT 1 FROM users WHERE name=? COLLATE NOCASE");
function freeTrainerName(base) {
  if (!nameTaken.get(base)) return base;
  for (let i = 0; i < 60; i++) {
    const candidate = `${base}#${randomInt(1000, 10000)}`;
    if (!nameTaken.get(candidate)) return candidate;
  }
  throw Error("Could not find a free trainer name. Try a different one.");
}
app.post("/api/auth", (req, res) => {
  const { name, password, register, email, starter = "Bulbasaur" } = req.body ?? {};
  if (register !== undefined && typeof register !== "boolean")
    return fail(res, 400, "Invalid registration flag.");
  if (register && !testRegistration && !registrationOpen)
    return fail(res, 403, "Registration is temporarily closed.");
  // Signing in takes either a trainer name or the account's email address.
  const emailLogin = !register && name === undefined;
  let sessionName;
  if (emailLogin) {
    if (!normalizeEmail(email) || !validPassword(password))
      return fail(res, 400, "Enter your email address and a password of 10–128 characters.");
  } else if (
    typeof name !== "string" ||
    // A new trainer picks 3–24 letters, numbers or underscores; an existing one can sign in with the full name,
    // which may end in a #number when someone else already had the same name.
    !(register ? /^[a-zA-Z0-9_]{3,24}$/ : /^[a-zA-Z0-9_]{3,24}(#\d{4})?$/).test(name) ||
    !validPassword(password)
  )
    return fail(
      res,
      400,
      "Use a 3–24 character username and a password of 10–128 characters.",
    );
  if (register) {
    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail) return fail(res, 400, "Enter a valid email address.");
    if (findEmail.get(normalizedEmail))
      return fail(res, 409, "That email address is already registered.");
    if (!["Bulbasaur", "Charmander", "Squirtle"].includes(starter))
      return fail(res, 400, "Choose a starter.");
    const salt = randomBytes(16).toString("hex");
    const first = { ...creature(starter), region: "kanto", acquiredAt: Date.now() }; // same shiny odds as any other Pokémon
    const p = {
      starter: starter.toLowerCase(),
      starterPending: true,
      rivalPending: true,
      name,
      trainerId: randomBytes(12).toString("hex"),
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
      rewards: [],
      friends: [],
    };
    skipThanksGifts(p);
    skipSplitUpdate(p);
    let createdName = name;
    const insert = () => {
      // Trainers can pick the same name: the first keeps it plain, the next ones get a #number (Ash#4821), so
      // every trainer still has one unique name that friends can type to find them.
      createdName = freeTrainerName(name);
      p.name = createdName;
      return insertUser(createdName);
    };
    const insertUser = (finalName) => db
      .prepare(
        `INSERT INTO users (name, salt, hash, data, email, email_verified_at) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(name) DO NOTHING
         ON CONFLICT(email COLLATE NOCASE) DO NOTHING`,
      )
      .run(
        finalName,
        salt,
        scryptSync(password, salt, 64).toString("hex"),
        JSON.stringify(p),
        normalizedEmail,
        registrationOpen ? Date.now() : null,
      );
    const result = registrationOpen
      ? emailCodes.redeem("verify", normalizedEmail, req.body?.code, () => {
          const attempt = insert();
          return attempt.changes ? attempt : null;
        })
      : insert();
    if (result === undefined) return fail(res, 400, "Invalid or expired code.");
    sessionName = createdName;
    if (!result?.changes) {
      const nameTaken = db.prepare("SELECT 1 FROM users WHERE name=? COLLATE NOCASE").get(createdName);
      return fail(
        res,
        409,
        nameTaken ? "That trainer name is taken." : "That email address is already registered.",
      );
    }
  } else {
    const user = emailLogin
      ? db.prepare("SELECT name, salt, hash FROM users WHERE email=? COLLATE NOCASE").get(normalizeEmail(email))
      : db.prepare("SELECT name, salt, hash FROM users WHERE name=?").get(name);
    sessionName = user?.name;
    const check = scryptSync(password, user?.salt || "unknown-user", 64);
    const hash = Buffer.from(user?.hash || "", "hex");
    if (hash.length !== check.length || !timingSafeEqual(check, hash))
      return fail(res, 401, emailLogin ? "Email or password is incorrect." : "Trainer name or password is incorrect.");
  }
  res.json({ token: sessions.create(sessionName ?? name) });
});
app.post("/api/logout", (req, res) => {
  sessions.revoke(req.headers.authorization);
  res.sendStatus(204);
});
app.use("/api", (req, res, next) => {
  const session = sessions.use(req.headers.authorization);
  if (!session)
    return fail(res, 401, "Your session ended. Please sign in.");
  req.p = load(session.name, req.query.retiredItems === String(RETIRED_ITEMS_VERSION));
  try {
    if (req.method === "POST") assertGymAction(req.p, req.path.replace(/^\//, ""));
    if(pyramidCoopAccountEnabled&&coopPyramid?.activeBattle(req.p)&&req.method==="POST"&&/^(?:\/battle$|\/expedition$|\/trainer\/battle$|\/pyramid\/(?:start|action)$|\/tower\/(?:start|next)$|\/(?:factory|hall|castle|arcade)\/(?:start|next|battle)$|\/tournament\/solo\/(?:start|next)$|\/rooms(?:\/join|\/[^/]+\/accept)?$|\/battle-rooms(?:\/[^/]+\/(?:join|ready))?$)/.test(req.path))throw Error("Pause your shared Pyramid battle first.");
    // A live Pyramid room is an authoritative private simulator checkpoint.
    // Restore before any authenticated operation that could replace a battle.
    const expedition=req.p.tower?.pyramid?.run?.expeditionVersion===1;
    const compatible=!expedition||req.query.expeditionVersion==="1"||req.body?.expeditionVersion===1;
    if(!compatible&&(/^(?:\/pyramid(?:\/action)?)$/.test(req.path)))throw Error("Update the app to resume this expedition.");
    if(compatible&&!(req.method==="POST" && req.path==="/pyramid/action" && req.body?.action==="abandon"))restorePyramidBattle(req.p);
    if (req.p.tower?.pyramid?.run?.phase === "battle" && !req.p.pyramidPrivate?.paused && req.method === "POST" &&
        /^(?:battle|expedition|trainer\/battle|tower\/start|factory\/start|hall\/start|castle\/start|arcade\/start|tournament\/solo\/start)$/.test(req.path.replace(/^\//,"")))
      throw Error("Finish your current Pyramid battle first.");
  } catch (error) { return fail(res, 409, error.message); }
  // The player's own clock decides morning, day and night (shared/time-of-day.js): the app sends its UTC offset.
  const tz = Number(req.query.tz);
  if (req.query.tz !== undefined && Number.isInteger(tz) && Math.abs(tz) <= 840) req.p.tzOffset = tz;
  next();
});
// Isolated prototype; intentionally unavailable in all non-test environments.
if(pyramidCoopEnabled){
 coopPyramid=createPyramidCoopPreview(db,load,{
   dailySeedGenerator:at=>pyramidDailySeed(at,"doubles"),
   ...(pyramidCoopPreviewEnabled&&process.env.RIVALS_PYRAMID_COOP_TEST_SEED!==undefined?{seedGenerator:()=>Number(process.env.RIVALS_PYRAMID_COOP_TEST_SEED),dailySeedGenerator:()=>Number(process.env.RIVALS_PYRAMID_COOP_TEST_SEED)}:{}),
   ...(pyramidCoopAccountEnabled?{readAccount:readCoopAccount,writeAccount:writeCoopAccount,canEnter:canEnterCoop,production:pyramidCoopOptedIn}:{})
 });
 const coopRoutes=pyramidCoopPreviewEnabled?["/api/pyramid/coop","/api/pyramid-coop-preview"]:["/api/pyramid/coop"];
 app.get(coopRoutes,(req,res)=>{
  try{res.json({room:coopPyramid.get(req.p),collection:coopPyramid.collection(req.p),pyramid:coopPyramid.entry(req.p),friends:(req.p.friends||[]).filter(n=>load(n)?.friends?.includes(req.p.name))});}
  catch(e){fail(res,400,e.message);}
 });
 app.post(coopRoutes,(req,res)=>{
  try{
   const before=coopPyramid.status(req.p),room=coopPyramid.action(req.p,req.body);
   if(pyramidCoopOptedIn&&req.body?.action==="invite"&&room?.id!==before?.id&&room?.phase==="invite")
     push.notify(room.guest,{title:"Pyramid invitation",body:`${req.p.name} invited you to a Doubles co-op climb.`,screen:"friends"});
   res.json({room});
  }
  catch(e){fail(res,409,e.message);}
 });
}
// Cooperative research requests are authenticated by the middleware above.
app.get("/api/coop/research",(req,res)=>res.json(cooperativeResearch.view(req.p)));
app.post("/api/coop/research",(req,res)=>{
 const p=req.p;
 if(req.body?.action==="claim"&&(p.encounter||p.gymRun?.active||p.leagueRun?.active||activeBattle(p.name)&&!activeBattle(p.name).ended))return fail(res,409,"Finish your current battle before claiming rewards.");
 try{
  const result=cooperativeResearch.action(p,req.body);
  res.json({...result,...(result.claimed.length?{player:player(p,sendDexReference(req))}:{})});
 }catch(error){return fail(res,409,error.message);}
});
// Turn responses include the collection. Compress their repeated JSON before
// sending it over mobile connections, without changing the authoritative payload.
// Keep auth/token responses and OTA downloads outside this middleware.
app.use("/api", compression({
  level: 1,
  brotli: { params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 1 } },
}));
// Deletes the signed-in trainer and everything that belongs to them, so the email address and trainer name can
// be used to create a brand-new account. The password is required as confirmation.
app.post("/api/account/delete", (req, res) => {
  const name = req.p.name;
  const { password } = req.body ?? {};
  if (!validPassword(password)) return fail(res, 400, "Enter your password to delete your account.");
  const user = db.prepare("SELECT salt, hash, email FROM users WHERE name=?").get(name);
  const check = scryptSync(password, user?.salt || "unknown-user", 64);
  const stored = Buffer.from(user?.hash || "", "hex");
  if (!user || stored.length !== check.length || !timingSafeEqual(check, stored))
    return fail(res, 403, "That password is not correct.");
  // Leave any challenge or battle, then remove the account in one step.
  for (const [id, room] of [...rooms]) {
    if (room.names.includes(name)) rooms.delete(id);
    else if (room.invited === name) delete room.invited;
    if (room.lobby?.openInvites) for (const [seat, invited] of Object.entries(room.lobby.openInvites))
      if (invited === name) delete room.lobby.openInvites[seat];
  }
  battles.delete(name);
  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare("DELETE FROM sessions WHERE name=?").run(name);
    push.forget(name);
    messages.forget(name);
    groupMessages.forget(name);
    cooperativeResearch.forget(name);
    if(pyramidCoopAccountEnabled)coopPyramid?.forget(req.p);
    if (user.email) db.prepare("DELETE FROM email_codes WHERE email=? COLLATE NOCASE").run(user.email);
    // Friends lists on other trainers' saves must not keep the old name, or a new trainer with the same
    // name would inherit the friendships.
    for (const row of db.prepare("SELECT name, data FROM users WHERE data LIKE ?").all(`%${name}%`)) {
      try {
        const data = JSON.parse(row.data);
        let changed = false;
        if (Array.isArray(data.friends) && data.friends.includes(name)) {
          data.friends = data.friends.filter((f) => f !== name);
          changed = true;
        }
        for (const key of ["incoming", "outgoing"]) {
          const list = data.friendRequests?.[key];
          if (Array.isArray(list) && list.includes(name)) {
            data.friendRequests[key] = list.filter((f) => f !== name);
            changed = true;
          }
        }
        if (data.friendRecords && Object.hasOwn(data.friendRecords, name)) {
          delete data.friendRecords[name];
          changed = true;
        }
        if (forgetBattleOpponent(data, name)) changed = true;
        if (forgetTowerCommunityOpponent(data, name)) changed = true;
        if (forgetTowerSeen(data, name)) changed = true;
        if (changed) db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(data), row.name);
      } catch {}
    }
    db.prepare("DELETE FROM users WHERE name=?").run(name);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    console.error("Account deletion failed:", error.message);
    return fail(res, 500, "Could not delete the account. Try again.");
  }
  res.sendStatus(204);
});
// ── Friends: requests, list, and challenging a friend ──────────────────────────────────────────────────
// Trainer pictures players can pick: Kanto's (Red, Leaf). Brendan joins when Hoenn opens. Red is the default.
const AVATAR_IDS = ALL_AVATARS.map((a) => a.id);
const MAX_FRIENDS = 50,
  MAX_PENDING = 25,
  ONLINE_WINDOW = 3 * 60_000;
const canonicalName = db.prepare("SELECT name FROM users WHERE name=? COLLATE NOCASE");
const lastSeen = db.prepare("SELECT MAX(last_used_at) AS t FROM sessions WHERE name=?");
const hostAvatar = (name) => {
  try {
    const a = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get(name)?.data || "{}").avatar;
    return AVATAR_IDS.includes(a) ? a : "red";
  } catch {
    return "red";
  }
};
const friendView = (name, p) => {
  const t = lastSeen.get(name)?.t || 0;
  const rec = p?.friendRecords?.[name];
  // Public trainer-card facts come from this friend’s saved progress.
  let theirs = {};
  try {
    const row = db.prepare("SELECT data FROM users WHERE name=?").get(name);
    theirs = row ? JSON.parse(row.data) : {};
  } catch {}
  return {
    name,
    tradeWishlist: theirs.friends?.includes(p.name) ? tradeWishlistOf(theirs) : [],
    avatar: AVATAR_IDS.includes(theirs.avatar) ? theirs.avatar : "red",
    card: {
      level: trainerLevel(theirs),
      levelCap: trainerLevelCap(theirs),
      badges: (theirs.badges || []).length,
      badgeIds: theirs.badges || [],
      pokemon: (theirs.party || []).length, // Compatibility for older clients.
      pokedex: trainerPokedex(theirs),
      // How their Trainer ID looks: style, scene and the seals they stuck on (earned achievements).
      look: (() => {
        try {
          const e = equippedCosmetics(theirs);
          return { style: e.style, background: e.background, pins: e.pins };
        } catch {
          return { style: "classic", background: "none", pins: [] };
        }
      })(),
      grandChampion: grandChampion(theirs),
    },
    online: Date.now() - t < ONLINE_WINDOW,
    lastSeen: t || null,
    record: { wins: rec?.wins || 0, losses: rec?.losses || 0 },
  };
};
// Edits another trainer's saved data directly (their friends list and requests only).
function patchUser(name, change) {
  const row = db.prepare("SELECT data FROM users WHERE name=?").get(name);
  if (!row) return false;
  const data = JSON.parse(row.data);
  data.friends ??= [];
  data.friendRequests ??= { incoming: [], outgoing: [] };
  data.friendRequests.incoming ??= [];
  data.friendRequests.outgoing ??= [];
  change(data);
  db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(data), name);
  return true;
}
const requestsOf = (p) => {
  p.friendRequests ??= { incoming: [], outgoing: [] };
  p.friendRequests.incoming ??= [];
  p.friendRequests.outgoing ??= [];
  return p.friendRequests;
};
const without = (list, name) => list.filter((n) => n !== name);
function makeFriends(p, other) {
  const fr = requestsOf(p);
  if (!p.friends.includes(other)) p.friends = [...p.friends, other];
  fr.incoming = without(fr.incoming, other);
  fr.outgoing = without(fr.outgoing, other);
  save(p);
  patchUser(other, (d) => {
    if (!d.friends.includes(p.name)) d.friends.push(p.name);
    d.friendRequests.incoming = without(d.friendRequests.incoming, p.name);
    d.friendRequests.outgoing = without(d.friendRequests.outgoing, p.name);
  });
}
app.get("/api/friends", (req, res) => {
  const fr = requestsOf(req.p);
  res.json({
    tradeWishlist: tradeWishlistOf(req.p),
    friends: [...new Set(req.p.friends)].map((n) => friendView(n, req.p)),
    incoming: [...new Set(fr.incoming)],
    outgoing: [...new Set(fr.outgoing)],
    liveBattles: [...rooms.values()].filter((r) => canSpectate(req.p, r) && !r.battle.ended)
      .map((r) => ({ id: r.id, trainers: r.names, style: r.styles?.[r.names[0]] || "singles" })),
  });
});
// Discover only recently active eligible trainers. Do not send session timestamps,
 // account IDs, emails, save data, or other private fields in this response.
const DISCOVERY_ACTIVE_WINDOW = 24 * 60 * 60_000;
const discoverActiveTrainers = db.prepare(`
  SELECT u.name, json_extract(u.data,'$.avatar') AS avatar,
         MAX(s.last_used_at) AS seen
  FROM sessions s JOIN users u ON u.name=s.name
  WHERE s.last_used_at>? AND s.expires_at>? AND u.name<>?
    AND COALESCE(json_extract(u.data,'$.simulated'),0)=0
    AND NOT EXISTS (SELECT 1 FROM json_each(u.data,'$.friends') WHERE value=?)
    AND NOT EXISTS (SELECT 1 FROM json_each(u.data,'$.friendRequests.incoming') WHERE value=?)
    AND NOT EXISTS (SELECT 1 FROM json_each(u.data,'$.friendRequests.outgoing') WHERE value=?)
    AND (COALESCE(json_array_length(u.data,'$.friends'),0)<?)
    AND (COALESCE(json_array_length(u.data,'$.friendRequests.incoming'),0)<?)
  GROUP BY u.name ORDER BY seen DESC,u.name COLLATE NOCASE
`);
app.get("/api/friends/discover", (req, res) => {
  const p=req.p, fr=requestsOf(p);
  res.set("Cache-Control","private, no-store");
  if(p.simulated) return fail(res,403,"Trainer discovery requires an account.");
  if(p.friends.length>=MAX_FRIENDS || fr.outgoing.length>=MAX_PENDING) return res.json({trainers:[]});
  const excluded=new Set([...p.friends,...fr.incoming,...fr.outgoing]);
  const now=Date.now();
  const trainers=discoverActiveTrainers.all(now-DISCOVERY_ACTIVE_WINDOW,now,p.name,p.name,p.name,p.name,MAX_FRIENDS,MAX_PENDING*2)
    .filter(row=>!excluded.has(row.name))
    .map(row=>({name:row.name,avatar:AVATAR_IDS.includes(row.avatar)?row.avatar:"red",online:now-row.seen<ONLINE_WINDOW}));
  res.json({trainers});
});
app.post("/api/friends/trade-wishlist", (req, res) => {
  let tradeWishlist;
  try { tradeWishlist = setTradeWishlist(req.p, req.body?.species); }
  catch (error) { return fail(res, 400, error.message); }
  save(req.p);
  res.json({ tradeWishlist });
});
// Spectators must be mutual friends of both participants; never send either
// player's private party, move requests, held items, or pending choices.
function canSpectate(p, r) {
  return !!r?.battle && !r.ffa && !r.tournamentId && r.names.length === 2 && !r.names.includes(p.name) &&
    r.names.every((name) => p.friends?.includes(name) && load(name)?.friends?.includes(p.name));
}
app.get("/api/spectate/:id", (req, res) => {
  const r = rooms.get(req.params.id);
  if (!canSpectate(req.p, r)) return fail(res, 404, "Battle not found.");
  // Keep legacy side/log fields for existing clients; add the public animation stream.
  res.set("Cache-Control", "no-store");
  return res.json(spectatorBattle(r.battle, r.names,
    Object.fromEntries(r.names.map(name => [name, hostAvatar(name)]))));
});
// A small check the app makes while it is open: new friend requests and challenges waiting for this trainer.
app.get("/api/alerts", (req, res) => {
  const p = req.p;
  const muted = new Set(messages.mutes(p.name));
  const unreadMessages = messages.unread(p.name, p.friends).filter(m => !muted.has(m.friend));
  const unreadGroups = groupMessages.groups(p.name).filter(g => g.unread > 0 && !muted.has(`group:${g.id}`)).map(g => ({ group: g.id, name: g.name, count: g.unread, lastId: g.lastId }));
  const friendActivity = (p.friendActivity || []).filter((event) => p.friends.includes(event.friend));
  res.json({
    requests: [...new Set(requestsOf(p).incoming)],
    ...(pyramidCoopEnabled?{pyramidCoopStatus:coopPyramid?.status(p)||null}:{}),
    // Share only the ID on the existing alerts poll; the app refreshes the full save on a new gift.
    giftPending: Object.values(p.giftDeskReceipts || {}).find(gift => !gift.seen)?.id ?? null,
    // Who this trainer asked and who their friends are, so the app can announce "X accepted your request".
    outgoing: [...new Set(requestsOf(p).outgoing)],
    friends: p.friends,
    ...(unreadMessages.length && { messages: unreadMessages }),
    ...(unreadGroups.length && { groupMessages: unreadGroups }),
    ...(friendActivity.length && { friendActivity }),
    challenges: [...rooms.values()]
      .filter(r => !r.battle && !r.names.includes(p.name) && (
        (r.invited === p.name && r.names.length === 1) ||
        (r.lobby ? (r.lobby.reserved?.includes(p.name) || Object.values(r.lobby.openInvites || {}).includes(p.name)) && lobbyFriend(p, r) : r.invites?.includes(p.name))
      ))
      .map((r) => ({ id: r.id, host: r.names[0], mode: r.mode, avatar: hostAvatar(r.names[0]) })),
    // Trades waiting on this trainer: a new offer to answer, or a finished trade to watch.
    trades: [...trades.values()]
      .filter((t) => t.names.includes(p.name) && tradeWaitingOn(t, p.name))
      .map((t) => ({ id: t.id, with: t.names.find((n) => n !== p.name), status: t.status })),
  });
});
// A chat message as a lock-screen line: one line, cut short.
const pushPreview = (text) => { const t = String(text).replace(/\s+/g, " ").trim(); return t.length > 100 ? `${t.slice(0, 99)}…` : t; };
// Only mutual accepted friends can read or send; battle occupancy does not block chat.
function messageFriend(req) {
  const name = canonicalName.get(String(req.query.with || req.body?.name || ""))?.name;
  const other = name && db.prepare("SELECT data FROM users WHERE name=?").get(name);
  if (!name || name === req.p.name || !req.p.friends.includes(name) || !other || !JSON.parse(other.data).friends?.includes(req.p.name)) throw Error("Messages are available only between accepted friends.");
  return name;
}
// Recent conversation summaries, scoped to mutual friends and private group membership.
app.get("/api/messages/inbox", (req, res) => {
  const me = req.p.name;
  const reciprocal = db.prepare("SELECT 1 FROM users, json_each(json_extract(users.data,'$.friends')) AS f WHERE users.name=? AND f.value=? LIMIT 1");
  const friends = [...new Set(req.p.friends || [])].filter(name => name !== me && reciprocal.get(name, me));
  res.json({ direct: messages.inbox(me, friends), groups: groupMessages.inbox(me), mutes: messages.mutes(me) });
});
app.get("/api/messages", (req, res) => {
  try { const name = messageFriend(req); res.json(messages.list(req.p.name, name, req.query.before === undefined ? Number.MAX_SAFE_INTEGER : Number(req.query.before))); }
  catch (e) { fail(res, 400, e.message); }
});
app.post("/api/messages/send", (req, res) => {
  try {
    const name = messageFriend(req), kind = req.body?.kind === undefined ? "text" : String(req.body.kind);
    const message = messages.send(req.p.name, name, req.body?.text, req.body?.clientId, Date.now(), kind);
    if (!messages.isMuted(name, req.p.name)) push.notify(name, { title: req.p.name, body: pushPreview(message.text), screen: "friends" }, { collapseId: `msg-${req.p.name}` });
    res.json({ message });
  }
  catch (e) { fail(res, /wait a moment/.test(e.message) ? 429 : 400, e.message); }
});
app.post("/api/messages/delete", (req, res) => {
  try { messages.remove(req.p.name, messageFriend(req), Number(req.body?.id)); res.json({ ok: true }); }
  catch (e) { fail(res, 400, e.message); }
});
app.post("/api/messages/react", (req, res) => {
  try { messages.react(req.p.name, messageFriend(req), Number(req.body?.id), String(req.body?.emoji ?? "")); res.json({ ok: true }); }
  catch (e) { fail(res, 400, e.message); }
});
// "Typing…" is only remembered in memory for a few seconds; nothing is stored.
app.post("/api/messages/typing", (req, res) => {
  try { messages.typing(req.p.name, messageFriend(req)); res.json({ ok: true }); }
  catch (e) { fail(res, 400, e.message); }
});
// Muting silences phone alerts and the unread dot for a friend or a group ("group:<id>").
app.get("/api/messages/mutes", (req, res) => res.json({ mutes: messages.mutes(req.p.name) }));
app.post("/api/messages/mute", (req, res) => {
  try {
    const chat = String(req.body?.chat ?? "");
    if (chat.startsWith("group:")) { if (!groupMessages.groups(req.p.name).some(g => `group:${g.id}` === chat)) throw Error("Only group members can mute a group."); }
    else { messageFriend({ p: req.p, query: { with: chat } }); }
    messages.mute(req.p.name, chat, !!req.body?.on);
    res.json({ mutes: messages.mutes(req.p.name) });
  }
  catch (e) { fail(res, 400, e.message); }
});
app.post("/api/messages/read", (req, res) => {
  try { const name = messageFriend(req); messages.read(req.p.name, name, req.body?.through); res.json({ ok: true }); }
  catch (e) { fail(res, 400, e.message); }
});
// Named private groups: membership is authoritative and chat never consumes a battle turn.
app.get("/api/groups", (req,res) => res.json({groups:groupMessages.groups(req.p.name)}));
app.post("/api/groups/create", (req,res) => {
  try {
    if(!Array.isArray(req.body?.members)||req.body.members.length<1||req.body.members.length>7)throw Error("Select 1–7 friends for the group.");
    const names=req.body.members.map(input=>messageFriend({p:req.p,query:{with:input}}));
    res.json({group:groupMessages.create(req.p.name,req.body.name,names,req.body.clientId)});
  } catch(e) { fail(res,400,e.message); }
});
app.get("/api/groups/messages", (req,res) => {
  try {res.json(groupMessages.list(req.p.name,req.query.group,req.query.before===undefined?Number.MAX_SAFE_INTEGER:Number(req.query.before)));}
  catch(e){fail(res,/Only group members/.test(e.message)?403:400,e.message);}
});
app.post("/api/groups/send", (req,res) => {
  try {
    const message = groupMessages.send(req.p.name, req.body?.group, req.body?.text, req.body?.clientId);
    const group = groupMessages.groups(req.p.name).find((g) => g.id === req.body?.group);
    for (const member of group?.members || [])
      if (member !== req.p.name && !messages.isMuted(member, `group:${group.id}`)) push.notify(member, { title: group.name, body: `${req.p.name}: ${pushPreview(message.text)}`, screen: "friends" }, { collapseId: `grp-${group.id}` });
    res.json({ message });
  }
  catch(e){fail(res,/Only group members/.test(e.message)?403:/wait a moment/.test(e.message)?429:400,e.message);}
});
app.post("/api/groups/react", (req,res) => {
  try { const reactions=groupMessages.react(req.p.name,req.body?.group,Number(req.body?.id),String(req.body?.emoji??"")); res.json({ok:true,reactions}); }
  catch(e){fail(res,/Only group members/.test(e.message)?403:400,e.message);}
});
app.post("/api/groups/read", (req,res) => {
  try {groupMessages.read(req.p.name,req.body?.group,req.body?.through);res.json({ok:true});}
  catch(e){fail(res,/Only group members/.test(e.message)?403:400,e.message);}
});
app.post("/api/groups/leave", (req,res) => {
  try {groupMessages.leave(req.p.name,req.body?.group);res.json({ok:true});}
  catch(e){fail(res,/Only group members/.test(e.message)?403:400,e.message);}
});
// ── Trading between friends ────────────────────────────────────────────────────────────────────────────
// Open trades live in memory (like battle rooms). A trade: { id, names: [from, to], picks: {name: monId},
// reviewVersion, confirmed: [names], status: "open" | "done" | "cancelled", result, seen: [names], updated }.
const trades = new Map();
const TRADE_TTL = 30 * 60 * 1000;
function tradeView(t, name, p) {
  const other = t.names.find((n) => n !== name);
  const theirs = t.picks[other] ? load(other)?.party.find((c) => c.id === t.picks[other]) : null;
  const mine = t.picks[name] ? p.party.find((c) => c.id === t.picks[name]) : null;
  return {
    id: t.id,
    with: other,
    startedBy: t.names[0],
    status: t.status,
    reviewVersion: t.reviewVersion,
    mine: t.status === "done" ? t.result?.[name]?.sent : tradeCard(mine),
    theirs: t.status === "done" ? t.result?.[name]?.received : tradeCard(theirs),
    evolved: t.status === "done" ? t.result?.[name]?.evolved || null : null,
    iConfirmed: t.confirmed.includes(name),
    theyConfirmed: t.confirmed.includes(other),
    seen: t.seen.includes(name),
  };
}
function sweepTrades() {
  const now = Date.now();
  for (const [id, t] of trades)
    if ((t.status !== "done" && now - t.updated > TRADE_TTL) || (t.status === "done" && (t.seen.length >= 2 || now - t.updated > 24 * 3600000)))
      trades.delete(id);
}
const myTrade = (req) => {
  const t = trades.get(String(req.body?.id ?? ""));
  if (!t || !t.names.includes(req.p.name)) throw Error("That trade is no longer open.");
  return t;
};
const busyBattling = (p) => !!p.encounter || (!!activeBattle(p.name) && !activeBattle(p.name).ended);
app.get("/api/trades", (req, res) => {
  sweepTrades();
  res.json({ trades: [...trades.values()].filter((t) => t.names.includes(req.p.name) && t.status !== "cancelled").map((t) => tradeView(t, req.p.name, req.p)) });
});
// Offer one of your Pokémon to a friend. One open trade per pair of friends.
app.post("/api/trades/offer", (req, res) => {
  const p = req.p,
    name = String(req.body?.name ?? ""),
    id = String(req.body?.id ?? "");
  if (p.simulated) return fail(res, 403, "Simulated saves can't trade.");
  if (!p.friends.includes(name)) return fail(res, 403, "You can only trade with your friends.");
  sweepTrades();
  const existing = [...trades.values()].find(t => t.status === "open" && t.names.includes(p.name) && t.names.includes(name));
  // An impatient retry or crossed offer opens the same trade. Only Choose can change an existing pick.
  if (existing) return res.json(tradeView(existing, p.name, p));
  if (busyBattling(p)) return fail(res, 409, "Finish your battle first.");
  const block = tradeBlock(p, id);
  if (block) return fail(res, 400, block);
  const t = { id: randomBytes(4).toString("hex").toUpperCase(), names: [p.name, name], picks: { [p.name]: id }, reviewVersion: 1, confirmed: [], status: "open", seen: [], updated: Date.now() };
  trades.set(t.id, t);
  const c = p.party.find((x) => x.id === id);
  push.notify(name, { title: "Trade offer", body: `${p.name} wants to trade their ${c.nickname || c.species}.`, screen: "friends", tradeId: t.id });
  res.json(tradeView(t, p.name, p));
});
// Choose (or change) the Pokémon you put in. Changing either side clears both confirmations.
app.post("/api/trades/choose", (req, res) => {
  try {
    const p = req.p,
      t = myTrade(req),
      id = String(req.body?.mon ?? "");
    if (t.status !== "open") throw Error("That trade is no longer open.");
    const block = tradeBlock(p, id);
    if (block) throw Error(block);
    t.picks[p.name] = id;
    t.reviewVersion += 1;
    t.confirmed = [];
    t.updated = Date.now();
    const other = t.names.find((n) => n !== p.name);
    const c = p.party.find((x) => x.id === id);
    push.notify(other, { title: "Trade", body: `${p.name} put in their ${c.nickname || c.species}.`, screen: "friends" });
    res.json(tradeView(t, p.name, p));
  } catch (e) {
    fail(res, 400, e.message);
  }
});
// Both trainers confirm; the second confirmation makes the swap.
app.post("/api/trades/confirm", (req, res) => {
  try {
    const p = req.p,
      t = myTrade(req);
    if (t.status !== "open") throw Error("That trade is no longer open.");
    const other = t.names.find((n) => n !== p.name);
    if (!t.picks[p.name] || !t.picks[other]) throw Error("Both trainers need to choose a Pokémon first.");
    // Older clients may omit the version. A reviewed offer must still be
    // the same one the player saw when they pressed Confirm.
    const expected = req.body?.reviewVersion;
    if (expected !== undefined && expected !== t.reviewVersion)
      return fail(res, 409, "The trade offer changed. Review both Pokémon before confirming.");
    if (busyBattling(p)) return fail(res, 409, "Finish your battle first.");
    if (!t.confirmed.includes(p.name)) t.confirmed.push(p.name);
    t.updated = Date.now();
    if (t.confirmed.length < 2) {
      push.notify(other, { title: "Trade", body: `${p.name} confirmed the trade. Your turn!`, screen: "friends" });
      return res.json({ trade: tradeView(t, p.name, p), player: player(p) });
    }
    const q = load(other);
    if (!q || busyBattling(q)) {
      t.confirmed = t.confirmed.filter((n) => n !== p.name);
      throw Error(`${other} is in a battle. Try again in a moment.`);
    }
    const [a, b] = t.names[0] === p.name ? [p, q] : [q, p];
    t.result = executeTrade(a, t.picks[a.name], b, t.picks[b.name]);
    t.status = "done";
    recordTradeActivity(a, b.name, t.result[a.name]);
    recordTradeActivity(b, a.name, t.result[b.name]);
    save(p);
    save(q);
    push.notify(other, { title: "Trade complete!", body: `Your trade with ${p.name} is done.`, screen: "friends" });
    res.json({ trade: tradeView(t, p.name, p), player: player(p) });
  } catch (e) {
    fail(res, 400, e.message);
  }
});
app.post("/api/trades/cancel", (req, res) => {
  try {
    const t = myTrade(req);
    if (t.status === "open") {
      t.status = "cancelled";
      trades.delete(t.id);
      push.notify(t.names.find((n) => n !== req.p.name), { title: "Trade cancelled", body: `${req.p.name} cancelled the trade.`, screen: "friends" });
    }
    res.sendStatus(204);
  } catch (e) {
    fail(res, 400, e.message);
  }
});
// The trade animation has been shown to this trainer.
app.post("/api/trades/seen", (req, res) => {
  try {
    const t = myTrade(req);
    if (!t.seen.includes(req.p.name)) t.seen.push(req.p.name);
    sweepTrades();
    res.sendStatus(204);
  } catch (e) {
    fail(res, 400, e.message);
  }
});
app.post("/api/friends/request", (req, res) => {
  const p = req.p;
  const fr = requestsOf(p);
  const wanted = String(req.body?.name ?? "").trim();
  if (!/^[a-zA-Z0-9_]{3,24}(#\d{4})?$/.test(wanted)) return fail(res, 400, "Enter a trainer name like Ash or Ash#4821.");
  const target = canonicalName.get(wanted)?.name;
  if (!target) return fail(res, 404, "No trainer has that name. If they share a name with someone else, it ends in a number, like Ash#4821.");
  if (target === p.name) return fail(res, 400, "That's your own trainer name.");
  if (p.friends.includes(target)) return fail(res, 409, `${target} is already your friend.`);
  if (fr.outgoing.includes(target)) return fail(res, 409, `You already asked ${target}.`);
  if (p.friends.length >= MAX_FRIENDS) return fail(res, 409, "Your friends list is full.");
  if (fr.incoming.includes(target)) {
    // They already asked you: asking back makes you friends.
    makeFriends(p, target);
    push.notify(target, { title: "Friend request accepted", body: `${p.name} is now your friend.`, screen: "friends" });
    return res.json({ status: "friends", name: target });
  }
  if (fr.outgoing.length >= MAX_PENDING) return fail(res, 429, "Too many pending requests. Wait for some to be answered.");
  fr.outgoing.push(target);
  save(p);
  patchUser(target, (d) => {
    if (!d.friendRequests.incoming.includes(p.name) && d.friendRequests.incoming.length < MAX_PENDING * 2)
      d.friendRequests.incoming.push(p.name);
  });
  push.notify(target, { title: "Friend request", body: `${p.name} wants to be your friend.`, screen: "friends" });
  res.json({ status: "sent", name: target });
});
app.post("/api/friends/respond", (req, res) => {
  const p = req.p;
  const fr = requestsOf(p);
  const name = String(req.body?.name ?? "");
  if (!fr.incoming.includes(name)) return fail(res, 404, "That request is no longer there.");
  if (req.body?.accept === true) {
    if (p.friends.length >= MAX_FRIENDS) return fail(res, 409, "Your friends list is full.");
    makeFriends(p, name);
    push.notify(name, { title: "Friend request accepted", body: `${p.name} is now your friend.`, screen: "friends" });
    return res.json({ status: "friends", name });
  }
  fr.incoming = without(fr.incoming, name);
  save(p);
  patchUser(name, (d) => {
    d.friendRequests.outgoing = without(d.friendRequests.outgoing, p.name);
  });
  res.json({ status: "declined", name });
});
app.post("/api/friends/cancel", (req, res) => {
  const p = req.p;
  const fr = requestsOf(p);
  const name = String(req.body?.name ?? "");
  fr.outgoing = without(fr.outgoing, name);
  save(p);
  patchUser(name, (d) => {
    d.friendRequests.incoming = without(d.friendRequests.incoming, p.name);
  });
  res.sendStatus(204);
});
app.post("/api/friends/remove", (req, res) => {
  const p = req.p;
  const name = String(req.body?.name ?? "");
  p.friends = without(p.friends, name);
  forgetTowerSeen(p,name);
  save(p);
  patchUser(name, (d) => {
    d.friends = without(d.friends, p.name);
    forgetTowerSeen(d,p.name);
  });
  res.sendStatus(204);
});
// Opens a challenge that only this friend can join; it shows up in their Battles tab.
app.post("/api/friends/challenge", (req, res) => {
  const p = req.p;
  const name = String(req.body?.name ?? "");
  if (!p.friends.includes(name)) return fail(res, 403, "You can only battle your friends.");
  if ((activeBattle(p.name) && !activeBattle(p.name).ended) || p.encounter)
    return fail(res, 409, "Finish your current battle first.");
  if ([...rooms.values()].some((r) => r.names.includes(p.name) && !r.battle))
    return fail(res, 409, "Use or close your existing battle first.");
  const mode = req.body?.mode;
  if (!["owned", "rental"].includes(mode)) return fail(res, 400, "Choose owned or rental mode.");
  const style = req.body?.style ?? "singles";
  if (!FRIEND_STYLES.includes(style)) return fail(res, 400, "Choose Singles or Doubles.");
  let picks = null, builds = {};
  try {
    picks = mode === "owned" ? pickTeam(p, req.body?.team, style, req.body?.source) : null;
    builds = picks ? pickFriendBuilds(p, picks, req.body?.builds) : {};
  } catch (error) {
    return fail(res, 400, error.message);
  }
  const id = randomBytes(4).toString("hex").toUpperCase();
  const r = { id, mode, names: [p.name], consents: [p.name], created: Date.now(), invited: name, picks: picks ? { [p.name]: picks } : {}, builds: { [p.name]: builds }, styles: { [p.name]: style } };
  rooms.set(id, r);
  push.notify(name, {
    title: "Battle request",
    body: `${p.name} wants to battle you in a ${style === "doubles" ? "double " : ""}${mode === "rental" ? "rental" : "friendly"} battle!`,
    screen: "friends", battleRoomId: id,
  });
  res.json(roomData(r, p.name));
});
app.post("/api/rooms/:id/decline", (req, res) => {
  if (ackCancelled(req.params.id, req.p.name)) return res.sendStatus(204);
  const r = rooms.get(req.params.id);
  if (r?.ffa && r.invites?.includes(req.p.name) && !r.names.includes(req.p.name)) return declineFfa(req, res, r);
  if (!r || r.invited !== req.p.name || r.names.includes(req.p.name))
    return fail(res, 404, "Battle not found.");
  delete r.invited;
  res.sendStatus(204);
});
// The phone's push token (the app registers once the player turns the notification on).
app.post("/api/push/register", (req, res) => {
  const token = String(req.body?.token ?? "");
  if (!/^[0-9a-f]{64,200}$/i.test(token)) return fail(res, 400, "That is not a valid device token.");
  console.log(`Push register from phone ...${token.slice(-6)}`);
  push.register(req.p.name, token.toLowerCase(), { friends: req.body?.friends !== false, updates: req.body?.updates !== false, gifts: req.body?.gifts === true });
  res.sendStatus(204);
});
// Sends a test notification to the caller's own phones (Settings > Alerts), so push can be checked end to end.
const lastPushTest = new Map();
app.post("/api/push/test", async (req, res) => {
  const name = req.p.name;
  if (!push.configured) return res.json({ ok: false, reason: "not-configured" });
  const tokens = push.tokensFor(name);
  if (!tokens.length) return res.json({ ok: false, reason: "no-device" });
  if (Date.now() - (lastPushTest.get(name) || 0) < 10000) return fail(res, 429, "Wait a few seconds before sending another test.");
  lastPushTest.set(name, Date.now());
  const results = await push.notifyOwn(name, { title: "Pokemon Rivals test", body: "Push notifications are working.", screen: "home" });
  // ok only when Apple accepted it for every registered phone, so a stale or rejected token is reported, not hidden.
  res.json({ ok: results.every((r) => r.status === 200), sent: results.length, failures: results.filter((r) => r.status !== 200).map((r) => r.reason || r.status) });
});
app.post("/api/push/unregister", (req, res) => {
  const token = String(req.body?.token ?? "").toLowerCase();
  if (token) push.unregister(token);
  res.sendStatus(204);
});
// The account as a Guest save, so a player can keep playing on their own device if this server ever goes away.
app.get("/api/account/export", (req, res) => {
  try {
    res.json({ save: guestSaveFromAccount(req.p), exportedAt: Date.now() });
  } catch (error) {
    fail(res, 400, error.message);
  }
});
// Only active expedition profiles advertise polling. Bind revision to the
// normalized save and both deterministic progress clocks, never expose the seed.
function idleRevision(p, data, now = Date.now()) {
  const progress = [p.idleExpedition, p.idleSecond].map(s =>
    s ? [idleEncounterTimes(s, now).length, now >= s.endsAt] : null);
  return createHash("sha256").update(data).update(JSON.stringify([progress, seasonPortal(p, now)])).digest("hex");
}
app.get("/api/idle/status", (req, res) => {
  res.set("Cache-Control", "no-store");
  const serialized = save(req.p, true);
  res.json({ version: 1, revision: req.p.idleExpedition ? idleRevision(req.p, serialized) : null });
});
app.get("/api/me", (req, res) => {
  const serialized = save(req.p, true);
  const revision = req.p.idleExpedition && idleRevision(req.p, serialized);
  const profile = player(req.p, sendDexReference(req), null, true);
  if (req.p.idleExpedition) {
    profile.idleStatusVersion = 1;
    profile.idleRevision = revision;
  }
  res.json(profile);
});
for (const path of [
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
])
  app.post("/api/" + path, (req, res) => {
    const p = req.p;
    const inBattle = p.encounter || (activeBattle(p.name) && !activeBattle(p.name).ended);
    const live = activeBattle(p.name);
    let strandedCenter = false;
    if (path === "center/heal" && p.encounter && (!live || live.ended)) {
      try { battleTeam(p, Date.now(), dex); }
      catch { strandedCenter = true; }
    }
    if (inBattle && !strandedCenter && battleSafeBlock(p, path, req.body))
      return fail(
        res,
        409,
        path.startsWith("lab/") || path.startsWith("oak/")
          ? "Finish your battle before using the lab."
          : path.startsWith("items/")
            ? "Finish your battle before changing items."
            : path.startsWith("mart/")
              ? "Finish your battle before shopping."
            : "Finish your battle first.",
      );
    setPartyLock(inBattle);
    try {
      if (path === "lab/donate") donateResearch(p, req.body);
      else if (path === "lab/research-exchange") buyResearchExchange(p, req.body);
      else if (path === "lab/research-contract") buyResearchContract(p, req.body);
      else if (path === "mart/premium") {
        // Active trade offers and pre-battle friend lineups are live server
        // reservations, in addition to persistent save reservations.
        const reservedIds=new Set();
        for(const t of trades.values())if(t.status==="open"&&t.names.includes(p.name)&&t.picks?.[p.name])reservedIds.add(t.picks[p.name]);
        for(const r of rooms.values())if(r.names.includes(p.name)&&!r.battle){
          for(const id of r.picks?.[p.name]||[])reservedIds.add(id);
          for(const m of r.lobby?.previews?.[p.name]||[])if(m?.id)reservedIds.add(m.id);
        }
        premiumServiceAction(p,req.body,Date.now(),{reservedIds});
      }
      else if (path === "mart/restock") buyRestock(p, req.body?.lines, req.body?.total, Date.now(), req.body?.martPolicy);
      else if (path === "mart/special-order") buySpecialOrder(p, req.body);
      else if (path === "mart/buy") buyItem(p, req.body.item, req.body.quantity === undefined ? 1 : req.body.quantity, Date.now(), req.body?.martPolicy);
      else if (path === "mart/sell") sellItem(p, req.body.item, req.body.quantity === undefined ? 1 : req.body.quantity);
      else if (path === "items/teach") teachTM(p, req.body.id, req.body.item, req.body.replace ?? null);
      else if (path === "items/equip")
        equipItem(p, req.body.id, req.body.item ?? null);
      else if (path === "items/gather") gatherHeldItems(p, req.body.ids, req.body.expected);
      else if (path === "eggs/steps") applyEggSteps(p, req.body);
      else if (path === "cosmetics/buy") buyCosmetic(p, req.body.kind, req.body.id);
      else if (path === "cosmetics/equip") equipCosmetic(p, req.body.kind, req.body.kind === "seals" || req.body.kind === "pins" ? req.body.ids : req.body.id);
      else if (path === "items/heal") healOutsideBattle(p, req.body, dex);
      else if (path === "center/heal") healAtCenter(p, dex);
      else if (path === "eggs/incubate") incubateEgg(p, req.body.id, Date.now(), Number.isInteger(req.body.slot) ? req.body.slot : undefined);
      else if (path === "eggs/remove") removeEgg(p, req.body.id);
      else if (path === "eggs/reorder") reorderEggs(p, req.body.ids || []);
      else if (path === "eggs/swap") swapEgg(p, req.body.inId, req.body.outId);
      else if (path === "daycare/deposit") depositDaycare(p, req.body.id, req.body.pair, Date.now(), req.body.slot || null);
      else if (path === "daycare/swap") swapDaycare(p, req.body.id, req.body.pair, req.body.slot, req.body.expected);
      else if (path === "daycare/withdraw") withdrawDaycare(p, req.body.id);
      else if (path === "daycare/mode") setDaycareMode(p, req.body.pair, req.body.mode);
      else if (path === "daycare/review-training") reviewDaycareTraining(p, req.body.pair, req.body.choices);
      else if (path === "daycare/collect") (req.body.all === true ? collectDaycareEggs : collectDaycareEgg)(p, req.body.pair);
      else if (path === "eggs/seen") dismissHatch(p, req.body.eventId);
      else if (path === "eggs/special-seen") dismissSpecialEgg(p, req.body.eggId);
      else if (path === "eggs/sell") sellEgg(p, req.body.id);
      else if (path === "oak/claim") claimOakRequest(p, req.body.id);
      else if (path === "oak/skip") skipOakRequest(p, req.body.id);
      else if (path === "oak/simulate") simulateOakRequests(p);
      else if (path === "oak/fossil-start") startFossilRevival(p, req.body.id);
      else if (path === "oak/fossil-start-ticket") startFossilRevival(p, req.body.id, Date.now(), { ticket: true });
      else if (path === "oak/fossil-collect") collectFossilEgg(p);
      else if (path === "league/start") startLeagueRun(p);
      else if (path === "league/abandon") endLeagueRun(p, "abandoned");
      else if (path === "gym/abandon") endGymRun(p, "left");
      else if (path === "pokemon/moves") manageMoves(p, req.body);
      else if (path === "pokemon/release") releaseWithCandies(p, req.body.ids, req.body.closeGaps === true, req.body.protectFavorites === true);
      else if (path === "oak/release") releaseForResearch(p, req.body.ids); // older clients still call this route
      else if (path === "pokemon/candy") usePokemonCandy(p, req.body);
      else if (path === "christmas/claim") claimChristmasGift(p);
      else if (path === "thanks/seen") markThanksSeen(p, req.body.id);
      else if (path === "split/seen") markSplitSeen(p);
      else if (path === "gen4/seen") markGen4Seen(p);
      else if (path === "pokemon/ev-allocation") allocateActiveEVs(p, req.body.id, req.body.evs, dex);
      else if (path === "pokemon/active-trait") selectActiveTrait(p, req.body.id, req.body.kind, req.body.value);
      else if (path === "pokemon/build-move") learnBuildMove(p, req.body.id, req.body.move);
      else if (path === "pokemon/retrain") (req.body.kind === "nature" ? retrainNature(p, req.body.id, req.body.nature) : retrainEVs(p, req.body.id, req.body.evs));
      else if (path === "pokemon/evolution-seen")
        p.evolutionEvents = (p.evolutionEvents || []).filter(
          (event) => event.eventId !== req.body.eventId,
        );
      else useRareCandy(p, req.body.id, req.body.item, req.body.quantity, req.body.stat);
      save(p);
      res.json(player(p, sendDexReference(req)));
    } catch (e) {
      fail(res, 400, e.message);
    } finally {
      setPartyLock(false);
    }
  });
app.post("/api/items/use", (req, res) => {
  const p = req.p,
    e = battles.get(p.name);
  if (e?.kind === "tower" && !EXPANSION_FACILITIES.includes(e.facility)) return fail(res, 400, "No items in the Battle Tower.");
  if (e?.kind === "tower" || e?.kind === "tournament") return fail(res, 400, "No Bag items in this battle.");
  try {
    rememberParticipant(e);
    useBattleItem(p, e, req.body);
    markHuntRewardEncounter(p, e?.kind, req.body?.huntRewards);
    rememberParticipant(e);
    syncConditionFromBattle(p, e);
    settleWildResult(p, e, randomInt);
    settleTrainerResult(p, e, randomInt);
    save(p);
    res.json({ player: player(p), battle: localView(e) });
  } catch (error) {
    fail(res, 400, error.message);
  }
});
app.post("/api/pokemon/favorite", (req, res) => {
  try {
    favoritePokemon(req.p, req.body.id, req.body.favorite);
    save(req.p);
    res.json(player(req.p, sendDexReference(req)));
  } catch (error) {
    fail(res, 400, error.message);
  }
});
app.post("/api/pokemon/form", (req, res) => {
  try {
    if (activeBattle(req.p.name) && !activeBattle(req.p.name).ended)
      return fail(res, 409, "Finish your battle before changing a Pokémon’s form.");
    changeForm(req.p, req.body);
    save(req.p);
    res.json(player(req.p));
  } catch (error) {
    fail(res, 400, error.message);
  }
});
app.post("/api/pokemon/name", (req, res) => {
  try {
    if (activeBattle(req.p.name) && !activeBattle(req.p.name).ended)
      return fail(res, 409, "Finish your battle before renaming Pokémon.");
    renamePokemon(req.p, req.body.id, req.body.name);
    save(req.p);
    res.json(player(req.p));
  } catch (error) {
    fail(res, 400, error.message);
  }
});
app.post("/api/starter", (req, res) => {
  try {
    chooseStarter(req.p, req.body.starter, {
      ...creature(req.body.starter),
      shiny: false,
    });
    save(req.p);
    res.json(player(req.p));
  } catch (error) {
    fail(res, 400, error.message);
  }
});
// The trainer picture is chosen on the phone; the server keeps it so friends see it too.
app.post("/api/avatar", (req, res) => {
  const id = String(req.body?.id ?? "");
  if (!AVATAR_IDS.includes(id)) return fail(res, 400, "Unknown trainer picture.");
  if (!avatarAvailable(req.p, id)) {
    const region = avatarRegion(id);
    return fail(res, 400, `That trainer picture unlocks with ${region[0].toUpperCase() + region.slice(1)}.`);
  }
  req.p.avatar = id;
  save(req.p);
  res.sendStatus(204);
});
app.post("/api/rival/name", (req, res) => {
  try {
    renameRival(req.p, req.body.name);
    save(req.p);
    res.json(player(req.p));
  } catch (error) {
    fail(res, 400, error.message);
  }
});
app.post("/api/box/name", (req, res) => {
  try {
    assertBoxLayoutRevision(req.p, req.body.boxLayoutRevision);
    renameBox(req.p, req.body.index, req.body.name);
    save(req.p);
    res.json(player(req.p));
  } catch (error) {
    fail(res, 400, error.message);
  }
});
app.post("/api/box/reorder", express.json({limit:"32kb"}), (req, res) => {
  try {
    reorderBoxes(req.p, req.body.order, req.body.boxLayoutRevision);
    save(req.p);
    res.json(player(req.p));
  } catch (error) { fail(res, 409, error.message); }
});
app.post("/api/party/saved", (req, res) => {
  const p = req.p;
  try {
    const battle = activeBattle(p.name);
    updateSavedParties(p, req.body, { battleInProgress: !!battle && !battle.ended });
    save(p);
    res.json(player(p, sendDexReference(req)));
  } catch (error) {
    fail(res, 400, error.message);
  }
});
app.post("/api/party", (req, res) => {
  const p = req.p;
  const ids = req.body.ids;
  // Rearranging stored Pokémon is fine mid-battle; the party itself (members and order) stays as it is.
  if (activeBattle(p.name) && !activeBattle(p.name).ended && !sameParty(p, ids))
    return fail(res, 409, "Finish your battle before changing your party.");
  try {
    if (req.body.boxSlots !== undefined) assertBoxLayoutRevision(p, req.body.boxLayoutRevision);
    applyParty(p, ids, req.body.boxSlots);
  } catch (error) {
    return fail(res, 400, error.message);
  }
  save(p);
  res.json(player(p));
});
function set(c, rental = false) {
  return {
    rivalsId: c.id,
    name: c.nickname || c.species,
    gender: c.gender,
    species: formSpecies(c.species, c.form), // Unown's letter, so the battle shows it
    level: rental ? 50 : Math.min(100, c.level),
    ability: abilityFor(c, dex),
    moves: ownedMoves(c),
    item: c.heldItem || undefined,
    nature: c.nature || "Serious",
    ivs: c.ivs,
    evs: c.evs,
    happiness: rental ? 255 : friendshipOf(c), // Return and Frustration
    rivalsPpUps: rental ? null : c.ppUps || null,
    shiny: c.shiny,
    item: rental ? "" : c.heldItem ? ITEMS[c.heldItem]?.name || "" : "",
  };
}
function createBattle(names, teams, doubles = false, reportUnit = "hp") {
  const raw = new Battle({ formatid: doubles ? "gen4doublescustomgame" : "gen4customgame" });
  const b = reportUnit ? armBattleBreakdown(raw, { hpUnit:reportUnit }) : raw;
  b.setPlayer("p1", { name: names[0], team: teams[0] });
  b.setPlayer("p2", { name: names[1], team: teams[1] });
  return b;
}
function localView(entry) {
  return {
    ...snapshot(entry.battle),
    ...(entry.battle.ended ? { breakdown: battleBreakdown(entry.battle), opponentRecap: opponentRecap(entry) } : {}),
    kind: entry.kind,
    environment: entry.environment,
    ...(entry.kind === "tower" ? frontierBattleView(entry) : {}),
    ...(entry.facility === "pyramid" ? { tower: { ...frontierBattleView(entry).tower, revision:entry.pyramidRevision, runId:entry.pyramidRunId, room:entry.pyramidRoom, act:pyramidAct(entry.towerBattle), actFloor:pyramidActFloor(entry.towerBattle), champion:!!entry.trainer?.pyramidChampion } } : {}),
    ...(entry.kind === "tower" && entry.frontierToken ? {frontierToken:entry.frontierToken, ...(entry.resumed?{frontierResumed:true}:{})} : {}),
    ...(entry.kind === "tournament" ? tournamentBattleView(entry) : {}),
    ...(entry.kind === "trainer" ? { trainer: entry.regionalConventionDef ? conventionTrainerCard(entry.regionalConventionDef) : trainerCard(entry.trainerId, entry.trainerName) } : {}),
    ...(entry.kind === "trainer" && entry.result?.moneyLost ? { moneyLost: entry.result.moneyLost } : {}),
  };
}
function makeWildEntry(p, lineup, now = Date.now()) {
  banWildMoves(p.encounter); // no Perish Song on a wild Pokémon, nor on one caught from it
  const b = createBattle(
    [p.name, "Wild encounter"],
    [
      lineup.map((c) => scaleSet(p, c, { ...set(c), item: battleHeld(p, c) }, battleRegionFor(p, p.encounter?.area), dex)),
      [set(p.encounter)],
    ],
    false, null,
  );
  try {
    applyConditionToBattle(b, p, now, dex);
    const entry = {
      battle: b,
      kind: "wild",
      participants: [],
      environment: battleEnvironment(p.encounter, p),
    };
    rememberParticipant(entry);
    return entry;
  } catch(error) {
    b.destroy();
    throw error;
  }
}
function installWildEntry(p, entry) {
  battles.get(p.name)?.battle.destroy();
  battles.set(p.name, entry);
}
// Build and snapshot the simulator before committing any encounter, repel,
// research progress or counters. If construction/save fails, no ghost battle
// is published, and a previous completed battle remains available.
function commitWildStart(p, lineup, now) {
  const entry = makeWildEntry(p, lineup, now);
  let view;
  try {
    view = localView(entry);
    save(p);
  } catch(error) {
    entry.battle.destroy();
    throw error;
  }
  installWildEntry(p, entry);
  return view;
}
app.post("/api/research", (_req, res) =>
  fail(res, 410, "Exchange research for Rare Candy at Professor Oak’s Lab."),
);
// Moves the player to a region they have opened (Kanto is always open).
// Professor Oak's offer once Kanto's Champion is beaten: opens Johto and gives the chosen starter.
app.post("/api/region/open", (req, res) => {
  if (busyBattling(req.p)) return fail(res, 409, "Finish your battle before opening a new region.");
  try {
    const starter = String(req.body?.starter || "");
    openRegion(req.p, String(req.body?.region || ""), starter, { ...creature(starter, 5, shinyChanceFor(req.p, starter)) });
    save(req.p);
    res.json(player(req.p));
  } catch (error) {
    fail(res, 400, error.message);
  }
});
app.post("/api/region", (req, res) => {
  try {
    setCurrentRegion(req.p, String(req.body?.region || ""));
    save(req.p);
    res.json(player(req.p));
  } catch (error) {
    fail(res, 400, error.message);
  }
});
for (const path of ["track"]) {
  app.post(`/api/${path}`, (req, res) => {
    if (
      !(req.body?.species === null && req.p.huntTarget) &&
      (occupied(req.p.name) || req.p.encounter ||
        (battles.get(req.p.name) && !battles.get(req.p.name).battle.ended))
    )
      return fail(
        res,
        409,
        "Finish your battle before changing tracking or training.",
      );
    try {
      trackSpecies(req.p, req.body.species);
      save(req.p);
      res.json(player(req.p));
    } catch (error) {
      fail(res, 400, error.message);
    }
  });
}
app.post("/api/idle/start", (req, res) => {
  const p = req.p;
  if (activeBattle(p.name) && !activeBattle(p.name).ended)
    return fail(res, 409, "Finish your battle before starting idle play.");
  try {
    const ids=Array.isArray(req.body.team)?req.body.team.map(String):p.teamIds;
    const locked=lockedCompetitionIds(p);
    if(ids.some(id=>locked.has(id)))throw Error("A chosen Pokémon is registered in a competitive battle or run. Finish or leave it first.");
    changeIdle(p, req.body, { Battle, dex });
    save(p);
    res.json(player(p, sendDexReference(req)));
  } catch (error) {
    fail(res, 400, error.message);
  }
});
// Bring the team home early: the expedition ends now with what it has found so far.
app.post("/api/idle/recall", (req, res) => {
  const p = req.p;
  if (!p.idleExpedition) return fail(res, 400, "No idle expedition is running.");
  try {
    settleIdle(p, { Battle, dex }, Date.now(), "Recalled", req.body?.id);
    save(p);
    res.json(player(p, sendDexReference(req)));
  } catch (error) {
    fail(res, 400, error.message);
  }
});
app.post("/api/idle/claim-cache", (req, res) => {
  try {
    claimEliteCache(req.p, req.body);
    save(req.p);
    res.json(player(req.p, sendDexReference(req)));
  } catch (error) {
    fail(res, 400, error.message);
  }
});
app.post("/api/idle/ack", (req, res) => {
  try {
    acknowledgeIdle(
      req.p,
      req.body.id,
      !req.p.encounter && !(activeBattle(req.p.name) && !activeBattle(req.p.name).ended),
    );
    save(req.p);
    res.json(player(req.p, sendDexReference(req)));
  } catch (error) {
    fail(res, 400, error.message);
  }
});
for (const action of ["claim"])
  app.post(`/api/quests/${action}`, (req, res) => {
    const p = req.p;
    try {
      claimResearch(p, req.body);
      save(p);
      res.json(player(p, sendDexReference(req)));
    } catch (error) {
      fail(res, 400, error.message);
    }
  });
// Daily swap, species research and area mastery: same battle guard as other research claims.
for (const [path, act] of [
  ["quests/reroll", (p, body) => rerollDaily(p, body)],
  ["species-research/claim", (p, body) => claimSpeciesResearch(p, body?.species || null)],
  ["area-mastery/claim", (p, body) => claimAreaMastery(p, body?.id || null)],
])
  app.post(`/api/${path}`, (req, res) => {
    const p = req.p;
    try {
      const given = act(p, req.body);
      save(p);
      res.json({ player: player(p, sendDexReference(req)), given });
    } catch (error) {
      fail(res, 400, error.message);
    }
  });
// One synchronous mutation and one saved receipt set; concurrent requests read
// the updated save and therefore cannot pay a claimed step twice.
app.post("/api/quests/claim-all", (req, res) => {
  const p = req.p;
  try {
    const receipt = claimReadyRewards(p, req.body);
    save(p);
    res.json({ player: player(p, sendDexReference(req)), ...receipt });
  } catch (error) {
    fail(res, 400, error.message);
  }
});
app.post("/api/quests/encounter", (req, res) => {
  const p = req.p;
  if (activeBattle(p.name) && !activeBattle(p.name).ended)
    return fail(
      res,
      409,
      "Finish your battle before starting research encounters.",
    );
  try {
    const quest = validateLegendary(p, req.body.id);
    const now = Date.now(), lineup = battleTeam(p, now, dex);
    consumePermit(p, req.body.id, now);
    p.encounter = {
      ...creature(quest.species, quest.level, legendEncounterChance(p, quest)),
      legendaryQuest: quest.id,
      region: quest.region || "kanto",
      area: quest.area,
    };
    p.expeditionLocation = quest.area;
    recordAreaEncounter(p, quest.area, p.encounter.species, "active");
    const battle = commitWildStart(p, lineup, now);
    res.json({ player: player(p), battle });
  } catch (error) {
    fail(res, 400, error.message);
  }
});
app.post("/api/expedition", (req, res) => {
  const p = req.p;
  if (occupied(p.name))
    return fail(res, 409, "Finish your friend battle first.");
  if (p.encounter)
    return fail(res, 409, "Finish your current encounter first.");
  const current = battles.get(p.name);
  if (current && !current.battle.ended)
    return fail(res, 409, "Finish your current battle first.");
  const encounterAt = Date.now();
  let lineup;
  try {
    assertArea(req.body.region, req.body.method, p);
    assertApproach(p, req.body.region, req.body.method);
    // Validate before rolling an encounter or spending/recording anything.
    lineup = battleTeam(p, encounterAt, dex);
  } catch (error) {
    return fail(res, 400, error.message);
  }
  let found, regionalContest;
  const hasRegionalActivity = req.body.regionalActivity !== undefined;
  const field = fieldContext(p);
  const enabled = req.query.regionalConditions === String(REGIONAL_CONDITIONS_VERSION);
  const condition = enabled ? regionalConditionForArea(p, req.body.region, encounterAt) : null;
  const weather = (condition?.kind === "heavy-rain" || condition?.kind === "thunderstorm") ? condition : null;
  if (req.body.regionalWeather && (!weather || weather.id !== req.body.regionalWeather || weather.method !== req.body.method))
    return fail(res, 409, "That regional weather has ended. Check the region for the latest conditions.");
  try {
    if (hasRegionalActivity) {
      if (req.query.regionalConditions !== String(REGIONAL_CONDITIONS_VERSION)) throw Error("Update the app to enter regional activities.");
      regionalContest = bugContestEncounter(p, req.body.region, req.body.regionalActivity, randomInt, encounterAt);
      found = regionalContest.found;
    } else found = wildEncounter(req.body.region, randomInt, {
      player: p,
      method: req.body.method,
      target: p.huntTarget,
      minLevel: repelMinLevel(p),
      time: timeOfDayFor(p, encounterAt),
      field,
      at: encounterAt,
      now: encounterAt,
      regionalCondition: weather,
      livingWorld: req.get("X-Rivals-Living-World") === "1",
    });
  } catch (error) {
    return fail(res, 400, error.message);
  }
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
  p.encounter.area = req.body.region;
  p.encounter.method = found.method;
  if (!regionalContest && req.get("X-Rivals-Living-World") === "1") markLivingWorldEncounter(p, p.encounter, found, encounterAt);
  if (regionalContest) p.encounter.regionalActivity = { ...enterRegionalActivity(p, regionalContest.event) };
  else p.encounter.expeditionBonusPending = true;
  recordAreaEncounter(p, req.body.region, p.encounter.species, "active");
  p.expeditionLocation = req.body.region;
  p.hunt ||= { encounters: 0, sinceShiny: 0, shinies: 0 };
  p.hunt.encounters++;
  if (p.encounter.shiny) {
    p.hunt.shinies++;
    p.hunt.sinceShiny = 0;
  } else p.hunt.sinceShiny++;
  const battle = commitWildStart(p, lineup, encounterAt);
  res.json({ player: player(p, sendDexReference(req)), battle });
});
// ── Safari Zone: a short run (23 steps, 24 Safari Balls), no battles ──
const safari = (work) => (req, res) => {
  try {
    work(req.p, req.body ?? {});
    save(req.p);
    res.json({ player: player(req.p, sendDexReference(req)) });
  } catch (error) {
    fail(res, 400, error.message);
  }
};
app.post("/api/safari/start", safari((p, body) => {
  if (occupied(p.name)) throw Error("Finish your friend battle first.");
  startSafari(p, { location: body.location });
}));
app.post("/api/safari/search", safari((p, b) => safariSearch(p, { area: b.area, mode: b.mode }, { creature, randomInt })));
app.post("/api/safari/keep-searching", safari((p, b) => safariKeepSearching(p, { encounterId: b.encounterId }, { creature, randomInt })));
app.post("/api/safari/act", safari((p, b) => safariAct(p, b.action, { randomInt })));
app.post("/api/safari/leave", safari((p) => {
  if (!hasRun(p)) throw Error("You are not on a Safari run.");
  endSafari(p, "left");
}));
app.post("/api/safari/close", safari((p) => closeSafari(p)));
app.get("/api/battle", (req, res) => {
  const p = req.p;
  let e = battles.get(p.name);
  if(e?.facility==="pyramid"&&p.tower?.pyramid?.run?.expeditionVersion===1&&req.query.expeditionVersion!=="1")return fail(res,409,"Update the app to resume this expedition.");
  if (p.encounter && (!e || e.battle.ended)) {
    const now = Date.now();
    let lineup;
    try { lineup = battleTeam(p, now, dex); }
    catch { return res.json(null); } // Keep the exact saved encounter; never construct an all-fainted arena.
    e = makeWildEntry(p, lineup, now);
    installWildEntry(p, e);
  }
  res.json(e ? localView(e) : null);
});
app.post("/api/battle", (req, res) => {
  const p = req.p;
  if (occupied(p.name) || p.encounter || (activeBattle(p.name)&&!activeBattle(p.name).ended))
    return fail(res, 409, "Finish your current battle or encounter first.");
  const b = createBattle(
    [p.name, "Practice rival"],
    [
      ownTeam(p).map((c) => ({ ...set(c), item: battleHeld(p, c) })),
      [set({ species: "Rattata", level: 5 })],
    ],
  );
  battles.get(p.name)?.battle.destroy();
  const e = { battle: b, kind: "practice" };
  battles.set(p.name, e);
  res.json(localView(e));
});
app.post("/api/locations/seen", (req, res) => {
  try {
    markAreaSeen(req.p, req.body?.id);
  } catch (error) {
    return fail(res, 400, error.message);
  }
  save(req.p);
  res.json(player(req.p));
});
app.post("/api/area-quests/claim", (req, res) => {
  const p = req.p;
  // Rods and ticket upgrades never touch the party, so only the Pokémon gifts wait for the battle to end.
  const gives = [EEVEE_QUEST, PORYGON_QUEST].includes(req.body?.id);
  if (gives && (occupied(p.name) || (activeBattle(p.name) && !activeBattle(p.name).ended))) return fail(res, 409, "Finish your battle before claiming an area quest.");
  try {
    const reward = claimAreaQuest(p, req.body?.id, (species, level) => creature(species, level, shinyChanceFor(p, species)));
    save(p);
    res.json({ player: player(p, sendDexReference(req)), ...reward });
  } catch (error) { fail(res, 400, error.message); }
});
app.post("/api/gift-desk/channel", (req, res) => {
  const { channel, betaToken } = req.body || {};
  if (channel !== "main" && channel !== "beta") return fail(res, 400, "Choose Main or Beta.");
  if (channel === "beta" && (typeof betaToken !== "string" || !/^\d{10,16}\.[A-Za-z0-9_-]{43}$/.test(betaToken) || !ota.betaAccess(betaToken))) {
    return fail(res, 403, "Verify Beta access before reporting this branch.");
  }
  const until = channel === "beta" ? Number(betaToken.split(".")[0]) : null;
  if (!giftDesk.reportChannel(req.p, channel, until)) return fail(res, 403, "Sign in to report your branch.");
  res.json({ ok: true });
});
app.get("/api/gift-desk/image/:id", (req, res) => {
  res.set("Cache-Control", "private, no-store");
  const image = giftDesk.image(req.p, req.params.id);
  return image ? res.json(image) : fail(res, 404, "Gift image not found.");
});
app.post("/api/gift-desk/seen", (req, res) => {
  if (!giftDesk.seen(req.p, req.body?.id)) return fail(res, 404, "Gift not found.");
  save(req.p);
  res.json(player(req.p));
});
app.post("/api/gifts/claim", (req, res) => {
  const p = req.p;
  if (activeBattle(p.name) && !activeBattle(p.name).ended) return fail(res, 409, "Finish your battle before receiving a gift.");
  try {
    const pokemon = claimGift(p, req.body?.id, (species, level) => creature(species, level, shinyChanceFor(p, species)));
    save(p);
    res.json({ player: player(p, sendDexReference(req)), pokemon });
  } catch (error) { fail(res, 400, error.message); }
});
app.post("/api/trainer/battle", (req, res) => {
  const p = req.p;
  if (occupied(p.name))
    return fail(res, 409, "Finish your friend battle first.");
  if (p.encounter)
    return fail(res, 409, "Finish your current encounter first.");
  const current = battles.get(p.name);
  if (current && !current.battle.ended)
    return fail(res, 409, "Finish your current battle first.");
  let started, lineup;
  const now = Date.now();
  try {
    // Check the team can fight before a ticket or cooldown is spent.
    lineup = battleTeam(p, now, dex);
    if (req.body?.regionalActivity !== undefined) {
      if (req.query.regionalConditions !== String(REGIONAL_CONDITIONS_VERSION)) throw Error("Update the app to enter regional activities.");
      started = conventionOpponent(p, req.body.area, req.body.regionalActivity, lineup, now);
    } else {
      if (trainerDef(req.body?.id)?.double && lineup.length < 2)
        return fail(res, 400, "A double battle needs at least 2 Pokémon that can fight.");
      started = beginTrainerBattle(p, req.body?.id, now, dex);
    }
  } catch (error) {
    return fail(res, 400, error.message);
  }
  const { def, party, rematch } = started;
  const b = createBattle(
    [p.name, displayName(def, p)],
    [
      lineup.map((c) => scaleSet(p, c, { ...set(c), item: battleHeld(p, c) }, areaFor(def.area)?.region || def.region || "kanto", dex)),
      party.map((m) => set({ ...creature(m.species, m.level), ...m, shiny: false })),
    ],
    !!def.double,
  );
  applyConditionToBattle(b, p, now, dex);
  b.rivalsAI = trainerAiFlags(def); // Emerald's AI tier for this kind of trainer (shared/trainer-ai.js)
  b.rivalsItems = trainerItems(def); // the items the trainer carries; its AI may use them
  b.rivalsItemCount = b.rivalsItems.length;
  current?.battle.destroy();
  p.expeditionLocation = def.area;
  const e = {
    battle: b,
    kind: "trainer",
    legacyLineup: def.kind === "champion" ? snapshotLegacyTeam(lineup) : undefined,
    participants: [],
    environment: battleEnvironment({ area: def.area, method: "land" }, p),
    trainerId: def.id,
    ...(started.event ? { regionalConventionDef: def, regionalActivity: { ...enterRegionalActivity(p, started.event) } } : {}),
    trainerName: displayName(def, p),
    party,
    rematch,
    settled: false,
  };
  rememberParticipant(e);
  battles.set(p.name, e);
  save(p);
  res.json({ player: player(p), battle: localView(e) });
});
// Each ordinary facility keeps an authoritative private engine checkpoint.
// Only one simulator accepts input at a time; paused runs occupy no live engine.
// Do not expose hidden opponent sets, RNG or checkpoints to the player response.
const ordinaryFrontierFacilities = ["tower","factory","hall","castle","arcade"];
const entryFacility = e => e?.kind === "tower" ? e.facility || "tower" : null;
const tokenForFrontier = () => randomBytes(16).toString("hex");
function clearFrontierCheckpoint(p, facility) {
  if(p.frontierBattlePrivate) {
    delete p.frontierBattlePrivate[facility];
    if(!Object.keys(p.frontierBattlePrivate).length) delete p.frontierBattlePrivate;
  }
}
function checkpointOrdinaryFrontier(p,e) {
  const facility=entryFacility(e), run=seasonRunOf(p,facility);
  if(!ordinaryFrontierFacilities.includes(facility)) return;
  if(!run||run.phase!=="battle"||e.battle.ended) {clearFrontierCheckpoint(p,facility);return;}
  (p.frontierBattlePrivate??={})[facility]={
    runId:run.id,wins:run.wins,
    meta:{kind:"tower",facility:e.facility,participants:e.participants||[],environment:e.environment,trainer:e.trainer,towerBattle:e.towerBattle,settled:false},
    battleData:JSON.parse(JSON.stringify(e.battle.toJSON()))
  };
}
function restoreOrdinaryFrontier(p,facility,current) {
  const run=seasonRunOf(p,facility), saved=p.frontierBattlePrivate?.[facility];
  if(!saved||!run||run.phase!=="battle") return null;
  if(saved.runId!==run.id||saved.wins!==run.wins) throw Error("The saved battle does not match this streak. Contact support.");
  if(current&&!current.battle.ended) throw Error("Pause your current battle before resuming another facility.");
  const b=armBattleBreakdown(Battle.fromJSON(saved.battleData),{restore:true});
  if(b.ended) throw Error("This battle has already finished.");
  const e={...saved.meta,battle:b,frontierToken:tokenForFrontier(),resumed:true};
  current?.battle.destroy();
  battles.set(p.name,e);
  return e;
}
app.post("/api/frontier/pause", (req,res)=>{
  const p=req.p,e=battles.get(p.name),facility=entryFacility(e);
  if(occupied(p.name)||!facility||e.battle.ended||req.body?.facility!==facility||req.body?.frontierToken!==e.frontierToken)
    return fail(res,409,"This battle is no longer active. Refresh before pausing.");
  try {
    if(facility==="pyramid") {if(p.tower?.pyramid?.run?.expeditionVersion===1&&req.body.expeditionVersion!==1)return fail(res,409,"Update the app to resume this expedition.");checkpointPyramidBattle(p,e);p.pyramidPrivate.paused=true;}
    else checkpointOrdinaryFrontier(p,e);
    save(p);
    e.battle.destroy();battles.delete(p.name);
    return res.json(player(p,sendDexReference(req)));
  }catch(error){return fail(res,400,error.message);}
});
// The Battle Tower: start a streak with three of your Pokémon, fight the next battle, leave, or spend Battle Points.
function openTowerBattle(p, current) {
  const run = beginTowerBattle(p, !!(current && !current.battle.ended));
  const setup = towerBattleSetup(p, run, set);
  if (!run.season?.ranked) setup.next = towerCommunityOpponent(p,run,setup.next,()=>readTowerCommunityPlayers(db,p));
  setup.opponentName = setup.next.trainer.name;
  const b = createBattle([p.name, setup.opponentName], [setup.playerTeam, setup.next.team], setup.format==="doubles");
  useBasePP(b);
  applyTowerState(b, run);
  b.rivalsAI = setup.ai | (setup.format==="doubles"?FrontierAI.DOUBLES_PARTNER:0);
  b.rivalsItems = [];
  b.rivalsItemCount = 0;
  current?.battle.destroy();
  const e = { battle: b, kind: "tower", participants: [], environment: TOWER_ENVIRONMENT, trainer: setup.next.trainer, towerBattle: setup.next.battle, settled: false, frontierToken:tokenForFrontier() };
  battles.set(p.name, e);
  checkpointOrdinaryFrontier(p,e);
  return e;
}
function towerGuard(p, res) {
  if (occupied(p.name)) return fail(res, 409, "Finish your friend battle first.");
  if (p.encounter) return fail(res, 409, "Finish your current encounter first.");
  return null;
}
// A Pyramid battle uses the ordinary engine/controller but is isolated from
// owned growth, item consumption, Frontier streaks, and event/egg progression.
function installPyramidBattle(p, b, meta, run, current) {
  b.rivalsAI=meta.ai;b.rivalsItems=[];b.rivalsItemCount=0;
  current?.battle.destroy();
  const e={battle:b,kind:"tower",facility:"pyramid",participants:[],environment:PYRAMID_ENVIRONMENT,
    trainer:meta.trainer,towerBattle:run.floor,pyramidRoom:run.room,pyramidRunId:run.id,pyramidRevision:run.revision,settled:false,frontierToken:tokenForFrontier()};
  battles.set(p.name,e);
  return e;
}
function checkpointPyramidBattle(p,e){
  const run=p.tower?.pyramid?.run;
  if(!run||run.phase!=="battle")return;
  syncPyramidConditions(run,e.battle);
  p.pyramidPrivate.battleData=JSON.parse(JSON.stringify(e.battle.toJSON()));
  e.pyramidRevision=run.revision;
}
function restorePyramidBattle(p,explicit=false){
  const run=p.tower?.pyramid?.run;
  if(run?.phase!=="battle"||(!explicit&&p.pyramidPrivate?.paused))return null;
  const current=battles.get(p.name);
  if(current?.facility==="pyramid"&&current.pyramidRunId===run.id&&current.pyramidRevision===run.revision&&!current.battle.ended)return current;
  if(current&&!current.battle.ended)throw Error("Finish your current battle before restoring the Pyramid.");
  const saved=p.pyramidPrivate;
  if(!saved?.battleData||!saved.meta)throw Error("The Pyramid battle checkpoint is unavailable. Contact support.");
  const b=armBattleBreakdown(Battle.fromJSON(saved.battleData),{restore:true});
  const restored=installPyramidBattle(p,b,saved.meta,run,current);restored.resumed=true;
  if(saved.paused){delete saved.paused;save(p);}
  return restored;
}
function pyramidResponse(p,res,req,e=null){
  return res.json({player:player(p,sendDexReference(req)),battle:e?localView(e):null});
}
app.get("/api/pyramid",(req,res)=>{try{return pyramidResponse(req.p,res,req,restorePyramidBattle(req.p,true));}catch(error){return fail(res,409,error.message);}});
app.post("/api/pyramid/loadout",(req,res)=>{
  try{savePyramidStartingLoadout(req.p,req.body||{});save(req.p);return res.json({player:player(req.p,sendDexReference(req))});}
  catch(error){return fail(res,400,error.message);}
});
app.post("/api/pyramid/start",(req,res)=>{
  const p=req.p,current=battles.get(p.name);
  if(towerGuard(p,res))return;
  if(current&&!current.battle.ended)return fail(res,409,"Finish your current battle first.");
  try{
    const now=Date.now(),body=req.body||{};
    if(!Array.isArray(body.collectionSpecies))throw Error("Update the app to choose your separate Pyramid collection.");
    // Every player's first accepted Daily Challenge shares today's seed.
    // Practice gets a fresh private seed for the whole run, so repeatedly
    // playing today does not regenerate the same map and opponents.
    const legacyDoublesDay=coopPyramid?.legacyDoublesDay(p);
    const ranked=body.rewardDraft===PYRAMID_REWARD_DRAFT_VERSION&&pyramidDailyEntry(p,now,"solo",legacyDoublesDay).eligible;
    startPyramid(p,body,ranked?pyramidDailySeed(now):randomInt(0x100000000),now,{legacyDoublesDay});
    if(current){current.battle.destroy();battles.delete(p.name);}
    save(p);pyramidResponse(p,res,req);
  }catch(error){fail(res,400,error.message);}
});
app.post("/api/pyramid/action",(req,res)=>{
  const p=req.p,body=req.body||{},current=battles.get(p.name);
  if(towerGuard(p,res))return;
  if(current&&!current.battle.ended&&!(current.facility==="pyramid"&&body.action==="abandon"))return fail(res,409,"Finish your current battle first.");
  try{
    const run=requirePyramidRun(p,body.id,body.revision,body.expeditionVersion);
    let e=null;
    if(body.action==="choose"||body.action==="ascend"){
      const setup=body.action==="ascend"?pyramidAscendToRoom(p,run,body):pyramidBattleSetup(p,run,body.nodeId,body.lead);
      if(setup){
        // The battle seed is exact and private; save the whole state before
        // a turn can be requested. Subsequent actions/requests never reroll.
        const salt=pyramidBattleSeed(p,run);
        const b=armBattleBreakdown(new Battle({formatid:"gen4customgame",seed:[salt&65535,salt>>>16,(salt^0x713a)&65535,(salt>>>16)^0x1234]}),{hpUnit:"hp",trackSuccessfulMoves:true});
        b.setPlayer("p1",{name:p.name,team:setup.playerTeam});
        b.setPlayer("p2",{name:setup.trainer.name===p.name?"CPU · "+setup.trainer.name:setup.trainer.name,team:setup.opponentTeam});
        useBasePP(b);applyPyramidConditions(b,run);
        e=installPyramidBattle(p,b,p.pyramidPrivate.meta,run,current);
        checkpointPyramidBattle(p,e);
      }
    }else pyramidAction(p,body);
    if(!e&&current?.facility==="pyramid"){current.battle.destroy();battles.delete(p.name);}
    save(p);pyramidResponse(p,res,req,e);
  }catch(error){fail(res,400,error.message);}
});
app.post("/api/tower/start", (req, res) => {
  const p = req.p;
  if (towerGuard(p, res)) return;
  const current = battles.get(p.name);
  if (current && !current.battle.ended) return fail(res, 409, "Finish your current battle first.");
  if (towerOf(p).run) return fail(res, 409, "Finish your current streak first.");
  try {
    const body=req.body||{},now=Date.now(),meta=prepareSeasonStart(p,"tower",body,now);
    const run=startTowerRun(p,body.ids,seasonSeed(meta,randomInt(0x100000000)),now,body.builds,body.format,!!meta?.ranked);
    if(meta?.ranked)run.seasonSets=towerPlayerTeam(p,run,set);
    // Do not spend the ranked entry until a validated battle actually opens.
    run.season=meta;
    const e = openTowerBattle(p, current);
    commitSeasonStart(p,run,meta);
    save(p);
    res.json({ player: player(p, sendDexReference(req)), battle: localView(e) });
  } catch (error) {
    leaveTower(p);
    fail(res, 400, error.message);
  }
});
app.post("/api/tower/next", (req, res) => {
  const p = req.p;
  if (towerGuard(p, res)) return;
  const current = battles.get(p.name);
  try {
    if (!towerOf(p).run) throw Error("Start a streak first.");
    if(current&&!current.battle.ended){
      if(entryFacility(current)==="tower")return res.json({player:player(p,sendDexReference(req)),battle:localView(current)});
      throw Error("Pause your current battle before resuming another facility.");
    }
    const e = restoreOrdinaryFrontier(p,"tower",current)||openTowerBattle(p,current);
    save(p);
    res.json({ player: player(p, sendDexReference(req)), battle: localView(e) });
  } catch (error) {
    fail(res, 400, error.message);
  }
});
app.post("/api/tower/leave", (req, res) => {
  const p = req.p;
  const current = battles.get(p.name);
  if (current?.kind === "tower" && !current.facility) {
    current.battle.destroy();
    battles.delete(p.name);
  }
  leaveTower(p);clearFrontierCheckpoint(p,"tower");
  save(p);
  res.json(player(p));
});
// The Battle Factory and Battle Hall: same battle screen as the Tower; their runs and rules are in shared/frontier-facilities.js.
function openFrontier(p, facility, current, arg) {
  const setup = openFrontierBattle(p, facility, { live: !!(current && !current.battle.ended), arg, toSet: set });
  const b = createBattle([p.name, setup.opponentName], [setup.playerTeam, setup.next.team], setup.format==="doubles");
  useBasePP(b);
  setup.init?.(b);
  b.rivalsAI = setup.ai | (setup.format==="doubles"?FrontierAI.DOUBLES_PARTNER:0);
  b.rivalsItems = [];
  b.rivalsItemCount = 0;
  current?.battle.destroy();
  const e = { battle: b, kind: "tower", facility, participants: [], environment: setup.environment, trainer: setup.next.trainer, towerBattle: setup.next.battle, settled: false, frontierToken:tokenForFrontier() };
  battles.set(p.name, e);
  checkpointOrdinaryFrontier(p,e);
  return e;
}
// One route for a Factory or Hall step. `handler` changes the run and returns what the next battle needs; routes that only set a run up open no battle.
function frontierRoute(facility, action, handler, opensBattle = true) {
  app.post(`/api/${facility}/${action}`, (req, res) => {
    const p = req.p;
    if (towerGuard(p, res)) return;
    const current = battles.get(p.name);
    if (current && !current.battle.ended) {
      if(action==="next"&&entryFacility(current)===facility)
        return res.json({player:player(p,sendDexReference(req)),battle:localView(current)});
      return fail(res,409,"Pause your current battle before entering another facility.");
    }
    try {
      if(action==="next"){
        const resumed=restoreOrdinaryFrontier(p,facility,current);
        if(resumed)return res.json({player:player(p,sendDexReference(req)),battle:localView(resumed)});
      }
      const before=seasonRunOf(p,facility), trades=before?.trades||0;
      const arg = handler(p, req.body || {}, current);
      if (!opensBattle) {
        save(p);
        return res.json({ player: player(p), battle: null });
      }
      const e = openFrontier(p, facility, current, arg);
      if(facility==="factory"&&(before?.trades||0)>trades)recordSeasonSwap(p,before);
      save(p);
      res.json({ player: player(p), battle: localView(e) });
    } catch (error) {
      fail(res, 400, error.message);
    }
  });
}
frontierRoute("factory", "start", (p,body) => { const now=Date.now(),meta=prepareSeasonStart(p,"factory",body,now);
  const run=startFactoryRun(p,seasonSeed(meta,randomInt(0x100000000)),now,body.format,!!meta?.ranked);
  commitSeasonStart(p,run,meta); }, false);
frontierRoute("factory", "pick", (p, body) => { pickFactoryTeam(p, body.indexes); return {}; });
frontierRoute("factory", "next", (p, body) => {
  if (!factoryOf(p).run) throw Error("Start a run first.");
  return { swap: body.swap && Number.isInteger(body.swap.give) ? { give: body.swap.give, take: body.swap.take } : null };
});
frontierRoute("hall", "start", (p, body) => { if (body.format && body.format !== "singles") throw Error("Battle Hall is Singles-only."); const now=Date.now(),meta=prepareSeasonStart(p,"hall",body,now);
  const run=startHallRun(p,body.ids,seasonSeed(meta,randomInt(0x100000000)),now,body.builds,!!meta?.ranked);
  if(meta?.ranked)run.seasonMon=structuredClone(seasonApplyBuild(p,p.party.find(c=>c.id===body.ids[0]),run.team[0].build));
  commitSeasonStart(p,run,meta); }, false);
frontierRoute("hall", "next", (p, body) => {
  if (!hallOf(p).run) throw Error("Start a run first.");
  return { type: String(body.type || "") };
});
for (const facility of EXPANSION_FACILITIES) {
  frontierRoute(facility, "start", (p, body) => {
    const now=Date.now(),meta=prepareSeasonStart(p,facility,body,now);
    const run=startExpansionRun(p,facility,body.ids,seasonSeed(meta,randomInt(0x100000000)),set,now,body.builds,body.format,!!meta?.ranked);
    commitSeasonStart(p,run,meta);
  }, false);
  frontierRoute(facility, "next", (_, body) => ({ lead: body.lead,leads:body.leads }));
}
frontierRoute("arcade", "stop", (p, body) => {
  stopArcadeBoard(p, body.tile, body.battle, body.runId);
}, false);
frontierRoute("castle", "service", (p, body) => {
  castleService(p, body.action, body.id, body.battle, body.runId, set);
}, false);
for (const facility of ["factory", "hall", ...EXPANSION_FACILITIES]) {
  app.post(`/api/${facility}/leave`, (req, res) => {
    const p = req.p;
    const current = battles.get(p.name);
    if (current?.kind === "tower" && current.facility === facility) {
      current.battle.destroy();
      battles.delete(p.name);
    }
    leaveFrontier(p, facility);clearFrontierCheckpoint(p,facility);
    save(p);
    res.json(player(p));
  });
}
// Tournament matches share the battle simulator, never the League/Frontier progression rules.
const tournamentBrackets = createTournamentBrackets({ load, save });
const tournamentBusy = p => lobbyBusy(p) || liveFriendRoom(p.name);
function openTournamentNpc(p, setup, info) {
  const b = createBattle([p.name, setup.trainer.name === p.name ? `CPU · ${setup.trainer.name}` : setup.trainer.name], [setup.playerTeam, setup.opponentTeam],setup.format==="doubles");
  useBasePP(b);
  b.rivalsAI = setup.ai | (setup.format==="doubles"?FrontierAI.DOUBLES_PARTNER:0);
  b.rivalsItems = [];
  b.rivalsItemCount = 0;
  battles.get(p.name)?.battle.destroy();
  const entry = { battle:b, kind:"tournament", tournament:info, participants:[], trainer:setup.trainer, towerBattle:info.match + 1, environment:TOURNAMENT_ENVIRONMENT, settled:false };
  battles.set(p.name,entry);
  save(p);
  return entry;
}
function tournamentApi(handler) {
  return (req,res) => {
    try { return res.json(handler(req.p,req.body || {},req.params)); }
    catch (error) { return fail(res,400,error.message); }
  };
}
app.post("/api/tournament/solo/start", tournamentApi((p,body) => {
  if (tournamentBusy(p)) throw Error("Finish your current battle or close the friend room first.");
  startTournament(p,body.cup,body,Date.now(),randomInt);
  save(p);
  return { player:player(p) };
}));
app.post("/api/tournament/solo/next", tournamentApi((p,body) => {
  if (tournamentBusy(p)) throw Error("Finish your current battle or close the friend room first.");
  const run = p.tournament?.run;
  if (!run) throw Error("Enter a cup first.");
  const setup = cupBattleSetup(p,run,set,body);
  run.phase = "battle";
  const lineup = snapshotLegacyTeam(setup.lineup.map(mon => ({ ...p.party.find(c => c.id === mon.id), level:50 })));
  const e = openTournamentNpc(p,setup,{ id:run.id, cup:run.cup, match:run.wins, lineup, ...(run.rules ? { rules:run.rules } : {}),...(run.format?{format:run.format}:{}) });
  return { player:player(p), battle:localView(e) };
}));
app.post("/api/tournament/solo/leave", tournamentApi(p => {
  const e = battles.get(p.name);
  if (e?.kind === "tournament" && !e.tournament.friend) {
    e.battle.destroy();
    battles.delete(p.name);
  }
  leaveSoloTournament(p);
  save(p);
  return { player:player(p) };
}));
app.get("/api/tournament/friends", tournamentApi(p => tournamentBrackets.list(p)));
for (const [action, handler] of [
  ["invite", (p,b) => tournamentBrackets.invite(p,b.friends ?? b.friend,b.format)],
  ["join", (p,b) => tournamentBrackets.join(p,b.id)],
  ["pick", (p,b) => tournamentBrackets.pick(p,b.id,b)],
  ["leave", (p,b) => {
    const result = tournamentBrackets.leave(p,b.id);
    const e = battles.get(p.name);
    if (e?.kind === "tournament" && e.tournament.friend && e.tournament.id === b.id) {
      e.battle.destroy();
      battles.delete(p.name);
    }
    return result;
  }],
  ["next", (p,b) => {
    if (tournamentBusy(p)) throw Error("Finish your current battle or close the friend room first.");
    const match = tournamentBrackets.prepareNpc(p,b.id);
    const trainer = trainerCard(match.trainerId,displayName(trainerDef(match.trainerId),p));
    const setup = tournamentBattleSetup(p,match,trainer,set);
    const e = openTournamentNpc(p,setup,{ id:match.id, friend:true, final:match.final, match:match.final ? 1 : 0, ...(match.format==="doubles"?{format:"doubles"}:{}) });
    return { player:player(p), battle:localView(e) };
  }],
  ["final", (p,b) => {
    const bracket = tournamentBrackets.final(p,b.id,(names,ready,id,final,bracketNames,format) => {
      const owners = names.map(name => load(name));
      if (owners.some(owner => !owner || tournamentBusy(owner)) || !stillFriends(bracketNames.map(name=>load(name))))
        throw Error("Both trainers need to be free to start this match.");
      const roomId = allocateRoomId();
      const teams = owners.map(owner => {
        const team = ready.get(owner.name);
        tournamentTeam(owner,team.map(mon => mon.id),Object.fromEntries(team.filter(mon => mon.build).map(mon => [mon.id,mon.build])),format==="doubles"?4:3);
        return towerPlayerTeam(owner,{ team },set);
      });
      const battle = createBattle(names,teams,format==="doubles","percent");
      useBasePP(battle);
      rooms.set(roomId,{ id:roomId, names, mode:"owned", consents:names, styles:Object.fromEntries(names.map(name => [name,format])), created:Date.now(), battle, tournamentId:id, tournamentFinal:final });
      return roomId;
    });
    return { bracket };
  }],
]) app.post(`/api/tournament/friends/${action}`,tournamentApi(handler));

const { ask: askGemini, pilot: geminiPilot } = configureGeminiBuilds(dataDir);
app.post("/api/builds/gemini", async (req, res) => {
  if (!geminiPilot.has(req.p.trainerId) || typeof req.body?.betaToken !== "string" || !ota.betaAccess(req.body.betaToken))
    return fail(res, 403, "Gemini isn’t enabled for this Beta account.");
  const result = await askGemini(req.p, req.body);
  if (result.error) return fail(res, result.status, result.error);
  return res.json(result);
});

// Competitive builds: saved item and moves for Frontier and friend battles. They never change the Pokémon itself.
for (const [path, handler] of [
  ["builds/save", (p, b) => saveBuild(p, b)],
  ["builds/plan", (p, b) => saveBuildPlan(p, { ...b, target: null })],
  ["builds/plan-update", (p, b) => {
    if (!b?.target) throw Error("Choose which saved preset to update.");
    return saveBuildPlan(p, b);
  }],
  ["builds/delete", (p, b) => deleteBuild(p, b?.id)],
  ["buildteams/save", (p, b) => saveBuildTeam(p, b)],
  ["buildteams/delete", (p, b) => deleteBuildTeam(p, b?.id)],
]) {
  app.post(`/api/${path}`, (req, res) => {
    const p = req.p;
    try {
      handler(p, req.body);
      save(p);
      res.json(player(p));
    } catch (error) {
      fail(res, 400, error.message);
    }
  });
}
// Lifetime ordinary Frontier friend leaderboard. Read only accepted friends
// and the few profile fields required for a score; never load friend saves
// via load(), which can settle unrelated gameplay or mutate progression.
const friendRankProfile=db.prepare(`SELECT name,
 json_extract(data,'$.avatar') AS avatar,
 json_extract(data,'$.tower') AS tower,
 json_extract(data,'$.frontierSeasons') AS seasons,
 json_extract(data,'$.quests.extra.life.towerWins') AS towerWins
 FROM users WHERE name=? AND json_valid(data)
 AND COALESCE(json_extract(data,'$.simulated'),0)=0
 AND json_type(data,'$.friends')='array'
 AND EXISTS(SELECT 1 FROM json_each(data,'$.friends') WHERE type='text' AND value=?)
`);
app.get("/api/frontier/friend-rankings",(req,res)=>{
  const p=req.p,board=String(req.query.board??"tower:singles");
  if(p.simulated||!towerOpen(p))return fail(res,403,"Become Kanto Champion to open Frontier Friend Rankings.");
  const parsed=parseFriendRankBoard(board);
  if(!parsed)return fail(res,400,"Unknown Frontier board.");
  const players=[{name:p.name,avatar:AVATAR_IDS.includes(p.avatar)?p.avatar:"red",tower:p.tower,frontierSeasons:p.frontierSeasons,quests:{extra:{life:{towerWins:p.quests?.extra?.life?.towerWins}}}}];
  for(const name of new Set(Array.isArray(p.friends)?p.friends:[])){
    if(typeof name!=="string"||name===p.name)continue;
    const row=friendRankProfile.get(name,p.name);
    if(!row)continue;
    try {
      players.push({name:row.name,avatar:AVATAR_IDS.includes(row.avatar)?row.avatar:"red",tower:JSON.parse(row.tower||"null"),frontierSeasons:JSON.parse(row.seasons||"null"),quests:{extra:{life:{towerWins:row.towerWins}}}});
    } catch {/* malformed historical profile is not a rank candidate */}
  }
  res.set("Cache-Control","private, no-store");
  res.json({version:FRONTIER_FRIEND_RANKINGS_VERSION,board,metric:parsed.facility.metric,friends:players.length-1,rows:frontierFriendRankRows(players,board,p.name),...(req.query.metrics==="all"?{boards:friendRankMetricBoards(players,board,p.name)}:{})});
});
// Read-only public leaderboard contains only names, avatars, rankings and scores.
app.get("/api/frontier/seasons/status",(req,res)=>res.json(seasonPortal(req.p)));
app.get("/api/frontier/seasons", (req,res)=>{
  const p=req.p,id=String(req.query.id||""),board=String(req.query.board||"featured");
  if(!seasonsEnabled()||!seasonView(p)||!seasonById(id))return fail(res,404,"Season not available.");
  if(!/^(featured|annual|pyramid|(tower|factory|castle|arcade):(singles|doubles)|hall:singles)$/.test(board))return fail(res,400,"Unknown board.");
  const players=readSeasonPlayers(),final=seasonStandings(db,players);
  const names=new Set(players.map(q=>q.name));
  const rows=(board==="annual"?annualFromFinal(final,players):(board==="pyramid"&&final[id]?(final[id].boards?.pyramid||[]):final[id]?.boards[board]||rankRows(players,id,board))).filter(r=>names.has(r.name));
  const crowns=(final[id]?.crowns||[]).filter(r=>names.has(r.name));
  const friends=new Set([p.name,...players.filter(q=>p.friends?.includes(q.name)&&q.friends?.includes(p.name)).map(q=>q.name)]);
  res.json({rows,friendRows:rows.filter(r=>friends.has(r.name)),crowns});
});
app.post("/api/frontier/seasons/claim",(req,res)=>{
 try {claimSeasonGoal(req.p,req.body?.id,req.body?.goal,req.body?.family);save(req.p);res.json(player(req.p, sendDexReference(req)));}
 catch(error){fail(res,400,error.message);}
});
app.post("/api/frontier/seasons/ribbon",(req,res)=>{
 try {claimSeasonRibbon(req.p,req.body?.id,req.body?.pokemonId);save(req.p);res.json(player(req.p));}
 catch(error){fail(res,400,error.message);}
});
app.post("/api/frontier/seasons/seen",(req,res)=>{
 if(acknowledgeSeasonAnnouncement(req.p,req.body?.key))save(req.p);
 res.json(player(req.p, sendDexReference(req)));
});
app.post("/api/frontier/goals/claim", (req, res) => {
  const p = req.p;
  try {
    const bp = claimFrontierGoals(p, req.body?.ids);
    save(p);
    res.json({ player: player(p, sendDexReference(req)), bp });
  } catch (error) {
    fail(res, 400, error.message);
  }
});
app.post("/api/tower/buy", (req, res) => {
  const p = req.p;
  try {
    buyTowerItem(p, req.body?.id, Number(req.body?.quantity) || 1);
    save(p);
    res.json(player(p, sendDexReference(req)));
  } catch (error) {
    fail(res, 400, error.message);
  }
});
function validChoice(choice, doubles = false) {
  return validBattleChoice(choice, doubles);
}
app.post("/api/move", (req, res) => {
  const p = req.p,
    e = battles.get(p.name),
    choice = req.body.choice;
  if (!e || e.battle.ended) return fail(res, 400, "Start a battle first.");
  if(req.body.frontierToken!==undefined&&req.body.frontierToken!==e.frontierToken)
    return fail(res,409,"That Frontier battle is no longer active. Refresh before playing.");
  if(e.facility==="pyramid"){
    const run=p.tower?.pyramid?.run;
    if(run?.expeditionVersion===1&&req.body.expeditionVersion!==1)return fail(res,409,"Update the app to resume this expedition.");
    if(!run||run.id!==e.pyramidRunId||run.revision!==req.body.pyramidRevision||run.revision!==e.pyramidRevision)
      return fail(res,409,"This Pyramid turn was already played. Refresh the battle.");
    if(!validChoice(choice,false))return fail(res,400,"Choose an available move or switch.");
    if(!chooseWithItems(e.battle,"p1",choice,[]))return fail(res,400,rejectBattleChoice(e.battle,"p1",choice));
    advanceAI(e.battle);run.revision++;e.pyramidRevision=run.revision;
    if(e.battle.ended){settlePyramidBattle(p,e);e.pyramidRevision=run.revision;}
    else checkpointPyramidBattle(p,e);
    save(p);
    const knownRevision=!e.battle.ended&&typeof req.query.collectionRevision==="string"&&/^[a-f0-9]{64}$/.test(req.query.collectionRevision)?req.query.collectionRevision:null;
    return res.json({battle:localView(e),player:player(p,sendDexReference(req),knownRevision)});
  }
  const doubles = e.battle.gameType === "doubles";
  if (!validChoice(choice, doubles)) return fail(res, 400, battleChoiceError(e.battle, "p1", choice, ""));
  // In a double battle a Pokémon's turn can be spent on a Bag item ("item <id> <Pokémon id>").
  const { engine, items } = doubles ? splitItemChoice(choice) : { engine: choice, items: [] };
  let commitItems;
  try {
    commitItems = prepareDoublesItems(p, e.battle, "p1", items);
  } catch (error) {
    return fail(res, 400, error.message);
  }
  if (!chooseWithItems(e.battle, "p1", engine, items)) return fail(res, 400, rejectBattleChoice(e.battle, "p1", choice));
  commitItems();
  markHuntRewardEncounter(p, e.kind, req.body?.huntRewards);
  rememberParticipant(e);
  advanceAI(e.battle);
  rememberParticipant(e);
  syncConditionFromBattle(p, e);
  settleWildResult(p, e, randomInt);
  settleTrainerResult(p, e, randomInt);
  const frontierFacility=e.facility||"tower", seasonRun=seasonRunOf(p,frontierFacility), settledAt=Date.now();
  if(settleFrontierResult(p,e,settledAt))recordSeasonWin(p,frontierFacility,seasonRun,e.result?.tower,settledAt,e.participants);
  if (e.tournament?.friend) tournamentBrackets.settleNpc(p,e);
  else settleSoloTournament(p,e);
  if(entryFacility(e))checkpointOrdinaryFrontier(p,e);
  save(p);
  const battle=localView(e);
  const knownRevision=e.kind==="tower"&&!e.facility&&!e.battle.ended&&typeof req.query.collectionRevision==="string"&&/^[a-f0-9]{64}$/.test(req.query.collectionRevision)?req.query.collectionRevision:null;
  res.json({battle, player:player(p,sendDexReference(req),knownRevision)});
});
app.post("/api/catch", (req, res) => {
  const p = req.p,
    e = battles.get(p.name);
  if (!p.encounter || !e || e.kind !== "wild" || e.battle.ended)
    return fail(res, 400, "There is no wild encounter to catch.");
  if (e.battle.p1.activeRequest?.forceSwitch)
    return fail(res, 409, "Switch to a healthy Pokémon first.");
  if (req.body.ball === "ultra" && !p.simulated && !projectReady(p, "ultra"))
    return fail(res, 400, "Unlock Ultra Balls at Oak’s lab first.");
  const ballId = isBallId(req.body.ball) ? req.body.ball : "basic";
  if (ballCount(p, ballId) < 1) return fail(res, 400, "You have no balls of that type.");
  spendBall(p, ballId);
  if (!p.encounter.regionalActivity) markHuntRewardEncounter(p, e.kind, req.body?.huntRewards);
  const wild = e.battle.p2.active[0];
  const mult = ballMultiplier(ballId, {
    species: p.encounter.species,
    level: p.encounter.level,
    leadLevel: e.battle.p1.active[0]?.level,
    leadSpecies: e.battle.p1.active[0]?.species?.name,
    leadGender: e.battle.p1.active[0]?.gender,
    wildGender: wild?.gender,
    method: p.encounter.method,
    turns: Math.max(0, e.battle.turn - 1),
    caughtBefore: caughtSpeciesBefore(p, p.encounter.species),
    dark: isDarkFor(p, p.encounter),
  });
  const chance = catchChance(p.encounter.species, wild, ballId, p.encounter.shiny, mult);
  const caught = randomInt(100000) / 100000 < chance;
  let message,
    caughtPokemon = null, eventRewards = [];
  if (caught) {
    syncConditionFromBattle(p, e);
    const c = p.encounter;
    c.ball = ballId;
    if (ballId === "friendball") c.friendship = 200;
    if (ballId === "healball") delete c.cond; // a Heal Ball catch is fully restored
    caughtPokemon = { ...details(c), hp: wild.hp, maxhp: wild.maxhp };
    rememberParticipant(e);
    const banked = !!c.bankHuntRewards;
    const reward = withHuntRewards(p, () => {
      awardExpeditionBonus(p, randomInt);
      const reward = applyCatchRewards(p, c, e.participants || [], e.battle);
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
    if (req.get("X-Rivals-Living-World") === "1") eventRewards = grantLivingWorldCatch(p, c);
    delete c.livingWorldWild;
    delete c.livingWorldFeatured;
    p.party.push(c);
    if (p.teamIds.length < 6) p.teamIds.push(c.id);
    message = banked ? `Caught ${c.species}! Rewards are saved for the end of your hunt.` : catchMessage(c.species, reward);
    message += livingWorldCatchMessage(eventRewards) + bugContestMessage(awardBugContest(p, c, wild));
    delete c.regionalActivity;
    delete caughtPokemon.regionalActivity;
    p.encounter = null;
    e.battle.destroy();
    battles.delete(p.name);
  } else {
    message = "It broke free. You can try another ball, fight or leave.";
    rememberParticipant(e);
    spendCatchTurn(e);
    rememberParticipant(e);
    syncConditionFromBattle(p, e);
    settleWildResult(p, e, randomInt);
  }
  save(p);
  res.json({
    player: player(p, sendDexReference(req)),
    battle: caught ? null : localView(e),
    caught: caughtPokemon,
    ...(eventRewards.length ? { eventRewards } : {}),
    message,
  });
});
app.post("/api/hunt/finish", (req, res) => {
  const p = req.p;
  if (p.encounter) return fail(res, 409, "Finish your current encounter first.");
  if (creditHuntBank(p, req.body?.id, { moneyCap: HUNT_MONEY_CAP, stackMax: HUNT_STACK_MAX, addTrainerXP: addHuntTrainerXP })) save(p);
  res.json(player(p, sendDexReference(req)));
});
app.post("/api/flee", (req, res) => {
  const p = req.p;
  const tournamentEntry = battles.get(p.name);
  if(tournamentEntry?.facility==="pyramid"&&p.tower?.pyramid?.run?.expeditionVersion===1&&req.body?.expeditionVersion!==1)return fail(res,409,"Update the app to resume this expedition.");
  if(req.body?.frontierToken!==undefined&&req.body.frontierToken!==tournamentEntry?.frontierToken)
    return fail(res,409,"That Frontier battle is no longer active.");
  if (tournamentEntry?.kind === "tournament" && !tournamentEntry.battle.ended) {
    if (tournamentEntry.tournament.friend) tournamentBrackets.abandonNpc(p,tournamentEntry);
    else leaveSoloTournament(p);
  }
  forfeitTrainer(p, battles.get(p.name));
  if (battles.get(p.name)?.facility === "pyramid" && !battles.get(p.name)?.battle.ended) abandonPyramid(p);
  else if (battles.get(p.name)?.kind === "tower" && battles.get(p.name)?.facility !== "pyramid") {leaveFrontier(p, battles.get(p.name).facility);clearFrontierCheckpoint(p,entryFacility(tournamentEntry));} // leaving a Frontier battle ends the streak
  if (p.encounter) {
    if (p.encounter.regionalActivity) finishRegionalActivity(p, p.encounter.regionalActivity, "ended");
    else breakChain(p);
    if (req.body?.stopTracking === true && p.huntTarget) trackSpecies(p, null);
  }
  if (p.huntRewardBank) p.huntRewardBank.ready = true;
  p.encounter = null;
  battles.get(p.name)?.battle.destroy();
  battles.delete(p.name);
  save(p);
  res.json(player(p, sendDexReference(req)));
});
// ---- Three-way battles (1v1v1) ---------------------------------------------------------------------------------------------------
// A three-way room has one to three people and the rest of the three seats are trainer AIs ("AI-filled"): a room with no
// friends in it starts at once. `names` are the people (the host first), `aiNames` the AI trainers, `invites` the friends who
// were asked and have not joined, and `humans` how many people the battle waits for. Choices are hidden until everyone has
// chosen; the engine and rules are in shared/ffa.js.
const FFA_AI = [
  { name: "Maya", species: ["Squirtle", "Pikachu", "Bulbasaur"] },
  { name: "Ethan", species: ["Charmander", "Pidgey", "Rattata"] },
  { name: "Rival Test", species: ["Abra", "Geodude", "Pikachu"] },
];
// Triples (1v1v1) and Quads (2v2 multi) share these rooms; `r.quads` picks the engine in shared/quads.js instead of shared/ffa.js.
const FFA_ENGINE = { seats: FFA_SEATS, snapshot: ffaSnapshot, forfeit: forfeitFfa, play: playFfaTurn, ai: advanceFfaAI, expire: expireFfaTurn, placements: ffaPlacements, state: (b) => b.rivalsFfa };
const QUADS_ENGINE = { seats: QUADS_SEATS, snapshot: quadsSnapshot, forfeit: forfeitQuads, play: playQuadsTurn, ai: advanceQuadsAI, expire: expireQuadsTurn, placements: quadsPlacements, state: (b) => b.rivalsQuads };
const ffaEngine = (r) => (r.quads ? QUADS_ENGINE : FFA_ENGINE);
const ffaSide = (r, name) => ffaEngine(r).seats[(r.seats || []).indexOf(name)];
function syncFfaSketches(r) {
  for (const name of r.names.filter(n => !r.aiNames?.includes(n))) {
    const owner = load(name);
    if (syncSketchedMoves(owner, r.battle?.[ffaSide(r, name)])) save(owner);
  }
}
// The intro is only shown at the start. Keep this strictly to identity and
// cosmetic IDs already shown on a friend's public Trainer ID, even when two
// players are seated together by their mutual friend and aren't friends yet.
const friendIntroCards = new WeakMap();
const introPlayerData = db.prepare("SELECT data FROM users WHERE name=?");
const introAvatarByAI = { Maya: "may", Ethan: "ethan", "Rival Test": "red" };
function withFriendIntro(view, room, viewer) {
  if (!view || view.ended || view.turn !== 1 || !room.names.includes(viewer)) return view;
  let introTrainers = friendIntroCards.get(room.battle);
  if (!introTrainers) {
    introTrainers = (room.ffa ? room.seats : room.names).map((name) => {
      const fallback = { name, avatar: "red", look: { style: "classic", background: "none" } };
      if (room.aiNames?.includes(name)) return { ...fallback, avatar: introAvatarByAI[name] || "red" };
      try {
        const p = JSON.parse(introPlayerData.get(name)?.data || "{}");
        const { style, background } = equippedCosmetics(p);
        return {
          name,
          avatar: AVATAR_IDS.includes(p.avatar) ? p.avatar : fallback.avatar,
          look: {
            style: COSMETICS.styles.some((c) => c.id === style) ? style : fallback.look.style,
            background: COSMETICS.backgrounds.some((c) => c.id === background) ? background : fallback.look.background,
          },
        };
      } catch {
        return fallback;
      }
    });
    friendIntroCards.set(room.battle, introTrainers);
  }
  return { ...view, introTrainers };
}

function ffaRoomData(r, name) {
  const side = ffaSide(r, name);
  return {
    id: r.id,
    ...(r.lobby ? { lobbyFormat: r.lobby.format } : {}),
    ...roomRivalryResult(r),
    mode: r.mode,
    ffa: true,
    host: r.names[0],
    guest: null,
    invited: null,
    style: r.quads ? "quads" : "ffa",
    ...(r.quads ? { quads: true, slots: r.slots } : {}),
    styles: r.styles || {},
    names: r.names,
    aiNames: r.aiNames,
    invites: r.invites || [],
    humans: r.humans,
    consent: r.consents,
    started: !!r.battle,
    battle: r.battle && side ? { ...withFriendIntro(ffaEngine(r).snapshot(r.battle, side), r, name), choiceVersion: friendChoiceVersion(r.battle, side), ...(r.battle.ended ? { breakdown:r.breakdown } : {}) } : null,
    // When the turn timer runs out (rooms with two or more people only), as a time in ms.
    deadline: ffaTimed(r) ? r.deadline ?? null : null,
  };
}
// Turn timer: in a room with two or more people nobody waits forever. Two minutes after a turn (or a replacement round) opens,
// whoever has not chosen gets a trainer AI's choice; two timeouts in a row forfeit that seat (`expireFfaTurn`).
const FFA_TURN_MS = Number(process.env.RIVALS_FFA_TURN_MS) || 120000;
const ffaTimed = (r) => !!r.battle && !r.battle.ended && r.names.length >= 2;
function ffaTimerTick(now = Date.now()) {
  for (const r of rooms.values()) {
    if (!r.ffa || !ffaTimed(r)) continue;
    const eng = ffaEngine(r);
    const round = eng.state(r.battle).commits ?? 0;
    if (r.deadlineRound !== round) {
      r.deadlineRound = round;
      r.deadline = now + FFA_TURN_MS;
      continue;
    }
    if (now < r.deadline) continue;
    for (const out of eng.expire(r.battle)) if (out.forfeited) (r.left ??= []).push(r.seats[eng.seats.indexOf(out.side)]);
    eng.play(r.battle);
    syncFfaSketches(r);
    settle(r);
    r.deadlineRound = null;
  }
}
setInterval(ffaTimerTick, Math.min(5000, Math.max(100, FFA_TURN_MS / 4))).unref();
function startFfa(r) {
  if (r.names.some((n) => occupied(n) || load(n).encounter || load(n).gymRun?.active || (battles.get(n) && !battles.get(n).battle.ended)))
    throw Error("A player is already battling. Finish that battle first.");
  const teamOf = (n) => {
    if (r.mode === "rental") return ["Bulbasaur", "Charmander", "Squirtle"].map((species) => set({ species, level: 50 }, true));
    let chosen;
    try { chosen = roomBattleSets(r, load(n), r.picks?.[n], r.builds?.[n]); }
    catch (error) {
      delete r.picks?.[n]; delete r.builds?.[n];
      r.consents = r.consents.filter(c => c !== n);
      throw Error(`${n} needs to choose their team again. ${error.message}`);
    }
    if (chosen.length !== FFA_TEAM_SIZE) {
      delete r.picks?.[n];
      throw Error(`${n} needs to pick ${FFA_TEAM_SIZE} Pokémon again.`);
    }
    return chosen;
  };
  const ai = FFA_AI.filter((a) => !r.names.includes(a.name)).slice(0, r.aiNames.length);
  r.aiNames = ai.map((a) => a.name);
  if (r.quads) {
    // Seats: p1 host, p2 first foe, p3 partner, p4 second foe (p1 and p3 are a team). A slot with no person is a trainer AI.
    let next = 0;
    r.seats = r.slots.map((slot) => (slot === "ai" ? ai[next++].name : slot));
    const trainers = r.seats.map((name) => {
      const a = ai.find((x) => x.name === name);
      return a
        ? { name, ai: SIMULATED_FRIEND_AI, team: a.species.map((species) => friendBattleSet(set({ species, level: 50 }, true))) }
        : { name, team: teamOf(name).map(friendBattleSet) };
    });
    captureTowerLineups(r,trainers.map(t=>t.name),trainers.map(t=>t.team),load);
    r.battle = createQuadsBattle(trainers);
    advanceQuadsAI(r.battle);
    return;
  }
  r.seats = [...r.names, ...r.aiNames];
  const trainers = [
    ...r.names.map((n) => ({ name: n, team: teamOf(n).map(friendBattleSet) })),
    ...ai.map((a) => ({ name: a.name, ai: SIMULATED_FRIEND_AI, team: a.species.map((species) => friendBattleSet(set({ species, level: 50 }, true))) })),
  ];
  captureTowerLineups(r,trainers.map(t=>t.name),trainers.map(t=>t.team),load);
  r.battle = createFfaBattle(trainers);
  advanceFfaAI(r.battle);
}
const tryStartFfa = (r) => {
  if (!r.battle && r.names.length === r.humans && r.names.every((n) => r.consents.includes(n))) {
    startFfa(r);
    if (r.humans > 1) for (const name of r.names) push.notify(name, { title: "Battle starting", body: r.quads ? "Everyone is in. Your Quads battle is starting!" : "Everyone is in. Your three-way battle is starting!", screen: "friends" });
  }
};
// Opens a three-way room. opponents: two entries, each a friend's name or "ai".
app.post("/api/ffa", (req, res) => openFfa(req, res, false));
// Opens a Quads room. opponents: three entries in the order partner, foe, foe: each a friend's name or "ai".
app.post("/api/quads", (req, res) => openFfa(req, res, true));
function openFfa(req, res, quads) {
  const p = req.p;
  const asked = Array.isArray(req.body?.opponents) ? req.body.opponents.map((x) => String(x)) : quads ? ["ai", "ai", "ai"] : ["ai", "ai"];
  if (asked.length !== (quads ? 3 : 2)) return fail(res, 400, quads ? "Choose your partner and two opponents: friends or trainer AIs." : "Choose two opponents: friends or trainer AIs.");
  const friends = asked.filter((x) => x !== "ai");
  if (new Set(friends).size !== friends.length || friends.includes(p.name)) return fail(res, 400, quads ? "Choose different friends for each seat." : "Choose two different opponents.");
  if (!friends.every((n) => p.friends.includes(n))) return fail(res, 403, "You can only battle your friends.");
  if ((activeBattle(p.name) && !activeBattle(p.name).ended) || p.encounter) return fail(res, 409, "Finish your current battle first.");
  if ([...rooms.values()].some((r) => r.names.includes(p.name) && !r.battle)) return fail(res, 409, "Use or close your existing battle first.");
  const mode = req.body?.mode ?? "owned";
  if (!["owned", "rental"].includes(mode)) return fail(res, 400, "Choose owned or rental mode.");
  let picks = null, builds = {};
  try {
    picks = mode === "owned" ? pickTeam(p, req.body?.team, "ffa", req.body?.source) : null;
    builds = picks ? pickFriendBuilds(p, picks, req.body?.builds) : {};
  } catch (error) {
    return fail(res, 400, error.message);
  }
  const id = randomBytes(4).toString("hex").toUpperCase();
  const r = { id, ffa: true, ...(quads ? { quads: true, slots: [p.name, asked[1], asked[0], asked[2]] } : {}), mode, names: [p.name], aiNames: asked.filter((x) => x === "ai"), invites: friends, humans: 1 + friends.length, consents: [p.name], created: Date.now(), picks: picks ? { [p.name]: picks } : {}, builds: { [p.name]: builds }, styles: { [p.name]: "ffa" } };
  r.aiNames = r.aiNames.map(() => "AI");
  try {
    tryStartFfa(r);
  } catch (error) {
    return fail(res, 409, error.message);
  }
  rooms.set(id, r);
  for (const friend of friends)
    push.notify(friend, { title: "Battle request", body: `${p.name} wants to battle you in a ${quads ? (asked[0] === friend ? "Quads team" : "Quads") : "triples"} ${mode === "rental" ? "rental" : "friendly"} battle!`, screen: "friends", battleRoomId: id });
  res.json(roomData(r, p.name));
}
function joinFfa(req, res, r) {
  const p = req.p;
  if (!r.invites?.includes(p.name)) return fail(res, 403, "That battle is for someone else.");
  if (r.names.length >= r.humans) return fail(res, 409, "That battle is full.");
  if ([...rooms.values()].some((x) => x !== r && x.names.includes(p.name) && (!x.battle || !x.battle.ended)))
    return fail(res, 409, "Close your other battle before joining this one.");
  if ((activeBattle(p.name) && !activeBattle(p.name).ended) || p.encounter) return fail(res, 409, "Finish your current battle first.");
  r.names.push(p.name);
  r.invites = r.invites.filter((n) => n !== p.name);
  res.json(roomData(r, p.name));
}
function acceptFfa(req, res, r) {
  const name = req.p.name;
  if (r.mode === "owned" && (req.body?.team !== undefined || !r.picks?.[name])) {
    try {
      const team = pickTeam(req.p, req.body?.team, "ffa", req.body?.source);
      const builds = pickFriendBuilds(req.p, team, req.body?.builds);
      (r.picks ??= {})[name] = team;
      (r.builds ??= {})[name] = builds;
    } catch (error) {
      return fail(res, 400, error.message);
    }
  }
  if (!r.consents.includes(name)) r.consents.push(name);
  try {
    tryStartFfa(r);
  } catch (error) {
    r.consents = r.consents.filter((n) => n !== name);
    return fail(res, 409, error.message);
  }
  res.json(roomData(r, name));
}
// An invited friend says no: their seat is played by a trainer AI instead, so the others are not left waiting.
function declineFfa(req, res, r) {
  r.invites = r.invites.filter((n) => n !== req.p.name);
  r.humans--;
  r.aiNames.push("AI");
  if (r.quads) r.slots = r.slots.map((n) => (n === req.p.name ? "ai" : n));
  try {
    tryStartFfa(r);
  } catch {
    /* the host is busy: the room stays open until they finish */
  }
  res.sendStatus(204);
}
function moveFfa(req, res, r) {
  const name = req.p.name, side = ffaSide(r, name), b = r.battle;
  if (!side) return fail(res, 404, "Battle not found.");
  if (staleFriendChoice(b, side, req.body.choiceVersion)) return fail(res, 409, "The battlefield changed. Choose your action again.");
  if (b[side].pokemonLeft === 0) return fail(res, 409, "You are out of this battle.");
  const eng = ffaEngine(r);
  if (b[side].choice?.actions?.length) return fail(res, 409, "Your choice is locked. Waiting for the other trainers.");
  if (!validBattleChoice(req.body.choice, false)) return fail(res, 400, battleChoiceError(b, side, req.body.choice, ""));
  if (!b[side].choose(req.body.choice)) return fail(res, 400, rejectBattleChoice(b, side, req.body.choice));
  eng.play(b);
  syncFfaSketches(r);
  settle(r);
  res.json(roomData(r, name));
}
// Leaving ends that trainer's part in a battle (the others play on; AIs finish it if no person is left).
function leaveFfa(r, name) {
  if (!r.battle || r.battle.ended) return;
  const side = ffaSide(r, name);
  if (!side) return;
  (r.left ??= []).push(name);
  const eng = ffaEngine(r);
  eng.forfeit(r.battle, side);
  eng.play(r.battle);
  syncFfaSketches(r);
  settle(r);
}
function settleFfa(r) {
  const rank = ffaEngine(r).placements(r.battle);
  const place = Object.fromEntries(rank.map((x) => [x.name, x.place]));
  const drawn = new Set(rank.map(entry => entry.place)).size === 1;
  for (const name of r.names) {
    const p = load(name);
    if (p.rewards.includes(r.id)) continue;
    // A friend record against every other person in the battle: ahead of them is a win, behind them a loss.
    // In Quads only the opposing team counts: a partner is not a rival.
    const mine = r.quads ? r.seats.indexOf(name) : -1;
    const opponents = r.names.filter((n) => n !== name && (!r.quads || r.seats.indexOf(n) % 2 !== mine % 2));
    recordTowerSeen(p,r,opponents);
    const versus = Object.fromEntries(opponents.map(n => [n, place[name] === place[n] ? "draw" : place[name] < place[n] ? "win" : "loss"]));
    recordBattleStat(p, "games", { id: r.id, format: r.quads ? "quads" : "ffa", opponents, versus,
      outcome: drawn ? "draw" : place[name] === 1 ? "win" : "loss", at: r.endedAt });
    for (const other of opponents) {
      if (versus[other] === "draw") continue;
      p.friendRecords ??= {};
      const rec = friendRecord(p, other);
      const won = place[name] < place[other];
      if (won) rec.wins++;
      else rec.losses++;
      rec.last = Date.now();
      recordFriendActivity(p, { kind: "battle", friend: other, won });
    }
    bumpResearch(p, "friendBattles");
    // Friend battles are just for fun: no tickets, EXP or items.
    p.rewards = [...p.rewards, r.id].slice(-100);
    save(p);
  }
}
function roomData(r, name) {
  if (r.ffa) return ffaRoomData(r, name);
  const side = r.names[0] === name ? "p1" : "p2";
  return {
    id: r.id,
    ...(r.lobby ? { lobbyFormat: r.lobby.format } : {}),
    ...roomRivalryResult(r),
    mode: r.mode,
    host: r.names[0],
    guest: r.names[1] || null,
    invited: r.invited || null,
    style: r.styles?.[r.names[0]] ?? "singles",
    styles: r.styles || {},
    consent: r.consents,
    started: !!r.battle,
    battle: r.battle ? { ...withFriendIntro(snapshot(r.battle, side), r, name), recap: friendTurnRecap(r.battle, ["p1", "p2"]), choiceVersion: friendChoiceVersion(r.battle, side), ...(r.battle.ended ? { breakdown:r.breakdown } : {}), ...(r.tournamentId ? { tournament: { friend:true, final:r.tournamentFinal,
      ...(r.battle.ended ? { result:{ won:r.battle.winner === name, draw:!r.battle.winner, clear:r.tournamentFinal && r.battle.winner === name } } : {}) }, tower:{ facility:"world-tournament", battle:r.tournamentFinal ? 2 : 1 } } : {}) } : null,
  };
}
function friendRecord(p, name) {
  if (!Object.hasOwn(p.friendRecords, name))
    Object.defineProperty(p.friendRecords, name, { value: { wins: 0, losses: 0 }, enumerable: true, configurable: true, writable: true });
  return p.friendRecords[name];
}
function settle(r) {
  if (!r.battle?.ended || r.settled) return;
  r.settled = true;
  r.endedAt = Date.now();
  const winner = r.names.includes(r.battle.winner) ? r.battle.winner : null;
  r.resultWinner = winner;
  r.breakdown = battleBreakdown(r.battle);
  if (r.series && r.breakdown) {
    r.series.breakdowns = [...(r.series.breakdowns || []), { id:r.id, game:r.series.game, breakdown:r.breakdown }].slice(-12);
  }
  if (r.tournamentId) {
    tournamentBrackets.settleFinal(r.tournamentId,r.id,winner);
    return;
  }
  if (r.series && winner) {
    const wins = ++r.series.wins[winner];
    if (wins === 2) {
      r.series.complete = true;
      r.series.winner = winner;
    }
  }
  // Whoever is not in the app (a turn timer can end a battle too) hears how it went. An open app shows it itself.
  for (const name of r.names.filter((n) => !r.aiNames?.includes(n))) {
    const others = r.names.filter((n) => n !== name).join(" and ") || "your friend";
    const won = r.battle.winner === name;
    push.notify(name, {
      title: "Battle over",
      body: r.ffa ? `Your ${r.quads ? "Quads" : "three-way"} battle is over. Open Battles to see how it went.` : !r.battle.winner ? `Your battle with ${others} ended in a draw.` : won ? `You beat ${others}!` : `${r.battle.winner} won your battle.`,
      screen: "friends",
    });
  }
  if (r.ffa) return settleFfa(r);
  for (const name of r.names) {
    const p = load(name);
    if (p.rewards.includes(r.id)) continue;
    // Win/loss record against this opponent (a forfeit counts as a loss for the one who left).
    const opponent = r.names.find((n) => n !== name);
    if (opponent) {
      recordTowerSeen(p,r,[opponent]);
      const roomFormat = r.lobby?.format ?? r.styles?.[r.names[0]];
      const format = isFullTeamFriendFormat(roomFormat) ? roomFormat : isDoublesFriendFormat(roomFormat) ? "doubles" : "singles";
      const outcome = winner === null ? "draw" : winner === name ? "win" : "loss";
      recordBattleStat(p, "games", { id: r.id, format, opponents: [opponent], versus: { [opponent]: outcome }, outcome, at: r.endedAt });
      if (r.series?.complete) {
        const outcome = r.series.winner === name ? "win" : "loss";
        recordBattleStat(p, "series", { id: r.series.id, format, opponents: [opponent], versus: { [opponent]: outcome }, outcome, at: r.endedAt });
      }
    }
    if (opponent && winner) {
      p.friendRecords ??= {};
      const rec = friendRecord(p, opponent);
      if (r.battle.winner === name) rec.wins++;
      else rec.losses++;
      rec.last = Date.now();
      recordFriendActivity(p, { kind: "battle", friend: opponent, won: r.battle.winner === name });
      bumpResearch(p, "friendBattles");
    }
    if (r.forfeited === name) {
      p.rewards = [...p.rewards, r.id].slice(-100);
      save(p);
      continue;
    }
    // Friend battles are just for fun: no tickets, EXP or items. Only the win/loss record above changes.
    p.rewards = [...p.rewards, r.id].slice(-100);
    save(p);
  }
}
app.get("/api/rooms", (req, res) => {
  pruneBattleLobbies();
  res.json([
    ...[...rooms.values()]
      .filter(
        (r) =>
          r.names.includes(req.p.name) ||
          // a friend's challenge that is waiting for this trainer
          (r.invited === req.p.name && r.names.length === 1 && !r.battle) ||
          (r.ffa && !r.battle && r.invites?.includes(req.p.name)),
      )
      .map((r) => roomData(r, req.p.name)),
    ...cancelledFor(req.p.name),
  ]);
});
// A battle the host cancelled leaves a short note for the other trainers (in memory, like the rooms): the app shows it once
// and then clears it with leave or decline. Nothing else of the room survives, and no record, EXP or item is awarded.
const cancelledRooms = new Map();
const CANCEL_NOTE_MS = 60 * 60 * 1000;
function cancelledFor(name) {
  const now = Date.now();
  for (const [id, c] of cancelledRooms) if (now - c.at > CANCEL_NOTE_MS || !c.recipients.size) cancelledRooms.delete(id);
  return [...cancelledRooms.values()]
    .filter((c) => c.recipients.has(name))
    .map((c) => ({ id: c.id, mode: c.mode, ffa: !!c.ffa, host: c.host, guest: null, invited: null, style: c.style, styles: {}, names: [], invites: [], consent: [], humans: 0, started: false, battle: null, cancelled: true, cancelledBy: c.host, cancelledMidBattle: c.started }));
}
// The trainer who started a battle cancels it for everyone, before a winner is decided. Guests can only leave.
function cancelRoom(r, name) {
  const recipients = new Set([...r.names, ...(r.invites || []), ...(r.invited ? [r.invited] : []), ...(r.lobby?.reserved || []).filter(n => n && n !== "ai"), ...Object.values(r.lobby?.openInvites || {})].filter((n) => n !== name && !r.aiNames?.includes(n)));
  cancelledRooms.set(r.id, { id: r.id, host: name, mode: r.mode, ffa: r.ffa, style: r.ffa ? (r.quads ? "quads" : "ffa") : r.styles?.[name] ?? "singles", started: !!r.battle, recipients, at: Date.now() });
  rooms.delete(r.id);
  for (const other of recipients)
    push.notify(other, { title: "Battle cancelled", body: `${name} cancelled the battle.`, screen: "friends" });
}
app.post("/api/rooms/:id/cancel", (req, res) => {
  const r = rooms.get(req.params.id), name = req.p.name;
  if (!r || !r.names.includes(name)) return fail(res, 404, "Battle not found.");
  if (r.names[0] !== name) return fail(res, 403, "Only the trainer who started this battle can cancel it. You can leave instead.");
  if (r.battle?.ended) return fail(res, 409, "That battle is already over.");
  if (r.tournamentId) {
    r.forfeited = name;
    r.battle.win(r.names[0] === name ? "p2" : "p1");
    settle(r);
  } else cancelRoom(r, name);
  res.json({ ok: true });
});
// Friends-only lobbies. A lobby becomes an ordinary friend battle once its
// last seat is filled and everyone has chosen a valid team and readied up.
const LOBBY_IDLE_MS = 30 * 60 * 1000;
const REMATCH_WINDOW_MS = LOBBY_IDLE_MS;
const seriesView = ({ bestOf, game, wins, complete, winner }) => ({ bestOf, game, wins, complete, winner });
function initialSeries(id, names) {
  return { id, bestOf: 3, game: 1, wins: Object.fromEntries(names.map(name => [name, 0])), complete: false, winner: null };
}
const rematchEligible = r => r.lobby?.previews && r.battle?.ended && r.settled &&
  !r.aiNames?.length && r.names.length === r.lobby.seats.length &&
  Date.now() - r.endedAt < REMATCH_WINDOW_MS;
function roomRivalryResult(r) {
  const nextId = r.rematch?.nextRoomId;
  const closed = nextId && rooms.get(nextId)?.lobby?.previousRoomId !== r.id;
  return {
    ...(r.series ? { series: seriesView(r.series) } : {}),
    ...(r.battle?.ended && r.series?.breakdowns?.length ? { breakdowns:r.series.breakdowns } : {}),
    ...(rematchEligible(r) ? { rematch: closed ? { accepted: [], nextRoomId: null, closed: true }
      : { accepted: r.rematch?.accepted || [], nextRoomId: nextId || null } } : {}),
  };
}
function allocateRoomId() {
  let id;
  do { id = randomBytes(4).toString("hex").toUpperCase(); } while (rooms.has(id) || cancelledRooms.has(id));
  return id;
}
function stillFriends(owners) {
  const [host, ...guests] = owners;
  return host && guests.every(p => p && host.friends.includes(p.name) && p.friends.includes(host.name));
}
// Only the server creates the private, immutable battle copy at preview submit.
function lockRoomPreview(p, ids, format, submittedBuilds) {
  const roster = checkRoomPreview(p, ids, format);
  const choices = pickBuilds(p, ids, submittedBuilds);
  assertFriendItems(friendChosenItems(p, ids, choices), FRIEND_TEAM_SIZE[format].min);
  const pool = friendPool(p, "collection");
  return roster.map(entry => {
    const choice = choices[entry.id] ?? null;
    const buildId = typeof choice === "object" ? choice?.buildId || null : choice;
    const build = buildId ? p.builds?.find(b => b.id === buildId && b.pokemonId === entry.id) : null;
    const mon = applyBuild(p, pool.find(c => c.id === entry.id), choice);
    if (!ownedMoves(mon).length) throw Error("Choose at least one move for every Pokémon in your preview roster.");
    return { ...entry, choice: structuredClone(choice), buildId, buildName: build?.name || "Base",
      item: mon.heldItem || null, battleSet: friendBattleSet(set(mon)) };
  });
}
const previewChoices = roster => Object.fromEntries((roster || []).filter(m => m.choice).map(m => [m.id, m.choice]));
const previewLabels = roster => Object.fromEntries((roster || []).map(m => [m.id, { buildId:m.buildId || null, name:m.buildName || "Base", item:m.item || null }]));
function selectLockedChoices(roster, team, submitted, overrides, owner) {
  if (submitted != null && (typeof submitted !== "object" || Array.isArray(submitted))) throw Error("Choose your lineup from the locked roster.");
  if (overrides != null && (typeof overrides !== "object" || Array.isArray(overrides))) throw Error("Choose held items for the selected lineup.");
  const selected = team.map(id => roster.find(m => m.id === id));
  if (selected.some(m => !m?.battleSet)) throw Error("Choose only Pokémon from your locked roster.");
  // Legacy clients may repeat frozen build choices. They cannot use this
  // field to edit a preset, training, moves or original held item.
  for (const [id, input] of Object.entries(submitted || {})) {
    const mon = selected.find(m => m.id === id);
    const choice = input && typeof input === "object" && !Array.isArray(input) ? input : null;
    const buildId = choice ? choice.buildId || null : input || null;
    if (!mon || buildId !== mon.buildId || (choice && Object.hasOwn(choice,"item") && (choice.item || null) !== mon.item))
      throw Error("Builds and original held items were locked when you revealed your roster. Select only the Pokémon and their order.");
  }
  const result = previewChoices(selected);
  // Only the duplicated original items in this private lineup may be
  // adjusted. No arbitrary post-reveal item counterpicks. A permitted item
  // is exactly the same owned, usable held item allowed for Tower copies.
  for (const [id,item] of Object.entries(overrides || {})) {
    const mon = selected.find(m => m.id === id);
    const key = friendItemKey(mon?.item);
    if (!mon || !key || selected.filter(m => friendItemKey(m.item) === key).length < 2)
      throw Error("You may only adjust a held item that conflicts in your selected lineup.");
    if (item !== null && (typeof item !== "string" || !buildItemOk(owner,item)))
      throw Error("Choose a held item you own.");
    result[id] = {buildId:mon.buildId || null,item};
  }
  assertFriendItems(selected.map(m => Object.hasOwn(overrides || {},m.id) ? overrides[m.id] : m.item));
  return result;
}
function roomBattleSets(r, p, ids, choices) {
  if (!r.lobby?.previews) {
    const team = pickedMons(p, ids, choices).map(c => friendBattleSet(set(c)));
    assertFriendItems(team.map(m=>m.item));
    return team;
  }
  const roster = r.lobby.previews[p.name];
  if (!roster || !validateLockedRoster(p, roster)) throw Error("The locked roster changed.");
  const team = (ids || []).map(id => roster.find(m => m.id === id)).filter(m => m?.battleSet).map(m => {
    const copy = structuredClone(m.battleSet);
    const choice = choices?.[m.id];
    if (choice && typeof choice === "object" && Object.hasOwn(choice,"item") && choice.item !== m.item) {
      if (choice.item !== null && !buildItemOk(p,choice.item)) throw Error("Choose a held item you own.");
      copy.item = choice.item ? ITEMS[choice.item].name : "";
    }
    return copy;
  });
  assertFriendItems(team.map(m=>m.item));
  return team;
}
function validateLockedRoster(p, preview) {
  const available = friendPool(p, "collection");
  return preview.every(old => available.some(mon => mon.id === old.id && mon.species === old.species && (mon.form || 0) === (old.form || 0) && (mon.shiny === true) === (old.shiny === true)));
}
function pruneBattleLobbies(now = Date.now()) {
  for (const r of rooms.values()) {
    if (r.lobby && !r.battle && now - r.lobby.touchedAt >= LOBBY_IDLE_MS) rooms.delete(r.id);
  }
}
setInterval(pruneBattleLobbies, 60_000).unref();

const lobbyBusy = p => !!p.encounter || !!p.gymRun?.active || !!(activeBattle(p.name) && !activeBattle(p.name).ended);
const liveFriendRoom = (name, except) => [...rooms.values()].some(r => r !== except &&
  r.names.includes(name) && !r.battle?.ended);
const lobbyHostFriends = db.prepare("SELECT json_extract(data, '$.friends') AS friends FROM users WHERE name=?");
const lobbyFriend = (p, r) => {
  if (!p.friends.includes(r.names[0])) return false;
  const friends = JSON.parse(lobbyHostFriends.get(r.names[0])?.friends || "[]");
  return Array.isArray(friends) && friends.includes(p.name);
};
const lobbyHumans = r => r.lobby.seats.filter((name, i) => !r.lobby.aiSeats?.includes(i));
const lobbySeatFor = (r, name, index) => !r.lobby.seats[index] && !r.lobby.aiSeats?.includes(index)
  && (!r.lobby.reserved || r.lobby.reserved[index] === name)
  && (!r.lobby.openInvites?.[index] || r.lobby.openInvites[index] === name)
  && (!Object.values(r.lobby.openInvites || {}).includes(name) || r.lobby.openInvites[index] === name);
const lobbyCanJoin = (p, r) => r.lobby.seats.some((_, i) => i > 0 && lobbySeatFor(r, p.name, i)) && lobbyFriend(p, r);
const previewOpen = r => !!r.lobby.previews && lobbyHumans(r).every(n => n && r.lobby.previews[n]);
function resetPrivateLineups(r) {
  r.consents = [];
  r.picks = Object.create(null);
  r.builds = Object.create(null);
  r.lobby.revision++;
}
function leaveLobbySeat(r, name) {
  r.names = r.names.filter(n => n !== name);
  r.consents = r.consents.filter(n => n !== name);
  delete r.picks[name];
  delete r.builds[name];
  delete r.styles[name];
  if (r.series) delete r.series.wins[name];
  r.lobby.seats[r.lobby.seats.indexOf(name)] = null;
  if (r.lobby.previews) {
    // A returning seat must keep the roster already seen by opponents.
    if (!r.lobby.revealedOnce) delete r.lobby.previews[name];
    resetPrivateLineups(r);
  }
  r.lobby.touchedAt = Date.now();
}
const lobbyView = (r, p) => {
  const joined = r.names.includes(p.name);
  const { previews, revision, reserved, aiSeats, openInvites } = r.lobby;
  const host = r.names[0] === p.name;
  const revealed = joined && previewOpen(r);
  if (revealed) r.lobby.revealedOnce = true;
  return {
    id: r.id,
    host: r.names[0],
    format: r.lobby.format,
    joined,
    ...(r.series ? { series: seriesView(r.series) } : {}),
    ...(joined && r.lobby.previousRoomId ? { previousRoomId: r.lobby.previousRoomId } : {}),
    ...(previews ? { teamPreview: true, invited: Boolean(!joined && (reserved?.includes(p.name) || Object.values(openInvites || {}).includes(p.name))), phase: revealed ? "lineup" : "roster", ...(joined ? { revision, myRoster: previews[p.name]?.map(mon => mon.id) || [], myRosterLocked: !!(r.lobby.revealedOnce && previews[p.name]), myPreviewChoices: previewChoices(previews[p.name]), myLockedBuilds: previewLabels(previews[p.name]) } : {}) } : {}),
    ...(joined ? { myTeam: r.picks[p.name] || [], myChoices: r.builds[p.name] || {} } : {}),
    seats: r.lobby.seats.map((name, index) => {
      const ai = aiSeats?.includes(index);
      // The viewer sees their submitted roster; other seats only reveal species,
      // form and shiny after all humans submit. Never expose private lineups.
      return {
        occupied: !!name || !!ai,
        name: ai ? "Trainer AI" : joined || index === 0 ? name : null,
        ready: !!ai || !!name && r.consents.includes(name),
        ...(previews ? {
          submitted: !!ai || !!name && !!previews[name],
          joinable: !joined && index > 0 && lobbySeatFor(r, p.name, index),
          ...(host && !reserved && !r.lobby.previousRoomId && index > 0 && !name && !ai ? {
            canInvite: !openInvites?.[index],
            ...(openInvites?.[index] ? { invitedName: openInvites[index] } : {}),
          } : {}),
          ...(openInvites?.[index] ? { reservedSeat: true, ...(openInvites[index] === p.name ? { yourInvitedSeat: true } : {}) } : {}),
          ...((revealed || joined && name === p.name) && name && previews[name] ? { roster: previews[name].map(({ species, form, shiny }) => ({ species, form, shiny: shiny === true })) } : {}),
        } : {}),
      };
    }),
  };
};
app.get("/api/battle-rooms", (req, res) => {
  pruneBattleLobbies();
  const p = req.p;
  res.json([...rooms.values()].filter(r => r.lobby && !r.battle &&
    (!r.lobby.previews || req.query.teamPreview === "1") &&
    (!r.series || req.query.rivalries === "1") &&
    (!isFullTeamFriendFormat(r.lobby.format) || req.query.fullTeamRooms === "1") &&
    (r.names.includes(p.name) || lobbyCanJoin(p, r))).map(r => lobbyView(r, p)));
});
app.post("/api/battle-rooms", (req, res) => {
  pruneBattleLobbies();
  const p = req.p, format = req.body?.format;
  if (typeof format !== "string" || !Object.hasOwn(BATTLE_ROOM_FORMATS, format))
    return fail(res, 400, "Choose a supported battle room format.");
  if (lobbyBusy(p)) return fail(res, 409, "Finish your current battle first.");
  if (liveFriendRoom(p.name)) return fail(res, 409, "Use or leave your current battle room first.");
  const teamPreview = req.body?.teamPreview === true;
  if (isFullTeamFriendFormat(format)) {
    if (!teamPreview || req.body?.fullTeamRooms !== true)
      return fail(res, 400, "Update the app to open six-on-six preview rooms.");
    if (friendPool(p,"collection").length < 6)
      return fail(res, 400, "You need six available Pokémon for a 6v6 battle.");
  }
  const count = BATTLE_ROOM_FORMATS[format].seats.length;
  const invite = req.body?.invite;
  const multi = format === "ffa" || format === "quads";
  const bestOf = req.body?.bestOf ?? 1;
  if (![1, 3].includes(bestOf) || bestOf === 3 && (!teamPreview || multi))
    return fail(res, 400, "Best of three is available in Singles and Doubles rooms with team preview.");
  const aiSeats = [];
  let roster;
  if (invite !== undefined) {
    if (!teamPreview || !Array.isArray(invite) || invite.length !== count - 1 ||
        !invite.every(n => typeof n === "string" && (n === "ai" ? multi : n !== p.name && p.friends.includes(n))) ||
        new Set(invite.filter(n => n !== "ai")).size !== invite.filter(n => n !== "ai").length ||
        !invite.some(n => n !== "ai"))
      return fail(res, 400, "Choose a different friend for each invited seat.");
    invite.forEach((n,i) => { if (n === "ai") aiSeats.push(i + 1); });
  }
  if (teamPreview && req.body?.roster !== undefined) {
    try { roster = lockRoomPreview(p, req.body.roster, format, req.body?.builds); }
    catch (error) { return fail(res, 400, error.message); }
  }
  const id = allocateRoomId();
  const r = {
    id, mode: "owned", names: [p.name], consents: [], created: Date.now(),
    ...(bestOf === 3 ? { series: initialSeries(id, [p.name]) } : {}),
    picks: Object.create(null), builds: Object.create(null), styles: Object.create(null),
    ...(multi ? { ffa: true, aiNames: aiSeats.map(() => "AI"), invites: [], humans: count - aiSeats.length } : {}),
    ...(format === "quads" ? { quads: true } : {}),
    lobby: { format, seats: [p.name, ...Array(count - 1).fill(null)], touchedAt: Date.now(),
      ...(teamPreview ? { previews: Object.create(null), revision: 0, aiSeats, reserved: invite ? [p.name, ...invite] : null } : {}),
    },
  };
  if (roster) r.lobby.previews[p.name] = roster;
  r.styles[p.name] = format;
  rooms.set(id, r);
  for (const name of invite || []) if (name !== "ai")
    push.notify(name, { title: "Battle request", body: `${p.name} invited you to a ${BATTLE_ROOM_FORMATS[format].label} room. Open Battles to review the invitation.`, screen: "friends", battleRoomId: id });
  res.status(201).json(lobbyView(r, p));
});
// Invite a friend into a specific empty seat of an already-open public friend room.
app.post("/api/battle-rooms/:id/invite", (req, res) => {
  pruneBattleLobbies();
  const p = req.p, r = rooms.get(req.params.id);
  if (!r?.lobby?.previews || r.names[0] !== p.name) return fail(res, 404, "Battle room not found.");
  if (r.battle || r.lobby.reserved || r.lobby.previousRoomId) return fail(res, 409, "This room is no longer open to invitations.");
  const { seat, name, cancel } = req.body || {};
  if (!Number.isInteger(seat) || seat < 1 || seat >= r.lobby.seats.length || r.lobby.seats[seat] || r.lobby.aiSeats?.includes(seat))
    return fail(res, 409, "That seat is no longer open.");
  const invites = r.lobby.openInvites ??= Object.create(null);
  if (cancel === true) {
    if (!invites[seat]) return fail(res, 409, "That invitation is no longer pending.");
    delete invites[seat];
  } else {
    if (typeof name !== "string" || name === p.name || !p.friends.includes(name) || r.names.includes(name))
      return fail(res, 400, "Choose a friend who is not already in this room.");
    const reciprocal = JSON.parse(lobbyHostFriends.get(name)?.friends || "[]");
    if (!Array.isArray(reciprocal) || !reciprocal.includes(p.name)) return fail(res, 403, "You must both be friends.");
    if (invites[seat] === name) return res.json(lobbyView(r, p)); // retry safely
    if (invites[seat] || Object.values(invites).includes(name)) return fail(res, 409, "That seat or friend already has a pending invitation.");
    if (liveFriendRoom(name, r)) return fail(res, 409, "That friend is already in another battle room.");
    invites[seat] = name;
    push.notify(name, { title: "Battle request", body: `${p.name} invited you to a ${BATTLE_ROOM_FORMATS[r.lobby.format].label} room. Open Battles to review the invitation.`, screen: "friends", battleRoomId: r.id });
  }
  r.lobby.touchedAt = Date.now();
  return res.json(lobbyView(r, p));
});
app.post("/api/battle-rooms/:id/preview", (req, res) => {
  pruneBattleLobbies();
  const p = req.p, r = rooms.get(req.params.id);
  if (!r?.lobby?.previews || !r.names.includes(p.name)) return fail(res, 404, "Battle room not found.");
  if (r.battle || previewOpen(r) || (r.lobby.revealedOnce && r.lobby.previews[p.name])) return fail(res, 409, "The revealed rosters and builds are locked.");
  if (lobbyBusy(p)) return fail(res, 409, "Finish your current battle first.");
  let roster;
  try { roster = lockRoomPreview(p, req.body?.roster, r.lobby.format, req.body?.builds); }
  catch (error) { return fail(res, 400, error.message); }
  r.lobby.previews[p.name] = roster;
  r.lobby.touchedAt = Date.now();
  res.json({ lobby: lobbyView(r, p) });
});
app.post("/api/battle-rooms/:id/join", (req, res) => {
  pruneBattleLobbies();
  const p = req.p, r = rooms.get(req.params.id);
  if (!r?.lobby || (r.lobby.previews && req.body?.teamPreview !== true) || (r.series && req.body?.rivalries !== true) ||
      (isFullTeamFriendFormat(r.lobby.format) && req.body?.fullTeamRooms !== true) ||
      (!r.names.includes(p.name) && (!lobbyFriend(p, r) || (r.lobby.reserved && !r.lobby.reserved.includes(p.name)))))
    return fail(res, 404, "Battle room not found.");
  if (r.battle) return fail(res, 409, "This battle has already started.");
  if (r.names.includes(p.name)) return res.json(lobbyView(r, p));
  if (lobbyBusy(p)) return fail(res, 409, "Finish your current battle first.");
  if (liveFriendRoom(p.name, r)) return fail(res, 409, "Use or leave your current battle room first.");
  if (isFullTeamFriendFormat(r.lobby.format) && friendPool(p,"collection").length < 6)
    return fail(res, 400, "You need six available Pokémon for a 6v6 battle.");
  const seat = req.body?.seat ?? r.lobby.seats.findIndex((_, i) => i > 0 && lobbySeatFor(r, p.name, i));
  if (!Number.isInteger(seat) || seat < 1 || seat >= r.lobby.seats.length || !lobbySeatFor(r, p.name, seat))
    return fail(res, 409, "That seat is no longer open.");
  r.lobby.seats[seat] = p.name;
  if (r.lobby.openInvites) for (const [index, invited] of Object.entries(r.lobby.openInvites))
    if (invited === p.name) delete r.lobby.openInvites[index];
  r.names.push(p.name);
  if (r.series) Object.defineProperty(r.series.wins, p.name, { value: 0, enumerable: true, configurable: true, writable: true });
  r.styles[p.name] = r.lobby.format;
  r.lobby.touchedAt = Date.now();
  res.json(lobbyView(r, p));
});
app.post("/api/battle-rooms/:id/decline", (req, res) => {
  pruneBattleLobbies();
  const name = req.p.name, r = rooms.get(req.params.id);
  const openSeat = Object.entries(r?.lobby?.openInvites || {}).find(([, invited]) => invited === name)?.[0];
  if (openSeat !== undefined && !r.battle && !r.names.includes(name)) {
    delete r.lobby.openInvites[openSeat];
    r.lobby.touchedAt = Date.now();
    push.notify(r.names[0], { title: "Battle invitation declined", body: `${name} declined. The seat is open again.`, screen: "friends" });
    return res.sendStatus(204);
  }
  const seat = r?.lobby?.reserved?.indexOf(name) ?? -1;
  if (seat < 1 || r.battle || r.names.includes(name)) return fail(res, 404, "Battle invitation not found.");
  if (!r.ffa) {
    cancelRoom(r, name);
  } else {
    // As with legacy direct multiplayer invites, a trainer AI fills a declined seat.
    r.lobby.reserved[seat] = "ai";
    r.lobby.aiSeats.push(seat);
    r.aiNames.push("AI");
    r.humans--;
    r.lobby.touchedAt = Date.now();
    push.notify(r.names[0], { title: "Battle invitation declined", body: `${name} declined. A trainer AI will fill that seat.`, screen: "friends" });
  }
  res.sendStatus(204);
});
app.post("/api/battle-rooms/:id/leave", (req, res) => {
  pruneBattleLobbies();
  const name = req.p.name, r = rooms.get(req.params.id);
  if (!r?.lobby || !r.names.includes(name)) return fail(res, 404, "Battle room not found.");
  if (r.battle) return fail(res, 409, "The battle already started. You can enter it from Your battles.");
  if (r.names[0] === name) return fail(res, 409, "Close the room as host instead.");
  if (r.lobby.previousRoomId) cancelRoom(r, name);
  else leaveLobbySeat(r, name);
  res.json({ ok: true });
});
app.post("/api/battle-rooms/:id/close", (req, res) => {
  pruneBattleLobbies();
  const name = req.p.name, r = rooms.get(req.params.id);
  if (!r?.lobby || !r.names.includes(name)) return fail(res, 404, "Battle room not found.");
  if (r.names[0] !== name) return fail(res, 403, "Only the host can close the room.");
  if (r.battle) return fail(res, 409, "The battle already started. You can enter it from Your battles.");
  cancelRoom(r, name);
  res.json({ ok: true });
});
app.post("/api/battle-rooms/:id/ready", (req, res) => {
  pruneBattleLobbies();
  const p = req.p, name = p.name, r = rooms.get(req.params.id);
  if (!r?.lobby || !r.names.includes(name)) return fail(res, 404, "Battle room not found.");
  if (r.battle) {
    if (req.body?.ready === false) return fail(res, 409, "The battle already started.");
    return res.json({ room: roomData(r, name) });
  }
  if (r.lobby.previews && (!previewOpen(r) || req.body?.revision !== r.lobby.revision))
    return fail(res, 409, "Wait for every trainer’s roster, then choose your lineup.");
  if (req.body?.ready === false) {
    r.consents = r.consents.filter(n => n !== name);
    r.lobby.touchedAt = Date.now();
    return res.json({ lobby: lobbyView(r, p) });
  }
  if (lobbyBusy(p)) return fail(res, 409, "Finish your current battle first.");
  try {
    const team = pickTeam(p, req.body?.team, r.lobby.format, req.body?.source);
    if (r.lobby.previews && !team.every(id => r.lobby.previews[name].some(mon => mon.id === id)))
      throw Error("Choose only Pokémon from your revealed roster.");
    const builds = r.lobby.previews ? selectLockedChoices(r.lobby.previews[name], team, req.body?.builds, req.body?.itemOverrides, p) : pickFriendBuilds(p, team, req.body?.builds);
    r.picks[name] = team;
    r.builds[name] = builds;
  } catch (error) {
    return fail(res, 400, error.message);
  }
  if (!r.consents.includes(name)) r.consents.push(name);
  r.lobby.touchedAt = Date.now();
  if (lobbyHumans(r).some(n => !n || !r.consents.includes(n))) return res.json({ lobby: lobbyView(r, p) });
  try {
    // Revalidate everyone against current ownership and expedition state.
    if (r.lobby.previousRoomId && !stillFriends(r.names.map(load))) {
      cancelRoom(r, name);
      throw Error("This rematch room closed because the players are no longer friends.");
    }
    const size = FRIEND_TEAM_SIZE[r.lobby.format].min;
    if (r.lobby.previews) {
      for (const n of lobbyHumans(r)) {
        if (!validateLockedRoster(load(n), r.lobby.previews[n])) {
          if (r.lobby.lockedSeriesRoster) {
            cancelRoom(r, name);
            throw Error(`This series ended without a winner because ${n}’s locked roster changed.`);
          }
          cancelRoom(r, name);
          throw Error(`${n}’s locked roster changed. Open a new room.`);
        }
      }
    }
    const teams = lobbyHumans(r).map(n => {
      const owner = load(n);
      if (lobbyBusy(owner)) {
        r.consents = r.consents.filter(ready => ready !== n);
        throw Error(`${n} is already battling and must ready up again when finished.`);
      }
      try {
        if (!r.lobby.previews) pickFriendBuilds(owner, r.picks[n], r.builds[n]);
        const team = roomBattleSets(r, owner, r.picks[n], r.builds[n]);
        if (team.length === size) return team;
      } catch { /* A saved build changed after the trainer readied up. */ }
      r.consents = r.consents.filter(ready => ready !== n);
      delete r.picks[n];
      delete r.builds[n];
      throw Error(`${n} needs to choose their team again.`);
    });
    if (r.ffa) {
      if (r.quads) r.slots = r.lobby.seats.map((n,i) => r.lobby.aiSeats?.includes(i) ? "ai" : n);
      tryStartFfa(r);
    } else {
      const sets=teams;
      captureTowerLineups(r,r.names,sets,load);
      r.battle = createBattle(r.names, sets, isDoublesFriendFormat(r.lobby.format), "percent");
      for (const other of r.names.filter(n => n !== name))
        push.notify(other, { title: "Battle starting", body: "Everyone is ready. Open Battles to enter the room’s match.", screen: "friends" });
    }
  } catch (error) {
    r.consents = r.consents.filter(n => n !== name);
    return fail(res, 409, error.message);
  }
  res.json({ room: roomData(r, name) });
});

app.get("/api/friend-battle-stats", (req, res) => res.json(friendBattleStats(req.p)));

app.post("/api/rooms/:id/rematch", (req, res) => {
  pruneBattleLobbies();
  const name = req.p.name, r = rooms.get(req.params.id), accept = req.body?.accept;
  if (!r?.names.includes(name)) return fail(res, 404, "Battle not found.");
  if (typeof accept !== "boolean") return fail(res, 400, "Choose whether to accept the rematch.");
  if (!rematchEligible(r)) return fail(res, 409, "A rematch is no longer available for this battle.");
  const state = r.rematch ??= { accepted: [], nextRoomId: null };
  // Retried taps can discover the same handoff, but cannot open another room.
  if (state.nextRoomId) return res.json(roomData(r, name));
  if (!accept) {
    state.accepted = state.accepted.filter(n => n !== name);
    return res.json(roomData(r, name));
  }
  const owners = r.names.map(n => n === name ? req.p : load(n));
  if (!stillFriends(owners))
    return fail(res, 409, "Only friends can play a rematch together.");
  if (owners.some(p => lobbyBusy(p) || liveFriendRoom(p.name, r)))
    return fail(res, 409, "Everyone must finish or leave their other battle room first.");
  const continuing = r.series && !r.series.complete;
  if (continuing && owners.some(p => !validateLockedRoster(p, r.lobby.previews[p.name])))
    return fail(res, 409, "One of the revealed teams changed. Restore those six Pokémon to continue the series.");
  if (!state.accepted.includes(name)) state.accepted.push(name);
  if (state.accepted.length < r.names.length) return res.json(roomData(r, name));
  const id = allocateRoomId();
  const names = [...r.names], seats = [...r.lobby.seats], now = Date.now();
  const series = continuing
    ? { ...r.series, game: r.series.game + Number(!!r.resultWinner), wins: { ...r.series.wins } }
    : r.series ? initialSeries(id, names) : null;
  const next = {
    id, mode: "owned", names, consents: [], created: now,
    picks: Object.create(null), builds: Object.create(null), styles: { ...r.styles },
    ...(r.ffa ? { ffa: true, aiNames: [], invites: [], humans: names.length } : {}),
    ...(r.quads ? { quads: true } : {}),
    ...(series ? { series } : {}),
    lobby: {
      format: r.lobby.format, seats, touchedAt: now, revision: 0,
      reserved: [...seats], aiSeats: [], previousRoomId: r.id,
      previews: Object.assign(Object.create(null), continuing ? r.lobby.previews : null),
      ...(continuing ? { lockedSeriesRoster: true, revealedOnce: true } : {}),
    },
  };
  rooms.set(id, next);
  state.nextRoomId = id;
  return res.json(roomData(r, name));
});

app.post("/api/rooms", (req, res) => {
  const p = req.p;
  if ((activeBattle(p.name) && !activeBattle(p.name).ended) || p.encounter)
    return fail(res, 409, "Finish your current battle first.");
  if ([...rooms.values()].some((r) => r.names.includes(p.name) && !r.battle))
    return fail(res, 409, "Use or close your existing battle first.");
  const mode = req.body.mode;
  if (!["owned", "rental"].includes(mode))
    return fail(res, 400, "Choose owned or rental mode.");
  const style = req.body.style ?? "singles";
  if (!FRIEND_STYLES.includes(style)) return fail(res, 400, "Choose Singles or Doubles.");
  let picks = null, builds = {};
  try {
    picks = mode === "owned" ? pickTeam(p, req.body?.team, style, req.body?.source) : null;
    builds = picks ? pickFriendBuilds(p, picks, req.body?.builds) : {};
  } catch (error) {
    return fail(res, 400, error.message);
  }
  const id = randomBytes(4).toString("hex").toUpperCase();
  const r = { id, mode, names: [p.name], consents: [], created: Date.now(), picks: picks ? { [p.name]: picks } : {}, builds: { [p.name]: builds }, styles: { [p.name]: style } };
  rooms.set(id, r);
  res.json(roomData(r, p.name));
});
app.post("/api/rooms/join", (req, res) => {
  const p = req.p;
  const r = rooms.get(String(req.body.code || "").toUpperCase());
  if (!r || Date.now() - r.created > 86400000)
    return fail(res, 404, "Battle not found or expired.");
  if (r.lobby) return fail(res, 404, "Open Battle Rooms to join this battle.");
  if (r.names.includes(p.name)) return res.json(roomData(r, p.name));
  if (r.ffa) return joinFfa(req, res, r);
  if (r.invited && r.invited !== p.name)
    return fail(res, 403, "That battle is for someone else.");
  if (r.names.length === 2)
    return fail(res, 409, "That battle already has two players.");
  if (
    [...rooms.values()].some(
      (x) =>
        x !== r && x.names.includes(p.name) && (!x.battle || !x.battle.ended),
    )
  )
    return fail(
      res,
      409,
      "Close your other battle before joining this one.",
    );
  if ((activeBattle(p.name) && !activeBattle(p.name).ended) || p.encounter)
    return fail(res, 409, "Finish your current battle first.");
  r.names.push(p.name);
  for (const name of r.names) {
    const q = load(name);
    q.friends = [
      ...new Set([...q.friends, ...r.names.filter((n) => n !== name)]),
    ];
    save(q);
  }
  res.json(roomData(r, p.name));
});
app.post("/api/rooms/:id/accept", (req, res) => {
  const r = rooms.get(req.params.id),
    name = req.p.name;
  if (!r || !r.names.includes(name))
    return fail(res, 404, "Battle not found.");
  if (r.battle) return res.json(roomData(r, name));
  if (r.lobby) return fail(res, 409, "Ready up from Battle Rooms.");
  if (r.ffa) return acceptFfa(req, res, r);
  if (req.body?.style !== undefined) {
    if (!FRIEND_STYLES.includes(req.body.style)) return fail(res, 400, "Choose Singles or Doubles.");
    (r.styles ??= {})[name] = req.body.style;
  }
  const style = r.styles?.[name] ?? "singles";
  if (r.mode === "owned" && (req.body?.team !== undefined || !r.picks?.[name])) {
    try {
      const team = pickTeam(req.p, req.body?.team, style, req.body?.source);
      const builds = pickFriendBuilds(req.p, team, req.body?.builds);
      (r.picks ??= {})[name] = team;
      (r.builds ??= {})[name] = builds;
    } catch (error) {
      return fail(res, 400, error.message);
    }
  }
  if (!r.consents.includes(name)) r.consents.push(name);
  const styles = r.names.map((n) => r.styles?.[n] ?? "singles");
  if (r.names.length === 2 && r.names.every((n) => r.consents.includes(n)) && styles[0] !== styles[1]) {
    // Both trainers must pick the same style; the one who accepted last has to change theirs (or their friend does).
    r.consents = r.consents.filter((n) => n !== name);
    return fail(res, 409, `You chose ${style === "doubles" ? "Doubles" : "Singles"} but your friend chose ${style === "doubles" ? "Singles" : "Doubles"}. Pick the same battle style to start.`);
  }
  if (r.names.length === 2 && r.names.every((n) => r.consents.includes(n))) {
    if (
      r.names.some(
        (n) =>
          occupied(n) ||
          load(n).encounter ||
          load(n).gymRun?.active ||
          (battles.get(n) && !battles.get(n).battle.ended),
      )
    )
      return fail(
        res,
        409,
        "A player is already battling. Finish that battle first.",
      );
    const teams = r.names.map((n) =>
      r.mode === "rental"
        ? ["Bulbasaur", "Charmander", "Squirtle"].map((species) =>
            set({ species, level: 50 }, true),
          )
        : pickedMons(load(n), r.picks?.[n], r.builds?.[n]).map((c) => set(c)),
    );
    // A pick can go stale between choosing and starting (released, traded, or sent on an expedition): they have to choose again.
    const stale = r.mode === "owned" ? r.names.filter((n, i) => teams[i].length !== FRIEND_TEAM_SIZE[style].min) : [];
    if (stale.length) {
      for (const n of stale) {
        delete r.picks?.[n];
        r.consents = r.consents.filter((c) => c !== n);
      }
      return fail(res, 409, `${stale.join(" and ")} needs to pick ${FRIEND_TEAM_SIZE[style].min} Pokémon again.`);
    }
    const conflict = r.mode === "owned" ? r.names.map((n,i) => [n,friendItemProblem(teams[i].map(m=>m.item))]).filter(([,problem])=>problem) : [];
    if (conflict.length) {
      for (const [n] of conflict) {
        delete r.picks?.[n]; delete r.builds?.[n];
        r.consents = r.consents.filter(c => c !== n);
      }
      return fail(res,409,conflict.map(([n,problem])=>`${n} needs to choose their team again. ${problem}`).join(" "));
    }
    const sets=teams.map(team=>team.map(friendBattleSet));
    captureTowerLineups(r,r.names,sets,load);
    r.battle = createBattle(r.names, sets, style === "doubles", "percent");
    // The host may have left the app after sending the request: tell them it was accepted.
    for (const other of r.names.filter((n) => n !== name))
      push.notify(other, { title: "Battle accepted", body: `${name} accepted your battle. It's starting!`, screen: "friends" });
  }
  res.json(roomData(r, name));
});
function commitRoomChoices(room) {
  if (!room.battle.allChoicesDone()) return;
  for (const side of ["p1", "p2"]) {
    const pending = room.pendingItems?.[side];
    if (!pending) continue;
    // A single battle holds one item; a double battle can hold one per Pokémon.
    for (const item of Array.isArray(pending) ? pending : [pending]) {
      if (item.commit) {
        item.commit();
        save(load(item.name));
        continue;
      }
      const owner = load(item.name);
      if ((owner.items[item.id] || 0) > 0) {
        owner.items[item.id]--;
        save(owner);
        item.apply();
      }
    }
  }
  room.pendingItems = {};
  room.battle.commitChoices();
  for (const [index, name] of room.names.entries()) {
    const owner = load(name);
    if (syncSketchedMoves(owner, room.battle[index === 0 ? "p1" : "p2"])) save(owner);
  }
  settle(room);
}
app.post("/api/rooms/:id/item", (req, res) => {
  if (rooms.get(req.params.id)?.tournamentId) return fail(res,400,"No Bag items in this battle.");
  const r = rooms.get(req.params.id),
    p = req.p;
  if (!r || !r.names.includes(p.name) || !r.battle || r.battle.ended)
    return fail(res, 400, "No active friend battle.");
  if (r.ffa) return fail(res, 400, "Bag items are not used in triples battles.");
  const side = r.names[0] === p.name ? "p1" : "p2";
  try {
    const apply = prepareBattleItem(p, r.battle, side, req.body);
    r.battle[side].choice.actions = [{ choice: "pass" }];
    r.battle[side].choice.cantUndo = true;
    (r.pendingItems ??= {})[side] = { apply, id: req.body.item, name: p.name };
    commitRoomChoices(r);
    res.json({ room: roomData(r, p.name), player: player(load(p.name)) });
  } catch (error) {
    fail(res, 400, error.message);
  }
});
app.post("/api/rooms/:id/move", (req, res) => {
  const r = rooms.get(req.params.id),
    name = req.p.name;
  if (!r || !r.names.includes(name) || !r.battle || r.battle.ended)
    return fail(res, 400, "No active friend battle.");
  if (r.ffa) return moveFfa(req, res, r);
  const side = r.names[0] === name ? "p1" : "p2";
  if (staleFriendChoice(r.battle, side, req.body.choiceVersion)) return fail(res, 409, "The battlefield changed. Choose your action again.");
  if (choiceLocked(r.battle, side))
    return fail(res, 409, "Your choice is locked. Waiting for your friend.");
  const doubles = r.battle.gameType === "doubles";
  if (!validChoice(req.body.choice, doubles)) return fail(res, 400, battleChoiceError(r.battle, side, req.body.choice, ""));
  // A Pokémon's turn in a double battle can be spent on a Bag item.
  const { engine, items } = doubles ? splitItemChoice(req.body.choice) : { engine: req.body.choice, items: [] };
  let commitItems;
  try {
    commitItems = prepareDoublesItems(req.p, r.battle, side, items);
  } catch (error) {
    return fail(res, 400, error.message);
  }
  if (!chooseWithItems(r.battle, side, engine, items, { commit: false }) || !r.battle[side].isChoiceDone()) {
    // The engine owns legality. Read its private rejection before clearChoice
    // erases it, then reset any partial picks without committing the turn.
    return fail(res, 400, rejectBattleChoice(r.battle, side, req.body.choice));
  }
  if (items.length) (r.pendingItems ??= {})[side] = [{ name: req.p.name, commit: commitItems }];
  commitRoomChoices(r);
  res.json(roomData(r, name));
});
const ackCancelled = (id, name) => !!cancelledRooms.get(id)?.recipients.delete(name);
app.post("/api/rooms/:id/leave", (req, res) => {
  if (ackCancelled(req.params.id, req.p.name)) return res.json({ ok: true });
  const r = rooms.get(req.params.id),
    name = req.p.name;
  if (!r || !r.names.includes(name))
    return fail(res, 404, "Battle not found.");
  if (r.lobby && !r.battle && r.names[0] !== name) {
    if (r.lobby.previousRoomId) cancelRoom(r, name);
    else leaveLobbySeat(r, name);
  } else if (!r.battle && r.names[0] !== name) {
    // A guest leaving a battle that has not started just steps out: the host's battle stays open for someone else.
    r.names = r.names.filter((n) => n !== name);
    r.consents = r.consents.filter((n) => n !== name);
    delete r.picks?.[name];
    delete r.builds?.[name];
    if (r.ffa && !r.invites?.includes(name)) (r.invites ??= []).push(name);
  } else if (!r.battle) {
    // The host closing a battle that has not started cancels it for everyone who was invited.
    cancelRoom(r, name);
  } else if (r.ffa) {
    leaveFfa(r, name);
  } else if (!r.battle.ended) {
    r.pendingItems = {};
    r.forfeited = name;
    r.battle.win(r.names[0] === name ? "p2" : "p1");
    settle(r);
  }
  res.json({ ok: true });
});
app.get("/api/roster", (req, res) =>
  res.json(roster.map((s) => ({ name: s.name, num: s.num, types: s.types }))),
);
// Only immutable, content-fingerprinted Vite bundles can be cached across
// releases. Keep the HTML entrypoint, auth/API responses and OTA metadata
// no-store; do not cache unhashed artwork or any private player content.
const webDist = fileURLToPath(new URL("../dist/", import.meta.url));
const immutableWebBundle = /^[A-Za-z0-9][A-Za-z0-9_.-]*-[A-Za-z0-9_-]{8}\.(?:js|css)$/;
const compressWebBundle = compression({
  level: 3,
  brotli: { params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 3 } },
});
app.use("/assets", (req,res,next) => {
  // Check the relative mount path before Express restores the full request URL.
  if (req.headers.range || !immutableWebBundle.test(req.path.slice(1))) return next();
  return compressWebBundle(req,res,next);
});
app.use(express.static(webDist, {
  setHeaders(res, path) {
    if (path === join(webDist,"assets",basename(path)) && immutableWebBundle.test(basename(path))) {
      res.setHeader("Cache-Control","public, max-age=31536000, immutable");
    }
  },
}));
app.use((err, req, res, next) => {
  if (err.type === "entity.too.large")
    return fail(res, 413, "Request is too large.");
  if (err.type === "entity.parse.failed")
    return fail(res, 400, "Invalid request.");
  console.error(err);
  res.status(500).json({ error: "Something went wrong. Please try again." });
});
// Return teams at the four-hour deadline, even with no connected clients.
// A fainted team remains away until then; load() recovers results after restart.
function finishDueIdle() {
  for (const row of db
    .prepare(
      "SELECT name FROM users WHERE json_extract(data, '$.idleExpedition.endsAt') IS NOT NULL",
    )
    .all()) {
    try {
      load(row.name);
    } catch (error) {
      console.error("Idle settlement failed:", error.message);
    }
  }
}
sessions.removeExpired();
setInterval(() => {
  try {
    sessions.removeExpired();
  } catch (error) {
    console.error("Session cleanup failed:", error.message);
  }
}, 60 * 60 * 1000).unref();
finishDueIdle();
setInterval(finishDueIdle, 15000).unref();
const server = app.listen(
  Number(process.env.PORT || 3001),
  host,
  (error) => {
    // Express passes a listen error here (for example the port is taken).
    if (error) {
      console.error(
        error.code === "EADDRINUSE"
          ? `Rivals API could not start: port ${error.port} is already in use. Stop the other server or set PORT.`
          : `Rivals API could not start: ${error.message}`,
      );
      process.exit(1);
    }
    console.log(
      `Rivals API on ${server.address().address}:${server.address().port}`,
    );
  },
);
