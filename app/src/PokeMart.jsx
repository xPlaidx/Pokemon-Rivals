import { sound, cue } from "./polish";
import { STACK_MAX } from "../shared/stack.js";
import React, { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { martView, ownedCount, sellable, martName } from "../shared/mart.js";
import { sellPrice } from "../shared/mart-data.js";
import { ITEMS } from "../shared/items.js";
import { formatMoney } from "../shared/money.js";
import { BackButton, SwipePage } from "./ui";
import { Icon } from "./art";
import { ItemIcon } from "./item-art";

const TABS = [
  { id: "all", name: "All" },
  { id: "tms", name: "TMs" },
  { id: "vitamins", name: "Vitamins" },
  { id: "sell", name: "Sell" },
];
// All puts the ticket first, followed by stock in section order.
const ALL_ORDER = [
  "travel",
  "balls",
  "medicine",
  "battle",
  "evolution",
  "held",
  "vitamins",
  "tms",
];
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
      <button
        className="icon-button"
        type="button"
        aria-label={`Decrease ${name} quantity`}
        disabled={busy || value <= 1}
        onClick={() => onChange(value - 1)}
      >
        <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
          <path d="M2 6h8" />
        </svg>
      </button>
      <output aria-label={`${name} quantity`}>×{value}</output>
      <button
        className="icon-button"
        type="button"
        aria-label={`Increase ${name} quantity`}
        disabled={busy || value >= max}
        onClick={() => onChange(value + 1)}
      >
        <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
          <path d="M2 6h8M6 2v8" />
        </svg>
      </button>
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
          {!p?.simulated && <span className="ticket-max">/10</span>}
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
  const sections = martView(p);
  const [tab, setTab] = useState(
    TABS.some((t) => t.id === initialSection) ? initialSection : "all",
  );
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

  const bySection = Object.fromEntries(sections.map((s) => [s.id, s.items]));
  const buyRows = (
    tab === "all"
      ? ALL_ORDER.flatMap((id) => bySection[id] || []).sort(
          (a, b) => Number(b.id === "ticket") - Number(a.id === "ticket"),
        )
      : bySection[tab] || []
  ).filter((item) => !item.lock && p.itemUnlocks?.[item.id] !== false && !(online && !p.itemUnlocks && item.id === "evresetband") && matches(item));
  const sellRows =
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
        ].filter((r) => r.owned > 0 && sellable(r.id) && matches(r))
      : [];
  // How many of an item can be bought right now, and why not when it's none.
  const buyable = (it) => {
    const cap = it.id === "ticket" ? 10 : STACK_MAX;
    const max = Math.max(
      0,
      Math.min(
        it.remaining,
        cap - it.owned,
        unlimited ? STACK_MAX : Math.floor(money / it.price),
      ),
    );
    const reason =
      unlimited && it.id === "ticket"
        ? null
        : it.owned >= cap
          ? it.id === "ticket"
            ? "Ticket wallet full"
            : "Bag full"
          : !it.remaining
            ? "Limit reached"
            : !unlimited && money < it.price
              ? null // the price shows in red instead
              : null;
    return { max, reason };
  };

  return (
    <SwipePage back={back} className="poke-mart">
      <header className="subpage-heading wallet-heading">
        {back && <BackButton label={backLabel} onClick={back} />}
        <h1 className="page-title">
          <Icon name="bag" size={26} />
          Items
        </h1>
        <WalletPills player={p} />
      </header>
      {navigation}
      <div className="mart-toolbar">
        <div className="mart-toolbar-content" data-search-open={searchOpen}>
          <nav
            className="mart-tabs"
            aria-label="Poké Mart sections"
            inert={searchOpen}
          >
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={tab === t.id ? "active" : ""}
                aria-pressed={tab === t.id}
                onClick={() => {
                  sound("tick");
                  setTab(t.id);
                }}
              >
                {t.name}
              </button>
            ))}
          </nav>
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
          <Icon name={searchOpen ? "close" : "search"} size={20} />
        </button>
      </div>
      {tab !== "sell" && (
        <ul
          className="mart-list"
          aria-label={TABS.find((t) => t.id === tab)?.name}
        >
          {!buyRows.length && (
            <li className="muted mart-empty">
              {query.trim() ? "No matching items." : "No items unlocked yet."}
            </li>
          )}
          {buyRows.map((it) => {
            const { max, reason } = buyable(it);
            const poor = !unlimited && money < it.price;
            return (
              <li
                key={it.id}
                className={`panel inventory-item mart-card${it.id === "ticket" && tab === "all" && buyRows.length > 1 ? " mart-travel" : ""}`}
                data-item-id={it.id}
              >
                <ItemIcon id={it.id} size={40} />
                <div className="mart-row-text">
                  <strong>
                    {it.name}
                    {it.limit && <span className="mart-limit"> {it.limit}</span>}
                  </strong>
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
                    act(() =>
                      setSheet({
                        kind: "buy",
                        id: it.id,
                        name: it.name,
                        text: it.text,
                        owned: it.owned,
                        unit: it.price,
                        max,
                        quantity: 1,
                      }),
                    )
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
                  {sheet.text && <p className="muted">{sheet.text}</p>}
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
