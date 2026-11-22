import { WalletPills } from "./PokeMart";
import CollectionFilters, { useCollectionFilters, CollectionEmpty } from "./CollectionFilters";
import { itemAvailable } from "../shared/region-content.js";
import { readFavorites, onFavoritesChange, favoriteRank } from "./bag-favorites";
import { speciesData } from "../shared/game-data.js";
import { evolutionFor } from "../shared/pokemon-growth.js";
import { capForMon } from "../shared/region-progress.js";

const REGION_NAMES = { kanto: "Kanto", johto: "Johto", hoenn: "Hoenn" };
import { useItemActions } from "./ItemInfo";
import React, { useEffect, useState } from "react";
import { ITEMS, idleReserved, vitaminRoom, hasEVs } from "../shared/items.js";
import { canLearnTM } from "../shared/mart.js";
import { HEAL_ITEMS } from "../shared/condition.js";
import { Sprite, Icon } from "./art";
import { BackButton, SwipePage, AppSelect } from "./ui";
import { ItemIcon } from "./item-art";
import { sound } from "./polish";
const KIND_ORDER = [
  "ball",
  "travel",
  "battle",
  "healing",
  "held",
  "growth",
  "vitamin",
  "hm",
  "tm",
  "charm",
];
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
  navigation,
  recipient,
  teamOnly = false,
  initialCategory = "All",
  backLabel = "Back to Home",
}) {
  const collectionFilters = useCollectionFilters();
  // Opened from the battle/explore screen, only the active team can be picked; otherwise any Pokémon you own.
  const recipients = p.party.filter((c) => (!teamOnly || (p.teamIds || []).includes(c.id)) && collectionFilters.matches(c));
  const [evStat, setEVStat] = useState("");
  const [healMove, setHealMove] = useState("");
  const [forget, setForget] = useState("");
  const [filter, setFilter] = useState(
      initialCategory === "Use" ? "All" : initialCategory,
    ),
    [sort, setSortState] = useState(() => {
      try {
        return localStorage.getItem("rivals.bagSort") === "name"
          ? "name"
          : "type";
      } catch {
        return "type";
      }
    }),
    [action, setAction] = useState(null),
    [quantity, setQuantity] = useState(1),
    [target, setTarget] = useState(recipient?.id || p.party[0]?.id || "");
  const [favorites, setFavorites] = useState(() => readFavorites(p));
  useEffect(() => {
    setFavorites(readFavorites(p));
    return onFavoritesChange(() => setFavorites(readFavorites(p)));
  }, [p.trainerId, p.name]);
  const setSort = (value) => {
    setSortState(value);
    try {
      localStorage.setItem("rivals.bagSort", value);
    } catch {}
  };
  // One list: catch balls plus every bag item that matches the filter, ordered
  // by kind (balls, battle, held, growth, charm) or alphabetically.
  const rows = [
    ...(filter === "All" || filter === "Battle"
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
          (filter === "All" || kindMatches(i.kind, filter)) &&
          (p.items?.[id] || 0) > 0 && itemAvailable(p,id),
      )
      .map(([id, i]) => ({ id, name: i.name, kind: i.kind, item: i })),
  ]
    .map((r) => ({
      ...r,
      top: Number.isFinite(favoriteRank(favorites, r.id)),
    }))
    .sort(
      (a, b) =>
        // Pins lead in their saved order, whatever the sort.
        Number(b.top) - Number(a.top) ||
        (a.top ? favoriteRank(favorites, a.id) - favoriteRank(favorites, b.id) : 0) ||
        (sort === "name"
          ? a.name.localeCompare(b.name)
          : KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind)),
    );
  const topCount = rows.filter((r) => r.top).length;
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
            ? new Set(speciesData(c.species)?.abilities || []).size === 2
            : item === "evresetband" || item === "punchingbag"
            ? hasEVs(c)
            : item === "beautytreat"
            ? c.species === "Feebas" && (c.beauty || 0) < 255
            : item === "rarecandy"
              ? c.level < 100 // at the cap a Pokémon can still be picked: the alert explains why it cannot level up
              : ITEMS[item]?.kind === "vitamin"
                ? vitaminRoom(c, item) > 0
                : teaches(item)
                  ? canLearnTM(c.species, item) &&
                    !(c.moves || []).some((m) => m.id === ITEMS[item].move)
                  : !!evolutionFor(c, item));
  const targetMon = p.party.find((c) => c.id === target);
  const needsForget = teaches(action) && (targetMon?.moves?.length || 0) >= 4;
  // Rare Candies stop at the level cap of the region the Pokémon was acquired in.
  const candyCap = targetMon ? Math.min(100, capForMon(p, targetMon)) : 100,
    candyRoom = targetMon
      ? Math.min(p.items?.rarecandy || 0, 100 - targetMon.level)
      : 0,
    candyMax = targetMon
      ? Math.max(0, Math.min(candyRoom, candyCap - targetMon.level))
      : 0,
    capLimited = !!targetMon && candyMax < candyRoom;
  const capAlertText = targetMon
    ? `${targetMon.nickname || targetMon.species} is at the level cap for ${REGION_NAMES[targetMon.region || "kanto"] || "its region"} (Lv. ${candyCap}). Earn the next Gym badge to raise it further.`
    : "";
  const [capAlert, setCapAlert] = useState(false);
  // What the item popup's button does for a Bag item (Use, Give or Teach), or null when it has none.
  const canAct = (id) => {
    const i = ITEMS[id];
    return (
      !!i && i.kind !== "charm" && (i.kind !== "battle" || !!HEAL_ITEMS[id])
    );
  };
  const startAction = (id) => {
    const i = ITEMS[id];
    sound("itempick");
    if (blocked) {
      onBlocked?.();
      return;
    }
    if (i.kind === "held") {
      onGive(id);
      return;
    }
    if (id === "escaperope") { onRecall?.(); return; }
    // Whole-party items (Center Voucher, Sacred Ash) need no target.
    if (HEAL_ITEMS[id]?.party) {
      onHeal?.(undefined, id);
      return;
    }
    // Detail-origin use always targets the displayed Pokémon. Move/quantity
    // decisions remain available when the item needs them.
    if (recipient && HEAL_ITEMS[id] && !HEAL_ITEMS[id].one) {
      onHeal(recipient.id, id, "");
      return;
    }
    if (recipient && !HEAL_ITEMS[id] && !teaches(id) && id !== "rarecandy" && id !== "evresetband") {
      onCandy(recipient.id, id, 1);
      return;
    }
    setEVStat("");
    setHealMove("");
    setForget("");
    setQuantity(1);
    setAction(id);
    setTarget(recipient?.id || recipients.find((c) => eligible(c, id))?.id || "");
    setTimeout(
      () =>
        document
          .querySelector(".inventory-action")
          ?.scrollIntoView({ block: "center", behavior: "smooth" }),
      60,
    );
  };
  useItemActions((id) =>
    canAct(id)
      ? {
          label:
            ITEMS[id].kind === "held" ? "Give" : teaches(id) ? "Teach" : "Use",
          disabled:
            busy || (recipient && id !== "escaperope" && !HEAL_ITEMS[id]?.party && ITEMS[id].kind !== "held" && !eligible(recipient, id)) || (recipient && idleReserved(p, recipient.id)) || (id === "escaperope" && !p.idleExpedition) ||
            (ITEMS[id].kind === "held" &&
              recipient &&
              (idleReserved(p, recipient.id) || !p.items?.[id])) ||
            (ITEMS[id].kind !== "held" && !(p.items?.[id] > 0)),
          run: () => startAction(id),
        }
      : null,
  );
  const fullPanel = action ? (
    <section className="panel inventory-action">
      <h2>{ITEMS[action].name}</h2>
      {action === "rarecandy" &&
        targetMon &&
        (candyMax === 0 || capAlert) &&
        capLimited && (
          <p className="level-cap-alert" role="alert">
            {capAlertText}
          </p>
        )}
      {!recipient && <><CollectionFilters filters={collectionFilters} onChange={() => setTarget("")} />{!recipients.length && <CollectionEmpty />}</>}
      {recipient ? <p className="item-recipient">For <strong>{recipient.nickname || recipient.species}</strong></p> : <AppSelect
        label="Pokémon"
        value={target}
        onChange={(e) => {
          setTarget(e.target.value);
          setQuantity(1);
          setCapAlert(false);
        }}
      >
        <option value="" disabled>
          Choose a Pokémon
        </option>
        {recipients.map((c) => (
          <option key={c.id} value={c.id} disabled={!eligible(c, action)}>
            {c.species} · Lv. {c.level}
            {HEAL_ITEMS[action] && c.condition
              ? ` · ${c.condition.hp}/${c.condition.maxhp} HP`
              : ""}
            {idleReserved(p, c.id) ? " · On expedition" : ""}
          </option>
        ))}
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
      {needsForget && (
        <AppSelect
          label="Forget a move"
          value={forget}
          onChange={(e) => setForget(e.target.value)}
        >
          <option value="" disabled>
            Choose a move to forget
          </option>
          {targetMon.moves.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </AppSelect>
      )}
      {action === "rarecandy" && candyMax > 0 && (
        <div
          className="quantity-stepper"
          role="group"
          aria-label="Rare Candy quantity"
        >
          <button
            className="icon-button"
            type="button"
            aria-label="Decrease Rare Candy quantity"
            disabled={busy || quantity <= 1}
            onClick={() => setQuantity(quantity - 1)}
          >
            −
          </button>
          <output aria-label="Rare Candy quantity">×{quantity}</output>
          <button
            className="icon-button"
            type="button"
            aria-label="Increase Rare Candy quantity"
            disabled={busy || (quantity >= candyMax && !capLimited)}
            onClick={() =>
              quantity >= candyMax
                ? setCapAlert(true)
                : setQuantity(quantity + 1)
            }
          >
            +
          </button>
        </div>
      )}
      <p>
        {HEAL_ITEMS[action]
          ? `${ITEMS[action].text} HP and PP then recover on their own over 30 minutes.`
          : ITEMS[action].kind === "held"
            ? "One held item per Pokémon. Replacing it returns the previous item to your bag. Items taken into idle stay reserved until settlement."
            : action === "evresetband" ? ITEMS[action].text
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
            !eligible(targetMon, action) ||
            !p.items?.[action] ||
            (action === "rarecandy" && candyMax < 1) ||
            (action === "evresetband" && (!evStat || !(targetMon?.evs?.[evStat] > 0))) ||
            (HEAL_ITEMS[action]?.one && !healMove) ||
            (needsForget && !forget)
          }
          onClick={async () => {
            if (blocked) {
              setAction(null);
              onBlocked?.();
              return;
            }
            if (HEAL_ITEMS[action]) await onHeal(target, action, healMove);
            else if (teaches(action))
              await onTeach(target, action, needsForget ? forget : null);
            else if (ITEMS[action].kind === "held")
              await onEquip(target, action);
            else
              await onCandy(
                target,
                action,
                action === "rarecandy" ? quantity : 1,
                action === "evresetband" ? evStat : undefined,
              );
            setAction(null);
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
                  : `Use 1 ${ITEMS[action].name}`}
        </button>
      </div>
    </section>
  ) : null;
  // Potions, Antidotes and the like: tap the Pokémon and it is used straight away (no drop-down, no confirm button),
  // and the list stays open so the next Pokémon can be tended to while the item lasts.
  const quickUse = !!action && !!HEAL_ITEMS[action] && !HEAL_ITEMS[action].one && !HEAL_ITEMS[action].party;
  const quickPanel = quickUse ? (
    <section className="panel inventory-action quick-use">
      <h2>
        {ITEMS[action].name} <small>×{p.items?.[action] || 0}</small>
      </h2>
      <p className="muted">Tap a Pokémon to use it.</p>
      <CollectionFilters filters={collectionFilters} />
      {!recipients.length && <CollectionEmpty />}
      <ul className="quick-use-list">
        {recipients.map((c) => {
          const k = c.condition,
            ok = eligible(c, action) && !idleReserved(p, c.id);
          return (
            <li key={c.id}>
              <button
                type="button"
                className="quick-use-row"
                disabled={busy || !ok || !p.items?.[action]}
                onClick={async () => {
                  if (blocked) {
                    setAction(null);
                    onBlocked?.();
                    return;
                  }
                  sound("itempick");
                  await onHeal(c.id, action, "");
                }}
              >
                <Sprite species={c.species} size={40} shiny={c.shiny} />
                <span className="quick-use-info">
                  <strong>{c.nickname || c.species}</strong>
                  <small>
                    Lv. {c.level}
                    {k ? ` · ${k.hp <= 0 ? "Fainted" : `${k.hp}/${k.maxhp} HP`}` : ""}
                    {k?.status ? ` · ${String(k.status).toUpperCase()}` : ""}
                    {idleReserved(p, c.id) ? " · On expedition" : ""}
                  </small>
                  {k && k.maxhp > 0 && (
                    <span className="quick-use-bar" aria-hidden="true">
                      <i style={{ width: `${Math.max(0, Math.min(100, (100 * k.hp) / k.maxhp))}%` }} />
                    </span>
                  )}
                </span>
                {!ok && <small className="muted">Can&rsquo;t use</small>}
              </button>
            </li>
          );
        })}
      </ul>
      <button className="btn secondary" onClick={() => setAction(null)}>
        Done
      </button>
    </section>
  ) : null;
  const actionPanel = quickUse ? quickPanel : fullPanel;
  // Out of the item: close the picker.
  useEffect(() => {
    if (action && ITEMS[action] && !p.items?.[action]) setAction(null);
  }, [p.items?.[action]]);
  return (
    <SwipePage
      back={action ? () => setAction(null) : back}
      gestureKey={action}
      className="items-bag"
    >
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
      {recipient && (
        <section className="panel bag-recipient">
          <Sprite
            species={recipient.species}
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
      <div className="bag-filters">
        <AppSelect
          label="Sort by"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option value="type">Type</option>
          <option value="name">Name</option>
        </AppSelect>
        <AppSelect
          label="Show"
          value={filter}
          onChange={(e) => {
            sound("tick");
            setFilter(e.target.value);
            setAction(null);
          }}
        >
          {[
            "All",
            "Battle",
            "Held",
            "Growth",
            ...["Healing", "Vitamins", "TMs"].filter((f) =>
              Object.entries(ITEMS).some(
                ([id, i]) => kindMatches(i.kind, f) && (p.items?.[id] || 0) > 0,
              ),
            ),
            ...((p.items?.shinycharm || 0) > 0 ? ["Charm"] : []),
          ].map((category) => (
            <option key={category} value={category}>
              {category === "All" ? "All items" : category}
            </option>
          ))}
        </AppSelect>
      </div>
      <div className="inventory-list">
        {rows.length === 0 && <p className="muted">Nothing here yet.</p>}
        {rows.map((row, rowIndex) => {
          if (row.ball)
            return (
              <React.Fragment key={row.id}>
              <section
                className="panel inventory-item"
                key={row.id}
                data-item-id={row.id}
              >
                {row.id === "ultra" || row.id === "master" ? (
                  <ItemIcon id={row.id} size={40} />
                ) : (
                  <img
                    src={`${import.meta.env.BASE_URL}emerald/items/${row.file}.png`}
                    width="40"
                    height="40"
                    alt=""
                  />
                )}
                <div>
                  <strong>{row.name}</strong>
                  <p>
                    {row.id === "master"
                      ? "Never fails to catch a wild Pokémon."
                      : "Used to catch wild Pokémon."}
                  </p>
                </div>
                <small className="inventory-count">×{row.n}</small>
              </section>
              {topCount > 0 && rowIndex === topCount - 1 && rowIndex < rows.length - 1 && <hr className="bag-divider" aria-hidden="true" />}
              </React.Fragment>
            );
          const { id, item: i } = row;
          return (
            <React.Fragment key={id}>
              <section className="panel inventory-item" data-item-id={id}>
                <ItemIcon id={id} size={40} />
                <div>
                  <strong>{i.name}</strong>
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
              {action === id && actionPanel}
              {topCount > 0 &&
                rowIndex === topCount - 1 &&
                rowIndex < rows.length - 1 && (
                  <hr className="bag-divider" aria-hidden="true" />
                )}
            </React.Fragment>
          );
        })}
      </div>
      <p className="small muted bag-footnote">
        Tap an item to see it, use it, or pin it to the top of your Bag. Home shows the first two or three pins. Wild
        and idle battles use up berries. Held items come back after practice
        battles.
      </p>
    </SwipePage>
  );
}
