import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { nextReset } from "../shared/reset-clock.js";
import { cue, sound } from "./polish";
import { Icon } from "./art";
import { ItemIcon } from "./item-art";
import { SwipePage } from "./ui";
import { specialOrdersView } from "../shared/special-orders.js";
import RarityPill from "./RarityPill";
import "./special-orders.css";

const rarityLabels = { common: "Common", uncommon: "Uncommon", rare: "Rare" };
const ticketLabel = n => `${n} ticket${n === 1 ? "" : "s"}`;
// Only the visible countdown ticks, not the entire offer list. The parent
// retains its existing Central-midnight rollover and stale-quote safeguards.
function ResetCountdown({ reset }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    refresh();
    const timer = setInterval(refresh, 1000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [reset]);
  const seconds = Math.max(0, Math.ceil((reset - now) / 1000));
  // Hours are not modulo 24: a fall DST transition can produce a 25-hour day.
  const remaining = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(n => String(n).padStart(2, "0")).join(":");
  return <p className="muted mart-special-reset" role="timer" aria-live="off">Resets in <strong>{remaining}</strong></p>;
}

export default function SpecialOrders({ player, busy, blocked, onBlocked, onOrder }) {
  const [open, setOpen] = useState(false);
  const [quote, setQuote] = useState(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const submitting = useRef(false);
  const id = useId();
  const view = specialOrdersView(player, now, player.specialOrdersVersion === 1 ? 1 : 2);
  const reset = view?.resetsAt ?? nextReset(now);
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    const timer = setTimeout(refresh, Math.max(0, reset - Date.now() + 20));
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [reset]);
  if (!view) return null;

  const available = view.offers.reduce((n, offer) => n + offer.remaining, 0);
  const current = quote?.day === view.day && quote.catalogVersion === view.catalogVersion
    ? view.offers.find(offer => offer.id === quote.id && offer.item === quote.item && offer.quantity === quote.quantity && offer.tickets === quote.tickets)
    : null;
  const close = () => {
    if (!submitting.current) { setQuote(null); setError(""); }
  };
  const submit = async () => {
    if (busy || submitting.current || !current || current.reason) return;
    if (blocked) { close(); onBlocked?.(); return; }
    submitting.current = true;
    setPending(true);
    setError("");
    try {
      const result = await onOrder({ id: quote.id, day: quote.day, item: quote.item, catalogVersion: quote.catalogVersion, tickets: quote.tickets, quantity: quote.quantity });
      if (!result?.ok) setError(result?.error || "Couldn’t place the order. Try again.");
      else { setQuote(null); cue("coin"); }
    } finally {
      submitting.current = false;
      setPending(false);
    }
  };

  return (
    <section className="panel mart-special-orders" aria-label="Special Orders">
      <button
        type="button" className="mart-special-header" aria-expanded={open} aria-controls={id}
        onClick={() => { setNow(Date.now()); setOpen(x => !x); sound("tick"); }}
      >
        <ItemIcon id="ticket" size={23} fitted />
        <strong>Special Orders</strong>
        <span className="mart-special-count">{available} available</span>
        <span className="mart-special-caret" aria-hidden="true"><Icon name="chevron" size={16} /></span>
      </button>
      <div id={id} hidden={!open} className="mart-special-content">
        <ul aria-label="Daily offers">
          {view.offers.map(offer => (
            <li key={offer.id} data-rarity={offer.rarity}>
              <ItemIcon id={offer.item} size={28} fitted />
              <span className="mart-special-item">
                <strong>{offer.name}</strong>
                <small className="mart-special-meta">
                  <RarityPill tier={offer.rarity} />
                  <span>{offer.remaining ? "1 left today" : "Ordered today"}{offer.remaining && offer.reason ? ` · ${offer.reason}` : offer.remaining && offer.deliveryQuantity < offer.quantity ? ` · ${offer.deliveryQuantity} fit` : ""}</span>
                </small>
              </span>
              <button
                className="btn secondary mart-special-buy" type="button"
                disabled={busy || !!offer.reason}
                aria-label={`Order ${offer.name}, ${ticketLabel(offer.tickets)}, ${rarityLabels[offer.rarity]}`}
                onClick={() => {
                  if (blocked) return onBlocked?.();
                  setError(""); setQuote({ ...offer, day: view.day, catalogVersion: view.catalogVersion });
                }}
              >{ticketLabel(offer.tickets)}</button>
            </li>
          ))}
        </ul>
        {open && <ResetCountdown reset={reset} />}
      </div>
      {quote && createPortal(
        <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && close()}>
          <SwipePage back={close} className="panel modal buy-confirm mart-sheet" role="dialog" aria-modal="true" aria-labelledby={`${id}-title`}>
            <div className="buy-confirm-item">
              <ItemIcon id={quote.item} size={48} fitted />
              <div>
                <h2 id={`${id}-title`}>Confirm special order</h2>
                <p>{quote.name} for {ticketLabel(quote.tickets)}</p>
              </div>
            </div>
            {current && current.deliveryQuantity < current.quantity && <p className="small muted" role="status">Adds {current.deliveryQuantity} of {current.quantity} items. {current.quantity-current.deliveryQuantity} over the Bag limit will be lost. Full price: {ticketLabel(current.tickets)}.</p>}
            <dl className="buy-confirm-balance">
              <div><dt>Your tickets</dt><dd>{player.tickets || 0}</dd></div>
              {current && !current.reason && <div><dt>After this</dt><dd>{(player.tickets || 0) - quote.tickets}</dd></div>}
            </dl>
            {(!current || current.reason || error) && (
              <p role="alert" className="muted">{error || current?.reason || "These offers changed. Please review today’s orders."}</p>
            )}
            <div className="button-row">
              <button className="btn secondary" type="button" disabled={pending} onClick={close}>Cancel</button>
              <button className="btn primary" type="button" aria-busy={pending || undefined} disabled={busy || pending || !current || !!current.reason} onClick={submit}>{pending ? "Ordering…" : "Place order"}</button>
            </div>
          </SwipePage>
        </div>, document.body)}
    </section>
  );
}
