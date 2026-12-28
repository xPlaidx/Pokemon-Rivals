import { initialKitTraining, needsFullEVBank, validateKitTraining } from "../shared/premium-training.js";
import PremiumTrainingOptions from "./PremiumTrainingOptions";
import { inDaycare } from "../shared/daycare.js";
import { trainedEVs } from "../shared/build-training.js";
import ContextEmpty from "./ContextEmpty";
import { EV_BERRIES, evBerryEffect, evBerryMax } from "../shared/ev-berries.js";
import NewItemBadge from "./NewItemBadge";
import { markItemSeen, useItemNewness } from "./item-newness";
import { BAG_SORTS, bagOpeningCategory, readBagPreferences, writeBagPreferences } from "./bag-preferences";
import { recentBagRank } from "./bag-recent";
import "./compact-item-list.css";
import { ItemGroupHeading, useItemGroups } from "./ItemGroups";
import { compareItemTypes } from "../shared/item-types.js";
import "./bag-menu-preview.css";
import ItemRecipientCollection from "./ItemRecipientCollection";
import BagRestock from "./BagRestock";
import { WalletPills } from "./PokeMart";

import { itemUsable } from "../shared/region-content.js";
import { readFavorites, onFavoritesChange, favoriteRank, toggleFavorite } from "./bag-favorites";
import { catalog, speciesData } from "../shared/game-data.js";
import MoveCardContent from "./MoveCardContent";
import { evolutionFor } from "../shared/pokemon-growth.js";

import { itemInfo, useItemActions } from "./ItemInfo";
import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { ITEMS, idleReserved, vitaminCapacity, vitaminMax, vitaminRoom } from "../shared/items.js";
import { canLearnTM, martLock, ownedCount, restockStock, sellable } from "../shared/mart.js";
import { HEAL_ITEMS, heldByNurse } from "../shared/condition.js";
import { Sprite, Icon } from "./art";
import { BackButton, SwipePage, AppSelect } from "./ui";
import { ItemIcon } from "./item-art";
import { sound } from "./polish";
import { holdTip } from "./Tips";
import { haptic, hapticLevel } from "./haptics";
// Only HMs use the Bag teaching shortcut. TM unlocks are available in the move picker.
const teaches = (id) => ITEMS[id]?.kind === "hm";
const kindMatches = (kind, filter) =>
  kind === FILTER_KIND[filter] || (filter === "TMs" && kind === "hm");
