import { awaitingFriendRoom, liveReadyRoom, friendEntryDisposition } from "./friend-room-entry.js";
import { itemSuccessText } from "./item-success-feedback.js";
import { interrupted, verifyPayload, readOnceMore } from "./response-check.js";
import { PokerusMark } from "./PokerusMark";
import { trackLifecycle, marker, forgetScreen, ownerOf, saveScreen, takeScreen } from "./resume-screen.js";
import { idleSessions, idleAwayIds } from "../shared/idle-sessions.js";
import PokemonMoveDialog from "./PokemonMoveDialog";
import {planPokemonMove} from "./pokemon-move-plan.js";
import { nextLocationTrainer } from "./gym-next-trainer.js";
import { activeInRedHp } from "./adaptive-battle-rules.js";
import AdaptiveSoundSettings from "./AdaptiveSoundSettings";
import SavedParties from "./SavedParties";
import { FriendBattleBreakdown, SoloBattleBreakdown } from "./BattleBreakdown";
import BattleIntroPresentation from "./BattleIntroPresentation";
import { battleIntroPresentation } from "./battle-intro-presentation";
import { equippedCosmetics } from "../shared/cosmetics.js";
import TrainerLegacyPage from "./TrainerLegacy";
import BattleRooms from "./BattleRooms";
import { BattleStatsCard, RematchActions, RivalsRecords } from "./RivalsRecords";
import { BATTLE_ROOM_FORMATS } from "../shared/battle-rooms.js";
import "./notch-side.js";
import { candyRewards } from "./candy-rewards.js";
import { allSpeciesResearch, allAreaMastery } from "../shared/field-research.js";
import { gameDay, nextReset } from "../shared/reset-clock.js";
import { syncWidgets } from "./widgets";
import BattleItemTargets from "./BattleItemTargets";
import BattleBag from "./BattleBag";
import BattleShortcut from "./BattleShortcut";
import { nextBattleSerial, FIRST_SERIAL } from "./battle-serial";
import { HUNT_SWITCH_PENDING_LIMIT } from "./hunt-switch";
import RetrainPanel from "./RetrainPanel";
import FormPanel from "./FormPanel";
import {PyramidHub} from "./PyramidEntryPicker";
import BattleFrontier, { FrontierFacilities, TowerResult } from "./BattleFrontier";
import FrontierFriendRankingsPage from "./FrontierFriendRankings";
import BattlePyramid, { PyramidBattleResult } from "./BattlePyramid";
import { pyramidStageBattle, pyramidCaptureAnimation } from "./pyramid-capture-presentation";
import {SeasonNotice} from "./FrontierSeasons";
import {gameDay as seasonGameDay} from "../shared/reset-clock.js";
import WorldTournament, { WorldTournamentCard, WorldTournamentResult } from "./WorldTournament";
import { tournamentOpen } from "../shared/world-tournament.js";

import { FrontierRewardsPage } from "./FrontierGoals";
import { FrontierResult, facilityOf, facilityName } from "./FactoryHall";
import { ExpansionResult, FrontierPassportPage } from "./FrontierExpansion";
import { expansionFacility } from "../shared/frontier-expansion.js";
import SplitPopup from "./SplitPopup";
import Gen4Popup from "./Gen4Popup";
import Mechanics from "./Mechanics";
import { setBuildSinnoh } from "./BuildAdvice";
import { gen4NoticeDue } from "../shared/gen4-notice.js";
import { splitPopupDue } from "../shared/split-update.js";
import TradeOffers from "./TradeOffers";
import WalkToHatch from "./WalkToHatch";
import StepsPrompt from "./StepsPrompt";
import { syncSteps, stepsAsked, stepsAvailable } from "./steps";
import CosmeticsShop from "./CosmeticsShop";
import DoublesStage from "./DoublesStage";
import { battleDecisionKey } from "./battle-target-stability.js";
import DoublesControls from "./DoublesControls";
import FfaStage from "./FfaStage";
import { quadsAsDoubles } from "./quads-view";
import FfaControls from "./FfaControls";
import { FriendTurnClock, FriendTurnRecap } from "./FriendTurnInfo";
// Simulated rivals have no account, so each wears a fixed trainer picture.
const SIMULATED_AVATARS = { maya: "may", ethan: "ethan", "test trainer": "red" };
import { CENTER_VOUCHER, centerPayment } from "../shared/condition.js";
import { collectionPreferences, getPokemonTabMemory, rememberPokemonTab, loadCollectionOwner, resetUnrememberedCollection, sharedCollectionActive, sharedCollectionFilter, sharedCollectionMatches, sharedCollectionOrder } from "./CollectionFilters";
import FamilyCandy from "./FamilyCandy";
import { PokemonCandy } from "./OakResearch";
import { pendingThanks } from "../shared/thanks-gift.js";
import { candyCount, candyFamily } from "../shared/oak-research.js";
import EggMark from "./EggMark";
import { healingNotice } from "../shared/party-healing.js";
import FriendMessages from "./FriendMessages";
import { BALL_FIELDS } from "../shared/balls.js";
import HuntSummary from "./HuntSummary";
import { newHuntSession, recordHuntBattle, huntRewardBaseline, reopenHuntForEncounter } from "./hunt-session.js";
import { eggReceivedNotice } from "./egg-notice.js";
import { idleCompletionNotice } from "./idle-notice.js";
import { motionFull, setMotionFull } from "./motion";
import { refreshedMotion, refreshedMotionReduced, setRefreshedMotion, subscribeToRefreshedMotion, syncRefreshedMotion, useRefreshedMotionOptIn } from "./refreshed-motion";
import { installFitTitles } from "./fit-titles";
import { TEST_TRAINER } from "../shared/friend-activity.js";
import MoveManager, { MoveLearnerPage, MovesPanel } from "./MoveManager";
import { useMenuPreview } from "./menu-preview.jsx";
import EvolutionPopup from "./EvolutionPopup";
import { installButtonMotion } from "./button-motion";
import Notifications, { pushNotice, clearNotifications } from "./Notifications";
import { TipPopup, useTip, tipSeen, useHoldTip, holdTip, resetTips } from "./Tips";
import RewardPopup, {
  BattleLevelStats,
  PartyResults,
  cardPokemonIds,
  CappedNote,
  battleGrowth,
  battleRewardGroups,
  rewardDetails,
} from "./RewardPopup";
import GiftOrRewardPopup from "./ThanksgivingGift";
import GiftDeskPopup from "./GiftDeskPopup";
import ChristmasGift, { ChristmasHomeCard, Snowfall } from "./ChristmasGift";
import { christmasOpen, christmasThemeOpen, christmasEligible } from "../shared/christmas-gift.js";
import ShinyChain from "./ShinyChain";
import {
  BattleSpeedSettings,
  SpriteStyleCard,
  BattleTextSettings,
  BattleBorderOptions,
  applyBattleBorder,
  NotificationSettings,
  SettingSwitch,
  useGamePreferences,
  gamePreferences,
  setForcedPacing,
} from "./game-preferences";
import MainTabs from "./MainTabs";
import { shownReadyGoals as readyGoals, shownReadyLongTermGoals as readyLongTermGoals, shownReadyOakRequests as readyOakRequests, shownReadyResearchField as readyResearchField, QUEST_SPECIES, questSprite } from "./quest-ready";
import { getAvatar, useAvatar, setOpenAvatarRegions } from "./avatar";
import { itemUsable, openRegionsOf } from "../shared/region-content.js";
import { LEGENDARIES, questGoals, chainViews } from "../shared/research-quests.js";
import CatchSummary from "./CatchSummary";
import { caughtDexEntry } from "./catch-dex-entry.js";
import WhatsChanged from "./WhatsChanged";
import WhatsNewPage from "./WhatsNewPage";
import SettingsHome from "./SettingsHome";
import { Section, Row, SelectRow, ToggleRow, ActionRow } from "./settings-ui";
import Welcome from "./Welcome";
import { PopupStandard } from "./popup-standard";
import ActionReviewDialog from "./ActionReviewDialog";
import { editingText, keyboardIsUp } from "./surface-motion";
import { Celebration, Celebrate, CountUp, CountText, SpringOverscroll, BattleShutter, PopupScrollLock } from "./premium";
import { sound as uiSound, hapticPattern, uiSoundsEnabled, setUiSoundsEnabled } from "./polish";
import TrainerCard from "./TrainerCard";
import OpeningAnimation from "./OpeningAnimation";
import { RouteWait, revealRouteBattle } from "./RouteBattleEntry";
import { battleEntryStage, waitForBattleEntry } from "./battle-entry-handoff";
import MoveButton from "./MoveButton";
import GenderIcon from "./GenderIcon";
import ItemRecipientCollection from "./ItemRecipientCollection";
import SwitchRow from "./SwitchRow";
import { RewardChipItems } from "./reward-chips";
import DayCarePicker from "./DayCarePicker";
import Goals from "./Goals";
import TestTools from "./TestTools";
import LevelUpNotices from "./LevelUpNotices";
import ItemsBag from "./ItemsBag";
import { bagScope } from "./bag-preferences";
import { rememberBagInventory } from "./bag-recent";
import ItemsNavigation from "./ItemsNavigation";
import SimulatedFriends from "./SimulatedFriends";
import { battleInviteNoticeId, daycareNoticePair } from "../shared/notification-destinations.js";
import { syncAppNotifications, takePendingScreen } from "./app-notifications";
import { registerPush, unregisterPush, sendTestPush } from "./push";
import { tradeNoticeId, tradeNoticeTarget } from "../shared/trade-notice.js";
import { EggsPanel, DayCare, DayCareButton, StepsChip, EggBadge, HatchPopup, HuntIncubatorBreak, SpecialEggPopup, EggRules, SoldPopup } from "./Eggs";
import {
  ITEMS,
  battleUsable,
  BATTLE_RESTORE,
  PROJECTS,
  projectReady,
  projectAvailable,
  idleReserved,
  planHeldGather,
} from "../shared/items.js";
import { ItemIcon } from "./item-art";
import { AppSelect } from "./ui";
import { BackButton, SwipePage } from "./ui";
import { PartyCard } from "./PartyCard";
import ResearchWallet from "./ResearchWallet";
import { useCooperativeResearch } from "./cooperative-research-cache";
import {
  unlockedExchanges,
  readSeenExchanges,
  saveSeenExchanges,
} from "./OakLab";
import Pokedex from "./Pokedex";
import {
  trainerLevel,
  trainerThreshold,
  newAreas,
  areasUnlockedBetween,
} from "../shared/trainer-progress.js";
import ResearchJournal from "./ResearchJournal";
import { useNewness } from "./newness";
import TabDot from "./TabDot";
import { catalog, speciesLabel } from "../shared/game-data.js";
import { storageSlots, applyParty, planBoxMove, boxLayoutRevision, assertBoxLayoutRevision } from "../shared/storage.js";
import { experienceProgress } from "../shared/pokemon-growth.js";
import ItemInfoHost from "./ItemInfo";
import { STATUS_NAMES, conditionLater } from "../shared/condition.js";
import { SmogonLink } from "./DexLinks";
import { inDaycare } from "../shared/daycare.js";
import { MILESTONES } from "../shared/milestones.js";
import { formatMoney } from "../shared/money.js";
import PokeMart, { WalletPills, martName } from "./PokeMart";
import BagTradePopup from "./BagTradePopup";
import { BagCountTransfer, useConfirmedReceipt } from "./ConfirmedFeedback";
import { pushRefreshedPage } from "./refreshed-page-push";
import TradeScreen, { TradeAnimation } from "./Trade";
import { priceOf, sellPrice } from "../shared/mart-data.js";
import ExpeditionRegions, { preloadRegionArt } from "./ExpeditionRegions";
import GrandChampion from "./GrandChampion";
import RegionUnlock from "./RegionUnlock";
import { setBattleSpriteStyle, setVisualRegion, visualStyle } from "./sprites";
import { nextRegionReady, championBeaten } from "../shared/region-progress.js";
import { badgeEarned } from "../shared/badge-earned.js";
import { createNavHistory } from "../shared/nav-history.js";
import { kantoAreas, areaFor } from "../shared/expeditions.js";
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import MoveCardContent from "./MoveCardContent";
import FavoriteMark from "./FavoriteMark";
import { Landscape, Sprite, FitSprite, Icon, TrainerPortrait, TrainerPic, BadgeIcon, ShinyMark, ChainMark, RegionSprites } from "./art";
import "./style.css";
import "./modern.css";
import "./atlas.css";
import "./battles-venue-layout.css";
import "./popups.css";
import "./search-fields.css";
import "./objectives.css";
import "./refreshed-motion.css";
import "./layout-preferences.css";
import "./interface-polish.css";
import { HomeDashboard, QuestRings } from "./home-dashboard";
import { useWelcomeBack } from "./welcome-back";
import StorageBoard from "./StorageBoard";
import ErrorBoundary from "./ErrorBoundary";
import IdleExpeditions from "./IdleExpeditions";
import { useAppIcon, AppIconOptions } from "./app-theme";
import BackupSettings from "./backup-settings";
import Feedback from "./Feedback";
import { runDailyBackup, backupStore } from "./backup";
import { chainCountFor } from "../shared/trainer-actions.js";
import { tablesFor } from "../shared/expeditions.js";
import { suppressCatch, huntOffer } from "./hunt-quiet.js";
import BattleStage, { preloadBattle, warmForBattle } from "./BattleStage";
import { BATTLE_BIOME_LABELS } from "../shared/battle-environment.js";
import {
  playBattleEffect,
  playCatchFanfare,
  installBattleAudio,
  stopBattleAudio,
  battleAudioEnabled,
  setBattleAudioEnabled,
  setBattleAudioRegion,
  setLowHpMusic,
} from "./battle-audio";
import { PokemonValues } from "./pokemon-values";
import { installHaptics, hapticLevel, setHapticLevel } from "./haptics";
import {
  usePalette,
  useColors,
  ColorOptions,
  useTint,
  TintOptions,
  PaletteOptions,
  useAppearance,
  useLiquidGlass,
  Appearance,
} from "./interface";

import { getServerUrl, useServerUrl, useServerStatus } from "./server-connection";
import AuthForms from "./AuthForms";
import { FriendsPanel, IncomingChallenges, MessageButton } from "./Friends";
import BattleSetup from "./BattleSetup";
import BuildsPage, { BuildsCard, handleBuildsBack, buildsGesture } from "./Builds";
import { getToken, saveToken, clearToken, lastEmail, rememberEmail, resetLocalProgress } from "./session";
import OnlineSettings from "./OnlineSettings";
import UpdatePrompt from "./UpdatePrompt";
import { giftDeskBranchReport, useAppUpdate } from "./app-update";
import { speciesWithForm } from "../shared/forms.js";
// In the iPhone app, accounts only work once a server address is set (Settings > Online).
const IN_APP = typeof location !== "undefined" && location.protocol === "capacitor:";
const regions = kantoAreas;

function navigateTo(fn) {
  if (!document.startViewTransition) { fn(); return; }
  const root = document.documentElement;
  root.dataset.pushTransition = "";
  const cleanup = () => { delete root.dataset.pushTransition; };
  const timer = setTimeout(cleanup, 600);
  const t = document.startViewTransition(fn);
  t.ready.catch(() => {});
  t.finished.finally(() => { clearTimeout(timer); cleanup(); }).catch(() => {});
}
function Button({
  children,
  icon,
  onClick,
  variant = "",
  className = "",
  ...props
}) {
  return (
    <button
      {...props}
      className={`btn ${variant} ${className}`}
      onClick={onClick}
    >
      {children}
      {icon && <Icon name={icon} />}
    </button>
  );
}
function SectionHeading({ eyebrow, title, subtitle, intro, children }) {
  const icon =
    {
      "My Pokémon": "collection",
      Expeditions: "explore",
      "Battle arena": "battle",
      "Appearance": "settings",
    }[title] || "battle";
  return (
    <div className="section-heading">
      <div className="section-heading-copy">
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h1 className="page-title">
          <Icon name={icon} size={26} />
          {title}
        </h1>
        {subtitle && <small className="page-subtitle">{subtitle}</small>}
        {intro}
      </div>
      {children}
    </div>
  );
}
function TicketRefresh({ savedDay, onRefresh }) {
  const [now, setNow] = useState(Date.now());
  const callback = useRef(onRefresh);
  callback.current = onRefresh;
  useEffect(() => {
    let retryAt = 0;
    const tick = () => {
      const time = Date.now();
      setNow(time);
      if (
        savedDay !== gameDay(time) &&
        time >= retryAt
      ) {
        retryAt = time + 60000;
        callback.current().catch(() => {});
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [savedDay]);
  const seconds = Math.max(
    0,
    Math.ceil((nextReset(now) - now) / 1000),
  );
  const label = [
    Math.floor(seconds / 3600),
    Math.floor((seconds % 3600) / 60),
    seconds % 60,
  ]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
  return (
    <b role="timer" aria-label={`Tickets refresh in ${label}`}>
      {label}
    </b>
  );
}

const minutesText = (ms) => `${Math.max(1, Math.ceil(ms / 60000))} min`;
function CrashTest() {
  throw new Error("Test crash from the test tools");
}
// Keep the same live command tree while a turn is being narrated. A server
// response can already contain a KO, replacement request, elimination, or
// final result before the field has shown it. Inert retains all geometry
// while preventing taps and keyboard focus. Hunt deliberately keeps its
// last actionable tree even across the next-encounter handoff.
function HuntControlHold({ as: Tag = "div", track = false, held = false, holdKey = null, fallback, heldContent, children, ...props }) {
  const readyControls = useRef(null);
  useLayoutEffect(() => {
    if (!track) readyControls.current = null;
    else if (!held) readyControls.current = { key: holdKey, children };
  }, [track, held, holdKey, children]);
  const saved = readyControls.current?.key === holdKey ? readyControls.current : null;
  return <Tag {...props} inert={held || undefined} data-hunt-controls-held={held || undefined}>
    {held ? (heldContent ?? saved?.children ?? fallback ?? children) : children}
  </Tag>;
}

// 100ms of movement and 7 × 5ms stagger; this does not gate battle loading.
const HUNT_SHUTTER_MS = 135;

const reloading = performance.getEntriesByType?.("navigation")?.[0]?.type === "reload";
marker(reloading ? "reload" : "launch");
function App() {
  const firstLoad = useRef(reloading);
  const restoreUntil = useRef(0);
  const resumeRoom = useRef(null);
  const navigationEpoch = useRef(0);
  const healthRead = useRef(null);
  const lobbyRead = useRef(null);
  const [clock, setClock] = useState(() => Date.now());
  useEffect(() => {
    const refresh = () => { if (!document.hidden) setClock(Date.now()); };
    const t = setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", refresh); };
  }, []);
  useEffect(installHaptics, []);
  useEffect(trackLifecycle, []);
  useEffect(() => {
    installFitTitles();
  }, []);
  useEffect(installButtonMotion, []);
  useEffect(installBattleAudio, []);
  useEffect(preloadBattle, []);
  useEffect(() => {
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 800));
    idle(preloadRegionArt);
  }, []);
  const [prefs, setPrefs] = useGamePreferences();
  const enteredRooms = useRef(new Set());
  const friendEntryInFlight = useRef(null);
  const friendEntryPrompted = useRef(new Set());
  const friendEntryDismissed = useRef(new Set());
  const [battleIntro, setBattleIntro] = useState(false);
  const [wildBattleSequence, setWildBattleSequence] = useState(0);
  const [growth, setGrowth] = useState(null);
  const [battleResult, setBattleResult] = useState(null);
  const previousResearchPlayer = useRef(null);
  const resultShown = useRef(false);
  const [tabReset, setTabReset] = useState(0);
  // Last page seen in each bottom tab, restored when the user comes back to it.
  const tabMemory = useRef({});
  const expeditionNavigation = useRef({});
  const [pokemonBack, setPokemonBack] = useState("collection");
  const collectionCompareReturn = useRef(null);
  const [sound, setSound] = useState(battleAudioEnabled);
  const [haptic, setHaptic] = useState(hapticLevel);
  const [motionOn, setMotionOn] = useState(motionFull);
  const [tipsReset, setTipsReset] = useState(false);
  const [stagePresenting, setPresenting] = useState(false);
  const [playbackReceipt, setPlaybackReceipt] = useState(null);
  const [appearance, setAppearance] = useAppearance();
  const [liquidGlass, setLiquidGlass] = useLiquidGlass();
  const [exchangeRequest, setExchangeRequest] = useState(0);
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [homeEdit, setHomeEdit] = useState(false);
  const [christmasNow, setChristmasNow] = useState(Date.now);
  const [christmasModal, setChristmasModal] = useState(false);
  const [christmasError, setChristmasError] = useState("");
  useEffect(() => { const tick=()=>setChristmasNow(Date.now()); const timer=setInterval(tick,30000); document.addEventListener("visibilitychange",tick); return()=>{clearInterval(timer);document.removeEventListener("visibilitychange",tick)}; }, []);
  const [encounterBlock, setEncounterBlock] = useState(false);
  // A green dot on Settings → What's New until the latest notes have been opened.
  const WHATS_NEW_KEY = "rivals.whats-new.seen";
  const [whatsNewSeen, setWhatsNewSeen] = useState(() => {
    try {
      const seen = localStorage.getItem(WHATS_NEW_KEY);
      if (seen === null) localStorage.setItem(WHATS_NEW_KEY, String(__APP_VERSION__));
      return seen === null ? String(__APP_VERSION__) : seen;
    } catch {
      return String(__APP_VERSION__);
    }
  });
  const whatsNewUnseen = whatsNewSeen !== String(__APP_VERSION__);
  function markWhatsNewSeen() {
    try {
      localStorage.setItem(WHATS_NEW_KEY, String(__APP_VERSION__));
    } catch {}
    setWhatsNewSeen(String(__APP_VERSION__));
  }
  const [changedOpen, setChangedOpen] = useState(false);
  const [openSeason,setOpenSeason]=useState(false);
  const [pyramidCoopEntry,setPyramidCoopEntry]=useState(false);
  const [pyramidError,setPyramidError]=useState("");
  const [resumePyramidSummary,setResumePyramidSummary]=useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [friendsData, setFriendsData] = useState({ friends: [], incoming: [], outgoing: [], loaded: false });
  // Friend requests and challenges waiting for this trainer (checked while the app is open).
  const [messageWith, setMessageWith] = useState(null);
  const messageWithRef = useRef(null);
  const messageOverlayNow = useRef(messageWith);
  messageOverlayNow.current = messageWith;
  const openTradeNoticeRef = useRef(null);
  useEffect(() => { messageWithRef.current = messageWith; }, [messageWith]);
  const [alerts, setAlerts] = useState({ requests: [], challenges: [], trades: [] });
  // Trading: open trades (from the server), the friend on the trade screen, and the save to show after a
  // finished trade's animation (so a trade evolution plays after it, not on top of it).
  const [trades, setTrades] = useState([]);
  const [tradeTarget, setTradeTarget] = useState(null);
  const { name: tradeWith, id: requestedTradeId } = tradeTarget || {};
  const pendingTradeOpen = useRef(null);
  const tradeReads = useRef({ requested: 0, applied: 0 });
  const tradeAfter = useRef(null);
  const [tradeDemo, setTradeDemo] = useState(false);
  const alertsSeen = useRef(null);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [journalTab, setJournalTab] = useState("daily");
  const [journalFocus, setJournalFocus] = useState(null);
  const [shutter, setShutter] = useState("idle");
  const shutterOwner = useRef(0);
  const shutterIdleTimer = useRef(0);
  useEffect(() => () => { shutterOwner.current++; clearTimeout(shutterIdleTimer.current); }, []);
  // Shutter bars close over the current screen, the battle swaps in behind
  // them, then they open onto the arena.
  // `pending` is the request that starts the battle. The shutter closes at once while it runs (and while the
  // battle's pictures are fetched), instead of the request finishing first and the shutter starting after it.
  function enterBattle(apply, pending = Promise.resolve(), route = false) {
    return new Promise((resolve, reject) => {
      let reduced = false;
      try {
        reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      } catch {}
      const work = Promise.resolve(pending).then(async (value) => {
        const state = value?.battle || (value?.events ? value : null);
        if (state) await Promise.race([warmForBattle(state), new Promise((r) => setTimeout(r, 1200))]);
        return value;
      });
      // Wild Explore keeps the classic shutters. They start while the
      // encounter is being fetched, rather than waiting to start a sweep.
      if (route === "hunt") {
        // Hunt has a short, stage-only wipe. Never use the root shutter here.
        if (!reduced) { uiSound("swoosh"); hapticPattern("swoosh"); }
        work.then(apply).then(resolve, reject);
        return;
      }
      if (route && route !== "wild" && (refreshedMotion() || refreshedMotionReduced())) {
        revealRouteBattle(work, apply, setShutter).then(resolve, reject);
        return;
      }
      if (reduced || (route === "wild" && refreshedMotionReduced())) {
        work.then((value) => {
          apply(value);
          resolve();
        }, reject);
        return;
      }
      uiSound("swoosh");
      hapticPattern("swoosh");
      const owner = ++shutterOwner.current;
      clearTimeout(shutterIdleTimer.current);
      const previous = battleEntryStage();
      setShutter("close");
      const closed = new Promise((r) => setTimeout(r, 460));
      const reopen = () => {
        if (owner !== shutterOwner.current) return;
        setShutter("open");
        shutterIdleTimer.current = setTimeout(() => {
          if (owner === shutterOwner.current) setShutter("idle");
        }, 560);
      };
      Promise.all([work, closed]).then(
        async ([value]) => {
          apply(value);
          // The network response isn't the first rendered frame. Keep the
          // existing shutter closed through the new arena's asset decode.
          // This avoids revealing a blank battlefield and then repainting it.
          await waitForBattleEntry(previous);
          reopen();
          resolve();
        },
        async (error) => {
          // Reverse only after the close completes, even for trainer/Frontier
          // errors. Otherwise the bars jump from partially closed to solid.
          await closed;
          reopen();
          reject(error);
        },
      ).catch(error => { reopen(); reject(error); });
    });
  }
  const avatarHold = useRef({ timer: 0, fired: false, x: 0, y: 0 });
  const [uiSounds, setUiSounds] = useState(uiSoundsEnabled);
  const [islandPet, setIslandPet] = useState(() => {
    try {
      return localStorage.getItem("rivals.islandPet") !== "off";
    } catch {
      return true;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem("rivals.islandPet", islandPet ? "on" : "off");
    } catch {}
  }, [islandPet]);
  const [palette, setPalette] = usePalette();
  const [colors, setColors] = useColors();
  // Where the Bag goes back to when it was opened from a shortcut (My Pokémon) instead of Home.
  const [bagReturn, setBagReturn] = useState(null);
  // Releasing Pokémon asks first: { ids, done } (done runs after a successful release).
  const [releaseAsk, setReleaseAsk] = useState(null);
  const [gatherAsk, setGatherAsk] = useState(null);
  const [tint, setTint] = useTint();
  useLayoutEffect(() => applyBattleBorder(), []);
  const [bagPokemon, setBagPokemon] = useState(null),
    [pendingGift, setPendingGift] = useState(null),
    [bagCategory, setBagCategory] = useState("All");
  const [evolutionBagAction, setEvolutionBagAction] = useState(null);
  const appIcon = useAppIcon(palette, colors.bg, (error) => notify(error, true));
  const shinyTip = useTip("shiny-hunt", { ready: false });
  const huntHold = useHoldTip(() => shinyTip.show());
  // Shiny hunting: after a few catches in a row of the tracked Pokémon the player is asked whether to skip the full
  // "Caught" screen (a short notice shows instead) until they change location or stop tracking. A shiny always gets it.
  const huntQuiet = useRef(null),
    huntDeclined = useRef(new Set()),
    huntAsk = useRef(null);
  // Teach a move (replacing one if the Pokémon knows four) and say so: "[Pokémon] learned [move]!"
  async function learnMove(id, { equipUnlocked, ...body }) {
    const mon = p?.party.find((c) => c.id === id);
    // A TM or HM teaches through the item route; a reorder only changes the move order.
    const next = body.item
      ? await api("items/teach", { id, item: body.item, replace: body.replace })
      : await api("pokemon/moves", { id, ...body });
    setP(next);
    if (body.order) return;
    // "Keep current moves" turns the offer down: nothing was learned, so there is nothing to announce.
    if (body.move && !body.dismiss && mon) {
      setDetailPanel(null);
      setMoveLearned({
        name: mon.nickname || speciesLabel(mon.species),
        species: mon.species,
        shiny: mon.shiny,
        equipped: equipUnlocked,
        moveId: body.move,
        move: catalog.moves[body.move]?.name || "a new move",
        forgot: body.replace ? catalog.moves[body.replace]?.name : "",
      });
    }
  }
  function showCatch(receipt, pl) {
    const mon = receipt?.pokemon,
      q = huntQuiet.current;
    if (!mon) return false;
    if (suppressCatch(q, mon, pl)) {
      const chain = pl.huntTarget ? chainCountFor(pl) : 0;
      pushNotice(`${mon.species} Lv. ${mon.level}${chain ? ` · chain ${chain}` : ""}`, { title: "Caught!", icon: "ball" });
      return false;
    }
    const offer = huntOffer(q, mon, pl, huntDeclined.current);
    if (offer) huntAsk.current = offer;
    setCatchSummary(receipt);
    return true;
  }

  const [guest, setGuest] = useState(() => {
    try {
      return ["guest", "simulated"].includes(
        localStorage.getItem("rivals.mode"),
      );
    } catch {
      return false;
    }
  });
  const guestClient = useRef(null);
  const [hasGuestSave, setHasGuestSave] = useState(() => {
    try {
      return !!localStorage.getItem("rivals.guest.v1");
    } catch {
      return false;
    }
  });
  const [token, setToken] = useState(getToken),
    [p, setP] = useState(null),
    [page, setPageState] = useState("home"),
    [ready, setReady] = useState(false),
    [restoreError, setRestoreError] = useState(""),
    [restoreAttempt, setRestoreAttempt] = useState(0),
    [busy, setBusy] = useState(false),
    [rewards, setRewards] = useState([]),
    [catchSummary, setCatchSummary] = useState(null),
    [huntPrompt, setHuntPrompt] = useState(null),
    [moveLearned, setMoveLearned] = useState(null),
    [battleLearnedQueue, setBattleLearnedQueue] = useState([]),
    [trainerCardOpen, setTrainerCardOpen] = useState(false),
    [authMode, setAuthMode] = useState(IN_APP && !getServerUrl() ? "guest" : "register"),
    [devModes, setDevModes] = useState(false),
    versionTaps = useRef({ n: 0, at: 0 }),
    [starter, setStarter] = useState("Bulbasaur"),
    [selected, setSelected] = useState(null),
    [collectionMode, setCollectionMode] = useState("party"),
    [battle, setBattle] = useState(null),
    [battleMenu, setBattleMenu] = useState("fight"),
    [battleActionError, setBattleActionError] = useState(""),
    [battleBagItem, setBattleBagItem] = useState(null),
    [rooms, setRoomList] = useState([]),
    [roomSync, setRoomSync] = useState("loading"),
    [roomId, setRoomId] = useState(null),
    [waitingFriendRoom, setWaitingFriendRoom] = useState(null),
    [friendEntryOffer, setFriendEntryOffer] = useState(null),
    [battleLobbies, setBattleLobbies] = useState([]),
    [lobbiesAvailable, setLobbiesAvailable] = useState(null),
    [roomPreviewAvailable, setRoomPreviewAvailable] = useState(false),
    [fullTeamRooms, setFullTeamRooms] = useState(false),
    [confirm, setConfirm] = useState(null),
    [confirmReset, setConfirmReset] = useState(false),
    [detailPanel, setDetailPanel] = useState(null),
    [movePokemon, setMovePokemon] = useState(null),
    [legacyStack, setLegacyStack] = useState([]),
    [idleRegion, setIdleRegion] = useState(null),
    [idleRecall, setIdleRecall] = useState(null),
    [settingsBack, setSettingsBack] = useState("friends"),
    [idleViewRequest, setIdleViewRequest] = useState(0),
    [lastExpeditionArea, setLastExpeditionArea] = useState(null),
    // Hunt mode: Run and "Next encounter" start another wild battle in the same place, so a shiny hunt goes from
    // battle to battle without going back to the location page.
    [huntMode, setHuntModeState] = useState(() => {
      try {
        return localStorage.getItem("rivals.huntMode") === "on";
      } catch {
        return false;
      }
    }),
    huntSession = useRef(null),
    [finishedHuntSummary, setHuntSummary] = useState(null),
    [huntPayoutError, setHuntPayoutError] = useState(""),
    [huntRetry, setHuntRetry] = useState(null),
    [huntHandoff, setHuntHandoff] = useState(null),
    [huntShutter, setHuntShutter] = useState("idle"),
    huntShutterCloseAt = useRef(null),
    huntShutterTimer = useRef(0),
    huntShutterOwner = useRef(0),
    huntPreviousStage = useRef(null),
    huntRevealWaiting = useRef(false),
    [huntHatchBreak, setHuntHatchBreak] = useState(false),
    [huntHatchError, setHuntHatchError] = useState(""),
    huntHatchHeld = useRef(false),
    huntNextPending = useRef(false),
    huntNextPendingAt = useRef(0),
    lastExplore = useRef(null),
    huntStarted = useRef(false),
    huntAfterCatch = useRef(false),
    [shinySafeguard, setShinySafeguard] = useState(null);
  const currentRoom = rooms.find((r) => r.id === roomId);
  const activeBattle = currentRoom?.battle || battle;
  const pyramidBattleEligibility=activeBattle?.tower?.facility==="pyramid"?(p?.tower?.pyramid?.run?.rewardEligible??activeBattle.tower.result?.rewardEligible):undefined;
  const pyramidBattleMode=typeof pyramidBattleEligibility==="boolean";
  // A presentation completion confirms the exact last event the stage has
  // played, not merely that a previous asynchronous animation has finished.
  // The key includes each visit so a callback from an unmounted field never
  // unlocks a new battle or a resumed battle that has not been drawn yet.
  const battleSerial = useRef(FIRST_SERIAL);
  battleSerial.current = nextBattleSerial(battleSerial.current, activeBattle);
  const introIdentity = `cue:${wildBattleSequence}:${battleSerial.current.serial}:${currentRoom?.id || ""}`;
  const stageIdentity = page === "battle" && activeBattle ? introIdentity : null;
  const stageVisit = useRef({ identity: null, sequence: 0 });
  if (stageVisit.current.identity !== stageIdentity)
    stageVisit.current = { identity: stageIdentity, sequence: stageVisit.current.sequence + 1 };
  const presentationKey = stageIdentity ? `${stageIdentity}:${stageVisit.current.sequence}` : null;
  const eventCursor = activeBattle?.events?.at(-1)?.id ?? -1;
  const awaitingPlayback = !!presentationKey && (playbackReceipt?.key !== presentationKey || playbackReceipt?.cursor !== eventCursor);
  const presenting = !!presentationKey && (stagePresenting || awaitingPlayback);
  // Keep the authoritative turn gated, but show the incoming Pokémon's
  // known moves once its switch has actually played, not after the foe's turn.
  // The preview contains only data from BEFORE the command, never future
  // damage/status/forceSwitch/ended state or the next request's disabled flags.
  const pendingPyramidSwitch = useRef(null);
  const [pyramidSwitchPreview, setPyramidSwitchPreview] = useState(null);
  const switchPreview = presenting && pyramidSwitchPreview?.key === presentationKey ? pyramidSwitchPreview : null;
  const reportPyramidSwitch = useCallback(receipt => {
    const pending = pendingPyramidSwitch.current;
    if (!pending || pending.key !== presentationKey || !Number.isFinite(receipt?.id) ||
      receipt.id <= pending.cursor || receipt.nick !== pending.nick) return;
    pendingPyramidSwitch.current = null;
    setPyramidSwitchPreview(pending);
  }, [presentationKey]);

  const reportStagePresentation = useCallback((value, completedCursor) => {
    const visit = stageVisit.current;
    if (!presentationKey || presentationKey !== `${visit.identity}:${visit.sequence}`) return;
    setPresenting(value);
    if (!value && completedCursor != null)
      setPlaybackReceipt(previous => previous?.key === presentationKey && previous.cursor === completedCursor
        ? previous : { key: presentationKey, cursor: completedCursor });
  }, [presentationKey]);
  // Never place a blocking reward dialog over an authoritative live encounter.
  const huntSummary = p?.encounter ? null : finishedHuntSummary;
  const shinySafeguardRef = useRef(null);
  const [recentBagRanks, setRecentBagRanks] = useState({});
  useEffect(() => {
    if (!p) return;
    const next = rememberBagInventory(p);
    setRecentBagRanks((current) => {
      const ids = Object.keys(next);
      return ids.length === Object.keys(current).length && ids.every((id) => next[id] === current[id])
        ? current : next;
    });
  }, [p?.trainerId, p?.name, p?.guest, p?.simulated, p?.items, p?.balls, p?.great, p?.ultra, p?.master, p?.idleExpedition?.ultra, p?.idleSecond?.ultra]);
  const [huntIntro, setHuntIntro] = useState(false);
  const closeHuntIntro = () => {
    setHuntIntro(false);
    try {
      localStorage.setItem("rivals.huntIntroSeen", "1");
    } catch {}
  };
  const setHuntMode = (on) => {
    setHuntModeState(on);
    if (on && battle?.kind === "wild" && !battle.ended && p?.encounter && (!huntSession.current || huntSession.current.finished)) {
      lastExplore.current ||= { areaId: p.expeditionLocation, method: p.encounter?.method };
      beginHuntBattle(p.expeditionLocation, p);
    }
    if (huntSession.current && !huntSession.current.finished) saveHuntSession({ ...huntSession.current, stopping: !on });
    if (on) {
      try {
        if (!localStorage.getItem("rivals.huntIntroSeen")) setHuntIntro(true);
      } catch {}
    }
    try {
      localStorage.setItem("rivals.huntMode", on ? "on" : "off");
    } catch {}
  };

  const huntStorageKey = p?.trainerId ? `rivals.huntSession.v1:${p.trainerId}` : null;
  function saveHuntSession(session) {
    huntSession.current = session;
    try { if (huntStorageKey) session ? localStorage.setItem(huntStorageKey, JSON.stringify(session)) : localStorage.removeItem(huntStorageKey); } catch {}
  }
  function resumeHuntBeforePayout(session, player) {
    const resumed = reopenHuntForEncounter(session, player);
    if (!resumed) return false;
    saveHuntSession(resumed);
    // Finish this encounter manually; do not launch another automatic Hunt.
    setHuntModeState(false);
    try { localStorage.setItem("rivals.huntMode", "off"); } catch {}
    if (resumed.location) {
      lastExplore.current = resumed.location;
      const areaId = resumed.location.areaId;
      setLastExpeditionArea({ areaId, region: areaFor(areaId)?.region || "kanto" });
    }
    setHuntSummary(null);
    setHuntPayoutError("");
    setHuntRetry(null);
    closeHuntHatchBreak();
    resetHuntField();
    setHuntHandoff(null);
    setBattleResult(null);
    setGrowth(null);
    setPage("battle");
    return true;
  }
  useEffect(() => {
    huntHatchHeld.current = false;
    setHuntHatchBreak(false);
    setHuntHatchError("");
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(huntStorageKey)); } catch {}
    huntSession.current = saved && saved.owner === p?.trainerId && Array.isArray(saved.records) ? saved : null;
    if (resumeHuntBeforePayout(huntSession.current, p)) return;
    const bank = p?.huntRewardBank;
    if (!huntSession.current && bank && !p?.encounter) {
      const areaId = bank.location?.areaId || p.expeditionLocation;
      const resumable = !!(huntMode && areaId && !bank.ready);
      saveHuntSession({
        ...newHuntSession(p.trainerId, areaFor(areaId)?.name || areaId),
        location: bank.location || { areaId },
        current: { key: bank.id, settled: true },
        finished: !resumable,
      });
    }
    if (bank?.ready && !p?.encounter) {
      if (huntSession.current && !huntSession.current.finished) saveHuntSession({ ...huntSession.current, finished: true });
      if (huntMode) setHuntMode(false);
    }
    if (!huntSession.current && huntMode && p?.encounter) {
      lastExplore.current = { areaId: p.expeditionLocation, method: p.encounter.method };
      beginHuntBattle(p.expeditionLocation, p);
    }
    if (huntSession.current?.location) {
      lastExplore.current = huntSession.current.location;
      const areaId = huntSession.current.location.areaId;
      setLastExpeditionArea({ areaId, region: areaFor(areaId)?.region || "kanto" });
    }
    if (huntMode && huntSession.current?.hatchBreak && !p?.encounter &&
        !huntSession.current.finished && !huntSession.current.stopping && huntSession.current.location?.areaId) {
      huntHatchHeld.current = true;
      setHuntHatchBreak(true);
      setHuntRetry(null);
      setPage("battle");
    } else if (huntSession.current?.current && !p?.encounter && !huntSession.current.finished) {
      if (huntMode && !huntSession.current.stopping && huntSession.current.location?.areaId) {
        // The server may have saved the catch before the client could mark its local result as settled.
        // Keep the recorded Hunt data, reconcile from server state, and never invent a catch.
        const count = chainCountFor(p);
        setHuntRetry(count ? `Your ${speciesLabel(p.huntTarget)} chain is saved at ${count.toLocaleString()}. Continue when you’re ready.` :
          "Your previous battle is no longer active. Continue when you’re ready.");
        setPage("battle");
      } else if (huntSession.current.current.settled || bank) {
        saveHuntSession({ ...huntSession.current, finished: true });
        setHuntMode(false);
      }
    }
    setHuntPayoutError("");
    setHuntSummary(huntSession.current?.finished ? huntSession.current : null);
  }, [huntStorageKey]);
  // If the response to an in-flight next encounter arrives after Hunt was
  // stopped, retain the earned bank and let that encounter finish first.
  useEffect(() => {
    if (finishedHuntSummary && p?.encounter) resumeHuntBeforePayout(finishedHuntSummary, p);
  }, [finishedHuntSummary, p?.encounter?.id, p?.trainerId]);
  const liveBattleRef = useRef(false);
  useEffect(() => () => { huntShutterOwner.current++; clearTimeout(huntShutterTimer.current); }, []);
  function closeHuntField() {
    if (huntShutterCloseAt.current !== null || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    clearTimeout(huntShutterTimer.current);
    huntShutterOwner.current++;
    huntRevealWaiting.current = false;
    huntPreviousStage.current = battleEntryStage();
    huntShutterCloseAt.current = performance.now();
    setHuntShutter("close");
  }
  function revealHuntWhenDrawn() {
    if (huntShutterCloseAt.current === null || huntRevealWaiting.current) return;
    huntRevealWaiting.current = true;
    const owner = huntShutterOwner.current;
    const previous = huntPreviousStage.current;
    // The intro starts before Phaser's first rendered frame. Reopening then
    // flashes the empty stage. Wait for the fresh canvas, not the intro flag.
    waitForBattleEntry(previous || battleEntryStage()).then(() => {
      if (huntShutterOwner.current === owner) openHuntField();
    });
  }
  function openHuntField() {
    const started = huntShutterCloseAt.current;
    if (started === null) return;
    const owner = huntShutterOwner.current;
    huntShutterCloseAt.current = null;
    huntRevealWaiting.current = false;
    huntPreviousStage.current = null;
    clearTimeout(huntShutterTimer.current);
    const reveal = () => {
      if (huntShutterOwner.current !== owner) return;
      setHuntShutter("open");
      huntShutterTimer.current = setTimeout(() => {
        if (huntShutterOwner.current === owner) setHuntShutter("idle");
      }, HUNT_SHUTTER_MS);
    };
    const remaining = HUNT_SHUTTER_MS - (performance.now() - started);
    if (remaining > 0) huntShutterTimer.current = setTimeout(reveal, remaining);
    else reveal();
  }
  function resetHuntField() {
    huntShutterOwner.current++;
    clearTimeout(huntShutterTimer.current);
    huntShutterCloseAt.current = null;
    huntPreviousStage.current = null;
    huntRevealWaiting.current = false;
    setHuntShutter("idle");
  }
  function beginHuntBattle(areaId, before) {
    let session = huntSession.current;
    if (!session || session.finished || session.owner !== p.trainerId)
      session = newHuntSession(p.trainerId, areaFor(areaId)?.name || areaId);
    saveHuntSession({ ...session, location: lastExplore.current || { areaId, method: p.encounter?.method }, current: { key: `${Date.now()}-${Math.random()}`, settled: false } });
  }
  function settleHuntBattle(outcome, before, after, caught = null, spentBall = null) {
    const session = huntSession.current;
    if (!session?.current || session.current.settled || session.owner !== p.trainerId) return;
    const rewardBefore = huntRewardBaseline(before, spentBall, BALL_FIELDS[spentBall]);
    const next = recordHuntBattle(session, session.current.key, outcome, before, after, battleRewardGroups(rewardBefore, after), caught);
    saveHuntSession({ ...next, current: { ...next.current, settled: true } });
  }
  function endHuntSession() {
    closeHuntHatchBreak();
    resetHuntField();
    setHuntHandoff(null);
    const session = huntSession.current;
    setHuntRetry(null);
    setHuntMode(false);
    const player = playerNow.current;
    if (!session?.records.length && !player?.huntRewardBank) return;
    const finished = { ...(huntSession.current || newHuntSession(player.trainerId, areaFor(player.expeditionLocation)?.name)), finished: true };
    saveHuntSession(finished);
    setHuntPayoutError("");
    setHuntSummary(finished);
    setBattleResult(null);
    setGrowth(null);
  }
  function queueBattleLearned(before, after) {
    if (before.party === after.party) return;
    const beforeById = new Map((before.party || []).map((mon) => [mon.id, mon]));
    const learned = (after.party || []).flatMap((mon) => {
      const old = beforeById.get(mon.id);
      return old ? (mon.moves || []).filter((m) => !(old.moves || []).some((o) => o.id === m.id)).map((m) => ({
        name: mon.nickname || speciesLabel(mon.species), species: mon.species, shiny: mon.shiny, moveId: m.id, move: m.name,
      })) : [];
    });
    if (learned.length) setBattleLearnedQueue((q) => [...q, ...learned]);
  }
  useEffect(() => {
    if (busy || presenting || moveLearned || !battleLearnedQueue.length) return;
    setMoveLearned(battleLearnedQueue[0]);
    setBattleLearnedQueue((q) => q.slice(1));
  }, [busy, presenting, moveLearned, battleLearnedQueue]);
  // Hunt owns a separate hatch break at the next-encounter boundary, not a popup on a live round.
  // Normal hatch rules may suppress a popup (e.g. for an idle report) and must never gate Hunt itself.
  const eggHatching = !!p?.eggs?.hatched?.length;
  const huntInBattle = page === "battle" && (!!growth?.hunt || !!huntRetry || (huntMode && battle?.kind === "wild"));
  // The receipt dialogs defer to the idle report. A battle result must not wait for
  // dialogs that cannot be opened here; their receipts remain queued in the save.
  const idleReportPending = !!p?.idleSummary && !p.idleSummary.acknowledged;
  const hatchInterruptsResult = eggHatching && !huntInBattle && !idleReportPending;
  const evolutionInterruptsResult = !!p?.evolutionEvents?.length && !idleReportPending;
  const pendingBattleMoves = !!p?.party.some((mon) => mon.pendingMoves?.length);
  useEffect(() => {
    if (!growth?.hunt || busy || presenting || (pendingBattleMoves && !idleReportPending) || moveLearned || battleLearnedQueue.length || evolutionInterruptsResult || hatchInterruptsResult || huntSummary || huntRetry) return;
    if (huntMode && !huntSession.current?.stopping) huntAdvanceCatch();
    else endHuntSession();
  }, [growth, busy, presenting, pendingBattleMoves, moveLearned, battleLearnedQueue.length, huntMode, huntSummary, huntRetry, idleReportPending, evolutionInterruptsResult, hatchInterruptsResult]);

  function claimReadyQuests() {
    return run(async () => {
        if (p.rewardClaimsVersion >= 1) {
          const result = await api("quests/claim-all", { mode: "journal", dailyKey: p.quests.daily.key, weeklyKey: p.quests.weekly.key });
          setP(result.player);
          if (result.claimed.length)
            showRewards(p, result.player, "Research rewards", [], null, result.claimed.slice(0, 6).map(({id, period, key}) => questSprite(id, getAvatar(), `${period}:${key}`)));
          return;
        }
        // Collect every ready daily and weekly reward, then
        // show one combined result.
        const fresh = (x) => JSON.parse(JSON.stringify(x));
        let cur = p;
        const sprites = [];
        for (const period of ["daily", "weekly"]) {
          const ready = questGoals(fresh(cur), period).filter(
            (g) =>
              g.value >= g.target &&
              !cur.quests[period].claimed.includes(g.id),
          );
          for (const g of ready) {
            cur = await api("quests/claim", {
              period,
              key: cur.quests[period].key,
              id: g.id,
            });
            sprites.push(questSprite(g.id, getAvatar(), `${period}:${cur.quests[period].key}`));
          }
        }
        if (cur === p) return;
        setP(cur);
        showRewards(p, cur, "Research rewards", [], null, sprites.slice(0, 6));
      });
  }

  setOpenAvatarRegions(openRegionsOf(p)); // a region's trainer pictures unlock with the region (simulated accounts have them all)
  useEffect(() => {
    const q = huntQuiet.current;
    if (q && (p?.huntTarget !== q.target || p?.expeditionLocation !== q.area)) {
      huntQuiet.current = null;
      pushNotice("Catch screens are back.", { icon: "ball" });
    }
  }, [p?.huntTarget, p?.expeditionLocation]);
  // Tell the player when a shiny chain ends (running, knocking the Pokémon out, losing, catching something else or
  // switching target), whatever screen they are on, so it never ends silently.
  const prevChain = useRef(null);
  useEffect(() => {
    const n = p?.huntTarget ? chainCountFor(p) : 0,
      prev = prevChain.current;
    if (prev && prev.id === p?.trainerId && prev.n > 0 && n === 0) {
      pushNotice(`Your chain of ${prev.n} ${prev.species} ended.`, { title: "Chain ended", icon: "battle" });
    }
    prevChain.current = p ? { id: p.trainerId, n, species: p.huntTarget } : null;
  }, [p?.huntChain?.count, p?.huntChain?.species, p?.huntTarget, p?.trainerId]);
  const online = useServerStatus();
  const serverUrl = useServerUrl();
  const onDevice = IN_APP && !serverUrl;
  const authModes = [
    ...(onDevice ? [] : ["register", "login"]),
    // Browser visitors can try a local guest adventure before creating an account.
    // Connected native apps retain the existing hidden test entry.
    ...(!IN_APP || onDevice || devModes ? ["guest"] : []),
    ...(devModes ? ["simulated"] : []),
  ];
  // Remember each page's scroll so a back navigation returns to the same spot
  // instead of jumping to the top.
  const scrollMemory = useRef({});
  const pageNow = useRef(page);
  const mainSurface = useRef(null);
  const surfaceMotion = useRef(null);
  const pendingSurfaceMotion = useRef(null);
  useEffect(() => {
    const cancel = () => surfaceMotion.current?.cancel();
    const pauseForEditor = () => { if (keyboardIsUp() || editingText()) cancel(); };
    const pauseWhenHidden = () => { if (document.hidden) cancel(); };
    const unsubscribe = subscribeToRefreshedMotion(() => { if (!refreshedMotion()) cancel(); });
    window.addEventListener("resize", cancel);
    document.addEventListener("focusin", pauseForEditor);
    document.addEventListener("visibilitychange", pauseWhenHidden);
    window.visualViewport?.addEventListener("resize", pauseForEditor);
    return () => {
      unsubscribe();
      window.removeEventListener("resize", cancel);
      document.removeEventListener("focusin", pauseForEditor);
      document.removeEventListener("visibilitychange", pauseWhenHidden);
      window.visualViewport?.removeEventListener("resize", pauseForEditor);
    };
  }, []);
  const catchFanfareTimer = useRef(null);
  const battleTabDeparture = useRef(0);
  function scheduleCatchFanfare(departure) {
    if (departure !== battleTabDeparture.current) return;
    clearTimeout(catchFanfareTimer.current);
    catchFanfareTimer.current = setTimeout(playCatchFanfare, 80);
  }
  // Restore by trainer before paint; no filter or preference crosses trainer/server boundaries.
  const collectionOwner = p?.trainerId
    ? JSON.stringify([p.simulated ? "simulated" : guest ? "guest" : getServerUrl() || "account", p.trainerId])
    : null;
  useLayoutEffect(() => { loadCollectionOwner(collectionOwner); }, [collectionOwner]);
  const pokemonPositionRef = useRef(null);
  const capturePokemonPosition = (current = pageNow.current) => {
    const view = pokemonPositionRef.current;
    if (!view || view.page !== current ||
        (current === "pokedex" && tabMemory.current.pokedex)) return;
    rememberPokemonTab({ scrolls: { [view.section]: window.scrollY } });
  };
  // Persist after scrolling settles, and flush synchronously on navigation,
  // backgrounding or a reload. Only the visible, non-picker root view counts.
  const capturePokemonPositionRef = useRef(capturePokemonPosition);
  capturePokemonPositionRef.current = capturePokemonPosition;
  useEffect(() => {
    let timer;
    const save = () => { clearTimeout(timer); capturePokemonPositionRef.current(); };
    const scrolled = () => {
      clearTimeout(timer);
      timer = setTimeout(save, 180);
    };
    const hidden = () => { if (document.hidden) save(); };
    window.addEventListener("scroll", scrolled, { passive: true });
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", scrolled);
      window.removeEventListener("pagehide", save);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, []);
  const welcomeBack = useWelcomeBack(p, collectionOwner);
  const [welcomeHatchReview, setWelcomeHatchReview] = useState(false);
  useEffect(() => { if (page !== "eggs") setWelcomeHatchReview(false); }, [page]);
  const restoreScroll = useRef(false);
  const dexLocationReturn = useRef(null);
  const returnedDexDetail = useRef(null);
  useEffect(() => {
    if (page === "pokedex") returnedDexDetail.current = null;
  }, [page]);
  function openFromDex(destination, detail) {
    dexLocationReturn.current = { detail, previousArea: lastExpeditionArea, previousPosition: tabMemory.current.explore };
    setLastExpeditionArea(destination);
    setPage("explore");
  }
  function backToDex() {
    const origin = dexLocationReturn.current;
    if (!origin) return;
    dexLocationReturn.current = null;
    returnedDexDetail.current = origin.detail;
    setLastExpeditionArea(origin.previousArea);
    tabMemory.current.explore = origin.previousPosition;
    goBack("pokedex");
  }
  const trainerCardReturn = useRef(null);
  const trainerCardOpener = useRef(null);
  const trainerSettingsOrigin = useRef(null);
  function showTrainerCard(event) {
    trainerCardOpener.current = event?.currentTarget || document.activeElement;
    trainerCardReturn.current = null;
    setTrainerCardOpen(true);
  }
  function closeTrainerCard() {
    trainerCardReturn.current = null;
    const opener = trainerCardOpener.current;
    trainerCardOpener.current = null;
    setTrainerCardOpen(false);
    requestAnimationFrame(() => { if (opener?.isConnected) opener.focus({preventScroll:true}); });
  }
  // The pages visited on the way here, so Back always returns to the page you came from. A tab press starts a fresh trail;
  // going to a page already on the trail returns to it (dropping what was after it); anything else adds the page you left.
  const nav = useRef(null);
  nav.current ??= createNavHistory();
  const navStack = { get current() { return nav.current.trail; } };
  const backing = useRef(false);
  // One-shot destination for the explicit post-battle Castle service desk action.
  const frontierDeskArrival = useRef(false);
  function setPage(next, opts = {}) {
    navigationEpoch.current++;
    resumeRoom.current = null;
    const current = pageNow.current;
    const target = nav.current.go(current, next, { tab: !!opts.tab, back: backing.current || !!opts.back });
    frontierDeskArrival.current = target === "frontier" && opts.castleDesk === true;
    // A queued scroll event can arrive after the next page has changed the
    // document height. Save the outgoing position before React swaps pages.
    if (target !== current) {
      if (opts.tab) resetUnrememberedCollection();
      pendingSurfaceMotion.current = null;
      if (refreshedMotion() && p && current !== "battle" && target !== "battle" &&
          !backing.current && !opts.back && !keyboardIsUp() && !editingText() &&
          !document.documentElement.hasAttribute("data-push-transition")) {
        pendingSurfaceMotion.current = target;
      }
      pendingTradeOpen.current = null;
      capturePokemonPosition(current);
      scrollMemory.current[current] = window.scrollY;
      // Leaving any page fades out whatever battle music or catch fanfare is still going (after a win or a catch the app
      // may already be on another page while it plays), and cancels a fanfare that has not started yet.
      clearTimeout(catchFanfareTimer.current);
      stopBattleAudio();
    }
    if (opts.tab) {
      dexLocationReturn.current = null;
      returnedDexDetail.current = null;
    }
    if (opts.tab || !SETTINGS_PAGES.includes(target)) trainerSettingsOrigin.current = null;
    pageNow.current = target;
    setPageState(target);
  }
  // Back to the page this one was opened from; `fallback` is used only when there is no trail (a tab page, or a fresh start).
  const goBack = (fallback) => {
    restoreScroll.current = true;
    setTimeout(() => (restoreScroll.current = false), 600);
    setPage(fallback, { back: true });
  };
  const openLegacy = (type, pokemonId) => {
    setLegacyStack([{type,pokemonId,from:page}]);
    setPage("trainer-legacy");
  };
  const backLegacy = () => {
    if(legacyStack.length>1) {setLegacyStack(stack=>stack.slice(0,-1)); return;}
    const origin=legacyStack[0];
    setLegacyStack([]);
    goBack(origin?.from || "home");
  };
  const PAGE_NAMES = { home: "Home", collection: "My Pokémon", mart: "Poké Mart", explore: "Expeditions", friends: "Battles", "battle-stats": "Battle Stats", rivalry: "Head-to-head", frontier: "Battle Frontier", pyramid: "Battle Pyramid", "pyramid-hub":"Battle Pyramid", "world-tournament": "World Tournament", "frontier-rewards": "Frontier Rewards", "frontier-passport": "Frontier Passport", "frontier-rankings": "Friend Rankings", builds: "Competitive Teams", items: "Items", "pokemon-detail": "Pokémon", eggs: "Eggs", daycare: "Day Care", account: "Settings", research: "Journal", "research-points": "Research", goals: "Goals", pokedex: "Pokédex", trade: "Trade", battle: "Battle" };
  // "Back to <the page you came from>".
  const backLabel = (fallback) => {
    const from = navStack.current.at(-1);
    return from && PAGE_NAMES[from] ? `Back to ${PAGE_NAMES[from]}` : fallback;
  };
  useLayoutEffect(() => {
    pageNow.current = page;
    const section = page === "collection" && !pendingGift ? collectionMode : page === "pokedex" ? "dex" : null;
    const remember = collectionPreferences().rememberTab;
    const dexReturn = page === "pokedex" && returnedDexDetail.current;
    const saved = remember && section && !dexReturn ? getPokemonTabMemory().scrolls[section] : null;
    window.scrollTo(0, saved ?? (restoreScroll.current ? scrollMemory.current[page] || 0 : 0));
    if (page === "frontier" && frontierDeskArrival.current) {
      frontierDeskArrival.current = false;
      const desk = document.querySelector(".frontier-facilities .castle-desk");
      const header = document.querySelector(".frontier-facilities > .subpage-heading");
      if (desk) {
        // The ordinary Frontier overview resets to the top; this explicit action
        // instead lands at the desk after the new page is mounted, before paint.
        const safeTop = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--safe-top")) || 0;
        const sticky = header && getComputedStyle(header).position === "sticky";
        const gap = sticky ? Math.max(safeTop, header.getBoundingClientRect().bottom) + 8 : Math.max(6, safeTop) + 8;
        window.scrollTo({ top: Math.max(0, window.scrollY + desk.getBoundingClientRect().top - gap), behavior: "instant" });
      }
    }
    pokemonPositionRef.current = collectionOwner && section ? { page, section, owner: collectionOwner } : null;
    if (section && collectionOwner) rememberPokemonTab({ section });
    restoreScroll.current = false;
  }, [page, collectionMode, pendingGift, collectionOwner]);
  useLayoutEffect(() => {
    surfaceMotion.current?.cancel();
    const intended = pendingSurfaceMotion.current;
    pendingSurfaceMotion.current = null;
    const node = mainSurface.current;
    if (refreshedMotion() && intended === page && node?.animate) {
      // Tabs and ordinary pages arrive on their final grid. Keep directional
      // travel for the explicit full-page push and interactive back gesture.
      const a = node.animate([{ opacity: .92 }, { opacity: 1 }],
        { duration: 150, easing: "ease-out" });
      surfaceMotion.current = a;
      return () => a.cancel();
    }
  }, [page]);
  const topbar = useRef(null);
  const hasTopbarPlayer = !!p;
  useLayoutEffect(() => {
    const el = topbar.current;
    if (!el) return;
    const syncTopbarInset = () => {
      const height = el.offsetHeight;
      el.parentElement?.style.setProperty("--rivals-topbar-height", height ? `${height}px` : "var(--safe-top)");
    };
    // Leaving or returning to Home changes whether the bar is in the layout.
    // Set the destination’s sticky inset before its first paint, not later in
    // the observer callback. The observer still catches rotations/font sizing.
    syncTopbarInset();
    if (typeof ResizeObserver === "undefined") return;
    const resize = new ResizeObserver(syncTopbarInset);
    resize.observe(el);
    return () => resize.disconnect();
  }, [ready, page, hasTopbarPlayer]);
  const lock = useRef(false);
  // Set while a quiet save holds the lock (the idle expedition refresh, a party move). The buttons stay lit
  // during those, so a tap must wait its turn rather than be refused.
  const quietSave = useRef(null);
  async function quietly(work) {
    let done;
    lock.current = true;
    quietSave.current = new Promise((resolve) => (done = resolve));
    try {
      await work();
    } finally {
      lock.current = false;
      quietSave.current = null;
      done();
    }
  }
  const serverPartyRevisions = useRef(new WeakMap());
  const playerNow = useRef(null); // the newest player data, for code that waits before it runs
  playerNow.current = p;
  const [nicknameEditing, setNicknameEditing] = useState(false);
  const [daycarePair, setDaycarePair] = useState(0);
  const [setup, setSetup] = useState(null);
  const currentSetupLobby=setup?.kind==="lobby"?(battleLobbies.find(room=>room.id===setup.room.id)||setup.room):null;
  const setupOrderLocked=!!(currentSetupLobby&&(
    currentSetupLobby.phase!==setup.room.phase||
    currentSetupLobby.seats?.some(seat=>seat.name===p?.name&&seat.ready)||
    (setup.room.phase==="roster"&&currentSetupLobby.myRosterLocked)||
    rooms.some(room=>room.id===setup.room.id&&room.battle)
  ));
  const [pendingNoticeScreen, setPendingNoticeScreen] = useState(null);
  const [daycareNoticeFocus, setDaycareNoticeFocus] = useState(null);
  const [battleInviteFocus, setBattleInviteFocus] = useState(null);
  const focusedInvite = useRef(null);
  const [daycareSide, setDaycareSide] = useState(null);
  const [daycareReplacing, setDaycareReplacing] = useState(null);
  const daycareFocusOnReturn = useRef(null);
  const returnFromDaycarePicker = () => {
    daycareFocusOnReturn.current = `${daycarePair}-${daycareSide}`;
    goBack("daycare");
  };
  useLayoutEffect(() => {
    if (page !== "daycare" || !daycareFocusOnReturn.current) return;
    const selector = `[data-daycare-slot-target="${daycareFocusOnReturn.current}"]`;
    const frame = requestAnimationFrame(() => {
      const slot = mainSurface.current?.querySelector(selector);
      if (slot && !slot.disabled) {
        daycareFocusOnReturn.current = null;
        slot.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [page, busy]);
  useEffect(() => {
    if (page !== "daycare" && page !== "daycare-pick") daycareFocusOnReturn.current = null;
  }, [page]);
  const [crashTest, setCrashTest] = useState(false);
  const [goalFocus, setGoalFocus] = useState(null);
  // The Poké Mart: the page it was opened from (Back returns there) and the section it opens on.
  const [martReturn, setMartReturn] = useState(null);
  const [martSection, setMartSection] = useState("all");
  const [martSearch, setMartSearch] = useState("");
  const [bagTradeItem, setBagTradeItem] = useState(null);
  const [bagCountReceipt, showBagCountReceipt, clearBagCountReceipt] = useConfirmedReceipt(700);
  useEffect(() => { if (page !== "items") { setBagTradeItem(null); clearBagCountReceipt(); } }, [page]);
  // A newer room action (move, join, leave) always wins over an older background read.
  const roomRead = useRef(null);
  const friendRead = useRef(null);
  const restoreRoom = useRef(false);
  const retryRooms = useRef(null);
  function setRooms(next) {
    roomRead.current = null;
    restoreRoom.current = false;
    if (Array.isArray(next)) setRoomSync("ready");
    setRoomList(next);
  }
  const roomListNow = useRef(rooms);
  roomListNow.current = rooms;
  const lobbyActive = battleLobbies.some(r => r.joined);
  useEffect(() => {
    if (page !== "home") setHomeEdit(false);
  }, [page]);
  // Trapping is battle narration, not a second alert in the command tray.
  // Preserve the usual control alert for other errors (network, result saves, etc.).
  const switchLockMessage = /^Your Pokémon is trapped and can[’']t switch out\./.test(battleActionError) ? battleActionError : "";
  const commandActionError = switchLockMessage ? "" : battleActionError;
  // The native and web soundtrack select the same regional victory cue.
  const audioRegion = areaFor(p?.expeditionLocation)?.region || p?.currentRegion || "kanto";
  useLayoutEffect(() => { setBattleAudioRegion(audioRegion); }, [audioRegion]);
  const battleLowHp = page === "battle" && activeInRedHp(activeBattle);
  useEffect(() => {
    if (!presenting || !battleLowHp) setLowHpMusic(battleLowHp);
  }, [battleLowHp, presenting, prefs.lowHpMusic]);
  const endedFrontier = !!(activeBattle?.ended && activeBattle.tower);
  const showFrontierResult = endedFrontier && !presenting;
  const friendBattle = !!currentRoom?.battle;
  const normalizedFriendBattle = friendBattle || activeBattle?.kind === "simulated-friend";
  const nextLocation = !normalizedFriendBattle && battleResult ? nextLocationTrainer(p,activeBattle) : null;
  const nextLocationBlocked=busy||presenting||(!idleReportPending&&pendingBattleMoves)||moveLearned||battleLearnedQueue.length>0||evolutionInterruptsResult||hatchInterruptsResult;

  const inWildHunt = page === "battle" && activeBattle?.kind === "wild" && !normalizedFriendBattle &&
    (huntMode || !!growth?.hunt || !!huntRetry || !!huntSummary || !!huntHandoff);
  // A normal battle's settled result is still actionable if Hunt is switched on here.
  // Never freeze that manual receipt just because the finished battle has ended.
  const manualWildResult = !growth?.hunt && (!!battleResult || (activeBattle?.ended && resultShown.current && !huntHandoff && !huntRetry && !huntSummary));
  const holdHuntControls = inWildHunt && (busy || presenting || (activeBattle.ended && !manualWildResult) || !!growth?.hunt || !!huntRetry ||
    !!huntSummary || huntHandoff === "loading" || (huntHandoff === "opening" && (battleIntro || huntShutter !== "idle")));
  useLayoutEffect(() => {
    if (page !== "battle") resetHuntField();
    else if (huntHandoff === "opening") revealHuntWhenDrawn();
    if (huntHandoff === "opening" && (page !== "battle" || !holdHuntControls)) setHuntHandoff(null);
  }, [page, huntHandoff, battleIntro, huntShutter, holdHuntControls]);
  const showSoloBreakdown = !presenting && activeBattle?.ended && activeBattle.kind !== "wild" && facilityOf(activeBattle)!=="pyramid" &&
    !normalizedFriendBattle && (showFrontierResult || (battleResult && (battleResult.showingRewards || !growth?.stats?.length)));
  // Fix the pace for friend battles, including the simulated friend formats, without changing saved settings.
  // Set it before the stage mounts so the opening animations use the same pace as the rest of the battle.
  const pacingForced = page === "battle" && (normalizedFriendBattle || ["ffa", "quads"].includes(activeBattle?.format));
  setForcedPacing(pacingForced);
  useEffect(() => {
    // Anything already mounted re-reads the preferences when the override turns on or off.
    window.dispatchEvent(new Event("rivals:preferences"));
  }, [pacingForced]);
  liveBattleRef.current = !!activeBattle && !activeBattle.ended;
  // Ordinary wild encounters share the outer cartridge viewport and shutter.
  // Only its keyed SingleBattle changes. Previously the keyed intro wrapper
  // also remounted the shutter, replaying the closing animation on every hunt.
  // Capture the cue type once per battle so a legendary's title sequence
  // never changes identity when its first turn or capture completes.
  const introScreen = useRef(null);
  if (activeBattle && introScreen.current?.identity !== introIdentity) {
    introScreen.current = { identity: introIdentity, key: activeBattle.kind === "wild" && !normalizedFriendBattle && !p?.encounter?.legendaryQuest ? "cue:ordinary-wild" : introIdentity };
  }
  const introScreenKey = introScreen.current?.key || introIdentity;
  const appUpdate = useAppUpdate({ hold: huntHatchBreak || changedOpen || (page === "battle" && !!activeBattle && !activeBattle.ended) });
  const freshMotionOptIn = useRefreshedMotionOptIn();
  useLayoutEffect(syncRefreshedMotion, [appUpdate.channel]);
  const menuPreview = useMenuPreview(appUpdate.channel);
  // Report only the signed-in account's selected branch; an older server can silently decline.
  const branchReportQueue = useRef(Promise.resolve());
  useEffect(() => {
    if (!token || !p?.trainerId || p.simulated || guest || !getServerUrl()) return;
    let cancelled = false;
    const report = () => {
      if (document.hidden) return;
      branchReportQueue.current = branchReportQueue.current.catch(() => {}).then(async () => {
        const payload = !cancelled && giftDeskBranchReport(appUpdate.channel);
        if (payload) await api("gift-desk/channel", payload, token).catch(() => {});
      });
    };
    report();
    document.addEventListener("visibilitychange", report);
    return () => { cancelled = true; document.removeEventListener("visibilitychange", report); };
  }, [token, p?.trainerId, p?.simulated, guest, appUpdate.channel]);
  // While an encounter or battle is in progress the Battle tab is that battle.
  const parallelFrontierBattle=!!(p?.frontierParallelVersion===1&&!friendBattle&&activeBattle?.tower&&!activeBattle.ended&&battle?.frontierToken);
  const battleInProgress =
    !!p?.encounter || (!!activeBattle && !activeBattle.ended);
  // "battle" is a live arena or a deliberate Hunt pause, not a destination
  // for an empty Battles tab. A stale route or a vanished room must not mount
  // the retired practice screen. Redirect before paint; keep in-flight
  // encounters and Hunt handoffs on the arena until their data arrives.
  const arenaWithoutBattle = page === "battle" && !!p && !activeBattle && !huntRetry && !huntHatchBreak;
  const restoreArena = arenaWithoutBattle && !!p?.encounter && !busy && !huntHandoff;
  const arenaHomeTeam = arenaWithoutBattle ? p.party.filter(c => p.teamIds?.includes(c.id) && !idleAwayIds(p).has(c.id)) : [];
  const arenaPartyFainted = arenaHomeTeam.length > 0 && arenaHomeTeam.every(c => c.condition?.hp === 0);
  const [arenaRestoreError, setArenaRestoreError] = useState("");
  const [arenaRestoreAttempt, setArenaRestoreAttempt] = useState(0);
  useLayoutEffect(() => {
    if (arenaWithoutBattle && !p?.encounter && !busy && !huntHandoff)
      setPage("friends", { tab: true });
  }, [arenaWithoutBattle, !!p?.encounter, busy, huntHandoff]);
  useEffect(() => {
    if (!restoreArena) { setArenaRestoreError(""); return; }
    let cancelled = false;
    const owner = p.trainerId || p.name;
    const stillHere = () => !cancelled && pageNow.current === "battle" &&
      (playerNow.current?.trainerId || playerNow.current?.name) === owner && !liveBattleRef.current;
    setArenaRestoreError("");
    (async () => {
      try {
        // The existing read restores a saved wild encounter when necessary.
        // It never spends a ticket, retries a move or starts a new expedition.
        const restored = await api("battle");
        if (!stillHere()) return;
        if (restored) {
          setBattle(restored);
          setRoomId(null);
          setBattleIntro(false);
          setBattleMenu("fight");
          if (restored.notice) notify(restored.notice);
          return;
        }
        const current = await api("me");
        if (!stillHere()) return;
        if (!Array.isArray(current?.party) || current.encounter)
          throw Error("Your saved encounter is still waiting.");
        setP(current);
      } catch {
        if (stillHere()) setArenaRestoreError("Couldn’t restore this encounter.");
      }
    })();
    return () => { cancelled = true; };
  }, [restoreArena, arenaRestoreAttempt, p?.trainerId, p?.name, token, guest]);
  useEffect(() => {
    const open = () => {
      setBattleIntro(false);
      setPage("battle");
    };
    // A tap on a notice that points at a page ("go:research" and so on).
    const go = (e) => {
      const target = e.detail?.page;
      if (target === "friends" && e.detail?.invite) {
        setPendingNoticeScreen({ screen: `invite-${e.detail.invite}`, trainer: playerNow.current?.trainerId || playerNow.current?.name });
        return;
      }
      if (target === "friends" && e.detail?.trade) { void openTradeNoticeRef.current?.(e.detail.trade); return; }
      if (target === "friends" && typeof e.detail?.group === "string") { setMessageWith(`group:${e.detail.group}`); return; }
      if (target === "friends" && typeof e.detail?.friend === "string") { setMessageWith(e.detail.friend); return; }
      if (target === "goals") setGoalFocus(e.detail?.goal || null);
      if (target === "collection") setCollectionMode("party");
      if (target === "research") {
        setJournalTab(e.detail?.period === "weekly" ? "weekly" : "daily");
        setJournalFocus(e.detail?.goal ? { period: e.detail?.period === "weekly" ? "weekly" : "daily", goal: e.detail.goal } : null);
      }
      if (target) setPage(target);
    };
    const idle = () => setIdleViewRequest({ tick: Date.now() });
    window.addEventListener("rivals:open-idle", idle);
    window.addEventListener("rivals:open-battle", open);
    window.addEventListener("rivals:go", go);
    return () => {
      window.removeEventListener("rivals:open-idle", idle);
      window.removeEventListener("rivals:open-battle", open);
      window.removeEventListener("rivals:go", go);
    };
  }, []);
  useEffect(() => {
    if (page === "friends" && battleInProgress && p) {
      setBattleIntro(false);
      if (p.encounter) setRoomId(null);
      setPage("battle");
    }
  }, [page, battleInProgress]);
  const screenOwner = ownerOf(p, guest, getServerUrl());
  const coopOwner = !guest && !p?.simulated && token && screenOwner ? JSON.stringify([screenOwner, token]) : null;
  const cooperativeResearch = useCooperativeResearch({
    owner:coopOwner,
    open:ready && page==="research-points",
    read:()=>api("coop/research"),
    write:async body=>{
      const session=token, origin=getServerUrl(), owner=screenOwner;
      let result;
      const status=await run(async()=>{
        result=await api("coop/research",body,session);
        // A late claim response must never install one account's player in
        // a different sign-in, even if the Research screen has been closed.
        if(result.player && getToken()===session && getServerUrl()===origin &&
          ownerOf(playerNow.current,false,origin)===owner) setP(result.player);
      },{reportError:false});
      return status.ok?{...status,...result}:status;
    },
  });
  useLayoutEffect(() => {
    if (!ready || !screenOwner || restoreError || (!guest && !token)) return;
    marker("navigation", page);
    const remember = () => {
      if (!guest && token !== getToken()) return;
      saveScreen(screenOwner, page, collectionMode, roomId, restoreUntil.current);
    };
    remember();
    const hide = () => { if (document.hidden) remember(); };
    window.addEventListener("pagehide", remember);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("pagehide", remember);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [ready, screenOwner, page, collectionMode, roomId, token, guest, restoreError]);
  // A pending evolution is always shown before any other reward or popup.
  const evolutionFirst =
    !!p?.evolutionEvents?.[0] &&
    !presenting &&
    (!activeBattle || activeBattle.ended) &&
    (!p.idleSummary || p.idleSummary.acknowledged);
  // The trainer picture a player (or Simulator rival) wears on the battlefield.
  const avatarOfTrainer = (n) => (n === p?.name ? myAvatar : friendsData.friends.find((f) => f.name === n)?.avatar || SIMULATED_AVATARS[String(n || "").toLowerCase()]);
  const [soldEgg, setSoldEgg] = useState(null);
  function notify(text, error = false) {
    if (currentPage.current === "battle")
      window.dispatchEvent(
        new CustomEvent("rivals:battle-message", { detail: text }),
      );
    else if (error && /^Finish (your|this|the|your current) (current )?(battle|encounter)/i.test(text))
      pushNotice(`${text} Tap to return to it.`, { error, action: "battle" });
    else pushNotice(text, { error });
    if (error) {
      uiSound("error");
      hapticPattern("error");
    }
  }
  // A short receipt only after a targeted item action has been accepted and saved.
  async function applyItemAction(route, body) {
    const before = playerNow.current;
    const next = await api(route, body);
    setP(next);
    const text = itemSuccessText(route, body, before, next);
    if (text) pushNotice(text, {category:"item-feedback",tier:"toast"});
    return next;
  }
  // Species research and area mastery claims.
  const claimField = (path, body) =>
    run(async () => {
      const result = await api(path, body);
      setP(result.player);
      const species = path === "species-research/claim";
      showRewards(p, result.player, species ? "Species research" : "Area mastery");
    });
  function showRewards(before, after, title, extra = [], item = null, sprites = null) {
    // Everything except supply exchanges uses the battle-style rewards layout:
    // chips for points, item tiles, and a sprite row per Pokémon that got EXP.
    const rich = !item;
    const details = [
      ...rewardDetails(before, after, { omitBattleGroups: rich, omitFamilyCandy: true }),
      ...extra,
    ];
    const candy = candyRewards(before, after);
    const groups = rich ? battleRewardGroups(before, after) : null;
    const hasGroups = !!(groups && (groups.items.length || groups.xp.length));
    setRewards((q) => [
      ...q,
      {
        title,
        item,
        details:
          details.length || item || hasGroups || candy.length ? details : ["Reward collected."],
        groups,
        sprites,
        candy,
      },
    ]);
  }
  const christmasSeason = !!p && christmasThemeOpen(christmasNow);
  const christmasGiftOpen = !!p && christmasOpen(christmasNow);
  useEffect(()=>{if(!christmasGiftOpen){setChristmasModal(false);setChristmasError("")}},[christmasGiftOpen]);
  const christmasCanClaim = christmasEligible(p, christmasNow);
  const giftDelivery = p && !guest && !p.simulated && !p.encounter && !(activeBattle && !activeBattle.ended)
    ? Object.values(p.giftDeskReceipts || {}).find((entry) => !entry.seen)
    : null;
  const acknowledgingGift = useRef(false);
  async function acknowledgeGift() {
    if (!giftDelivery || acknowledgingGift.current) return;
    acknowledgingGift.current = true;
    try { setP(await api("gift-desk/seen", { id: giftDelivery.id })); }
    catch { notify("Couldn’t mark the gift as seen. Try again."); }
    finally { acknowledgingGift.current = false; }
  }
  const giftRefreshAttempt = useRef(null);
  useEffect(() => {
    const pending = alerts.giftPending;
    if (!pending || !p || guest || p.simulated || !token || busy || document.hidden ||
        p.encounter || (activeBattle && !activeBattle.ended) || Object.hasOwn(p.giftDeskReceipts || {}, pending)) return;
    const key = `${p.trainerId}:${pending}`;
    if (giftRefreshAttempt.current?.key === key && Date.now() - giftRefreshAttempt.current.at < 15_000) return;
    giftRefreshAttempt.current = { key, at: Date.now() };
    run(async () => setP(await api("me")), { reportError: false });
  }, [alerts, p?.giftDeskReceipts, p?.encounter, p?.trainerId, guest, token, busy, activeBattle?.ended, !!activeBattle]);
  // "Thanks for playing!": a gift the server or Guest save added after an update is shown once, then marked seen.
  useEffect(() => {
    const gift = p && !p.simulated ? pendingThanks(p) : null;
    if (!gift || p.encounter || (activeBattle && !activeBattle.ended) || rewards.some((r) => r.thanksId === gift.id)) return;
    setRewards((q) => [
      ...q,
      {
        thanksId: gift.id,
        gift,
        title: gift.title,
        details: [gift.text, gift.tickets > 0 && `+${gift.tickets} Tickets`, gift.research > 0 && `+${gift.research.toLocaleString("en-US")} Research points`].filter(Boolean),
        groups: { xp: [], capped: [], items: Object.entries(gift.items).map(([id, amount]) => ({ id, name: ITEMS[id]?.name || id, amount })) },
        sprites: null,
      },
    ]);
  }, [p?.thanksGifts, p?.encounter, activeBattle?.ended]);
  useEffect(() => {
    const previous = previousResearchPlayer.current;
    previousResearchPlayer.current = p;
    if (
      !p ||
      !previous ||
      p.name !== previous.name ||
      p.simulated !== previous.simulated ||
      p.trainerId !== previous.trainerId
    )
      return;
    const completed = PROJECTS.filter(
      (project) =>
        !projectReady(previous, project.id) && projectReady(p, project.id),
    );
    // These used to open popups that cut into the battle result screens; they
    // now wait until the battle flow is over and appear as notifications.
    if (completed.length)
      notifyLater("", {
        title: "Research complete",
        category: "unlock",
        action: "go:research-points",
        details: completed.map((project) => `${project.name} unlocked`),
      });
    // Milestones and the follow-up projects they (or levels and badges) open.
    const reached = p.simulated ? [] : MILESTONES.filter((ms) => !ms.check(previous) && ms.check(p));
    const opened = p.simulated
      ? []
      : PROJECTS.filter(
          (g) =>
            !projectAvailable(previous, g) &&
            projectAvailable(p, g) &&
            !projectReady(p, g.id),
        );
    if (reached.length || opened.length)
      notifyLater("", {
        title: reached.length ? "Milestone reached" : "New research project",
        category: "unlock",
        action: "go:research-points",
        details: [
          ...reached.map((ms) => ms.title),
          ...opened.map((g) => `New project: ${g.name}`),
        ],
      });
  }, [p]);
  // Notifications held back while a battle and its result screens are open.
  const deferredNotices = useRef([]);
  const [deferTick, setDeferTick] = useState(0);
  function notifyLater(text, options) {
    deferredNotices.current.push({ text, options });
    setDeferTick((n) => n + 1);
  }
  const inBattleFlow =
    page === "battle" ||
    busy ||
    presenting ||
    !!confirm ||
    !!catchSummary ||
    !!growth ||
    rewards.length > 0 ||
    evolutionFirst ||
    !!idleRegion ||
    !!idleRecall ||
    messageWith !== null ||
    (!!activeBattle && !activeBattle.ended);
  useEffect(() => {
    if (inBattleFlow || !deferredNotices.current.length) return;
    const queue = deferredNotices.current;
    deferredNotices.current = [];
    for (const { text, options } of queue) pushNotice(text, options);
  }, [inBattleFlow, deferTick]);
  const idleNoticesSeen = useRef(new Set());
  useEffect(() => {
    if (!p || inBattleFlow) return;
    const notice = idleCompletionNotice(
      p, guest ? (p.simulated ? "simulated" : "guest") : "account",
      localStorage, idleNoticesSeen.current,
    );
    if (notice) pushNotice(notice.text, notice.options);
  }, [p, guest, inBattleFlow]);
  // Permanent starter-kit milestones apply to the next climb. Notify once
  // per account/tier, only once the battle presentation has settled.
  const kitNoticesSeen=useRef(new Map());
  useEffect(()=>{
    const owner=p?.trainerId||p?.name,tier=Number(p?.tower?.pyramid?.starterKit?.tier);
    if(guest||!owner||!Number.isInteger(tier)||tier<1||tier>4||inBattleFlow)return;
    const key="rivals.pyramid.kit-notified.v2:"+owner;
    let old=kitNoticesSeen.current.get(owner)||1;
    try{old=Math.max(old,Number(localStorage.getItem(key))||1);}catch{}
    if(tier<=old)return;
    kitNoticesSeen.current.set(owner,tier);
    try{localStorage.setItem(key,String(tier));}catch{}
    pushNotice("Tier "+tier+" · Better supplies on your next climb.",{title:"Starter kit upgraded",category:"unlock",icon:"bag",details:["View details in the Relic Journal."]});
  },[p,guest,inBattleFlow]);
  const eggsSeen = useRef(new Map());
  useEffect(() => {
    if (!p || inBattleFlow || p.eggs?.hatched?.length) return;
    const notice = eggReceivedNotice(
      p, guest ? (p.simulated ? "simulated" : "guest") : "account",
      localStorage, eggsSeen.current,
    );
    if (notice) pushNotice(notice.text, notice.options);
  }, [p, guest, inBattleFlow]);
  const seenReady = useRef(null);
  useEffect(() => {
    if (!p) {
      seenReady.current = null;
      return;
    }
    const now = [...readyGoals(p), ...readyLongTermGoals(p), ...readyResearchField(p), ...readyOakRequests(p).map(goal => ({goal, key: `oak:${goal.id}`, page: 'research-points'}))];
    const keys = new Set(now.map((r) => r.key));
    if (seenReady.current) {
      const fresh = now.filter((r) => !seenReady.current.has(r.key));
      const label = (r) =>
        `${r.goal.title} · ${r.period === "weekly" ? "Weekly" : "Daily"}`;
      // On Home (the Ready card) or in the Journal itself the player can already see it, so no notice.
      if (!fresh.some(r => r.page) && ["home", "research"].includes(currentPage.current)) {
        /* nothing to announce */
      } else for (const entry of fresh) {
        if (entry.page && currentPage.current === entry.page) continue;
        notifyLater(entry.page ? entry.goal.title : label(entry), {
          title: "Research objective complete",
          species: QUEST_SPECIES[entry.goal.id],
          category: "unlock",
          action: { page: entry.page || "research", period: entry.period, goal: entry.goal.id },
          details: [entry.page === 'goals' ? "Claim your reward in Goals." : entry.page === 'research-points' ? "Claim your reward at Oak’s Lab." : "Claim your reward in the Journal."],
        });
      }
    }
    seenReady.current = keys;
  }, [p]);
  async function guardedRead(path, session) {
    const epoch = navigationEpoch.current;
    const current = () => epoch === navigationEpoch.current && !document.hidden && session === getToken();
    return readOnceMore(() => requestApi(path, undefined, session), current);
  }
  async function favoriteWrite(body, session) {
    const owner = playerNow.current?.trainerId;
    try { return await requestApi("pokemon/favorite", body, session); }
    catch (error) {
      if (!owner || session !== getToken() || (!error.interrupted && ![502,503,504].includes(error.status))) throw error;
      const next = await api("me", undefined, session);
      const mon = next.party.find(c => c.id === body.id);
      if (session === getToken() && owner === playerNow.current?.trainerId && next.trainerId === owner &&
          mon && !!mon.favorite === body.favorite) return next;
      throw error;
    }
  }
  function api(path, body, session = token) {
    if (!guest && session && body === undefined && (path === "me" || path === "battle")) return guardedRead(path, session);
    if (!guest && session && body && path === "pokemon/favorite") return favoriteWrite(body, session);
    if (path !== "health" || body !== undefined || guest) return requestApi(path, body, session);
    const origin = getServerUrl();
    const old = healthRead.current;
    if (old && old.origin === origin && old.session === session) return old.promise;
    const promise = requestApi(path, body, session).finally(() => {
      if (healthRead.current?.promise === promise) healthRead.current = null;
    });
    healthRead.current = { origin, session, promise };
    return promise;
  }
  async function requestApi(path, body, session) {
    if (["catch", "move", "items/use"].includes(path) && battle?.kind === "wild" &&
        (huntMode || (huntSession.current && !huntSession.current.finished))) {
      body = { ...body, huntRewards: true };
    }
    if (guest) {
      if (!guestClient.current) {
        const module = await import("./guest");
        guestClient.current = module.createGuestClient(localStorage, {
          simulated: localStorage.getItem("rivals.mode") === "simulated",
        });
      }
      return guestClient.current.api(path, body);
    }
    const API = getServerUrl();
    if (IN_APP && !API)
      throw Error(
        "This version has no server address. Use Local to play on this device.",
      );
    // A request that never answers (a dropped connection, a stalled server) must not hold the whole screen: give up
    // after a while so the action lock is released and the player can try again.
    const roomListRead = body === undefined && (path === "rooms" || path.startsWith("battle-rooms?") || path === "friend-battle-stats");
    const guard = new AbortController(),
      giveUp = setTimeout(() => guard.abort(), roomListRead || path === "idle/status" ? 6000 : 25000);
    let r;
    const compactWrite = p?.compactActionsVersion === 1 && ["items/candy", "items/heal", "items/equip", "items/teach", "pokemon/ev-allocation", "pokemon/active-trait", "pokemon/build-move", "pokemon/moves", "pokemon/candy", "pokemon/favorite", "frontier/seasons/seen", "idle/start", "idle/recall", "idle/ack", "idle/claim-cache"].includes(path);
    const localDex = compactWrite || ["me", "expedition", "tower/start", "tower/next", "move", "catch", "flee", "hunt/finish", "mart/buy", "mart/restock", "mart/special-order", "mart/sell", "tower/buy", "frontier/goals/claim", "quests/claim", "quests/claim-all", "species-research/claim", "area-mastery/claim", "area-quests/claim", "oak/claim", "oak/fossil-collect", "frontier/seasons/claim", "gifts/claim", "christmas/claim", "safari/start", "safari/search", "safari/keep-searching", "safari/act", "safari/leave", "safari/close"].includes(path) ? "&dex=local-v1" : "";
    const knownCollection=path==="move"&&battle?.tower&&(!battle.tower.facility||battle.tower.facility==="tower"||battle.tower.facility==="pyramid")&&p?.collectionRevision&&Array.isArray(p.party)&&serverPartyRevisions.current.get(p.party)===p.collectionRevision
      ? {revision:p.collectionRevision,party:p.party} : null;
    const collectionQuery=knownCollection?"&collectionRevision="+encodeURIComponent(knownCollection.revision):"";
    try {
      // The phone's UTC offset rides along as a query value (not a header, so an older server needs no change).
      r = await fetch(API + "/api/" + path + (path.includes("?") ? "&" : "?") + "tz=" + new Date().getTimezoneOffset() + localDex + collectionQuery + "&retiredItems=1&expeditionVersion=1" + (online.regionalConditions >= 1 ? "&regionalConditions=1" : ""), {
        method: body === undefined ? "GET" : "POST",
        headers: {
          "Content-Type": "application/json",
          ...(session ? { Authorization: "Bearer " + session } : {}),
          ...(online.livingWorld >= 2 && (path === "expedition" || path === "catch") ? { "X-Rivals-Living-World": "1" } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: guard.signal,
      });
    } catch {
      clearTimeout(giveUp);
      if (!guard.signal.aborted) throw interrupted();
      throw Error(guard.signal.aborted ? "The server took too long to answer. Try again in a moment." : "Can't reach the server. Check Settings > Online and your connection.");
    }
    if (r.status === 204) {
      clearTimeout(giveUp);
      if (["me","battle","catch","move","pokemon/favorite","rooms"].includes(path) || /^rooms\/[^/]+\/move$/.test(path)) throw interrupted();
      return null;
    }
    let malformed = false;
    const d = await r.json().catch(() => { malformed = true; return null; });
    clearTimeout(giveUp);
    if (guard.signal.aborted) throw Error("The server took too long to answer. Try again in a moment.");
    if (d === null && r.status === 404)
      throw Object.assign(Error("The game server doesn't have this feature yet. It needs to be updated."), { status: 404 });
    if (!r.ok) {
      // A room listing is optional, not an authentication check. A late response
      // from the previous account must never sign a replacement account out.
      if (r.status === 401 && !roomListRead && session && session === getToken()) {
        marker("expired");
        clearToken();
        setToken("");
        setP(null);
      }
      throw Object.assign(Error(d?.error || "Unable to connect. Please try again."), { status: r.status });
    }
    if(d?.player?.partyUnchanged===true) {
      if(!knownCollection||d.player.collectionRevision!==knownCollection.revision)
        throw Error("The collection changed. Refresh your game before continuing.");
      const {partyUnchanged,...player}=d.player;
      d.player={...player,party:knownCollection.party};
    }
    if (malformed) throw interrupted();
    verifyPayload(path, body === undefined, d);
    const authoritativePlayer=d?.player||d;
    if(Array.isArray(authoritativePlayer?.party)&&typeof authoritativePlayer.collectionRevision==="string")
      serverPartyRevisions.current.set(authoritativePlayer.party,authoritativePlayer.collectionRevision);
    if (path === "rooms" && roomListRead && (!Array.isArray(d) || d.some(room => !room?.id)))
      throw Error("Couldn’t refresh your battles.");
    return d;
  }
  async function run(fn, { wait = false, reportError = true } = {}) {
    if (quietSave.current) {
      setBusy(true); // grey the buttons so the same tap isn't made twice while it waits
      while (quietSave.current) await quietSave.current;
    }
    if (wait) {
      for (let n = 0; lock.current && n < 200; n++) await new Promise((r) => setTimeout(r, 25));
    }
    if (lock.current) return { ok: false, error: "Another action is still saving. Try again in a moment." };
    lock.current = true;
    setBusy(true);
    try {
      await fn();
      return { ok: true };
    } catch (e) {
      let message = e.message || "Connection lost. Check the server and try again.";
      // A lost response can leave a real server-side encounter that this
      // device doesn't know about. Refresh once; never replay the action.
      if (!guest && e.status === 409 && message === "Finish your current encounter first." &&
          !playerNow.current?.encounter && !liveBattleRef.current) {
        const owner = playerNow.current?.trainerId || playerNow.current?.name;
        try {
          const next = await api("me");
          if (Array.isArray(next?.party) && (next.trainerId || next.name) === owner &&
              (playerNow.current?.trainerId || playerNow.current?.name) === owner && getToken() === token) {
            setP(next);
            const restored = await api("battle");
            if ((playerNow.current?.trainerId || playerNow.current?.name) === owner && getToken() === token) {
              setBattle(restored && !restored.ended ? restored : null);
              if (next.encounter) setRoomId(null);
              if (!next.encounter && (!restored || restored.ended)) message = "That encounter has already ended. Try again.";
            }
          }
        } catch {}
      }
      if (reportError) notify(message, true);
      return { ok: false, error: message };
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    let cancelled = false;
    // Only the account and solo battle are required to open Home. The first
    // successful background room read restores a friend battle independently.
    friendRead.current = null;
    setRestoreError("");
    setRooms([]);
    setRoomId(null);
    setWaitingFriendRoom(null);
    setFriendEntryOffer(null);
    friendEntryPrompted.current.clear();
    friendEntryDismissed.current.clear();
    friendEntryInFlight.current = null;
    setRoomSync("loading");
    setFriendsData({ friends: [], incoming: [], outgoing: [], loaded: false });
    const epoch = navigationEpoch.current;
    resumeRoom.current = null;
    restoreUntil.current = 0;
    if (!token && !guest) {
      firstLoad.current = false;
      forgetScreen();
      marker("signed-out");
    }
    async function init() {
      try {
        if (token || guest) {
          const [me, b] = await Promise.all([api("me"), api("battle")]);
          if (!Array.isArray(me?.party)) throw Error("The trainer profile could not be loaded.");
          if (!cancelled) {
            setP(me);
            setBattle(b);
            marker("session-ready");
            const saved = firstLoad.current && takeScreen(ownerOf(me, guest, getServerUrl()));
            firstLoad.current = false;
            if (saved && epoch === navigationEpoch.current && !me.starterPending && !me.rivalPending &&
                (guest || token === getToken())) {
              // A second immediate reload must land safely even after a renderer crash.
              restoreUntil.current = Date.now() + 15000;
              if (me.encounter || (b && !b.ended)) {
                setPage("battle");
              } else if(saved.page==="battle"&&me.tower?.pyramid?.run?.phase==="reward"&&me.tower.pyramid.run.reward?.summary){
                setResumePyramidSummary(true);setBattle(null);setPage("pyramid");
              } else if(["pyramid","pyramid-hub"].includes(saved.page)&&me.tower?.pyramid){
                // Older saved navigation may point at the entry overview; a
                // current climb resumes directly instead of showing it again.
                setPage(me.tower.pyramid.run?"pyramid":saved.page);
              }
              else if (!b?.ended) {
                if (saved.page === "collection" && saved.all) setCollectionMode("all");
                if (saved.page !== "battle") setPage(saved.page);
                if (!guest) resumeRoom.current = { epoch: navigationEpoch.current, id: saved.room };
              }
              marker("restored", saved.page);
            }
            if (b?.notice) notify(b.notice);
            restoreRoom.current = !guest && !me?.encounter && (!b || b.ended);
          }
        }
      } catch (e) {
        // The normal notice listener isn't mounted during startup. Leave 401s
        // to the existing sign-in flow; other failures can retry the same save.
        if (!cancelled && e.status !== 401) setRestoreError(guest
          ? "Couldn’t open your local save. Try again on this device."
          : "Couldn’t restore your game. Check your connection and try again.");
      } finally {
        if (!cancelled) setReady(true);
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, [token, guest, restoreAttempt]);
  useEffect(() => setMessageWith(null), [token, p?.name]);
  useEffect(()=>{
    if(!p?.seasonView||guest||!token)return;
    let cancelled=false,checking=false;
    const check=async()=>{
      if(cancelled||checking||document.visibilityState==="hidden"||lock.current)return;
      if(p.seasonView.day===seasonGameDay())return;
      checking=true;
      try{const view=await api("frontier/seasons/status");if(!cancelled)setP(old=>old?.name===p.name?{...old,seasonView:view}:old);}catch{}finally{checking=false;}
    };
    const interval=setInterval(check,15000);document.addEventListener("visibilitychange",check);check();
    return()=>{cancelled=true;clearInterval(interval);document.removeEventListener("visibilitychange",check)};
  },[p?.name,p?.seasonView?.day,token,guest]);
  // Poll quickly for an active battle or an explicitly locked lineup. Away
  // from Battles, only that pending start keeps the room read alive; nothing
  // else increases background traffic or polls while the app is hidden.
  useEffect(() => {
    if (!token || !p || guest) return;
    const every = roomId || waitingFriendRoom || (page === "friends" && lobbyActive) ? 2000 : page === "friends" ? 6000 : 0;
    let cancelled = false;
    // Share in-flight reads across tab changes, ignoring results after cleanup.
    // An unavailable room list must not block the friends list or messaging.
    let checkingRooms = false, checkingFriends = false;
    const pollRooms = async () => {
      if (checkingRooms || cancelled || document.hidden) return;
      checkingRooms = true;
      const read = (roomRead.current ??= api("rooms"));
      try {
        const list = await read;
        if (cancelled || roomRead.current !== read) return;
        setRoomList(list);
        setRoomSync("ready");
        if (waitingFriendRoom) {
          const pending = list.find(r => r.id === waitingFriendRoom);
          if (!liveReadyRoom(pending) && !awaitingFriendRoom(pending, p.name)) {
            setWaitingFriendRoom(id => id === waitingFriendRoom ? null : id);
            setFriendEntryOffer(id => id === waitingFriendRoom ? null : id);
            friendEntryPrompted.current.delete(waitingFriendRoom);
          }
        }
        if (restoreRoom.current) {
          restoreRoom.current = false;
          const pending = resumeRoom.current;
          resumeRoom.current = null;
          const live = list.filter(r => !r.cancelled && r.started && r.battle && !r.battle.ended);
          const active = live.find(r => r.id === pending?.id) || live[0];
          if (active && !roomId && !liveBattleRef.current && !playerNow.current?.encounter) {
            setRoomId(active.id);
            if (pending && pending.epoch === navigationEpoch.current && token === getToken()) setPage("battle");
          }
        }
        if (roomId && list.some(r => r.id === roomId && r.battle?.ended)) {
          const before = playerNow.current;
          const me = await api("me").catch(() => null);
          if (!cancelled && roomRead.current === read && me && playerNow.current === before) setP(me);
        }
      } catch {
        if (!cancelled && roomRead.current === read) setRoomSync("error");
      } finally {
        if (!cancelled && roomRead.current === read) roomRead.current = null;
        checkingRooms = false;
      }
    };
    const pollFriends = async () => {
      if (checkingFriends || cancelled || document.hidden) return;
      checkingFriends = true;
      const read = (friendRead.current ??= api("friends"));
      try {
        const f = await read;
        if (!cancelled && friendRead.current === read) setFriendsData({ ...f, loaded: true });
      } catch {
        // Keep the last good list until the next poll.
      } finally {
        if (!cancelled && friendRead.current === read) friendRead.current = null;
        checkingFriends = false;
      }
    };
    const poll = () => { void pollRooms(); void pollFriends(); };
    retryRooms.current = () => { setRoomSync("loading"); void pollRooms(); };
    poll();
    const timer = every ? setInterval(waitingFriendRoom && !roomId && page !== "friends" ? pollRooms : poll, every) : null;
    document.addEventListener("visibilitychange", poll);
    window.addEventListener("online", poll);
    return () => {
      window.removeEventListener("online", poll);
      cancelled = true;
      retryRooms.current = null;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [token, p?.name, roomId, guest, page === "friends", lobbyActive, waitingFriendRoom]);
  // Friend alerts: every 20 seconds while the app is open and visible, and again when it returns to the front.
  // A new request or challenge shows a banner (tap it to open Battles) and a dot on the Battles tab.
  useEffect(() => {
    if (!token || !p || guest || p.simulated) return;
    let cancelled = false, checking = false;
    alertsSeen.current = null;
    const check = async () => {
      if (document.hidden || checking) return;
      checking = true;
      try {
        const a = await api("alerts");
        if (cancelled) return;
        a.requests = [...new Set(a.requests)];
        a.outgoing = [...new Set(a.outgoing || [])];
        a.friends = a.friends || [];
        a.challenges = [...new Map(a.challenges.map(c => [c.id,c])).values()];
        setAlerts(a);
        const keys = [...(a.pyramidCoopStatus?.incoming?["pc:"+a.pyramidCoopStatus.id]:[]),...(a.groupMessages || []).map(m => `g:${m.group}:${m.lastId}`), ...(a.messages || []).map(m => `m:${m.friend}:${m.lastId}`), ...a.requests.map((n) => `r:${n}`), ...a.challenges.map((c) => `c:${c.id}`), ...(a.trades || []).map((t) => `t:${t.id}:${t.status}`), ...a.outgoing.map((n) => `o:${n}`), ...a.friends.map((n) => `f:${n}`)];
        if ((a.trades || []).length) loadTrades();
        // The first check only records what is already waiting; after that, anything new is announced.
        if (alertsSeen.current) {
          const prefs = gamePreferences();
          for (const m of a.messages || [])
            if (!alertsSeen.current.has(`m:${m.friend}:${m.lastId}`) && prefs.friendNotices !== false && prefs.appFriends !== false && messageWithRef.current !== m.friend)
              pushNotice(`${m.friend} sent you a message.`, { title: "New message", category: "social", action: { page: "friends", friend: m.friend } });
          for (const m of a.groupMessages || [])
            if (!alertsSeen.current.has(`g:${m.group}:${m.lastId}`) && prefs.friendNotices !== false && prefs.appFriends !== false && messageWithRef.current !== `group:${m.group}`)
              pushNotice(`New messages in ${m.name}.`, { title: "Group message", category: "social", action: { page: "friends", group: m.group } });
          if(a.pyramidCoopStatus?.incoming&&!alertsSeen.current.has("pc:"+a.pyramidCoopStatus.id)&&prefs.friendNotices!==false&&prefs.appFriends!==false)
            pushNotice(a.pyramidCoopStatus.partner+" invited you to a Doubles co-op climb.",{title:"Pyramid invitation",category:"social",action:"go:friends"});
          for (const c of a.challenges)
            if (!alertsSeen.current.has(`c:${c.id}`) && prefs.friendNotices !== false && prefs.appFriends !== false)
              pushNotice(`${c.host} wants to battle you in a ${c.mode === "rental" ? "rental" : "friendly"} battle!`, { title: "Battle request", category: "social", action: { page: "friends", invite: c.id } });
          for (const n of a.requests)
            if (!alertsSeen.current.has(`r:${n}`) && prefs.friendNotices !== false && prefs.appFriends !== false)
              pushNotice(`${n} wants to be your friend.`, { title: "Friend request", category: "social", action: "go:friends" });
          // Someone I asked is now a friend (I did not accept anything myself, so this is their answer).
          for (const n of a.friends)
            if (!alertsSeen.current.has(`f:${n}`) && alertsSeen.current.has(`o:${n}`) && prefs.friendNotices !== false && prefs.appFriends !== false)
              pushNotice(`${n} accepted your friend request.`, { title: "Friend request accepted", category: "social", action: "go:friends" });
          for (const t of a.trades || [])
            if (!alertsSeen.current.has(`t:${t.id}:${t.status}`) && prefs.friendNotices !== false && prefs.appFriends !== false)
              pushNotice(t.status === "done" ? `Your trade with ${t.with} is done!` : `${t.with} wants to trade.`, { title: "Trade", category: "social", action: { page: "friends", trade: t.id } });
        }
        alertsSeen.current = new Set(keys);
      } catch {} finally { checking = false; }
    };
    check();
    const timer = setInterval(check, 20000);
    const onShow = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onShow);
    // A friend push arrived while the app is open (iOS shows no banner then): look right away instead of at the next 20 seconds.
    const onPush = () => check();
    window.addEventListener("rivals:friend-push", onPush);
    window.addEventListener("rivals:gift-hint", onPush);
    const openFriends = () => setPage("friends");
    window.addEventListener("rivals:open-friends", openFriends);
    return () => {
      cancelled = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("rivals:open-friends", openFriends);
      window.removeEventListener("rivals:friend-push", onPush);
      window.removeEventListener("rivals:gift-hint", onPush);
    };
  }, [token, p?.name, guest]);
  useEffect(() => {
    const handler = (e) => {
      if (e.key === "Escape") {
        dismissShinySafeguard();
        setConfirm(null);
        setDetailPanel(null);
        setIdleRecall(null);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);
  useEffect(() => {
    if (!confirm && !detailPanel && !idleRecall) return;
    const previous = document.activeElement;
    const isLearner = detailPanel === "moves" && menuPreview;
    const box = document.querySelector(isLearner ? ".move-learner-page" : ".modal");
    const buttons = box?.querySelectorAll("button:not(:disabled)");
    buttons?.[0]?.focus();
    const trap = (e) => {
      if (e.key !== "Tab") return;
      const targets = isLearner
        ? [...box.querySelectorAll("button:not(:disabled), input:not(:disabled)")].filter((el) => el.getClientRects().length)
        : buttons;
      if (!targets?.length) return;
      const first = targets[0], last = targets[targets.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    box?.addEventListener("keydown", trap);
    return () => {
      box?.removeEventListener("keydown", trap);
      previous?.focus({ preventScroll: isLearner });
    };
  }, [confirm, detailPanel, idleRecall, menuPreview]);
  const team =
    p?.teamIds.map((id) => p.party.find((c) => c.id === id)).filter(Boolean) ||
    [];
  const leadPet = team[0];
  // Supply Exchange items that unlocked since the player last opened it.
  const [seenExchanges, setSeenExchanges] = useState(readSeenExchanges);
  const unlockedNow = p ? unlockedExchanges(p).join(",") : "";
  useEffect(() => {
    if (!p || seenExchanges) return;
    // First run of this feature: everything already unlocked counts as seen.
    const ids = unlockedNow ? unlockedNow.split(",") : [];
    saveSeenExchanges(ids);
    setSeenExchanges(ids);
  }, [unlockedNow, !!p]);
  const newExchanges =
    p && seenExchanges
      ? unlockedNow
          .split(",")
          .filter((id) => id && !seenExchanges.includes(id)).length
      : 0;
  const newness = useNewness(p, p && !p.simulated ? trainerLevel(p) : 100);
  // iPhone notifications: hand the phone the current list whenever the game or the
  // settings change, and again when the app comes back to the front.
  useEffect(() => {
    if (!p || (activeBattle && !activeBattle.ended)) return;
    if (healingNotice(p, localStorage, clock) && prefs.appHealing !== false)
      notifyLater("HP, PP and status recovery are complete.", { title: "Your party is fully healed", category: "healing", icon: "collection", action: "go:collection" });
  }, [p, clock, !!activeBattle && !activeBattle.ended]);
  const latest = useRef({ p, prefs });
  latest.current = { p, prefs };
  useEffect(() => {
    syncAppNotifications(p, prefs);
  }, [p, prefs]);
  useEffect(() => {
    const again = () => {
      if (document.visibilityState === "visible")
        syncAppNotifications(latest.current.p, latest.current.prefs);
    };
    document.addEventListener("visibilitychange", again);
    return () => document.removeEventListener("visibilitychange", again);
  }, []);
  // The chosen trainer picture is kept on the server so friends see it on their lists.
  const myAvatar = useAvatar();
  const specialBattleIntro = page === "battle" && battleIntroPresentation(activeBattle, normalizedFriendBattle, {
    player: p,
    self: p && { name:p.name, avatar:myAvatar, look: normalizedFriendBattle ? equippedCosmetics(p) : null },
    friends: friendsData.friends,
    names: currentRoom?.names,
  });
  useEffect(() => {
    if (p && !guest && !p.simulated) api("avatar", { id: myAvatar }).catch(() => {});
  }, [myAvatar, !!p, guest]);
  // Push: while signed in to a server with notifications on, this phone is registered for friend requests and challenges.
  const pushFriends = prefs.appFriends !== false && prefs.friendNotices !== false,
    pushUpdates = prefs.appUpdates !== false,
    pushGifts = prefs.appGifts === true;
  const wantsPush = !!p && !guest && !!prefs.appNotices && (pushFriends || pushUpdates || pushGifts);
  useEffect(() => {
    if (!wantsPush) return;
    const stop = registerPush(api, { friends: pushFriends, updates: pushUpdates, gifts: pushGifts });
    return () => {
      stop();
    };
  }, [wantsPush, pushFriends, pushUpdates, pushGifts]);
  useEffect(() => {
    if (!wantsPush && p && !guest) unregisterPush(api);
  }, [wantsPush]);
  // Taps can launch the app cold or arrive through the live native bridge.
  // Keep the most recently tapped destination until it is safe to navigate.
  const noticeTrainer = p?.trainerId || p?.name;
  useEffect(() => {
    if (!noticeTrainer) return;
    let mounted = true;
    let receivedLive = false;
    const enqueue = (screen) => {
      if (mounted && typeof screen === "string" && screen.length > 0 && screen.length <= 32)
        setPendingNoticeScreen({ screen, trainer: noticeTrainer });
    };
    const onTap = (e) => {
      receivedLive = true;
      enqueue(e.detail?.screen);
      void takePendingScreen();
    };
    window.addEventListener("rivals:notification", onTap);
    void takePendingScreen().then(screen => { if (!receivedLive) enqueue(screen); });
    return () => { mounted = false; window.removeEventListener("rivals:notification", onTap); };
  }, [noticeTrainer]);

  useEffect(() => {
    if (!pendingNoticeScreen || !noticeTrainer) return;
    const { screen, trainer } = pendingNoticeScreen;
    if (trainer !== noticeTrainer) { setPendingNoticeScreen(null); return; }
    if (screen === "gift") {
      setPendingNoticeScreen(null);
      window.dispatchEvent(new CustomEvent("rivals:gift-hint"));
      return;
    }
    // Never let a tap leave an active match, an entry animation, or its result.
    if (page === "battle" || battleInProgress || busy || presenting || setup) return;
    setPendingNoticeScreen(null);
    const tradeId = tradeNoticeId(screen);
    if (tradeId) { void openTradeNoticeRef.current?.(tradeId); return; }
    const invite = battleInviteNoticeId(screen);
    const pair = daycareNoticePair(screen);
    if (invite) {
      if (guest || p.simulated) return;
      focusedInvite.current = null;
      setBattleInviteFocus({ id: invite });
      setPage("friends");
      retryRooms.current?.();
      if (page === "friends") void refreshBattleLobbies(() => pageNow.current === "friends" && playerNow.current === p);
    } else if (screen === "friends") setPage("friends");
    else if (pair !== null || screen === "daycare") {
      const request = { pair, loading: true };
      setDaycareNoticeFocus(request);
      setPage("daycare");
      // A warm app can be showing a pre-egg snapshot. Refresh only if the
      // player hasn't acted or moved to a battle in the meantime.
      const before = playerNow.current;
      void api("me").then(next => {
        if (before === playerNow.current && pageNow.current === "daycare" && !liveBattleRef.current &&
            Array.isArray(next?.party)) setP(next);
      }).catch(() => {}).finally(() => {
        setDaycareNoticeFocus(focus => focus === request ? { pair } : focus);
      });
    } else if (screen === "collection") {
      setCollectionMode("party");
      setPage("collection");
    } else if (screen === "research") {
      setJournalTab("daily");
      setPage("research");
    } else if (screen === "explore") setPage("explore");
    else if (screen === "eggs") setPage("eggs");
    else if (screen === "idle") {
      setPage("home");
      setIdleViewRequest({ tick: Date.now() });
    } else if (screen === "update") window.dispatchEvent(new CustomEvent("rivals:check-update"));
    else setPage("home");
  }, [pendingNoticeScreen, noticeTrainer, page, battleInProgress, busy, presenting, setup]);

  useEffect(() => {
    if (page !== "friends" || !battleInviteFocus || focusedInvite.current === battleInviteFocus) return;
    const card = document.querySelector(`[data-battle-invite="${battleInviteFocus.id}"]`);
    if (!card) return;
    focusedInvite.current = battleInviteFocus;
    card.focus({ preventScroll: true });
    card.scrollIntoView({ block: "center", behavior: "instant" });
  }, [page, battleInviteFocus, rooms, battleLobbies]);
  useEffect(() => {
    if (page !== "friends") setBattleInviteFocus(null);
    if (page !== "daycare") setDaycareNoticeFocus(null);
  }, [page]);

  function markExchangesSeen() {
    const ids = unlockedNow ? unlockedNow.split(",") : [];
    saveSeenExchanges(ids);
    setSeenExchanges(ids);
  }
  // A native push or in-game banner identifies a trade, never who owns it.
  // Only navigate after the authenticated list confirms this trade belongs to this trainer.
  openTradeNoticeRef.current = (id) => {
    if (!token || !p || guest || p.simulated || pageNow.current === "battle") return;
    void openTrade(null, id);
  };
  async function loadTrades() {
    const request = ++tradeReads.current.requested;
    try {
      const r = await api("trades");
      if (request > tradeReads.current.applied) {
        tradeReads.current.applied = request;
        setTrades(r.trades || []);
      }
      return r.trades || [];
    } catch {
      return null;
    }
  }
  async function openTrade(name, id = null, species = null) {
    const page = pageNow.current;
    const conversation = messageWith;
    const trainer = p.trainerId || p.name;
    const pending = pendingTradeOpen.current;
    if (pending?.name === name && pending.id === id && pending.page === page &&
        pending.conversation === conversation && pending.trainer === trainer) return;
    const request = { name, id, page, conversation, trainer };
    pendingTradeOpen.current = request;

    // Keep the source screen (including a chat) intact until the server tells us
    // whether to show an existing trade or the new-offer picker.
    const list = p.simulated ? [] : await loadTrades();
    if (pendingTradeOpen.current !== request) return;
    pendingTradeOpen.current = null;
    const latest = playerNow.current;
    if ((latest?.trainerId || latest?.name) !== trainer || pageNow.current !== page ||
        messageOverlayNow.current !== conversation) return;
    if (!list) {
      notify("Couldn’t check for an existing offer. Try tapping Trade again.", true);
      return;
    }
    if (!name) {
      const target = tradeNoticeTarget(list, id);
      if (!target) {
        setMessageWith(null);
        setPage("friends");
        return;
      }
      name = target.with;
    }
    setTradeTarget({ name, id, species });
    setMessageWith(null);
    setPage("trade");
  }
  const currentTrade = requestedTradeId
    ? trades.find(t => t.id === requestedTradeId && t.with === tradeWith && (t.status === "open" || (t.status === "done" && !t.seen)))
    : trades.find(t => t.with === tradeWith && t.status === "open")
      || trades.find(t => t.with === tradeWith && t.status === "done" && !t.seen);
  // A poll started before a local write must not reintroduce an older version of that trade.
  const ignoreOldTradeReads = () => { tradeReads.current.applied = tradeReads.current.requested; };
  async function tradeChoose(mon) {
    await run(async () => {
      if (p.simulated) {
        const c = p.party.find((item) => item.id === mon);
        const t = { id: "test-trade", with: TEST_TRAINER, status: "open", mine: c, theirs: { species: "Abra", level: c.level }, theyConfirmed: true };
        setTrades((list) => [...list.filter((x) => x.id !== t.id), t]);
        return;
      }
      const t = currentTrade
        ? await api("trades/choose", { id: currentTrade.id, mon })
        : await api("trades/offer", { name: tradeWith, id: mon });
      ignoreOldTradeReads();
      setTrades((list) => [...list.filter((x) => x.id !== t.id), t]);
    });
  }
  async function tradeConfirm() {
    const reviewedTrade = currentTrade;
    if (!reviewedTrade || reviewedTrade.status !== "open" || !reviewedTrade.mine || !reviewedTrade.theirs || reviewedTrade.iConfirmed) return;
    await run(async () => {
      if (p.simulated) {
        const { player, receipt } = await api("simulated/trade", { mon: currentTrade.mine.id });
        tradeAfter.current = player;
        setTrades((list) => list.map((t) => t.id === currentTrade.id
          ? { ...t, status: "done", mine: receipt.sent, theirs: receipt.received, evolved: receipt.evolved }
          : t));
        return;
      }
      let r;
      try {
        r = await api("trades/confirm", { id: reviewedTrade.id, reviewVersion: reviewedTrade.reviewVersion });
      } catch (error) {
        await loadTrades();
        throw error;
      }
      ignoreOldTradeReads();
      if (r.trade.status === "done") tradeAfter.current = r.player;
      else setP(r.player);
      setTrades((list) => [...list.filter((x) => x.id !== r.trade.id), r.trade]);
    });
  }
  async function tradeCancel() {
    await run(async () => {
      if (!p.simulated) await api("trades/cancel", { id: currentTrade.id });
      ignoreOldTradeReads();
      setTrades((list) => list.filter((x) => x.id !== currentTrade.id));
      setPage("friends");
    });
  }
  async function tradeAnimationDone(t) {
    try {
      if (!p.simulated) await api("trades/seen", { id: t.id });
    } catch {}
    ignoreOldTradeReads();
    setTrades((list) => list.map((x) => (x.id === t.id ? { ...x, seen: true } : x)));
    const next = tradeAfter.current || (await api("me"));
    tradeAfter.current = null;
    setP(next);
    setPage("friends");
  }
  // The Battles tab lists open trades.
  useEffect(() => {
    if (page === "friends" && !guest && p && !p.simulated) loadTrades();
  }, [page, guest, !!p]);
  // While the trade screen is open, follow the other trainer's choices every 3 seconds.
  useEffect(() => {
    if (page !== "trade" || guest || !p || p.simulated) return;
    const id = setInterval(loadTrades, 3000);
    return () => clearInterval(id);
  }, [page, guest, !!p]);
  // My Pokémon's three views: Party, Collection and the Pokédex (its own page, same tab).
  function pokemonSwitch(current) {
    const go = (mode) => {
      if (mode === current && collectionPreferences().rememberTab) return;
      capturePokemonPosition();
      if (current === "all" && mode !== "all") resetUnrememberedCollection();
      if (mode === "dex") {
        setSelected(null);
        if (collectionPreferences().rememberTab) delete tabMemory.current.pokedex;
        setPage("pokedex");
        return;
      }
      setCollectionMode(mode);
      setPage("collection");
    };
    return (
      <div className="segmented my-pokemon-switch" role="tablist" aria-label="My Pokémon">
        {[
          ["party", "Party"],
          ["all", "Collection"],
          ["dex", "Pokédex"],
        ].map(([mode, label]) => (
          <button key={mode} role="tab" aria-selected={current === mode} className={current === mode ? "active" : ""} onClick={() => go(mode)}>
            {label}
          </button>
        ))}
      </div>
    );
  }
  useEffect(() => {
    if (page !== "items") setEvolutionBagAction(null);
  }, [page]);
  function openItemsBag(tab = false) {
    setPendingGift(null);
    setBagPokemon(null);
    setBagReturn(null);
    setBagCategory("All");
    setPage("items", { tab });
  }
  function itemsSwitch(current, onRetap) {
    return <ItemsNavigation current={current} onRetap={onRetap} player={p} onBag={() => openItemsBag()}
      onMart={() => openMart("all", null)} />;
  }
  function buyMartItem(item, quantity, options) {
    return run(async () => {
      const next = await api("mart/buy", { item, quantity, ...(p.martOrderPolicy === 1 ? { martPolicy: 1 } : {}) });
      const premier = (next.items?.premierball || 0) - (p.items?.premierball || 0);
      setP(next);
      notify(`Bought ${quantity} ${martName(item)} for ${formatMoney(priceOf(item) * quantity)}.${premier > 0 && item !== "premierball" ? ` The clerk added ${premier === 1 ? "a Premier Ball" : `${premier} Premier Balls`}!` : ""}`);
    }, options);
  }
  async function premiumServiceAction(quote) {
    const result=await run(async()=>{setP(await api("mart/premium",quote));}, {reportError:false});
    if(!result.ok){try{setP(await api("me"));}catch{}}
    return result;
  }
  function sellMartItem(item, quantity, options) {
    return run(async () => {
      const next = await api("mart/sell", { item, quantity });
      setP(next);
      notify(`Sold ${quantity} ${martName(item)} for ${formatMoney(sellPrice(item) * quantity)}.`);
    }, options);
  }
  function openBagTrade(item) {
    if (p?.encounter || (activeBattle && !activeBattle.ended)) {
      setEncounterBlock(true);
      return;
    }
    setBagTradeItem(item);
  }
  function openMart(section = "all", from = currentPage.current, search = "") {
    if (!!p?.encounter || (activeBattle && !activeBattle.ended)) {
      setEncounterBlock(true);
      return;
    }
    setMartSection(section);
    setMartSearch(search);
    setMartReturn(from === "mart" ? martReturn : from);
    markExchangesSeen();
    setPage("mart");
  }
  // The iPhone widgets get a fresh summary whenever the game changes.
  useEffect(() => {
    syncWidgets(p);
  }, [p]);
  useEffect(() => {
    try {
      window.webkit?.messageHandlers?.rivalsPet?.postMessage(
        leadPet && islandPet
          ? {
              id: leadPet.species
                .toLowerCase()
                .replace(/♀/g, "f")
                .replace(/♂/g, "m")
                .replace(/[^a-z0-9]/g, ""),
              shiny: !!leadPet.shiny,
              name: leadPet.nickname || speciesLabel(leadPet.species),
            }
          : {},
      );
    } catch {}
  }, [leadPet?.id, leadPet?.species, leadPet?.shiny, leadPet?.nickname, islandPet]);
  const currentPage = useRef(page);
  // Walking into the shop rings a bell; opening the bag rustles.
  useEffect(() => {
    if (page === "mart") uiSound("shopopen");
    else if (page === "items") uiSound("bagopen");
  }, [page]);
  currentPage.current = page;
  const chosen = p?.party.find((c) => c.id === selected);
  useEffect(() => {
    if (
      !["collection", "pokemon-detail", "trainer-legacy"].includes(page) &&
      !(page === "items" && bagPokemon) &&
      !(page === "builds" && collectionBuildPokemon)
    )
      setSelected(null);
    setDetailPanel(null);
  }, [page]);
  useEffect(() => {
    setSelected(null);
  }, [collectionMode]);
  function chooseChainPokemon() {
    setSelected(null);
    setPage("shiny-chain");
  }
  // Settings and its sub-pages must never become their own return page.
  const SETTINGS_PAGES = [
    "account",
    "battle-settings",
    "notification-settings",
    "app-theme",
    "backup",
    "feedback",
    "whats-new",
    "test-tools",
    "online",
    "steps-settings",
    "sound-settings",
    "guides",
  ];
  function openSettings() {
    if (!SETTINGS_PAGES.includes(page)) setSettingsBack(page);
    setPage("account");
  }
  useEffect(() => {
    if (idleRecall && !idleSessions(p).some(s=>s.id===idleRecall)) setIdleRecall(null);
  }, [p?.idleExpedition?.id, p?.idleSecond?.id, idleRecall]);
  function requestIdle(destination) {
    if (idleSessions(p).length >= (p.parallelIdleVersion && projectReady(p, "parallelidle") ? 2 : 1)) {
      notify("All available expedition teams are already exploring.");
      return;
    }
    setIdleRegion(destination);
  }
  function openPokemon(c, parent = "collection") {
    setPokemonBack(typeof parent === "string" ? parent : "collection");
    setSelected(c.id);
    setNicknameEditing(false);
    setPage("pokemon-detail");
  }
  // Moving Pokémon between the party and the boxes shows at once (the same rule runs here), then the server's answer
  // replaces it; if the server refuses, the screen goes back to how it was.
  async function savePartyPlan(plan) {
    // If something else is being saved right now, wait for it instead of dropping this move: the screen would show
    // the new order while the game never heard of it (and the battle kept the old lead).
    for (let waited = 0; lock.current && waited < 6000; waited += 50) await new Promise((r) => setTimeout(r, 50));
    if (lock.current) {
      notify("Still saving. Try that move again in a moment.", true);
      return;
    }
    await quietly(async () => {
      const before = playerNow.current;
      if(before&&plan.boxSlots!==undefined&&boxLayoutRevision(before)!==(plan.boxLayoutRevision??0)){notify("Your box order changed. Refresh and try again.",true);return;}
      // Show it at once (the same rule runs here); the game's answer replaces it, or the screen goes back if refused.
      if (before && !(activeBattle && !activeBattle.ended)) {
        const guess = { ...before };
        try {
          applyParty(guess, plan.ids, plan.boxSlots);
          setP(guess);
        } catch {}
      }
      // No "busy" state here: it greyed the buttons and dimmed the party for a moment on every move (a flash).
      try {
        setP(await api("party", plan));
      } catch (e) {
        setP(before);
        notify(e.message || "Connection lost. Check the server and try again.", true);
      }
    });
  }
  async function transferStorage(plan, species) {
    await savePartyPlan(plan);
  }
  function reorderParty(from, to) {
    if (from === to || to < 0 || to >= team.length) return;
    const ids = [...p.teamIds];
    ids.splice(to, 0, ids.splice(from, 1)[0]);
    transferStorage({ ids });
  }
  // Same destination picker for Party and Collection details, including when the
  // Party is full: box-to-box moves never need a free Party slot.
  function openMovePokemon(c) {
    if(!c)return;
    setMovePokemon({id:c.id,revision:boxLayoutRevision(p)});
  }
  const movePartyLocked=!!p?.encounter||!!(activeBattle&&!activeBattle.ended);
  const moveUnavailable=c=>busy||inDaycare(p,c.id)||idleReserved(p,c.id)||idleAwayIds(p).has(c.id)||
    (p.teamIds.includes(c.id)&&(p.teamIds.length<=1||movePartyLocked||p.gymRun?.active));
  const transferControls = (side) => chosen && (
    <div className="transfer-controls">
      <div className={side ? "transfer-row has-side" : "transfer-row"}>
        <Button variant="primary" className="party-transfer" disabled={moveUnavailable(chosen)} onClick={()=>openMovePokemon(chosen)}>Move</Button>
        {side}
      </div>
      <p className="transfer-note">{inDaycare(p,chosen.id)?"Take this Pokémon back from Day Care first.":p.teamIds.includes(chosen.id)&&p.teamIds.length<=1?"Keep at least one Pokémon in your party.":"Choose Party or a destination box."}</p>
    </div>
  );
  async function auth(e) {
    e.preventDefault();
    if (["guest", "simulated"].includes(authMode)) {
      await run(async () => {
        const module = await import("./guest");
        const client = module.createGuestClient(localStorage, {
          simulated: authMode === "simulated",
        });
        const player = client.start("Bulbasaur");
        localStorage.setItem("rivals.mode", authMode);
        clearToken();
        guestClient.current = client;
        setHasGuestSave(
          authMode === "guest" || !!localStorage.getItem(module.GUEST_KEY),
        );
        setToken("");
        setP(player);
        setBattle(null);
        setRooms([]);
        setRoomId(null);
        setReady(false);
        setGuest(true);
        setPage("home");
      });
      return;
    }
  }
  // Erases the simulated or guest save so the next sign-in starts over.
  async function resetSimulated() {
    const module = await import("./guest");
    localStorage.removeItem(
      p?.simulated ? module.SIMULATED_KEY : module.GUEST_KEY,
    );
    localStorage.removeItem("rivals.exchangeSeen");
    // The sign-in screen offers "Continue" only while a guest save exists.
    setHasGuestSave(!!localStorage.getItem(module.GUEST_KEY));
    setConfirmReset(false);
    await exitSession();
  }
  // Deletes the signed-in account and all its server data (the password confirms it), then returns to the
  // sign-in screen. The email address and trainer name can be used again straight away.
  async function deleteAccount(e) {
    e?.preventDefault();
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setDeleteError("");
    try {
      await api("account/delete", { password: deletePassword });
      setConfirmDelete(false);
      setDeletePassword("");
      resetLocalProgress();
      rememberEmail("");
      tabMemory.current = {};
      expeditionNavigation.current = {};
      lock.current = false;
      await exitSession();
    } catch (err) {
      setDeleteError(
        err?.status === 403
          ? "That password is not correct."
          : err?.status === 429
            ? "Too many attempts. Wait a few minutes, then try again."
            : err?.message || "Could not delete the account. Try again.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function exitSession() {
    clearNotifications();
    setGrowth(null);
    setRewards([]);
    if (!guest) await unregisterPush(api);
    if (!guest) await api("logout", {});
    else localStorage.removeItem("rivals.mode");
    clearToken();
    guestClient.current = null;
    setGuest(false);
    setToken("");
    setP(null);
    setRooms([]);
    setBattle(null);
    setRoomId(null);
    setSelected(null);
    setPage("home");
    setAuthMode("register");
  }
  useEffect(() => {
    if (!p || !guest) return;
    const backup = () =>
      runDailyBackup({
        storage: localStorage,
        store: backupStore(localStorage),
        appVersion: __APP_VERSION__,
      });
    backup();
    const onShow = () => document.visibilityState === "visible" && backup();
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [guest, !!p]);
  useEffect(() => {
    if (!p?.idleExpedition || (!guest && !token)) return;
    let active = true;
    let fullAt = performance.now(), unsupported = false, waking = false, pending = false, retry;
    const refreshIdle = async () => {
      if (!active || document.hidden || pending) return;
      if (lock.current) {
        if (waking) {
          clearTimeout(retry);
          retry = setTimeout(refreshIdle, 500);
        }
        return;
      }
      const before = playerNow.current;
      const current = () => active && before === playerNow.current && (guest || token === getToken());
      pending = true;
      try {
        // A background status read must not reserve the action lock while a
        // trainer is deciding a move. A foreground mutation supersedes it.
        if (!guest && !waking && !unsupported && before?.idleStatusVersion === 1 &&
            before.idleRevision && performance.now() - fullAt < 60000) {
          try {
            const status = await api("idle/status");
            if (!waking && status?.version === 1 && status.revision === before.idleRevision) return;
          } catch (error) {
            if (error.status !== 404) throw error;
            unsupported = true;
          }
        }
        if (!current() || document.hidden || lock.current) {
          if (active && waking && !document.hidden) {
            clearTimeout(retry);
            retry = setTimeout(refreshIdle, 500);
          }
          return;
        }
        waking = false;
        await quietly(async () => {
          const next = await api("me");
          if (current()) {
            fullAt = performance.now();
            setP(next);
          }
        });
      } catch (error) {
        waking = true;
        if (active && current()) notify(error.message, true);
      } finally {
        pending = false;
      }
    };
    const wake = () => {
      waking = true;
      if (!document.hidden) refreshIdle();
    };
    window.addEventListener("online", wake);
    const timer = setInterval(refreshIdle, 15000);
    document.addEventListener("visibilitychange", wake);
    return () => {
      active = false;
      clearInterval(timer);
      clearTimeout(retry);
      window.removeEventListener("online", wake);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [p?.idleExpedition?.id, p?.idleSecond?.id, guest, token]);
  const battleItems = p
    ? [
        ["basic", "Poké Ball", p.balls],
        ["great", "Great Ball", p.great],
        ["ultra", "Ultra Ball", p.ultra],
        ["master", "Master Ball", p.master],
        ...Object.entries(ITEMS).map(([id, item]) => [
          id,
          item.name,
          p.items?.[id],
        ]),
      ]
    : [];
  const isBall = (id) => ["basic", "great", "ultra", "master"].includes(id) || ITEMS[id]?.kind === "ball";
  const allowedShortcuts = battleItems.filter(
    // (Revives and Ethers need a choice of Pokémon or move, so they are not one-tap shortcuts.)
    ([id]) => isBall(id) || (battleUsable(id) && !BATTLE_RESTORE[id]),
  );
  const shortcutChoices = (key) => allowedShortcuts.filter(([id, , count]) => isBall(id) || count > 0 || id === prefs[key]);
  const shortcuts = [
    allowedShortcuts.find(([id]) => id === prefs.catchShortcut) ||
      allowedShortcuts[0],
    allowedShortcuts.find(([id]) => id === prefs.battleShortcut),
  ];
  // The friend on the other side of this battle (none when there are several, as in triples).
  const battleFriend = () => (currentRoom?.host && currentRoom?.guest ? (currentRoom.host === p.name ? currentRoom.guest : currentRoom.host) : "");
  // Unread messages: from that friend when the button opens their chat, otherwise all of them.
  const unreadMessages = (friend = "") =>
    friend
      ? (alerts.messages || []).filter((r) => r.friend === friend).reduce((n, r) => n + (r.count || 0), 0)
      : [...(alerts.messages || []), ...(alerts.groupMessages || [])].reduce((n, r) => n + (r.count || 0), 0);
  // Friend battles retain their own chat shortcut; solo/Frontier battles open the inbox from the heading without replacing the catch/item shortcuts.
  function renderBattleMessages(compact = false) {
    if (guest || p.simulated) return null;
    const friend = friendBattle ? battleFriend() : "";
    const count = unreadMessages(friend);
    return (
      <div className={compact ? `battle-landscape-messages${!friendBattle ? " battle-solo-messages" : ""}` : "battle-quick-actions battle-messages-slot"}>
        <button type="button" className={compact ? "btn icon-button battle-message-button" : "btn secondary battle-message-button"} aria-label={count ? `Messages, ${count} unread` : "Messages"} onClick={() => setMessageWith(friend)}>
          {compact ? <Icon name="mail" size={19} /> : <span>Messages</span>}
          {count > 0 && <span className="message-count-badge" aria-hidden="true">{count > 99 ? "99+" : count}</span>}
        </button>
      </div>
    );
  }
  function renderBattleShortcuts(compact = false) {
    return (
      <HuntControlHold className={`battle-quick-actions${compact ? " landscape-quick-actions" : ""}`}
        track={compact} held={compact && (presenting || holdHuntControls)}
        holdKey={inWildHunt ? "hunt" : presentationKey}>
        {shortcuts.map((item, index) => {
          const [id, , count] = item || [];
          const slot = index === 0 ? "catchShortcut" : "battleShortcut";
          const ball = isBall(id);
          return (
            <BattleShortcut key={`${wildBattleSequence}:${battleSerial.current.serial}:${currentRoom?.id || ""}:${index}`}
              item={item} choices={shortcutChoices(slot)} label={index === 0 ? "Catch shortcut" : "Battle shortcut"}
              size={compact ? 34 : 24} canClear={index !== 0}
              blocked={busy || presenting || !!activeBattle.request?.forceSwitch}
              canUse={!!item && count > 0 && (!ball || (!friendBattle && battle?.kind === "wild"))}
              onUse={() => ball ? doCatch(id) : useBattleItem(id, activeBattle.self?.id)}
              onChange={(next) => setPrefs({ [slot]: next })}
            />
          );
        })}
      </HuntControlHold>
    );
  }
  function renderFieldTools() {
    const wild = battle?.kind === "wild" && !friendBattle;
    const chain = wild && p.huntTarget ? chainCountFor(p) : 0;
    return <>
      {chain > 0 && <span className="battle-chain-pill" aria-label={`Shiny chain ${chain}`} title={`${speciesLabel(p.huntTarget)} chain`}><ChainMark /><span>{chain.toLocaleString()}</span></span>}
      {wild && <button type="button" className="hunt-badge" disabled={busy || !!huntSummary}
        {...holdTip(() => setHuntIntro(true))} onClick={() => toggleHuntMode(!huntMode)} aria-pressed={huntMode} aria-label="Hunt mode">Hunt</button>}
      <button type="button" className="icon-button battle-sound-toggle" aria-label={sound ? "Mute battle sound" : "Unmute battle sound"}
        onClick={() => { setSound(!sound); setBattleAudioEnabled(!sound); }}>
        <Icon name={sound ? "sound" : "muted"} size={20} />
      </button>
    </>;
  }
  function applyBattleUpdate(d) {
    queueBattleLearned(p, d.player);
    setPresenting(true);
    setP(d.player);
    setBattle(d.battle);
    if (d.battle?.ended && huntSession.current?.current && !huntSession.current.finished && d.battle.kind === "wild") {
      settleHuntBattle(d.battle.winner === p.name ? "win" : "loss", p, d.player);
    }
    setBattleMenu("fight");
    if (
      (p.encounter || d.battle?.kind === "trainer") &&
      !d.battle?.tower &&
      d.battle?.ended &&
      !d.player.encounter &&
      d.battle.winner === p.name
    )
      setGrowth(battleGrowth(p, d.player));
  }
  useEffect(() => { setBattleActionError(""); }, [page, activeBattle?.turn, activeBattle?.self?.id, activeBattle?.ended]);
  function openBattleMenu(menu) {
    setBattleActionError("");
    setBattleBagItem(null);
    setBattleMenu(menu);
  }
  async function useBattleItem(item, id, move) {
    await run(async () => {
      if (friendBattle) {
        const r = await api(`rooms/${roomId}/item`, { item, id, move });
        setRooms((prev) => prev.map((x) => (x.id === r.room.id ? r.room : x)));
        setP(r.player);
        setBattleMenu("fight");
      } else applyBattleUpdate(await api("items/use", { item, id, move }));
    });
  }
  useEffect(() => {
    // Frontier results have their own settled snapshot, independent of adventure receipts.
    // Multi-trainer formats also show their own placements, not these result cards.
    if (endedFrontier || !activeBattle?.ended || ["ffa", "quads"].includes(activeBattle.format)) {
      resultShown.current = false;
      if (!growth?.capture) setBattleResult(null);
      return;
    }
    if (page !== "battle" || busy || presenting || resultShown.current || (pendingBattleMoves && !idleReportPending) || moveLearned || battleLearnedQueue.length || evolutionInterruptsResult || hatchInterruptsResult || huntSummary || huntRetry) return;
    const timer = setTimeout(
      () => {
        if (huntSession.current && !huntSession.current.finished && battle?.kind === "wild" && !friendBattle && !growth?.capture) {
          resultShown.current = true;
          if (huntMode && !huntSession.current.stopping && activeBattle.winner === p.name) huntAdvanceWin();
          else endHuntSession();
          return;
        }
        if (huntMode && battle?.kind === "wild" && !friendBattle && !growth?.capture && activeBattle.winner === p.name) {
          resultShown.current = true;
          huntAdvanceWin();
          return;
        }
        resultShown.current = true;
        const outcome =
          activeBattle.winner === p.name
            ? "You won!"
            : activeBattle.winner
              ? friendBattle
                ? `${activeBattle.winner} won the battle.`
                : `${p.name} blacked out!`
              : "The battle ended in a draw.";
        // Losing to a trainer costs 10% of your money; say what was paid.
        const paid = battle?.moneyLost ? ` You paid ${formatMoney(battle.moneyLost)}.` : "";
        // The Pokémon that was out when the battle ended gets named in the
        // result; everyone else is covered by one shared-EXP line.
        const finisherId = activeBattle.self?.id || null;
        const first = { outcome: outcome + paid, step: 0, finisherId };
        // One result card: rewards, items, EXP and level-ups together.
        if (growth && !growth.capture && (prefs.singleResultCard || !growth.stats?.length))
          setBattleResult({
            ...first,
            showingRewards: true,
            rewardData: {
              details: rewardDetails(growth.before, growth.after, {
                omitBattleGroups: true,
              }),
              groups: battleRewardGroups(growth.before, growth.after, finisherId),
            },
          });
        else setBattleResult(first);
      },
      growth?.animate ? 1000 : 150,
    );
    return () => clearTimeout(timer);
  }, [
    growth,
    presenting,
    busy,
    activeBattle?.ended,
    activeBattle?.winner,
    endedFrontier,
    page,
    prefs.singleResultCard,
    huntMode,
    pendingBattleMoves,
    moveLearned,
    battleLearnedQueue.length,
    idleReportPending,
    evolutionInterruptsResult,
    hatchInterruptsResult,
    huntSummary,
    huntRetry,
  ]);
  useLayoutEffect(() => {
    if (!battleResult && !showFrontierResult) return;
    const measure = () => {
      const el = document.querySelector(".battle-post-turn");
      if (!el) return;
      document.documentElement.style.setProperty(
        "--post-top",
        el.getBoundingClientRect().top + window.scrollY + "px",
      );
    };
    measure();
    const t = setTimeout(measure, 450);
    window.addEventListener("resize", measure);
    return () => {
      clearTimeout(t);
      window.removeEventListener("resize", measure);
    };
  }, [!!battleResult, battleResult?.showingRewards, showFrontierResult]);
  // Do not carry a scroll position from a long move/switch list into a new
  // result or the next battle. Expanding Battle Breakdown itself never resets it.
  useLayoutEffect(() => {
    if (page !== "battle" || !window.matchMedia("(orientation: landscape) and (max-height: 600px)").matches) return;
    const rail = document.querySelector(".battle-controls");
    if (rail) rail.scrollTop = 0;
  }, [page, !!activeBattle?.ended, !!(activeBattle?.ended && !presenting), showFrontierResult, !!battleResult, battleResult?.showingRewards]);
  function resumeEncounter() {
    setBattleIntro(false);
    setRoomId(null);
    setPage("battle");
  }
  function advanceBattleResult() {
    if (growth?.hunt && battleResult?.huntRewards) {
      setBattleResult({ ...battleResult, showingRewards: true, rewardData: battleResult.huntRewards });
      return;
    }
    if (growth && !growth.capture) {
      const details = rewardDetails(growth.before, growth.after, { omitBattleGroups: true });
      const groups = battleRewardGroups(growth.before, growth.after, battleResult?.finisherId);
      setBattleResult({ ...battleResult, showingRewards: true, rewardData: { details, groups } });
      return;
    }
    finishBattleResult();
  }
  // `next`: hunt mode's "Next encounter" button, which starts another battle in the same place.
  function finishBattleResult(opts) {
    if (endedFrontier) {
      if (facilityOf(activeBattle)==="pyramid") {
        setResumePyramidSummary(false);setBattle(null);setBattleResult(null);setGrowth(null);setPage("pyramid",{tab:true});return;
      }
      if (activeBattle?.tournament) {
        setTournamentMode(activeBattle.tournament.friend ? "friends" : "solo");
        setBattle(null);
        setRoomId(null);
        setBattleResult(null);
        setGrowth(null);
        setPage("world-tournament", { tab:true });
        if (activeBattle.tournament.friend) api("me").then(setP).catch(()=>{});
        return;
      }
      setBattle(null);
      setBattleResult(null);
      setGrowth(null);
      if (opts?.castleDesk) setOpenSeason(false);
      setPage("frontier", { tab: true, castleDesk: opts?.castleDesk === true });
      return;
    }
    // A Hunt mode catch: its rewards were shown; go to the next battle without the catch screen.
    if (growth?.hunt) {
      if (opts?.next === true && huntMode) huntAdvanceCatch();
      else {
        // Leaving (back swipe) instead: back to the location, still without the catch screen.
        setBattle(null);
        setPage("explore");
        setBattleResult(null);
        setGrowth(null);
      }
      return;
    }
    const next = opts?.next === true && huntMode && battle?.kind === "wild" && !friendBattle;
    if (next) {
      // Start tracking only the *next* encounter; the result already credited to the
      // regular battle must never be added to the Hunt a second time.
      const player = playerNow.current || p;
      const areaId = player.expeditionLocation || lastExplore.current?.areaId;
      if (areaId) lastExplore.current = { areaId, method: battle.environment?.method || lastExplore.current?.method };
      if (!huntSession.current || huntSession.current.finished || huntSession.current.stopping || huntSession.current.owner !== player.trainerId) {
        saveHuntSession({
          ...newHuntSession(player.trainerId, areaFor(areaId)?.name || areaId),
          location: lastExplore.current,
          current: { key: `receipt-${Date.now()}`, settled: true },
        });
      }
      if (!growth?.capture) {
        // Keep the arena mounted until the next encounter is ready. On failure the
        // existing Hunt retry panel is available rather than a stranded loading screen.
        return huntNext();
      }
    }
    if (growth?.capture) {
      const shown = showCatch(growth.capture, p);
      setBattle(null);
      setPage("explore");
      if (next) {
        if (shown) huntAfterCatch.current = true;
        else huntNext();
      }
    } else {
      setBattle(null);
      setPage(!battle?.tower && ["wild", "trainer"].includes(battle?.kind) ? "explore" : "friends");
    }
    setBattleResult(null);
    setGrowth(null);
  }
  function dismissShinySafeguard() {
    shinySafeguardRef.current = null;
    setShinySafeguard(null);
  }
  function guardShinyAction(kind, perform, { abandonEncounter = false, resetChain = true, incompatible = false } = {}) {
    const encounter = abandonEncounter ? p?.encounter : null;
    const shiny = encounter?.shiny ? encounter.species : null;
    const chain = resetChain && p ? chainCountFor(p) : 0;
    if (!shiny && !chain && !incompatible) return false;
    if (!shinySafeguardRef.current) {
      const warning = {
        kind, shiny, chain, target: p.huntTarget, perform, resetChain,
        owner: p.trainerId, encounterKey: encounter ? JSON.stringify(encounter) : null,
      };
      shinySafeguardRef.current = warning;
      setShinySafeguard(warning);
    }
    return true;
  }
  function requestHuntTarget(species, { syncMode = false, showTip = false } = {}) {
    if (species === p?.huntTarget) return;
    const perform = () => {
      if (species && showTip && !tipSeen("shiny-hunt")) shinyTip.show();
      return applyHunt(species, syncMode);
    };
    if (!guardShinyAction(species ? "change" : "stop", perform)) return perform();
  }
  function huntFromArea(species) {
    return requestHuntTarget(p?.huntTarget === species ? null : species, { syncMode: true });
  }
  function stopHunt() {
    if (!p?.huntTarget) return setHuntMode(false);
    return requestHuntTarget(null, { syncMode: true });
  }
  function toggleHuntMode(on) {
    if (on || !p?.huntTarget) setHuntMode(on);
    else stopHunt();
  }
  function applyHunt(species, syncMode = true) {
    return run(async () => {
      setP(await api("track", { species }));
      if (syncMode) setHuntMode(!!species);
    });
  }
  function closeHuntHatchBreak() {
    if (huntSession.current?.hatchBreak) {
      const { hatchBreak, ...session } = huntSession.current;
      saveHuntSession(session);
    }
    huntHatchHeld.current = false;
    setHuntHatchBreak(false);
    setHuntHatchError("");
  }
  async function saveHuntEgg(path, body) {
    if (!huntHatchHeld.current || lock.current) return;
    setHuntHatchError("");
    const result = await run(async () => setP(await api(path, body)), { reportError: false });
    if (!result.ok) setHuntHatchError(result.error);
  }
  async function huntNext({ resumeHatch = false } = {}) {
    // Multiple presentation/receipt updates must never start overlapping encounters. A start that has hung for
    // 30 seconds (lost connection) no longer blocks a new one.
    if (huntNextPending.current && Date.now() - huntNextPendingAt.current < HUNT_SWITCH_PENDING_LIMIT) return;
    if (huntSession.current?.stopping || huntSession.current?.finished) { endHuntSession(); return; }
    const latest = playerNow.current;
    const hatchDue = !!latest?.eggs?.hatched?.length;
    if (huntHatchHeld.current && (!resumeHatch || hatchDue || lock.current)) return;
    if (huntMode && huntSession.current?.owner === latest?.trainerId && hatchDue && !latest?.encounter) {
      // The catch can leave an apparently live arena on screen. Switch to a real break rather than
      // waiting for that stale arena, a result popup, or an idle report to let the hatch through.
      huntHatchHeld.current = true;
      saveHuntSession({ ...huntSession.current, hatchBreak: true });
      resetHuntField();
      setHuntHandoff(null);
      setHuntRetry(null);
      setBattleResult(null);
      setGrowth(null);
      setBattle(null);
      setHuntHatchBreak(true);
      return;
    }
    if (huntHatchHeld.current) closeHuntHatchBreak();
    const l = lastExplore.current;
    if (!l) { openHuntField(); setHuntHandoff(null); setHuntRetry("Choose a location before continuing your Hunt."); return; }
    huntNextPending.current = true;
    huntNextPendingAt.current = Date.now();
    setHuntRetry(null);
    setBattleResult(null);
    setGrowth(null);
    huntStarted.current = false;
    setHuntHandoff("loading");
    closeHuntField();
    try {
      const result = await explore(l.areaId, l.method, { confirmed: true, hunt: true });
      if (!huntStarted.current && !huntSession.current?.stopping && !huntSession.current?.finished)
        setHuntRetry(result?.error || "The next encounter could not start. Your Hunt is still saved.");
    } catch (e) {
      setHuntRetry(e?.message || "The next encounter could not start. Your Hunt is still saved.");
    } finally {
      huntNextPending.current = false;
      if (!huntStarted.current) {
        openHuntField();
        setHuntHandoff(null);
      }
    }
  }
  // Hunt mode after a won wild battle: no result card, straight into the next battle.
  function huntAdvanceWin() {
    const foe = activeBattle?.opponent?.species || "Pokémon";
    pushNotice(`Defeated the wild ${foe}`, { title: "Hunt mode", icon: "battle" });
    setHuntHandoff("loading");
    closeHuntField();
    setBattleResult(null);
    setGrowth(null);
    setTimeout(huntNext, 60);
  }
  // Hunt mode after a catch: its rewards card was shown; "Next Encounter" skips the catch screen.
  function huntAdvanceCatch() {
    setHuntHandoff("loading");
    closeHuntField();
    setBattleResult(null);
    setGrowth(null);
    setTimeout(huntNext, 60);
  }
  // Running in Hunt mode ends the hunt: no next battle, back to the location with Hunt mode off.
  async function huntRun() {
    await run(async () => {
      const after = await api("flee", {});
      settleHuntBattle("flee", p, after);
      setP(after);
      if (p.huntTarget) setP(await api("track", { species: null }));
      setHuntMode(false);
      endHuntSession();
      pushNotice("Hunt mode is off", { title: "You ran away", icon: "battle" });
    });
  }
  // Exploring where your shiny hunt Pokémon can't be found ends the hunt: the chain breaks and the target is
  // dropped. Ask before the encounter starts, not after it ends.
  function chainEndsHere(areaId, method) {
    const target = String(p?.huntTarget || "").toLowerCase();
    if (!target) return false;
    return !tablesFor(areaId, method, undefined, p).some((t) => t.slots.some((sl) => String(sl.species).toLowerCase() === target));
  }
  async function explore(areaId, method, opts) {
    if (!opts?.confirmed && p?.encounter) {
      setEncounterBlock(true);
      return;
    }
    if (!opts?.confirmed && !opts?.regionalActivity && chainEndsHere(areaId, method)) {
      guardShinyAction("incompatible", async () => {
        const result = await applyHunt(null);
        if (result.ok) return explore(areaId, method, { ...opts, confirmed: true });
      }, { incompatible: true });
      return;
    }
    lastExplore.current = { areaId, method };
    return await run(async () => {
      if (opts?.hunt && (huntSession.current?.stopping || huntSession.current?.finished)) return;
      setLastExpeditionArea({ region: areaFor(areaId)?.region || "kanto", areaId });
      await enterBattle((d) => {
        if (!opts?.regionalActivity && (huntMode || (huntSession.current && !huntSession.current.finished))) beginHuntBattle(areaId, p);
        huntStarted.current = true;
        if (opts?.hunt) {
          setHuntHandoff("opening");
          setPresenting(true);
        }
        setWildBattleSequence((sequence) => sequence + 1);
        setBattleIntro(true);
        setGrowth(null);
        setP(d.player);
        setBattle(d.battle);
        setRoomId(null);
        setBattleMenu("fight");
        setPage("battle");
      }, api("expedition", { region: areaId, method, ...(opts?.regionalActivity ? { regionalActivity: opts.regionalActivity } : {}), ...(opts?.regionalWeather ? { regionalWeather: opts.regionalWeather } : {}) }), opts?.hunt ? "hunt" : "wild");
    }, { wait: !!opts?.hunt, reportError: !opts?.hunt });
  }
  async function markSeen(id) {
    try {
      setP(await api("locations/seen", { id }));
    } catch {}
  }
  async function leagueAction(path, onSuccess) {
    await run(async () => {
      setP(await api(path, {}));
      if (path === "gym/abandon") { setLastExpeditionArea(null); tabMemory.current.explore = null; }
      onSuccess?.();
    });
  }
  async function startTrainer(id, areaId, regionalActivity) {
    return await run(async () => {
      setLastExpeditionArea({ region: areaFor(areaId)?.region || "kanto", areaId });
      await enterBattle((d) => {
        setWildBattleSequence(sequence => sequence + 1);
        resultShown.current=false;
        setBattleResult(null);
        setBattleIntro(true);
        setGrowth(null);
        setP(d.player);
        setBattle(d.battle);
        setRoomId(null);
        setBattleMenu("fight");
        setPage("battle");
      }, api("trainer/battle", regionalActivity ? { regionalActivity, area: areaId } : { id }), "route");
    });
  }
  function startNextLocationTrainer() {
    // Recheck the latest player after any between-battle reward or Bag action.
    const next=nextLocationTrainer(playerNow.current,battle);
    if(!next || nextLocationBlocked || lock.current)return;
    return startTrainer(next.id,next.area);
  }
  function enterRegionalCondition(event) {
    if (event.kind === "trainer-convention") return startTrainer(null, event.areaId, event.id);
    if (event.kind === "bug-contest") {
      if (huntMode || p?.huntTarget) { notify("Stop your active hunt before entering the Bug-Catching Contest."); return; }
      return explore(event.areaId, event.method || "land", { regionalActivity: event.id });
    }
    return explore(event.areaId, event.method || "land", { regionalWeather: event.id });
  }
  // The Battle Tower: each call opens the next battle of the streak in the same battle screen.
  async function startTower(ids, builds,format="singles",ranked={}) {
    return run(async () => {
      await enterBattle((d) => {
        // A new screen for each battle: the old one would skip this battle's first events as already played.
        setWildBattleSequence((sequence) => sequence + 1);
        setBattleIntro(!d.battle.frontierResumed);
        setGrowth(null);
        setBattleResult(null);
        setP(d.player);
        setBattle(d.battle);
        setRoomId(null);
        setBattleMenu("fight");
        setPage("battle");
      }, api("tower/start", { ids, ...ranked, ...(format==="doubles"?{format}:{}), ...(builds && Object.keys(builds).length ? { builds } : {}) }));
    });
  }
  const nextTower = () => frontierBattle("tower/next", {});

  // The Battle Factory and Battle Hall: `start` sets a run up (no battle yet), the others open a battle on the same screen.
  async function frontierSetup(path, body) {
    return run(async () => {
      const d = await api(path, body);
      setP(d.player);
    });
  }
  async function frontierBattle(path, body) {
    const inResult = endedFrontier && page === "battle";
    if (inResult) setBattleActionError("");
    const response = await run(async () => {
      const opening = api(path, body).then((data) => {
        if (!data?.battle?.tower || !Array.isArray(data.player?.party))
          throw Error("The next battle couldn’t be loaded. Try again.");
        return data;
      });
      await enterBattle((d) => {
        // A new screen for each battle: the old one would skip this battle's first events as already played.
        setWildBattleSequence((sequence) => sequence + 1);
        setBattleIntro(!d.battle.frontierResumed);
        setGrowth(null);
        setBattleResult(null);
        setP(d.player);
        setBattle(d.battle);
        setRoomId(null);
        setBattleMenu("fight");
        setPage("battle");
      }, opening);
    }, { reportError: !inResult });
    if (inResult && !response.ok) setBattleActionError(response.error);
  }
  function tournamentSetup(path,body) {
    return run(async()=>{ const d = await api(path,body); setP(d.player); });
  }
  const tournamentPlay = (path,body) => {
    if (path === "tournament/solo/next" && battle?.tournament && !battle.tournament.friend && !battle.ended) {
      setPage("battle");
      return;
    }
    if (path === "tournament/friends/next" && battle?.tournament?.friend && !battle.ended) {
      setPage("battle");
      return;
    }
    return frontierBattle(path,body);
  };
  function tournamentFriend(action,body) {
    return run(async()=>{
      await api(`tournament/friends/${action}`,body);
      const [list,updated] = await Promise.all([api("tournament/friends"),api("me")]);
      setTournamentBrackets(list);
      setP(updated);
    });
  }
  function tournamentRoom(id) {
    return run(async()=>{
      const list = await api("rooms");
      const room = list.find(row=>row.id === id && row.battle?.tournament);
      if (!room) throw Error("Your match isn’t ready yet.");
      setGrowth(null);
      setBattle(null);
      setBattleResult(null);
      setRooms(list);
      enterRoom(room);
    });
  }
  const frontierLeave = (facility) => run(async () => setP(await api(`${facility}/leave`, {})));
  // Pyramid writes are revision-scoped. Never replay a failed write; refresh
  // the authoritative run and, if needed, restore the saved encounter.
  async function loadPyramid(path="pyramid",body) {
    setPyramidError("");
    // Capture/recruit actions settle through the existing revision-scoped API
    // after the encounter ends. Keep the finished stage on screen while the
    // authoritative reward state changes; never replay the actual battle.
    const keepResult=page==="battle"&&battle?.ended&&battle?.tower?.facility==="pyramid"&&path==="pyramid/action"&&["catch","recruit","skipCatch","draft","draftSkip","skipDraft","learnEvolutionMove","skipEvolutionMove","relic","skipRelic","roster"].includes(body?.action);
    const response=await run(async()=>{
      if(page==="pyramid"&&body?.action==="catch")document.querySelector(".pyramid-saved-capture-stage")?.scrollIntoView({block:"nearest",behavior:"instant"});
      const animate=(keepResult||page==="pyramid")&&body?.action==="catch"&&document.querySelector(".battle-canvas[data-ready=true]")
        ? pyramidCaptureAnimation(playerNow.current?.tower?.pyramid?.run,body.ball,playerNow.current?.name) : null;
      let d;
      try {d=await api(path,body);} catch(error){await animate?.finish({error:true});throw error;}
      if(animate){
        const receipt=d?.player?.tower?.pyramid?.run,outcome=receipt?.reward?.catchOutcome;
        await animate.finish(receipt?.id===body.id&&["caught","failed","fled","exhausted"].includes(outcome)
          ? {caught:outcome==="caught",fled:outcome==="fled",exhausted:outcome==="exhausted"} : {error:true});
      }
      if(!Array.isArray(d?.player?.party)||!d.player.tower?.pyramid)throw Error("The expedition could not be loaded.");
      if(d.battle&&!d.battle.ended&&d.battle.tower?.facility==="pyramid"){
        setResumePyramidSummary(false);
        await enterBattle(next=>{
          setWildBattleSequence(v=>v+1);setBattleIntro(!next.battle.frontierResumed);setGrowth(null);setBattleResult(null);
          setP(next.player);setBattle(next.battle);setRoomId(null);setBattleMenu("fight");setPage("battle");
        },Promise.resolve(d));
        const effects=d.player.tower.pyramid.run?.relicFeedback;
        if(effects?.length)pushNotice(effects.map(r=>r.label+" · "+r.detail).join("  /  "),{title:"Relics activated",icon:"star",tier:"toast"});
      }else{
        setP(d.player);
        const restoredRun=d.player.tower.pyramid.run;
        if(keepResult&&restoredRun?.id===body.id&&restoredRun.phase==="reward")return;

        if(!liveBattleRef.current||battle?.tower?.facility==="pyramid"){setBattle(null);setBattleResult(null);setGrowth(null);}setPage("pyramid");
      }
    },{reportError:false});
    if(!response.ok){
      setPyramidError(response.error);
      if(path!=="pyramid"){
        // Reads are safe after an ambiguous write response. They won't repeat the action.
        try{
          const d=await api("pyramid");
          if(d?.player?.tower?.pyramid){setP(d.player);if(d?.battle&&!d.battle.ended&&d.battle.tower?.facility==="pyramid"){setBattle(d.battle);setPage("battle");}}
        }catch{}
      }
      if(!keepResult)notify(response.error,true);
    }
    return response;
  }
  function pyramidAction(action,extra={}){
    const runState=playerNow.current?.tower?.pyramid?.run;
    if(!runState)return;
    return loadPyramid("pyramid/action",{id:runState.id,revision:runState.revision,action,...(runState.expeditionVersion===1?{expeditionVersion:1}:{}),...extra});
  }
  // A daily Pyramid entry is refreshed exactly at the authoritative reset
  // while Frontier is open (including its entry dialog). Merge only clock
  // metadata, never a stale whole-player snapshot or another account's run.
  const pyramidResetAt=p?.tower?.pyramid?.dailyEntry?.resetAt;
  const pyramidHasRun=Boolean(p?.tower?.pyramid?.run);
  const pyramidOwner=p?.trainerId||p?.name;
  useEffect(()=>{
    if(guest||!token||!["frontier","pyramid-hub"].includes(page)||!pyramidOwner||pyramidHasRun||!Number.isFinite(pyramidResetAt))return;
    let cancelled=false,timer=null,inFlight=false;
    const session=getToken(),owner=pyramidOwner,boundary=pyramidResetAt;
    const alive=()=>!cancelled&&session===getToken()&&(playerNow.current?.trainerId||playerNow.current?.name)===owner&&["frontier","pyramid-hub"].includes(pageNow.current)&&!playerNow.current?.tower?.pyramid?.run&&playerNow.current?.tower?.pyramid?.dailyEntry?.resetAt===boundary;
    const schedule=delay=>{clearTimeout(timer);timer=setTimeout(refresh,Math.min(2147483647,Math.max(0,delay)));};
    let retry=0;
    async function refresh(){
      if(!alive()||inFlight)return;
      if(Date.now()<boundary){schedule(boundary-Date.now()+200);return;}
      if(document.visibilityState==="hidden")return;
      if(lock.current||quietSave.current){if(retry++<2)schedule(1500);return;}
      inFlight=true;
      try{
        const next=await api("me"),entry=next?.tower?.pyramid;
        if(!alive()||(next?.trainerId||next?.name)!==owner||!entry?.dailyEntry||entry.dailyEntry.resetAt<=boundary)return;
        setP(current=>{
          if(!current||session!==getToken()||(current.trainerId||current.name)!==owner||current.tower?.pyramid?.run||current.tower?.pyramid?.dailyEntry?.resetAt!==boundary)return current;
          return {...current,tower:{...current.tower,pyramid:{...current.tower.pyramid,dailyEntry:entry.dailyEntry,freeToday:entry.freeToday,entryTickets:entry.entryTickets,canAffordEntry:entry.canAffordEntry,bpLeft:entry.bpLeft}}};
        });
      }catch{}finally{inFlight=false;if(alive()&&retry++<1)schedule(15000);}
    }
    const wake=()=>{if(Date.now()>=boundary&&!inFlight){retry=0;void refresh();}};
    schedule(boundary-Date.now()+200);
    document.addEventListener("visibilitychange",wake);window.addEventListener("focus",wake);
    return()=>{cancelled=true;clearTimeout(timer);document.removeEventListener("visibilitychange",wake);window.removeEventListener("focus",wake);};
  },[guest,token,page,pyramidOwner,pyramidResetAt,pyramidHasRun]);
  const savePyramidMoves=async(species,moves,revision)=>{
    const result=await run(async()=>{const d=await api("pyramid/loadout",{species,moves,revision});if(!d?.player?.tower?.pyramid)throw Error("The moveset could not be saved.");setP(d.player);},{reportError:false});
    if(!result.ok){try{const next=await api("me");if(next?.tower?.pyramid)setP(next);}catch{}}
    return result;
  };
  const pyramidActions={coop:()=>{setPyramidCoopEntry(true);setOpenSeason(false);setPage("pyramid-hub");},hub:async fromSeason=>{
    setPyramidCoopEntry(false);
    // Resume the authoritative existing run with a read only. This restores
    // an in-progress battle, unresolved capture/reward, or the route directly.
    // A new climb still opens the overview and requires its usual explicit start.
    if(playerNow.current?.tower?.pyramid?.run){
      const result=await loadPyramid();
      if(result?.ok)setOpenSeason(false);
      return result;
    }
    if(fromSeason)setOpenSeason(v=>v||true);else setOpenSeason(false);
    setPage("pyramid-hub");
  },open:()=>loadPyramid(),start:(collectionSpecies,starterChoices={},ascension)=>playerNow.current?.tower?.pyramid?.collectionVersion===1?loadPyramid("pyramid/start",{collectionSpecies,rewardDraft:1,...(playerNow.current?.tower?.pyramid?.lootVersion===1?{lootVersion:1}:{}),...(playerNow.current?.tower?.pyramid?.ascensionVersion===1&&ascension!==undefined?{ascensionVersion:1,ascension}:{}),...(playerNow.current?.tower?.pyramid?.expeditionVersion===1?{expeditionVersion:1}:{}),...(playerNow.current?.tower?.pyramid?.startingLoadoutVersion===1?{startingLoadoutVersion:1}:{}),...(Object.keys(starterChoices).length?{starterChoices}:{})}):Promise.resolve({ok:false,error:"Update the game server to start a Pyramid expedition."})};
  const frontierActions = {
    onFactoryStart: format => frontierSetup("factory/start", format==="doubles"?{format}:{}),
    onFactoryPick: (indexes) => frontierBattle("factory/pick", { indexes }),
    onFactoryNext: (swap) => frontierBattle("factory/next", { swap }),
    onFactoryLeave: () => frontierLeave("factory"),
    onHallStart: (ids, builds) => frontierSetup("hall/start", { ids, ...(builds && Object.keys(builds).length ? { builds } : {}) }),
    onHallNext: (type) => frontierBattle("hall/next", { type }),
    onHallLeave: () => frontierLeave("hall"),
  };
  const seasonActions={
    start:(season,ids,builds,format,type)=>{
      const ranked={ranked:true,seasonId:season.id,type};
      return season.facility==="tower"?startTower(ids,builds,format,ranked):frontierSetup(season.facility+"/start",{ids,builds,format,...ranked});
    },
    claim:(id,goal,family)=>run(async()=>setP(await api("frontier/seasons/claim",{id,goal,family}))),
    ribbon:(id,pokemonId)=>run(async()=>setP(await api("frontier/seasons/ribbon",{id,pokemonId}))),
    ranks:(id,board)=>api("frontier/seasons?id="+encodeURIComponent(id)+"&board="+encodeURIComponent(board)),
    onClose:()=>setOpenSeason(false),
  };
  const seenSeason=(key,preview=false)=>run(async()=>{
    setP(await api("frontier/seasons/seen",{key}));
    if(preview){setOpenSeason(p?.seasonView?.announcement?.seasonId||true);setPage("frontier",{tab:true});}
  });
  const expansionActions = {
    onStart: (facility, ids, builds,format) => frontierSetup(`${facility}/start`, { ids, builds,...(format==="doubles"?{format}:{}) }),
    onNext: (facility, lead) => frontierBattle(`${facility}/next`, Array.isArray(lead)?{leads:lead}:{lead}),
    onLeave: frontierLeave,
    onStop: (tile, battle, runId) => frontierSetup("arcade/stop", { tile, battle, runId }),
    onService: (action, id, battle, runId) => frontierSetup("castle/service", { action, id, battle, runId }),
  };
  function runFromBanner() {
    if (!guardShinyAction("leave", fleeFromBanner, { abandonEncounter: true, resetChain: !!p?.encounter })) return fleeFromBanner();
  }
  async function fleeFromBanner() {
    await run(async () => {
      setP(await api("flee", {}));
      setBattle(null);
      setBattleResult(null);
      setGrowth(null);
    });
  }
  // A server restart loses the live simulator, not the saved encounter or chain.
  // Ask the server to resume it. Do not replay a potentially stale move or throw.
  async function recoverWildBattle(error) {
    if (guest || friendBattle || battle?.kind !== "wild" ||
        !["Start a battle first.", "There is no wild encounter to catch."].includes(error?.message)) return false;
    const [next, restored] = await Promise.all([api("me"), api("battle")]);
    setP(next);
    setBattle(restored);
    setGrowth(null);
    setBattleResult(null);
    setPresenting(false);
    setBattleMenu("fight");
    if (restored?.kind === "wild" && !restored.ended) {
      setWildBattleSequence((seq) => seq + 1);
      setHuntRetry(null);
      setBattleActionError("");
      notify("Battle restored. Choose your action again.");
    } else if (!next?.encounter && huntMode && huntSession.current?.location?.areaId) {
      const count = chainCountFor(next);
      setHuntRetry(count ? `Your ${speciesLabel(next.huntTarget)} chain is saved at ${count.toLocaleString()}. Continue when you’re ready.` :
        "Your previous battle is no longer active. Continue when you’re ready.");
    } else notify("That battle is no longer active.");
    return true;
  }
  async function move(choice) {
    if (busy || presenting || activeBattle?.waiting || activeBattle?.ended) return;
    setPyramidSwitchPreview(null);
    pendingPyramidSwitch.current = null;
    const slot = /^switch ([1-6])$/.exec(choice)?.[1];
    if (slot && activeBattle?.tower?.facility === "pyramid" && activeBattle.format === "singles") {
      const index = Number(slot) - 1, member = activeBattle.party?.[index], request = activeBattle.request?.side?.pokemon?.[index];
      const nick = request?.ident?.split(": ")[1];
      if (member?.hp > 0 && !member.active && nick && member.moves?.length)
        pendingPyramidSwitch.current = { key: presentationKey, cursor: eventCursor, nick,
          moves: member.moves.map(m => ({ id: m.id, move: m.name, pp: m.pp, maxpp: m.maxpp })) };
    }

    setBattleActionError("");
    const result = await run(async () => {
      // Acknowledge input immediately while the authoritative turn is resolving.
      if (friendBattle) {
        const r = await api(`rooms/${roomId}/move`, { choice, ...(activeBattle?.choiceVersion ? { choiceVersion: activeBattle.choiceVersion } : {}) });
        setRooms((prev) => prev.map((x) => (x.id === r.id ? r : x)));
        if (r.battle.ended) setP(await api("me"));
      } else {
        try { applyBattleUpdate(await api("move", { choice, ...(battle?.frontierToken?{frontierToken:battle.frontierToken}:{}), ...(battle?.tower?.facility==="pyramid"?{pyramidRevision:battle.tower.revision,...(playerNow.current?.tower?.pyramid?.run?.expeditionVersion===1?{expeditionVersion:1}:{})}:{}) })); }
        catch (error) {
          if(battle?.tower?.facility==="pyramid"){
            try{const d=await api("pyramid");if(d?.player){setP(d.player);if(d.battle)setBattle(d.battle);else {setBattle(null);setPage("pyramid",{tab:true});}}}catch{}
          }else if(await recoverWildBattle(error))return;
          throw error;
        }
      }
      setBattleMenu("fight");
    }, { reportError: false });
    if (result?.ok === false) {
      pendingPyramidSwitch.current = null;setPyramidSwitchPreview(null);
      setBattleActionError(result.error);
      notify(result.error, true);
    }
  }

  async function doCatch(ball) {
    await run(async () => {
      let resolveOutcome;
      const outcome = new Promise((resolve) => {
        resolveOutcome = resolve;
      });
      const departure = battleTabDeparture.current;
      let finishVisual;
      const visual = new Promise((resolve) => {
        finishVisual = resolve;
      });
      // Presentation reads the authoritative result; it never rolls a second catch.
      window.dispatchEvent(
        new CustomEvent("rivals:throw-ball", {
          detail: { ball, trainer: p.name, outcome, complete: finishVisual, species: p.encounter?.species },
        }),
      );
      const fallback = setTimeout(finishVisual, 5500);
      let d;
      try {
        d = await api("catch", { ball });
      } catch (error) {
        resolveOutcome({ error: true });
        clearTimeout(fallback);
        if (await recoverWildBattle(error)) return;
        throw error;
      }
      // A failed throw can also clear the encounter if the wild Pokémon faints that turn.
      const caught = Boolean(d.caught);
      resolveOutcome({ caught });
      await visual;
      clearTimeout(fallback);
      if (caught) {
        queueBattleLearned(p, d.player);
        const result = battleGrowth(p, d.player);
        // A hunt records one catch and moves on without building a second, per-catch reward card.
        if (!friendBattle && d.caught && (huntMode || (huntSession.current && !huntSession.current.finished))) {
          const receipt = { pokemon: d.caught, message: d.message };
          if (!huntSession.current) beginHuntBattle(p.expeditionLocation, p);
          settleHuntBattle("catch", p, d.player, receipt.pokemon, ball);
          scheduleCatchFanfare(departure);
          setP(d.player);
          setGrowth({ ...result, capture: receipt, hunt: true });
          setBattleResult(null);
          pushNotice(`${receipt.pokemon.species} Lv. ${receipt.pokemon.level}`, { title: "Caught!", icon: "ball" });
          if (receipt.pokemon.shiny) {
            if (d.player.huntTarget) setP(await api("track", { species: null }));
            setHuntMode(false);
          }
          return;
        }
        const contest = Object.entries(d.player.regionalActivities || {}).find(([region, rec]) =>
          rec.kind === "bug-contest" && rec.status === "caught" &&
          (p.regionalActivities?.[region]?.id !== rec.id || p.regionalActivities?.[region]?.status !== "caught")
        )?.[1];
        const receipt = d.caught && {
          pokemon: d.caught,
          dexEntry: caughtDexEntry(p, d.player, d.caught),
          message: contest ? `Bug-Catching Contest: ${contest.score} points${contest.rank ? ` · ${contest.rank}` : ""}.` : d.message,
          rewards: rewardDetails(p, d.player, { omitBattleGroups: true }),
          groups: battleRewardGroups(p, d.player),
        };
        if (
          receipt &&
          result.stats.length &&
          currentPage.current === "battle"
        ) {
          setGrowth({ ...result, capture: receipt });
          setP(d.player);
          if (result.animate)
            await new Promise((resolve) => setTimeout(resolve, 920));
          if (currentPage.current === "battle") {
            setBattleResult({ outcome: "Pokémon caught!", step: 0 });
          } else {
            showCatch(receipt, d.player);
            setGrowth(null);
            setBattle(null);
          }
          scheduleCatchFanfare(departure);
          return;
        }
        scheduleCatchFanfare(departure);
        if (receipt) showCatch(receipt, d.player);
      }
      if (d.battle) applyBattleUpdate(d);
      else {
        setP(d.player);
        setBattle(d.battle);
      }
      if (!d.battle && currentPage.current === "battle") setPage("explore");
    });
  }
  function enterRoom(room, guard = null, onDeferred = null) {
    // The ready response, room poll and manual resume may arrive together.
    // One room gets one shutter/intro; never restart it while it is entering.
    if (friendEntryInFlight.current || (pageNow.current === "battle" && roomId === room.id)) return;
    const intro =
      !enteredRooms.current.has(room.id) &&
      room.battle?.turn === 1 &&
      !room.battle?.ended;
    const entry = { id: room.id };
    friendEntryInFlight.current = entry;
    const apply = () => {
      if (friendEntryInFlight.current !== entry) return;
      if (guard && !guard()) {
        onDeferred?.();
        return;
      }
      enteredRooms.current.add(room.id);
      setWaitingFriendRoom(id => id === room.id ? null : id);
      setFriendEntryOffer(id => id === room.id ? null : id);
      setBattleIntro(intro);
      setRoomId(room.id);
      setBattleMenu("fight");
      setPage("battle");
    };
    const clear = () => { if (friendEntryInFlight.current === entry) friendEntryInFlight.current = null; };
    if (intro) enterBattle(apply, Promise.resolve(room)).finally(clear);
    else { try { apply(); } finally { clear(); } }
  }
  async function practice() {
    await run(async () => {
      await enterBattle((b) => {
        setGrowth(null);
        setBattleIntro(true);
        setBattle(b);
        setRoomId(null);
        setBattleMenu("fight");
        setPage("battle");
      }, api("battle", {}));
    });
  }
  async function pauseFrontierBattle() {
    if(!parallelFrontierBattle||busy||presenting)return;
    const result=await run(async()=>{
      const updated=await api("frontier/pause",{facility:facilityOf(battle),frontierToken:battle.frontierToken,...(facilityOf(battle)==="pyramid"&&playerNow.current?.tower?.pyramid?.run?.expeditionVersion===1?{expeditionVersion:1}:{})});
      setP(updated);setConfirm(null);setBattle(null);setBattleResult(null);setGrowth(null);setRoomId(null);setBattleIntro(false);
      setPage("frontier",{tab:true});
    });
    return result;
  }
  async function leaveBattle() {
    if(battle?.tower?.facility==="pyramid"){
      setConfirm(null);await pyramidAction("abandon");return;
    }
    await run(async () => {
      if (friendBattle) {
        await api(`rooms/${roomId}/leave`, {});
        setRooms(await api("rooms"));
        setP(await api("me"));
        setRoomId(null);
      } else {
        const stopTracking = battle?.kind === "wild" && huntMode && !!p.huntTarget;
        const after = await api("flee", {...(stopTracking ? { stopTracking: true } : {}),...(battle?.frontierToken?{frontierToken:battle.frontierToken}:{}),...(battle?.tower?.facility==="pyramid"&&playerNow.current?.tower?.pyramid?.run?.expeditionVersion===1?{expeditionVersion:1}:{})});
        settleHuntBattle("flee", p, after);
        setP(after);
        if (!huntSession.current || huntSession.current.finished) setBattle(null);
        // Running ends Hunt mode (it never starts another battle).
        if (battle?.kind === "wild" && huntMode) {
          if (stopTracking && after.huntTarget) setP(await api("track", { species: null }));
          setHuntMode(false);
        }
      }
      setConfirm(null);
      if (huntSession.current && !huntSession.current.finished && battle?.kind === "wild") endHuntSession();
      else if (activeBattle?.tournament) {
        setTournamentMode(activeBattle.tournament.friend ? "friends" : "solo");
        setPage("world-tournament",{tab:true});
      } else setPage(!battle?.tower && ["wild", "trainer"].includes(battle?.kind) ? "explore" : "friends");
    });
  }
  // Tapping Battle opens a popup: Party or Rental, then which Pokémon to bring (3 for Singles, 4 for Doubles). `setup` says what it is for.
  const [cosmeticsOpen, setCosmeticsOpen] = useState(false);
  const [stepsAskOpen, setStepsAskOpen] = useState(() => stepsAvailable() && !stepsAsked());
  // Walk to hatch: hand the steps counted since last time to the game when the app opens or returns to the front, and every
  // few minutes while it is open.
  const stepTrainer = p?.trainerId;
  useEffect(() => {
    if (!stepTrainer) return undefined;
    let stopped = false;
    let syncing = false;
    const canSync = () => !stopped && currentPage.current !== "battle" &&
      !huntNextPending.current && !lock.current && playerNow.current?.trainerId === stepTrainer;
    const sync = async () => {
      if (syncing || !canSync()) return;
      syncing = true;
      try {
        await syncSteps({ trainerId: stepTrainer, api: async (path, body) => {
          // The native Health query can finish after a battle starts. Defer without consuming the step
          // window, and serialize the actual save with gameplay so an older response can't overwrite a catch.
          if (!canSync()) throw new Error("Step sync deferred");
          let next;
          await quietly(async () => {
            next = await api(path, body);
            if (!stopped && playerNow.current?.trainerId === stepTrainer) setP(next);
          });
          return next;
        } });
      } catch {} finally {
        syncing = false;
      }
    };
    sync();
    const timer = setInterval(sync, 5 * 60000);
    const onShow = () => document.visibilityState === "visible" && sync();
    document.addEventListener("visibilitychange", onShow);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [stepTrainer]);
  // Professor Oak's offer of Johto (once Kanto's Champion is beaten): shown once a session unless put off.
  const [offerLater, setOfferLater] = useState(null);
  // Set once a region opens, so the new partner can be shown joining before the player is taken there.
  const [regionReveal, setRegionReveal] = useState(null);
  // The last region's Champion: a one-time finale per trainer (remembered on this device).
  const finaleKey = p?.trainerId ? `rivals.finale.v1:${p.trainerId}:${p.grandChampionAt || 0}` : null;
  const [finaleSeen, setFinaleSeen] = useState(0);
  const seen = (key) => { try { return !!localStorage.getItem(key); } catch { return true; } };
  const grandDue = !!p && !!finaleKey && championBeaten(p, "hoenn") && !seen(finaleKey);
  // Sinnoh's Champion has a celebration of its own, after the Grand Champion one if both are waiting.
  const sinnohKey = p?.trainerId ? `rivals.finale.sinnoh.v1:${p.trainerId}` : null;
  const sinnohDue = !!p && !!sinnohKey && championBeaten(p, "sinnoh") && !seen(sinnohKey);
  const finaleRegion = grandDue ? "hoenn" : sinnohDue ? "sinnoh" : null;
  const showFinale = !!finaleRegion;
  const offeredRegion = nextRegionReady(p);
  // One-time update prompts take turns with each other and with the Champion and new-region celebrations.
  const splitDue = !!p && !p.simulated && splitPopupDue(p);
  // Battles are drawn in the art of the region they are fought in.
  const battleArt = visualStyle(prefs.visualStyle, p?.currentRegion);
  useEffect(() => setVisualRegion(p?.currentRegion), [p?.currentRegion]);
  setBattleSpriteStyle(battleArt);
  setBuildSinnoh((p?.regionsOpen || []).includes("sinnoh"));
  useEffect(() => setOfferLater(null), [p?.trainerId]);
  const lobbyEpoch = useRef(0);
  const [rivalsAvailable, setRivalsAvailable] = useState(false);
  const [legacyTournamentAvailable, setLegacyTournamentAvailable] = useState(false);
  const [tournamentBrackets,setTournamentBrackets] = useState([]);
  const [tournamentMode,setTournamentMode] = useState("solo");
  // The compatible server already advertises tournament support in the restored player.
  // Do not wait for a second network request after Battles paints to mount its card.
  const tournamentInProfile = p?.worldTournamentCompetitive === 1;
  const tournamentUnlocked = !!p && tournamentOpen(p);
  const tournamentAvailable = tournamentInProfile || legacyTournamentAvailable;
  const hasTournament = tournamentUnlocked && (guest || p.simulated || tournamentAvailable);
  const tournamentInvites = tournamentBrackets.filter(b=>!b.joined && !b.result && b.host !== p?.name).length;
  useEffect(()=>{setLegacyTournamentAvailable(false);setTournamentBrackets([]);},[token,p?.name,guest]);
  useEffect(()=>{
    if (!tournamentAvailable || guest || !p?.name || !["friends","world-tournament"].includes(page)) return;
    let mounted = true, inFlight = false;
    const poll = async () => {
      if (inFlight || document.hidden) return;
      inFlight = true;
      try { const list = await api("tournament/friends"); if (mounted && Array.isArray(list)) setTournamentBrackets(list); } catch {} finally { inFlight = false; }
    };
    poll();
    const timer = setInterval(poll,page === "world-tournament" ? 2200 : 8000);
    return () => { mounted = false; clearInterval(timer); };
  },[tournamentAvailable,token,p?.name,guest,page]);
  const [rivalsStats, setRivalsStats] = useState(null);
  const [rivalsStatsError, setRivalsStatsError] = useState(false);
  const [rivalsStatsAttempt, setRivalsStatsAttempt] = useState(0);
  const [rivalName, setRivalName] = useState(null);
  const autoOpenedRematch = useRef(null);
  const battlesFamily = ["friends", "battle", "battle-stats", "rivalry", "world-tournament"].includes(page);
  // A server from before the profile flag can still advertise standard cups in health.
  const checkBattleCapabilities = battlesFamily || (tournamentUnlocked && !tournamentInProfile);
  const showRivals = rivalsAvailable && !guest && !p?.simulated;
  useEffect(() => {
    setRivalsAvailable(false);
    setRivalsStats(null);
    setRivalsStatsError(false);
    setRivalName(null);
    autoOpenedRematch.current = null;
  }, [token, p?.name, guest]);
  useEffect(() => {
    if (!checkBattleCapabilities || !token || !p?.name || guest || p.simulated) return;
    let mounted = true;
    api("health").then(health => {
      if (mounted) { setRivalsAvailable(health?.friendRivalries === 1); setLegacyTournamentAvailable(health?.worldTournament === 1); }
    }).catch(() => {});
    return () => { mounted = false; };
  }, [checkBattleCapabilities, token, p?.name, p?.simulated, guest]);
  useEffect(() => {
    if (!showRivals || !["friends", "battle-stats", "rivalry"].includes(page)) return;
    let mounted = true;
    setRivalsStatsError(false);
    api("friend-battle-stats").then(data => {
      if (!data?.totals || !Array.isArray(data?.games) || !Array.isArray(data?.series)) throw Error("Battle stats are unavailable.");
      if (mounted) setRivalsStats(data);
    }).catch(() => { if (mounted) setRivalsStatsError(true); });
    return () => { mounted = false; };
  }, [showRivals, page, p?.name, token, rivalsStatsAttempt]);
  const battleLobbyPath = "battle-rooms?teamPreview=1&rivalries=1&fullTeamRooms=1";
  async function refreshBattleLobbies(stillCurrent = () => true) {
    const epoch = lobbyEpoch.current;
    try {
      let read = lobbyRead.current;
      if (!read || read.epoch !== epoch || read.token !== token) {
        read = { epoch, token, promise: api(battleLobbyPath) };
        lobbyRead.current = read;
      }
      let list;
      try { list = await read.promise; }
      finally { if (lobbyRead.current === read) lobbyRead.current = null; }
      if (stillCurrent() && epoch === lobbyEpoch.current) {
        setLobbiesAvailable(Array.isArray(list));
        setBattleLobbies(Array.isArray(list) ? list : []);
      }
    } catch {
      if (stillCurrent() && epoch === lobbyEpoch.current) setLobbiesAvailable(previous => previous ?? false);
    }
  }
  useEffect(() => {
    lobbyEpoch.current++;
    setBattleLobbies([]);
    setLobbiesAvailable(null);
    setRoomPreviewAvailable(false);
    setFullTeamRooms(false);
  }, [p?.name]);
  useEffect(() => {
    if (!token || !p?.name || guest || p.simulated || page !== "friends") return;
    let mounted = true;
    const poll = () => { if (!document.hidden) refreshBattleLobbies(() => mounted); };
    api("health").then(health => { if (mounted) {setRoomPreviewAvailable(health?.battleRoomPreview === 1);setFullTeamRooms(health?.fullTeamRooms === 1 && health?.battleRoomPreview === 1);} }).catch(() => {});
    poll();
    const timer = setInterval(poll, lobbyActive ? 2000 : 5000);
    const visible = () => { if (!document.hidden) poll(); };
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("online", visible);
    return () => {
      mounted = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("online", visible);
    };
  }, [token, p?.name, p?.simulated, guest, page === "friends", lobbyActive]);

  // Roster choices now come from the authoritative room, including across devices.
  const chooseLobbyTeam = room => {
    setSetup({ kind: "lobby", room, title: `${BATTLE_ROOM_FORMATS[room.format].label} room` });
  };
  const openLobby = (format, bestOf = 1) => {
    // Choose the team size before publishing a room. Joiners see the host’s
    // fixed format; an abandoned preview never creates an empty room.
    if (fullTeamRooms && roomPreviewAvailable && ["singles", "doubles"].includes(format)) {
      setSetup({ kind: "openLobby", format, bestOf, teamPreview: true, title: `${BATTLE_ROOM_FORMATS[format].label} room` });
      return;
    }
    return run(async () => {
    const room = await api("battle-rooms", { format, ...(fullTeamRooms ? {fullTeamRooms:true} : {}), ...(roomPreviewAvailable ? { teamPreview: true } : {}), ...(showRivals && bestOf === 3 ? { bestOf: 3, teamPreview: true } : {}) });
    lobbyEpoch.current++;
    setBattleLobbies(prev => [room, ...prev.filter(r => r.id !== room.id)]);
    chooseLobbyTeam(room);
    });
  };
  const createPreviewLobby = (choice, bestOf) => run(async () => {
    const room = await api("battle-rooms", { format: choice.style, fullTeamRooms: true, teamPreview: true, roster: choice.team, builds: choice.builds, ...(showRivals && bestOf === 3 ? { bestOf: 3 } : {}) });
    lobbyEpoch.current++;
    setBattleLobbies(prev => [room, ...prev.filter(r => r.id !== room.id)]);
  });
  const joinLobby = (room, seat) => run(async () => {
    const joined = await api(`battle-rooms/${room.id}/join`, { seat, ...(room.teamPreview ? { teamPreview: true } : {}), rivalries: true, fullTeamRooms:true });
    lobbyEpoch.current++;
    setBattleLobbies(prev => [joined, ...prev.filter(r => r.id !== joined.id)]);
    chooseLobbyTeam(joined);
  });
  const respondRematch = (room, accept) => run(async () => {
    const updated = await api(`rooms/${room.id}/rematch`, { accept });
    setRooms(prev => [...prev.filter(r => r.id !== updated.id), updated]);
  });
  const continueRematch = oldRoom => run(async () => {
    const id = oldRoom.rematch?.nextRoomId;
    if (!id) return;
    const session = token;
    const lobbies = await api(battleLobbyPath);
    if (getToken() !== session || pageNow.current !== "battle") return;
    const room = lobbies?.find(r => r.id === id && r.joined);
    if (!room) throw Error("This rematch room is no longer available. Check Battle Rooms.");
    lobbyEpoch.current++;
    setBattleLobbies(prev => [room, ...prev.filter(r => r.id !== room.id)]);
    setBattle(null);
    setBattleResult(null);
    setGrowth(null);
    setRoomId(null);
    setPage("friends", { tab: true });
    chooseLobbyTeam(room);
  });
  const successor = rooms.find(r => r.id === currentRoom?.rematch?.nextRoomId && r.started);
  const nextRematch = showRivals && !successor && currentRoom?.battle?.ended && currentRoom.rematch?.nextRoomId;
  useEffect(() => {
    if (page !== "battle" || !nextRematch || busy || presenting || autoOpenedRematch.current === nextRematch) return;
    autoOpenedRematch.current = nextRematch;
    void continueRematch(currentRoom);
  }, [page, nextRematch, busy, presenting]);
  const readyLobby = (room, { team, source, builds, itemOverrides }) => run(async () => {
    try {
      const revealing = room.teamPreview && room.phase === "roster";
      const out = await api(`battle-rooms/${room.id}/${revealing ? "preview" : "ready"}`, revealing
        ? { roster: team, builds } : { team, source, ...(room.teamPreview ? { revision: room.revision, ...(itemOverrides && Object.keys(itemOverrides).length ? {itemOverrides} : {}) } : { builds }) });
      lobbyEpoch.current++;
      if (out.room?.battle) {
        setBattleLobbies(prev => prev.filter(r => r.id !== room.id));
        setRooms(prev => [...prev.filter(r => r.id !== room.id), out.room]);
        friendEntryDismissed.current.delete(room.id);
        setWaitingFriendRoom(room.id);
      } else if (out.lobby) {
        setBattleLobbies(prev => [out.lobby, ...prev.filter(r => r.id !== room.id)]);
        if (!revealing && out.lobby.seats.some(seat => seat.name === p.name && seat.ready)) {
          // Discard a poll issued before this acknowledged lock. Its earlier
          // unready snapshot must not erase the new wait intent.
          roomRead.current = null;
          friendEntryDismissed.current.delete(room.id);
          setWaitingFriendRoom(room.id);
        }
      }
    } catch (error) {
      await refreshBattleLobbies();
      throw error;
    }
  });
  const notReadyLobby = room => run(async () => {
    const out = await api(`battle-rooms/${room.id}/ready`, { ready: false, ...(room.teamPreview ? { revision: room.revision } : {}) });
    lobbyEpoch.current++;
    if (out.room?.battle) {
      setBattleLobbies(prev => prev.filter(r => r.id !== room.id));
      setRooms(prev => [...prev.filter(r => r.id !== room.id), out.room]);
      setWaitingFriendRoom(room.id);
    } else if (out.lobby) {
      setWaitingFriendRoom(id => id === room.id ? null : id);
      setFriendEntryOffer(id => id === room.id ? null : id);
      friendEntryPrompted.current.delete(room.id);
      setBattleLobbies(prev => [out.lobby, ...prev.filter(r => r.id !== room.id)]);
    }
  });
  const inviteOpenLobby = async (room, seat, name, cancel = false) => {
    return run(async () => {
      try {
        const updated = await api(`battle-rooms/${room.id}/invite`, { seat, ...(cancel ? { cancel: true } : { name }) });
        lobbyEpoch.current++;
        setBattleLobbies(prev => [updated, ...prev.filter(r => r.id !== room.id)]);
      } catch (error) {
        await refreshBattleLobbies();
        throw error;
      }
    }, { reportError: cancel });
  };
  const declineLobby = room => run(async () => {
    await api(`battle-rooms/${room.id}/decline`, {});
    lobbyEpoch.current++;
    setBattleLobbies(prev => prev.filter(r => r.id !== room.id));
  });
  const leaveLobby = room => run(async () => {
    await api(`battle-rooms/${room.id}/leave`, {});
    setWaitingFriendRoom(id => id === room.id ? null : id);
    setFriendEntryOffer(id => id === room.id ? null : id);
    friendEntryPrompted.current.delete(room.id);
    lobbyEpoch.current++;
    setBattleLobbies(prev => prev.filter(r => r.id !== room.id));
    await refreshBattleLobbies();
  });
  const refreshFriends = async () => {
    friendRead.current = null;
    setFriendsData({ ...(await api("friends")), loaded: true });
    retryRooms.current?.();
  };
  // Sends a friend request (or becomes friends at once if they already asked). Returns true when it went through.
  async function requestFriend(name) {
    let ok = false;
    await run(async () => {
      const r = await api("friends/request", { name });
      notify(r.status === "friends" ? `You and ${r.name} are now friends!` : `Friend request sent to ${r.name}.`);
      await refreshFriends();
      ok = true;
    });
    return ok;
  }
  const answerFriend = (name, accept) =>
    run(async () => {
      await api("friends/respond", { name, accept });
      if (accept) notify(`You and ${name} are now friends!`);
      await refreshFriends();
    });
  const cancelFriendRequest = (name) =>
    run(async () => {
      await api("friends/cancel", { name });
      await refreshFriends();
    });
  const removeFriend = (name) =>
    run(async () => {
      await api("friends/remove", { name });
      notify(`${name} was removed from your friends.`);
      await refreshFriends();
    });
  // One tap: opens a challenge only this friend can see. They accept from their Battles tab.
  const challengeFriend = (name) => setSetup({ kind: "challenge", teamPreview: roomPreviewAvailable, name, title: `Battle ${name}`, friends: (friendsData?.friends || []).map((f) => f.name).filter((n) => n !== name) });
  // A three-way battle (1v1v1): this friend, and a third trainer who is another friend or a trainer AI.
  const challengeFfaWith = (name, { team, third, source, builds }) =>
    run(async () => {
      const r = await api("ffa", { opponents: [name, third || "ai"], mode: "owned", team, source, builds });
      setRooms((prev) => [...prev.filter((x) => x.id !== r.id), r]);
      setRoomId(r.id);
      if (r.battle) enterRoom(r);
      else notify(`Triples battle request sent. It starts when ${[name, third].filter((n) => n && n !== "ai").join(" and ")} accept${third && third !== "ai" ? "" : "s"}.`);
    });
  // Quads (2v2): this friend is the first opponent; the host also picks a partner and the second opponent (friends or trainer AIs).
  const challengeQuadsWith = (name, { team, partner, third, source, builds }) =>
    run(async () => {
      const r = await api("quads", { opponents: [partner || "ai", name, third || "ai"], mode: "owned", team, source, builds });
      setRooms((prev) => [...prev.filter((x) => x.id !== r.id), r]);
      setRoomId(r.id);
      if (r.battle) enterRoom(r);
      else notify(`Quads battle request sent. It starts when ${[partner, name, third].filter((n) => n && n !== "ai").join(", ")} have answered.`);
    });
  const challengeFriendWith = (name, { mode, team, style, source, builds }) =>
    run(async () => {
      const r = await api("friends/challenge", { name, mode, team, style, source, builds });
      setRooms((prev) => [...prev.filter((x) => x.id !== r.id), r]);
      setRoomId(r.id);
      notify(`Battle request sent to ${name}. The battle starts when they accept.`);
    });
  // Joins (if needed) and agrees to a battle, with the chosen team when it is a Party battle.
  const acceptRoom = (r, team, style, source, builds) =>
    run(async () => {
      if (!r.names?.includes?.(p.name) && r.host !== p.name && r.guest !== p.name) await api("rooms/join", { code: r.id });
      const updated = await api(`rooms/${r.id}/accept`, { ...(team ? { team } : {}), ...(style ? { style } : {}), ...(source ? { source } : {}), ...(builds ? { builds } : {}) });
      setRooms((prev) => [...prev.filter((x) => x.id !== r.id), updated]);
      setAlerts((a) => ({ ...a, challenges: a.challenges.filter((x) => x.id !== r.id) }));
      setRoomId(r.id);
      if (updated.battle) enterRoom(updated);
    });
  // A friend's battle request: Party battles ask which Pokémon to bring first; Rental needs no choice.
  const acceptInvite = (r) =>
    r.mode === "rental" ? notify("Rental battles are no longer available.") : setSetup({ kind: "accept", room: r, fixedMode: "owned", title: `Battle ${r.host}` });
  const invitePreviewRoom = (name, { team, style, partner, third, builds, bestOf }) => run(async () => {
    const invite = style === "quads" ? [name, partner, third] : style === "ffa" ? [name, third] : [name];
    const room = await api("battle-rooms", { format: style, teamPreview: true, fullTeamRooms, invite, roster: team, builds, ...(showRivals && bestOf === 3 ? { bestOf: 3 } : {}) });
    lobbyEpoch.current++;
    setBattleLobbies(prev => [room, ...prev.filter(r => r.id !== room.id)]);
    notify("Battle room sent. Preview opens once everyone shares their roster.");
  });
  const confirmSetup = async (choice) => {
    const s = setup;
    if (s.kind === "openLobby") {
      const result = await createPreviewLobby(choice, s.bestOf);
      if (result?.ok) setSetup(current => current === s ? null : current);
      return;
    }
    setSetup(null);
    if (s.kind === "challenge" && s.teamPreview) await invitePreviewRoom(s.name, choice);
    else if (s.kind === "challenge" && choice.style === "quads") await challengeQuadsWith(s.name, choice);
    else if (s.kind === "challenge" && choice.style === "ffa") await challengeFfaWith(s.name, choice);
    else if (s.kind === "challenge") await challengeFriendWith(s.name, choice);
    else if (s.kind === "lobby") await readyLobby(s.room, choice);
    else if (s.kind === "accept") await acceptRoom(s.room, choice.team, choice.style, choice.source, choice.builds);
  };
  const declineInvite = (r) =>
    run(async () => {
      await api(`rooms/${r.id}/decline`, {});
      setRooms(await api("rooms"));
    });
  // The trainer who started a friend battle can cancel it for everyone (a confirm first). Others can only leave.
  const [cancelRoomAsk, setCancelRoomAsk] = useState(null);
  const cancelFriendBattle = (r) =>
    run(async () => {
      setCancelRoomAsk(null);
      await api(r.format ? `battle-rooms/${r.id}/close` : `rooms/${r.id}/cancel`, {});
      if (r.format) {
        setWaitingFriendRoom(id => id === r.id ? null : id);
        setFriendEntryOffer(id => id === r.id ? null : id);
        friendEntryPrompted.current.delete(r.id);
        lobbyEpoch.current++;
        setBattleLobbies(prev => prev.filter(room => room.id !== r.id));
      }
      setRooms(await api("rooms"));
      setP(await api("me"));
      if (roomId === r.id) {
        setRoomId(null);
        setPage("friends");
      }
      notify(r.format ? "Battle room closed." : "Battle cancelled. The other trainers were told.");
    });
  // A host cancelled a battle this trainer was in or invited to: say so once, clear the note, and leave the battle screen.
  const seenCancelled = useRef(new Set());
  useEffect(() => {
    for (const r of rooms) {
      if (!r.cancelled || seenCancelled.current.has(r.id)) continue;
      seenCancelled.current.add(r.id);
      notify(`${r.cancelledBy} cancelled the battle.${r.cancelledMidBattle ? " No result was recorded." : ""}`);
      if (roomId === r.id) {
        setRoomId(null);
        setBattleIntro(false);
        if (page === "battle") setPage("friends");
      }
      api(`rooms/${r.id}/leave`, {})
        .then(() => api("rooms").then(setRooms))
        .then(() => api("me").then(setP))
        .catch(() => {});
    }
  }, [rooms]);
  const location = areaFor(p?.expeditionLocation);
  // Challenges this trainer is part of (a friend's invitation to them is shown separately).
  const ffaInvite = (r) => !!r.ffa && !r.started && r.invites?.includes(p?.name) && !r.names?.includes(p?.name);
  const myRooms = rooms.filter((r) => !r.cancelled && (!r.lobbyFormat || r.started) && !(r.invited === p?.name && r.host !== p?.name && r.guest !== p?.name) && !ffaInvite(r));
  const [collectionBuildPokemon, setCollectionBuildPokemon] = useState(null);
  const [buildsStartView, setBuildsStartView] = useState(null);
  const [buildsDeep, setBuildsDeep] = useState(0); // 0 Competitive Teams, 1 a list, 2 a sheet or editor
  const openRival = name => {
    setRivalName(name);
    pushRefreshedPage(() => setPage("rivalry"));
  };
  const canChallengeFriend = name => !(lobbyActive || rooms.some(r => (r.host === p?.name || r.guest === p?.name) && !r.started)
    || p?.encounter || p?.gymRun?.active || (activeBattle && !activeBattle.ended) || !friendsData.friends.some(f => f.name === name));
  const backFromFriendResult = () => {
    setBattle(null);
    setBattleResult(null);
    setRoomId(null);
    setPage("friends", { tab: true });
  };
  const resultRematch = showRivals && !presenting && currentRoom?.battle?.ended && (currentRoom.rematch || currentRoom.series)
    ? <RematchActions room={successor ? { ...currentRoom, rematch: { closed: true, played: true } } : currentRoom} player={p?.name} busy={busy} onRespond={respondRematch} onContinue={continueRematch} onDone={backFromFriendResult} />
    : null;
  const pageBackRaw = {
    "world-tournament": () => goBack("friends"),
    account: () => {
      const origin = trainerSettingsOrigin.current;
      setPage(origin || settingsBack);
      if (origin) setTrainerCardOpen(true);
    },
    "battle-settings": () =>
      setPage(settingsBack === "battle" ? "battle" : "account"),
    "app-theme": () => setPage("account"),
    "notification-settings": () => setPage("account"),
    backup: () => setPage("account"),
    feedback: () => setPage("account"),
    "whats-new": () => setPage("account"),
    "test-tools": () => setPage("account"),
    online: () => setPage("account"),
    "sound-settings": () => setPage("account"),
    "steps-settings": () => setPage("account"),
    guides: () => setPage("account"),
    "pokemon-detail": () => setPage(pokemonBack),
    items: bagPokemon || bagReturn ? () => {
      const back = bagPokemon ? "pokemon-detail" : bagReturn || "home";
      setBagReturn(null);
      setPage(back);
    } : null,
    "research-points": () => setPage("home"),
    trade: () => setPage("friends"),
    "battle-stats": () => goBack("friends"),
    rivalry: () => goBack("friends"),
    frontier: () => setPage("friends"),
    "frontier-rewards": () => setPage("frontier"),
    "frontier-passport": () => setPage("frontier"),
    "frontier-rankings": () => goBack("frontier"),
    pyramid: () => setPage("frontier"),
    "pyramid-hub": () => setPage("frontier"),
    builds: () => { if (!handleBuildsBack()) setPage(collectionBuildPokemon ? "collection" : "friends"); },
    mart: martReturn ? () => setPage(martReturn) : null,
    research: () => setPage("home"),
    "shiny-chain": () => setPage("home"),
    goals: () => setPage("home"),
    eggs: () => setPage("collection"),
    daycare: () => setPage("eggs"),
    "daycare-pick": returnFromDaycarePicker,
    ...(pendingGift
      ? {
          collection: () => {
            setPendingGift(null);
            setPage("items");
          },
        }
      : {}),
    battle: () => {
      if (huntSummary) return;
      if (endedFrontier) {
        if (!busy) finishBattleResult();
        return;
      }
      if (huntSession.current && !huntSession.current.finished && (activeBattle?.ended || growth?.capture)) {
        setHuntMode(false);
        endHuntSession();
        return;
      }
      if (battleResult) {
        finishBattleResult();
        if (growth?.capture) return;
      }
      if (growth?.capture) return;
      if (activeBattle && !activeBattle.ended) {
        if (battle?.kind === "wild" && !friendBattle && p?.encounter &&
            guardShinyAction("leave", leaveBattle, { abandonEncounter: true })) return;
        setConfirm(
          activeBattle.format === "quads"
            ? "Forfeit this Quads battle? You are out and your partner fights on alone."
            : activeBattle.format === "ffa"
            ? "Forfeit this triples battle? You are out and the other two trainers play on."
            : friendBattle || battle?.kind === "simulated-friend"
            ? "Forfeit this battle? Your friend will win."
            : activeBattle?.tournament ? "Withdraw from this tournament match?"
            : battle?.tower
              ? `Retire from the ${facilityName(battle)}? ${facilityOf(battle)==="pyramid"?(pyramidBattleEligibility===false?"Permanent mastery and collection progress are kept.":"Keep secured BP; unbanked BP is lost."):"Your streak ends here; what you won so far still counts."}`
            : battle?.kind === "trainer"
              ? "Forfeit this trainer battle? It counts as a loss and the trainer needs time before another battle."
              : "Leave this battle? Your current encounter will end.",
        );
      } else {
        setBattle(null);
        setRoomId(null);
        setPage(!battle?.tower && ["wild", "trainer"].includes(battle?.kind) ? "explore" : "friends");
      }
    },
  }[page];
  // The screen each Settings page returns to, so the swipe preview matches.
  const settingsBackKey =
    page === "account"
      ? settingsBack
      : page === "battle-settings"
        ? settingsBack === "battle"
          ? "battle"
          : "account"
        : ["app-theme", "notification-settings", "backup", "feedback", "whats-new", "test-tools", "online", "steps-settings", "sound-settings", "guides"].includes(page)
          ? "account"
          : // Pages opened from Home always go back to Home, even when they
            // were reached from another tab (the ticket pill, a notification).
            ["research", "research-points", "shiny-chain", "goals"].includes(page)
            ? "home"
            : // The Bag goes back to wherever it was opened: a Pokémon, My Pokémon, or Home.
              page === "mart"
              ? martReturn
              : page === "items"
              ? bagPokemon
                ? "pokemon-detail"
                : bagReturn
            : page === "eggs"
              ? "collection"
              : page === "daycare"
                ? "eggs"
                : page === "daycare-pick"
                  ? "daycare"
                  : undefined;
  const pageBack = pageBackRaw && (() => {
    restoreScroll.current = true;
    setTimeout(() => (restoreScroll.current = false), 600);
    // Whatever the page's own Back does, any page change it makes lands on the page this one was opened from.
    backing.current = true;
    try {
      pageBackRaw();
    } finally {
      backing.current = false;
    }
  });
  const [centerOpen, setCenterOpen] = useState(false);
  const friendEntryOverlay = () => messageOverlayNow.current !== null ||
    keyboardIsUp() || editingText() ||
    Array.from(document.querySelectorAll('[aria-modal="true"], dialog[open]')).some(el =>
      !el.closest("[data-friend-ready]") && el.getClientRects().length > 0);
  const readyFriendRoom = rooms.find(r => r.id === waitingFriendRoom && liveReadyRoom(r));
  const friendEntryOccupied = !p || battleInProgress || page === "battle" || !!p.gymRun?.active ||
    !!p.leagueRun?.active || !!huntSummary || !!huntRetry || !!huntHandoff;
  const friendEntryBusy = busy || presenting || shutter !== "idle" || !!setup;
  const dismissFriendReady = id => {
    friendEntryDismissed.current.add(id);
    setWaitingFriendRoom(current => current === id ? null : current);
    setFriendEntryOffer(current => current === id ? null : current);
  };
  const startReadyFriendRoom = room => {
    if (!liveReadyRoom(room) || friendEntryInFlight.current || friendEntryOccupied || friendEntryBusy || document.hidden) return;
    const session = token, owner = p.trainerId || p.name, epoch = navigationEpoch.current;
    setFriendEntryOffer(null);
    // Recheck after the existing shutter's asset warmup. A newly opened
    // encounter, sign-out, navigation or modal must not be replaced by this.
    enterRoom(room, () =>
      getToken() === session && (playerNow.current?.trainerId || playerNow.current?.name) === owner &&
      navigationEpoch.current === epoch && !playerNow.current?.encounter &&
      !playerNow.current?.gymRun?.active && !playerNow.current?.leagueRun?.active &&
      !liveBattleRef.current && pageNow.current !== "battle" && !friendEntryOverlay() &&
      roomListNow.current.some(r => r.id === room.id && liveReadyRoom(r)),
      () => {
        friendEntryPrompted.current.add(room.id);
        setWaitingFriendRoom(room.id);
      });
  };
  // If a fresh login/reload still has an acknowledged waiting lineup, adopt
  // it from the server. Never adopt old started rooms (manual resume remains
  // the existing recovery path), nor recreate a dismissed notification.
  useEffect(() => {
    if (!token || guest || !p || waitingFriendRoom || roomId || friendEntryInFlight.current) return;
    const waiting = battleLobbies.find(r => r.joined &&
      r.seats.some(seat => seat.name === p.name && seat.ready) &&
      !friendEntryDismissed.current.has(r.id) && !enteredRooms.current.has(r.id));
    if (waiting) setWaitingFriendRoom(waiting.id);
  }, [battleLobbies, waitingFriendRoom, roomId, token, p?.name, guest]);
  // When the last trainer locks, host and invitee follow the same path. If
  // the waiting trainer has left the hub or opened a modal, offer one prompt
  // once it is safe without interrupting their current task.
  useEffect(() => {
    if (!readyFriendRoom || friendEntryInFlight.current || enteredRooms.current.has(readyFriendRoom.id)) return;
    const id = readyFriendRoom.id;
    const overlay = friendEntryOverlay();
    if (page !== "friends" || overlay) friendEntryPrompted.current.add(id);
    const disposition = friendEntryDisposition({ ready: true, page, overlay, hidden: document.hidden,
      busy: friendEntryBusy || lock.current, occupied: friendEntryOccupied, prompted: friendEntryPrompted.current.has(id) });
    if (disposition === "wait") {
      if (friendEntryOffer === id) setFriendEntryOffer(null);
    } else if (disposition === "offer") {
      if (friendEntryOffer !== id) setFriendEntryOffer(id);
    } else startReadyFriendRoom(readyFriendRoom);
  });
  const pokemonHeading = p && (
    <SectionHeading title="My Pokémon">
      <span className="heading-shortcuts">
        <button type="button" className="egg-badge center-badge" aria-label="Pokémon Center" onClick={() => setCenterOpen(true)}>
          <svg width="27" height="27" viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <path d="M5 13h22v15H5z" fill="#f2dfc1" stroke="#443b40" strokeWidth="1.5" />
            <path d="m3 13 4-8h18l4 8z" fill="#d95765" stroke="#443b40" strokeWidth="1.5" />
            <circle cx="16" cy="9" r="4" fill="#fff4dc" />
            <path d="M13 9h6m-3-3v6" stroke="#cb4658" strokeWidth="2" />
            <path d="M13 28V18h6v10" fill="#6398ae" stroke="#443b40" strokeWidth="1.5" />
            <path d="M7 17h4v5H7zm14 0h4v5h-4z" fill="#8ac7d6" />
          </svg>
        </button>
        <EggBadge player={p} onOpen={() => setPage("eggs")} />
      </span>
    </SectionHeading>
  );
  const navs = [
    ["home", "Home"],
    ["collection", "Pokémon"],
    ["items", "Items"],
    ["explore", "Expeditions"],
    ["friends", "Battles"],
  ];
  return (
    <>
    <OpeningAnimation ready={ready} />
    {ready && <div
      className={`app page-${p ? page : "welcome"}${page === "battle" && activeBattle ? " has-battle" : ""}${christmasSeason && page !== "battle" ? " christmas-season" : ""}`}
    >
      {christmasSeason && page !== "battle" && <Snowfall/>}
      <aside className="desktop-sidebar" inert={huntHatchBreak ? true : undefined}>
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            setPage("home");
          }}
        >
          <span className="brand-mark">
            <Icon name="explore" size={26} />
          </span>
          <span>
            <small>POKÉMON</small>
            <b>
              <small>POKÉMON</small>
              <strong>RIVALS</strong>
            </b>
          </span>
        </a>
        <span className="sidebar-label">YOUR ADVENTURE</span>
        {navs.map(([id, label]) => (
          <button
            className={`side-link ${page === id ? "active" : ""}`}
            key={id}
            onClick={() => {
              setPendingGift(null);
              setBagPokemon(null);
              navigateTo(() => id === "items" ? openItemsBag(true) : setPage(id));
            }}
          >
            <Icon name={id === "friends" ? "battle" : id === "items" ? "bag" : id} />
            {label}
            {page === id && <span className="active-dot" />}
          </button>
        ))}
        <button
          className={`side-link ${page === "battle" ? "active" : ""}`}
          onClick={() => setPage("battle")}
        >
          <Icon name="battle" />
          Battle
        </button>
        <div className="sidebar-bottom">
          <div className="edition">
            <span className="live-dot" /> Kanto · Gen IV rules
          </div>
          <p>{__APP_VERSION__}</p>
          {p && (
            <button className="side-link" onClick={() => run(exitSession)}>
              <Icon name="exit" />
              Logout
            </button>
          )}
        </div>
      </aside>
      <div className="main-shell" inert={huntHatchBreak ? true : undefined}>
        <header className="topbar" ref={topbar}>
          <div className="brand-group">
            {p && (
              <button
                className="header-avatar"
                aria-label="Trainer ID. Press and hold to customize Home"
                onPointerDown={(e) => {
                  const h = avatarHold.current;
                  h.fired = false;
                  h.x = e.clientX;
                  h.y = e.clientY;
                  clearTimeout(h.timer);
                  h.timer = setTimeout(() => {
                    h.fired = true;
                    hapticPattern("success");
                    setPage("home");
                    setHomeEdit(true);
                  }, 550);
                }}
                onPointerMove={(e) => {
                  const h = avatarHold.current;
                  if (Math.hypot(e.clientX - h.x, e.clientY - h.y) > 10)
                    clearTimeout(h.timer);
                }}
                onPointerUp={() => clearTimeout(avatarHold.current.timer)}
                onPointerCancel={() => clearTimeout(avatarHold.current.timer)}
                onPointerLeave={() => clearTimeout(avatarHold.current.timer)}
                onContextMenu={(e) => e.preventDefault()}
                onClick={(e) => {
                  if (avatarHold.current.fired) {
                    avatarHold.current.fired = false;
                    return;
                  }
                  showTrainerCard(e);
                }}
              >
                <TrainerPortrait />
              </button>
            )}
            <a
              className="mobile-brand"
              href="#"
              onClick={(e) => {
                e.preventDefault();
                setPage("home");
              }}
            >
              <span className="brand-title">
                <small>POKÉMON</small>
                <strong>RIVALS</strong>
              </span>
              {p && (
                <span className="trainer-name brand-trainer-name">
                  {p.name} <span className="trainer-level-pill" aria-label={`Trainer level ${trainerLevel(p)}`}>lvl {trainerLevel(p)}</span>
                </span>
              )}
            </a>
          </div>
          <div className="breadcrumb">
            <span>KANTO REGION</span>
            <span>/</span>
            {page === "battle"
              ? "Battle arena"
              : navs.find((n) => n[0] === page)?.[1] || "Welcome"}
          </div>
          {p && (
            <div className="trainer-meta">
              <div className="header-tickets">
                <WalletPills player={p} onMart={() => openMart("all", null)} onTickets={() => openMart("all")}
                  ticketFooter={<TicketRefresh savedDay={p.day} onRefresh={() => api("me").then(setP)} />}
                />
              </div>
            </div>
          )}
        </header>
        <SwipePage
          as="main"
          forwardedRef={mainSurface}
          gestureKey={page === "builds" ? buildsGesture(buildsDeep, collectionBuildPokemon ? "collection" : "friends", !!buildsStartView).gestureKey : page}
          backKey={
            page === "builds" ? buildsGesture(buildsDeep, collectionBuildPokemon ? "collection" : "friends", !!buildsStartView).backKey
             : ["frontier","world-tournament"].includes(page) ? "friends" : ["frontier-rewards","frontier-passport","frontier-rankings","pyramid","pyramid-hub"].includes(page) ? "frontier" : navStack.current.at(-1) || settingsBackKey
          }
          confirmBack={page === "battle" || (page === "builds" && buildsGesture(buildsDeep, collectionBuildPokemon ? "collection" : "friends", !!buildsStartView).confirmBack)}
          back={p ? pageBack : null}
          returnPreview={page === "account" && trainerSettingsOrigin.current ? trainerCardReturn.current : undefined}
          id="main"
          data-compact-interface={prefs.compactInterface || undefined}
          data-hide-extra-descriptions={prefs.hideExtraDescriptions || undefined}
          onClick={(e) => {
            if (
              page === "collection" &&
              !e.target.closest("button,input,select,a")
            )
              setSelected(null);
          }}
          className={`screen-${p ? page : "welcome"}`}
        >
          {!p && restoreError ? (
            <section className="restore-failure">
              <h1>Rivals</h1>
              <p role="alert">{restoreError}</p>
              <button type="button" className="btn primary" disabled={busy} onClick={() => {
                setReady(false);
                setRestoreAttempt(n => n + 1);
              }}>Try again</button>
              <button type="button" className="btn secondary" onClick={() => {
                if (guest) {
                  localStorage.removeItem("rivals.mode");
                  guestClient.current = null;
                  setGuest(false);
                }
                setRestoreError("");
                setAuthMode(onDevice ? "guest" : "login");
              }}>{onDevice ? "Back to local play" : "Back to sign in"}</button>
            </section>
          ) : !p ? (
            <div className="onboarding welcome-v2">
              <header className="wv2-hero">
                <Landscape hero />
                <div className="wv2-shade" aria-hidden="true" />
                <div className="wv2-brand">
                  <svg
                    className="wv2-emblem"
                    viewBox="0 0 64 64"
                    aria-hidden="true"
                  >
                    <circle cx="32" cy="32" r="29" className="ring" />
                    <path d="M3 32a29 29 0 0 1 58 0z" className="top" />
                    <path d="M3 32h58a29 29 0 0 1-58 0z" className="bottom" />
                    <path d="M3 32h58" className="band" />
                    <circle cx="32" cy="32" r="9" className="button" />
                    <circle cx="32" cy="32" r="4" className="core" />
                  </svg>
                  <span className="wv2-eyebrow">POKÉMON</span>
                  <h1 className="wv2-wordmark">RIVALS</h1>
                  <p className="wv2-tagline">Every rival starts somewhere.</p>
                </div>
                <div className="wv2-partners" aria-hidden="true">
                  <Sprite species="Bulbasaur" size={88} />
                  <Sprite species="Charmander" size={104} />
                  <Sprite species="Squirtle" size={88} />
                </div>
              </header>
              <section className="auth-panel">
                <span className="eyebrow">A NEW CHAPTER IN KANTO</span>
                {authModes.length > 1 && <div className="segmented">
                  {authModes.map((m) => (
                    <button
                      key={m}
                      className={authMode === m ? "active" : ""}
                      onClick={() => setAuthMode(m)}
                    >
                      {m === "register"
                        ? "New trainer"
                        : m === "simulated"
                          ? "Simulated"
                          : m === "guest"
                            ? (IN_APP ? "Local" : "Guest")
                            : "Sign in"}
                    </button>
                  ))}
                </div>}
                <h2>
                  {authMode === "register"
                    ? "Your adventure awaits."
                    : authMode === "guest"
                      ? "Jump right in."
                      : "Welcome back, Trainer."}
                </h2>
                {!IN_APP && authMode === "guest" && (
                  <section className="guest-limit-notice" aria-labelledby="guest-limit-title">
                    <h3 id="guest-limit-title"><Icon name="info" size={18} /> Playing as a guest</h3>
                    <ul>
                      <li><strong>Solo adventure.</strong> Explore, catch, train and battle locally.</li>
                      <li><strong>Account required.</strong> Friend battles, trading, messaging, co-op, Battle Pyramid, Seasons and online rankings.</li>
                      <li><strong>Browser-only save.</strong> No device sync or account transfer. Clearing browser data can erase your progress.</li>
                    </ul>
                  </section>
                )}
                {authMode === "simulated" && (
                  <p className="muted">
                    Test locally with unlimited tickets and a stocked Bag.
                    Supplies are used as you play. Finish four-hour idle
                    expeditions instantly in a separate save.
                  </p>
                )}
                {!["guest", "simulated"].includes(authMode) ? (
                  <AuthForms
                    key={authMode}
                    mode={authMode}
                    // A fallback sign-in attempt isn't a request by the trainer we couldn't restore.
                    api={(path, body) => api(path, body, "")}
                    Btn={Button}
                    busy={busy}
                    starter={starter}
                    lastEmail={lastEmail()}
                    onSignedIn={(newToken, email, fresh) => {
                      // Nothing from a guest or simulated game comes over: a new account starts clean.
                      if (fresh) resetLocalProgress();
                      tabMemory.current = {};
                      expeditionNavigation.current = {};
                      setLastExpeditionArea(null);
                      saveToken(newToken);
                      if (email) rememberEmail(email);
                      setReady(false);
                      if (newToken === token) setRestoreAttempt(n => n + 1);
                      setToken(newToken);
                    }}
                  />
                ) : (
                <form onSubmit={auth}>
                  <Button
                    type="submit"
                    variant="primary"
                    icon="arrow"
                    disabled={busy}
                  >
                    {busy
                      ? "Getting ready…"
                      : authMode === "register"
                        ? "Begin your adventure"
                        : authMode === "simulated"
                          ? "Play simulated"
                          : authMode === "guest"
                            ? hasGuestSave
                              ? (IN_APP ? "Continue local adventure" : "Continue as guest")
                              : (IN_APP ? "Play locally" : "Play as guest")
                            : "Continue adventure"}
                  </Button>
                </form>
                )}
                {(IN_APP || authMode !== "guest") && <p className="fine-print">
                  {authMode === "simulated"
                    ? "Simulated progress stays in a separate local save."
                    : authMode === "guest"
                      ? "No account needed. Your progress is saved on this device. An existing local save resumes automatically."
                      : "Account progress saves to the game server. You stay signed in on this device."}
                </p>}
                <p
                  className="wv2-footer"
                  onClick={() => {
                    // Hidden test entry: five quick taps on the version label
                    // show the Simulated account.
                    const t = versionTaps.current,
                      now = Date.now();
                    t.n = now - t.at < 600 ? t.n + 1 : 1;
                    t.at = now;
                    if (t.n >= 5) {
                      t.n = 0;
                      setDevModes(true);
                      setAuthMode("simulated");
                    }
                  }}
                >
                  Pokémon Rivals · {__APP_VERSION__}
                </p>
              </section>
            </div>
          ) : (
            <>
              {page === "home" && (
                <HomeDashboard
                  christmasCard={christmasCanClaim && <ChristmasHomeCard onOpen={()=>{setChristmasError("");setChristmasModal(true)}}/>}
                  welcomeBack={welcomeBack}
                  holidayEvents={guest || p.simulated || online.livingWorld >= 2}
                  eventsOwner={collectionOwner}
                  battleRequests={alerts.challenges}
                  onAcceptBattle={(c) => acceptInvite(c)}
                  onEggs={() => setPage("eggs")}
                  onWelcomeEggs={(reviewHatches) => {
                    setWelcomeHatchReview(reviewHatches);
                    setPage("eggs");
                  }}
                  onFriends={() => setPage("friends")}
                  onMessages={!guest && !p.simulated ? () => setMessageWith("") : null}
                  unreadMessages={unreadMessages()}
                  friends={p.simulated ? [{ name: TEST_TRAINER, avatar: "red", online: true }] : friendsData.friends}
                  friendActivity={p.simulated ? p.friendActivity : alerts.friendActivity}
                  onDeclineBattle={(c) => {
                    setAlerts((a) => ({ ...a, challenges: a.challenges.filter((x) => x.id !== c.id) }));
                    declineInvite(c);
                  }}
                  newExchanges={newExchanges}
                  newLab={newness.projects.length}
                  newQuests={newness.quests.length}
                  editing={homeEdit}
                  onEditDone={() => setHomeEdit(false)}
                  p={p}
                  busy={busy}
                  run={run}
                  api={api}
                  setP={setP}
                  onChain={chooseChainPokemon}
                  onStopHunt={() => stopHunt()}
                  onGoals={(id) => {
                    setGoalFocus(typeof id === "string" ? id : null);
                    setPage("goals");
                  }}
                  onSafari={() => {
                    const areaId = p.safari?.location || "safari-zone";
                    setLastExpeditionArea({ region: areaFor(areaId)?.region || "kanto", areaId });
                    setPage("explore");
                  }}
                  onNext={(go) => {
                    // Take the player to what the card shows: a location (a Gym, the League, a first place to
                    // explore), or one of the main pages.
                    if (go.area) {
                      setLastExpeditionArea({ region: go.region || "kanto", areaId: go.area });
                      setPage("explore");
                    } else setPage(go.page || "explore");
                  }}
                  guest={guest}
                  onPokemon={(c) => openPokemon(c, "home")}
                  onResumeEncounter={resumeEncounter}
                  onParty={() => {
                    setCollectionMode("party");
                    setPage("collection");
                  }}
                  onResearch={() => setPage("research-points")}
                  onMart={() => openMart("all", "home")}
                  onClaimQuests={claimReadyQuests}
                  onQuests={(tab) => {
                    setJournalTab(tab === "weekly" ? "weekly" : "daily");
                    setPage("research");
                  }}
                  onIdle={(id) => setIdleViewRequest({ id: typeof id === "string" ? id : null, tick: Date.now() })}
                  onItems={() => {
                    setBagReturn("home");
                    setBagPokemon(null);
                    setBagCategory("All");
                    setPage("items");
                  }}
                  onItem={(id) => {
                    setBagReturn("home");
                    setBagPokemon(null);
                    const coreCat = { basic: "Battle", great: "Battle", ultra: "Battle", master: "Battle", candy: "Growth" };
                    const kindLabel = { tm: "TMs", hm: "TMs", vitamin: "Vitamins" };
                    const cat = coreCat[id] || (ITEMS[id]?.kind
                      ? kindLabel[ITEMS[id].kind] || ITEMS[id].kind.charAt(0).toUpperCase() + ITEMS[id].kind.slice(1)
                      : "Battle");
                    setBagCategory(cat);
                    setPage("items");
                  }}
                />
              )}
              {page === "eggs" && (
                <SwipePage back={pageBack} className="eggs-page">
                  <EggsPanel
                    header={(
                      <header className="subpage-heading">
                        <BackButton label={backLabel("Back to Home")} onClick={pageBack} />
                        <h1 className="page-title">Eggs</h1>
                        <StepsChip player={p} />
                        <DayCareButton player={p} onOpen={() => setPage("daycare")} />
                      </header>
                    )}
                    player={p}
                    busy={busy}
                    onIncubate={(id, slot) => run(async () => setP(await api("eggs/incubate", { id, slot })))}
                    onRemove={(id) => run(async () => setP(await api("eggs/remove", { id })))}
                    onReorder={(ids) => run(async () => setP(await api("eggs/reorder", { ids })))}
                    onSwap={(inId, outId) => run(async () => setP(await api("eggs/swap", { inId, outId })))}
                    onSell={(egg) =>
                      run(async () => {
                        const before = p.research || 0;
                        const next = await api("eggs/sell", { id: egg.id });
                        setP(next);
                        setSoldEgg({ tier: egg.tier, points: (next.research || 0) - before, total: next.research || 0 });
                      })
                    }
                  />
                </SwipePage>
              )}
              {page === "daycare" && (
                <SwipePage back={pageBack} className="eggs-page daycare-page">
                  <DayCare
                    onResearch={() => setPage("research-points")}
                    renderHeader={(info) => <header className="subpage-heading daycare-heading"><BackButton label={backLabel("Back to Eggs")} onClick={pageBack} /><h1 className="page-title">Day Care</h1>{info}</header>}
                    player={p}
                    busy={busy}
                    noticeFocus={daycareNoticeFocus}
                    onWithdraw={(id) => run(async () => setP(await api("daycare/withdraw", { id })))}
                    onPick={(pair, side, current = null) => {
                      setDaycareReplacing(current);
                      setDaycarePair(pair);
                      setDaycareSide(side || null);
                      setPage("daycare-pick");
                    }}
                    onEquip={(id, item) => run(async () => await applyItemAction("items/equip", { id, item }))}
                    onCollect={(pair) => run(async () => setP(await api("daycare/collect", { pair, all: true })))}
                    onMode={(pair, mode) => run(async () => setP(await api("daycare/mode", { pair, mode })))}
                    onReview={(pair, choices) => run(async () => setP(await api("daycare/review-training", { pair, choices })), { reportError: false })}
                  />
                </SwipePage>
              )}
              {page === "daycare-pick" && (
                <DayCarePicker
                  player={p}
                  pair={daycarePair}
                  side={daycareSide}
                  replacingId={daycareReplacing}
                  onEmpty={(id) => run(async () => {
                    setP(await api("daycare/withdraw", { id }));
                    returnFromDaycarePicker();
                  })}
                  busy={busy}
                  back={pageBack}
                  onEquip={(id, item) => run(async () => await applyItemAction("items/equip", { id, item }))}
                  onChoose={(id) =>
                    run(async () => {
                      setP(await api(daycareReplacing ? "daycare/swap" : "daycare/deposit", {
                        id, pair: daycarePair, slot: daycareSide, ...(daycareReplacing ? { expected:daycareReplacing } : {}),
                      }));
                      returnFromDaycarePicker();
                    })
                  }
                />
              )}
              {page === "shiny-chain" && (
                <>
                  <ShinyChain
                    back={pageBack}
                    player={p}
                    busy={busy}
                    onTrack={requestHuntTarget}
                    onStop={() => stopHunt()}
                  />
                </>
              )}
              {page === "items" && (
                <ItemsBag
                  vitaminBatch={guest || p.simulated || online.vitaminBatch >= 1}
                  menuPreview={menuPreview}
                  key={`${bagScope(p)}:${bagCategory}:${bagPokemon || ""}:${evolutionBagAction || ""}`}
                  initialAction={evolutionBagAction}
                  recentRanks={recentBagRanks}
                  navigation={onRetap => itemsSwitch("bag", onRetap)}
                  onBlocked={() => setEncounterBlock(true)}
                  checkRestock={async () => guest || p.simulated || (await api("health"))?.martRestock === 1}
                  onRestock={async (lines, total) => {
                    const result = await run(async () => {
                      setP(await api("mart/restock", { lines, total, ...(p.martOrderPolicy === 1 ? { martPolicy: 1 } : {}) }));
                      notify("Favorites restocked.");
                    }, { reportError: false });
                    if (result.ok) return result;
                    try { setP(await api("me")); return { ...result, refreshed: true }; }
                    catch { return result; }
                  }}
                  player={p}
                  busy={busy}
                  blocked={
                    !!p.encounter || (!!activeBattle && !activeBattle.ended)
                  }
                  back={pageBack}
                  initialCategory={bagCategory}
                  backLabel={backLabel(bagReturn === "collection" ? "Back to My Pokémon" : "Back to Home")}
                  recipient={p.party.find((c) => c.id === bagPokemon)}
                  teamOnly={bagReturn === "explore"}
                  onGive={(item) => {
                    setBagCategory("Held");
                    setPendingGift(item);
                    setPage("collection");
                  }}
                  onEquip={(id, item) =>
                    run(async () => {
                      await applyItemAction("items/equip", { id, item });
                      // Giving an item returns to the Pokémon; removing one stays in the Bag so another can be given.
                      if (bagPokemon && item) setPage("pokemon-detail");
                    })
                  }
                  onCandy={(id, item, quantity, stat) =>
                    run(async () =>
                      await applyItemAction("items/candy", { id, item, quantity, stat }),
                    )
                  }
                  onTeach={(id, item, replace) =>
                    run(async () => {
                      await applyItemAction("items/teach", { id, item, replace });
                    })
                  }
                  onRecall={(id) => { if (typeof id === "string") setIdleRecall(id); else if (idleSessions(p).length > 1) setIdleViewRequest({ tick: Date.now() }); else setIdleRecall(p.idleExpedition?.id); }}
                  onShop={() => openMart("all", null)}
                  onShopItem={openBagTrade}
                  onShopSearch={query => openMart("all", "items", query)}
                  online={!guest && !p.simulated}
                  onHeal={(id, item, move) =>
                    run(async () =>
                      await applyItemAction("items/heal", { id, item, move }),
                    )
                  }
                />
              )}
              {page === "research-points" && (
                <ResearchWallet
                  focusedProject={navStack.current.at(-1) === "daycare" ? "daycare" : undefined}
                  cooperativeOnline={!!coopOwner}
                  cooperativeOwner={coopOwner}
                  cooperativeResearch={cooperativeResearch}
                  onContract={(quote)=>run(async()=>{setP(await api("lab/research-contract",quote));},{reportError:false})}
                  onAreaQuest={id => run(async () => {
                    const result = await api("area-quests/claim", { id });
                    setP(result.player);
                    showRewards(p, result.player, result.title, result.lines, null, result.pokemon ? [{ species: result.pokemon.species, shiny: result.pokemon.shiny }] : []);
                  })}
                  player={p}
                  freshProjects={newness.projects}
                  onProjectsSeen={newness.markProjects}
                  newExchanges={newExchanges}
                  onOpenMart={() => openMart("all", "research-points")}
                  onBlocked={() => setEncounterBlock(true)}
                  back={pageBack}
                  busy={busy}
                  blocked={
                    !!p.encounter || (!!activeBattle && !activeBattle.ended)
                  }
                  onDonate={(body) =>
                    run(async () => {
                      const next = await api("lab/donate", body);
                      setP(next);
                    })
                  }
                  onExchange={(path, body) => run(async () => setP(await api(path, body)), { reportError: false })}
                  onRequest={(path, id) =>
                    run(async () => {
                      const next = await api(path, { id });
                      setP(next);
                      if (path === "oak/claim")
                        showRewards(p, next, "Oak's reward", [], null, [{ image: "professor-oak.png" }]);
                      if (path === "oak/fossil-collect")
                        showRewards(p, next, "Fossil revived", [], null, [{ image: "professor-oak.png" }]);
                    })
                  }
                />
              )}
              {page === "mart" && (
                <PokeMart
                  menuPreview={menuPreview}
                  navigation={onRetap => itemsSwitch("mart", onRetap)}
                  online={!guest && !p.simulated}
                  key={JSON.stringify([martSection, martSearch])}
                  player={p}
                  busy={busy}
                  blocked={!!p.encounter || (!!activeBattle && !activeBattle.ended)}
                  onBlocked={() => setEncounterBlock(true)}
                  initialSection={martSection}
                  initialSearch={martSearch}
                  backLabel={backLabel(martReturn === "items" ? "Back to Bag" : martReturn === "collection" ? "Back to My Pokémon" : "Back to Home")}
                  back={pageBack}
                  onBuy={buyMartItem}
                  onSell={sellMartItem}
                  onPremiumService={premiumServiceAction}
                  onSpecialOrder={async quote => {
                    const result = await run(async () => {
                      setP(await api("mart/special-order", quote));
                      notify("Special order added to your Bag.");
                    }, { reportError: false });
                    if (!result.ok) {
                      try { setP(await api("me")); } catch { /* keep the order error */ }
                    }
                    return result;
                  }}
                />
              )}
              {page === "research" && (
                <ResearchJournal
                  initialTab={journalTab}
                  focusTarget={journalFocus}
                  onFocusHandled={() => setJournalFocus(null)}
                  freshQuests={newness.quests}
                  onQuestsSeen={newness.markQuests}
                  player={p}
                  back={pageBack}
                  busy={busy}
                  onBlocked={() => setEncounterBlock(true)}
                  blocked={!!p.encounter || (!!activeBattle && !activeBattle.ended)}
                  onClaim={(body) =>
                    run(async () => {
                      const next = await api("quests/claim", body);
                      setP(next);
                      showRewards(p, next, "Research rewards", [], null, [
                        questSprite(body.id, getAvatar(), body.key ? `${body.period}:${body.key}` : ""),
                      ]);
                    })
                  }
                  onClaimAll={claimReadyQuests}
                  onReroll={(body) => run(async () => setP((await api("quests/reroll", body)).player))}
                  onSimulate={(body) =>
                    run(async () => setP(await api("quests/simulate", body)))
                  }
                  onEncounter={(id) =>
                    run(async () => {
                      await enterBattle((d) => {
                        setBattleIntro(true);
                        setP(d.player);
                        setBattle(d.battle);
                        setRoomId(null);
                        setBattleMenu("fight");
                        setPage("battle");
                      }, api("quests/encounter", { id }));
                    })
                  }
                />
              )}
              {page === "goals" && (
                <Goals
                  onField={claimField}
                  onAreaQuest={id => run(async () => {
                    const result = await api("area-quests/claim", { id });
                    setP(result.player);
                    showRewards(p, result.player, result.title, result.lines, null, result.pokemon ? [{ species: result.pokemon.species, shiny: result.pokemon.shiny }] : []);
                  })}
                  focusId={goalFocus}
                  player={p}
                  back={pageBack}
                  busy={busy}
                  freshQuests={newness.quests}
                  onQuestsSeen={newness.markQuests}
                  onBlocked={() => setEncounterBlock(true)}
                  blocked={!!p.encounter || (!!activeBattle && !activeBattle.ended)}
                  onClaim={(body) =>
                    run(async () => {
                      const next = await api("quests/claim", body);
                      setP(next);
                      showRewards(p, next, "Goal rewards", [], null, [
                        questSprite(body.id, getAvatar()),
                      ]);
                    })
                  }
                  onClaimAll={() =>
                    run(async () => {
                      if (p.rewardClaimsVersion >= 1) {
                        const result = await api("quests/claim-all", { mode: "goals" });
                        setP(result.player);
                        if (result.claimed.length || result.field)
                          showRewards(p, result.player, "Goal rewards", [], null, result.claimed.slice(0, 6).map(({id}) => questSprite(id, getAvatar())));
                        return;
                      }
                      const fresh = (x) => JSON.parse(JSON.stringify(x));
                      let cur = p;
                      const sprites = [];
                      for (let guard = 0; guard < 40; guard++) {
                        const next = chainViews(fresh(cur)).find((c) => c.ready);
                        if (!next) break;
                        cur = await api("quests/claim", { period: "chain", id: next.id });
                        setP(cur);
                        sprites.push(questSprite(next.id, getAvatar()));
                      }
                      if (allSpeciesResearch(cur).some(v => v.ready > 0)) { cur = (await api("species-research/claim", {})).player; setP(cur); }
                      if (allAreaMastery(cur).some(v => v.ready > 0)) { cur = (await api("area-mastery/claim", {})).player; setP(cur); }
                      if (cur === p) return;
                      setP(cur);
                      showRewards(p, cur, "Goal rewards", [], null, sprites.slice(0, 6));
                    })
                  }
                  onSimulate={(body) => run(async () => setP(await api("quests/simulate", body)))}
                />
              )}
              {page === "collection" && pendingGift && (
                <ItemRecipientCollection
                  onBlocked={() => setEncounterBlock(true)}
                  player={p}
                  item={pendingGift}
                  teamOnly={bagReturn === "explore"}
                  busy={busy}
                  blocked={
                    !!p.encounter || (!!activeBattle && !activeBattle.ended)
                  }
                  back={() => {
                    setPendingGift(null);
                    goBack("items");
                  }}
                  onGive={(id) =>
                    run(async () => {
                      await applyItemAction("items/equip", { id, item: pendingGift });
                      setPendingGift(null);
                      if (bagPokemon) {
                        setSelected(id);
                        setPage("pokemon-detail");
                      } else setPage("items");
                    })
                  }
                />
              )}
              {page === "collection" && !pendingGift && (
                <>
                  <div className="pokemon-sticky">
                    {pokemonHeading}
                    {pokemonSwitch(collectionMode)}
                  </div>
                  <div
                    onClick={(e) => {
                      if (!e.target.closest("button,input,select,a"))
                        setSelected(null);
                    }}
                    className={`collection-layout ${collectionMode === "all" ? "storage-mode" : ""} ${selected ? "has-selection" : ""}`}
                  >
                    <section className="collection-list-section">
                      {collectionMode === "all" ? (
                        <ErrorBoundary key={screenOwner} onHome={() => {
                          setSelected(null);
                          setPage("home", { tab: true });
                        }}>
                        <StorageBoard
                          player={p}
                          selected={selected}
                          onSelect={setSelected}
                          onOpen={openPokemon}
                          onOpenBuilds={(c) => pushRefreshedPage(() => {
                            setCollectionBuildPokemon(c.id);
                            setBuildsStartView("builds");
                            setBuildsDeep(1);
                            setPage("builds");
                          })}
                          onOpenTraining={() => setDetailPanel("candies")}
                          compareReturn={collectionCompareReturn}
                          onFavorite={(id, favorite) => run(async () => setP(await api("pokemon/favorite", { id, favorite })))}
                          onTransfer={transferStorage}
                          onMoveOne={openMovePokemon}
                          onRename={(index, name, revision) =>
                            run(async () =>
                              setP(await api("box/name", { index, name, boxLayoutRevision:revision ?? boxLayoutRevision(p) })),
                            )
                          }
                          onReorder={p.expandableBoxes ? ((order,revision)=>run(async()=>{
                            setP(await api("box/reorder",{order,boxLayoutRevision:revision}));
                          },{reportError:false})) : undefined}
                          onError={notify}
                          onRelease={(ids, done) => setReleaseAsk({ ids, done })}
                          onGather={p.encounter || (activeBattle && !activeBattle.ended) ? undefined : (ids, done) => {
                            try {
                              setGatherAsk({ ids, done, preview: planHeldGather(p, ids) });
                            } catch (error) {
                              notify(error.message, true);
                            }
                          }}
                          onMove={(ids, destination, revision) =>
                            run(async () => {
                              const current = playerNow.current;
                              assertBoxLayoutRevision(current,revision);
                              const plan = planBoxMove(current, ids, destination);
                              setP(await api("party", plan));
                              notify(`Moved selection to ${current.boxNames?.[destination] || `Box ${destination + 1}`}.`);
                            }, { reportError: false })
                          }
                          busy={busy || !!p.gymRun?.active}
                          partyLocked={!!p.encounter || (!!activeBattle && !activeBattle.ended)}
                          lockNote={p.gymRun?.active ? "Your party is locked until you finish or leave the Gym run." : p.encounter || (activeBattle && !activeBattle.ended) ? "Your party and Bag are locked during a battle. You can still rearrange and release stored Pokémon." : null}
                        />
                        </ErrorBoundary>
                      ) : (
                        <>
<div className="pokemon-list">
                          {team.map((c, index) => (
                            <PartyCard
                              key={c.id}
                              index={index}
                              enabled={
                                team.length > 1 &&
                                !busy &&
                                !p.encounter &&
                                (!activeBattle || activeBattle.ended)
                              }
                              onBlocked={
                                team.length > 1 &&
                                (p.encounter ||
                                  (activeBattle && !activeBattle.ended))
                                  ? () =>
                                      pushNotice(
                                        "Rearranging your party isn't allowed during a battle.",
                                        { icon: "battle" },
                                      )
                                  : undefined
                              }
                              onMove={reorderParty}
                              onOpen={() =>
                                idleAwayIds(p).has(c.id)
                                  ? pushNotice(`${c.nickname || speciesLabel(c.species, true)} is away on an expedition.`, { icon: "explore" })
                                  : openPokemon(c)
                              }
                              cardClass={(() => {
                                if (idleAwayIds(p).has(c.id)) return "pokemon-row is-away";
                                const live = activeBattle && !activeBattle.ended ? activeBattle.party?.find((x) => x.id === c.id) : null,
                                  k = conditionLater(c.condition, clock);
                                return `pokemon-row${(live ? live.hp <= 0 : k?.hp <= 0) ? " is-fainted" : ""}`;
                              })()}
                            >
                              <span className="pokemon-portrait">
                                <Sprite
                                  species={c.species} form={c.form} gender={c.gender}
                                  shiny={c.shiny}
                                  size={64}
                                />
                              </span>
                              <span className="pokemon-name">
                                <strong>
                                  {c.nickname || speciesWithForm(speciesLabel(c.species, true), c.form)}{" "}
                                  <GenderIcon gender={c.gender} />{c.hatched && <EggMark />}
                                  {c.shiny && <> <ShinyMark /></>}
                                  {c.favorite && <FavoriteMark />}
                                  <PokerusMark mon={c} now={clock} compact/>
                                </strong>
                                <small className="party-level-row">
                                  {c.nickname ? c.species + " · " : ""}
                                  <span>Lv. {c.level}</span>
                                  {c.types?.length > 0 && (
                                    <span className="type-list party-types">
                                      {c.types.map((t) => (
                                        <span className={`type ${t.toLowerCase()}`} key={t}>
                                          {t}
                                        </span>
                                      ))}
                                    </span>
                                  )}
                                </small>
                                {(() => {
                                  const live = activeBattle && !activeBattle.ended ? activeBattle.party?.find((x) => x.id === c.id) : null,
                                    k = conditionLater(c.condition, clock),
                                    downNow = live ? live.hp <= 0 : k?.hp <= 0,
                                    hp = downNow ? 0 : (live?.hp ?? k?.hp ?? c.stats.hp),
                                    maxhp = live?.maxhp ?? k?.maxhp ?? c.stats.hp;
                                  return (
                                    <>
                                      <span className="party-hp-track">
                                        <i
                                          data-tone={(() => {
                                            const f = Math.max(0, Math.min(1, hp / maxhp));
                                            const n = f > 0 ? Math.max(1, Math.floor(48 * f)) : 0;
                                            return n > 24 ? "green" : n > 9 ? "yellow" : "red";
                                          })()}
                                          style={{
                                            width: `${100 * Math.max(0, Math.min(1, hp / maxhp))}%`,
                                          }}
                                        />
                                      </span>
                                      {(() => {
                                        // Permanent EXP uses the trained level, regardless of region.
                                        const capped = c.level >= 100;
                                        return (
                                          <span className="party-exp-track" data-capped={capped ? "true" : undefined} aria-label={capped ? "At the level cap" : `EXP ${Math.round(experienceProgress(c))}% to the next level`}>
                                            <i style={{ width: `${capped ? 100 : Math.round(experienceProgress(c))}%` }} />
                                          </span>
                                        );
                                      })()}
                                      <small>
                                        {hp} / {maxhp} HP
                                        {k?.recoveryHeld
                                          ? " · Recovery paused"
                                          : downNow
                                          ? ` · Revived in ${minutesText(k?.downMs > 0 ? k.downMs : 30 * 60000)}`
                                          : k?.fullInMs > 0
                                            ? ` · Fully healed in ${minutesText(k.fullInMs)}`
                                            : ""}
                                        {!live && k?.status
                                          ? ` · ${STATUS_NAMES[k.status] || k.status}${k.recoveryHeld ? "" : ` for ${minutesText(k.statusMs)}`}`
                                          : ""}
                                      </small>
                                    </>
                                  );
                                })()}
                              </span>
                              <span className="party-held-slot">
                                {c.heldItem && (
                                  <span
                                    aria-label={`Holding ${ITEMS[c.heldItem]?.name}`}
                                  >
                                    <ItemIcon id={c.heldItem} size={28} />
                                  </span>
                                )}
                              </span>
                              <Icon name="chevron" size={18} />
                            </PartyCard>
                          ))}
                        </div>
                        <SavedParties player={p} busy={busy} battleInProgress={!!activeBattle && !activeBattle.ended}
                          onAction={body => run(async () => {
                            try { setP(await api("party/saved", body)); }
                            catch (error) {
                              // A different device may have changed the saved
                              // selection. Refresh it rather than applying an unreviewed lineup.
                              if (error.message?.includes("changed")) {
                                try { setP(await api("me")); } catch {}
                              }
                              throw error;
                            }
                            if (body.action === "use") notify("Active party updated.");
                          }, { reportError: false })} />
                        </>
                      )}
                    </section>
                  </div>
                </>
              )}
              {page === "trainer-legacy" && p && legacyStack.length>0 && <TrainerLegacyPage
                view={legacyStack.at(-1)} player={p} onBack={backLegacy} depth={legacyStack.length-1}
                onNavigate={(view)=>setLegacyStack(stack=>[...stack,view])}
              />}
              {page === "pokemon-detail" && chosen && (
                <SwipePage
                  back={null}
                  className="pokemon-detail-page"
                  aria-label="Pokémon details page"
                >
                  <div className="pokemon-detail-sticky">
                  <div className="detail-heading">
                    <BackButton
                      label={backLabel(pokemonBack === "home" ? "Back to Home" : "Back to Pokémon")}
                      onClick={() => goBack(pokemonBack)}
                    />
                    <h1 className="page-title">
                      <Icon name="collection" size={26} />
                      Pokémon
                    </h1>
                    <Button
                      variant="ghost"
                      className={`track-button detail-header-track ${p.huntTarget === chosen.species ? "is-tracked" : ""}`}
                      aria-pressed={p.huntTarget === chosen.species}
                      disabled={busy || !!p.encounter}
                      title="Hold to read how Shiny hunting works"
                      {...huntHold}
                      onClick={() => requestHuntTarget(
                        p.huntTarget === chosen.species ? null : chosen.species,
                        { showTip: true },
                      )}
                    >
                      <ShinyMark /> Hunt
                    </Button>
                  </div>
                  {(() => {
                    // Move between your Pokémon without going back: the team first, then the boxes in order.
                    const byId = new Map(p.party.map((c) => [c.id, c])),
                      // With a Collection search, Favorites or Shiny filter active, page only through the matches; Species pages the boxes A to Z (the open Pokémon always stays in the list).
                      order = [...(p.teamIds || []), ...sharedCollectionOrder(storageSlots(p).filter(Boolean).map((id) => byId.get(id)).filter(Boolean)).map((c) => c.id)].filter((id, i, all) => byId.has(id) && all.indexOf(id) === i && (id === chosen.id || !sharedCollectionActive() || sharedCollectionMatches(byId.get(id), p))),
                      at = order.indexOf(chosen.id),
                      go = (id) => {
                        setNicknameEditing(false);
                        setSelected(id);
                        window.scrollTo(0, 0);
                      };
                    if (order.length < 2 || at < 0) return null;
                    const prev = byId.get(order[(at - 1 + order.length) % order.length]),
                      next = byId.get(order[(at + 1) % order.length]);
                    return (
                      <nav className="detail-pager" aria-label="Move between your Pokémon">
                        <button type="button" className="btn secondary" aria-label={`Previous: ${prev.nickname || speciesLabel(prev.species)}`} onClick={() => go(prev.id)}>
                          <Icon name="back" size={16} />
                          <FitSprite species={prev.species} form={prev.form} gender={prev.gender} size={36} pad={2} shiny={prev.shiny} />
                        </button>
                        <span>{at + 1} / {order.length}</span>
                        <button type="button" className="btn secondary" aria-label={`Next: ${next.nickname || speciesLabel(next.species)}`} onClick={() => go(next.id)}>
                          <FitSprite species={next.species} form={next.form} gender={next.gender} size={36} pad={2} shiny={next.shiny} />
                          <Icon name="arrow" size={16} />
                        </button>
                      </nav>
                    );
                  })()}
                  </div>
                  <PokemonValues
                    pokemon={chosen}
                    candyCount={candyCount(p, chosen.species)}
                    caughtSpecies={p.pokedex?.caught || []}
                    onCandies={() => setDetailPanel("candies")}
                    evAllocationBlocked={!!(p.encounter || (activeBattle && !activeBattle.ended) || p.gymRun?.active || p.leagueRun?.active || inDaycare(p, chosen.id) || idleReserved(p, chosen.id))}
                    traitBlocked={!!(p.encounter || (activeBattle && !activeBattle.ended) || p.gymRun?.active || p.leagueRun?.active || inDaycare(p, chosen.id) || idleReserved(p, chosen.id))}
                    traitItems={{nature:itemUsable(p,"naturemint")?(p.items?.naturemint||0):0,ability:itemUsable(p,"abilitypill")?(p.items?.abilitypill||0):0}}
                    onSelectTrait={p.activeTraitSelection === 1 ? async (kind, value, unlock) => run(async()=>{
                      if(unlock) await applyItemAction("items/candy",{id:chosen.id,item:kind==="nature"?"naturemint":"abilitypill",quantity:1,...(kind==="nature"?{stat:value}:{})});
                      else setP(await api("pokemon/active-trait",{id:chosen.id,kind,value}));
                    },{reportError:false}) : undefined}
                    onAllocateEVs={p.activeEVAllocation === 1 ? async (evs) => {
                      let saved = false;
                      await run(async () => {
                        setP(await api("pokemon/ev-allocation", {id: chosen.id, evs}));
                        saved = true;
                      });
                      return saved;
                    } : undefined}
                    owner={p.name}
                    busy={busy}
                    editingNickname={nicknameEditing}
                    onCloseNickname={() => setNicknameEditing(false)}
                    onEditNickname={() => setNicknameEditing((editing) => !editing)}
                    onNickname={async (name) => {
                      let okay = false;
                      await run(async () => {
                        setP(
                          await api("pokemon/name", { id: chosen.id, name }),
                        );
                        okay = true;
                      });
                      return okay;
                    }}
                    buildPlayer={p}
                    aiBuildEnabled={appUpdate.channel === "beta"}
                    onAskGemini={!guest && token ? (context) => api("builds/gemini", { ...context, betaToken: giftDeskBranchReport("beta")?.betaToken }) : undefined}
                    onSaveCurrentBuild={async (build) => {
                      let saved = false;
                      await run(async () => {
                        setP(await api("builds/save", build));
                        saved = true;
                      });
                      return saved;
                    }}
                    onEvolutionAction={p.gymRun?.active || p.leagueRun?.active || inDaycare(p, chosen.id) || idleReserved(p, chosen.id)
                      ? undefined : ({ item, mode }) => {
                        if (p.encounter || (activeBattle && !activeBattle.ended)) {
                          setEncounterBlock(true);
                          return;
                        }
                        if (mode === "find") {
                          openBagTrade(item);
                          return;
                        }
                        setBagPokemon(chosen.id);
                        setBagCategory("Growth");
                        setEvolutionBagAction(item);
                        setPage("items");
                      }}
                    onMoves={() => setDetailPanel("moves")}
                    onMemories={() => openLegacy("memories", chosen.id)}
                    onRibbons={() => openLegacy("ribbons", chosen.id)}
                    onHeldItem={() => {
                      setBagPokemon(chosen.id);
                      setBagCategory("All");
                      setPage("items");
                    }}
                    actions={
                      <div className="selected-hunt-controls">
                        <button
                          type="button"
                          className="icon-button pokemon-favorite-button"
                          aria-label={chosen.favorite ? "Remove from favorites" : "Add to favorites"}
                          aria-pressed={!!chosen.favorite}
                          title={chosen.favorite ? "Remove from favorites" : "Add to favorites"}
                          disabled={busy}
                          onClick={() => run(async () => setP(await api("pokemon/favorite", { id: chosen.id, favorite: !chosen.favorite })))}
                        >
                          <Icon name="star" size={26} />
                        </button>
                      </div>
                    }
                  />
                  <FormPanel
                    player={p}
                    pokemon={chosen}
                    busy={busy}
                    onChange={(body) => run(async () => setP(await api("pokemon/form", body)))}
                  />
                  <RetrainPanel
                    player={p}
                    pokemon={chosen}
                    busy={busy}
                    onRetrain={(body) => run(async () => setP(await api("pokemon/retrain", body)))}
                  />
                  {transferControls(<SmogonLink species={chosen.species} form={chosen.form} />)}
                  {inDaycare(p, chosen.id) && (
                    <div className="detail-actions detail-actions-release">
                      <Button
                        variant="secondary"
                        disabled={busy}
                        onClick={() => run(async () => setP(await api("daycare/withdraw", { id: chosen.id })))}
                      >
                        Take back from Day Care
                      </Button>
                    </div>
                  )}
                  <div className="detail-actions detail-actions-release">
                    <Button
                      variant="danger"
                      className="release-button"
                      disabled={busy}
                      onClick={() =>
                        !!p.encounter || (!!activeBattle && !activeBattle.ended)
                          ? setEncounterBlock(true)
                          : setReleaseAsk({ ids: [chosen.id] })
                      }
                    >
                      Release
                    </Button>
                  </div>
                </SwipePage>
              )}
              {page === "explore" && (
                <ExpeditionRegions
                  online={!guest && !p.simulated}
                  holidayEvents={guest || p.simulated || online.livingWorld >= 2}
                  regionalConditions={guest || p.simulated || online.regionalConditions >= 1}
                  onRegionalCondition={enterRegionalCondition}
                  key={tabReset}
                  player={p}
                  onRegion={(region) => run(async () => setP(await api("region", { region })))}
                  onUnlock={() => setOfferLater(null)}
                  onTeam={(ids) => run(async () => setP(await api("party", { ids })))}
                  busy={busy}
                  tickets={p.tickets}
                  encounter={p.encounter}
                  onExplore={explore}
                  onHunt={huntFromArea}
                  huntMode={huntMode}
                  onHuntMode={toggleHuntMode}
                  onHuntIntro={() => setHuntIntro(true)}
                  onTrainer={startTrainer}
                  onGift={id => run(async () => {
                    const result = await api("gifts/claim", { id });
                    setP(result.player);
                    showRewards(p, result.player, `${result.pokemon.species} received`, ["The gift Pokémon is waiting in your Collection."], null, [{ species: result.pokemon.species, shiny: result.pokemon.shiny }]);
                  })}
                  onField={claimField}
                  onLeague={leagueAction}
                  onBag={() => {
                    setBagReturn("explore"); setBagPokemon(null); setBagCategory("Battle"); setPage("items");
                  }}
                  onSeen={markSeen}
                  battleActive={!!activeBattle && !activeBattle.ended}
                  onIdle={requestIdle}
                  onResume={resumeEncounter}
                  onRun={runFromBanner}
                  onBlocked={() => setEncounterBlock(true)}
                  idle={p.idleExpedition}
                  pendingSummary={
                    p.idleSummary && !p.idleSummary.acknowledged
                  }
                  onSafari={(step, body) =>
                    run(async () => {
                      const encounter = step === "act" && body?.action === "ball" ? p.safari?.encounter?.mon : null;
                      const d = await api(`safari/${step}`, body ?? {});
                      setP(d.player);
                      const caught = encounter && d.player.party.find(mon => mon.id === encounter.id);
                      if (caught) setCatchSummary({
                        pokemon: { ...caught, hp: caught.condition?.hp ?? caught.stats?.hp, maxhp: caught.condition?.maxhp ?? caught.stats?.hp },
                        dexEntry: caughtDexEntry(p, d.player, caught),
                        message: `Gotcha! ${speciesLabel(caught.species)} was caught!`,
                        rewards: rewardDetails(p, d.player, { omitBattleGroups: true }),
                        groups: [],
                      });
                    })
                  }
                  navigationMemory={expeditionNavigation.current}
                  initialArea={lastExpeditionArea || tabMemory.current.explore || null}
                  onBackToDex={dexLocationReturn.current && navStack.current.at(-1) === "pokedex" ? backToDex : undefined}
                  onPosition={(pos) => {
                    tabMemory.current.explore = pos.region ? pos : null;
                  }}
                />
              )}
              {page === "pokedex" && (
                <Pokedex
                  key={tabReset}
                  player={p}
                  heading={pokemonHeading}
                  switcher={pokemonSwitch("dex")}
                  busy={busy}
                  onClaimResearch={(species) => claimField("species-research/claim", { species })}
                  initialSelected={collectionPreferences().rememberTab ? null : tabMemory.current.pokedex || null}
                  initialDetail={returnedDexDetail.current}
                  rememberedFilters={collectionPreferences().rememberTab ? getPokemonTabMemory().dex : null}
                  rememberedScroll={collectionPreferences().rememberTab ? getPokemonTabMemory().scrolls.dex : 0}
                  onRememberView={rememberPokemonTab}
                  onFindLocation={openFromDex}
                  online={!guest && !p.simulated}
                  onPosition={(id) => {
                    if (id) tabMemory.current.pokedex = id;
                    else delete tabMemory.current.pokedex;
                  }}
                />
              )}
              {page === "battle" && (
                <RegionSprites style={battleArt}>
                  <SectionHeading
                    title={
                      activeBattle?.tournament ? "World Tournament" :
                      !normalizedFriendBattle && !/^simulated-/.test(battle?.kind || "") && (battle?.tower || activeBattle?.tower)
                        ? facilityName(battle || activeBattle)
                        : normalizedFriendBattle || /^simulated-/.test(battle?.kind || "")
                        ? `Friends: ${{ ffa: "Triple", quads: "Quad", doubles: "Double" }[activeBattle?.format] || "Single"} Battle`
                        : battle?.kind === "trainer"
                          ? "Trainer battle"
                          : battle?.kind === "wild"
                          ? BATTLE_BIOME_LABELS[activeBattle?.environment?.background] || "Tall grass"
                          : !activeBattle && (huntRetry || huntHatchBreak) ? "Hunt" : "Battle"
                    }
                    subtitle={
                      activeBattle?.tower?.facility==="pyramid"&&(activeBattle?.trainer?.pyramidChampion||activeBattle?.trainer?.pyramidElite||activeBattle?.trainer?.pyramidTrainer) ? activeBattle.trainer.name :
                      normalizedFriendBattle || /^simulated-/.test(battle?.kind || "")
                        ? null
                        : battle?.kind === "trainer"
                          ? activeBattle?.opponent?.trainer || "Trainer"
                          : battle?.kind === "wild"
                            ? activeBattle?.environment?.location || location?.name || "Wild encounter"
                            : null
                    }
                  >
                    <div className="battle-heading-actions">
                      <div className="battle-utility-row">
                        {normalizedFriendBattle && activeBattle && !activeBattle.ended && <FriendTurnClock turn={activeBattle.turn} deadline={currentRoom?.deadline || null}/>}
                        {!activeBattle?.tournament && !normalizedFriendBattle && !/^simulated-/.test(battle?.kind || "") && (battle?.tower || activeBattle?.tower) && <span className="battle-tower-progress" aria-label={`${facilityName(battle || activeBattle)} ${["tower","pyramid"].includes(facilityOf(battle || activeBattle)) ? "floor" : "battle"} ${(activeBattle?.tower || battle?.tower)?.battle || ((p.tower?.run?.wins || 0) + 1)}${pyramidBattleMode?"":(", "+(p.tower?.bp||0)+" Battle Points")}`}>{["tower","pyramid"].includes(facilityOf(battle || activeBattle))&&<Icon name="stairs" size={12} data-floor-glyph="true" className="pyramid-floor-title-glyph"/>}{["tower","pyramid"].includes(facilityOf(battle || activeBattle)) ? "Floor" : "Battle"} {(activeBattle?.tower || battle?.tower)?.battle || ((p.tower?.run?.wins || 0) + 1)}{!pyramidBattleMode&&<> · {(p.tower?.bp||0)+" BP"}</>}</span>}
                        {activeBattle && renderBattleMessages(true)}
                        {renderFieldTools()}
                      </div>
                      {activeBattle?.kind === "wild" && !normalizedFriendBattle && (presenting || holdHuntControls ||
                        (!activeBattle.ended && !activeBattle.waiting && !battleResult && !growth?.capture)) && renderBattleShortcuts(true)}
                    </div>
                  </SectionHeading>
                  {huntRetry && <section className="panel hunt-retry" aria-label="Hunt paused">
                    <h2>Hunt paused</h2><p>{huntRetry}</p>
                    <div className="button-row">
                      <Button disabled={busy} onClick={huntNext}>Retry encounter</Button>
                      <Button disabled={busy} variant="secondary" onClick={endHuntSession}>End Hunt</Button>
                    </div>
                  </section>}
                  {huntHatchBreak ? (
                    <section className="panel hunt-retry" aria-label="Hunt paused for an egg">
                      <h2>Hunt paused</h2>
                      <p>Finish the hatch or refill your incubators, then resume your hunt.</p>
                    </section>
                  ) : !activeBattle ? (
                    huntRetry ? null : (p.encounter || busy || huntHandoff) ? (
                      <section className="panel hunt-retry battle-recovery" aria-label="Resuming battle">
                        {arenaRestoreError ? <>
                          <h2 role="alert">{arenaRestoreError}</h2>
                          <p>{arenaPartyFainted ? "Your party is fainted. Heal at the Pokémon Center, then resume this saved encounter without losing your chain." : "Your encounter is saved. Check your connection and try again."}</p>
                          <div className="button-row">
                            <Button disabled={busy} variant={arenaPartyFainted ? "secondary" : "primary"} onClick={() => setArenaRestoreAttempt(n => n + 1)}>Try again</Button>
                            {arenaPartyFainted && <Button disabled={busy} variant="primary" onClick={() => { setCollectionMode("party"); setPage("collection"); setCenterOpen(true); }}>Pokémon Center</Button>}
                          </div>
                          <div className="button-row"><Button disabled={busy} variant="secondary" onClick={() => setPage("explore")}>Back to expeditions</Button></div>
                        </> : <p role="status">{p.encounter ? "Restoring your encounter…" : "Loading battle…"}</p>}
                      </section>
                    ) : null
                  ) : (
                    <div className={`battle-layout${["ffa", "quads"].includes(activeBattle.format) ? " wide-battle" : ""}`}>
                      <BattleIntroPresentation
                        key={introScreenKey}
                        presentation={specialBattleIntro}
                        start={battleIntro}
                        motion={freshMotionOptIn}
                        onPresentationChange={setPresenting}
                      >
                      {activeBattle.format === "quads" ? (
                        <DoublesStage
                          key={`${currentRoom?.id || `quads-${wildBattleSequence}`}:${battleSerial.current.serial}`}
                          battle={quadsAsDoubles({ ...activeBattle, fixedMatchPacing: true })}
                          actionMessage={switchLockMessage}
                          playIntro={battleIntro}
                          onIntroStarted={() => setBattleIntro(false)}
                          onPresentationChange={reportStagePresentation}
                          friendBalls
                          youSlot={0}
                          avatarOf={avatarOfTrainer}
                        />
                      ) : activeBattle.format === "ffa" ? (
                        <FfaStage
                          key={`${currentRoom?.id || `ffa-${wildBattleSequence}`}:${battleSerial.current.serial}`}
                          battle={{ ...activeBattle, fixedMatchPacing: true }}
                          actionMessage={switchLockMessage}
                          playIntro={battleIntro}
                          onIntroStarted={() => setBattleIntro(false)}
                          onPresentationChange={reportStagePresentation}
                          avatarOf={avatarOfTrainer}
                        />
                      ) : activeBattle.format === "doubles" ? (
                        <DoublesStage
                          key={`${currentRoom?.id || `doubles-${wildBattleSequence}`}:${battleSerial.current.serial}`}
                          battle={normalizedFriendBattle ? { ...activeBattle, fixedMatchPacing: true } : activeBattle}
                          actionMessage={switchLockMessage}
                          playIntro={battleIntro}
                          onIntroStarted={() => setBattleIntro(false)}
                          onPresentationChange={reportStagePresentation}
                          friendBalls={normalizedFriendBattle}
                          avatarOf={avatarOfTrainer}
                        />
                      ) : (
                      <BattleStage
                        battleKey={`${wildBattleSequence}:${battleSerial.current.serial}`}
                        huntShutter={inWildHunt || huntShutter !== "idle" ? huntShutter : null}
                        // A friend's singles battle is a trainer battle on screen: the friend's trainer stands across the field,
                        // wearing the picture they chose, and throws each ball (a room's snapshot has no kind of its own).
                        battle={normalizedFriendBattle ? { ...activeBattle, fixedMatchPacing: true, kind: activeBattle.kind || "friend", opponentAvatar: friendsData.friends.find((f) => f.name === activeBattle.opponent?.trainer)?.avatar || SIMULATED_AVATARS[String(activeBattle.opponent?.trainer || "").toLowerCase()] } : pyramidStageBattle(activeBattle,p.tower?.pyramid?.run)}
                        actionMessage={switchLockMessage}
                        playIntro={battleIntro}
                        skipInitialSelfEntry={huntMode && battle?.kind === "wild" && !friendBattle}
                        onIntroStarted={() => setBattleIntro(false)}
                        onPresentationChange={reportStagePresentation}
                        onSwitchPresented={reportPyramidSwitch}
                        friendBalls={normalizedFriendBattle}
                        wildEV={battle?.kind === "wild" && !friendBattle}
                        caughtSpecies={battle?.kind === "wild" ? p.pokedex?.caught || [] : []}
                        experienceBefore={normalizedFriendBattle ? undefined : growth?.before.party || p.party}
                        experienceAfter={normalizedFriendBattle ? undefined : growth?.after.party}
                        growthReady={
                          !!growth && (growth.capture || !presenting)
                        }
                      />
                      )}
                      </BattleIntroPresentation>
                      <HuntControlHold as="section" className="battle-controls panel" track held={presenting || holdHuntControls}
                        holdKey={inWildHunt ? "hunt" : presentationKey}
                        heldContent={switchPreview && <>
                          <div className="battle-command-row no-quick"><div className="battle-tabs tower-tabs">
                            {[["Fight", "battle"], [parallelFrontierBattle?"Leave":"Retire", "arrow"], ["Pokémon", "collection"]].map(([label, icon], index) =>
                              <button key={label} className={index === 0 ? "active" : ""} disabled><Icon name={icon} size={18}/>{label}</button>)}
                          </div></div>
                          <div className="move-grid">{switchPreview.moves.map(m => <MoveButton key={m.id} move={m} disabled unavailable={m.pp === 0}/>)}</div>
                        </>}
                        fallback={activeBattle.request?.forceSwitch || activeBattle.ended || activeBattle.eliminated
                          ? <p className="muted" role="status">Preparing battlefield…</p> : undefined}>
                        {["ffa", "quads"].includes(activeBattle.format) ? (
                          <FfaControls
                            key={battleDecisionKey(activeBattle, roomId)}
                            battle={activeBattle}
                            busy={busy}
                            presenting={presenting}
                            error={commandActionError}
                            waitingFor={currentRoom ? currentRoom.names?.filter((n) => n !== p.name).join(" and ") : null}
                            shortcuts={friendBattle && currentRoom?.names?.length > 1 ? renderBattleMessages() : null}
                            onChoose={move}
                            resultActions={resultRematch}
                            avatarOf={avatarOfTrainer}
                            onForfeit={() => setConfirm(activeBattle.format === "quads" ? "Forfeit this Quads battle? You are out and your partner fights on alone." : "Forfeit this triples battle? You are out and the other two trainers play on.")}
                            onDone={() => { setBattle(null); setRoomId(null); setPage("friends"); }}
                          />
                        ) : showFrontierResult && activeBattle.tournament ? (
                          <section className="battle-post-turn"><WorldTournamentResult battle={activeBattle} busy={busy} error={battleActionError}
                            onContinue={activeBattle.tournament.cup === "world" && activeBattle.tournament.rules === "competitive-v1"
                              ? finishBattleResult : ()=>tournamentPlay("tournament/solo/next",{})} onDone={finishBattleResult} /></section>
                        ) : showFrontierResult ? (
                          <section className="battle-post-turn" aria-label="Battle progression">
                            {facilityOf(activeBattle)==="pyramid" ? (
                              <PyramidBattleResult result={activeBattle.tower.result} run={p.tower?.pyramid?.run} last={p.tower?.pyramid?.lastRun} busy={busy} error={pyramidError} onAction={pyramidAction} onDone={finishBattleResult}/>
                            ) : !activeBattle.tower.result ? (
                              <section className="panel battle-rewards-card frontier-result" aria-label={`${facilityName(activeBattle)} result`}>
                                <p role="status">Result details are unavailable. Check your streak and BP at the Frontier.</p>
                                <Button variant="primary" disabled={busy} onClick={finishBattleResult}>Back to the Frontier</Button>
                              </section>
                            ) : expansionFacility(facilityOf(activeBattle)) ? (
                              <ExpansionResult result={activeBattle.tower.result} trainer={activeBattle.trainer}
                                player={p} busy={busy} error={battleActionError} onDone={() => finishBattleResult({ castleDesk: facilityOf(activeBattle) === "castle" && !activeBattle.tower.result.lost })} onRest={() => {
                                  setBattle(null);
                                  setBattleResult(null);
                                  setGrowth(null);
                                  setPage("friends", { tab: true });
                                }} />
                            ) : facilityOf(activeBattle) !== "tower" ? (
                              <FrontierResult
                                result={activeBattle.tower.result}
                                trainer={activeBattle.trainer}
                                player={p}
                                totalBp={p.tower?.bp}
                                busy={busy}
                                error={battleActionError}
                                onNext={facilityOf(activeBattle) === "factory" ? frontierActions.onFactoryNext : frontierActions.onHallNext}
                                onDone={finishBattleResult}
                              />
                            ) : (
                              <TowerResult
                                result={activeBattle.tower.result}
                                trainer={activeBattle.trainer}
                                totalBp={p.tower?.bp}
                                busy={busy}
                                error={battleActionError}
                                onNext={nextTower}
                                onDone={finishBattleResult}
                              />
                            )}
                          </section>
                        ) : resultRematch && battleResult ? resultRematch : battleResult ? (
                          <section className={battleResult.showingRewards ? "battle-post-turn battle-rewards-flow" : "battle-post-turn"} aria-label="Battle progression">
                            {battleResult.showingRewards ? (
                              <>
                                <div className="battle-result-scroll">
                                  <section className="panel battle-rewards-card">
                                    <header className="rewards-hero">
                                      {battle?.kind === "trainer" && battle.trainer?.pic ? (
                                        <TrainerPic pic={battle.trainer.pic} size={56} className="rewards-trainer-pic" />
                                      ) : (
                                        <span className="rewards-badge">
                                          <Icon name="check" size={22} />
                                        </span>
                                      )}
                                      <div>
                                        <h3>Battle rewards</h3>
                                        <small>
                                          {battle?.kind === "trainer" && battle.trainer?.name
                                            ? `${battleResult.outcome} You defeated ${battle.trainer.name}.`
                                            : battleResult.outcome}
                                        </small>
                                      </div>
                                    </header>
                                    {nextLocation && <Button variant="primary" className="gym-next-trainer" disabled={!!nextLocationBlocked}
                                      aria-label={`${nextLocation.label}: ${nextLocation.name}`} onClick={startNextLocationTrainer}>{nextLocation.label}</Button>}
                                    {(() => {
                                      const earned = badgeEarned(growth?.before?.badges, growth?.after?.badges || []);
                                      if (!earned) return null;
                                      const { badge, have, total } = earned,
                                        opened = areasUnlockedBetween(growth.before, growth.after).filter((a) => a.tables.length || /gym|league/.test(a.id));
                                      return (
                                        <section className="badge-earned" aria-label="Badge earned">
                                          <Celebrate kind="badge" />
                                          <BadgeIcon id={badge.id} size={48} />
                                          <div>
                                            <strong>{badge.name} earned!</strong>
                                            <small>
                                              {have} of {total} badges · {opened.length} new location{opened.length === 1 ? "" : "s"} unlocked
                                            </small>
                                            <span className="unlocked-chips">
                                              {opened.slice(0, 8).map((a) => (
                                                <em key={a.id}>{a.name}</em>
                                              ))}
                                              {opened.length > 8 && <em>+{opened.length - 8} more</em>}
                                            </span>
                                          </div>
                                        </section>
                                      );
                                    })()}
                                    {!!battleResult.rewardData?.details?.length && (
                                      <ul className="battle-inline-reward-list rewards-chips">
                                        <RewardChipItems lines={battleResult.rewardData.details} />
                                      </ul>
                                    )}
                                    {battleResult.rewardData?.groups && (
                                      <div className="battle-reward-groups">
                                        <section className="rewards-section">
                                          <h3>Items received</h3>
                                          {battleResult.rewardData.groups.items.length ? (
                                            <ul className="rewards-tiles">
                                              {battleResult.rewardData.groups.items.map(({ id, name, amount }, i) => (
                                                <li key={id} style={{ "--i": i }}>
                                                  <ItemIcon id={id} size={32} />
                                                  <span>{name}</span>
                                                  <strong className="reward-bubble">×<CountUp value={amount} duration={600} /></strong>
                                                </li>
                                              ))}
                                            </ul>
                                          ) : (
                                            <p className="rewards-none">No items this time</p>
                                          )}
                                        </section>
                                        {prefs.singleResultCard ? (
                                        <PartyResults
                                          groups={battleResult.rewardData.groups}
                                          stats={growth?.stats}
                                          finisherId={battleResult.finisherId}
                                          party={p.party}
                                          busy={busy}
                                          onMove={(id, body) =>
                                            run(async () =>
                                              await learnMove(id, body),
                                            )
                                          }
                                        />
                                        ) : (
                                        <section className="rewards-section">
                                          <h3>Pokémon EXP received</h3>
                                          {battleResult.rewardData.groups.xp.length ? (
                                            <ul className="xp-reward-list rewards-xp">
                                              {battleResult.rewardData.groups.xp.map(({ mon, amount }, i) => (
                                                <li key={mon.id} style={{ "--i": i }}>
                                                  <Sprite species={mon.species} form={mon.form} gender={mon.gender} shiny={mon.shiny} size={40} />
                                                  <span className="xp-mon-name">{mon.nickname || speciesLabel(mon.species)}</span>
                                                  <strong className="reward-bubble">+<CountUp value={amount} duration={800} /> EXP</strong>
                                                </li>
                                              ))}
                                            </ul>
                                          ) : (
                                            <p className="rewards-none">No EXP this time</p>
                                          )}
                                          <CappedNote capped={battleResult.rewardData.groups.capped} />
                                        </section>
                                        )}
                                      </div>
                                    )}
                                  </section>
                                </div>
                                {showSoloBreakdown &&
                                  <SoloBattleBreakdown breakdown={activeBattle.breakdown} player={p?.name} />}
                                <Button
                                  variant="primary"
                                  disabled={!idleReportPending && prefs.singleResultCard && cardPokemonIds(
                                    battleResult.rewardData?.groups,
                                    growth?.stats,
                                  ).some((id) =>
                                    p.party.find((c) => c.id === id)?.pendingMoves?.length,
                                  )}
                                  onClick={() => finishBattleResult({ next: true })}
                                >
                                  {huntMode && battle?.kind === "wild" && !friendBattle ? "Next Encounter" : "Return to Expeditions"}
                                </Button>
                              </>
                            ) : (
                              <>
                                {nextLocation && !growth && <Button variant="primary" className="gym-next-trainer" disabled={!!nextLocationBlocked}
                                  aria-label={`${nextLocation.label}: ${nextLocation.name}`} onClick={startNextLocationTrainer}>{nextLocation.label}</Button>}
                                <Button
                                  variant="primary"
                                  onClick={advanceBattleResult}
                                >
                                  Next
                                </Button>
                                {growth?.stats?.length > 0 && (
                                  <div className="battle-result-scroll">
                                    <BattleLevelStats stats={growth.stats} />
                                  </div>
                                )}
                              </>
                            )}
                          </section>
                        ) : activeBattle.ended || growth?.capture ? (
                          !presenting &&
                          !busy &&
                          resultShown.current &&
                          !growth?.capture && (
                            <Button
                              variant="primary"
                              onClick={() =>
                                huntMode && battle?.kind === "wild" && !friendBattle
                                  ? finishBattleResult({ next: true })
                                  : setPage(
                                      !battle?.tower && ["wild", "trainer"].includes(battle?.kind) ? "explore" : "friends",
                                    )
                              }
                            >
                              {huntMode && battle?.kind === "wild" && !friendBattle ? "Next Encounter" : "Return to Expeditions"}
                            </Button>
                          )
                        ) : (
                          <>
                            {!presenting &&
                              !busy &&
                              !activeBattle.waiting &&
                              activeBattle.format !== "doubles" &&
                              activeBattle.request?.forceSwitch && (
                                <h2 className="sr-only" style={{ margin: 0 }}>Choose your next partner.</h2>
                              )}
                            {activeBattle.waiting ? (
                              <div className="waiting-state">
                                <span className="live-dot" />
                                {friendBattle ? (
                                  <>
                                    Waiting for {(currentRoom.host === p.name ? currentRoom.guest : currentRoom.host) || "your friend"}…
                                    {renderBattleMessages()}
                                  </>
                                ) : "Resolving the opponent’s turn…"}
                              </div>
                            ) : activeBattle.format === "doubles" ? (
                              <DoublesControls
                                key={battleDecisionKey(activeBattle, roomId)}
                                battle={activeBattle}
                                busy={busy}
                                presenting={presenting}
                                error={commandActionError}
                                waitingFor={currentRoom && (currentRoom.host === p.name ? currentRoom.guest : currentRoom.host)}
                                onChoose={move}
                                shortcuts={friendBattle ? renderBattleMessages() : null}
                                player={p}
                                onForfeit={() => setConfirm(friendBattle ? "Forfeit this battle? Your friend will win." : activeBattle.tower||activeBattle.tournament?"Retire from this run? Your current streak ends.":"Forfeit this trainer battle? It counts as a loss and the trainer needs time before another battle.")} frontierCanPause={parallelFrontierBattle}
                                onDone={() => setPage(friendBattle ? "friends" : "explore")}
                              />
                            ) : (
                              <>
                                {commandActionError && <p className="battle-action-error" role="alert">{commandActionError}</p>}
                                {/* Choosing a replacement for a fainted Pokémon: only the partner list, no Fight / Bag / Run. */}
                                {!activeBattle.request?.forceSwitch && (
                                <div className={`battle-command-row${!friendBattle && (battle?.tower || battle?.kind !== "wild") ? " no-quick" : ""}`}>
                                  <div className={`battle-tabs${(activeBattle?.tower || activeBattle?.tournament || battle?.tower) ? " tower-tabs" : ""}`}>
                                    {/* Fight | Bag over Pokémon | Run; with no Bag (the Battle Tower) Retire takes the Bag's place. */}
                                    {((battle?.tower || activeBattle?.tournament)
                                      ? [
                                          ["fight", "Fight", "battle"],
                                          ["run", parallelFrontierBattle?"Leave":"Retire", "arrow"],
                                          ["team", "Pokémon", "collection"],
                                        ]
                                      : [
                                          ["fight", "Fight", "battle"],
                                          ["bag", "Bag", "bag"],
                                          ["team", "Pokémon", "collection"],
                                          ["run", battle?.kind === "wild" && !friendBattle ? "Run" : "Forfeit", "arrow"],
                                        ]
                                    ).map(([id, label, icon]) => (
                                      <button
                                        key={id}
                                        className={
                                          battleMenu === id ? "active" : ""
                                        }
                                        disabled={
                                          busy ||
                                          presenting ||
                                          (id === "bag" &&
                                            !!activeBattle.request?.forceSwitch)
                                        }
                                        onClick={() => {
                                          if (id !== "run") return openBattleMenu(id);
                                          const wild = battle?.kind === "wild" && !friendBattle;
                                          if (wild && p?.encounter) {
                                            // Keep the existing fast Hunt exit when only the shiny is at risk.
                                            const flee = huntMode && chainCountFor(p) === 0 ? huntRun : leaveBattle;
                                            if (guardShinyAction("leave", flee, { abandonEncounter: true })) return;
                                          }
                                          if (wild && huntMode) return huntRun();
                                          setConfirm(
                                            friendBattle || battle?.kind === "simulated-friend"
                                              ? "Forfeit this battle? Your friend will win."
                                              : activeBattle?.tournament ? "Withdraw from this tournament match?"
                                              : battle?.tower
                                                ? `Retire from the ${facilityName(battle)}? ${facilityOf(battle)==="pyramid"?(pyramidBattleEligibility===false?"Permanent mastery and collection progress are kept.":"Keep secured BP; unbanked BP is lost."):"Your streak ends here; what you won so far still counts."}`
                                                : battle?.kind === "trainer"
                                                  ? "Forfeit this trainer battle? It counts as a loss and the trainer needs time before another battle."
                                                  : battle?.kind === "wild"
                                                    ? "Leave this encounter? You won’t be able to catch this Pokémon afterward."
                                                    : "End this practice battle?",
                                          );
                                        }}
                                      >
                                        <Icon name={icon} size={18} />
                                        {label}
                                      </button>
                                    ))}
                                  </div>
                                  {!growth?.capture && (friendBattle ? renderBattleMessages() : battle?.tower || battle?.kind !== "wild" ? null : renderBattleShortcuts())}
                                </div>
                                )}
                                {activeBattle.request?.forceSwitch ||
                                battleMenu === "team" ? (
                                  <div className="move-grid battle-switch-list">
                                    {activeBattle.request?.side?.pokemon.map((c, i) => (
                                      <SwitchRow
                                        key={`${c.ident}-${i}`}
                                        c={c}
                                        mate={activeBattle.party?.[i]}
                                        disabled={busy || presenting}
                                        onClick={() => move(`switch ${i + 1}`)}
                                      />
                                    ))}
                                  </div>
                                ) : battleMenu === "bag" ? (
                                  battleBagItem ? (
                                    <BattleItemTargets
                                      key={battleBagItem}
                                      item={battleBagItem}
                                      party={activeBattle.party}
                                      disabled={busy || presenting}
                                      onBack={() => setBattleBagItem(null)}
                                      onPick={(id, move) => {
                                        const item = battleBagItem;
                                        setBattleBagItem(null);
                                        useBattleItem(item, id, move);
                                      }}
                                    />
                                  ) : (
                                    <BattleBag
                                      player={p}
                                      allowCatch={!friendBattle && battle?.kind === "wild"}
                                      disabled={busy || presenting}
                                      onCatch={doCatch}
                                      onItem={setBattleBagItem}
                                    />
                                  )
                                ) : (
                                  <div className="move-grid">
                                    {activeBattle.request?.active?.[0]?.moves.map(
                                      (m, i) => (
                                        <MoveButton
                                          key={m.id}
                                          move={m}
                                          disabled={busy || presenting}
                                          unavailable={m.disabled || m.pp === 0}
                                          onUse={() => move(`move ${i + 1}`)}
                                        />
                                      ),
                                    )}
                                  </div>
                                )}
                              </>
                            )}
                          </>
                        )}
                        {normalizedFriendBattle && !activeBattle.ended && !presenting && <FriendTurnRecap lines={activeBattle.recap}/>}
                        {showSoloBreakdown && !(showFrontierResult && facilityOf(activeBattle)==="pyramid") && (showFrontierResult || resultRematch || !battleResult?.showingRewards) &&
                          <SoloBattleBreakdown breakdown={activeBattle.breakdown} opponentRecap={activeBattle.opponentRecap} player={p?.name} />}
                        {!presenting && currentRoom?.battle?.ended &&
                          (!resultRematch || (showFrontierResult && activeBattle.tournament && !["ffa", "quads"].includes(activeBattle.format))) &&
                          <FriendBattleBreakdown room={currentRoom} player={p?.name} />}
                      </HuntControlHold>
                    </div>
                  )}
                  <p className="asset-note">
                    Gen III sprites · Gen III mechanics
                  </p>
                </RegionSprites>
              )}
              {page === "friends" && (
                <>
                  <div className="section-heading battles-heading">
                    <h1 className="page-title">
                      <Icon name="battle" size={26} />
                      Battles
                    </h1>
                    <div className="battles-heading-actions">
                    <WalletPills player={p} showMoney={false} onTickets={() => openMart("all")} />
                    <button
                      className="btn icon-button"
                      aria-label="Settings"
                      onClick={openSettings}
                    >
                      <Icon name="settings" />
                    </button>
                    </div>
                  </div>
                  {p.encounter && (
                    <section className="panel resume-banner">
                      <Sprite
                        species={p.encounter.species} form={p.encounter.form} gender={p.encounter.gender}
                        shiny={p.encounter.shiny}
                        size={40}
                      />
                      <span>
                        <strong>A wild {p.encounter.species} is waiting!</strong>
                      </span>
                      <div className="resume-banner-actions">
                        <button
                          className="btn primary"
                          disabled={busy}
                          onClick={resumeEncounter}
                        >
                          Resume
                        </button>
                        <button
                          className="btn secondary"
                          disabled={busy}
                          onClick={runFromBanner}
                        >
                          Run
                        </button>
                      </div>
                    </section>
                  )}
                </>
              )}
              {page==="friends"&&p.pyramidCoopVersion===1&&(Object.hasOwn(alerts,"pyramidCoopStatus")?alerts.pyramidCoopStatus:p.pyramidCoopStatus)&&<section className="panel resume-banner pyramid-coop-alert"><Icon name="stairs" size={32}/><span><strong>{(alerts.pyramidCoopStatus||p.pyramidCoopStatus).incoming?"Pyramid invitation":"Shared Pyramid expedition"}</strong><small>{(alerts.pyramidCoopStatus||p.pyramidCoopStatus).partner} · Floor {(alerts.pyramidCoopStatus||p.pyramidCoopStatus).floor}</small></span><button className="btn primary" disabled={busy} onClick={pyramidActions.coop}>{(alerts.pyramidCoopStatus||p.pyramidCoopStatus).incoming?"View invite":"Resume"}</button></section>}
              {page === "friends" && <div className="battles-venue-grid">
                <BattleFrontier overview onOpen={() => pushRefreshedPage(() => setPage("frontier"))} player={p} busy={busy} onStart={startTower} onNext={nextTower} onLeave={() => run(async () => setP(await api("tower/leave", {})))} onBuy={(id, quantity = 1) => run(async () => setP(await api("tower/buy", { id, quantity })))} />
              {hasTournament && <WorldTournamentCard busy={busy} invites={tournamentInvites} onOpen={()=>{
                setTournamentMode(tournamentInvites ? "friends" : "solo");
                pushRefreshedPage(()=>setPage("world-tournament"));
              }}/>}
              {p && <BuildsCard player={p} onOpen={(view) => pushRefreshedPage(() => {
                setCollectionBuildPokemon(null);
                setBuildsStartView(view);
                setBuildsDeep(view ? 1 : 0);
                setPage("builds");
              })} />}
              </div>}
              {page === "world-tournament" && hasTournament && <WorldTournament player={p} busy={busy} signedIn={tournamentAvailable && !guest && !p.simulated}
                brackets={tournamentBrackets} friends={friendsData.friends} initialMode={tournamentMode}
                onBack={()=>goBack("friends")} onSetup={tournamentSetup} onPlay={tournamentPlay} onFriend={tournamentFriend} onRoom={tournamentRoom}/>}
              {page === "builds" && p && (
                <BuildsPage
                  player={p}
                  busy={busy}
                  onBack={() => goBack(collectionBuildPokemon ? "collection" : "friends")}
                  subjectId={collectionBuildPokemon}
                  onDeep={setBuildsDeep}
                  initialView={buildsStartView}
                  onSavePlan={appUpdate.channel === "beta" ? async (plan) => {
                    let updatedPreset;
                    const result = await run(async () => {
                      const next = await api(plan.target ? "builds/plan-update" : "builds/plan", plan);
                      setP(next);
                      if (plan.target) updatedPreset = (plan.kind === "team" ? next.buildTeams : next.builds)?.find(record => record.id === plan.target.id);
                    }, { reportError: false });
                    return { ...result, updatedPreset };
                  } : undefined}
                  canUpdatePlan={guest || p.simulated || online.buildPlans >= 2}
                  canReusePlan={guest || p.simulated || online.buildPlans >= 3}
                  shopBlocked={!!p.encounter || (!!activeBattle && !activeBattle.ended)}
                  onDonateResearch={(body) => run(async () => setP(await api("lab/donate", body)))}
                  onBuyMart={buyMartItem}
                  onLearnBuildMove={guest || p.buildImportV2 === 1 ? (id, move) => run(async () => setP(await api("pokemon/build-move", { id, move })), { reportError: false }) : undefined}
                  onTeachTM={(id, item, replace) => run(async () =>
                    await applyItemAction("items/teach", { id, item, replace }),
                  { reportError: false })}
                  onBuyBP={(id) => run(async () => setP(await api("tower/buy", { id, quantity: 1 })), { reportError: false })}
                  onSaveBuild={(b, options) => run(async () => setP(await api("builds/save", b)), options)}
                  onDeleteBuild={(id) => run(async () => setP(await api("builds/delete", { id })))}
                  onSaveTeam={(t) => run(async () => setP(await api("buildteams/save", t)))}
                  onDeleteTeam={(id) => run(async () => setP(await api("buildteams/delete", { id })))}
                />
              )}
              {["frontier","pyramid-hub"].includes(page) && <FrontierFacilities player={p} busy={busy} onBack={() => goBack("friends")} onStart={startTower} onNext={nextTower} onLeave={() => run(async () => setP(await api("tower/leave", {})))}
                  onOpenRewards={() => pushRefreshedPage(() => setPage("frontier-rewards"))} onOpenPassport={() => pushRefreshedPage(() => setPage("frontier-passport"))} onOpenRankings={!guest&&!p.simulated&&p.frontierFriendRankings===1?()=>pushRefreshedPage(() => setPage("frontier-rankings")):undefined} expansion={expansionActions} {...frontierActions} initialSeason={openSeason} seasonActions={seasonActions}
                  pyramidActions={!guest&&p.pyramidVersion===1&&p.tower?.pyramid?pyramidActions:null} />}
              {page==="pyramid-hub"&&<PyramidHub key={p.trainerId||p.name} coopApi={p.pyramidCoopVersion===1&&!guest&&!p.simulated?api:null} initialCoop={pyramidCoopEntry} onSaveMoves={savePyramidMoves} account={p} pyramid={p.tower?.pyramid} busy={busy} fromSeason={!!openSeason} onBack={()=>goBack("frontier")} onStart={async(species,choices,ascension)=>{const result=await pyramidActions.start(species,choices,ascension);if(result?.ok)setOpenSeason(false);return result;}} onResume={async()=>{const result=await pyramidActions.open();if(result?.ok)setOpenSeason(false);return result;}}/>}
              {page==="pyramid"&&<BattlePyramid player={p} pyramid={p.tower?.pyramid} busy={busy} error={pyramidError} resumeSummary={resumePyramidSummary} onSummaryDone={()=>setResumePyramidSummary(false)} onAction={pyramidAction} onBack={()=>{setPyramidError("");setPage("frontier");}} onResume={()=>loadPyramid()}/>}
              {page === "frontier-rankings" && <FrontierFriendRankingsPage key={p.name} onBack={() => goBack("frontier")} loadRanks={board=>api("frontier/friend-rankings?board="+encodeURIComponent(board)+"&metrics=all")} />}
              {page === "frontier-passport" && <FrontierPassportPage player={p} onBack={() => goBack("frontier")} />}
              {page === "frontier-rewards" && <FrontierRewardsPage player={p} busy={busy} onBack={() => goBack("frontier")}
                  onClaim={async ids => {
                    let bp = 0, balance;
                    const result = await run(async () => {
                      const receipt = await api("frontier/goals/claim", { ids });
                      bp = receipt.bp;
                      balance = receipt.player.tower?.bp;
                      setP(receipt.player);
                    });
                    return { ...result, bp, balance };
                  }} />}
              {showRivals && ["battle-stats", "rivalry"].includes(page) && (
                <SwipePage back={pageBack} className="rivals-record-page">
                  <header className="subpage-heading"><BackButton label={backLabel("Back to Battles")} onClick={pageBack} /><h1 className="page-title"><Icon name={page === "rivalry" ? "friends" : "battle"} size={23} /> {page === "rivalry" ? "Head-to-head" : "Battle Stats"}</h1></header>
                  <RivalsRecords key={page === "rivalry" ? rivalName : "all"} data={rivalsStats} error={rivalsStatsError}
                    retry={() => setRivalsStatsAttempt(n => n + 1)} friend={page === "rivalry" ? rivalName : null}
                    canOpen={name => friendsData.friends.some(f => f.name === name)} onOpen={openRival}
                    challengeDisabled={busy || !canChallengeFriend(rivalName)} onChallenge={challengeFriend} />
                </SwipePage>
              )}
              {page === "friends" && p.simulated && (
                <SimulatedFriends
                  player={p}
                  onTrade={() => openTrade(TEST_TRAINER)}
                  onBlocked={() => setEncounterBlock(true)}
                  busy={busy}
                  blocked={
                    !!p.encounter || (!!activeBattle && !activeBattle.ended)
                  }
                  onChallenge={(body) =>
                    run(async () => {
                      await enterBattle((d) => {
                        setBattleIntro(true);
                        setP(d.player);
                        setBattle(d.battle);
                        setRoomId(null);
                        setBattleMenu("fight");
                        setPage("battle");
                      }, api(body?.style === "ffa" ? "simulated/ffa" : body?.style === "quads" ? "simulated/quads" : "simulated/friend", body));
                    })
                  }
                />
              )}
              {page === "friends" && guest && !p.simulated && (
                <>
                  <SectionHeading
                    eyebrow="LOCAL GUEST"
                    title="Play with friends"
                  />
                  <section className="panel account-panel">
                    <Icon name="friends" size={36} />
                    <h2>Bring your rivals along.</h2>
                    <p className="muted">
                      Local mode is solo and stays on this device. Friend
                      battles require an account so both trainers can connect.
                    </p>
                    <p className="small muted">
                      Your local save is kept here when you switch to an
                      account. Local progress is not uploaded or merged.
                    </p>
                    <Button variant="primary" onClick={() => run(exitSession)}>
                      Use an account
                    </Button>
                    <Button variant="secondary" onClick={() => setPage("home")}>
                      Keep playing locally
                    </Button>
                  </section>
                </>
              )}
              {page === "friends" && !guest && !p.simulated && trades.some((t) => t.status === "open" || (t.status === "done" && !t.seen)) && (
                <section className="panel trades-panel" aria-label="Trades">
                  <div className="panel-heading">
                    <h3>Trades</h3>
                  </div>
                  <TradeOffers trades={trades.filter((t) => t.status === "open" || (t.status === "done" && !t.seen))} onOpen={openTrade} />
                </section>
              )}
              {page === "trade" && tradeWith && (
                <TradeScreen
                  key={JSON.stringify([tradeWith, requestedTradeId, currentTrade?.id])}
                  player={p}
                  initialSpecies={tradeTarget?.species}
                  partner={tradeWith}
                  partnerWishlist={friendsData.friends.find((f) => f.name === tradeWith)?.tradeWishlist}
                  trade={currentTrade}
                  missing={!!requestedTradeId && !currentTrade}
                  busy={busy}
                  onChoose={tradeChoose}
                  onConfirm={tradeConfirm}
                  onCancel={tradeCancel}
                  onAnimationDone={tradeAnimationDone}
                  back={() => goBack("friends")}
                />
              )}
              {page === "friends" && !guest && (
                <>
                  <IncomingChallenges
                    me={p.name}
                    rooms={rooms.filter((r) => !r.cancelled && (r.invited === p.name && r.host !== p.name && r.guest !== p.name) || ffaInvite(r))}
                    busy={busy}
                    onAccept={acceptInvite}
                    onDecline={declineInvite}
                    onMessage={p.simulated ? null : setMessageWith}
                    unreadFor={unreadMessages}
                    avatarOf={(n) => friendsData.friends.find((f) => f.name === n)?.avatar}
                  />
                  <FriendsPanel
                    player={p}
                    myName={p.name}
                    onCopyName={(n) =>
                      run(async () => {
                        try {
                          await navigator.clipboard.writeText(n);
                          notify("Your name was copied.");
                        } catch {
                          notify("Couldn't copy. Your name is " + n + ".", true);
                        }
                      })
                    }
                    data={friendsData}
                    spectatorApi={api}
                    busy={busy}
                    canChallenge={
                      !lobbyActive && !rooms.some((r) => (r.host === p.name || r.guest === p.name) && !r.started) &&
                      !p.encounter &&
                      !(activeBattle && !activeBattle.ended)
                    }
                    openChallengeWith={rooms.find((r) => r.host === p.name && !r.started && r.invited)?.invited}
                    onRequest={requestFriend}
                    onRespond={answerFriend}
                    onCancel={cancelFriendRequest}
                    onRemove={removeFriend}
                    onChallenge={challengeFriend}
                    onHeadToHead={showRivals ? openRival : null}
                    onTrade={p.simulated ? null : openTrade}
                    onSaveWishlist={p.simulated || !Array.isArray(friendsData.tradeWishlist) ? null : async (species) => {
                      const { tradeWishlist } = await api("friends/trade-wishlist", { species });
                      setFriendsData((prev) => ({ ...prev, tradeWishlist }));
                    }}
                    onMessage={p.simulated ? null : setMessageWith}
                    unread={alerts.messages || []}
                    unreadCount={unreadMessages()}
                  />
                  {(!p.simulated || showRivals) && <section className="panel friend-battle-panel" aria-label="Friend battle controls">
                  {!p.simulated && roomSync !== "ready" && (
                    <section className="battle-rooms" aria-label="Active battles">
                      <p role="status">{roomSync === "error"
                        ? "Couldn’t refresh your active battles and invites."
                        : "Checking active battles and invites…"}</p>
                      {roomSync === "error" && <button type="button" className="btn secondary"
                        onClick={() => retryRooms.current?.()}>Retry battles</button>}
                    </section>
                  )}
                  {battleInviteFocus && roomSync === "ready" && lobbiesAvailable !== null &&
                    !rooms.some(r => r.id === battleInviteFocus.id && !r.cancelled && !r.started &&
                      ((r.invited === p.name && r.host !== p.name && r.guest !== p.name) || ffaInvite(r))) &&
                    !battleLobbies.some(r => r.id === battleInviteFocus.id && r.invited) &&
                    <p className="muted small" role="status">This battle invitation is no longer available.</p>}
                  {!p.simulated && <BattleRooms player={p} lobbies={battleLobbies} available={lobbiesAvailable} busy={busy}
                    blocked={!!(p.encounter || p.gymRun?.active || (activeBattle && !activeBattle.ended))}
                    onOpen={openLobby} onJoin={joinLobby} onChoose={chooseLobbyTeam} fullTeamRooms={fullTeamRooms}
                    onNotReady={notReadyLobby} onLeave={leaveLobby} onClose={setCancelRoomAsk} onDecline={declineLobby} friends={friendsData.friends} onInvite={inviteOpenLobby} rivalsAvailable={showRivals} inviteFocus={battleInviteFocus && { ...battleInviteFocus, clear: () => setBattleInviteFocus(null) }} />}
                  {showRivals && <BattleStatsCard data={rivalsStats} onOpen={() => pushRefreshedPage(() => setPage("battle-stats"))} />}
                  </section>}
                  {myRooms.length > 0 && <section className="challenge-list">
                    <h3>Your battles</h3>
                    {!myRooms.length ? null : (
                      myRooms.map((r) => (
                        <section className="panel room-card" key={r.id}>
                          <div>
                            <span className="eyebrow">
                              {r.mode === "rental"
                                ? "LEVEL 50 RENTALS"
                                : "OWNED PARTY"}{" "}
                              ·{" "}
                              {r.battle?.ended
                                ? "COMPLETED"
                                : r.started
                                  ? "IN BATTLE"
                                  : "AWAITING ACCEPTANCE"}
                            </span>
                            <h3>
                              {r.quads ? (
                                (() => {
                                  const n = (i) => (!r.slots?.[i] || r.slots[i] === "ai" ? "Trainer AI" : r.slots[i]);
                                  return <>{n(0)} &amp; {n(2)} <span>vs.</span> {n(1)} &amp; {n(3)}</>;
                                })()
                              ) : r.ffa ? (
                                [...r.names, ...(r.invites || []), ...(r.aiNames || [])].map((n, i) => <React.Fragment key={`${n}${i}`}>{i > 0 && <span> vs. </span>}{n}</React.Fragment>)
                              ) : (
                                <>
                                  {r.host} <span>vs.</span>{" "}
                                  {r.guest || r.invited || "Waiting for a friend"}
                                </>
                              )}
                            </h3>
                            <p className="small muted">
                              {r.battle?.ended
                                ? (r.battle.winner ? `${r.battle.winner} won.` : "The battle ended.")
                                : r.started
                                  ? "Your battle is ready."
                                  : `${r.consent.length}/${r.humans || 2} trainers accepted${r.mode === "rental" ? " the rental rules" : ""}.`}
                            </p>
                          </div>
                          <div className="room-actions">
                            {!r.started && (
                              <>
                                {!p.simulated && !r.ffa && (() => {
                                  const friend = r.host === p.name ? r.guest || r.invited : r.host;
                                  return friend ? <MessageButton count={unreadMessages(friend)} onClick={() => setMessageWith(friend)} /> : null;
                                })()}
                                <Button
                                  variant="primary"
                                  disabled={busy || r.mode === "rental" || r.consent.includes(p.name)}
                                  onClick={() =>
                                    r.mode === "rental"
                                      ? acceptRoom(r)
                                      : setSetup({ kind: "accept", room: r, fixedMode: "owned", title: "Join the battle" })
                                  }
                                >
                                  {r.consent.includes(p.name)
                                    ? "Accepted · waiting"
                                    : r.mode === "rental"
                                      ? "Rental battles unavailable"
                                      : "Accept battle"}
                                </Button>
                                {r.host === p.name ? (
                                  <Button variant="ghost" onClick={() => setCancelRoomAsk(r)}>
                                    Cancel battle
                                  </Button>
                                ) : (
                                  <Button
                                    variant="ghost"
                                    onClick={() =>
                                      run(async () => {
                                        await api(`rooms/${r.id}/leave`, {});
                                        setRooms(await api("rooms"));
                                      })
                                    }
                                  >
                                    Leave
                                  </Button>
                                )}
                              </>
                            )}
                            {r.started && (
                              <Button
                                variant={
                                  r.battle.ended ? "secondary" : "primary"
                                }
                                onClick={() => {
                                  enterRoom(r);
                                }}
                              >
                                {r.battle.ended
                                  ? "View result"
                                  : "Enter battle"}
                              </Button>
                            )}
                            {r.started && !r.battle.ended && r.host === p.name && (
                              <Button variant="ghost" onClick={() => setCancelRoomAsk(r)}>
                                Cancel battle
                              </Button>
                            )}
                          </div>
                        </section>
                      ))
                    )}
                  </section>}
                </>
              )}
              {page === "account" && (
                <>
                  <header className="subpage-heading">
                    <BackButton
                      label={trainerSettingsOrigin.current ? "Back to Trainer ID" : backLabel("Back from Settings")}
                      onClick={pageBack}
                    />
                    <h1 className="page-title">
                      <Icon name="settings" size={26} />
                      Settings
                    </h1>
                  </header>
                  <SettingsHome
                    layoutPreferences={prefs}
                    onLayoutPreferences={setPrefs}
                    welcomeMode={welcomeBack.mode}
                    onWelcomeMode={(mode) => {
                      if (!welcomeBack.setMode(mode)) notify("Couldn’t save your Welcome Back setting.", true);
                    }}
                    p={p}
                    level={trainerLevel(p)}
                    guest={guest}
                    version={__APP_VERSION__}
                    online={online}
                    whatsNewUnseen={whatsNewUnseen}
                    updateChannel={appUpdate.channel}
                    onUpdateChannel={appUpdate.setChannel}
                    onEnableBeta={appUpdate.enableBeta}
                    canCheckUpdates={appUpdate.supported}
                    checkingUpdate={appUpdate.checking}
                    onCheckUpdates={appUpdate.check}
                    onCollectionPreferenceError={() => notify("Couldn’t save the Collection setting.", true)}
                    onPokemonTabPreferenceChange={(on) => {
                      if (on) return;
                      delete tabMemory.current.collection;
                      delete tabMemory.current.pokedex;
                      delete scrollMemory.current.collection;
                      delete scrollMemory.current.pokedex;
                      setCollectionMode("party");
                    }}
                    onTrainerCard={showTrainerCard}
                    onOpen={(id) => {
                      if (id === "whats-new") markWhatsNewSeen();
                      if (id === "welcome") setWelcomeOpen(true);
                      else setPage(id);
                    }}
                    onLogout={() => setConfirmLogout(true)}
                    onReset={() => setConfirmReset(true)}
                    onDelete={() => {
                      setDeletePassword("");
                      setDeleteError("");
                      setConfirmDelete(true);
                    }}
                  />
                </>
              )}
              {["notification-settings", "battle-settings"].includes(page) && (
                <>
                  <header className="subpage-heading">
                    <BackButton
                      label="Back from settings"
                      onClick={() =>
                        goBack(settingsBack === "battle" ? "battle" : "account")
                      }
                    />
                    <h1 className="page-title">
                      {page === "battle-settings"
                        ? "Battle Settings"
                        : "Notifications"}
                    </h1>
                  </header>
                  {page === "notification-settings" ? (
                    <NotificationSettings onTestPush={guest ? null : () => sendTestPush(api)} />
                  ) : (
                    <>
                      <Section title="Speed" hint="Friend battles always play at Normal text and 1.25× battle speed.">
                        <BattleTextSettings value={prefs.textSpeed} onChange={(textSpeed) => setPrefs({ textSpeed })} />
                        <BattleSpeedSettings value={prefs.battleSpeed} onChange={(battleSpeed) => setPrefs({ battleSpeed })} />
                      </Section>
                      <Section title="Controls" hint="In battle, press and hold a shortcut to change it.">
                        <SelectRow
                          label="Haptic strength"
                          value={haptic}
                          onChange={(e) => {
                            setHaptic(e.target.value);
                            setHapticLevel(e.target.value);
                          }}
                        >
                          <option value="off">Off</option>
                          <option value="light">Light</option>
                          <option value="medium">Medium</option>
                          <option value="strong">Strong</option>
                        </SelectRow>
                        {[
                          ["catchShortcut", "Catch shortcut"],
                          ["battleShortcut", "Battle shortcut"],
                        ].map(([key, label]) => (
                          <SelectRow key={key} label={label} value={prefs[key]} onChange={(event) => setPrefs({ [key]: event.target.value })}>
                            {key === "battleShortcut" && <option value="">No shortcut</option>}
                            {shortcutChoices(key)
                              .map(([id, name]) => (
                                <option key={id} value={id}>
                                  {name}
                                </option>
                              ))}
                          </SelectRow>
                        ))}
                      </Section>
                      <Section title="After battle">
                        <ToggleRow
                          label="Single result card"
                          hint="Rewards, EXP and level-ups together"
                          checked={prefs.singleResultCard}
                          onChange={(on) => setPrefs({ singleResultCard: on })}
                        />
                      </Section>
                      <BattleBorderOptions />
                    </>
                  )}
                </>
              )}
              {page === "test-tools" && p.simulated && (
                <>
                  <header className="subpage-heading">
                    <BackButton label="Back to Settings" onClick={() => goBack("account")} />
                    <h1 className="page-title">Test tools</h1>
                  </header>
                  {crashTest && <CrashTest />}
                  <section className="panel">
                    <h2>Trade animation</h2>
                    <p className="small muted">Plays the Gen III trade sequence with two of your Pokémon. Nothing is traded.</p>
                    <button type="button" className="btn secondary" onClick={() => setTradeDemo(true)}>
                      Preview the trade animation
                    </button>
                  </section>
                  {tradeDemo && p.party.length > 1 && (
                    <TradeAnimation
                      sent={p.party[0]}
                      received={p.party[p.party.length - 1]}
                      partner="Gary"
                      onDone={() => setTradeDemo(false)}
                    />
                  )}
                  <TestTools
                    busy={busy}
                    onCrash={() => setCrashTest(true)}
                    onRun={async (action, body) => {
                      // Failures are returned (and shown on this screen), not only flashed as a toast.
                      while (quietSave.current) await quietSave.current;
                      if (lock.current) return { error: "The app is busy with something else. Try again in a moment." };
                      let text = "",
                        failure = "";
                      await run(async () => {
                        try {
                          const next = await api(`testtools/${action}`, body);
                          text = next.testMessage;
                          setP(next);
                        } catch (e) {
                          failure = e.message || "That did not work.";
                          throw e;
                        }
                      });
                      return failure ? { error: failure } : text;
                    }}
                  />
                </>
              )}
              {page === "sound-settings" && (
                <>
                  <header className="subpage-heading">
                    <BackButton label="Back to Settings" onClick={() => goBack("account")} />
                    <h1 className="page-title">Sound</h1>
                  </header>
                  <Section title="Play">
                    <ToggleRow
                      label="Interface sounds"
                      checked={uiSounds}
                      onChange={(on) => {
                        setUiSounds(on);
                        setUiSoundsEnabled(on);
                      }}
                    />
                    <ToggleRow
                      label="Battle audio"
                      checked={sound}
                      onChange={(on) => {
                        setSound(on);
                        setBattleAudioEnabled(on);
                      }}
                    />
                    <ToggleRow label="Mute by default" hint="Every session starts muted" checked={!!prefs.muteByDefault} onChange={(muteByDefault) => setPrefs({ muteByDefault })} />
                  </Section>
                  <AdaptiveSoundSettings {...{ prefs, setPrefs, sound, uiSounds }} />
                </>
              )}
              {page === "guides" && (
                <>
                  <header className="subpage-heading">
                    <BackButton label="Back to Settings" onClick={() => goBack("account")} />
                    <h1 className="page-title">Tips &amp; guides</h1>
                  </header>
                  <Section title="Tips" hint="Tips show once. Tap (i) on a screen to read one again.">
                    <ActionRow label="Shiny hunting" onClick={() => shinyTip.show()} />
                    <ActionRow label="Hunt mode" onClick={() => setHuntIntro(true)} />
                    <ActionRow
                      label={tipsReset ? "Tips will show again" : "Show all tips again"}
                      chevron={false}
                      onClick={() => {
                        resetTips();
                        setTipsReset(true);
                      }}
                    />
                  </Section>
                  <Section title="How eggs work" className="sx-prose">
                    <div className="sx-body"><EggRules /></div>
                  </Section>
                  <Mechanics player={p} />
                </>
              )}
              {page === "online" && (
                <>
                  <header className="subpage-heading">
                    <BackButton label="Back to Settings" onClick={() => goBack("account")} />
                    <h1 className="page-title">Online</h1>
                  </header>
                  <OnlineSettings signedIn={!!token && !guest} />
                </>
              )}
              {page === "steps-settings" && (
                <>
                  <header className="subpage-heading">
                    <BackButton label="Back to Settings" onClick={() => goBack("account")} />
                    <h1 className="page-title">Walk to hatch</h1>
                  </header>
                  <WalkToHatch player={p} />
                </>
              )}
              {page === "whats-new" && (
                <>
                  <header className="subpage-heading">
                    <BackButton
                      label="Back to Settings"
                      onClick={() => goBack("account")}
                    />
                    <h1 className="page-title">What's New</h1>
                  </header>
                  <WhatsNewPage onTourDone={() => setPage("home", { tab: true })} />
                </>
              )}
              {page === "feedback" && (
                <>
                  <header className="subpage-heading">
                    <BackButton
                      label="Back to Settings"
                      onClick={() => goBack("account")}
                    />
                    <h1 className="page-title">Feedback</h1>
                  </header>
                  <Feedback player={p} />
                </>
              )}
              {page === "backup" && (
                <>
                  <header className="subpage-heading">
                    <BackButton
                      label="Back to Settings"
                      onClick={() => goBack("account")}
                    />
                    <h1 className="page-title">Backup</h1>
                  </header>
                  <BackupSettings onExportAccount={guest ? undefined : () => api("account/export")} />
                </>
              )}
              {page === "app-theme" && (
                <>
                  <header className="subpage-heading">
                    <BackButton
                      label="Back to Settings"
                      onClick={() => goBack("account")}
                    />
                    <h1 className="page-title">Appearance</h1>
                  </header>
                  <Section title="Theme">
                    <Appearance mode={appearance} onChange={setAppearance} />
                    <PaletteOptions value={palette} onChange={setPalette} />
                    <TintOptions value={tint} onChange={setTint} />
                    <ColorOptions colors={colors} onChange={setColors} />
                    <ToggleRow label="Liquid Glass" checked={liquidGlass} onChange={setLiquidGlass} />
                  </Section>
                  <Section title="Motion">
                    <ToggleRow label="Refreshed Motion" hint="Use smooth menu transitions. Turn off for Classic." checked={freshMotionOptIn}
                      onChange={(on) => { if (!setRefreshedMotion(on)) notify("Couldn’t save your motion setting.", true); }} />
                    <ToggleRow
                      label="Allow celebration effects"
                      hint="Play confetti even when Reduce Motion is on."
                      checked={motionOn}
                      onChange={(on) => {
                        setMotionFull(on);
                        setMotionOn(on);
                      }}
                    />
                    <div className="motion-summary" role="status">
                      <Icon name="info" size={18} />
                      <span><strong>When Reduce Motion is on</strong>
                        Menus open without sliding. {motionOn ? "Confetti can still play." : "Celebrations stay still."}
                      </span>
                    </div>
                  </Section>
                  <SpriteStyleCard />
                  <Section title="Display">
                    <ToggleRow label="Dynamic Island Pokémon" hint="Your lead Pokémon in the Island" checked={islandPet} onChange={setIslandPet} />
                  </Section>
                  <AppIconOptions
                    value={appIcon.icon}
                    onChange={(id) => run(() => appIcon.change(id))}
                    busy={busy || appIcon.changing}
                    matchTheme={appIcon.matchTheme}
                    canMatch={appIcon.canMatch}
                    onMatchChange={(match) => run(() => appIcon.changeMatch(match))}
                  />
                </>
              )}
            </>
          )}
          <footer className="app-footer">
            <span>
              <span className="live-dot" /> PRIVATE ALPHA
            </span>
            <span>Gen IV rules · Pokémon sprites © their owners</span>
          </footer>
        </SwipePage>
      </div>
      {/* Viewport chrome sits outside the scroll/route-animation shell. */}
        {p && (
          <MainTabs
            inert={huntHatchBreak ? true : undefined}
            tabs={navs}
            screen={page}
            onLongPress={{ friends: openSettings }}
            live={{ friends: battleInProgress }}
            numberedBadges={{ friends: guest || p.simulated ? 0 : unreadMessages() }}
            badges={{ home: readyGoals(p).length + readyLongTermGoals(p).length + readyResearchField(p).length + readyOakRequests(p).length + newness.projects.length + newness.quests.length, items: newExchanges, explore: newAreas(p).length, friends: guest || p.simulated ? 0 : alerts.requests.length + alerts.challenges.length + (alerts.trades?.length || 0) + (alerts.pyramidCoopStatus?.incoming?1:0) }}
            active={(() => {
              // Which tab a page belongs to. Settings pages keep the tab they were opened from.
              const tabOf = (pg) =>
                ["mart", "items"].includes(pg) || (pg === "collection" && pendingGift)
                  ? "items"
                  : pg === "pokedex"
                    ? "collection"
                  : pg === "builds" && collectionBuildPokemon
                    ? "collection"
                  : ["trade", "frontier", "frontier-rewards", "frontier-passport", "frontier-rankings", "pyramid", "pyramid-hub", "builds", "battle-stats", "rivalry"].includes(pg)
                    ? "friends"
                  : ["research", "research-points", "shiny-chain", "goals"].includes(pg)
                  ? "home"
                  : pg === "eggs" || pg === "daycare" || pg === "daycare-pick"
                    ? "collection"
                  : pg === "pokemon-detail"
                    ? pokemonBack
                    : pg === "battle"
                      ? "friends"
                      : pg;
              return SETTINGS_PAGES.includes(page) && settingsBack && !SETTINGS_PAGES.includes(settingsBack)
                ? tabOf(settingsBack)
                : tabOf(page);
            })()}
            onSelect={(id) => {
              resetUnrememberedCollection();
              if (page === "battle" && id !== "friends" && (id !== "mart" || !battleInProgress)) {
                battleTabDeparture.current++;
                clearTimeout(catchFanfareTimer.current);
              }
              if (page === "battle" && (battleResult || (showFrontierResult && !busy))) finishBattleResult();
              if (id === "friends" && battleInProgress) {
                if(page==="battle"&&parallelFrontierBattle&&!busy&&!presenting){setConfirm("Leave your current Frontier battle?");return;}
                setBattleIntro(false);
                if (p.encounter) setRoomId(null);
                setPendingGift(null);
                setBagPokemon(null);
                setPage("battle", { tab: true });
                return;
              }
              if (id === "items") {
                openItemsBag(true);
                delete tabMemory.current.items;
                delete tabMemory.current.mart;
                if (page === "items") setTabReset(value => value + 1);
                window.scrollTo({ top: 0, behavior: "smooth" });
                return;
              }
              const onDetail = page === "pokemon-detail" && pokemonBack === "collection";
              if (id === "collection" && collectionPreferences().rememberTab) {
                if ((page === "collection" && !pendingGift) ||
                    (page === "pokedex" && !tabMemory.current.pokedex)) return;
                const { section } = getPokemonTabMemory();
                delete tabMemory.current.collection;
                delete tabMemory.current.pokedex;
                setSelected(null);
                setPendingGift(null);
                setBagPokemon(null);
                if (section === "dex") {
                  if (page === "pokedex") setTabReset(value => value + 1);
                  else setPage("pokedex", { tab: true });
                } else {
                  setCollectionMode(section);
                  setPage("collection", { tab: true });
                }
                return;
              }
              // Tapping the Pokémon tab while already in it (Collection, Pokédex, a Pokémon, Eggs, Day Care) goes to the Party.
              if (id === "collection" && (["collection", "pokedex", "eggs", "daycare", "daycare-pick"].includes(page) || onDetail)) {
                delete tabMemory.current.collection;
                delete tabMemory.current.pokedex;
                setCollectionMode("party");
                setSelected(null);
                setPendingGift(null);
                setBagPokemon(null);
                if (page === "collection") setTabReset((value) => value + 1);
                else setPage("collection", { tab: true });
                window.scrollTo({ top: 0, behavior: "smooth" });
                return;
              }
              if (page === id) {
                if (id === "mart") { setMartReturn(null); setMartSection("all"); setMartSearch(""); }
                // Tapping the tab you are already on goes back to its root. A page that is already at its root only
                // scrolls to the top: rebuilding it for nothing showed as a flash (Expeditions did this on every tap).
                const atRoot = id === "explore" && !tabMemory.current.explore && !lastExpeditionArea;
                delete tabMemory.current[id];
                if (id === "explore") {
                  dexLocationReturn.current = null;
                  setLastExpeditionArea(null);
                  expeditionNavigation.current = {};
                }
                if (!atRoot) setTabReset((value) => value + 1);
                window.scrollTo({ top: 0, behavior: "smooth" });
                return;
              }
              if (onDetail && id !== "collection" && selected)
                tabMemory.current.collection = { selected };
              // Coming from another tab, Expeditions mounts fresh anyway: no second rebuild (the key bump caused a flash).
              if (id === "explore") setLastExpeditionArea(null);
              if (id === "mart") {
                if (!!p.encounter || (activeBattle && !activeBattle.ended)) {
                  setEncounterBlock(true);
                  return;
                }
                setMartReturn(null);
                setMartSection("all");
                setMartSearch("");
                markExchangesSeen();
              }
              setPendingGift(null);
              setBagPokemon(null);
              if (["explore", "collection"].includes(id)) {
                restoreScroll.current = true;
                setTimeout(() => (restoreScroll.current = false), 600);
              }
              if (id === "collection") {
                const saved = tabMemory.current.collection?.selected;
                if (saved && p?.party.some((c) => c.id === saved) && page !== "pokemon-detail") {
                  setSelected(saved);
                  setPokemonBack("collection");
                  setPage("pokemon-detail", { tab: true });
                  return;
                }
                delete tabMemory.current.collection;
                setSelected(null);
                if (page === "pokemon-detail") setCollectionMode("party");
              }
              setPage(id, { tab: true });
            }}
          />
        )}
      {p && (
        <LevelUpNotices
          player={p}
          identity={`${p.simulated ? "simulated" : guest ? "guest" : "account"}:${p.trainerId || p.name}`}
          blocked={
            busy ||
            presenting ||
            !!confirm ||
            !!idleRecall ||
            !!bagTradeItem ||
            !!detailPanel ||
            !!catchSummary ||
            rewards.length > 0 ||
            evolutionFirst ||
            huntHatchBreak ||
            !!p.eggs?.hatched?.length ||
            !!idleRegion ||
            changedOpen ||
            (page === "battle" && activeBattle && !activeBattle.ended)
          }
        />
      )}
      {p?.evolutionEvents?.[0] &&
        !huntHatchBreak &&
        !changedOpen &&
        !busy &&
        !presenting &&
        !confirm &&
        !detailPanel &&
        !moveLearned &&
        !idleRegion &&
        !idleRecall &&
        (!activeBattle || activeBattle.ended || growth?.capture) &&
        (!p.idleSummary || p.idleSummary.acknowledged) && (
          <EvolutionPopup
            key={p.evolutionEvents[0].eventId}
            event={p.evolutionEvents[0]}
            onClose={() =>
              run(async () =>
                setP(
                  await api("pokemon/evolution-seen", {
                    eventId: p.evolutionEvents[0].eventId,
                  }),
                ),
              )
            }
          />
        )}
      {p &&
        !huntHatchBreak &&
        (offeredRegion || regionReveal) &&
        (regionReveal || offerLater !== offeredRegion) &&
        !gen4NoticeDue(p) &&
        !splitDue &&
        !p.evolutionEvents?.length &&
        !p.eggs?.hatched?.length &&
        !changedOpen &&
        !presenting &&
        !confirm &&
        !detailPanel &&
        !idleRegion &&
        !idleRecall &&
        (!activeBattle || activeBattle.ended) &&
        (!p.idleSummary || p.idleSummary.acknowledged) && (
          <RegionUnlock
            key={regionReveal?.region || offeredRegion}
            region={regionReveal?.region || offeredRegion}
            player={p}
            busy={busy}
            revealed={regionReveal}
            onClose={() => setOfferLater(offeredRegion)}
            onChoose={(starter) =>
              run(async () => {
                const region = offeredRegion;
                const had = new Set((p.party || []).map((c) => c.id));
                const next = await api("region/open", { region, starter });
                setP(next);
                // The popup stays up to show the new partner joining; onFinish takes the player there.
                setRegionReveal({ region, starter, shiny: !!next.party?.find((c) => !had.has(c.id) && c.species === starter)?.shiny });
              })
            }
            onFinish={() => {
              const position = { region: regionReveal.region, areaId: null };
              setLastExpeditionArea(position);
              tabMemory.current.explore = position;
              setTabReset((value) => value + 1);
              setOfferLater(null);
              setRegionReveal(null);
              setPage("explore");
            }}
          />
        )}
      {p &&
        !huntHatchBreak &&
        showFinale &&
        !gen4NoticeDue(p) &&
        !splitDue &&
        !regionReveal &&
        !p.evolutionEvents?.length &&
        !p.eggs?.hatched?.length &&
        !changedOpen &&
        !presenting &&
        !confirm &&
        !detailPanel &&
        !idleRegion &&
        !idleRecall &&
        (!activeBattle || activeBattle.ended) &&
        (!p.idleSummary || p.idleSummary.acknowledged) && (
          <GrandChampion
            key={finaleSeen}
            player={p}
            region={finaleRegion}
            onClose={() => {
              try {
                localStorage.setItem(finaleRegion === "sinnoh" ? sinnohKey : finaleKey, "1");
              } catch {}
              setFinaleSeen((n) => n + 1);
            }}
          />
        )}
      {p && huntHatchBreak && (p.eggs?.hatched?.[0] ? (
        <HatchPopup
          key={p.eggs.hatched[0].eventId}
          event={p.eggs.hatched[0]}
          busy={busy}
          error={huntHatchError}
          onClose={() => saveHuntEgg("eggs/seen", { eventId: p.eggs.hatched[0].eventId })}
        />
      ) : (
        <HuntIncubatorBreak
          player={p}
          busy={busy}
          error={huntHatchError}
          onIncubate={(id, slot) => saveHuntEgg("eggs/incubate", { id, slot })}
          onResume={() => huntNext({ resumeHatch: true })}
        />
      ))}
      {p?.eggs?.hatched?.[0] &&
        !huntHatchBreak &&
        !huntInBattle &&
        !huntSummary &&
        !p.evolutionEvents?.length &&
        !changedOpen &&
        !busy &&
        !presenting &&
        !confirm &&
        !detailPanel &&
        !moveLearned &&
        !catchSummary &&
        !idleRegion &&
        !idleRecall &&
        (!activeBattle || activeBattle.ended) &&
        (!p.idleSummary || p.idleSummary.acknowledged || (page === "eggs" && welcomeHatchReview)) && (
          <HatchPopup
            key={p.eggs.hatched[0].eventId}
            event={p.eggs.hatched[0]}
            onClose={() =>
              run(async () =>
                setP(await api("eggs/seen", { eventId: p.eggs.hatched[0].eventId })),
              )
            }
          />
        )}
      {p?.eggs?.specialDiscoveries?.[0] && !huntHatchBreak &&
        !p.eggs?.hatched?.length && !p.evolutionEvents?.length &&
        !changedOpen && !busy && !presenting && !confirm && !detailPanel &&
        !idleRegion && !idleRecall && !huntSummary &&
        !rewards.length && !growth && !catchSummary && !moveLearned &&
        !soldEgg && !setup && !trainerCardOpen &&
        (!activeBattle || activeBattle.ended) &&
        (!p.idleSummary || p.idleSummary.acknowledged) && (
          <SpecialEggPopup busy={busy} onClose={() => run(async () =>
            setP(await api("eggs/special-seen", { eggId: p.eggs.specialDiscoveries[0].eggId })),
          )} />
        )}
      {huntSummary && (!pendingBattleMoves || (p?.idleSummary && !p.idleSummary.acknowledged)) && !moveLearned && !battleLearnedQueue.length && <HuntSummary
        session={huntSummary}
        bank={p?.huntRewardBank}
        busy={busy}
        error={huntPayoutError}
        repeatLocation={huntSummary.location?.areaId && huntSummary.location?.method ? huntSummary.location : null}
        onContinue={async (repeat = false) => {
          // Take the exact saved approach before removing the settled local session.
          const location = repeat ? huntSummary.location : null;
          setHuntPayoutError("");
          let resumedEncounter = false;
          const result = await run(async () => {
            const bank = playerNow.current?.huntRewardBank;
            if (bank) {
              try { setP(await api("hunt/finish", { id: bank.id })); }
              catch (error) {
                if (error?.status !== 409 || error.message !== "Finish your current encounter first.") throw error;
                // A stale client can show the summary before the next
                // encounter has arrived. Reconcile authoritative state, never
                // replay the collection or discard the saved encounter.
                const next = await api("me");
                if (!next?.encounter) throw error;
                const restored = await api("battle");
                setP(next);
                setBattle(restored);
                setRoomId(null);
                setBattleIntro(false);
                setPresenting(false);
                setBattleMenu("fight");
                setWildBattleSequence(s=>s+1);
                resumedEncounter = resumeHuntBeforePayout(huntSummary, next);
                if (!resumedEncounter) throw error;
                return;
              }
            }
            saveHuntSession(null);
            setHuntSummary(null);
            setBattle(null);
            setGrowth(null);
            setBattleResult(null);
            setPage("explore");
          }, { reportError: false });
          if (!result.ok) {
            setHuntPayoutError(result.error);
            return;
          }
          if (resumedEncounter) return;
          // This is a normal active expedition. Its route, approach, field, party
          // and chain checks still go through the existing entry point.
          if (location?.areaId && location.method) await explore(location.areaId, location.method);
        }}
      />}
      {soldEgg && <SoldPopup sold={soldEgg} onClose={() => setSoldEgg(null)} />}
      {!huntHatchBreak && !p?.evolutionEvents?.length &&
        !busy &&
        !confirm &&
        !catchSummary &&
        !rewards.length &&
        !detailPanel &&
        !idleRegion &&
        !idleRecall &&
        (!p?.idleSummary || p.idleSummary.acknowledged) &&
        (!activeBattle || activeBattle.ended || growth?.capture) &&
        !presenting &&
        !moveLearned &&
        p?.party.some((mon) => mon.pendingMoves?.length) &&
        (() => {
          const pokemon = p.party.find((mon) => mon.pendingMoves?.length);
          return (
            <div className="modal-backdrop">
              <section
                role="dialog"
                aria-modal="true"
                aria-label="Learn a move"
                className={`panel modal detail-modal${detailPanel === "moves" ? " moves-modal" : detailPanel === "candies" ? " candies-modal" : ""}`}
              >
                <header className="pending-move-heading">
                  <h2>
                    {pokemon.nickname || speciesLabel(pokemon.species)} wants to learn{" "}
                    {catalog.moves[pokemon.pendingMoves[0]]?.name || "a new move"}
                  </h2>
                  {pokemon.pendingMoves.length > 1 && (
                    <button type="button" className="btn secondary pending-move-keep-all" disabled={busy}
                      onClick={() => run(async () => learnMove(pokemon.id, { dismissOffers: pokemon.pendingMoves }))}>
                      Keep All
                    </button>
                  )}
                </header>
                <MoveManager
                  key={`${pokemon.id}:${pokemon.pendingMoves[0]}`}
                  pokemon={pokemon}
                  pendingOnly
                  busy={busy}
                  onChange={(body) =>
                    run(async () =>
                      await learnMove(pokemon.id, body),
                    )
                  }
                />
              </section>
            </div>
          );
        })()}
      <TipPopup
        tip={shinyTip}
        title="Shiny hunting"
        icon="spark"
        points={[
          "Hunt a Pokémon, then catch it again and again to build a chain.",
          "Base odds are 1 in 8,192; every catch improves them until a chain of 40 reaches 1 in 400 without charms. Each Shiny Charm doubles the chance, up to 1 in 25 with all four.",
          "Catching anything else, or letting it get away, resets the chain.",
        ]}
      />
      <Notifications />
      <Celebration />
      <PopupScrollLock />
      <PopupStandard />
      {friendEntryOffer && readyFriendRoom?.id === friendEntryOffer && !friendEntryOccupied && !friendEntryBusy && (
        <div className="modal-backdrop" data-friend-ready="" onClick={e => { if (e.target === e.currentTarget) dismissFriendReady(friendEntryOffer); }}>
          <div className="panel modal tip-popup" role="dialog" aria-modal="true" aria-label="Battle ready">
            <span className="tip-badge"><Icon name="battle" size={26} /></span>
            <h2>Battle ready!</h2>
            <p>Everyone has locked in. Your friend battle is ready to begin.</p>
            <button className="btn primary" type="button" onClick={() => startReadyFriendRoom(readyFriendRoom)}>Enter battle</button>
            <button className="btn secondary" type="button" onClick={() => dismissFriendReady(friendEntryOffer)}>Later</button>
          </div>
        </div>
      )}
      {shutter === "route" ? <RouteWait /> : <BattleShutter phase={shutter} />}
      <SpringOverscroll enabled={!!p && page !== "battle"} />
      {christmasModal && christmasGiftOpen && page==="home" && !p.encounter && (!activeBattle || activeBattle.ended) && !huntHatchBreak && !giftDelivery && !rewards.length && !evolutionFirst && !setup && !welcomeOpen && !confirm && !showFinale && !regionReveal && !(offeredRegion && offerLater !== offeredRegion) && !stepsAskOpen && !changedOpen && !appUpdate.prompt && !catchSummary && !growth?.capture && !eggHatching && (
        <ChristmasGift player={p} busy={busy} claimed={!!p.christmasGift2026?.claimedAt} error={christmasError}
          onClose={()=>{setChristmasModal(false);setChristmasError("")}}
          onClaim={async()=>{setChristmasError("");const r=await run(async()=>setP(await api("christmas/claim",{})),{reportError:false});if(!r.ok)setChristmasError(r.error)}}/>
      )}
      {!huntHatchBreak && giftDelivery && !rewards[0] && !evolutionFirst && !setup && !changedOpen && !appUpdate.prompt && !catchSummary && !growth?.capture && !eggHatching && (
        <GiftDeskPopup key={giftDelivery.id} delivery={giftDelivery} onClose={acknowledgeGift}
          loadImage={(id) => api(`gift-desk/image/${encodeURIComponent(id)}`)} />
      )}
      {rewards[0] && !evolutionFirst && (
        <GiftOrRewardPopup
          key={rewards[0].title}
          reward={rewards[0]}
          onClose={() => {
            const thanksId = rewards[0].thanksId;
            setRewards((q) => q.slice(1));
            if (thanksId) api("thanks/seen", { id: thanksId }).then(setP).catch(() => {});
          }}
        />
      )}
      {setup && p && (
        <BattleSetup
          title={setup.title}
          fixedMode={setup.fixedMode}
          initialStyle={setup.kind === "lobby" ? setup.room.format : setup.kind === "openLobby" ? setup.format : setup.room?.style}
          lockStyle={setup.kind === "openLobby" || setup.kind === "lobby" || (setup.kind === "accept" && ["ffa", "quads"].includes(setup.room?.style))}
          readyRoom={setup.kind === "lobby"}
          showSeriesChoice={showRivals && setup.kind === "challenge" && setup.teamPreview}
          fullTeamRooms={fullTeamRooms && (setup.kind === "openLobby" || setup.kind === "lobby" || (setup.kind === "challenge" && setup.teamPreview))}
          chooseTeamSize={setup.kind === "openLobby" || (setup.kind === "challenge" && setup.teamPreview)}
          series={setup.kind === "lobby" ? setup.room.series : null}
          roomPhase={setup.kind === "lobby" && setup.room.teamPreview ? setup.room.phase : setup.teamPreview ? "roster" : undefined}
          allowedRoster={setup.kind === "lobby" ? setup.room.myRoster : undefined}
          opponentRosters={setup.kind === "lobby" && setup.room.phase === "lineup" ? setup.room.seats.filter(seat => seat.name !== p.name && seat.roster) : undefined}
          initialTeam={setup.kind === "lobby" ? setup.room.phase === "roster" ? setup.room.myRoster : setup.room.myTeam : undefined}
          initialChoices={setup.kind === "lobby" ? setup.room.phase === "roster" ? setup.room.myPreviewChoices : setup.room.myChoices : undefined}
          lockedBuilds={setup.kind === "lobby" ? setup.room.myLockedBuilds : undefined}
          orderLocked={setupOrderLocked}
          friends={setup.friends}
          player={p}
          busy={busy}
          onConfirm={confirmSetup}
          onClose={() => setSetup(null)}
        />
      )}
      {p && cosmeticsOpen && (
        <CosmeticsShop
          p={p}
          busy={busy}
          onBuy={(kind, id) => run(async () => setP(await api("cosmetics/buy", { kind, id })))}
          onEquip={(kind, value) => run(async () => setP(await api("cosmetics/equip", kind === "seals" || kind === "pins" ? { kind, ids: value } : { kind, id: value })))}
          onClose={() => setCosmeticsOpen(false)}
        />
      )}
      {p && trainerCardOpen && (
        <TrainerCard
          p={p}
          guest={guest}
          onClose={closeTrainerCard}
          covered={cosmeticsOpen}
          busy={busy}
          premiumBlocked={!!p.encounter || (!!activeBattle && !activeBattle.ended)}
          onPremiumService={premiumServiceAction}
          returnCard={trainerCardReturn}
          onCustomize={() => setCosmeticsOpen(true)}
          onSettings={page === "account" ? undefined : () => {
            trainerSettingsOrigin.current = page;
            setTrainerCardOpen(false);
            openSettings();
          }}
          onRename={(name) =>
            run(async () => {
              setP(await api("rival/name", { name }));
            })
          }
        />
      )}
      {catchSummary && !evolutionFirst && (
        <RegionSprites style={battleArt}>
        <CatchSummary
          pokemon={catchSummary.pokemon}
          dexEntry={catchSummary.dexEntry}
          message={catchSummary.message}
          rewards={catchSummary.rewards}
          groups={catchSummary.groups}
          onRename={async (id, name) => {
            let ok = false;
            await run(async () => {
              setP(await api("pokemon/name", { id, name }));
              ok = true;
            });
            return ok;
          }}
          onClose={() => {
            setCatchSummary(null);
            if (huntAsk.current) {
              setHuntPrompt(huntAsk.current);
              huntAsk.current = null;
            }
            if (huntAfterCatch.current) {
              huntAfterCatch.current = false;
              huntNext();
            }
          }}
        />
        </RegionSprites>
      )}
      {centerOpen && (
        <div className="modal-backdrop" onClick={() => !busy && setCenterOpen(false)}>
          <div className="panel modal tip-popup center-popup" role="dialog" aria-modal="true" aria-labelledby="center-title" onClick={e => e.stopPropagation()}>
            <span className="nurse-joy-sprite" role="img" aria-label="Nurse Joy" style={{ backgroundImage: `url(${import.meta.env.BASE_URL}emerald/people/nurse.png)` }} />
            <h2 id="center-title">Welcome to the Pokémon Center!</h2>
            <p>Would you like me to heal your party for <strong>{{ free: "free (your first visit today)", voucher: "1 Center Voucher", ticket: "1 expedition ticket" }[centerPayment(p)]}</strong>?</p>
            <small className="muted">Restores HP and PP, cures status conditions and revives fainted Pokémon. Pokémon away on an expedition stay with their team.</small>
            <div className="center-held">
              <span className="pill"><ItemIcon id={CENTER_VOUCHER} size={20} /> Vouchers: {p?.items?.[CENTER_VOUCHER] || 0}</span>
              <span className="pill">{centerPayment(p) === "free" ? "First visit today: free" : `Tickets: ${p?.tickets || 0}`}</span>
            </div>
            <button className="btn primary" disabled={busy || (centerPayment(p) === "ticket" && (p?.tickets || 0) < 1)} onClick={() => run(async () => {
              const next = await api("center/heal", {});
              healingNotice(next, localStorage, Date.now());
              setP(next);
              setCenterOpen(false);
              notify("Your party is fully healed!");
            })}>{{ free: "Heal party · Free", voucher: "Heal party · 1 voucher", ticket: "Heal party · 1 ticket" }[centerPayment(p)]}</button>
            <button className="btn secondary" disabled={busy} onClick={() => setCenterOpen(false)}>Not now</button>
          </div>
        </div>
      )}
      {moveLearned && (
        <div className="modal-backdrop" onClick={() => setMoveLearned(null)}>
          <div className="panel modal tip-popup move-learned-popup" role="dialog" aria-modal="true" aria-labelledby="move-learned-title" onClick={(e) => e.stopPropagation()}>
            <div className="move-learned-hero">
              <FitSprite species={moveLearned.species} form={moveLearned.form} gender={moveLearned.gender} shiny={moveLearned.shiny} size={112} pad={10} />
              <div>
                <span className="move-learned-eyebrow">Move learned</span>
                <h2 id="move-learned-title">{moveLearned.name}</h2>
                <p>{moveLearned.equipped ? "Equipped" : "Learned"} {moveLearned.move}!</p>
              </div>
            </div>
            {catalog.moves[moveLearned.moveId] && (
              <div className="move-card-surface move-learned-card">
                <MoveCardContent move={catalog.moves[moveLearned.moveId]} />
              </div>
            )}
            {moveLearned.forgot && <p className="move-learned-forgot muted">Replaced <strong>{moveLearned.forgot}</strong></p>}
            <button className="btn primary" autoFocus onClick={() => setMoveLearned(null)}>
              OK
            </button>
          </div>
        </div>
      )}
      {huntPrompt && !catchSummary && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            // A tap outside is the safe answer: keep showing the catch screens.
            if (e.target !== e.currentTarget) return;
            huntDeclined.current.add(huntPrompt.key);
            setHuntPrompt(null);
          }}
        >
          <div className="panel modal tip-popup" role="dialog" aria-modal="true" aria-label="Shiny hunting">
            <span className="tip-badge">
              <Icon name="spark" size={26} />
            </span>
            <h2>Hunting a shiny?</h2>
            <ul>
              <li>Skip the full Caught screen for {huntPrompt.target} and other non-shiny catches until you change location or stop tracking it?</li>
              <li>You'll still see a short notice for each catch, and a shiny always gets the full screen.</li>
            </ul>
            <button
              className="btn primary"
              onClick={() => {
                huntQuiet.current = { target: huntPrompt.target, area: huntPrompt.area };
                setHuntPrompt(null);
              }}
            >
              Skip catch screens
            </button>
            <button
              className="btn secondary"
              onClick={() => {
                huntDeclined.current.add(huntPrompt.key);
                setHuntPrompt(null);
              }}
            >
              Keep showing them
            </button>
          </div>
        </div>
      )}
      {p && (
        <Welcome
          key={`welcome:${p.name}`}
          p={p}
          forceOpen={welcomeOpen}
          onClose={() => setWelcomeOpen(false)}
          onNameRival={(name) =>
            run(async () => {
              setP(await api("rival/name", { name }));
            })
          }
          onChooseStarter={(species) =>
            run(async () => {
              setP(await api("starter", { starter: species }));
            })
          }
          prefs={{
            appearance,
            setAppearance,
            palette,
            setPalette,
            tint,
            setTint,
            uiSounds,
            setUiSounds: (on) => {
              setUiSounds(on);
              setUiSoundsEnabled(on);
            },
            sound,
            setSound: (on) => {
              setSound(on);
              setBattleAudioEnabled(on);
            },
            haptic,
            setHaptic: (level) => {
              setHaptic(level);
              setHapticLevel(level);
            },
            islandPet,
            setIslandPet,
          }}
          ready={
            !huntHatchBreak && !growth &&
            !confirm &&
            !catchSummary &&
            !rewards.length &&
            !detailPanel &&
            (!activeBattle || activeBattle.ended)
          }
          established={(p.trainer?.xp || 0) > 0 || (p.party?.length || 0) > 1}
        />
      )}
      {p?.seasonView?.announcement && page==="home" && !christmasModal && !busy && !changedOpen && !welcomeOpen && !appUpdate.prompt && !gen4NoticeDue(p) && !splitDue && !huntHatchBreak && !growth && !confirm && !catchSummary && !rewards.length && !detailPanel && !p.encounter && !(activeBattle&&!activeBattle.ended) && <SeasonNotice player={p} busy={busy} onClose={key=>seenSeason(key)} onPreview={key=>seenSeason(key,true)}/>}
      <UpdatePrompt prompt={huntHatchBreak ? null : appUpdate.prompt} onView={appUpdate.view} onLater={appUpdate.later} />
      {/* Not held for the Settings "What's New" dot: that stays until opened, and this must be seen on its own. */}
      {!huntHatchBreak && gen4NoticeDue(p) && !changedOpen && !p.encounter && !(activeBattle && !activeBattle.ended) && (
        <Gen4Popup player={p} onClose={() => run(async () => setP(await api("gen4/seen", {})))} />
      )}
      {/* Neither of the next two waits for the Settings dot either, only for the What's Changed popup and each other. */}
      {!huntHatchBreak && splitDue && !gen4NoticeDue(p) && !changedOpen && !p.encounter && !(activeBattle && !activeBattle.ended) && (
        <SplitPopup player={p} onClose={() => run(async () => setP(await api("split/seen", {})))} />
      )}
      {p && !huntHatchBreak && stepsAskOpen && !splitDue && !gen4NoticeDue(p) && !showFinale && !regionReveal && !(offeredRegion && offerLater !== offeredRegion) && !changedOpen && !encounterBlock && !p.encounter && !(activeBattle && !activeBattle.ended) && (
        <StepsPrompt trainerId={p.trainerId} onDone={() => setStepsAskOpen(false)} />
      )}
      {p && (
        <WhatsChanged
          key={`changed:${p.name}`}
          onOpenChange={setChangedOpen}
          onTourDone={() => {
            closeTrainerCard();
            setPage("home", { tab: true });
          }}
          // Shown as soon as the app opens on a new build, even with a battle
          // waiting; only held back while the battle screen itself is up.
          ready={
            !huntHatchBreak && !growth &&
            !confirm &&
            !catchSummary &&
            !rewards.length &&
            !detailPanel &&
            !(page === "battle" && activeBattle && !activeBattle.ended)
          }
          established={(p.trainer?.xp || 0) > 0 || (p.party?.length || 0) > 1}
        />
      )}
      {p && (
        <IdleExpeditions
          p={p}
          regions={regions}
          startRegion={idleRegion}
          onCloseStart={() => setIdleRegion(null)}
          onStart={(body) =>
            run(async () => {
              setP(await api("idle/start", body));
              setIdleRegion(null);
            })
          }
          onFinish={(id) => run(async () => setP(await api("idle/finish", { id })))}
          onRecall={(id) => { if (typeof id === "string") setIdleRecall(id); else if (idleSessions(p).length > 1) setIdleViewRequest({ tick: Date.now() }); else setIdleRecall(p.idleExpedition?.id); }}
          onClaimCache={(id,choice) => run(async () => setP(await api("idle/claim-cache", { id, choice })))}
          onAck={(id) => run(async () => setP(await api("idle/ack", { id })))}
          busy={busy}
          blocked={
            huntHatchBreak ||
            !!confirm ||
            !!idleRecall ||
            !!bagTradeItem ||
            !!detailPanel ||
            !!catchSummary ||
            rewards.length > 0 ||
            (page === "battle" && !!activeBattle && !activeBattle.ended)
          }
          viewRequest={idleViewRequest}
        />
      )}
      {bagCountReceipt && !bagTradeItem && page === "items" && <BagCountTransfer key={bagCountReceipt.key} receipt={bagCountReceipt} />}
      {bagTradeItem && ["items", "pokemon-detail"].includes(page) && (
        <BagTradePopup key={bagTradeItem} item={bagTradeItem} player={p} online={!guest && !p.simulated}
          busy={busy} blocked={!!p.encounter || (!!activeBattle && !activeBattle.ended)}
          onClose={receipt => {
            setBagTradeItem(null);
            if (receipt) showBagCountReceipt({ item: bagTradeItem, ...receipt });
          }} onBuy={buyMartItem} onSell={sellMartItem} />
      )}
      {detailPanel && chosen && (detailPanel === "moves" && menuPreview ? (
        <MoveLearnerPage
          key={chosen.id}
          now={clock}
          player={p}
          pokemon={chosen}
          busy={busy}
          onClose={() => setDetailPanel(null)}
          shopBlocked={!!p.encounter || (!!activeBattle && !activeBattle.ended)}
          onBuy={buyMartItem}
          onChange={(body) => run(async () => learnMove(chosen.id, body))}
        />
      ) : (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget && !busy) setDetailPanel(null);
          }}
        >
          <SwipePage
            back={() => setDetailPanel(null)}
            className={`panel modal detail-modal${detailPanel === "moves" ? " moves-modal" : detailPanel === "candies" ? " candies-modal" : ""}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="detail-title"
          >
            {detailPanel === "candies" ? (
              <>
                <div className="panel-heading">
                  <h2 id="detail-title">Candies · {speciesLabel(chosen.species)}</h2>
                  <button className="icon-button" aria-label="Close candies" onClick={() => setDetailPanel(null)}>
                    <Icon name="close" />
                  </button>
                </div>
                <PokemonCandy player={p} pokemon={chosen} busy={busy} blocked={!!p.encounter || !!(activeBattle && !activeBattle.ended) || !!p.gymRun?.active || !!p.leagueRun?.active || inDaycare(p, chosen.id) || (idleReserved(p, chosen.id) || idleAwayIds(p).has(chosen.id))} onUse={(body) => run(async () => { await applyItemAction("pokemon/candy", body); })} />
              </>
            ) : detailPanel === "stats" ? (
              <>
                <div className="panel-heading">
                  <h2 id="detail-title">Pokémon details · {chosen.species}</h2>
                  <button className="icon-button" aria-label="Close details" onClick={() => setDetailPanel(null)}>
                    <Icon name="close" />
                  </button>
                </div>
                <PokemonValues pokemon={chosen} owner={p.name} caughtSpecies={p.pokedex?.caught || []} />
              </>
            ) : (
              <MovesPanel
                now={clock}
                player={p}
                pokemon={chosen}
                busy={busy}
                onClose={() => setDetailPanel(null)}
                onChange={(body) =>
                  run(async () => learnMove(chosen.id, body))
                }
              />
            )}
            {detailPanel === "stats" && (
              <Button
                variant="secondary"
                disabled={moveUnavailable(chosen)}
                onClick={() => {setDetailPanel(null);openMovePokemon(chosen);}}
              >
                Move
              </Button>
            )}
          </SwipePage>
        </div>
      ))}
      {movePokemon&&p?.party.some(c=>c.id===movePokemon.id)&&<PokemonMoveDialog
        key={movePokemon.id} player={p} pokemon={p.party.find(c=>c.id===movePokemon.id)} busy={busy} partyLocked={movePartyLocked}
        onClose={()=>setMovePokemon(null)} onMove={destination=>run(async()=>{
          const current=playerNow.current;
          assertBoxLayoutRevision(current,movePokemon.revision);
          const plan=planPokemonMove(current,movePokemon.id,destination,movePartyLocked);
          const next=await api("party",plan);
          setP(next);
          notify(`Moved to ${destination==="party"?"Party":current.boxNames?.[Number(destination)]||`Box ${Number(destination)+1}`}.`);
        },{reportError:false})}/>}
      {encounterBlock && (p?.encounter || (activeBattle && !activeBattle.ended)) && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEncounterBlock(false);
          }}
        >
          <SwipePage
            back={() => setEncounterBlock(false)}
            className="panel modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="encounter-block-title"
          >
            <div className="encounter-block-sprite" aria-hidden="true">
              {p.encounter ? (
                <Sprite
                  species={p.encounter.species} form={p.encounter.form} gender={p.encounter.gender}
                  shiny={p.encounter.shiny}
                  size={88}
                />
              ) : battle?.trainer?.pic ? (
                <TrainerPic pic={battle.trainer.pic} size={88} />
              ) : activeBattle?.opponent?.species ? (
                <Sprite species={activeBattle.opponent.species} form={activeBattle.opponent.form} gender={activeBattle.opponent.gender} size={88} />
              ) : null}
            </div>
            <h2 id="encounter-block-title">
              {p.encounter
                ? `A wild ${p.encounter.species} is waiting!`
                : "A battle is in progress"}
            </h2>
            <p>
              {p.encounter
                ? "Finish this encounter before proceeding. Resume the battle, or run to end it."
                : "Finish this battle before proceeding."}
            </p>
            <div className="button-row">
              <Button
                variant="primary"
                disabled={busy}
                onClick={() => {
                  setEncounterBlock(false);
                  if (p.encounter) resumeEncounter();
                  else setPage("battle");
                }}
              >
                Resume
              </Button>
              {p.encounter ? (
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={async () => {
                    await runFromBanner();
                    setEncounterBlock(false);
                  }}
                >
                  Run
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  onClick={() => setEncounterBlock(false)}
                >
                  Not now
                </Button>
              )}
            </div>
          </SwipePage>
        </div>
      )}
      {messageWith !== null && !guest && !p.simulated && <FriendMessages key={`${p.trainerId || p.name}:${messageWith}`} api={api} me={p.name} friends={friendsData.friends} initialFriend={messageWith} directOnly={!!messageWith && !messageWith.startsWith("group:")} onClose={() => setMessageWith(null)} onConversation={value => { messageWithRef.current = value; }} onChallenge={name => { setMessageWith(null); setPage("friends"); challengeFriend(name); }} onTrade={openTrade} onRead={() => api("alerts").then(setAlerts).catch(() => {})} />}
      {idleRecall && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget && !busy) setIdleRecall(null);
          }}
        >
          <SwipePage
            back={() => !busy && setIdleRecall(null)}
            className="panel modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="idle-recall-title"
          >
            <h2 id="idle-recall-title">Use an Escape Rope?</h2>
            <p>
              Use one Escape Rope to bring your team home from {areaFor(idleSessions(p).find(s => s.id === idleRecall)?.region)?.name} before the timer finishes? Only completed encounters count.
            </p>
            <p>
              You keep rewards earned so far and unused balls. Expedition tickets are not refunded.{idleSessions(p).find(s => s.id === idleRecall)?.idleTier && " Elite and Master caches are only earned on full completion."}
            </p>
            <div className="button-row">
              <Button variant="secondary" disabled={busy} onClick={() => setIdleRecall(null)}>
                Keep expedition
              </Button>
              <Button
                variant="primary"
                disabled={busy || !(p.items?.escaperope > 0)}
                onClick={() => run(async () => {
                  setP(await api("idle/recall", { id: idleRecall }));
                  setIdleRecall(null);
                })}
              >
                Use Escape Rope
              </Button>
            </div>
          </SwipePage>
        </div>
      )}
      {confirmLogout && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget && !busy) setConfirmLogout(false);
          }}
        >
          <SwipePage
            back={() => setConfirmLogout(false)}
            className="panel modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="logout-title"
          >
            <span className="eyebrow">LOG OUT</span>
            <h2 id="logout-title">Log out of Pokémon Rivals?</h2>
            <p className="muted">
              {guest
                ? (IN_APP ? "Your progress stays saved on this device. Choose Local on the sign-in screen to carry on where you left off." : "Your guest progress stays saved in this browser. Choose Guest on the sign-in screen to continue.")
                : "Your progress is saved. Sign back in with your trainer name and password to carry on."}
            </p>
            <div className="button-row">
              <Button
                autoFocus
                variant="secondary"
                onClick={() => setConfirmLogout(false)}
              >
                Stay logged in
              </Button>
              <Button
                variant="danger"
                disabled={busy}
                onClick={() => {
                  setConfirmLogout(false);
                  run(exitSession);
                }}
              >
                Log out
              </Button>
            </div>
          </SwipePage>
        </div>
      )}
      {confirmDelete && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget && !busy) setConfirmDelete(false);
          }}
        >
          <SwipePage
            back={() => !busy && setConfirmDelete(false)}
            className="panel modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-title"
          >
            <form onSubmit={deleteAccount}>
              <span className="eyebrow">DELETE ACCOUNT</span>
              <h2 id="delete-title">Delete your account?</h2>
              <p className="muted">
                This permanently erases your trainer, Pokémon, items, research and friends from the server. It can't be undone. You can then create a new account with the same email address.
              </p>
              <label>
                Enter your password to confirm
                <input
                  type="password"
                  autoComplete="current-password"
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  minLength={10}
                  maxLength={128}
                  required
                />
              </label>
              {deleteError && (
                <p className="online-error" role="alert">
                  {deleteError}
                </p>
              )}
              <div className="button-row">
                <Button autoFocus type="button" variant="secondary" onClick={() => setConfirmDelete(false)} disabled={busy}>
                  Keep account
                </Button>
                <Button type="submit" variant="danger" disabled={busy || deletePassword.length < 10}>
                  {busy ? "Deleting…" : "Delete forever"}
                </Button>
              </div>
            </form>
          </SwipePage>
        </div>
      )}
      <ItemInfoHost player={p} />
      {confirmReset && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget && !busy) setConfirmReset(false);
          }}
        >
          <SwipePage
            back={() => setConfirmReset(false)}
            className="panel modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-title"
          >
            <span className="eyebrow">JUST CHECKING</span>
            <h2 id="reset-title">
              Reset {p?.simulated ? "simulated" : "guest"} account?
            </h2>
            <p className="muted">
              This erases your {p?.simulated ? "simulated" : "guest"} Pokémon,
              items, research and progress on this device, then returns to the
              sign-in screen so you can start a new{" "}
              {p?.simulated ? "simulated" : "guest"} account. Your{" "}
              {p?.simulated ? "guest" : "simulated"} save is not affected.
            </p>
            <div className="button-row">
              <Button
                autoFocus
                variant="secondary"
                onClick={() => setConfirmReset(false)}
              >
                Keep account
              </Button>
              <Button
                variant="danger"
                onClick={() => run(resetSimulated)}
                disabled={busy}
              >
                Reset account
              </Button>
            </div>
          </SwipePage>
        </div>
      )}
      {huntIntro && (
        <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && closeHuntIntro()}>
          <SwipePage back={closeHuntIntro} className="panel modal" role="dialog" aria-modal="true" aria-labelledby="hunt-intro-title">
            <span className="eyebrow">HUNT MODE</span>
            <h2 id="hunt-intro-title">Battle after battle, no detours</h2>
            <ul className="hunt-intro-list">
              <li>Tap Explore (or your target's button) and the next wild battle starts right after the last one, so you can keep a shiny chain going.</li>
              <li>Catch and result screens are skipped while you hunt.</li>
              <li>Only catching your target keeps the chain. Knocking it out, running or catching something else ends it, and you'll be told.</li>
              <li>Hunt a different Pokémon or leave to a place it can't be found, and the game asks first.</li>
              <li>Turn Hunt Mode off from the toggle by Explore at any time.</li>
            </ul>
            <div className="button-row">
              <Button autoFocus onClick={closeHuntIntro}>Got it</Button>
            </div>
          </SwipePage>
        </div>
      )}
      {shinySafeguard && (() => {
        const { kind, shiny, chain, target } = shinySafeguard;
        const leave = kind === "leave";
        const incompatible = kind === "incompatible";
        const chainName = `${chain}-catch ${target} chain`;
        const title = shiny ? "Leave this shiny?" : chain ? `End your ${target} chain?` : `Stop hunting ${target}?`;
        const copy = shiny
          ? `Leaving ends this shiny ${shiny} encounter. You won’t be able to catch it afterward.${chain ? ` You’ll also reset your ${chainName}.` : ""}`
          : incompatible
            ? `${target} can’t be found here. Exploring here ${chain ? `will reset your ${chainName} and ` : "will "}end this hunt.`
            : `${leave ? "Leaving this encounter" : kind === "change" ? "Changing hunt targets" : "Stopping the hunt"} will reset your ${chainName}.`;
        const keep = leave ? "Keep battling" : `Keep hunting ${target}`;
        const discard = leave ? "Leave encounter" : incompatible ? "Stop hunting and explore" : kind === "change" ? "Change target and reset" : "Stop hunting and reset";
        return (
          <div className="modal-backdrop" onClick={(event) => event.target === event.currentTarget && dismissShinySafeguard()}>
            <SwipePage back={dismissShinySafeguard} className="panel modal shiny-safeguard" role="dialog" aria-modal="true" aria-labelledby="shiny-safeguard-title">
              <span className="eyebrow shiny-safeguard-eyebrow">{shiny ? "SHINY SAFEGUARD" : "CHAIN SAFEGUARD"}</span>
              <h2 id="shiny-safeguard-title">{title}</h2>
              <p className="muted">{copy}</p>
              <div className="shiny-safeguard-actions">
                <Button autoFocus variant="primary" onClick={dismissShinySafeguard}>{keep}</Button>
                <Button variant="secondary" disabled={busy} onClick={() => {
                  if (shinySafeguardRef.current !== shinySafeguard) return;
                  dismissShinySafeguard();
                  // Don't reuse consent after a background refresh changes the hunt or replaces the encounter.
                  if (!p || p.trainerId !== shinySafeguard.owner ||
                      p.huntTarget !== target ||
                      (shinySafeguard.resetChain && chainCountFor(p) !== chain) ||
                      (shinySafeguard.encounterKey && JSON.stringify(p.encounter) !== shinySafeguard.encounterKey)) return;
                  shinySafeguard.perform();
                }}>{discard}</Button>
              </div>
            </SwipePage>
          </div>
        );
      })()}
      {gatherAsk && (() => {
        const { ids, done, preview, error } = gatherAsk;
        const close = () => !busy && setGatherAsk(null);
        const confirmGather = async () => {
          const result = await run(async () => {
            const expected = Object.fromEntries(preview.transfers.map(({ id, item }) => [id, item]));
            setP(await api("items/gather", { ids, expected }));
            setGatherAsk(null);
            done();
            notify(`${preview.count} ${preview.count === 1 ? "item" : "items"} moved to your Bag.`);
          }, { reportError: false });
          if (!result.ok) setGatherAsk(current => current && { ...current, error: result.error });
        };
        return (
          <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && close()}>
            <SwipePage back={close} className="panel modal release-modal" role="dialog" aria-modal="true" aria-labelledby="gather-title">
              <header className="release-heading"><h2 id="gather-title">Gather held items?</h2></header>
              <p className="muted release-permanent">{preview.count
                ? `Move ${preview.count} ${preview.count === 1 ? "item" : "items"} to your Bag.`
                : preview.skipped ? "These items are unavailable or your Bag is full." : "None of the selected Pokémon are holding items."}</p>
              {preview.count > 0 && (
                <div className="release-candy-list" role="list" aria-label="Items to gather">
                  {Object.entries(preview.gathered).sort(([a], [b]) => ITEMS[a].name.localeCompare(ITEMS[b].name)).map(([item, count]) => (
                    <div className="release-candy-row" role="listitem" key={item}>
                      <ItemIcon id={item} size={28} /><span><b>{ITEMS[item].name}</b></span><strong>×{count}</strong>
                    </div>
                  ))}
                </div>
              )}
              {preview.count > 0 && preview.skipped > 0 && (
                <p className="muted release-permanent">{preview.skipped} {preview.skipped === 1 ? "item stays" : "items stay"} with their holders because they’re unavailable or the Bag stack is full.</p>
              )}
              {error && <p role="alert" className="release-warning">{error}</p>}
              <div className="button-row">
                <Button autoFocus variant="secondary" disabled={busy} onClick={close}>Cancel</Button>
                <Button variant="primary" disabled={busy || !preview.count || !!p.encounter || (!!activeBattle && !activeBattle.ended)} onClick={confirmGather}>
                  Gather items
                </Button>
              </div>
            </SwipePage>
          </div>
        );
      })()}
      {releaseAsk && (() => {
        const mons = releaseAsk.ids.map((id) => p?.party.find((c) => c.id === id)).filter(Boolean),
          one = mons.length === 1 ? mons[0] : null,
          shinies = mons.filter((c) => c.shiny).length,
          held = mons.filter((c) => c.heldItem).length,
          protectFavorites = collectionPreferences().protect,
          favoriteBlocked = protectFavorites && mons.some((c) => c.favorite),
          name = one ? one.nickname || speciesLabel(one.species) : `${mons.length} Pokémon`;
        const candyRewards = Object.values(mons.reduce((groups, mon) => {
          const family = candyFamily(mon.species);
          const row = groups[family] ||= { family, species: mon.species, owned: candyCount(p, mon.species), gain: 0 };
          row.gain += p?.releaseCandies || 0;
          return groups;
        }, {}));
        const close = () => !busy && !lock.current && setReleaseAsk(null);
        return (
          <ActionReviewDialog className="release-modal" titleId="release-title" busy={busy} onDismiss={close}>
              <header className="release-heading">
                {one && <Sprite species={one.species} form={one.form} gender={one.gender} shiny={one.shiny} size={64} />}
                <h2 id="release-title">Release {name}?</h2>
              </header>
              {mons.length > 1 && (
                <div className="release-sprites" aria-label="Pokémon to release">
                  {mons.slice(0, 12).map((c) => <Sprite key={c.id} species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={40} />)}
                  {mons.length > 12 && <small>+{mons.length - 12}</small>}
                </div>
              )}
              <p className="muted release-permanent">This can’t be undone.{held > 0 && ` ${held === 1 ? "The held item returns" : "Held items return"} to your Bag.`}</p>
              {favoriteBlocked && <p className="release-warning" role="alert">
                <Icon name="star" size={18} /> {one ? "Unstar this favorite before releasing it." : "This selection includes favorites. Remove them from the selection or unstar them before releasing."}
              </p>}
              {!favoriteBlocked && p?.releaseCandies > 0 && (
                <div className="release-candy-list" role="list" aria-label="Candy rewards">
                  {candyRewards.map(row => <div className="release-candy-row" role="listitem" key={row.family}>
                    <FamilyCandy species={row.species} size={32} />
                    <span><b>{speciesLabel(row.family)} candies</b><small>You have {row.owned.toLocaleString()}</small></span>
                    <strong aria-label={`${row.gain} candies gained`}>+{row.gain.toLocaleString()}</strong>
                  </div>)}
                </div>
              )}
              {shinies > 0 && (
                <p className="release-warning">
                  <ShinyMark /> {one ? "This Pokémon is shiny." : `${shinies} of them ${shinies === 1 ? "is" : "are"} shiny.`}
                </p>
              )}
              {releaseAsk.error && <p className="release-warning" role="alert">{releaseAsk.error}</p>}
              <div className="action-review-row">
                <Button type="button" data-review-cancel="" variant="secondary" disabled={busy} onClick={close}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  disabled={busy || favoriteBlocked || mons.length !== releaseAsk.ids.length}
                  onClick={async () => {
                    if (favoriteBlocked || busy || lock.current) return;
                    setReleaseAsk(current => current && { ...current, error: "" });
                    const result = await run(async () => {
                      const next = await api("pokemon/release", {
                        ids: releaseAsk.ids, closeGaps: sharedCollectionFilter().sort !== "default", protectFavorites,
                      });
                      const done = releaseAsk.done;
                      setReleaseAsk(null);
                      if (page === "pokemon-detail" && releaseAsk.ids.includes(selected)) {
                        setSelected(null);
                        setPage(pokemonBack === "home" ? "home" : "collection");
                      }
                      setP(next);
                      done?.();
                      pushNotice(`Released ${name}.`, { icon: "collection" });
                    }, { reportError: false });
                    if (!result.ok) setReleaseAsk(current => current?.ids === releaseAsk.ids ? { ...current, error: result.error } : current);
                  }}
                >
                  {busy ? "Releasing…" : `Release ${name}`}
                </Button>
              </div>
          </ActionReviewDialog>
        );
      })()}
      {confirm && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget && !busy) setConfirm(null);
          }}
        >
          <SwipePage
            back={() => setConfirm(null)}
            className="panel modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
          >
            <span className="eyebrow">JUST CHECKING</span>
            <h2 id="confirm-title">Leave this battle?</h2>
            <p className="muted">{parallelFrontierBattle?"Pause to keep this exact battle. Retiring ends the run.":confirm}</p>
            {parallelFrontierBattle&&<div className="button-row" style={{marginBottom:10}}><Button variant="primary" onClick={pauseFrontierBattle} disabled={busy||presenting} style={{flex:"1 1 100%"}}>Save &amp; pause</Button></div>}
            <div className="button-row">
              <Button
                autoFocus
                variant="secondary"
                onClick={() => setConfirm(null)}
              >
                Stay here
              </Button>
              {friendBattle && currentRoom?.host === p.name && currentRoom?.battle && !currentRoom.battle.ended && (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setConfirm(null);
                    setCancelRoomAsk(currentRoom);
                  }}
                  disabled={busy}
                >
                  Cancel for everyone
                </Button>
              )}
              <Button variant="danger" onClick={leaveBattle} disabled={busy}>
                {parallelFrontierBattle?"Retire run":"Leave battle"}
              </Button>
            </div>
          </SwipePage>
        </div>
      )}
      {cancelRoomAsk && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget && !busy) setCancelRoomAsk(null);
          }}
        >
          <SwipePage
            back={() => setCancelRoomAsk(null)}
            className="panel modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cancel-room-title"
          >
            <span className="eyebrow">JUST CHECKING</span>
            <h2 id="cancel-room-title">{cancelRoomAsk.format ? "Close this battle room?" : "Cancel this battle?"}</h2>
            <p className="muted">
              {cancelRoomAsk.format ? "The room closes for everyone. No battle will start." : cancelRoomAsk.started
                ? "The battle ends for everyone with no winner. No record, EXP or items are awarded, and the other trainers are told you cancelled it."
                : "The request is withdrawn for everyone you invited, and they are told you cancelled it."}
            </p>
            <div className="button-row">
              <Button autoFocus variant="secondary" onClick={() => setCancelRoomAsk(null)}>
                {cancelRoomAsk.format ? "Keep room" : "Keep battle"}
              </Button>
              <Button variant="danger" onClick={() => cancelFriendBattle(cancelRoomAsk)} disabled={busy}>
                {cancelRoomAsk.format ? "Close for everyone" : "Cancel for everyone"}
              </Button>
            </div>
          </SwipePage>
        </div>
      )}
    </div>}
    </>
  );
}
createRoot(document.getElementById("root")).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
