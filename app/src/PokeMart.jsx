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
import React, { useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { martView, ownedCount, sellable, martName, martPurchaseRoom } from "../shared/mart.js";
import { sellPrice } from "../shared/mart-data.js";
import { ITEMS } from "../shared/items.js";
import { formatMoney } from "../shared/money.js";
import { useMenuPreview } from "./menu-preview.jsx";
import "./compact-item-list.css";
import { ItemGroupHeading, useItemGroups } from "./ItemGroups";
import "./mart-menu-preview.css";
import { BackButton, SwipePage, AppSelect } from "./ui";
import { Icon } from "./art";
import { ItemIcon } from "./item-art";
import { itemInfo } from "./ItemInfo";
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
  focusedItem,
  onPurchaseComplete,
  navigation,
  onBuy,
  onSell,
}) {
  const menusPreview = useMenuPreview();
  const focused = !!focusedItem;
  const fromBag = focused && !!back;
  const tmListing = focused && !fromBag;
  const listId = useId();
  const preview = menusPreview || focused;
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
  const unlimited = p.simulated && (!preview || !p.finiteSupplies);
  const act = (fn) => (blocked ? onBlocked?.() : fn());

  const stocked = sections.flatMap(section => section.items).filter(item =>
    !item.lock && p.itemUnlocks?.[item.id] !== false &&
    !(online && !p.itemUnlocks && item.id === "evresetband"),
  );
  const searchingAll = preview && searchOpen && !!query.trim();
  // A direct listing intentionally bypasses the normal Mart filter and sort.
  const focusedStock = focused ? stocked.find(item => item.id === focusedItem) : null;
  const canSellFocused = fromBag && sellable(focusedItem);
  const focusedListing = focusedStock || (fromBag && canSellFocused ? {
    id: focusedItem, name: martName(focusedItem), price: sellPrice(focusedItem), text: itemInfo(focusedItem, p)?.text,
  } : null);
  const buyRows = focused ? (focusedListing ? [focusedListing] : []) : sortMartRows(
    stocked.filter(item => (searchingAll || (prefs.category === "new"
      ? isNewItem(item.id) : martCategoryMatches(item.id, prefs.category))) && matches(item)),
    prefs.sort, p.itemUsage, prefs.category === "all" && prefs.sort !== "type",
  );
  const groupByType = !focused && prefs.category === "all" && prefs.sort === "type";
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

  const tradeNow = (id, quantity, sell = false) => act(async () => {
    if (submitting.current) return;
    submitting.current = true;
    setPurchaseError("");
    try {
      const result = await (sell ? onSell : onBuy)(id, quantity, { reportError: !sell });
      if (result?.ok) {
        cue(sell ? "sell" : "coin");
        if (!sell && onPurchaseComplete) onPurchaseComplete();
        else if (focused) setInline({ id, quantity: 1 });
        else setInline(previous => previous?.id === id ? null : previous);
      } else if (result?.error) setPurchaseError(result.error);
    } finally {
      submitting.current = false;
    }
  });
  return (
    <Frame {...(tmListing ? { "aria-label": "Pokémart listing" } : { back })}
      className={`poke-mart${preview ? " mart-menu-preview" : ""}${focused ? " mart-focused" : ""}`}>
      {fromBag && <header className="subpage-heading wallet-heading">
        <BackButton label={backLabel} onClick={back} />
        <h1 className="page-title">Pokémart</h1>
        <WalletPills player={p} />
      </header>}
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
            <AppSelect label="Item category" hideLabel value={prefs.category} disabled={selling} onChange={e => changePreferences({category:e.target.value})}>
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
      {tab !== "sell" && (
        <ul
          className={`mart-list${preview ? " compact-item-list" : ""}${organize ? preview ? " item-group-list" : " item-group-list legacy-item-groups" : ""}`}
          ref={itemsRef}
          aria-label={focused ? tmListing ? "Selected TM" : "Selected item" : searchingAll ? "Shop search results" : MART_CATEGORIES.find(([id]) => id === prefs.category)?.[1]}
        >
          {!buyRows.length && (
            <li className="muted mart-empty">
              {focused ? tmListing ? "This TM is no longer stocked." : "This item is no longer stocked." : query.trim() ? searchingAll ? "No matching items. Try another search." : "No matching items. Try another search or category." : prefs.category !== "all" ? "No available items in this category. Choose another category." : "No items unlocked yet."}
            </li>
          )}
          {listedRows.map(({ row: it, header, rowProps }) => {
            const sellMax = canSellFocused ? Math.min(STACK_MAX, ownedCount(p, it.id)) : 0;
            const { max: buyMax, reason } = fromBag && !focusedStock
              ? { max: 0, reason: "Not stocked in Pokémart." } : buyable(it);
            const poor = (!fromBag || !!focusedStock) && !unlimited && money < it.price;
            const expanded = preview && inline?.id === it.id;
            // One picker supports either action. Disable only the action whose limit is exceeded.
            const max = Math.max(buyMax, sellMax);
            const quantity = Math.min(inline?.quantity || 1, Math.max(1, max));
            const tmMove = TM_MOVES[it.id] ? catalog.moves[TM_MOVES[it.id]] : null;
            const owned = it.id === "ticket" ? (p.simulated ? "∞" : p.tickets || 0) : ownedCount(p, it.id);
            const price = formatMoney(it.price);
            const total = formatMoney(unlimited ? 0 : it.price * quantity);
            const sellTotal = fromBag ? formatMoney(sellPrice(it.id) * quantity) : null;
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
                        setInline(expanded ? null : { id: it.id, quantity: 1 });
                      }),
                    })}
                  >
                    <span className="compact-item-face" data-press-content>
                    <span className="compact-item-icon"><ItemIcon id={it.id} size={26} /></span>
                    <span className="compact-item-name">
                      <strong>{it.name} {isNewItem(it.id) && <NewItemBadge />}</strong>
                      <small id={ownedId} className="compact-item-caption">
                        ×{owned} owned{organize && it.limit ? ` · ${it.remaining} left` : ""}
                      </small>
                    </span>
                    <span className={`compact-item-meta${poor ? " is-short" : ""}`}>
                      <span id={priceId}>{(!fromBag || focusedStock) && price}</span>
                      {!focused && <Icon name={expanded ? "down" : "chevron"} size={14} />}
                    </span>
                    </span>
                  </Summary>
                ) : (
                  <>
                    <ItemIcon id={it.id} size={40} />
                    <div className="mart-row-text">
                      <strong>
                        {it.name} {isNewItem(it.id) && <NewItemBadge />}
                        {it.limit && <span className="mart-limit"> {it.limit}</span>}
                      </strong>
                      <small className="mart-owned">Owned: {it.id === "ticket" ? (p.tickets || 0) : ownedCount(p, it.id)}</small>
                      <span className={`mart-price${poor ? " is-short" : ""}`}>{price}</span>
                      {reason && <small>{reason}</small>}
                    </div>
                    <button
                      className="btn primary mart-buy"
                      type="button"
                      disabled={busy || max < 1}
                      aria-label={`Buy ${it.name}, ${price} each`}
                      onClick={() => act(() => {
                        markItemSeen(p, it.id);
                        setSheet({
                          kind: "buy", id: it.id, name: it.name, text: it.text,
                          owned: it.owned, unit: it.price, max, quantity: 1,
                        });
                      })}
                    >Buy</button>
                  </>
                )}
                {expanded && (
                  <section id={inlineId} className="compact-item-detail mart-preview-inline" aria-label={`${fromBag ? "Buy or sell" : "Buy"} ${it.name}`}>
                    {tmMove && <p><strong>{tmMove.name}</strong> · {tmMove.type} type</p>}
                    {it.text && <p className="muted">{it.text}</p>}
                    {tmMove && descriptions[TM_MOVES[it.id]] && <p className="muted">{descriptions[TM_MOVES[it.id]]}</p>}
                    {it.limit && <p className="mart-preview-limit muted">{it.limit}{Number.isFinite(it.remaining) ? ` · ${it.remaining} left` : ""}</p>}
                    {focused && blocked && <p className="muted">Finish the battle to shop.</p>}
                    {reason ? <p className="muted">{reason}</p> : poor && <p className="muted">You need {formatMoney(it.price - money)} more to buy {tmListing ? "this TM" : "this item"}.</p>}
                    <div className="mart-preview-purchase">
                      <div className="mart-preview-quantity">
                        <Stepper name={it.name} value={quantity} max={max} busy={busy || max < 1}
                          onChange={value => setInline({ id: it.id, quantity: value })} />
                        {max > 1 && <button type="button" className="btn secondary" disabled={busy || quantity >= max}
                          onClick={() => setInline({ id: it.id, quantity: max })}>Max</button>}
                      </div>
                      {fromBag ? (
                        <div className="mart-trade-actions" role="group" aria-label="Buy or sell">
                          <button type="button" className="btn primary" disabled={busy || blocked || quantity > buyMax}
                            aria-label={`Buy ${quantity} now${focusedStock ? `, ${total}` : ""}`} onClick={() => tradeNow(it.id, quantity)}>
                            Buy {focusedStock && <span>{total}</span>}
                          </button>
                          <button type="button" className="btn secondary" disabled={busy || blocked || quantity > sellMax}
                            aria-label={`Sell ${quantity} now${canSellFocused ? `, ${sellTotal}` : ""}`} onClick={() => tradeNow(it.id, quantity, true)}>
                            Sell {canSellFocused && <span>{sellTotal}</span>}
                          </button>
                        </div>
                      ) : (
                        <button type="button" className="btn primary" disabled={busy || buyMax < 1 || (focused && blocked)}
                          aria-label={`Buy ${quantity} now, ${total}`} onClick={() => tradeNow(it.id, quantity)}>
                          Buy <span>{total}</span>
                        </button>
                      )}
                    </div>
                    {fromBag && buyMax > 0 && quantity > buyMax && <p className="muted">You can buy up to {buyMax}.</p>}
                    {fromBag && canSellFocused && quantity > sellMax && <p className="muted">
                      {sellMax ? `You can sell up to ${sellMax}.` : "None left to sell."}
                    </p>}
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
    </Frame>
  );
}
export { martName };
