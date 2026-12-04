import { EV_BERRIES, evBerryEffect, evBerryMax } from "../shared/ev-berries.js";
import NewItemBadge from "./NewItemBadge";
import { markItemSeen, useItemNewness } from "./item-newness";
import { useMenuPreview } from "./menu-preview.jsx";
import { BAG_SORTS, bagOpeningCategory, readBagPreferences, writeBagPreferences } from "./bag-preferences";
import { recentBagRank } from "./bag-recent";
import "./compact-item-list.css";
import { ItemGroupHeading, useItemGroups } from "./ItemGroups";
import { compareItemTypes } from "../shared/item-types.js";
import "./bag-menu-preview.css";
import ItemRecipientCollection from "./ItemRecipientCollection";
import { WalletPills } from "./PokeMart";

import { itemUsable } from "../shared/region-content.js";
import { readFavorites, onFavoritesChange, favoriteRank, toggleFavorite } from "./bag-favorites";
import { catalog, speciesData } from "../shared/game-data.js";
import MoveCardContent from "./MoveCardContent";
import { evolutionFor } from "../shared/pokemon-growth.js";
import { capForMon } from "../shared/region-progress.js";

const REGION_NAMES = { kanto: "Kanto", johto: "Johto", hoenn: "Hoenn", sinnoh: "Sinnoh" };
import { itemInfo, useItemActions } from "./ItemInfo";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ITEMS, idleReserved, vitaminRoom, hasEVs } from "../shared/items.js";
import { canLearnTM, martLock, martPurchaseRoom, martRemaining } from "../shared/mart.js";
import { HEAL_ITEMS, heldByNurse } from "../shared/condition.js";
import { Sprite, Icon } from "./art";
import { BackButton, SwipePage, AppSelect } from "./ui";
import { ItemIcon } from "./item-art";
import { sound } from "./polish";
import { holdTip } from "./Tips";
import { haptic, hapticLevel } from "./haptics";
// TMs and HMs are taught the same way and share the "TMs" filter.
const teaches = (id) => ["tm", "hm"].includes(ITEMS[id]?.kind);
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
  player: p,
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
  online,
  navigation,
  recipient,
  teamOnly = false,
  initialCategory = "All",
  initialExpanded = null,
  recentRanks = {},
  backLabel = "Back to Home",
}) {
  const preview = useMenuPreview();
  const [expanded, setExpanded] = useState(initialExpanded);
  const [pinNotice, setPinNotice] = useState("");
  // Opened from the battle/explore screen, only the active team can be picked; otherwise any Pokémon you own.
  const recipients = p.party.filter((c) => (!teamOnly || (p.teamIds || []).includes(c.id)));
  const { isNewItem, itemsRef } = useItemNewness(p);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const searchField = useRef(null);
  const [choosing, setChoosing] = useState(false);
  const [evStat, setEVStat] = useState("");
  const [healMove, setHealMove] = useState("");
  const [forget, setForget] = useState("");
  const [filter, setFilter] = useState(() =>
      bagOpeningCategory(initialCategory, readBagPreferences(p).category, !!recipient),
    ),
    [sort, setSortState] = useState(() => readBagPreferences(p).sort),
    [action, setAction] = useState(null),
    [quantity, setQuantity] = useState(1),
    [target, setTarget] = useState(recipient?.id || p.party[0]?.id || "");
  const pickerOpen = preview && !!action && choosing;
  const pickerScroll = useRef(null);
  const openRecipientPicker = () => {
    if (preview) pickerScroll.current = window.scrollY;
    setChoosing(true);
  };
  const backFromPicker = () => {
    if (busy) return;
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
  const { listed: sections, revealType } = useItemGroups(rows, {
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
            : item === "bottlecap" || item === "goldbottlecap"
            ? STAT_IDS.some((id) => (c.ivs?.[id] ?? 31) < 31)
            : item === "evresetband" || item === "punchingbag"
            ? hasEVs(c)
            : item === "beautytreat"
            ? c.species === "Feebas" && (c.beauty || 0) < 255
            : item === "rarecandy"
              ? c.level < 100 // at the cap a Pokémon can still be picked: the alert explains why it cannot level up
              : ITEMS[item]?.kind === "vitamin"
                ? vitaminRoom(c, item) > 0
                : teaches(item)
                  ? canLearnTM(c.species, item, c.form) &&
                    !(c.moves || []).some((m) => m.id === ITEMS[item].move)
                  : !!evolutionFor(c, item, p));
  const targetMon = p.party.find((c) => c.id === target);
  const needsForget = teaches(action) && (targetMon?.moves?.length || 0) >= 4;
  const validForget = needsForget && targetMon.moves.some((move) => move.id === forget);
  // Rare Candies stop at the level cap of the region the Pokémon was acquired in.
  const candyCap = targetMon ? Math.min(100, capForMon(p, targetMon)) : 100,
    candyRoom = targetMon
      ? Math.min(p.items?.rarecandy || 0, 100 - targetMon.level)
      : 0,
    candyMax = targetMon
      ? Math.max(0, Math.min(candyRoom, candyCap - targetMon.level))
      : 0,
    capLimited = !!targetMon && candyMax < candyRoom,
    berryMax = targetMon && EV_BERRIES[action] ? evBerryMax(targetMon, action, p.items?.[action] || 0) : 0,
    stepMax = action === "rarecandy" ? candyMax : berryMax,
    stepName = action === "rarecandy" ? "Rare Candy" : ITEMS[action]?.name || "berry",
    berryAfter = targetMon && EV_BERRIES[action] ? Math.max(0, (targetMon.evs?.[EV_BERRIES[action].stat] || 0) - 10 * quantity) : 0;
  const capAlertText = targetMon
    ? `${targetMon.nickname || targetMon.species} is at the level cap for ${REGION_NAMES[targetMon.region || "kanto"] || "its region"} (Lv. ${candyCap}). Earn the next Gym badge to raise it further.`
    : "";
  const [capAlert, setCapAlert] = useState(false);
  // What the item popup's button does for a Bag item (Use, Give or Teach), or null when it has none.
  const canAct = (id) => {
    const i = ITEMS[id];
    return (
      !!i && i.kind !== "charm" && !heldByNurse(id) && (i.kind !== "battle" || !!HEAL_ITEMS[id])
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
    setCapAlert(false);
    setEVStat("");
    setHealMove("");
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
  const selectRecipient = (id) => {
    setTarget(id); setForget(""); setQuantity(1); setCapAlert(false);
    setEVStat(""); setHealMove(""); setChoosing(false);
  };
  const hp = targetMon?.condition;
  const heal = HEAL_ITEMS[action];
  const nextHP = hp && (heal?.revive ? Math.max(1, Math.ceil(hp.maxhp * heal.revive))
    : heal?.hp && Math.min(hp.maxhp, hp.hp + heal.hp));
  const fullPanel = action ? (
    <div className="inventory-action">
      {action === "rarecandy" &&
        targetMon &&
        (candyMax === 0 || capAlert) &&
        capLimited && (
          <p className="level-cap-alert" role="alert">
            {capAlertText}
          </p>
        )}
      {targetMon && <div className="bag-selected-recipient"><Sprite species={targetMon.species} form={targetMon.form} gender={targetMon.gender} shiny={targetMon.shiny} size={48} /><span><small>Pokémon</small><strong>{targetMon.nickname || targetMon.species}</strong><small>Lv. {targetMon.level}</small></span>{!recipient && <button type="button" className="btn secondary" onClick={openRecipientPicker}>Change Pokémon</button>}</div>}
      {preview && Number.isFinite(nextHP) && <p className="small">HP: {hp.hp} → {nextHP} / {hp.maxhp}</p>}
      {EV_BERRIES[action] && targetMon && <p className="ev-berry-preview"><strong>{EV_BERRIES[action].label}: {evBerryEffect(targetMon, action).before} → {berryAfter} EVs</strong><br />Friendship increases if it is not already full.</p>}
      {action === "naturemint" && <AppSelect label="New Nature" value={evStat} onChange={e => setEVStat(e.target.value)}>
        <option value="" disabled>Choose a Nature</option>
        {[...NATURE_NAMES].sort().map((n) => { const { plus, minus } = natureEffect(n); return <option key={n} value={n} disabled={(targetMon?.nature || "Serious") === n}>{n} · {plus ? `+${STAT_NAMES[plus]} −${STAT_NAMES[minus]}` : "neutral"}</option>; })}
      </AppSelect>}
      {action === "bottlecap" && <AppSelect label="Stat to hyper train" value={evStat} onChange={e => setEVStat(e.target.value)}>
        <option value="" disabled>Choose a stat</option>
        {Object.entries(STAT_NAMES).map(([id, name]) => <option key={id} value={id} disabled={(targetMon?.ivs?.[id] ?? 31) >= 31}>{name} · IV {targetMon?.ivs?.[id] ?? 31}</option>)}
      </AppSelect>}
      {action === "evresetband" && <AppSelect label="EV stat to reset" value={evStat} onChange={e => setEVStat(e.target.value)}>
        <option value="" disabled>Choose a stat</option>
        {Object.entries({ hp: "HP", atk: "Attack", def: "Defense", spa: "Sp. Attack", spd: "Sp. Defense", spe: "Speed" }).map(([id,name]) => <option key={id} value={id} disabled={!(targetMon?.evs?.[id] > 0)}>{name} · {targetMon?.evs?.[id] || 0} EVs</option>)}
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
      {(action === "rarecandy" ? candyMax > 0 : berryMax > 1) && (
        <div className="item-quantity-row">
        <strong>Quantity</strong>
        <div
          className="quantity-stepper"
          role="group"
          aria-label={`${stepName} quantity`}
        >
          <HoldButton
            className="icon-button"
            aria-label={`Decrease ${stepName} quantity`}
            disabled={busy || quantity <= 1}
            onStep={() => setQuantity(quantity - 1)}
          >
            −
          </HoldButton>
          <QuantityValue label={`${stepName} quantity`} prefix="×" value={quantity} max={stepMax} disabled={busy} onChange={setQuantity} onOverMax={() => capLimited && setCapAlert(true)} />
          <HoldButton
            className="icon-button"
            aria-label={`Increase ${stepName} quantity`}
            disabled={busy || (quantity >= stepMax && (action !== "rarecandy" || !capLimited))}
            onStep={() =>
              quantity >= stepMax
                ? action === "rarecandy" && setCapAlert(true)
                : setQuantity(quantity + 1)
            }
          >
            +
          </HoldButton>
        </div>
        {action !== "rarecandy" && <button type="button" className="btn secondary" disabled={busy || quantity >= stepMax} onClick={() => setQuantity(stepMax)}>Max</button>}
        </div>
      )}
      <p>
        {HEAL_ITEMS[action]
          ? `${ITEMS[action].text} HP and PP then recover on their own over 30 minutes.`
          : ITEMS[action].kind === "held"
            ? "One held item per Pokémon. Replacing it returns the previous item to your bag. Items taken into idle stay reserved until settlement."
            : EV_BERRIES[action] ? ITEMS[action].text
            : action === "evresetband" || action === "bottlecap" || action === "goldbottlecap" || action === "naturemint" ? ITEMS[action].text
            : action === "punchingbag"
              ? "Uses one Punching Bag to reset all six EVs to zero. Your Pokémon’s stats will decrease accordingly. Pokémon with no EVs are grayed out."
              : action === "beautytreat"
              ? `${ITEMS[action].text} Beauty: ${targetMon?.beauty || 0}/255.`
              : action === "rarecandy"
                ? "Each Rare Candy raises the selected Pokémon by one level."
                : ITEMS[action].kind === "vitamin"
                  ? `${ITEMS[action].text} Pokémon that can't gain more of these EVs are grayed out.`
                  : teaches(action)
                    ? `${ITEMS[action].text} Pokémon that can't learn it are grayed out.`
                    : "Uses one item to evolve the selected Pokémon."}
      </p>
      <div className="button-row">
        <button className="btn secondary" onClick={() => setAction(null)}>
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
            (action === "evresetband" && (!evStat || !(targetMon?.evs?.[evStat] > 0))) ||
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
                action === "rarecandy" || EV_BERRIES[action] ? Math.min(quantity, Math.max(1, stepMax)) : 1,
                action === "evresetband" || action === "bottlecap" || action === "naturemint" ? evStat : undefined,
              );
            if (!preview || result?.ok !== false) setAction(null);
          }}
        >
          {HEAL_ITEMS[action]
            ? `Use ${ITEMS[action].name}`
            : ITEMS[action].kind === "held"
              ? "Give item"
              : action === "rarecandy"
                ? `Use ${quantity} Rare ${quantity === 1 ? "Candy" : "Candies"}`
                : teaches(action)
                  ? `Teach ${ITEMS[action].name.replace(/^[TH]M\d+ /, "")}`
                  : EV_BERRIES[action]
                    ? `Use ${Math.min(quantity, Math.max(1, stepMax))} ${ITEMS[action].name.replace(/ Berry$/, " Berr")}${Math.min(quantity, Math.max(1, stepMax)) > 1 ? "ies" : "y"}`
                    : `Use 1 ${ITEMS[action].name}`}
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
    use teamOnly={teamOnly} eligible={c => eligible(c, action)}
    back={() => setAction(null)}
    onGive={id => { setTarget(id); setForget(""); setQuantity(1); setCapAlert(false); setChoosing(false); window.scrollTo(0, 0); }}
  />;
  if (!preview && action) return <div className="modal-backdrop item-confirm-backdrop" onClick={(e) => { if (e.target === e.currentTarget) recipient ? setAction(null) : setChoosing(true); }}>
    <section className="panel modal item-confirm-popup" role="dialog" aria-modal="true" aria-label={`Use ${ITEMS[action].name}`}>
      <header className="item-confirm-heading"><h2><ItemIcon id={action} size={28} /> {ITEMS[action].name}</h2><button type="button" className="icon-button" aria-label="Close item confirmation" onClick={() => recipient ? setAction(null) : setChoosing(true)}><Icon name="close" /></button></header>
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
          use={ITEMS[action].kind !== "held"} teach={teaches(action)} teamOnly={teamOnly} eligible={previewEligible}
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
      {navigation}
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
      <div className={preview && rows.length ? "inventory-list compact-item-list item-group-list" : "inventory-list item-group-list legacy-item-groups"} ref={itemsRef}>
        {rows.length === 0 && <p className="muted">{search.trim() ? "No items match your search." : "Nothing here yet."}</p>}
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
            const shopAvailable = opened && onShopItem && !martLock(p, id) &&
              p.itemUnlocks?.[id] !== false && !(online && !p.itemUnlocks && id === "evresetband") &&
              martRemaining(p, id) > 0 && martPurchaseRoom(p, id) > 0;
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
                    <span className="compact-item-icon"><ItemIcon id={id} size={26} /></span>
                    <span className="compact-item-name">
                      <strong>{row.name}
                        {row.top && <> <span className="bag-preview-pin"><Icon name="star" size={13} /><span className="sr-only">Pinned</span></span></>}
                        {isNewItem(id) && <> <NewItemBadge /></>}
                      </strong>
                    </span>
                    <span className="compact-item-meta">
                      <span>{row.kind === "charm" ? "Active" : `×${row.ball ? row.n : p.items?.[id] || 0}`}</span>
                      <Icon className="bag-preview-chevron" name={opened ? "down" : "chevron"} size={14} />
                    </span>
                  </span>
                </button>
                {opened && <div className="compact-item-detail bag-preview-action">
                  <div className="bag-preview-item-description">
                    <p className="item-description">{itemInfo(id, p)?.text}</p>
                    {shopAvailable && <button type="button" className="btn secondary bag-preview-buy"
                      disabled={busy} aria-label={`Buy ${row.name} in Pokémart`}
                      onClick={() => onShopItem(id)}>Buy</button>}
                  </div>
                  {!working && canAct(id) && <div className={`bag-preview-tools${needsPicker ? " bag-preview-recipient-tools" : ""}`}>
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
                <ItemIcon id={row.id} size={40} />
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
                <ItemIcon id={id} size={40} />
                <div>
                  <strong>{i.name} {isNewItem(id) && <NewItemBadge />}</strong>
                  <p>{i.text}</p>
                </div>
                {i.kind === "charm" ? (
                  <small className="inventory-count">Active</small>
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
