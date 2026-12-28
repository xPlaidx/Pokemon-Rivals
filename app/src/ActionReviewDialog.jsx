import React, { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import "./action-review.css";

// A review is not an action. Escape, outside tap and the safe button
// all dismiss the same way; only its explicit action can commit.
export default function ActionReviewDialog({ className = "", titleId, busy, onDismiss, children }) {
  const dialog = useRef(null);
  useLayoutEffect(() => {
    const el = dialog.current;
    const opener = document.activeElement;
    el.showModal();
    el.querySelector("[data-review-cancel]")?.focus({ preventScroll: true });
    return () => {
      el.close();
      // The app's dialog observer removes its inert state on unmount.
      requestAnimationFrame(() => {
        const focused = document.activeElement;
        if (opener instanceof HTMLElement && opener.isConnected && (!focused || focused === document.body || focused === el))
          opener.focus({ preventScroll: true });
      });
    };
  }, []);
  const dismiss = () => { if (!busy) onDismiss(); };
  return createPortal(
    <dialog ref={dialog} className={`panel modal action-review-dialog ${className}`}
      role="dialog" aria-modal="true" aria-labelledby={titleId} aria-busy={busy || undefined}
      onCancel={event => { event.preventDefault(); dismiss(); }}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
        if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dismiss();
      }}>
      {children}
    </dialog>, document.body,
  );
}
