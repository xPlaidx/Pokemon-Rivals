import SpecialOrders from "./SpecialOrders";
import PremiumServices from "./PremiumServices";
import { catalog } from "../shared/game-data.js";
import descriptions from "./move-descriptions.json";
import { TM_MOVES } from "../shared/mart.js";
import { ticketCapacity } from "../shared/ticket-capacity.js";
import { MART_CATEGORIES, MART_SORTS, martCategoryMatches, martUnownedItems, sortMartRows } from "../shared/mart-browse.js";
import { readMartPreferences, writeMartPreferences } from "./mart-preferences";
import NewItemBadge from "./NewItemBadge";
import { useItemNewness, markItemSeen } from "./item-newness";
import { sound, cue } from "./polish";
import { STACK_MAX } from "../shared/stack.js";
import React, { useId, useLayoutEffect, useRef, useState } from "react";
import ActionReviewDialog from "./ActionReviewDialog";
import { martView, ownedCount, sellable, martName, martPurchaseRoom } from "../shared/mart.js";
import { sellPrice } from "../shared/mart-data.js";
import { ITEMS } from "../shared/items.js";
import { formatMoney } from "../shared/money.js";
import "./compact-item-list.css";
import { ItemGroupHeading, useItemGroups } from "./ItemGroups";
import "./mart-menu-preview.css";
import { BackButton, SwipePage, AppSelect } from "./ui";
import { Icon } from "./art";
import { ItemIcon } from "./item-art";
import { itemInfo } from "./ItemInfo";
import { HoldButton, QuantityValue } from "./quantity";
import { useRefreshedMotion } from "./refreshed-motion";
import { useConfirmedReceipt } from "./ConfirmedFeedback";

const BALLS = [
  ["basic", "Poké Ball"],
  ["great", "Great Ball"],
  ["ultra", "Ultra Ball"],
];

export function Stepper({ name, value, max, onChange, busy }) {
  const stepper = useRef(null);
  const motion = useRefreshedMotion();
  const change = quantity => {
    onChange(quantity);
    // Avoid remounting the input or restarting a pulse for every held increment.
    const output = motion && stepper.current?.querySelector(".qty-value");
    if (output?.animate && !output.getAnimations?.().length) {
      output.animate([{ boxShadow: "inset 0 0 0 1.5px var(--accent)" }, { boxShadow: "inset 0 0 0 1.5px transparent" }], 230);
    }
  };
  return (
    <div
      ref={stepper}
      className="quantity-stepper"
      role="group"
      aria-label={`${name} quantity`}
    >
      <HoldButton
        value={value}
        className="icon-button"
        aria-label={`Decrease ${name} quantity`}
        disabled={busy || value <= 1}
        onStep={() => change(value - 1)}
      >
        <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
          <path d="M2 6h8" />
        </svg>
      </HoldButton>
      <QuantityValue label={`${name} quantity`} prefix="×" value={value} max={max} disabled={busy} onChange={onChange} />
      <HoldButton
        value={value}
        className="icon-button"
        aria-label={`Increase ${name} quantity`}
        disabled={busy || value >= max}
        onStep={() => change(value + 1)}
      >
        <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
          <path d="M2 6h8M6 2v8" />
        </svg>
      </HoldButton>
    </div>
  );
}

export function MoneyPill({ money, simulated, onClick, className = "" }) {
  const Tag = onClick ? "button" : "strong";
  return (
    <Tag
      type={onClick ? "button" : undefined}
      className={`money-pill ${className}`.trim()}
      onClick={onClick}
      aria-label={`${simulated ? "Unlimited money" : formatMoney(money)}${onClick ? ", open the Poké Mart" : ""}`}
    >
      <span className="money-glyph" aria-hidden="true">
        ₽
      </span>
      <b>
        {simulated
          ? "∞"
          : Math.max(0, Math.floor(money || 0)).toLocaleString("en-US")}
      </b>
    </Tag>
  );
}

