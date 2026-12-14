import React, { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { ItemIcon } from "./item-art";
import { refreshedMotion, refreshedMotionReduced, subscribeToRefreshedMotion } from "./refreshed-motion";
import "./confirmed-feedback.css";

// Refreshed + Reduce Motion retains the same written confirmations, without travel.
const enabled = () => refreshedMotion() || refreshedMotionReduced();
export function useFeedbackEnabled() {
  return useSyncExternalStore(subscribeToRefreshedMotion, enabled, () => false);
}

// Local to the owning screen. Call confirm only after the action succeeds, never
// from a change in the player's inventory (e.g. a refresh, sync or re-mount).
export function useConfirmedReceipt(duration = 1500) {
  const active = useFeedbackEnabled();
  const [receipt, setReceipt] = useState(null);
  const sequence = useRef(0);
  useEffect(() => {
    if (!receipt) return;
    if (!active) { setReceipt(null); return; }
    if (!duration) return;
    const timer = setTimeout(() => setReceipt(current => current === receipt ? null : current), duration);
    return () => clearTimeout(timer);
  }, [receipt, active, duration]);
  const confirm = data => {
    if (active && enabled()) setReceipt({ ...data, key: ++sequence.current });
  };
  return [active ? receipt : null, confirm, () => setReceipt(null)];
}

export const receiptOrigin = button => refreshedMotion() ? button.getBoundingClientRect() : null;

// Paint a decorative token relative to the updated count. Stay in its own
// surface (including native dialogs), never in a global, input-catching portal.
export function ReceiptTransfer({ from, children, variant }) {
  const token = useRef(null);
  useLayoutEffect(() => {
    const node = token.current;
    if (!node || !from || !refreshedMotion()) return;
    const to = node.parentElement.getBoundingClientRect();
    const dx = from.left + from.width / 2 - to.left - to.width / 2;
    const dy = from.top + from.height / 2 - to.top - to.height / 2;
    if (!to.width || Math.abs(dx) > innerWidth || Math.abs(dy) > innerHeight) return;
    node.style.setProperty("--from-x", dx + "px");
    node.style.setProperty("--from-y", dy + "px");
    node.dataset.travel = "true";
  }, [from]);
  return from && <span className={`receipt-transfer${variant ? ` receipt-${variant}` : ""}`} ref={token} aria-hidden="true">{children}</span>;
}

// After closing the Bag sheet the actual row owns the displayed count.
// The token is decorative; a list/filter change or another dialog may skip it.
export function BagCountTransfer({ receipt }) {
  const token = useRef(null);
  useLayoutEffect(() => {
    const node = token.current;
    if (!node || !refreshedMotion()) return;
    const row = [...document.querySelectorAll(".items-bag .compact-item-entry[data-item-id]")]
      .find(entry => entry.dataset.itemId === receipt.item);
    const count = row?.querySelector(".compact-item-meta > span");
    const to = count?.getBoundingClientRect();
    if (!to?.width || to.bottom <= 0 || to.top >= innerHeight) return;
    const center = rect => [rect.left + rect.width / 2, rect.top + rect.height / 2];
    const [x, y] = center(to), [startX, startY] = center(receipt.from);
    node.style.setProperty("--to-x", x + "px");
    node.style.setProperty("--to-y", y + "px");
    node.style.setProperty("--from-x", (startX - x) + "px");
    node.style.setProperty("--from-y", (startY - y) + "px");
    node.dataset.travel = "true";
    const landing = count.closest(".compact-item-meta");
    const arrival = landing?.animate?.([
      { boxShadow: "0 0 0 0 #9de8f49c" },
      { boxShadow: "0 0 0 5px #9de8f400", offset: .75 },
      { boxShadow: "0 0 0 7px #9de8f400" },
    ], { duration: 300, delay: 390, easing: "ease-out" });
    const cancel = () => { delete node.dataset.travel; arrival?.cancel(); };
    window.addEventListener("resize", cancel);
    const unsub = subscribeToRefreshedMotion(() => { if (!refreshedMotion()) arrival?.cancel(); });
    return () => { window.removeEventListener("resize", cancel); arrival?.cancel(); unsub(); };
  }, [receipt]);
  if (!receipt.from || !refreshedMotion()) return null;
  return createPortal(<span ref={token} className="receipt-transfer bag-count-flight" aria-hidden="true"><ItemIcon id={receipt.item} size={20} /> <span>+{receipt.quantity}</span></span>, document.body);
}

// The stored and accessible balance is never delayed. Only the visible number
// animates, and only if the server's receipt still matches the current value.
export function FrontierBalance({ balance, receipt }) {
  const animate = !!receipt?.from && receipt.balance === balance && refreshedMotion();
  return animate
    ? <FrontierCount key={receipt.key} balance={balance} award={receipt.bp} />
    : <span aria-hidden="true">{balance} BP</span>;
}

function FrontierCount({ balance, award }) {
  const start = Math.max(0, balance - award);
  const [value, setValue] = useState(start);
  useLayoutEffect(() => {
    const begins = performance.now() + 520;
    let frame;
    const tick = now => {
      const fraction = Math.max(0, Math.min(1, (now - begins) / 330));
      setValue(Math.floor(start + (balance - start) * (1 - (1 - fraction) ** 2)));
      if (fraction < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [balance, start]);
  return <span className="frontier-count-up" data-counting={value !== balance || undefined} aria-hidden="true">
    {value} BP
    <i className="frontier-reward-glint" />
  </span>;
}
