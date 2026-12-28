import { createPortal } from "react-dom";
import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AppSelect, BackButton } from "./ui";
import { Icon, Sprite } from "./art";
import { ItemIcon } from "./item-art";
import OakLab from "./OakLab";
import IdlePokemonPicker from "./IdlePokemonPicker";
import { MART, martRemaining } from "../shared/mart.js";
import { buyAvailability } from "./PokeMart";
import { TOWER_SHOP } from "../shared/battle-tower.js";
import { heldItemAcquisition, moveAcquisition } from "../shared/ai-acquisition.js";
import { cue } from "./polish";
import { catalog } from "../shared/game-data.js";
import { ownedMoves } from "../shared/pokemon-growth.js";
import { ITEMS, idleReserved } from "../shared/items.js";
import { buildMoveName } from "../shared/ai-build.js";
import { MAX_BUILD_TEAMS, matchingPlanBuild, planTargetVersion } from "../shared/builds.js";
import {
  defaultPlannerIds, makePlannerPrompt, plannerCandidates, plannerSpecies,
  makeLocalPlannerPrompt, LOCAL_PLANNER_POOL_LIMIT, PLANNER_POOL_LIMIT, PLANNER_QUESTION_LIMIT, reviewPlannerReply, reviewPlannerAlternatives, rosterPlannerIds, scopedPlannerPlayer,
} from "../shared/ai-planner.js";
import { openInstallPage } from "./app-update.js";
import { appleIntelligenceCall, personalChatGPT, personalChatGPTCall } from "./personal-chatgpt.js";
import "./ai-planner.css";

function requestID() {
  return Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, "0")).join("");
}
const describe = error => error?.message || String(error);
const prompts = {
  build: [["Best role", "What’s its best role?"], ["Lv. 50 doubles", "Build it for Lv. 50 doubles"]],
  team: [["Balanced team", "Build a balanced doubles team"], ["Cover weaknesses", "Who could cover my team’s weaknesses?"]],
};
const anchorPrompts = [["Find teammates", "What teammates would work well around this Pokémon in Lv. 50 doubles?"],
  ["Cover weaknesses", "Which roles and types should I add to cover this Pokémon’s weaknesses?"]];
const generalPrompts = {
  build: [["Build ideas", "What makes a good Lv. 50 doubles build?"], ["Move advice", "How should I pick coverage moves?"]],
  team: [["Team ideas", "How do I build a balanced Lv. 50 doubles team?"], ["Use my roster", "What roles should I look for in my collection?"]],
};

// Render the most common inline emphasis without trusting provider HTML.
function ReplyText({ text }) {
  return <p>{text.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4
      ? <strong key={index}>{part.slice(2, -2)}</strong>
      : part)}</p>;
}