// Pokédollars (left) and expedition tickets (right), the same size in every heading.
export function WalletPills({
  player: p,
  onMart,
  onTickets,
  ticketFooter,
  showMoney = true,
  className = "",
}) {
  const ticketAction = p?.martOrderPolicy === 1 ? null : onTickets;
  const TicketTag = ticketAction ? "button" : "span";
  return (
    <span className={`wallet-pills ${className}`.trim()}>
      {showMoney && <MoneyPill
        money={p?.money}
        simulated={p?.simulated}
        onClick={onMart}
        className="header-pill"
      />}
      <TicketTag
        type={ticketAction ? "button" : undefined}
        className="ticket-pill header-pill"
        disabled={ticketAction ? !!p?.simulated : undefined}
        onClick={ticketAction || undefined}
        aria-label={`${p?.simulated ? "Unlimited" : (p?.tickets ?? 0)} expedition tickets${ticketAction ? ", buy more in the Poké Mart" : ""}`}
      >
        <Icon name="ticket" size={18} />
        <b>
          {p?.simulated ? (
            "∞"
          ) : (
            <span
              style={
                p?.tickets === 0
                  ? { color: "var(--error, #f24444)" }
                  : undefined
              }
            >
              {p?.tickets ?? 0}
            </span>
          )}
          {!p?.simulated && <span className="ticket-max">/{ticketCapacity(p)}</span>}
        </b>
      </TicketTag>
      {ticketFooter}
    </span>
  );
}

export function buyAvailability(p, it, unlimited, preview = true) {
  const money = p.money || 0;
  if (preview && p.simulated && it.id === "ticket") return { max: 0, reason: "Unlimited tickets" };
  if (it.oneTime && it.owned > 0) return { max: 0, reason: "Already unlocked" };
  const cap = it.id === "ticket" ? ticketCapacity(p) : STACK_MAX;
  const room = martPurchaseRoom(p, it.id);
  const max = Math.max(
    0,
    Math.min(
      it.remaining,
      room,
      unlimited ? STACK_MAX : Math.floor(money / it.price),
    ),
  );
  const reason =
    unlimited && it.id === "ticket"
      ? null
      : room < 1
        ? it.id === "ticket"
          ? "Ticket wallet full"
          : it.owned < cap ? "Space reserved for your expedition" : "Bag full"
        : !it.remaining
          ? "Limit reached"
          : !unlimited && money < it.price
            ? null // the price shows in red instead
            : null;
  return { max, reason };
}

export function isMartStocked(p, item) {
  return !item.lock && p.itemUnlocks?.[item.id] !== false;
}

