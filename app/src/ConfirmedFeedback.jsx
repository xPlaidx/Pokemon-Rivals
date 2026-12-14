import React, { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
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
export function ReceiptTransfer({ from, children }) {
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
  return from && <span className="receipt-transfer" ref={token} aria-hidden="true">{children}</span>;
}
