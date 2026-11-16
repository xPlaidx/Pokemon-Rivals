// The Poké Mart: buy with Pokédollars, sell for half price. Locked stock stays visible, grayed out, with what
// opens it, so the Mart doubles as a preview of what's coming.
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { martView, ownedCount, sellable, martName } from "../shared/mart.js";
import { sellPrice } from "../shared/mart-data.js";
import { ITEMS } from "../shared/items.js";
import { formatMoney } from "../shared/money.js";
import { BackButton, SwipePage } from "./ui";
import { Icon } from "./art";
import { ItemIcon } from "./item-art";

const CONFIRM_SECTIONS = new Set(["tms", "vitamins"]);
const BALLS = [
  ["basic", "Poké Ball"],
  ["great", "Great Ball"],
  ["ultra", "Ultra Ball"],
];

function Stepper({ name, value, max, onChange, busy }) {
  return (
    <div className="quantity-stepper" role="group" aria-label={`${name} quantity`}>
      <button className="icon-button" type="button" aria-label={`Decrease ${name} quantity`} disabled={busy || value <= 1} onClick={() => onChange(value - 1)}>
        <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
          <path d="M2 6h8" />
        </svg>
      </button>
      <output aria-label={`${name} quantity`}>×{value}</output>
      <button className="icon-button" type="button" aria-label={`Increase ${name} quantity`} disabled={busy || value >= max} onClick={() => onChange(value + 1)}>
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
    <Tag type={onClick ? "button" : undefined} className={`money-pill ${className}`.trim()} onClick={onClick} aria-label={`${simulated ? "Unlimited money" : formatMoney(money)}${onClick ? ", open the Poké Mart" : ""}`}>
      <span className="money-glyph" aria-hidden="true">₽</span>
      <b>{simulated ? "∞" : Math.max(0, Math.floor(money || 0)).toLocaleString("en-US")}</b>
    </Tag>
  );
}