export default function AIPlanner({ player, kind, preset, onClose, onSave, busy, closeRef, canUpdate, canReuse, onBuyMart, onBuyBP, onTeachTM, onDonateResearch, shopBlocked }) {
  const isTeam = kind === "team";
  const profile = (player.guest ? "local:" : "online:") + String(player.trainerId || "");
  const id = useId(), page = useRef(null), scroll = useRef(null);
  const follow = useRef(true), previousScreen = useRef("chat"), ready = useRef(true);
  const lock = useRef(false), current = useRef(0), pendingRequest = useRef(null), sentRoster = useRef(null), historyFloor = useRef(0);
  const [sourcePreset, setSourcePreset] = useState(() => preset ? {
    record: preset, id: preset.id, name: preset.name, version: planTargetVersion(kind, preset),
  } : null);
  const [selected, setSelected] = useState(() => !preset ? [] : isTeam ? preset.slots.map(slot => slot.pokemonId) : [preset.pokemonId]);
  const [draftSelection, setDraftSelection] = useState([]);
  const [editing, setEditing] = useState(false), [source, setSource] = useState("party");
  const [restart, setRestart] = useState(false);
  // Each provider owns its own permission. Never broaden a previous party-only
  // or box-only opt-in when upgrading to the single full-roster choice.
  const profileKey = `rivals.rotom-ai.provider.v1:${profile}`;
  const sharingKey = `rivals.rotom-ai.sharing.v3:${profile}`;
  const [preferred, setPreferred] = useState(() => {
    try {
      const value = localStorage.getItem(profileKey);
      return ["apple", "chatgpt"].includes(value) ? value : null;
    } catch { return null; }
  });
  const [connected, setConnected] = useState(null);
  const [apple, setApple] = useState(null);
  const provider = preferred === "chatgpt" && connected ? "chatgpt"
    : preferred === "apple" && apple?.available ? "apple" : null;
  const providerName = provider === "apple" ? "Apple Intelligence" : "ChatGPT";
  const local = provider === "apple";
  const poolLimit = local ? LOCAL_PLANNER_POOL_LIMIT : PLANNER_POOL_LIMIT;
  const [scopes, setScopes] = useState(() => Object.fromEntries(["chatgpt", "apple"].map(name => {
    try {
      const choice = JSON.parse(localStorage.getItem(`${sharingKey}:${name}`));
      if (typeof choice?.myPokemon === "boolean" && typeof choice?.suggested === "boolean") return [name, choice];
      return [name, null];
    } catch { return [name, null]; }
  })));
  const sharing = scopes[provider];
  const [choosingScope, setChoosingScope] = useState(false);
  const [draftScope, setDraftScope] = useState({ myPokemon:false, suggested:false });
  const useRoster = !!sharing?.myPokemon;
  function rememberConsent(choice, name = provider) {
    if (!name) return;
    const key = `${sharingKey}:${name}`;
    setScopes(prev => ({ ...prev, [name]:choice }));
    try {
      if (choice) localStorage.setItem(key, JSON.stringify(choice));
      else localStorage.removeItem(key);
    } catch { /* Storage can be disabled; consent still works in the current chat. */ }
  }
  function rememberProvider(name) {
    setPreferred(name);
    try {
      if (name) localStorage.setItem(profileKey,name);
      else localStorage.removeItem(profileKey);
    } catch {}
  }
  function startSharingChoice(choice) {
    setDraftScope(choice || { myPokemon:false, suggested:false });
    setChoosingScope(true);
  }
  const [options, setOptions] = useState(false), [pending, setPending] = useState("");

  const [turns, setTurns] = useState([]), [input, setInput] = useState("");
  const [error, setError] = useState(""), [working, setWorking] = useState("");
  const [proposal, setProposal] = useState(null), [saved, setSaved] = useState("");
  const [confirmQuestion, setConfirmQuestion] = useState("");
  const [review, setReview] = useState(false);
  const [purchase, setPurchase] = useState(null);
  const [lesson, setLesson] = useState(null);
  const [saveName, setSaveName] = useState(null), [memberNames, setMemberNames] = useState({});
  const [target, setTarget] = useState(null);
  const [away, setAway] = useState(false);
  const closeButton = useRef(null), chatPosition = useRef(0);
  const reviewPosition = useRef(0);
  const [research, setResearch] = useState(null);
  const screen = research ? "research" : provider && choosingScope ? "consent" : editing ? "picker" : options ? "options" : review && proposal ? "review" : "chat";
  const candidates = useMemo(() => plannerCandidates(player, selected), [player.party, selected]);
  const pickerPlayer = player;
  const pickerCount = editing ? plannerCandidates(pickerPlayer, draftSelection).length : 0;


  useLayoutEffect(() => {
    const element = page.current;
    ready.current = true;
    const vv = window.visualViewport;
    const native = globalThis.webkit?.messageHandlers?.rivalsRotomViewport;
    let nativeKeyboard = null;
    let frame = 0, settle = [];
    const fit = () => {
      frame = 0;
      // WKWebView can briefly report a shifted but full-height visual viewport
      // after closing the keyboard. Never add that stale offset to the screen.
      const layoutHeight = Math.min(window.innerHeight, document.documentElement.clientHeight || window.innerHeight);
      const measuredVisual = Math.floor(vv?.height || layoutHeight);
      const visualHeight = nativeKeyboard?.open
        ? Math.min(layoutHeight, nativeKeyboard.height) : measuredVisual;
      const inputFocused = element.contains(document.activeElement) && document.activeElement?.matches("textarea,input");
      const keyboard = Boolean(nativeKeyboard?.open || (vv && (vv.scale || 1) < 1.02 &&
        (layoutHeight - visualHeight > 75 || (inputFocused && layoutHeight < 450))));
      // With UIKit pinning the outer scroll view, never translate the header
      // using WKWebView’s transient visualViewport offset during focus.
      const viewportTop = !native && keyboard ? Math.min(Math.max(0, Math.floor(vv?.offsetTop || 0)), layoutHeight - 1) : 0;
      if (native && (window.scrollX || window.scrollY)) window.scrollTo(0, 0);
      const viewportHeight = Math.max(1, Math.min(visualHeight, layoutHeight - viewportTop));
      const nextFit = `${viewportTop}:${viewportHeight}:${keyboard}`;
      if (element.dataset.fit === nextFit) return;
      element.dataset.fit = nextFit;
      element.style.setProperty("--planner-vh", `${viewportHeight}px`);
      element.style.setProperty("--planner-top", `${viewportTop}px`);
      element.dataset.keyboard = keyboard ? "up" : "down";
      element.dataset.shortViewport = String(viewportHeight < 380);
      const transcript = scroll.current;
      if (transcript && element.dataset.pane === "chat" && follow.current) transcript.scrollTop = transcript.scrollHeight;
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(fit); };
    const recheck = () => {
      schedule();
      settle.forEach(clearTimeout);
      settle = [120, 300, 500].map(ms => setTimeout(schedule, ms));
    };
    const onNativeKeyboard = event => {
      if (!Number.isFinite(event.detail?.height)) return;
      nativeKeyboard = { height:event.detail.height, open:!!event.detail.open };
      fit();
      recheck();
    };
    if (native) {
      window.addEventListener("rivals:rotom-keyboard", onNativeKeyboard);
      Promise.resolve(native.postMessage(true)).catch(() => {});
    }
    fit();
    vv?.addEventListener("resize", schedule);
    vv?.addEventListener("scroll", schedule);
    window.addEventListener("resize", schedule);
    element.addEventListener("focusin", recheck);
    element.addEventListener("focusout", recheck);
    return () => {
      if (native) {
        window.removeEventListener("rivals:rotom-keyboard", onNativeKeyboard);
        Promise.resolve(native.postMessage(false)).catch(() => {});
      }
      vv?.removeEventListener("resize", schedule);
      vv?.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      element.removeEventListener("focusin", recheck);
      element.removeEventListener("focusout", recheck);
      settle.forEach(clearTimeout);
      cancelAnimationFrame(frame);
      ready.current = false;
      const active = pendingRequest.current;
      if (active && !active.stopped) {
        active.stopped = true; active.resolveStop(null);
        active.call({ action: "cancelAsk" }).catch(() => {});
      }
    };
  }, []);
  useEffect(() => {
    const gen = ++current.current;
    Promise.all([
      personalChatGPTCall(profile, { action: "status" }).catch(() => null),
      appleIntelligenceCall({ action: "status" }).catch(() => ({ available: false, reason: "unavailable" })),
    ]).then(([chatGPT, appleStatus]) => {
      if (current.current !== gen) return;
      const next = preferred === "chatgpt" && chatGPT?.connected === true ? "chatgpt"
        : preferred === "apple" && appleStatus.available ? "apple" : null;
      if (next && !scopes[next]) startSharingChoice(null);
      setConnected(chatGPT?.connected === true);
      setApple(appleStatus);
    });
    return () => { current.current++; };
  }, [profile]);
  async function refreshApple() {
    if (lock.current) return;
    const state = await appleIntelligenceCall({ action: "status" }).catch(() => ({ available:false, reason:"unavailable" }));
    if (!ready.current || lock.current) return;
    if (preferred === "apple" && state.available && !apple?.available && !scopes.apple) startSharingChoice(null);
    setApple(state);
  }
  function jump() {
    const body = scroll.current;
    if (body) body.scrollTop = body.scrollHeight;
    follow.current = true;
    setAway(false);
  }
  function onChatScroll() {
    const body = scroll.current;
    if (screen !== "chat" || !body) return;
    const close = body.scrollHeight - body.scrollTop - body.clientHeight < 56;
    follow.current = close;
    setAway(!close);
  }
  useLayoutEffect(() => {
    const prior = previousScreen.current;
    previousScreen.current = screen;
    if (screen !== "chat") { if (prior !== screen && scroll.current) scroll.current.scrollTop = prior === "research" && screen === "review" ? reviewPosition.current : 0; }
    else if (prior === "review" && scroll.current) scroll.current.scrollTop = chatPosition.current;
    else if (prior !== "chat" || follow.current) jump();
  }, [turns.length, pending, proposal, saved, error, screen]);
  // Focusing a fixed header in WKWebView can pan the whole page after entry.
  useLayoutEffect(() => {
    if (screen !== "chat" && !window.Capacitor?.isNativePlatform?.()) closeButton.current?.focus({ preventScroll: true });
  }, [screen]);

  function reset() {
    sentRoster.current = null;
    historyFloor.current = 0;
    setTurns([]); setProposal(null); setSaved(""); setError(""); setReview(false); setConfirmQuestion(""); setTarget(null);
    setPurchase(null); setLesson(null); setSaveName(null); setMemberNames({});
  }
  function requestClose() {
    if (lock.current) return;
    if (research) { setResearch(null); return; }
    if (choosingScope) { setChoosingScope(false); setConfirmQuestion(""); return; }
    if (activeLesson) { setLesson(null); setError(""); return; }
    if (activePurchase) { setPurchase(null); return; }
    if (review) { setReview(false); return; }
    if (restart) { setRestart(false); return; }
    if (editing) { setEditing(false); return; }
    if (options) { setOptions(false); return; }
    onClose();
  }
  useLayoutEffect(() => {
    if (!closeRef) return;
    closeRef.current = requestClose;
    return () => { closeRef.current = null; };
  });
  function choosePokemon() {
    setDraftSelection(selected);
    setSource("party");
    setRestart(false);
    setEditing(true);
  }
  function commitSelection(ids) {
    if (JSON.stringify(selected) !== JSON.stringify(ids)) {
      setSelected(ids); setProposal(null); setTarget(null); setSourcePreset(null); setSaved(""); setError("");
    }
    setEditing(false); setOptions(false);
  }
  function applyPokemon() {
    if (pickerCount < 1) return;
    commitSelection(draftSelection);
  }
  function changeProvider(next) {
    if (next !== provider) {
      // In particular, never forward a local transcript to ChatGPT.
      reset(); setInput(""); setOptions(false); setChoosingScope(false);
      if (provider || turns.length) { setSelected([]); setSourcePreset(null); }
      if (next && !scopes[next]) startSharingChoice(null);
    }
    rememberProvider(next);
  }
  function useApple() {
    if (lock.current || !apple?.available) return;
    changeProvider("apple");
  }
  async function connection(action) {
    if (lock.current) return;
    lock.current = true;
    setError(""); setWorking("account");
    try {
      const value = await personalChatGPTCall(profile, { action });
      if (!ready.current) return;
      setConnected(value.connected === true);
      if (value.connected === true) changeProvider("chatgpt");
      else if (action === "disconnect") {
        changeProvider(null);
        rememberConsent(null, "chatgpt");
      }
    } catch (err) { if (ready.current) setError(describe(err)); }
    finally { lock.current = false; if (ready.current) setWorking(""); }
  }
  function stop() {
    const request = pendingRequest.current;
    if (!request || request.stopped) return;
    request.stopped = true;
    request.call({ action: "cancelAsk" }).catch(() => {});
    request.resolveStop(null);
  }
  function submit(question = input) {
    const clean = question.trim();
    if (lock.current || busy || !provider || !clean || screen !== "chat") return;
    if (!sharing) {
      setInput(clean);
      setConfirmQuestion(clean);
      startSharingChoice(null);
      return;
    }
    ask(clean);
  }
  async function ask(question, choice = sharing) {
    if (lock.current || busy || !provider || !choice || !question || editing) return;
    const includeRoster = choice.myPokemon;
    const scoped = scopedPlannerPlayer(player, { party:includeRoster, collection:includeRoster });
    const context = (includeRoster && (!selected.length || (local && isTeam))
      ? plannerCandidates(scoped, rosterPlannerIds(scoped, selected, question))
      : plannerCandidates(includeRoster ? scoped : player, selected)).slice(0, poolLimit);
    const suggestOutside = choice.suggested;
    const snapshot = context.map(candidate => candidate.id);
    // Never reuse the conversation’s short aliases for different Pokémon after a collection sync.
    const keepAliases = !sentRoster.current || JSON.stringify(snapshot) === JSON.stringify(sentRoster.current);
    if (!keepAliases) { setProposal(null); setTarget(null); }
    lock.current = true;
    const call = local ? appleIntelligenceCall : body => personalChatGPTCall(profile, body);
    const operation = { stopped: false, resolveStop: null, call };
    const stopSignal = new Promise(resolve => { operation.resolveStop = resolve; });
    pendingRequest.current = operation;
    setError(""); setSaved(""); setOptions(false); setPurchase(null); setLesson(null);
    follow.current = true;
    setWorking("ask"); setPending(question); setInput("");
    try {
      const rosterKey = JSON.stringify({ roster: snapshot, shared: includeRoster });
      const history = turns.slice(historyFloor.current).filter(turn => turn.rosterKey === rosterKey || turn.rosterKey === '{"roster":[],"shared":false}').slice(-4).flatMap(turn => [
        { role: "user", content: turn.question },
        { role: "assistant", content: keepAliases && turn.rosterKey === rosterKey ? turn.raw : turn.message },
      ]);
      const prompt = local ? makeLocalPlannerPrompt(player, context, kind, question, {
        suggestOutside, rosterPlayer: includeRoster ? scoped : null, anchorIDs:selected, history, preset:sourcePreset?.record,
      }) : makePlannerPrompt(player, context, kind, question, suggestOutside, sourcePreset?.record, {
        shareRoster:includeRoster, rosterPlayer:scoped, anchorIDs:selected,
      });
      const replyResult = await Promise.race([call({ action:"ask", prompt, ...(local ? {} : { history }), consent:true }), stopSignal]);
      if (!ready.current) return;
      if (operation.stopped || !replyResult) { setInput(question); return; }
      const { reply } = replyResult;
      const reviewed = reviewPlannerReply(reply, player, context, kind, suggestOutside);
      const plans = [{ ...reviewed, raw: reply }, ...reviewPlannerAlternatives(reply, player, context, kind, suggestOutside)]
        .filter(plan => plan.save || plan.ideal).map(plan => ({
          raw: plan.raw, rosterIDs: snapshot, ideal: plan.ideal, idealID: requestID(),
          data: plan.save && { ...plan.save, requestId: requestID() },
          target: canUpdate && sourcePreset ? { ...sourcePreset, requestId: requestID() } : null,
        }));
      sentRoster.current = snapshot;
      setTurns(prev => [...prev, { ...reviewed, question, raw: reply, rosterKey, plans }]);
      if (plans.length) selectPlan(plans[0]);
      else if (reviewed.warning) setProposal(null);
    } catch (err) {
      if (!ready.current) return;
      setInput(question);
      if (!operation.stopped) {
        setError(describe(err));
        if (local) {
          const next = await appleIntelligenceCall({ action:"status" }).catch(() => null);
          if (next && ready.current) setApple(next);
        } else {
          const next = await personalChatGPTCall(profile, { action:"status" }).catch(() => null);
          if (next?.connected === false && ready.current) {
            reset(); setError(describe(err)); setConnected(false);
            setSelected([]); setSourcePreset(null); setChoosingScope(false);
          }
        }
      }
    } finally { lock.current = false; pendingRequest.current = null; if (ready.current) { setPending(""); setWorking(""); } }
  }
  function selectPlan(plan) {
    setProposal(plan); setTarget(plan.target); setSaveName(null); setMemberNames({});
    setError(""); setSaved(""); setPurchase(null); setLesson(null);
  }
  function openPlan(plan) {
    chatPosition.current = scroll.current?.scrollTop || 0;
    if (plan.idealID !== proposal?.idealID) selectPlan(plan);
    setError(""); setReview(true);
  }
  async function save() {
    if (!proposal || !preview || blocked || lock.current || busy || activePurchase || activeLesson) return;
    lock.current = true;
    setError(""); setWorking("save");
    try {
      const reviewed = reviewPlannerReply(saveRaw, player, plannerCandidates(player, proposal.rosterIDs), kind, !!sharing?.suggested);
      if (!reviewed.save || proposal.rosterIDs.length !== plannerCandidates(player, proposal.rosterIDs).length ||
        JSON.stringify(reviewed.save.slots) !== JSON.stringify(preview.slots)) {
        setProposal(null);
        throw Error("Your collection or items changed. Ask Rotom for a fresh proposal.");
      }
      if (target && (!canUpdate || target.version !== planTargetVersion(kind, destinations.find(record => record.id === target.id)))) {
        setTarget(null);
        throw Error("That saved preset changed. Choose where to save again.");
      }
      const plan = { ...preview, name: target?.name || planName, slots: preview.slots.map(slot => ({
        ...slot,
        name: isTeam ? (matches.get(slot.pokemonId)?.name || newMemberName(slot)) : target?.name || planName,
      })) };
      const result = await onSave(target ? {
        ...plan, requestId: target.requestId, target: { id: target.id, version: target.version },
      } : plan);
      if (!result?.ok) throw Error(result?.error || "Rivals couldn’t save that recommendation. Try again.");
      cue("success");
      setSaved(target ? `Updated “${target.name}”.` : `Saved “${planName}”.`);
      if (target && sourcePreset?.id === target.id) setSourcePreset(result.updatedPreset ? {
        record: result.updatedPreset, id: target.id, name: result.updatedPreset.name,
        version: planTargetVersion(kind, result.updatedPreset),
      } : null);
      setTurns(prev => prev.map(turn => ({ ...turn, plans: turn.plans.filter(plan => plan.idealID !== proposal.idealID) })));
      setProposal(null); setTarget(null); setReview(false);
    } catch (err) { setError(describe(err)); }
    finally { lock.current = false; setWorking(""); }
  }

  const liveCandidates = useMemo(() => plannerCandidates(player, proposal?.rosterIDs || []), [player, proposal]);
  const liveRosterMatches = proposal && JSON.stringify(liveCandidates.map(c => c.id)) === JSON.stringify(proposal.rosterIDs);
  const ideal = liveRosterMatches ? proposal?.ideal : null;
  const idealRaw = ideal ? JSON.stringify({ message:"Ideal recommendation", proposal:ideal, suggestions:[] }) : null;
  const idealCheck = idealRaw ? reviewPlannerReply(idealRaw, player, liveCandidates, kind, !!sharing?.suggested) : null;
  const idealSave = idealCheck?.save;
  const needsReview = !!ideal && !idealSave;
  const preview = idealSave ? { ...idealSave, requestId: proposal.idealID } : liveRosterMatches ? proposal?.data : null;
  const saveRaw = idealSave ? idealRaw : proposal?.raw;
  const displayPlan = ideal?.name || preview?.name;
  const missing = ideal?.members.flatMap(member => {
    const c = liveCandidates.find(candidate => candidate.ref === member.ref);
    return [
      ...member.moves.map(id => ({ move:id, name:buildMoveName(id), source:moveAcquisition(player,c.mon,id) })),
      ...(member.item ? [{ name:ITEMS[member.item]?.name || member.item, source:heldItemAcquisition(player,member.item) }] : []),
    ].filter(row => row.source).map(row => ({ ...row, mon:c.label, pokemon:c.mon, ref:c.ref }));
  }) || [];
  const slotsForReview = ideal ? ideal.members.map(member => ({ ...member, pokemonId:liveCandidates.find(c => c.ref === member.ref)?.id })) : preview?.slots || [];
  const activePurchase = missing.some(({ref,name,source}) => source.shop && `${ref}:${name}` === purchase) ? purchase : null;
  const activeLesson = missing.some(({ref,name,source}) => source.teach && `${ref}:${name}` === lesson?.key) ? lesson : null;
  function purchaseDetails(source) {
    const isBP = source.shop === "bp";
    const price = isBP ? TOWER_SHOP[source.id]?.bp : MART[source.id]?.price;
    if (!price) return null;
    const name = ITEMS[source.id]?.name || source.id;
    const funds = isBP ? player.tower?.bp || 0 : player.money || 0;
    const unlimited = !isBP && player.simulated && !player.finiteSupplies;
    const availability = isBP ? null : buyAvailability(player, {
      id:source.id, price, owned:player.items?.[source.id] || 0, remaining:martRemaining(player,source.id),
    }, unlimited);
    const cost = isBP ? `${price} BP` : unlimited ? "₽0" : `₽${price.toLocaleString("en-US")}`;
    const available = isBP ? funds >= price : (availability?.max || 0) > 0;
    const shortage = isBP ? `${price - funds} more BP` : `₽${(price - funds).toLocaleString("en-US")} more`;
    const reason = shopBlocked ? "Finish the battle before shopping." :
      !available ? availability?.reason || (funds < price ? `You need ${shortage}.` : "Unavailable right now.") : "";
    return { name, cost, reason, isBP, available: available && !shopBlocked };
  }
  async function buy(source) {
    const details = purchaseDetails(source);
    if (!details?.available || busy || lock.current ||
        !missing.some(row => row.source.shop === source.shop && row.source.id === source.id)) return;
    lock.current = true;
    setError(""); setWorking("buy");
    try {
      const result = await (details.isBP ? onBuyBP?.(source.id) : onBuyMart?.(source.id, 1, { reportError:false }));
      if (!result?.ok) throw Error(result?.error || "Couldn’t buy that item.");
      setPurchase(null); cue("success");
    } catch (err) { setError(describe(err)); }
    finally { lock.current = false; setWorking(""); }
  }
  async function teach(row, replacement) {
    const { pokemon, source, move } = row;
    if (!onTeachTM || !source.teach || shopBlocked || busy || lock.current || idleReserved(player, pokemon.id) ||
        moveAcquisition(player, pokemon, move)?.teach !== source.teach) return;
    const currentMoves = ownedMoves(pokemon);
    if (currentMoves.length >= 4 && !currentMoves.includes(replacement)) return;
    lock.current = true;
    setError(""); setWorking("teach");
    try {
      const result = await onTeachTM(pokemon.id, source.teach, currentMoves.length >= 4 ? replacement : null);
      if (!result?.ok) throw Error(result?.error || "Couldn’t teach that move.");
      setLesson(null); cue("success");
    } catch (err) { setError(describe(err)); }
    finally { lock.current = false; setWorking(""); }
  }
  const destinations = !preview ? [] : isTeam ? (player.buildTeams || []) :
    (player.builds || []).filter(record => record.pokemonId === preview.slots[0].pokemonId);
  const slotCount = preview?.slots.length || 0;
  const teamTarget = isTeam && target && destinations.find(record => record.id === target.id);
  const exactMatch = (slot, build) => build.pokemonId === slot.pokemonId &&
    (build.item || null) === slot.item && JSON.stringify(build.moves) === JSON.stringify(slot.moves);
  const matches = new Map(isTeam && preview ? preview.slots.flatMap(slot => {
    const linked = teamTarget?.slots.find(entry => entry.pokemonId === slot.pokemonId)?.buildId;
    const existing = canReuse ? matchingPlanBuild(player,slot,linked) :
      player.builds?.find(build => build.id === linked && exactMatch(slot,build));
    return existing ? [[slot.pokemonId,existing]] : [];
  }) : []);
  const newBuildCount = target && !isTeam ? 0 : slotCount - matches.size;
  const cleanName = (name) => name.replace(/[\u0000-\u001f<>]/g, "").trim().slice(0,20);
  const planName = cleanName(saveName ?? preview?.name ?? "");
  const newMemberName = slot => cleanName(memberNames[slot.pokemonId] ?? slot.name);
  const linkedTeams = !isTeam && target ? (player.buildTeams || []).filter(team =>
    team.slots.some(slot => slot.buildId === target.id)).length : 0;
  const blocked = !!preview && ((!target && !planName) || (isTeam && preview.slots.some(
    slot => !matches.has(slot.pokemonId) && !newMemberName(slot)
  )) ? "Give every new preset a name." : isTeam && !target && (player.buildTeams?.length || 0) >= MAX_BUILD_TEAMS
        ? "Delete an older team to make room for this recommendation." : "");
  const title = { picker: "Choose Pokémon", options: "Chat options", consent: local ? "On-device Pokémon access" : "Share with ChatGPT",
    research: "Required research", review: "Review recommendation", chat: "Rotom AI" }[screen];
  const canSend = provider && !busy && !working;
  const main = candidates[0];
  const showContext = provider && screen === "chat";

  function renderLesson(row, key) {
    if (screen !== "review" || !onTeachTM || !row.source.teach) return null;
    const { name, pokemon, source } = row;
    const moves = ownedMoves(pokemon), choosing = moves.length >= 4;
    const replaced = lesson?.key === key && moves.includes(lesson.replace) ? lesson.replace : "";
    const machine = ITEMS[source.teach];
    const blocked = shopBlocked ? "Finish the battle before teaching moves."
      : idleReserved(player, pokemon.id) ? "This Pokémon is away on an idle expedition." : "";
    if (lesson?.key !== key) return <><button type="button" className="btn secondary planner-teach"
      aria-label={`Teach ${name}`} disabled={busy || !!working || !!blocked}
      onClick={() => { setError(""); setPurchase(null); setLesson({ key, replace:"" }); }}>Teach</button>
      {blocked && <p className="muted small planner-lesson-note">{blocked}</p>}</>;
    return <div className="planner-inline-confirm" role="group" aria-label={`Teach ${name}`}>
      <p>Teach <strong>{name}</strong> to {pokemon.nickname || row.mon}? {machine.kind === "tm" ? "The TM stays unlocked." : "The HM is kept."}</p>
      {choosing && <fieldset className="planner-replacements">
        <legend>Choose a move to replace</legend>
        {moves.map(move => <button key={move} type="button" className="btn secondary" aria-pressed={move === replaced}
          disabled={!!working} onClick={() => setLesson({ key, replace:move })}>{buildMoveName(move)}</button>)}
      </fieldset>}
      {error && <p className="planner-error" role="alert">{error}</p>}
      {blocked && <p className="muted small">{blocked}</p>}
      <button type="button" className="btn secondary" disabled={!!working} onClick={() => { setLesson(null); setError(""); }}>Cancel</button>
      <button type="button" className="btn primary" disabled={busy || !!working || !!blocked || (choosing && !replaced)}
        onClick={() => teach(row, replaced)}>{working === "teach" ? "Teaching…" : choosing && replaced ? `Replace ${buildMoveName(replaced)}` : "Confirm teach"}</button>
    </div>;
  }

  function renderUnlocks() {
    if (!missing.length) return null;
    return <section className="planner-unlocks" aria-label="Still needed">
      <h3>Still needed</h3>
      {missing.map(row => {
        const {name,source,mon,ref} = row;
        const key = `${ref}:${name}`;
        const details = (source.shop === "mart" && onBuyMart || source.shop === "bp" && onBuyBP) && purchaseDetails(source);
        return <div className="planner-unlock-entry" key={key}>
          <div className="planner-unlock">
            <div><strong>{name}</strong>{isTeam && <small> · {mon}</small>}<p className="muted small">{source.text}</p></div>
            {details && activePurchase !== key && <button type="button" className="btn secondary" disabled={busy || !!working}
              aria-label={`Buy ${details.name}`} onClick={() => { setError(""); setLesson(null); setPurchase(key); }}>Buy</button>}
            {lesson?.key !== key && renderLesson(row, key)}
          </div>
          {source.project && onDonateResearch && screen === "review" && <button type="button" className="btn secondary"
            disabled={busy || !!working} onClick={() => {
              reviewPosition.current = scroll.current?.scrollTop ?? 0;
              setResearch(source.project);
            }}>View required research ›</button>}
          {lesson?.key === key && renderLesson(row, key)}
          {details && activePurchase === key && <div className="planner-inline-confirm" role="group" aria-label={`Confirm purchase of ${details.name}`}>
            <p>Buy {details.name} for {details.cost}?</p>
            {details.reason && <p className="muted small">{details.reason}</p>}
            {error && <p className="planner-error" role="alert">{error}</p>}
            <button type="button" className="btn secondary" disabled={working === "buy"} onClick={() => setPurchase(null)}>Cancel</button>
            <button type="button" className="btn primary" disabled={!details.available || busy || !!working} onClick={() => buy(source)}>
              {working === "buy" ? "Buying…" : `Buy for ${details.cost}`}
            </button>
          </div>}
        </div>;
      })}
    </section>;
  }

  return createPortal(
    <section className="ai-planner" ref={page} data-pane={screen} aria-labelledby={id}>
      <div className="planner-shell">
        <header className="planner-head">
          <div className="planner-title-row">
            <BackButton label={screen === "chat" ? (isTeam ? "Back to Teams" : "Back to Builds") :
              screen === "picker" ? "Close Pokémon picker" : screen === "research" ? "Back to recommendation" : "Back to chat"} disabled={!!working} onClick={requestClose} />
            <h1 className="page-title" id={id} ref={closeButton} tabIndex={-1}>
              {screen === "chat" && <span className="planner-title-glyph" aria-hidden="true"><Sprite species="Rotom" size={40} /></span>}
              <span>{title}</span>
            </h1>
            <div className="planner-header-actions">
              {showContext && <button type="button" className="icon-button planner-x" disabled={!!working}
                aria-label="Chat options" onClick={() => setOptions(true)}><span aria-hidden="true">•••</span></button>}
            </div>
          </div>
        </header>
        <div className="planner-scroll" ref={scroll} onScroll={onChatScroll} tabIndex={0} role="region" aria-label={screen === "chat" ? "Conversation" : "Page content"}
          data-gesture-lock="">
          {screen === "research" ? <OakLab player={player} focusedProject={research} busy={busy} blocked={shopBlocked} onDonate={onDonateResearch} /> : screen === "picker" ? <section className="planner-pick-screen" aria-label="Choose owned Pokémon">
            <div className="ix-tabs" role="group" aria-label="Pokémon source">
              {[["party", "Party"], ["collection", "Collection"]].map(([value, label]) =>
                <button key={value} type="button" aria-pressed={source === value} className={source === value ? "on" : ""}
                  onClick={() => { setSource(value); scroll.current?.scrollTo({ top: 0 }); }}>{label}</button>)}
            </div>
            <div className="planner-row">
              <button type="button" className="btn secondary" onClick={() => commitSelection([])}>{useRoster ? "Clear selection" : "General chat"}</button>
              {isTeam && <><small className="status-chip">{pickerCount} / {poolLimit}</small>
                <button type="button" className="btn ghost" onClick={() => setDraftSelection([])}>Clear</button></>}
              <button type="button" className="btn secondary"
                onClick={() => commitSelection((isTeam ? defaultPlannerIds(pickerPlayer) : (pickerPlayer.teamIds || [])).slice(0, poolLimit))}>
                {isTeam ? "Use collection" : "Use party"}
              </button>
            </div>
            <IdlePokemonPicker player={pickerPlayer} source={source} selected={draftSelection} fitArt replaceSelection={!isTeam}
              max={isTeam ? poolLimit : 1} onToggle={id => {
                if (!isTeam) commitSelection([id]);
                else setDraftSelection(prev => prev.includes(id) ? prev.filter(existing => existing !== id) : [...prev, id]);
              }} />
          </section> : screen === "consent" ? <section className="planner-explain" aria-label={local ? "On-device Pokémon permission" : "ChatGPT data permission"}>
            <h2>What should Rotom use?</h2>
            <p>{local ? "Apple Intelligence runs on this iPhone. Nothing in this chat is sent to OpenAI." : "Your messages go to OpenAI. Only the details needed for your question are shared."}</p>
            <label className="planner-check"><input type="checkbox" checked={draftScope.myPokemon} onChange={e => setDraftScope(prev => ({...prev, myPokemon:e.target.checked}))} /> <span><strong>My Pokémon</strong><small>Use the Pokémon you own in your party and collection to plan builds and teams.</small></span></label>
            <label className="planner-check"><input type="checkbox" checked={draftScope.suggested} onChange={e => setDraftScope(prev => ({...prev, suggested:e.target.checked}))} /> <span><strong>Suggested Pokémon</strong><small>Recommend Pokémon you don’t own yet for future builds and teams.</small></span></label>
            <p className="muted small">Both are optional. With My Pokémon off, no Pokémon or inventory details are attached unless you explicitly choose a Pokémon. You can change these settings in Chat options.</p>
          </section> : screen === "review" ? <section className="planner-review" aria-label="Recommendation preview">
            <h3>{displayPlan || "Pokémon selection changed"}</h3>
            <ul className="ct-slots">{slotsForReview.map(slot => {
              const mon = player.party.find(mon => mon.id === slot.pokemonId);
              return <li key={slot.pokemonId} className="ct-slot">
                <div className="ct-slot-top">
                  {mon && <Sprite species={mon.species} form={mon.form} gender={mon.gender} size={42} shiny={mon.shiny} />}
                  <div className="ct-slot-copy"><strong>{mon?.nickname || (mon && plannerSpecies(mon)) || "Unavailable Pokémon"}</strong>
                    {isTeam && <small className="ct-build-tag">{slot.name}</small>}</div>
                </div>
                <span className="ct-item" data-empty={!slot.item}>{slot.item && <ItemIcon id={slot.item} size={17} />}
                  <span>{ITEMS[slot.item]?.name || "No held item"}</span></span>
                <div className="ct-pills" aria-label="Recommended moves">{slot.moves.map(move => <span key={move}
                  className={`type ${catalog.moves[move]?.type?.toLowerCase() || ""}`}>{buildMoveName(move)}</span>)}</div>
              </li>;
            })}</ul>
            {renderUnlocks()}
            {needsReview && !missing.length && idealCheck?.warning && <p role="status" className="small muted">{idealCheck.warning}</p>}
            {preview && needsReview && <p className="muted small">The usable version saves {preview.slots.map(slot =>
              `${slot.moves.map(buildMoveName).join(", ")} · ${ITEMS[slot.item]?.name || "No held item"}`).join(" / ")}.</p>}
            {canUpdate && destinations.length > 0 && <AppSelect label="Save to" value={target?.id || ""} onChange={e => {
              const record = destinations.find(row => row.id === e.target.value);
              setTarget(record ? { id: record.id, name: record.name, version: planTargetVersion(kind, record), requestId: requestID() } : null);
            }}>
              <option value="">{isTeam ? "New team" : "New build"}</option>
              {destinations.map(record => <option key={record.id} value={record.id}>{record.name}</option>)}
            </AppSelect>}
            {preview && <div className="planner-name-fields">
              {!target && <label className="planner-name-field">{isTeam ? "Team name" : "Build name"}
                <input type="text" maxLength={20} value={saveName ?? preview.name} disabled={!!working}
                  onChange={e => setSaveName(e.target.value)} />
              </label>}
              {isTeam && preview.slots.map(slot => {
                const existing = matches.get(slot.pokemonId);
                const species = liveCandidates.find(candidate => candidate.id === slot.pokemonId)?.label || "Pokémon";
                return existing ? <p className="muted small" key={slot.pokemonId}>{species} uses “{existing.name}”.</p> :
                  <label className="planner-name-field" key={slot.pokemonId}>Build name for {species}
                    <input type="text" maxLength={20} value={memberNames[slot.pokemonId] ?? slot.name} disabled={!!working}
                      onChange={e => setMemberNames(prev => ({...prev, [slot.pokemonId]:e.target.value}))} />
                  </label>;
              })}
            </div>}
            <p className="muted small">{!preview ? (missing.length ? "Unlock the missing choices before saving this recommendation." : "Ask for an updated recommendation before saving.") :
              target ? `Updates “${target.name}”.` : isTeam ? "Creates a new team." : "Creates a new build."}
              {preview && isTeam && newBuildCount > 0 && ` Also creates ${newBuildCount} new ${newBuildCount === 1 ? "build" : "builds"}.`} Your Pokémon stay unchanged.</p>
            {!!linkedTeams && <p className="muted small">The {linkedTeams} saved {linkedTeams === 1 ? "team that uses" : "teams that use"} this build will use the updated preset.</p>}
            {blocked && <p className="small">{blocked}</p>}
          </section> : screen === "options" ? <section className="planner-options" aria-label="Chat options">
            <div className="planner-row"><strong>{local ? "Apple Intelligence" : "ChatGPT account"}</strong><span className="status-chip">{local ? "On device" : "Connected"}</span></div>
            {local ? personalChatGPT() && <div className="planner-options-actions">
              <button type="button" className="btn secondary" disabled={!!working} onClick={() => connection("connect")}>{working === "account" ? "Connecting…" : "Continue with ChatGPT"}</button>
              <p className="muted small">Connecting starts a new chat. This on-device conversation won’t be sent to ChatGPT.</p>
            </div> : <div className="planner-options-actions">
              <button type="button" className="btn secondary" onClick={() => openInstallPage("https://chatgpt.com/settings/usage")}>Manage usage</button>
              <button type="button" className="btn secondary" disabled={!!working} onClick={() => connection("disconnect")}>Disconnect</button>
              {apple?.available && <button type="button" className="btn secondary" disabled={!!working} onClick={useApple}>Use Apple Intelligence</button>}
            </div>}
            <button type="button" className="btn secondary" onClick={() => startSharingChoice(sharing)}>Pokémon sharing</button>
            {sharing && <button type="button" className="btn secondary" onClick={() => {
              historyFloor.current = turns.length;
              setSelected([]); setSourcePreset(null); setProposal(null); setTarget(null);
              rememberConsent(null);
            }}>Turn off sharing</button>}
            {(turns.length > 0 || input.trim()) && (restart ? <div className="ct-discard" role="group" aria-label="Start a new chat?">
              <p className="small">Start over? Unsaved suggestions and this conversation will be cleared.</p>
              <button type="button" className="btn secondary" onClick={() => setRestart(false)}>Keep chatting</button>
              <button type="button" className="btn primary" onClick={() => {
                reset(); setInput(""); setOptions(false); setRestart(false);
              }}>Start over</button>
            </div> : <button type="button" className="btn secondary" onClick={() => setRestart(true)}>New chat</button>)}
          </section> : connected === null ? <p role="status">Checking Rotom AI…</p> : !provider ?
            <section className="planner-explain planner-provider-setup" aria-label="Choose a provider">
              <h2>How should Rotom answer?</h2>
              <div className="planner-provider-choice">
                <strong>ChatGPT</strong>
                <p className="muted small">Sign in with your own eligible paid ChatGPT subscription.</p>
                <button type="button" className="btn primary" disabled={!!working || !personalChatGPT()} onClick={() => connection("connect")}>{working === "account" ? "Connecting…" : "Continue with ChatGPT"}</button>
              </div>
              <div className="planner-provider-choice">
                <strong>Apple Intelligence</strong>
                <p className="muted small">{apple?.available ? "Runs on this iPhone. No sign-in or ChatGPT subscription needed."
                  : apple?.reason === "disabled" ? "Turn on Apple Intelligence in iPhone Settings to use Rotom without signing in."
                    : apple?.reason === "not_ready" ? "Apple Intelligence is still getting ready. Try again after it finishes downloading."
                      : apple?.reason === "unsupported" ? "Requires a compatible iPhone with iOS 26 or later." : "Apple Intelligence isn’t available right now."}</p>
                <button type="button" className="btn secondary" disabled={!!working || !apple?.available} onClick={useApple}>Use Apple Intelligence</button>
                {!apple?.available && apple?.reason !== "unsupported" && <button type="button" className="btn secondary" disabled={!!working} onClick={refreshApple}>Check again</button>}
              </div>
            </section> : <>
              {!turns.length && !pending && !input.trim() && <div className="planner-welcome">
                <div className="planner-mascot" aria-hidden="true"><Sprite species="Rotom" size={76} /></div>
                {local && <small className="muted">Apple Intelligence · On device</small>}
                <h2>{useRoster ? "Plan with your Pokémon" : !main ? "General chat" : isTeam ? "Plan your team" : `Plan a build for ${main.mon.nickname || main.label}`}</h2>
                <p className="planner-empty muted small">{useRoster ? "Rotom can use the Pokémon you allowed. Choose one to build around." : !main ? "Ask a question, or choose a Pokémon to check its moves and unlocks." :
                  isTeam ? "Find teammates, cover weaknesses, or plan a lineup." : "Try a moveset, matchup, or strategy question."}</p>
                <div className="planner-prompts" aria-label="Example questions">
                  {(main ? isTeam && candidates.length === 1 ? anchorPrompts : prompts[kind] : useRoster ? prompts[kind] : generalPrompts[kind]).map(([label, question]) =>
                    <button type="button" className="btn secondary" disabled={!canSend}
                      key={label} onClick={() => submit(question)}>{label}</button>)}
                </div>
                {local && personalChatGPT() && <button type="button" className="btn ghost" disabled={!!working}
                  onClick={() => connection("connect")}>{working === "account" ? "Connecting…" : "Connect ChatGPT instead"}</button>}
              </div>}
              <div className="planner-log" role="log" aria-label="Chat messages" aria-live="polite">
                {[...turns.flatMap((turn, index) => [
                  <div key={`question-${index}`} className="friend-message planner-bubble mine" aria-label="You"><p>{turn.question}</p></div>,
                  <div key={`reply-${index}`} className="friend-message planner-bubble" data-latest-reply={index === turns.length - 1 ? "" : undefined}><small>{providerName}</small><ReplyText text={turn.message} />
                    {turn.plans.map(plan => {
                      const active = proposal?.idealID === plan.idealID;
                      const name = plan.ideal?.name || plan.data?.name;
                      const eligible = plan.rosterIDs.every(id => player.party.some(mon => mon.id === id));
                      return <div key={plan.idealID} className="planner-recommendation-row" data-review-only={!active || !preview || needsReview || linkedTeams > 0}>
                        <button type="button" className="planner-recommendation" disabled={!!working || !eligible} onClick={() => openPlan(plan)}>
                          <span><small>{!eligible ? "Roster changed" : active && missing.length ? `Recommendation · ${missing.length} to unlock` : active && target ? `Update: ${target.name}` : "Recommendation"}</small><strong>{name}</strong></span>
                          <span>Review <Icon name="chevron" size={15} /></span>
                        </button>
                        {active && preview && !needsReview && !linkedTeams && <button type="button" className="btn primary planner-apply" disabled={!!working || busy}
                          onClick={() => { if (target && (!isTeam || !newBuildCount)) save(); else openPlan(plan); }}
                          aria-label={target ? `Update saved ${isTeam ? "team" : "build"}: ${target.name}` : `Save new ${isTeam ? "team" : "build"}`}>
                          {target ? "Update" : "Save"}
                        </button>}
                      </div>;
                    })}
                    {turn.warning && <p className="muted small">{turn.warning} Nothing was saved.</p>}
                    {turn.warning && index === turns.length - 1 && main && !pending && !input.trim() &&
                      <button type="button" className="btn secondary planner-retry" disabled={!canSend}
                        onClick={() => submit("Revise that recommendation using only moves these Pokémon already know or have learned and only held items I can use. Leave the item empty if necessary.")}>
                        Use what I have
                      </button>}
                    {!!turn.suggestions.length && <ul className="planner-suggestions">{turn.suggestions.map(target =>
                      <li key={target.species}><b>{target.name}</b> <small>Not owned</small>{target.reason && <p>{target.reason}</p>}</li>)}</ul>}
                  </div>,
                ]), pending && <div key={`question-${turns.length}`} className="friend-message planner-bubble mine" aria-label="You"><p>{pending}</p></div>]}
              </div>
              {working === "ask" && <div className="friend-message planner-typing" role="status" aria-label={`${providerName} is thinking`}>
                <span aria-hidden="true" /><span aria-hidden="true" /><span aria-hidden="true" />
              </div>}
              {renderUnlocks()}
              {saved && <p className="planner-saved" role="status">{saved}</p>}
            </>}
          {error && !activeLesson && !activePurchase && <p role="alert" className="planner-error">{error}</p>}
        </div>
        {screen === "picker" ? isTeam && <footer className="planner-compose">
          <button type="button" className="btn primary" disabled={pickerCount < 1} onClick={applyPokemon}>
            { `Use ${pickerCount} Pokémon` }
          </button>
        </footer> : screen === "consent" ? <footer className="planner-compose planner-actions">
          <button type="button" className="btn secondary" onClick={requestClose}>Not now</button>
          <button type="button" className="btn primary" disabled={!canSend} onClick={() => {
            if (!canSend) return;
            const question = confirmQuestion;
            const changed = sharing && (sharing.myPokemon !== draftScope.myPokemon || sharing.suggested !== draftScope.suggested);
            if (changed) { reset(); setSelected([]); setSourcePreset(null); }
            rememberConsent(draftScope);
            setChoosingScope(false); setConfirmQuestion(""); setOptions(false);
            if (question) ask(question, draftScope);
          }}>{confirmQuestion ? local ? "Continue & send" : "Allow & send" : "Continue"}</button>
        </footer> : screen === "review" ? <footer className={`planner-compose${preview ? " planner-actions" : ""}`}>
          <button type="button" className="btn secondary" disabled={!!working} onClick={requestClose}>Keep chatting</button>
          {preview && <button type="button" className="btn primary" disabled={!!blocked || !!working || !!activePurchase || !!activeLesson || busy} onClick={save}>
            {working === "save" ? "Saving…" : needsReview ? target ? "Update usable version" : "Save usable version"
              : target ? (isTeam ? "Update saved team" : "Update saved build") : isTeam ? "Save team & builds" : "Save build"}
          </button>}
        </footer> : screen === "chat" && provider && <form className="planner-compose" data-gesture-lock="" onSubmit={e => { e.preventDefault(); submit(); }}>
          {away && <button type="button" className="btn secondary planner-latest" onClick={jump}>Jump to latest</button>}
          {showContext && <button type="button" className="planner-context" aria-label="Choose Pokémon" aria-describedby={`${id}-roster`} disabled={!!working}
            onClick={choosePokemon}>
            <span className="planner-roster" aria-hidden="true">
              {(isTeam ? candidates.slice(0, 3) : candidates.slice(0, 1)).map(({ id, mon }) =>
                <Sprite key={id} species={mon.species} form={mon.form} gender={mon.gender} size={26} shiny={mon.shiny} />)}
              {!candidates.length && <Icon name="plus" size={19} />}
            </span>
            <span className="planner-context-copy" id={`${id}-roster`}>
              <strong>{!main ? "Choose Pokémon" : candidates.length > 1 ? `${candidates.length} Pokémon` : main.mon.nickname || main.label}</strong>
              {sourcePreset && <small>Saved: {sourcePreset.name}</small>}
            </span>
            {main && <Icon name="chevron" size={12} />}
          </button>}
          <div className="planner-compose-row">
            <textarea id={`${id}-message`} aria-label="Your message" value={input} onChange={e => setInput(e.target.value)} rows={1}
              maxLength={PLANNER_QUESTION_LIMIT} placeholder="Message Rotom AI…" readOnly={!!working} />
            {working === "ask" ? <button key="stop" className="btn secondary" type="button" onClick={stop}>Stop</button>
              : <button key="send" className={`btn planner-send${input.trim() && canSend ? " primary" : ""}`} type="submit" aria-label="Send" disabled={!input.trim() || !canSend}>
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5m-6 6 6-6 6 6" /></svg>
                </button>}
          </div>
        </form>}
      </div>
    </section>, document.querySelector(".app") || document.body,
  );
}
