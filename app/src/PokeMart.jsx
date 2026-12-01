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
import { itemAvailable } from "../shared/region-content.js";
import { formatMoney } from "../shared/money.js";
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
  onSell,
}) {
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
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const searchField = useRef(null);
  const searchToggle = useRef(null);
  useLayoutEffect(() => {
    if (searchOpen) searchField.current?.focus({ preventScroll: true });
  }, [searchOpen]);
  const closeSearch = () => {
    searchToggle.current?.focus({ preventScroll: true });
    setSearchOpen(false);
    setQuery("");
  };
  const matches = (item) =>
    item.name.toLowerCase().includes(query.trim().toLowerCase());
  const money = p.money || 0;
  const unlimited = p.simulated;
  const act = (fn) => (blocked ? onBlocked?.() : fn());

  const buyRows = sortMartRows(
    sections.flatMap(section => section.items).filter(item =>
      !item.lock && p.itemUnlocks?.[item.id] !== false &&
      !(online && !p.itemUnlocks && item.id === "evresetband") &&
      (prefs.category === "new" ? isNewItem(item.id) : martCategoryMatches(item.id, prefs.category)) && matches(item)),
    prefs.sort, p.itemUsage, prefs.category === "all",
  );
  // HMs are earned, never sold, but the TM filter lists the ones you own so every machine is in one place.
  const hmRows = prefs.category === "tm" && !selling
    ? sortMartRows(
        Object.entries(ITEMS)
          .filter(([id, i]) => i.kind === "hm" && (p.items?.[id] || 0) > 0 && itemAvailable(p, id))
          .map(([id, i]) => ({ id, name: i.name, text: i.text, price: 0, owned: p.items[id], hm: true }))
          .filter(matches),
        prefs.sort, p.itemUsage)
    : [];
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

  return (
    <SwipePage back={back} className="poke-mart">
      <div className="items-sticky">
      <header className="subpage-heading wallet-heading">
        {back && <BackButton label={backLabel} onClick={back} />}
        <h1 className="page-title">
          <Icon name="bag" size={26} />
          Items
        </h1>
        <WalletPills player={p} />
      </header>
      {navigation}
      </div>
      <div className="mart-toolbar">
        <div className="mart-toolbar-content" data-search-open={searchOpen}>
          <div className="mart-browse-controls" inert={searchOpen}>
            <AppSelect label="Sort items" hideLabel compactDisplay={{alphabetical:"A–Z", "price-high":"₽↓", "price-low":"₽↑", "most-used":"Used"}[prefs.sort]} value={prefs.sort} onChange={e => changePreferences({sort:e.target.value})}>
              {MART_SORTS.map(([id,label]) => <option key={id} value={id}>{label}</option>)}
            </AppSelect>
            <AppSelect label="Item category" hideLabel value={prefs.category} disabled={selling} onChange={e => changePreferences({category:e.target.value})}>
              {MART_CATEGORIES.map(([id,label]) => <option key={id} value={id}>{label}</option>)}
            </AppSelect>
            <button type="button" className="btn secondary mart-sell-toggle" aria-label={selling ? "Back to shop" : "Sell items"} aria-pressed={selling} onClick={() => { setSelling(!selling); setSheet(null); sound("tick"); }}>{selling ? "Shop" : "Sell"}</button>
          </div>
          <div className="mart-search-panel" inert={!searchOpen}>
            <input
              ref={searchField}
              className="mart-search"
              type="search"
              aria-label="Filter items"
              placeholder="Search items"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") closeSearch();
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
      </div>
      {selling && <div className="mart-mode-row"><span>Sell from your Bag</span></div>}
      {tab !== "sell" && (
        <ul
          className="mart-list"
          ref={itemsRef}
          aria-label={MART_CATEGORIES.find(([id]) => id === prefs.category)?.[1]}
        >
          {!buyRows.length && !hmRows.length && (
            <li className="muted mart-empty">
              {query.trim() ? "No matching items. Try another search or category." : prefs.category !== "all" ? "No available items in this category. Choose another category." : "No items unlocked yet."}
            </li>
          )}
          {hmRows.map((it) => (
            <li key={it.id} className="panel inventory-item mart-card" data-item-id={it.id}>
              <ItemIcon id={it.id} size={40} />
              <div className="mart-row-text">
                <strong>{it.name}</strong>
                <small className="mart-owned">Owned: {it.owned}</small>
                <small>Earned with Gym badges, not sold. Never used up.</small>
              </div>
            </li>
          ))}
          {buyRows.map((it) => {
            const { max, reason } = buyable(it);
            const poor = !unlimited && money < it.price;
            return (
              <li
                key={it.id}
                className={`panel inventory-item mart-card${it.id === (buyRows.some((row) => row.id === "centervoucher") ? "centervoucher" : "ticket") && tab === "all" && buyRows.length > 1 ? " mart-travel" : ""}`}
                data-item-id={it.id}
              >
                <ItemIcon id={it.id} size={40} />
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
                  disabled={busy || max < 1}
                  aria-label={`Buy ${it.name}, ${formatMoney(it.price)} each`}
                  onClick={() =>
                    act(() => {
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
                  Buy
                </button>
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