export default function PokeMart({ player: p, busy, blocked, onBlocked, back, backLabel = "Back", initialSection = "balls", onBuy, onSell }) {
  const sections = martView(p);
  const [tab, setTab] = useState(initialSection);
  const [quantities, setQuantities] = useState({});
  const [confirm, setConfirm] = useState(null);
  // Keep the chosen section's tab in view (the ticket pill opens the Mart on Travel, at the far end).
  const tabsRef = useRef(null);
  useEffect(() => {
    const el = tabsRef.current?.querySelector("button.active");
    if (el && tabsRef.current) tabsRef.current.scrollLeft = el.offsetLeft - (tabsRef.current.clientWidth - el.offsetWidth) / 2;
  }, [tab]);
  const money = p.money || 0;
  const qty = (id, max) => Math.min(quantities[id] || 1, Math.max(1, max));
  const setQty = (id, n) => setQuantities((q) => ({ ...q, [id]: n }));
  const act = (fn) => (blocked ? onBlocked?.() : fn());

  const shown = sections.find((s) => s.id === tab);
  const sellRows =
    tab === "sell"
      ? [
          ...BALLS.map(([id, name]) => ({ id, name, owned: ownedCount(p, id) })),
          ...Object.entries(ITEMS).map(([id, i]) => ({ id, name: i.name, owned: p.items?.[id] || 0 })),
        ].filter((r) => r.owned > 0 && sellable(r.id))
      : [];

  return (
    <SwipePage back={back} className="poke-mart">
      <header className="subpage-heading">
        <BackButton label={backLabel} onClick={back} />
        <h1 className="page-title">
          <Icon name="bag" size={26} />
          Poké Mart
        </h1>
        <MoneyPill money={money} simulated={p.simulated} />
      </header>
      <nav className="mart-tabs" aria-label="Poké Mart sections" ref={tabsRef}>
        {[...sections.map((s) => ({ id: s.id, name: s.name, open: s.items.filter((i) => !i.lock).length })), { id: "sell", name: "Sell", open: 1 }].map((s) => (
          <button key={s.id} type="button" className={tab === s.id ? "active" : ""} aria-pressed={tab === s.id} onClick={() => setTab(s.id)} data-empty={!s.open || undefined}>
            {s.name}
          </button>
        ))}
      </nav>
      {tab !== "sell" && shown && (
        <div className="mart-list" role="list">
          {shown.items.map((it) => {
            const cap = it.id === "ticket" ? 10 : 99;
            const affordable = Math.floor(money / it.price);
            const max = Math.max(0, Math.min(it.remaining, cap - it.owned, p.simulated ? 99 : affordable));
            const n = qty(it.id, max);
            const reason = it.lock
              ? null
              : it.owned >= cap
                ? it.id === "ticket"
                  ? "You hold the maximum 10"
                  : "Bag stack is full"
                : !it.remaining
                  ? "Limit reached. Come back later."
                  : !p.simulated && affordable < 1
                    ? "Not enough money"
                    : null;
            return (
              <section key={it.id} role="listitem" className={`panel mart-item${it.lock ? " is-locked" : ""}`} data-item-id={it.id}>
                <ItemIcon id={it.id} size={40} />
                <div className="mart-item-body">
                  <strong>{it.name}</strong>
                  <p>{it.text}</p>
                  <div className="mart-item-meta">
                    <span className="mart-price">{formatMoney(it.price)}</span>
                    {it.owned > 0 && <span className="mart-owned">You have {it.owned}</span>}
                    {it.limit && !it.lock && <span className="mart-limit">{it.limit}</span>}
                    {it.lock && (
                      <span className="mart-lock">
                        <Icon name="lock" size={12} /> {it.lock}
                      </span>
                    )}
                    {reason && <span className="mart-reason">{reason}</span>}
                  </div>
                </div>
                {!it.lock && (
                  <div className="mart-item-actions">
                    {max > 1 && <Stepper name={it.name} value={n} max={max} busy={busy} onChange={(v) => setQty(it.id, v)} />}
                    <button
                      className="btn primary"
                      type="button"
                      disabled={busy || max < 1}
                      aria-label={`Buy ${n} ${it.name} for ${formatMoney(it.price * n)}`}
                      onClick={() =>
                        act(() => {
                          const cost = it.price * n;
                          if (CONFIRM_SECTIONS.has(shown.id) || cost >= 5000) setConfirm({ kind: "buy", id: it.id, name: it.name, quantity: n, cost });
                          else onBuy(it.id, n);
                        })
                      }
                    >
                      Buy
                    </button>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
      {tab === "sell" && (
        <div className="mart-list" role="list">
          {!sellRows.length && <p className="muted">Nothing to sell. Items sell for half their price.</p>}
          {sellRows.map((r) => {
            const n = qty(`sell:${r.id}`, r.owned);
            return (
              <section key={r.id} role="listitem" className="panel mart-item" data-item-id={r.id}>
                <ItemIcon id={r.id} size={40} />
                <div className="mart-item-body">
                  <strong>{r.name}</strong>
                  <div className="mart-item-meta">
                    <span className="mart-price">Sells for {formatMoney(sellPrice(r.id))}</span>
                    <span className="mart-owned">You have {r.owned}</span>
                  </div>
                </div>
                <div className="mart-item-actions">
                  {r.owned > 1 && <Stepper name={r.name} value={n} max={r.owned} busy={busy} onChange={(v) => setQty(`sell:${r.id}`, v)} />}
                  <button
                    className="btn secondary"
                    type="button"
                    disabled={busy}
                    aria-label={`Sell ${n} ${r.name} for ${formatMoney(sellPrice(r.id) * n)}`}
                    onClick={() => act(() => setConfirm({ kind: "sell", id: r.id, name: r.name, quantity: n, cost: sellPrice(r.id) * n }))}
                  >
                    Sell
                  </button>
                </div>
              </section>
            );
          })}
        </div>
      )}
      {confirm &&
        createPortal(
          <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && setConfirm(null)}>
            <SwipePage back={() => setConfirm(null)} className="panel modal buy-confirm" role="dialog" aria-modal="true" aria-labelledby="mart-confirm-title">
              <span className="eyebrow">{confirm.kind === "buy" ? "CONFIRM PURCHASE" : "CONFIRM SALE"}</span>
              <div className="buy-confirm-item">
                <ItemIcon id={confirm.id} size={52} />
                <div>
                  <h2 id="mart-confirm-title">
                    {confirm.kind === "buy" ? "Buy" : "Sell"} {confirm.quantity} {confirm.name} for {formatMoney(confirm.cost)}?
                  </h2>
                </div>
              </div>
              {!p.simulated && (
                <dl className="buy-confirm-balance">
                  <div>
                    <dt>Your money</dt>
                    <dd>{formatMoney(money)}</dd>
                  </div>
                  <div>
                    <dt>After this</dt>
                    <dd>{formatMoney(confirm.kind === "buy" ? money - confirm.cost : money + confirm.cost)}</dd>
                  </div>
                </dl>
              )}
              <div className="button-row">
                <button className="btn secondary" autoFocus onClick={() => setConfirm(null)}>
                  Cancel
                </button>
                <button
                  className="btn primary"
                  disabled={busy}
                  onClick={() => {
                    const c = confirm;
                    setConfirm(null);
                    (c.kind === "buy" ? onBuy : onSell)(c.id, c.quantity);
                  }}
                >
                  {confirm.kind === "buy" ? "Buy" : "Sell"}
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