// Filter labels and the item kind each one shows.
const FILTER_KIND = {
  Battle: "battle",
  Held: "held",
  Growth: "growth",
  Healing: "healing",
  Charm: "charm",
  Vitamins: "vitamin",
  TMs: "tm",
};
import { NATURE_NAMES, natureEffect } from "../shared/natures.js";
import { HoldButton, QuantityValue } from "./quantity";
const STAT_NAMES = { hp: "HP", atk: "Attack", def: "Defense", spa: "Sp. Attack", spd: "Sp. Defense", spe: "Speed" };
const STAT_IDS = Object.keys(STAT_NAMES);
export default function ItemsBag({
  vitaminBatch = false,
  player: p,
  menuPreview: preview = false,
  busy,
  blocked,
  onBlocked,
  back,
  onEquip,
  onCandy,
  onHeal,
  onRecall,
  onGive,
  onTeach,
  onShop,
  onShopItem,
  onShopSearch,
  onRestock,
  checkRestock,
  online,
  navigation,
  recipient,
  teamOnly = false,
  initialCategory = "All",
  initialAction = null,
  recentRanks = {},
  backLabel = "Back to Home",
}) {
  const [restockOpen, setRestockOpen] = useState(false);
  const restockId = useId();
  const [expanded, setExpanded] = useState(null);
  const [pinNotice, setPinNotice] = useState("");
  // Opened from the battle/explore screen, only the active team can be picked; otherwise any Pokémon you own.
  const recipients = p.party.filter((c) => (!teamOnly || (p.teamIds || []).includes(c.id)));
  const { isNewItem, itemsRef } = useItemNewness(p);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const searchField = useRef(null);
  const [choosing, setChoosing] = useState(false);
  const [evStat, setEVStat] = useState("");
  const [kitDraft, setKitDraft] = useState(null);
  const [healMove, setHealMove] = useState("");
  const [quickHealTarget, setQuickHealTarget] = useState(null);
  const applyingQuickHeal = useRef(false);
  const [forget, setForget] = useState("");
  const [filter, setFilter] = useState(() =>
      bagOpeningCategory(initialCategory, readBagPreferences(p).category, !!recipient),
    ),
    [sort, setSortState] = useState(() => readBagPreferences(p).sort),
    [action, setAction] = useState(() => recipient && !blocked && p.items?.[initialAction] > 0
      && ITEMS[initialAction]?.kind === "growth" && itemUsable(p, initialAction) ? initialAction : null),
    [quantity, setQuantity] = useState(1),
    [target, setTarget] = useState(recipient?.id || p.party[0]?.id || "");
  const directAction = !!initialAction && action === initialAction;
  const pickerOpen = preview && !!action && choosing;
  // The battle-preparation Bag is used during Gym/League runs between fights.
  // The ordinary Bag keeps its existing confirmation and quantity workflow.
  const quickHeal = !recipient && !!HEAL_ITEMS[action] && !HEAL_ITEMS[action]?.party &&
    (teamOnly || !!p.gymRun?.active || !!p.leagueRun?.active);
  const pickerScroll = useRef(null);
  const openRecipientPicker = () => {
    if (preview) pickerScroll.current = window.scrollY;
    setChoosing(true);
  };
  const backFromPicker = () => {
    if (busy || applyingQuickHeal.current) return;
    if (quickHealTarget) { setQuickHealTarget(null); return; }
    setChoosing(false);
    if (!target) setAction(null);
  };
  useLayoutEffect(() => {
    if (pickerOpen) window.scrollTo(0, 0);
    else if (pickerScroll.current != null) {
      window.scrollTo(0, pickerScroll.current);
      pickerScroll.current = null;
    }
  }, [pickerOpen]);
  const [favorites, setFavorites] = useState(() => readFavorites(p));
  useEffect(() => {
    setFavorites(readFavorites(p));
    return onFavoritesChange(() => setFavorites(readFavorites(p)));
  }, [p.trainerId, p.name]);
  const setSort = (value) => {
    setSortState(value);
    writeBagPreferences(p, { sort: value });
  };
  // One list: catch balls plus every bag item that matches the filter, ordered
  // by kind (balls, battle, held, growth, charm) or alphabetically.
  const rows = [
    ...(filter === "All" || filter === "New" || filter === "Battle"
      ? [
          ["basic", "Poké Ball", p.balls, "poke_ball"],
          ["great", "Great Ball", p.great, "great_ball"],
          ["ultra", "Ultra Ball", p.ultra, "ultra_ball"],
          ["master", "Master Ball", p.master, "master_ball"],
        ]
          .filter(([, , n]) => n > 0)
          .map(([id, name, n, file]) => ({
            ball: true,
            id,
            name,
            n,
            file,
            kind: "ball",
          }))
      : []),
    ...Object.entries(ITEMS)
      .filter(
        ([id, i]) =>
          (filter === "All" || filter === "New" || kindMatches(i.kind, filter)) &&
          (p.items?.[id] || 0) > 0 && !heldByNurse(id), // owned items always show, even Johto ones picked up early (they stay locked until Johto opens)
      )
      .map(([id, i]) => ({ id, name: i.name, kind: i.kind, item: i })),
  ]
    .filter((r) => (filter !== "New" || isNewItem(r.id)) && r.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()))
    .map((r) => ({
      ...r,
      top: Number.isFinite(favoriteRank(favorites, r.id)),
    }))
    .sort(
      (a, b) =>
        // Pins lead in their saved order, whatever the sort.
        Number(b.top) - Number(a.top) ||
        (a.top ? favoriteRank(favorites, a.id) - favoriteRank(favorites, b.id) : 0) ||
        (sort === "recent"
          ? recentBagRank(recentRanks, b.id) - recentBagRank(recentRanks, a.id) || a.name.localeCompare(b.name)
          : sort === "name" ? a.name.localeCompare(b.name)
            : compareItemTypes(a.id, b.id)),
    );
  const groupByType = filter === "All" && sort === "type";
  const { listed: sections, revealType, toggleAll } = useItemGroups(rows, {
    player: p, list: "bag", byType: groupByType, special: row => row.top,
    specialTitle: "Favorites", specialCollapsible: true, search,
  });
  const eligible = (c, item) =>
    !c ? false : HEAL_ITEMS[item]?.ppUp
      ? (c.moves || []).some((m) => (c.ppUps?.[m.id] || 0) < 3)
      : HEAL_ITEMS[item]
        ? (() => {
            const k = c.condition,
              rule = HEAL_ITEMS[item];
            if (!k || p.simulated) return false;
            if (rule.cure && !rule.hp)
              return rule.cure === true
                ? !!k.status
                : k.status === rule.cure ||
                    (rule.cure === "psn" && k.status === "tox");
            if (rule.hp && rule.cure && k.status) return k.hp > 0;
            if (rule.revive) return k.hp <= 0;
            if (k.hp <= 0) return false;
            if (rule.hp) return k.hp < k.maxhp;
            return Object.keys(k.pp).some((id) => k.pp[id] < k.ppMax[id]);
          })()
        : !idleReserved(p, c.id) &&
          (item === "abilitypill"
            ? new Set(speciesData(c.species, c.form)?.abilities || []).size === 2
            : EV_BERRIES[item]
            ? evBerryEffect(c, item)?.effective
            : item === "naturemint"
            ? true
            : item === "mastertrainingcandy"
            ? !inDaycare(p,c.id) && needsFullEVBank(c)
            : item === "competitivetrainingkit"
            ? !inDaycare(p,c.id)
            : item === "rustybottlecap"
            ? !inDaycare(p, c.id) && STAT_IDS.some((id) => (c.ivs?.[id] ?? 31) > 0)
            : item === "bottlecap" || item === "goldbottlecap"
            ? STAT_IDS.some((id) => (c.ivs?.[id] ?? 31) < 31)
            : item === "beautytreat"
            ? c.species === "Feebas" && (c.beauty || 0) < 255
            : item === "rarecandy"
              ? c.level < 100
              : ITEMS[item]?.kind === "vitamin"
                ? vitaminRoom(c, item) > 0
                : teaches(item)
                  ? canLearnTM(c.species, item, c.form) &&
                    !(c.moves || []).some((m) => m.id === ITEMS[item].move)
                  : !!evolutionFor(c, item, p));
  const targetMon = p.party.find((c) => c.id === target);
  const kit = action === "competitivetrainingkit" && targetMon ? (kitDraft || initialKitTraining(targetMon)) : null;
  let kitProblem = "";
  if(kit) { try { validateKitTraining(targetMon,kit); } catch(e) { kitProblem=e.message; } }

  const needsForget = teaches(action) && (targetMon?.moves?.length || 0) >= 4;
  const validForget = needsForget && targetMon.moves.some((move) => move.id === forget);
  const candyMax = targetMon ? Math.max(0, Math.min(p.items?.rarecandy || 0, 100 - targetMon.level)) : 0,
    berryMax = targetMon && EV_BERRIES[action] ? evBerryMax(targetMon, action, p.items?.[action] || 0) : 0,
    vitamin = ITEMS[action]?.kind === "vitamin" ? ITEMS[action] : null,
    vitaminLimit = vitaminBatch && vitamin && targetMon ? vitaminMax(targetMon, action, p.items?.[action] || 0) : 0,
    stepMax = action === "rarecandy" ? candyMax : vitamin ? vitaminLimit : berryMax,
    selectedQuantity = Math.max(1, Math.min(quantity, stepMax)),
    vitaminGain = vitamin && targetMon ? Math.min(vitaminCapacity(targetMon, action), selectedQuantity * 10) : 0,
    stepName = action === "rarecandy" ? "Rare Candy" : ITEMS[action]?.name || "berry",
    berryPreview = targetMon && EV_BERRIES[action] ? evBerryEffect(targetMon, action, selectedQuantity) : null;
  // What the item popup's button does for a Bag item (Use, Give or Teach), or null when it has none.
  const canAct = (id) => {
    const i = ITEMS[id];
    return (
      !!i && i.kind !== "charm" && i.kind !== "tm" && !heldByNurse(id) && (i.kind !== "battle" || !!HEAL_ITEMS[id])
    );
  };
  const startAction = (id) => {
    const i = ITEMS[id];
    sound("itempick");
    if (blocked) {
      onBlocked?.();
      return;
    }
    if (i.kind === "held" && !preview) {
      if (recipient) onEquip(recipient.id, id);
      else onGive(id);
      return;
    }
    if (id === "escaperope") { onRecall?.(); return; }
    // Whole-party items (Center Voucher, Sacred Ash) need no target.
    if (HEAL_ITEMS[id]?.party) {
      onHeal?.(undefined, id);
      return;
    }
    if (preview) setExpanded(id);
    setEVStat("");
    setKitDraft(null);
    setHealMove("");
    setQuickHealTarget(null);
    setForget("");
    setQuantity(1);
    setAction(id);
    if (recipient) setChoosing(false);
    else openRecipientPicker();
    setTarget(recipient?.id || (!preview && recipients.find((c) => eligible(c, id))?.id) || "");
  };
  useItemActions((id) =>
    canAct(id)
      ? {
          label:
            ITEMS[id].kind === "held" ? "Give" : teaches(id) ? "Teach" : "Use",
          disabled: busy || !itemUsable(p, id) || !(p.items?.[id] > 0) || (id === "escaperope" && !p.idleExpedition),
          run: () => startAction(id),
        }
      : null,
  );
  const previewEligible = (mon) => !!mon && !idleReserved(p, mon.id) &&
    (ITEMS[action]?.kind === "held" ? mon.heldItem !== action : eligible(mon, action));
  const applyQuickHeal = async (id, move) => {
    const mon = p.party.find(c => c.id === id);
    if (busy || applyingQuickHeal.current || !quickHeal || !p.items?.[action] ||
        !previewEligible(mon) || ((teamOnly || p.gymRun?.active || p.leagueRun?.active) && !p.teamIds.includes(id))) return;
    if (blocked) { onBlocked?.(); return; }
    applyingQuickHeal.current = true;
    try {
      const result = await onHeal(id, action, move);
      if (result?.ok !== false) {
        setChoosing(false);
        setQuickHealTarget(null);
        setAction(null);
      }
    } finally { applyingQuickHeal.current = false; }
  };
  const selectRecipient = (id) => {
    if (quickHeal) {
      if (HEAL_ITEMS[action]?.one) setQuickHealTarget(id);
      else void applyQuickHeal(id);
      return;
    }
    setTarget(id); setForget(""); setQuantity(1);
    setEVStat(""); setKitDraft(null); setHealMove(""); setChoosing(false);
  };
  const quickHealNote = c => {
    if (!quickHeal || !c.condition || !previewEligible(c)) return null;
    const { hp, maxhp } = c.condition;
    const rule = HEAL_ITEMS[action];
    const after = rule.revive ? Math.max(1, Math.ceil(maxhp * rule.revive)) : rule.hp ? Math.min(maxhp, hp + rule.hp) : hp;
    return after !== hp ? `HP: ${hp} → ${after}` : null;
  };
  const quickMon = quickHealTarget ? p.party.find(c => c.id === quickHealTarget) : null;
  const quickMoveChoices = quickHeal && quickMon ? (
    <section className="quick-heal-moves" aria-label="Choose a move">
      <p>Choose a move for <strong>{quickMon.nickname || quickMon.species}</strong>.</p>
      {(quickMon.moves || []).map(m => {
        const current = quickMon.condition?.pp?.[m.id] ?? m.pp;
        const max = quickMon.condition?.ppMax?.[m.id] ?? m.pp;
        const available = HEAL_ITEMS[action].ppUp ? (quickMon.ppUps?.[m.id] || 0) < 3 : current < max;
        return <button key={m.id} type="button" className="btn secondary" disabled={busy || !available}
          onClick={() => applyQuickHeal(quickMon.id, m.id)}>
          <strong>{m.name}</strong><small>PP {current}/{max}</small>
        </button>;
      })}
    </section>
  ) : null;
  const hp = targetMon?.condition;
  const heal = HEAL_ITEMS[action];
  const nextHP = hp && (heal?.revive ? Math.max(1, Math.ceil(hp.maxhp * heal.revive))
    : heal?.hp && Math.min(hp.maxhp, hp.hp + heal.hp));
  const showQuantity = action === "rarecandy" ? candyMax > 0 : stepMax > 1;
  const quantityControl = showQuantity && (
    <div className="quantity-stepper" role="group" aria-label={`${stepName} quantity`}>
      <HoldButton value={selectedQuantity} className="icon-button" aria-label={`Decrease ${stepName} quantity`}
        disabled={busy || selectedQuantity <= 1} onStep={() => setQuantity(selectedQuantity - 1)}>−</HoldButton>
      <QuantityValue label={`${stepName} quantity`} prefix="×" value={selectedQuantity} max={stepMax}
        disabled={busy} onChange={setQuantity} />
      <HoldButton value={selectedQuantity} className="icon-button" aria-label={`Increase ${stepName} quantity`}
        disabled={busy || selectedQuantity >= stepMax} onStep={() => setQuantity(selectedQuantity + 1)}>+</HoldButton>
    </div>
  );
  const maxQuantity = showQuantity && action !== "rarecandy" && (
    <button type="button" className="btn secondary" disabled={busy || selectedQuantity >= stepMax}
      onClick={() => setQuantity(stepMax)}>Max</button>
  );
  // The expanded item already shows item.text; reserve the inline confirmation for new information.
  const actionNote = (() => {
    if (!action) return "";
    const item = ITEMS[action];
    const description = preview && !directAction ? "" : item.text + " ";
    if (heal) return description + "HP and PP then recover on their own over 30 minutes.";
    if (item.kind === "held") return "One held item per Pokémon. Replacing it returns the previous item to your bag. Items taken into idle stay reserved until settlement.";
    if (action === "rarecandy") return (preview && !directAction ? "" : "Each Rare Candy raises the selected Pokémon by one level, up to Lv. 100. ") + "Regional battle caps still apply.";
    if (action === "beautytreat") return description + `Beauty: ${targetMon?.beauty || 0}/255.`;
    if (item.kind === "vitamin") return description + "Pokémon that can't gain more of these EVs are grayed out.";
    if (teaches(action)) return description + "Pokémon that can't learn it are grayed out.";
    if (preview && !directAction) return "";
    return EV_BERRIES[action] || ["bottlecap", "goldbottlecap", "rustybottlecap", "naturemint", "abilitypill", "mastertrainingcandy", "competitivetrainingkit"].includes(action)
      ? item.text
      : "Uses one item to evolve the selected Pokémon.";
  })();
  const inlineQuantity = preview && !directAction && showQuantity;
  const fullPanel = action ? (
    <div className="inventory-action">
      {targetMon && <div className={`bag-selected-recipient${inlineQuantity ? " has-inline-quantity" : ""}`}>
        <Sprite species={targetMon.species} form={targetMon.form} gender={targetMon.gender} shiny={targetMon.shiny} size={48} />
        <span>
          {!inlineQuantity && <small>Pokémon</small>}
          <strong>{targetMon.nickname || targetMon.species}</strong>
          {action === "rarecandy" && candyMax > 0
            ? <small className="rare-candy-level-preview" aria-live="polite">Lv. {targetMon.level} <span className="rare-candy-next-level">→ Lv. {Math.min(100, targetMon.level + selectedQuantity)}</span></small>
            : <small>Lv. {targetMon.level}</small>}
        </span>
        {inlineQuantity && <div className="bag-recipient-quantity">
          <small aria-hidden="true">Quantity</small>
          {quantityControl}
          {maxQuantity}
        </div>}
        {!recipient && <button type="button" className="btn secondary" onClick={openRecipientPicker}>Change Pokémon</button>}
      </div>}
      {preview && Number.isFinite(nextHP) && <p className="small">HP: {hp.hp} → {nextHP} / {hp.maxhp}</p>}
      {vitamin && targetMon && <p className="ev-berry-preview">
        <strong>{STAT_NAMES[vitamin.stat]}: {trainedEVs(targetMon)[vitamin.stat]} → {trainedEVs(targetMon)[vitamin.stat] + vitaminGain} EVs (+{vitaminGain})</strong><br />
        Train up to 252 per stat. A battle spread uses at most 510 EVs.
      </p>}
      {berryPreview && <p className="ev-berry-preview"><strong>{berryPreview.label}: {berryPreview.gain > 0 ? `${berryPreview.before} → ${berryPreview.after} EVs (+${berryPreview.gain})` : "EV limit reached"}</strong><br />Friendship increases if it is not already full.</p>}
      {action === "naturemint" && <AppSelect label="New Nature" value={evStat} onChange={e => setEVStat(e.target.value)}>
        <option value="" disabled>Choose a Nature</option>
        {[...NATURE_NAMES].sort().map((n) => { const { plus, minus } = natureEffect(n); return <option key={n} value={n} disabled={(targetMon?.nature || "Serious") === n}>{n} · {plus ? `+${STAT_NAMES[plus]} −${STAT_NAMES[minus]}` : "neutral"}</option>; })}
      </AppSelect>}
      {action === "mastertrainingcandy" && targetMon && <p className="ev-berry-preview"><strong>{Object.values(trainedEVs(targetMon)).reduce((a,b)=>a+b,0)}/1512 → 1512 earned EVs</strong><br />Your current EV spread and saved builds stay unchanged. Allocate up to 510 after training.</p>}
      {kit && <><PremiumTrainingOptions pokemon={targetMon} value={kit} onChange={setKitDraft} busy={busy}/>{kitProblem&&<p role="status" className="muted small">{kitProblem}</p>}</>}
      {action === "rustybottlecap" && <>
        <AppSelect label="Stat to set to 0 IV" value={evStat} onChange={e => setEVStat(e.target.value)}>
          <option value="" disabled>Choose a stat</option>
          {Object.entries(STAT_NAMES).map(([id, name]) => <option key={id} value={id} disabled={(targetMon?.ivs?.[id] ?? 31) === 0}>{name} · IV {targetMon?.ivs?.[id] ?? 31} → 0</option>)}
        </AppSelect>
        {evStat && targetMon && <p className="ev-berry-preview"><strong>{STAT_NAMES[evStat]} IV: {targetMon.ivs?.[evStat] ?? 31} → 0</strong><br />This applies to this Pokémon in every saved build. A Silver Bottle Cap can restore the IV to 31.</p>}
      </>}
      {action === "bottlecap" && <AppSelect label="Stat to hyper train" value={evStat} onChange={e => setEVStat(e.target.value)}>
        <option value="" disabled>Choose a stat</option>
        {Object.entries(STAT_NAMES).map(([id, name]) => <option key={id} value={id} disabled={(targetMon?.ivs?.[id] ?? 31) >= 31}>{name} · IV {targetMon?.ivs?.[id] ?? 31}</option>)}
      </AppSelect>}
      {HEAL_ITEMS[action]?.one && (
        <AppSelect
          label="Move"
          value={healMove}
          onChange={(e) => setHealMove(e.target.value)}
        >
          <option value="" disabled>
            Choose a move
          </option>
          {(p.party.find((c) => c.id === target)?.moves || []).map((m) => {
            const k = p.party.find((c) => c.id === target)?.condition;
            return (
              <option key={m.id} value={m.id}>
                {m.name} · {k?.pp?.[m.id] ?? m.pp}/{k?.ppMax?.[m.id] ?? m.pp} PP
              </option>
            );
          })}
        </AppSelect>
      )}
      {teaches(action) && catalog.moves[ITEMS[action].move] && (
        <section className="tm-teach-move" aria-label="Move to learn">
          <strong className="tm-move-heading">Move to learn</strong>
          <div className="move-card-surface tm-teach-preview"><MoveCardContent move={catalog.moves[ITEMS[action].move]} /></div>
        </section>
      )}
      {needsForget && (
        <section className="tm-forget-section">
          <strong className="tm-move-heading" id="tm-forget-label">Choose a move to forget</strong>
          <div className="learned-moves move-pick tm-forget-list" role="radiogroup" aria-labelledby="tm-forget-label">
            {targetMon.moves.map((m) => (
              <button type="button" key={m.id} className="move-option move-card-surface" role="radio" aria-checked={forget === m.id} data-chosen={forget === m.id} data-tone="forget" onClick={() => setForget(forget === m.id ? "" : m.id)}>
                <MoveCardContent move={m} />
              </button>
            ))}
          </div>
        </section>
      )}
      {(!preview || directAction) && quantityControl && <div className="item-quantity-row">
        <strong>Quantity</strong>
        {quantityControl}
        {maxQuantity}
      </div>}
      {actionNote && <p>{actionNote}</p>}
      <div className="button-row">
        <button className="btn secondary" onClick={() => directAction ? back?.() : setAction(null)}>
          Cancel
        </button>
        <button
          className="btn primary"
          disabled={
            busy ||
            !target ||
            !(preview ? previewEligible(targetMon) : eligible(targetMon, action)) ||
            !p.items?.[action] ||
            (action === "rarecandy" && candyMax < 1) ||
            (action === "naturemint" && (!evStat || (targetMon?.nature || "Serious") === evStat)) ||
            (action === "bottlecap" && (!evStat || (targetMon?.ivs?.[evStat] ?? 31) >= 31)) ||
            (action === "rustybottlecap" && (!evStat || (targetMon?.ivs?.[evStat] ?? 31) === 0)) ||
            (action === "competitivetrainingkit" && (!kit || !!kitProblem)) ||
            (HEAL_ITEMS[action]?.one && !healMove) ||
            (needsForget && !validForget)
          }
          onClick={async () => {
            if (blocked) {
              setAction(null);
              onBlocked?.();
              return;
            }
            let result;
            if (HEAL_ITEMS[action]) result = await onHeal(target, action, healMove);
            else if (teaches(action))
              result = await onTeach(target, action, needsForget ? forget : null);
            else if (ITEMS[action].kind === "held")
              result = await onEquip(target, action);
            else
              result = await onCandy(
                target,
                action,
                action === "rarecandy" || EV_BERRIES[action] || vitamin ? selectedQuantity : 1,
                action === "competitivetrainingkit" ? kit : action === "bottlecap" || action === "rustybottlecap" || action === "naturemint" ? evStat : undefined,
              );
            if (directAction && result?.ok !== false) { setAction(null); back?.(); }
            else if (!preview || result?.ok !== false) setAction(null);
          }}
        >
          {HEAL_ITEMS[action]
            ? `Use ${ITEMS[action].name}`
            : ITEMS[action].kind === "held"
              ? "Give item"
              : action === "rarecandy"
                ? `Use ${selectedQuantity} Rare ${selectedQuantity === 1 ? "Candy" : "Candies"}`
                : teaches(action)
                  ? `Teach ${ITEMS[action].name.replace(/^[TH]M\d+ /, "")}`
                  : EV_BERRIES[action]
                    ? `Use ${Math.min(quantity, Math.max(1, stepMax))} ${ITEMS[action].name.replace(/ Berry$/, " Berr")}${Math.min(quantity, Math.max(1, stepMax)) > 1 ? "ies" : "y"}`
                    : `Use ${vitamin ? selectedQuantity : 1} ${ITEMS[action].name}`}
        </button>
      </div>
    </div>
  ) : null;
  // Out of the item: close the picker.
  useEffect(() => {
    if (action && ITEMS[action] && !p.items?.[action]) setAction(null);
  }, [p.items?.[action]]);
  if (!preview && action && choosing) return <ItemRecipientCollection
    player={p} item={action} busy={busy} blocked={blocked} onBlocked={onBlocked}
    use teamOnly={teamOnly || quickHeal} eligible={c => eligible(c, action)}
    back={quickHealTarget ? () => setQuickHealTarget(null) : () => setAction(null)}
    detail={quickMoveChoices} immediate={quickHeal} targetNote={quickHealNote}
    onGive={quickHeal ? selectRecipient : id => { setTarget(id); setForget(""); setQuantity(1); setChoosing(false); window.scrollTo(0, 0); }}
  />;
  const closeConfirm = () => directAction ? back?.() : recipient ? setAction(null) : setChoosing(true);
  if ((!preview || directAction) && action) return <div className="modal-backdrop item-confirm-backdrop" onClick={(e) => { if (e.target === e.currentTarget && !busy) closeConfirm(); }}>
    <section className="panel modal item-confirm-popup" role="dialog" aria-modal="true" aria-label={`Use ${ITEMS[action].name}`}>
      <header className="item-confirm-heading"><h2><ItemIcon fitted id={action} size={28} /> {ITEMS[action].name}</h2><button type="button" className="icon-button" aria-label="Close item confirmation" onClick={closeConfirm}><Icon name="close" /></button></header>
      {fullPanel}
    </section>
  </div>;
  const filterControls = (
    <>
      <AppSelect
        label="Sort by"
        hideLabel
        value={sort}
        onChange={(e) => setSort(e.target.value)}
      >
        {BAG_SORTS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </AppSelect>
      <AppSelect
        label="Show"
        hideLabel
        value={filter}
        onChange={(e) => {
          sound("tick");
          setFilter(e.target.value);
          writeBagPreferences(p, { category: e.target.value });
          setAction(null);
        }}
      >
        {[
          "All",
          "New",
          "Battle",
          "Held",
          "Growth",
          ...["Healing", "Vitamins", "TMs"].filter((f) =>
            filter === f || Object.entries(ITEMS).some(
              ([id, i]) => kindMatches(i.kind, f) && (p.items?.[id] || 0) > 0 && !heldByNurse(id),
            ),
          ),
          ...(filter === "Charm" || (p.items?.shinycharm || 0) > 0 ? ["Charm"] : []),
        ].map((category) => (
          <option key={category} value={category}>
            {category === "All" ? "All Items" : category}
          </option>
        ))}
      </AppSelect>
    </>
  );
  const clearSearch = () => {
    setSearch("");
    searchField.current?.focus({ preventScroll: true });
  };
  const showAll = () => {
    setFilter("All");
    writeBagPreferences(p, { category: "All" });
  };
  const searchInput = (
    <input ref={searchField} className={preview ? "items-search-input" : "bag-search-input"} type="search" enterKeyHint="search" aria-label="Search Bag items" placeholder="Search items" value={search} onChange={(e) => setSearch(e.target.value)} autoFocus />
  );
  const searchToggle = (
    <button type="button" className={`btn secondary ${preview ? "items-search-toggle" : "bag-search-toggle"}`} aria-label={searchOpen ? "Close item search" : "Search items"} aria-expanded={searchOpen} onClick={() => { setSearchOpen(!searchOpen); if (searchOpen) setSearch(""); }}><Icon name={searchOpen ? "back" : "search"} size={20} /></button>
  );
  return (
    <SwipePage
      back={pickerOpen ? backFromPicker : action ? () => setAction(null) : back}
      gestureKey={preview ? (pickerOpen ? "bag-recipient" : "bag-items") : action}
      depth={preview ? (pickerOpen ? 1 : 0) : undefined}
      internalBack={pickerOpen}
      data-gesture-lock={pickerOpen && busy ? "" : undefined}
      className={`items-bag${preview ? " bag-menu-preview" : ""}`}
    >
      {pickerOpen ? (
        <ItemRecipientCollection key={action} embedded
          player={p} item={action} busy={busy} blocked={blocked} onBlocked={onBlocked}
          use={ITEMS[action].kind !== "held"} teach={teaches(action)} teamOnly={teamOnly || quickHeal} eligible={previewEligible}
          detail={quickMoveChoices} immediate={quickHeal} targetNote={quickHealNote}
          back={backFromPicker} onGive={selectRecipient}
        />
      ) : <>
      <div className="items-sticky">
      <header className="subpage-heading wallet-heading">
        {(action || back) && <BackButton
          label={
            action ? "Back to Bag" : recipient ? "Back to Pokémon" : backLabel
          }
          onClick={action ? () => setAction(null) : back}
        />}
        <h1 className="page-title">
          <Icon name="bag" size={26} />
          Items
        </h1>
        <WalletPills player={p} />
        {onShop && !navigation && (
          <button
            type="button"
            className="btn secondary bag-shop"
            onClick={onShop}
          >
            <span className="money-glyph" aria-hidden="true">
              ₽
            </span>{" "}
            Shop
          </button>
        )}
      </header>
      {navigation?.(toggleAll)}
      </div>
      {recipient && (
        <section className="panel bag-recipient">
          <Sprite
            species={recipient.species} form={recipient.form} gender={recipient.gender}
            shiny={recipient.shiny}
            size={56}
          />
          <div>
            <strong>{recipient.species}</strong>
            <small>
              Holding {ITEMS[recipient.heldItem]?.name || "nothing"}
            </small>
          </div>
          {recipient.heldItem && (
            <button
              className="btn secondary"
              disabled={busy || idleReserved(p, recipient.id)}
              onClick={() =>
                blocked ? onBlocked?.() : onEquip(recipient.id, null)
              }
            >
              Remove
            </button>
          )}
        </section>
      )}
      {preview ? (
        <div className="items-toolbar bag-items-toolbar">
          <div className="items-toolbar-content" data-search-open={searchOpen}>
            <div className="items-browse-controls bag-browse-controls" inert={searchOpen}>{filterControls}</div>
            <div className="items-search-panel" inert={!searchOpen}>{searchOpen && searchInput}</div>
          </div>
          {searchToggle}
        </div>
      ) : (
        <div className={`bag-filters${searchOpen ? " is-searching" : ""}`}>
          {searchOpen ? searchInput : filterControls}
          {searchToggle}
        </div>
      )}
      {onRestock && !recipient && !teamOnly && (
        <section className="panel bag-restock-entry" aria-label="Restock favorites">
          <button type="button" className="mart-special-header" aria-label="Restock favorites"
            aria-expanded={restockOpen} aria-controls={restockId} data-press-style="content"
            onClick={() => { if (blocked && !restockOpen) return onBlocked?.(); sound("tick"); setRestockOpen(v => !v); }}>
            <Icon name="star" size={23} aria-hidden="true" className="restock-entry-star" />
            <strong>Restock favorites</strong>
            <span className="mart-special-count">{favorites.filter(id => restockStock(p, id)).length} favorites</span>
            <span className="mart-special-caret" aria-hidden="true"><Icon name="chevron" size={16} /></span>
          </button>
          <div id={restockId} hidden={!restockOpen}>
            {restockOpen && <BagRestock player={p} favorites={favorites} busy={busy} blocked={blocked}
              close={() => setRestockOpen(false)} buy={onRestock} check={checkRestock} />}
          </div>
        </section>
      )}
      <div className={preview && rows.length ? "inventory-list compact-item-list item-group-list" : "inventory-list item-group-list legacy-item-groups"} ref={itemsRef}>
        {rows.length === 0 && (() => {
          const term = search.trim();
          const canSearchMart = onShopSearch && !teamOnly && !recipient && !blocked;
          return <ContextEmpty
            title={term ? (filter === "All" ? `No ${term} in your Bag` : `No matches for “${term}” in this view`) : filter === "All" ? "Your Bag is empty" : filter === "New" ? "No new items" : "No items in this category"}
            hint={term ? (canSearchMart ? "Try another search or check Pokémart." : "Try a different item name.") : filter === "All" ? "Items you buy or earn appear here." : "Show all items to see what’s in your Bag."}
            actions={term || filter !== "All" || canSearchMart ? <>
              {canSearchMart && <button type="button" className="btn primary" onClick={() => onShopSearch(term)}>{term ? "Search Pokémart" : "Open Pokémart"}</button>}
              {term && <button type="button" className="btn secondary" onClick={clearSearch}>Clear search</button>}
              {filter !== "All" && <button type="button" className="btn secondary" onClick={showAll}>Show all items</button>}
            </> : null}
          />;
        })()}
        {sections.map(({ row, header, rowProps }) => {
          const heading = header && <ItemGroupHeading {...header} />;
          if (preview) {
            const { id } = row;
            const opened = expanded === id;
            const pin = () => {
              const pinned = toggleFavorite(p, id);
              if (!pinned) revealType(row);
              setPinNotice(`${row.name} ${pinned ? "pinned" : "unpinned"}`);
              // A distinct confirmation at the hold threshold, not just the pointer-down tap.
              haptic(hapticLevel() === "strong" ? "strong" : "medium");
            };
            const hold = holdTip(pin, 650);
            const working = opened && action === id;
            const shopAvailable = opened && row.kind !== "tm" && onShopItem && (
              (sellable(id) && ownedCount(p, id) > 0) ||
              (!martLock(p, id) && p.itemUnlocks?.[id] !== false)
            );
            const title = ITEMS[id]?.kind === "held" ? "Give" : teaches(id) ? "Teach" : "Use";
            const needsPicker = !recipient && id !== "escaperope" && !HEAL_ITEMS[id]?.party;
            const unavailable = busy || !itemUsable(p, id) || !(p.items?.[id] > 0) || (id === "escaperope" && !p.idleExpedition);
            return (
              <React.Fragment key={id}>
              {heading}
              <section key={id} className="compact-item-entry" {...rowProps}
                data-item-id={id} data-expanded={opened} data-bag-group={row.top ? "pinned" : "items"}>
                <button type="button" className="compact-item-summary bag-preview-row" data-press-style="content" aria-expanded={opened}
                  aria-describedby="bag-pin-hint" aria-keyshortcuts="Shift+P"
                  {...hold}
                  onPointerDown={(event) => {
                    // Avoid shifting the row out from under the tap when the keyboard closes.
                    if (document.activeElement === searchField.current) event.preventDefault();
                    if (event.button === 0 && event.isPrimary) hold.onPointerDown(event);
                  }}
                  onContextMenu={(event) => event.preventDefault()}
                  onKeyDown={(event) => {
                    if (!event.repeat && event.shiftKey && !event.metaKey && !event.ctrlKey && !event.altKey &&
                        event.key.toLowerCase() === "p") {
                      event.preventDefault();
                      pin();
                    }
                  }}
                  onClick={() => {
                    searchField.current?.blur();
                    markItemSeen(p, id);
                    setExpanded(opened ? null : id);
                    setAction(null);
                  }}>
                  <span className="compact-item-face" data-press-content>
                    <span className="compact-item-icon"><ItemIcon fitted id={id} size={26} /></span>
                    <span className="compact-item-name">
                      <strong>{row.name}
                        {row.top && <> <span className="bag-preview-pin"><Icon name="star" size={13} /><span className="sr-only">Pinned</span></span></>}
                        {isNewItem(id) && <> <NewItemBadge /></>}
                      </strong>
                    </span>
                    <span className="compact-item-meta">
                      <span>{row.kind === "charm" ? "Active" : row.kind === "tm" ? "Unlocked" : `×${row.ball ? row.n : p.items?.[id] || 0}`}</span>
                      <Icon className="bag-preview-chevron" name={opened ? "down" : "chevron"} size={14} />
                    </span>
                  </span>
                </button>
                {opened && <div className="compact-item-detail bag-preview-action">
                  <div className="bag-preview-item-description">
                    <p className="item-description">{itemInfo(id, p)?.text}</p>
                    {shopAvailable && <button type="button" className="btn secondary bag-preview-buy"
                      disabled={busy} aria-haspopup="dialog" aria-label={`Buy / Sell ${row.name} in Pokémart`}
                      onClick={() => onShopItem(id)}>Buy / Sell</button>}
                  </div>
                  {!working && canAct(id) && <div className="bag-preview-tools">
                    <button type="button" className="btn primary" disabled={unavailable} onClick={() => startAction(id)}>
                      {needsPicker ? "Find Pokémon" : `${title} ${row.name}`}
                    </button>
                  </div>}
                  {working && fullPanel}
                </div>}
              </section>
              </React.Fragment>
            );
          }
          if (row.ball)
            return (
              <React.Fragment key={row.id}>
              {heading}
              <section
                className="panel inventory-item"
                {...rowProps}
                key={row.id}
                data-item-id={row.id}
              >
                <ItemIcon fitted id={row.id} size={40} />
                <div>
                  <strong>{row.name} {isNewItem(row.id) && <NewItemBadge />}</strong>
                  <p>
                    {row.id === "master"
                      ? "Never fails to catch a wild Pokémon."
                      : "Used to catch wild Pokémon."}
                  </p>
                </div>
                <small className="inventory-count">×{row.n}</small>
              </section>
              </React.Fragment>
            );
          const { id, item: i } = row;
          return (
            <React.Fragment key={id}>
              {heading}
              <section className="panel inventory-item" data-item-id={id} {...rowProps}>
                <ItemIcon fitted id={id} size={40} />
                <div>
                  <strong>{i.name} {isNewItem(id) && <NewItemBadge />}</strong>
                  <p>{i.text}</p>
                </div>
                {i.kind === "charm" ? (
                  <small className="inventory-count">Active</small>
                ) : i.kind === "tm" ? (
                  <small className="inventory-count">Unlocked</small>
                ) : (
                  <small className="inventory-count">
                    ×{p.items?.[id] || 0}
                  </small>
                )}
              </section>
            </React.Fragment>
          );
        })}
      </div>
      {preview && <span className="sr-only" role="status">{pinNotice}</span>}
      <p className="small muted bag-footnote">
        {preview ? <span id="bag-pin-hint">Tap to open. Press and hold to pin or unpin (Shift+P with a keyboard). </span>
          : "Tap an item to see it, use it, or pin it to the top of your Bag. "}
        Home shows the first two or three pins. Wild
        and idle battles use up berries. Held items come back after practice
        battles.
      </p>
      </>}
    </SwipePage>
  );
}
