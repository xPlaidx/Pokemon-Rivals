import React, { useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { martName, martView, ownedCount, sellable } from "../shared/mart.js";
import { sellPrice } from "../shared/mart-data.js";
import { formatMoney } from "../shared/money.js";
import { STACK_MAX } from "../shared/stack.js";
import { Stepper, buyAvailability, isMartStocked } from "./PokeMart";
import { ItemIcon } from "./item-art";
import { itemInfo } from "./ItemInfo";
import { cue } from "./polish";
import { receiptOrigin, useConfirmedReceipt } from "./ConfirmedFeedback";
import { refreshedMotion, subscribeToRefreshedMotion } from "./refreshed-motion";
import "./bag-trade-popup.css";
import "./action-review.css";

export default function BagTradePopup({ item, player, online, busy, blocked, onClose, onBuy, onSell }) {
  const id = useId();
  const dialog = useRef(null);
  const buyTab = useRef(null), sellTab = useRef(null);
  const submitting = useRef(false);
  const purchased = useRef(null);
  const dismissing = useRef(null);
  const buyButton = useRef(null), cancelButton = useRef(null);
  const name = martName(item);
  const owned = ownedCount(player, item);
  const description = itemInfo(item, player)?.text;
  const listing = martView(player).flatMap(section => section.items).find(row => row.id === item);
  const stocked = listing && isMartStocked(player, listing, online);
  const unlimited = player.simulated && !player.finiteSupplies;
  const buy = stocked ? buyAvailability(player, listing, unlimited) : { max: 0, reason: "Not stocked in Pokémart." };
  const oneTime = listing?.oneTime;
  const canSell = sellable(item);
  const sellMax = canSell ? Math.min(owned, STACK_MAX) : 0;
  const [mode, setMode] = useState(() => buy.max || !sellMax ? "buy" : "sell");
  const [count, setCount] = useState(1);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [hasCommitted, setHasCommitted] = useState(false);
  const [receipt, confirm, clearReceipt] = useConfirmedReceipt(1300);
  const selling = mode === "sell";
  const max = selling ? sellMax : buy.max;
  const quantity = Math.min(count, Math.max(1, max));
  const unit = selling ? sellPrice(item) : stocked && !unlimited ? listing.price : 0;
  const action = selling ? "Sell" : "Buy";
  const total = formatMoney(unit * quantity);
  const reason = selling
    ? !canSell ? "This item can’t be sold." : !sellMax ? "None left to sell." : ""
    : buy.reason || (stocked && buy.max < 1 ? `You need ${formatMoney(listing.price - (player.money || 0))} more to buy this item.` : "");
  const changeQuantity = value => {
    if (dismissing.current || submitting.current) return;
    clearReceipt();
    setCount(value);
  };
  const close = () => {
    if (busy || submitting.current || dismissing.current) return;
    const el = dialog.current;
    const pending = purchased.current;
    const from = pending && buyButton.current && !selling && receipt
      ? receiptOrigin(buyButton.current) : pending?.from;
    if (!refreshedMotion() || !el?.animate) { onClose(null); return; }
    const motion = el.animate([
      { opacity: 1, transform: "none" },
      { opacity: 0, transform: "translate(20px, 11px) scale(.925)" },
    ], { duration: 125, easing: "cubic-bezier(.4,0,.85,.5)", fill: "forwards" });
    el.dataset.rewardDismissing = "";
    dismissing.current = motion;
    const finish = () => {
      if (dismissing.current !== motion) return;
      dismissing.current = null;
      onClose(pending && from && refreshedMotion() ? { ...pending, from } : null);
    };
    motion.finished.then(finish, finish);
  };

  useLayoutEffect(() => {
    const el = dialog.current;
    const opener = document.activeElement;
    const anchor = opener instanceof Element && opener.closest(".bag-preview-buy") ? opener.getBoundingClientRect() : null;
    el.showModal();
    cancelButton.current?.focus({ preventScroll: true });
    const panel = el.getBoundingClientRect();
    const offset = (a, size, b, pane) => Math.min(28, Math.max(-28, (a + size / 2 - b - pane / 2) * .22));
    const animation = refreshedMotion() && anchor?.width && el.animate?.([
      { opacity: .35, translate: `${offset(anchor.left, anchor.width, panel.left, panel.width)}px ${offset(anchor.top, anchor.height, panel.top, panel.height)}px`, scale: .94 },
      { opacity: 1, translate: "none", scale: 1 },
    ], { duration: 220, easing: "cubic-bezier(.22,.8,.24,1)" });
    const unsubscribe = subscribeToRefreshedMotion(() => { if (!refreshedMotion()) { animation?.cancel?.(); dismissing.current?.cancel(); } });
    return () => {
      unsubscribe();
      const leaving = dismissing.current;
      dismissing.current = null;
      leaving?.cancel();
      animation?.cancel?.();
      el.close();
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, []);

  const select = (next) => {
    if (busy || submitting.current || dismissing.current || next === mode) return;
    clearReceipt();
    setMode(next);
    setCount(1);
    setError("");
  };
  async function submit(event) {
    if (blocked || busy || submitting.current || dismissing.current || max < 1) return;
    const from = receiptOrigin(event.currentTarget);
    clearReceipt();
    submitting.current = true;
    setPending(true);
    setError("");
    try {
      const result = await (selling ? onSell : onBuy)(item, quantity, { reportError: false });
      if (result?.ok) {
        setHasCommitted(true);
        if (!selling) {
          confirm({ from, quantity });
          if (from) purchased.current = { from, quantity: (purchased.current?.quantity || 0) + quantity };
        } else {
          // The closing token describes the net purchase in this sheet.
          const remaining = (purchased.current?.quantity || 0) - quantity;
          if (purchased.current) purchased.current = remaining > 0 ? { ...purchased.current, quantity: remaining } : null;
        }
        cue(selling ? "sell" : "coin");
        setCount(1);
      } else if (result?.error) setError(result.error);
    } finally { submitting.current = false; setPending(false); }
  }

  return createPortal(
    <dialog ref={dialog} className="panel modal bag-trade-popup" aria-labelledby={`${id}-title`}
      onCancel={event => { event.preventDefault(); close(); }}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
        if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) close();
      }}>
      <header className="bag-trade-header">
        <ItemIcon fitted id={item} size={38} />
        <div>
          <h2 id={`${id}-title`}>{name}</h2>
          <small className="muted">
            {oneTime ? (owned ? "Unlocked" : "One-time unlock") : `×${owned} owned`} · {formatMoney(player.money || 0)}
          </small>
          <span className="sr-only" role="status" aria-live="polite">
            {pending ? (selling ? "Selling…" : "Buying…") : receipt && <span key={receipt.key}>{receipt.quantity} added</span>}
          </span>
        </div>
        <button type="button" className="icon-button" aria-label="Close Buy / Sell" onClick={close} disabled={busy || pending}>×</button>
      </header>
      <div className="bag-trade-tabs" role="tablist" aria-label="Buy or sell"
        onKeyDown={event => {
          if (busy || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
          event.preventDefault();
          const next = event.key === "Home" ? "buy" : event.key === "End" ? "sell" : selling ? "buy" : "sell";
          select(next);
          (next === "buy" ? buyTab : sellTab).current?.focus();
        }}>
        {[["buy", "Buy", buyTab], ["sell", "Sell", sellTab]].map(([key, label, ref]) => (
          <button type="button" role="tab" key={key} id={`${id}-${key}`} ref={ref}
            className={`btn ${mode === key ? "primary" : "secondary"}`} aria-selected={mode === key}
            aria-controls={`${id}-panel`} tabIndex={mode === key ? 0 : -1} disabled={busy}
            onClick={() => select(key)}>{label}</button>
        ))}
      </div>
      <section className="mart-preview-inline bag-trade-content" role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${mode}`}>
        {description && <p className="muted">{description}</p>}
        {reason && <p className="muted">{reason}</p>}
        {blocked && <p className="muted">Finish the battle to shop.</p>}
        <div className="mart-preview-purchase">
          {!oneTime && <div className="mart-preview-quantity">
            <Stepper name={name} value={quantity} max={max} busy={busy || blocked || max < 1} onChange={changeQuantity} />
            <button type="button" className="btn secondary" disabled={busy || blocked || quantity >= max}
              onClick={() => changeQuantity(max)}>Max</button>
          </div>}
          <div className="action-review-row">
            <button type="button" className="btn secondary" ref={cancelButton} disabled={busy || pending} onClick={close}>
              {hasCommitted ? "Done" : "Cancel"}
            </button>
            <button ref={buyButton} type="button" className="btn primary bag-buy-action" disabled={pending || busy || blocked || max < 1}
              aria-busy={pending || undefined}
              data-confirmed={!!receipt || undefined}
              aria-label={pending ? (selling ? "Selling…" : "Buying…") : `${action} ${quantity} now${max ? `, ${total}` : ""}`} onClick={submit}>
              <span className="bag-buy-price">{pending ? (selling ? "Selling…" : "Buying…") : `${action}${max > 0 ? ` ${total}` : ""}`}</span>
              {receipt && <span key={receipt.key} className="trade-receipt bag-buy-stamp" aria-hidden="true">
                <svg viewBox="0 0 20 20" fill="none" className="bag-stamp-check"><path d="m4.5 10 3.5 3.5 7.5-7.4" pathLength="1"/></svg>
                {receipt.quantity} added
              </span>}
            </button>
          </div>
        </div>
        {error && <p className="mart-preview-error" role="alert">{error}</p>}
      </section>
    </dialog>, document.body,
  );
}
