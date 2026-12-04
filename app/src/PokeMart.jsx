import { catalog } from "../shared/game-data.js";
import descriptions from "./move-descriptions.json";
import { TM_MOVES } from "../shared/mart.js";
import { ticketCapacity } from "../shared/ticket-capacity.js";
import { MART_CATEGORIES, MART_SORTS, martCategoryMatches, sortMartRows } from "../shared/mart-browse.js";
import { readMartPreferences, writeMartPreferences } from "./mart-preferences";
import NewItemBadge from "./NewItemBadge";
import { useItemNewness, markItemSeen } from "./item-newness";
import { sound, cue } from "./polish";
import { STACK_MAX } from "../shared/stack.js";
import React, { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { martView, ownedCount, sellable, martName, martPurchaseRoom } from "../shared/mart.js";
import { sellPrice } from "../shared/mart-data.js";
import { ITEMS } from "../shared/items.js";
import { formatMoney } from "../shared/money.js";
import { MART_BASKET_MAX_LINES } from "../shared/mart-basket.js";
import { useMenuPreview } from "./menu-preview.jsx";
import "./mart-menu-preview.css";
import { BackButton, SwipePage, AppSelect } from "./ui";
import { Icon } from "./art";
import { ItemIcon } from "./item-art";
import { HoldButton, QuantityValue } from "./quantity";

const BALLS = [
  ["basic", "Poké Ball"],
  ["great", "Great Ball"],
  ["ultra", "Ultra Ball"],
];

function Stepper({ name, value, max, onChange, busy }) {
  return (
    <div
      className="quantity-stepper"
      role="group"
      aria-label={`${name} quantity`}
    >
      <HoldButton
        className="icon-button"
        aria-label={`Decrease ${name} quantity`}
        disabled={busy || value <= 1}
        onStep={() => onChange(value - 1)}
      >
        <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
          <path d="M2 6h8" />
        </svg>
      </HoldButton>
      <QuantityValue label={`${name} quantity`} prefix="×" value={value} max={max} disabled={busy} onChange={onChange} />
      <HoldButton
        className="icon-button"
        aria-label={`Increase ${name} quantity`}
        disabled={busy || value >= max}
        onStep={() => onChange(value + 1)}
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
  const TicketTag = onTickets ? "button" : "span";
  return (
    <span className={`wallet-pills ${className}`.trim()}>
      {showMoney && <MoneyPill
        money={p?.money}
        simulated={p?.simulated}
        onClick={onMart}
        className="header-pill"
      />}
      <TicketTag
        type={onTickets ? "button" : undefined}
        className="ticket-pill header-pill"
        disabled={onTickets ? !!p?.simulated : undefined}
        onClick={onTickets}
        aria-label={`${p?.simulated ? "Unlimited" : (p?.tickets ?? 0)} expedition tickets${onTickets ? ", buy more in the Poké Mart" : ""}`}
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

export default function PokeMart({
  player: p,
  online = false,
  busy,
  blocked,
  onBlocked,
  back,
  backLabel = "Back",
  initialSection = "all",
  navigation,
  onBuy,
  onCheckout,
  onSell,
}) {
  const preview = useMenuPreview();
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
  const [inline, setInline] = useState(null);
  const [basket, setBasket] = useState({});
  const [review, setReview] = useState(false);
  const [purchaseError, setPurchaseError] = useState("");
  const submitting = useRef(false);
  const basketHeading = useRef(null);
  const reviewing = preview && review && !selling;
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const searchField = useRef(null);
  const searchToggle = useRef(null);
  useLayoutEffect(() => {
    if (searchOpen) searchField.current?.focus({ preventScroll: true });
  }, [searchOpen]);
  useLayoutEffect(() => {
    if (reviewing) basketHeading.current?.focus();
  }, [reviewing]);
  const closeSearch = () => {
    searchToggle.current?.focus({ preventScroll: true });
    setSearchOpen(false);
    setQuery("");
  };
  const matches = (item) =>
    item.name.toLowerCase().includes(query.trim().toLowerCase());
  const money = p.money || 0;
  const unlimited = p.simulated && (!preview || !p.finiteSupplies);
  const act = (fn) => (blocked ? onBlocked?.() : fn());

  const stocked = sections.flatMap(section => section.items).filter(item =>
    !item.lock && p.itemUnlocks?.[item.id] !== false &&
    !(online && !p.itemUnlocks && item.id === "evresetband"),
  );
  const searchingAll = preview && searchOpen && !!query.trim();
  const buyRows = sortMartRows(
    stocked.filter(item => (searchingAll || (prefs.category === "new"
      ? isNewItem(item.id) : martCategoryMatches(item.id, prefs.category))) && matches(item)),
    prefs.sort, p.itemUsage, prefs.category === "all",
  );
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
  // How many of an item can be bought right now, and why not when it's none.
  const buyable = (it) => {
    if (preview && p.simulated && it.id === "ticket") return { max: 0, reason: "Unlimited tickets" };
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
  };

  const basketRows = preview ? Object.entries(basket).map(([id, quantity]) => {
    const stock = stocked.find(item => item.id === id);
    const max = stock ? buyable(stock).max : 0;
    const unit = stock?.price ?? 0;
    return { id, quantity, max, unit, name: stock?.name || martName(id) };
  }) : [];
  const basketCount = basketRows.reduce((n, it) => n + it.quantity, 0);
  const basketTotal = unlimited ? 0 : basketRows.reduce((n, it) => n + it.quantity * it.unit, 0);
  const staleBasket = basketRows.some(it => it.quantity > it.max);
  const shortBasket = !unlimited && basketTotal > money;
  const roomInBasket = (it, max) => {
    if (!basket[it.id] && basketRows.length >= MART_BASKET_MAX_LINES) return 0;
    return Math.max(0, Math.min(max - (basket[it.id] || 0),
      unlimited ? STACK_MAX : Math.floor((money - basketTotal) / it.price)));
  };
  const changeBasket = (id, quantity) => {
    setBasket(previous => {
      if (quantity > 0) return { ...previous, [id]: quantity };
      const next = { ...previous };
      delete next[id];
      return next;
    });
    setPurchaseError("");
  };
  const showBasket = () => {
    setInline(null);
    setPurchaseError("");
    searchField.current?.blur();
    setReview(true);
  };
  const closeBasket = () => { setReview(false); setPurchaseError(""); };
  const buyNow = (id, quantity) => act(async () => {
    if (submitting.current) return;
    submitting.current = true;
    setPurchaseError("");
    try {
      const result = await onBuy(id, quantity);
      if (result?.ok) {
        cue("coin");
        setInline(previous => previous?.id === id ? null : previous);
      } else if (result?.error) setPurchaseError(result.error);
    } finally {
      submitting.current = false;
    }
  });
  const checkout = () => act(async () => {
    if (submitting.current || !onCheckout || staleBasket || shortBasket || !basketRows.length) return;
    submitting.current = true;
    setPurchaseError("");
    try {
      const result = await onCheckout(basketRows.map(({ id, quantity }) => ({ item: id, quantity })));
      if (result?.ok) {
        cue("coin");
        setBasket({});
        setReview(false);
      } else if (result?.error) setPurchaseError(result.error);
    } finally {
      submitting.current = false;
    }
  });
  const backFromMart = reviewing ? closeBasket : back;
  const countLabel = `${basketCount} ${basketCount === 1 ? "item" : "items"}`;

  return (
    <SwipePage back={backFromMart} className={`poke-mart${preview ? " mart-menu-preview" : ""}`}>
      <div className="items-sticky">
      <header className="subpage-heading wallet-heading">
        {backFromMart && <BackButton label={reviewing ? "Back to shop" : backLabel} onClick={backFromMart} />}
        <h1 className="page-title">
          <Icon name="bag" size={26} />
          Items
        </h1>
        <WalletPills player={p} />
      </header>
      {navigation}
      </div>
      {preview && !selling && !reviewing && (
        <div className="mart-preview-basket-entry">
          <button type="button" className="btn secondary" onClick={showBasket}>
            <Icon name="bag" size={16} /> <span>Basket{basketCount > 0 && ` · ${countLabel}`}</span>
          </button>
        </div>
      )}
      {!reviewing && <div className="mart-toolbar">
        <div className="mart-toolbar-content" data-search-open={searchOpen}>
          <div className="mart-browse-controls" inert={searchOpen}>
            <AppSelect label="Sort items" hideLabel compactDisplay={{alphabetical:"A–Z", "price-high":"₽↓", "price-low":"₽↑", "most-used":"Used"}[prefs.sort]} value={prefs.sort} onChange={e => changePreferences({sort:e.target.value})}>
              {MART_SORTS.map(([id,label]) => <option key={id} value={id}>{label}</option>)}
            </AppSelect>
            <AppSelect label="Item category" hideLabel value={prefs.category} disabled={selling} onChange={e => changePreferences({category:e.target.value})}>
              {MART_CATEGORIES.map(([id,label]) => <option key={id} value={id}>{label}</option>)}
            </AppSelect>
            <button type="button" className="btn secondary mart-sell-toggle" aria-label={selling ? "Back to shop" : "Sell items"} aria-pressed={selling} onClick={() => { setSelling(!selling); setSheet(null); setInline(null); setPurchaseError(""); sound("tick"); }}>{selling ? "Shop" : "Sell"}</button>
          </div>
          <div className="mart-search-panel" inert={!searchOpen}>
            <input
              ref={searchField}
              className="mart-search"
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
          className="btn secondary mart-search-toggle"
          aria-label={searchOpen ? "Close item search" : "Search items"}
          aria-expanded={searchOpen}
          onClick={() => (searchOpen ? closeSearch() : setSearchOpen(true))}
        >
          <Icon name={searchOpen ? "back" : "search"} size={20} />
        </button>
      </div>}
      {reviewing && (
        <section className="mart-preview-review" aria-labelledby="mart-preview-basket-title">
          <div className="mart-preview-review-heading">
            <h2 id="mart-preview-basket-title" ref={basketHeading} tabIndex={-1}>Basket</h2>
            <button type="button" className="btn secondary" onClick={closeBasket}>Keep shopping</button>
          </div>
          {!basketRows.length && <p className="muted">Your basket is empty. Open an item in the shop to add it.</p>}
          {basketRows.length > 0 && (
            <>
              <ul className="mart-list" aria-label="Items in your basket">
                {basketRows.map(it => (
                  <li className="panel mart-preview-line" key={it.id}>
                    <ItemIcon id={it.id} size={32} />
                    <div>
                      <strong>{it.name}</strong>
                      <small className="muted">×{it.quantity} · {unlimited ? "Free" : it.unit ? formatMoney(it.quantity * it.unit) : "Unavailable"}</small>
                      {it.quantity > it.max && (
                        <small className="mart-preview-error">
                          {it.max > 0 ? `Only ${it.max} available right now. Reduce the quantity.` : "Unavailable right now. Remove it to check out."}
                        </small>
                      )}
                    </div>
                    <div className="mart-preview-line-actions">
                      {it.max > 0 && <Stepper
                        name={it.name}
                        value={it.quantity}
                        max={unlimited ? it.max : Math.max(it.quantity, Math.min(it.max, Math.floor((money - basketTotal + it.unit * it.quantity) / it.unit)))}
                        busy={busy}
                        onChange={quantity => changeBasket(it.id, quantity)}
                      />}
                      <button className="btn secondary" type="button" aria-label={`Remove ${it.name} from basket`} disabled={busy} onClick={() => changeBasket(it.id, 0)}>Remove</button>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="panel mart-preview-summary">
                <div>
                  <strong>{formatMoney(basketTotal)} total · {countLabel}</strong>
                  {!unlimited && !shortBasket && <small className="muted">{formatMoney(money - basketTotal)} left after buying</small>}
                </div>
                <button className="btn primary" type="button" disabled={busy || staleBasket || shortBasket || !onCheckout} onClick={checkout}>
                  Checkout · {formatMoney(basketTotal)}
                </button>
                {shortBasket && <p className="mart-preview-error">The basket costs more than your current balance. Reduce a quantity or remove an item.</p>}
                {purchaseError && <p className="mart-preview-error" role="alert">{purchaseError}</p>}
              </div>
            </>
          )}
        </section>
      )}
      {selling && <div className="mart-mode-row"><span>Sell from your Bag</span></div>}
      {!reviewing && tab !== "sell" && (
        <ul
          className="mart-list"
          ref={itemsRef}
          aria-label={searchingAll ? "Shop search results" : MART_CATEGORIES.find(([id]) => id === prefs.category)?.[1]}
        >
          {!buyRows.length && (
            <li className="muted mart-empty">
              {query.trim() ? searchingAll ? "No matching items. Try another search." : "No matching items. Try another search or category." : prefs.category !== "all" ? "No available items in this category. Choose another category." : "No items unlocked yet."}
            </li>
          )}
          {buyRows.map((it) => {
            const { max, reason } = buyable(it);
            const poor = !unlimited && money < it.price;
            const expanded = preview && inline?.id === it.id;
            const quantity = Math.min(inline?.quantity || 1, Math.max(1, max));
            const basketRoom = expanded ? roomInBasket(it, max) : 0;
            const tmMove = TM_MOVES[it.id] ? catalog.moves[TM_MOVES[it.id]] : null;
            return (
              <li
                key={it.id}
                className={`panel inventory-item mart-card${it.id === (buyRows.some((row) => row.id === "centervoucher") ? "centervoucher" : "ticket") && tab === "all" && buyRows.length > 1 ? " mart-travel" : ""}`}
                data-item-id={it.id}
              >
                <ItemIcon id={it.id} size={preview ? 30 : 40} />
                <div className="mart-row-text">
                  <strong>
                    {it.name} {isNewItem(it.id) && <NewItemBadge />}
                    {it.limit && <span className="mart-limit"> {it.limit}</span>}
                  </strong>
                  <small className="mart-owned">Owned: {it.id === "ticket" ? (p.tickets || 0) : ownedCount(p, it.id)}</small>
                  <span className={`mart-price${poor ? " is-short" : ""}`}>
                    {formatMoney(it.price)}
                  </span>
                  {reason && <small>{reason}</small>}
                </div>
                <button
                  className="btn primary mart-buy"
                  type="button"
                  disabled={busy || (!expanded && max < 1)}
                  aria-label={preview ? `${expanded ? "Close" : "Select"} ${it.name}` : `Buy ${it.name}, ${formatMoney(it.price)} each`}
                  aria-expanded={preview ? expanded : undefined}
                  aria-controls={expanded ? `mart-inline-${it.id}` : undefined}
                  onPointerDown={e => {
                    // Keeping search focused until click prevents the keyboard chrome from returning
                    // under the pointer and moving the row between press and release.
                    if (preview && document.activeElement === searchField.current) e.preventDefault();
                  }}
                  onClick={() =>
                    act(() => {
                      if (preview) {
                        searchField.current?.blur();
                        markItemSeen(p, it.id);
                        setPurchaseError("");
                        setInline(expanded ? null : { id: it.id, quantity: 1 });
                        return;
                      }
                      markItemSeen(p, it.id);
                      setSheet({
                        kind: "buy",
                        id: it.id,
                        name: it.name,
                        text: it.text,
                        owned: it.owned,
                        unit: it.price,
                        max,
                        quantity: 1,
                      });
                    })
                  }
                >
                  {preview ? <Icon name={expanded ? "up" : "down"} size={18} /> : "Buy"}
                </button>
                {expanded && (
                  <section id={`mart-inline-${it.id}`} className="mart-preview-inline" aria-label={`Buy ${it.name}`}>
                    {tmMove && <p><strong>{tmMove.name}</strong> · {tmMove.type} type</p>}
                    {it.text && <p className="muted">{it.text}</p>}
                    {tmMove && descriptions[TM_MOVES[it.id]] && <p className="muted">{descriptions[TM_MOVES[it.id]]}</p>}
                    <div className="mart-preview-quantity">
                      <Stepper name={it.name} value={quantity} max={max} busy={busy || max < 1}
                        onChange={value => setInline({ id: it.id, quantity: value })} />
                      <button type="button" className="btn secondary" disabled={busy || quantity >= max} onClick={() => setInline({ id: it.id, quantity: max })}>Max</button>
                    </div>
                    <div className="mart-preview-totals">
                      <strong>{formatMoney(unlimited ? 0 : it.price * quantity)} total</strong>
                      {!unlimited && max > 0 && <small className="muted">{formatMoney(money - it.price * quantity)} left after buying</small>}
                    </div>
                    <div className="mart-preview-actions">
                      <button type="button" className="btn secondary" disabled={busy || quantity > basketRoom} onClick={() => changeBasket(it.id, (basket[it.id] || 0) + quantity)}>
                        Add {quantity} to basket
                      </button>
                      <button type="button" className="btn primary" disabled={busy || max < 1} onClick={() => buyNow(it.id, quantity)}>
                        Buy {quantity} now
                      </button>
                    </div>
                    <div className="mart-preview-feedback" role="status">
                      {basket[it.id] > 0 && <small>{basket[it.id]} in basket</small>}
                      {quantity > basketRoom && max > 0 && <small>{basketRoom > 0 ? `Add up to ${basketRoom} with the current basket.` : "No room in the basket at this quantity or balance."}</small>}
                    </div>
                    {purchaseError && <p className="mart-preview-error" role="alert">{purchaseError}</p>}
                  </section>
                )}
              </li>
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
              <ItemIcon id={r.id} size={40} />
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
        createPortal(
          <div
            className="modal-backdrop"
            onClick={(e) => e.target === e.currentTarget && setSheet(null)}
          >
            <SwipePage
              back={() => setSheet(null)}
              className="panel modal buy-confirm mart-sheet"
              role="dialog"
              aria-modal="true"
              aria-labelledby="mart-sheet-title"
            >
              <div className="buy-confirm-item">
                <ItemIcon id={sheet.id} size={48} />
                <div>
                  <h2 id="mart-sheet-title">
                    {sheet.name}
                    {sheet.kind === "buy" &&
                      ` x${unlimited && sheet.id === "ticket" ? "∞" : sheet.owned}`}
                  </h2>
                  {sheet.kind === "buy" && TM_MOVES[sheet.id] && catalog.moves[TM_MOVES[sheet.id]] && <p className="mart-tm-move"><strong>{catalog.moves[TM_MOVES[sheet.id]].name}</strong> · {catalog.moves[TM_MOVES[sheet.id]].type} type</p>}
                  {sheet.text && <p className="muted">{sheet.text}</p>}
                  {TM_MOVES[sheet.id] && descriptions[TM_MOVES[sheet.id]] && <p className="muted">{descriptions[TM_MOVES[sheet.id]]}</p>}
                </div>
              </div>
              <div className="mart-sheet-qty">
                <Stepper
                  name={sheet.name}
                  value={sheet.quantity}
                  max={sheet.max}
                  busy={busy}
                  onChange={(quantity) => setSheet({ ...sheet, quantity })}
                />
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
              <div className="button-row">
                <button
                  className="btn secondary"
                  onClick={() => setSheet(null)}
                >
                  Cancel
                </button>
                <button
                  className="btn primary"
                  disabled={busy}
                  autoFocus
                  onClick={() => {
                    const s = sheet;
                    setSheet(null);
                    cue(s.kind === "buy" ? "coin" : "sell");
                    (s.kind === "buy" ? onBuy : onSell)(s.id, s.quantity);
                  }}
                >
                  {sheet.kind === "buy" ? "Buy" : "Sell"} {sheet.quantity}
                </button>
              </div>
            </SwipePage>
          </div>,
          document.body,
        )}
    </SwipePage>
  );
}
export { martName };