export default function PokeMart({
  player: p,
  menuPreview = false,
  busy,
  blocked,
  onBlocked,
  back,
  backLabel = "Back",
  initialSection = "all",
  initialSearch = "",
  focusedItem,
  onPurchaseComplete,
  navigation,
  onBuy,
  onSell,
  onSpecialOrder,
  onPremiumService,
}) {
  const focused = !!focusedItem;
  const tmListing = focused;
  const listId = useId();
  const preview = menuPreview || focused;
  const Frame = tmListing ? "section" : SwipePage;
  const { isNewItem, itemsRef } = useItemNewness(p);
  const sections = martView(p);
  const [prefs, setPrefs] = useState(() => readMartPreferences(p, initialSection));
  const [selling, setSelling] = useState(initialSection === "sell");
  const tab = selling ? "sell" : prefs.category;
  const changePreferences = patch => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    writeMartPreferences(p, next);
    sound("tick");
  };
  const [sheet, setSheet] = useState(null);
  const [inline, setInline] = useState(() => focused ? { id: focusedItem, quantity: 1 } : null);
  const [purchaseError, setPurchaseError] = useState("");
  const submitting = useRef(false);
  const [pendingTrade, setPendingTrade] = useState(null);
  const [receipt, confirm, clearReceipt] = useConfirmedReceipt();
  const [searchOpen, setSearchOpen] = useState(!!initialSearch);
  const [query, setQuery] = useState(initialSearch);
  const [fromBag, setFromBag] = useState(!!initialSearch);
  const searchField = useRef(null);
  const searchToggle = useRef(null);
  useLayoutEffect(() => {
    if (searchOpen && !fromBag) searchField.current?.focus({ preventScroll: true });
  }, [searchOpen, fromBag]);
  const closeSearch = () => {
    searchToggle.current?.focus({ preventScroll: true });
    setSearchOpen(false);
    setQuery("");
    setFromBag(false);
  };
  const matches = (item) =>
    item.name.toLowerCase().includes(query.trim().toLowerCase());
  const money = p.money || 0;
  const unlimited = p.simulated && (!preview || !p.finiteSupplies);
  const act = (fn) => (blocked ? onBlocked?.() : fn());

  const stocked = sections.flatMap(section => section.items).filter(item => isMartStocked(p, item));
  const searchingAll = (preview || fromBag) && searchOpen && !!query.trim();
  const notOwned = !fromBag && prefs.category === "not-owned";
  const selection = !focused && notOwned ? martUnownedItems(stocked, p) : stocked;
  const buyRows = focused ? stocked.filter(item => item.id === focusedItem) : sortMartRows(
    selection.filter(item => matches(item) && (notOwned || searchingAll || (prefs.category === "new"
        ? isNewItem(item.id) : martCategoryMatches(item.id, prefs.category)))),
    prefs.sort, p.itemUsage, prefs.category === "all" && prefs.sort !== "type",
  );
  const groupByType = !focused && (prefs.category === "all" || notOwned) && prefs.sort === "type";
  const organize = !focused && (groupByType || buyRows.some(item => !!item.limit));
  const { listed: listedRows, toggleAll } = useItemGroups(buyRows, {
    player: p, list: "mart", byType: groupByType, special: item => !focused && !!item.limit,
    specialTitle: "Limited purchases", specialCollapsible: true, search: query,
  });
  const sellRows = sortMartRows(
    tab === "sell"
      ? [
          ...BALLS.map(([id, name]) => ({
            id,
            name,
            owned: ownedCount(p, id),
          })),
          ...Object.entries(ITEMS).map(([id, i]) => ({
            id,
            name: i.name,
            owned: p.items?.[id] || 0,
          })),
        ].filter((r) => r.owned > 0 && sellable(r.id) && matches(r)).map(r => ({...r, price: sellPrice(r.id)}))
      : [], prefs.sort, p.itemUsage);
  const buyable = (it) => buyAvailability(p, it, unlimited, preview);

  const closeTradeSheet = () => {
    if (!submitting.current && !busy) { setSheet(null); setPurchaseError(""); }
  };
  const tradeNow = (id, quantity, sell = false, fromSheet = false) => act(async () => {
    if (busy || submitting.current) return;
    submitting.current = true;
    setPendingTrade({ id, sell });
    clearReceipt();
    setPurchaseError("");
    try {
      const result = await (sell ? onSell : onBuy)(id, quantity, { reportError: !sell });
      if (result?.ok) {
        if (!sell && !focused) confirm({ id, quantity });
        cue(sell ? "sell" : "coin");
        if (fromSheet) setSheet(null);
        if (!sell && onPurchaseComplete) onPurchaseComplete();
        else if (focused) setInline({ id, quantity: 1 });
        else setInline(previous => previous?.id === id ? null : previous);
      } else if (result?.error) setPurchaseError(result.error);
    } finally {
      submitting.current = false;
      setPendingTrade(null);
    }
  });
  return (
    <Frame {...(tmListing ? { "aria-label": "Pokémart listing" } : { back })}
      className={`poke-mart${preview ? " mart-menu-preview" : ""}${focused ? " mart-focused" : ""}`}>
      {!focused && <>
      <div className="items-sticky">
      <header className="subpage-heading wallet-heading">
        {back && <BackButton label={backLabel} onClick={back} />}
        <h1 className="page-title">
          <Icon name="bag" size={26} />
          Items
        </h1>
        <WalletPills player={p} />
      </header>
      {navigation?.(selling ? undefined : toggleAll)}
      </div>
      <div className="items-toolbar mart-toolbar">
        <div className="items-toolbar-content" data-search-open={searchOpen}>
          <div className="items-browse-controls" inert={searchOpen}>
            <AppSelect label="Sort items" hideLabel compactDisplay={{alphabetical:"A–Z", "price-high":"₽↓", "price-low":"₽↑", "most-used":"Used"}[prefs.sort]} value={prefs.sort} onChange={e => changePreferences({sort:e.target.value})}>
              {MART_SORTS.map(([id,label]) => <option key={id} value={id}>{label}</option>)}
            </AppSelect>
            <AppSelect label="Item category" hideLabel compactDisplay={notOwned ? "Missing" : undefined} value={prefs.category} disabled={selling} onChange={e => changePreferences({category:e.target.value})}>
              {MART_CATEGORIES.map(([id,label]) => <option key={id} value={id}>{label}</option>)}
            </AppSelect>
            <button type="button" className="btn secondary mart-sell-toggle" aria-label={selling ? "Back to shop" : "Sell items"} aria-pressed={selling} onClick={() => { setSelling(!selling); setSheet(null); setInline(null); setPurchaseError(""); sound("tick"); }}>{selling ? "Shop" : "Sell"}</button>
          </div>
          <div className="items-search-panel" inert={!searchOpen}>
            <input
              ref={searchField}
              className="items-search-input mart-search"
              type="search"
              aria-label="Filter items"
              placeholder={preview && !selling ? "Search all shop items" : "Search items"}
              enterKeyHint={preview ? "done" : undefined}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") closeSearch();
                if (preview && e.key === "Enter") e.currentTarget.blur();
              }}
            />
          </div>
        </div>
        <button
          type="button"
          ref={searchToggle}
          className="btn secondary items-search-toggle mart-search-toggle"
          aria-label={searchOpen ? "Close item search" : "Search items"}
          aria-expanded={searchOpen}
          onClick={() => (searchOpen ? closeSearch() : setSearchOpen(true))}
        >
          <Icon name={searchOpen ? "back" : "search"} size={20} />
        </button>
      </div>
      {selling && <div className="mart-mode-row"><span>Sell from your Bag</span></div>}
      </>}
      {!focused && !selling && !query.trim() && p.specialOrdersVersion >= 1 && onSpecialOrder && (
        <SpecialOrders player={p} busy={busy} blocked={blocked} onBlocked={onBlocked} onOrder={onSpecialOrder} />
      )}
      {!focused && !selling && !query.trim() && p.premiumServicesVersion >= 1 && onPremiumService && (
        <PremiumServices player={p} busy={busy} blocked={blocked} onBlocked={onBlocked} onAction={onPremiumService} />
      )}
      {tab !== "sell" && (
        <ul
          className={`mart-list${preview ? " compact-item-list" : ""}${organize ? preview ? " item-group-list" : " item-group-list legacy-item-groups" : ""}`}
          ref={itemsRef}
          aria-label={focused ? "Selected TM" : searchingAll && !notOwned ? "Shop search results" : MART_CATEGORIES.find(([id]) => id === prefs.category)?.[1]}
        >
          {!buyRows.length && (
            <li className="muted mart-empty">
              {focused ? "This TM is no longer stocked." : notOwned ? (query.trim() ? "No matching items you don’t own." : "You already own everything currently stocked.") : query.trim() ? searchingAll ? "No matching items. Try another search." : "No matching items. Try another search or category." : prefs.category !== "all" ? "No available items in this category. Choose another category." : "No items unlocked yet."}
            </li>
          )}
          {listedRows.map(({ row: it, header, rowProps }) => {
            const { max, reason } = buyable(it);
            const poor = !(it.oneTime && it.owned) && !unlimited && money < it.price;
            const expanded = preview && inline?.id === it.id;
            const quantity = Math.min(inline?.quantity || 1, Math.max(1, max));
            const tmMove = TM_MOVES[it.id] ? catalog.moves[TM_MOVES[it.id]] : null;
            const owned = it.id === "ticket" ? (p.simulated ? "∞" : p.tickets || 0) : ownedCount(p, it.id);
            const price = it.oneTime && owned ? "Reusable" : formatMoney(it.price);
            const total = formatMoney(unlimited ? 0 : it.price * quantity);
            const inlineId = `${listId}-inline-${it.id}`;
            const ownedId = `${listId}-owned-${it.id}`, priceId = `${listId}-price-${it.id}`;
            const Summary = focused ? "div" : "button";
            return (
              <React.Fragment key={it.id}>
              {header && <ItemGroupHeading as="li" {...header} />}
              <li
                {...(organize ? rowProps : {})}
                className={preview ? "mart-card compact-item-entry" : "panel inventory-item mart-card"}
                data-item-id={it.id}
                data-expanded={preview ? expanded : undefined}
              >
                {preview ? (
                  <Summary
                    className="compact-item-summary"
                    {...(!focused && {
                      type: "button",
                      "data-press-style": "content",
                      disabled: busy,
                      "aria-label": `${expanded ? "Close" : "Select"} ${it.name}`,
                      "aria-describedby": `${ownedId} ${priceId}`,
                      "aria-expanded": expanded,
                      "aria-controls": expanded ? inlineId : undefined,
                      onPointerDown: e => {
                        // Let the click land before the keyboard closes and shifts the row.
                        if (document.activeElement === searchField.current) e.preventDefault();
                      },
                      onClick: () => act(() => {
                        searchField.current?.blur();
                        markItemSeen(p, it.id);
                        setPurchaseError("");
                        clearReceipt();
                        setInline(expanded ? null : { id: it.id, quantity: 1 });
                      }),
                    })}
                  >
                    <span className="compact-item-face" data-press-content>
                    <span className="compact-item-icon"><ItemIcon fitted id={it.id} size={26} /></span>
                    <span className="compact-item-name">
                      <strong>{it.name} {isNewItem(it.id) && <NewItemBadge />}</strong>
                      <small id={ownedId} className="compact-item-caption">
                        {it.oneTime ? (owned ? "Unlocked" : "One-time unlock") : `×${owned} owned`}{organize && it.limit ? ` · ${it.remaining} left` : ""}
                        {receipt?.id === it.id && <span key={receipt.key} role="status" className="trade-receipt">✓{!it.oneTime && ` +${receipt.quantity}`}</span>}
                      </small>
                    </span>
                    <span className={`compact-item-meta${poor ? " is-short" : ""}`}>
                      <span id={priceId}>{price}</span>
                      {!focused && <Icon name={expanded ? "down" : "chevron"} size={14} />}
                    </span>
                    </span>
                  </Summary>
                ) : (
                  <>
                    <ItemIcon fitted id={it.id} size={40} />
                    <div className="mart-row-text">
                      <strong>
                        {it.name} {isNewItem(it.id) && <NewItemBadge />}
                        {it.limit && <span className="mart-limit"> {it.limit}</span>}
                      </strong>
                      <small className="mart-owned">{it.oneTime ? (owned ? "Unlocked" : "One-time unlock") : `Owned: ${owned}`}</small>
                      <span className={`mart-price${poor ? " is-short" : ""}`}>{price}</span>
                      {reason && <small>{reason}</small>}
                    </div>
                    <button
                      className="btn primary mart-buy"
                      type="button"
                      disabled={busy || max < 1}
                      aria-label={it.oneTime ? (owned ? `${it.name} already unlocked` : `Unlock ${it.name}, ${price}`) : `Buy ${it.name}, ${price} each`}
                      onClick={() => act(() => {
                        markItemSeen(p, it.id);
                        setSheet({
                          kind: "buy", id: it.id, name: it.name, text: it.text,
                          oneTime: it.oneTime, owned: it.owned, unit: it.price, max, quantity: 1,
                        });
                      })}
                    >{it.oneTime ? (owned ? "Unlocked" : "Unlock") : "Buy"}</button>
                  </>
                )}
                {expanded && (
                  <section id={inlineId} className="compact-item-detail mart-preview-inline" aria-label={`Buy ${it.name}`}>
                    {tmMove && <p><strong>{tmMove.name}</strong> · {tmMove.type} type</p>}
                    {it.text && <p className="muted">{it.text}</p>}
                    {tmMove && descriptions[TM_MOVES[it.id]] && <p className="muted">{descriptions[TM_MOVES[it.id]]}</p>}
                    {it.limit && <p className="mart-preview-limit muted">{it.limit}{Number.isFinite(it.remaining) ? ` · ${it.remaining} left` : ""}</p>}
                    {focused && blocked && <p className="muted">Finish the battle to shop.</p>}
                    {reason ? <p className="muted">{reason}</p> : poor && <p className="muted">You need {formatMoney(it.price - money)} more to buy {tmListing ? "this TM" : "this item"}.</p>}
                    <div className="mart-preview-purchase">
                      {!it.oneTime && <div className="mart-preview-quantity">
                        <Stepper name={it.name} value={quantity} max={max} busy={busy || max < 1}
                          onChange={value => setInline({ id: it.id, quantity: value })} />
                        {max > 1 && <button type="button" className="btn secondary" disabled={busy || quantity >= max}
                          onClick={() => setInline({ id: it.id, quantity: max })}>Max</button>}
                      </div>}
                      <button type="button" className="btn primary" disabled={busy || max < 1 || (focused && blocked)}
                        aria-busy={(pendingTrade?.id === it.id && !pendingTrade.sell) || undefined}
                        aria-label={pendingTrade?.id === it.id && !pendingTrade.sell ? "Buying…" : it.oneTime ? (owned ? `${it.name} already unlocked` : `Unlock ${it.name} now, ${total}`) : `Buy ${quantity} now, ${total}`} onClick={() => tradeNow(it.id, quantity)}>
                        {pendingTrade?.id === it.id && !pendingTrade.sell ? "Buying…" : <>{it.oneTime ? (owned ? "Unlocked" : "Unlock") : "Buy"}{!it.oneTime || !owned ? <span>{total}</span> : null}</>}
                      </button>
                    </div>
                    {purchaseError && <p className="mart-preview-error" role="alert">{purchaseError}</p>}
                  </section>
                )}
              </li>
              </React.Fragment>
            );
          })}
        </ul>
      )}
      {tab === "sell" && (
        <ul className="mart-list" aria-label="Sell">
          {!sellRows.length && (
            <li className="muted mart-empty">
              {query.trim()
                ? "No matching items."
                : "Nothing to sell. Items sell for half their price."}
            </li>
          )}
          {sellRows.map((r) => (
            <li
              key={r.id}
              className="panel inventory-item mart-card"
              data-item-id={r.id}
            >
              <ItemIcon fitted id={r.id} size={40} />
              <div className="mart-row-text">
                <strong>{r.name}</strong>
                <span className="mart-price">
                  {formatMoney(sellPrice(r.id))}
                </span>
              </div>
              <button
                className="btn secondary mart-buy"
                type="button"
                disabled={busy}
                aria-label={`Sell ${r.name}, ${formatMoney(sellPrice(r.id))} each`}
                onClick={() =>
                  act(() =>
                    setSheet({
                      kind: "sell",
                      id: r.id,
                      name: r.name,
                      text: ITEMS[r.id]?.text,
                      unit: sellPrice(r.id),
                      max: r.owned,
                      quantity: 1,
                    }),
                  )
                }
              >
                Sell
              </button>
            </li>
          ))}
        </ul>
      )}
      {sheet &&
            <ActionReviewDialog className="buy-confirm mart-sheet" titleId="mart-sheet-title"
              busy={busy || !!pendingTrade} onDismiss={closeTradeSheet}>
              <div className="buy-confirm-item">
                <ItemIcon fitted id={sheet.id} size={48} />
                <div>
                  <h2 id="mart-sheet-title">
                    {sheet.name}
                    {sheet.kind === "buy" && !sheet.oneTime &&
                      ` x${unlimited && sheet.id === "ticket" ? "∞" : sheet.owned}`}
                  </h2>
                  {sheet.kind === "buy" && TM_MOVES[sheet.id] && catalog.moves[TM_MOVES[sheet.id]] && <p className="mart-tm-move"><strong>{catalog.moves[TM_MOVES[sheet.id]].name}</strong> · {catalog.moves[TM_MOVES[sheet.id]].type} type</p>}
                  {sheet.text && <p className="muted">{sheet.text}</p>}
                  {TM_MOVES[sheet.id] && descriptions[TM_MOVES[sheet.id]] && <p className="muted">{descriptions[TM_MOVES[sheet.id]]}</p>}
                </div>
              </div>
              <div className="mart-sheet-qty">
                {!sheet.oneTime && <Stepper
                  name={sheet.name}
                  value={sheet.quantity}
                  max={sheet.max}
                  busy={busy}
                  onChange={(quantity) => setSheet({ ...sheet, quantity })}
                />}
                <strong>{formatMoney(sheet.unit * sheet.quantity)}</strong>
              </div>
              {!unlimited && (
                <dl className="buy-confirm-balance">
                  {sheet.kind === "sell" && (
                    <div>
                      <dt>You own</dt>
                      <dd>×{sheet.max}</dd>
                    </div>
                  )}
                  <div>
                    <dt>Your money</dt>
                    <dd>{formatMoney(money)}</dd>
                  </div>
                  <div>
                    <dt>After this</dt>
                    <dd>
                      {formatMoney(
                        sheet.kind === "buy"
                          ? money - sheet.unit * sheet.quantity
                          : money + sheet.unit * sheet.quantity,
                      )}
                    </dd>
                  </div>
                </dl>
              )}
              <div className="action-review-row">
                <button
                  type="button"
                  data-review-cancel=""
                  className="btn secondary"
                  disabled={busy || !!pendingTrade}
                  onClick={closeTradeSheet}
                >
                  Cancel
                </button>
                <button
                  className="btn primary"
                  disabled={busy || !!pendingTrade}
                  aria-busy={!!pendingTrade || undefined}
                  type="button"
                  onClick={() => tradeNow(sheet.id, sheet.quantity, sheet.kind === "sell", true)}
                >
                  {pendingTrade ? (sheet.kind === "buy" ? "Buying…" : "Selling…") : `${sheet.kind === "buy" ? "Buy" : "Sell"} ${sheet.quantity}`}
                </button>
              </div>
              {purchaseError && <p className="mart-preview-error" role="alert">{purchaseError}</p>}
            </ActionReviewDialog>}
    </Frame>
  );
}
export { martName };
