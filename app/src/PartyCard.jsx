import React, { useLayoutEffect, useRef } from "react";
import { haptic } from "./haptics";

export function PartyCard({
  index,
  enabled,
  onMove,
  onOpen,
  onBlocked,
  children,
  list = ".pokemon-list",
  entryClass = "party-list-entry",
  cardClass = "pokemon-row",
  as = "button",
  type,
}) {
  const card = useRef(null);
  const move = useRef(onMove);
  const blockedRef = useRef(onBlocked);
  blockedRef.current = onBlocked;
  const suppressClick = useRef(false);
  move.current = onMove;

  useLayoutEffect(() => {
    const node = card.current;
    let drag = null;
    let target = null;
    let hold = 0;
    let rects = [];
    let current = index;
    let raf = 0;
    let last = null;
    const root = document.documentElement;
    // While a card is held the page must not scroll under the finger.
    const block = (e) => {
      if (drag?.active && e.cancelable) e.preventDefault();
    };
    const entries = () => Array.from(node.closest(list).children);
    function shuffle(to) {
      entries().forEach((entry, j) => {
        if (j === index) return;
        let dest = j;
        if (index < to && j > index && j <= to) dest = j - 1;
        if (index > to && j >= to && j < index) dest = j + 1;
        const x = rects[dest].left - rects[j].left;
        const y = rects[dest].top - rects[j].top;
        entry.style.transform =
          x || y ? `translate3d(${x}px, ${y}px, 0)` : "";
      });
    }
    function start(point, touch) {
      suppressClick.current = false;
      if (!enabled) {
        // Dragging is off (for example, a battle is in progress): say why when
        // the player actually tries to move the card.
        if (blockedRef.current) {
          drag = { x: point.clientX, y: point.clientY, touch, active: false, blocked: true };
          if (touch)
            hold = setTimeout(() => {
              if (!drag?.blocked || drag.notified) return;
              drag.notified = true;
              suppressClick.current = true;
              haptic("light");
              blockedRef.current();
            }, 180);
        }
        return;
      }
      drag = { x: point.clientX, y: point.clientY, touch, active: false };
      if (touch) hold = setTimeout(lift, 180);
    }
    function lift() {
      drag.active = true;
      suppressClick.current = true;
      drag.scroll = window.scrollY;
      // Page coordinates, so auto-scrolling never invalidates the slots.
      rects = entries().map((entry) => {
        const r = entry.getBoundingClientRect();
        return {
          left: r.left,
          right: r.right,
          top: r.top + window.scrollY,
          bottom: r.bottom + window.scrollY,
        };
      });
      root.dataset.dragging = "";
      document.addEventListener("touchmove", block, { passive: false });
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(autoscroll);
      current = index;
      node.dataset.lifted = "";
      haptic("medium");
    }
    function autoscroll() {
      if (!drag?.active) return;
      if (last) {
        const edgeTop = 90,
          edgeBottom = window.innerHeight - 150;
        const speed =
          last.clientY < edgeTop
            ? -Math.min(18, (edgeTop - last.clientY) / 4 + 4)
            : last.clientY > edgeBottom
              ? Math.min(18, (last.clientY - edgeBottom) / 4 + 4)
              : 0;
        if (speed) {
          window.scrollBy(0, speed);
          place(last);
        }
      }
      raf = requestAnimationFrame(autoscroll);
    }
    function moveCard(event, point) {
      const dx = point.clientX - drag.x;
      const dy = point.clientY - drag.y;
      if (drag.blocked) {
        if (!drag.touch && !drag.notified && Math.hypot(dx, dy) >= 8) {
          drag.notified = true;
          suppressClick.current = true;
          blockedRef.current?.();
        } else if (drag.touch && !drag.notified && Math.hypot(dx, dy) >= 8) finish();
        return;
      }
      if (!drag.active) {
        if (Math.hypot(dx, dy) < 8) return;
        if (drag.touch) {
          finish();
          return;
        }
        lift();
        node.setPointerCapture(event.pointerId);
      }
      if (event.cancelable) event.preventDefault();
      last = { clientX: point.clientX, clientY: point.clientY };
      place(last);
    }
    function place(point) {
      const scrolled = window.scrollY - drag.scroll;
      const dx = point.clientX - drag.x;
      const dy = point.clientY - drag.y + scrolled;
      const pageY = point.clientY + window.scrollY;
      node.style.setProperty("--party-drag-x", `${dx}px`);
      node.style.setProperty("--party-drag-y", `${dy}px`);
      // Hit-test against the slots' original positions so the shuffling
      // cards never confuse the target.
      let to = rects.findIndex(
        (r) =>
          point.clientX >= r.left &&
          point.clientX <= r.right &&
          pageY >= r.top &&
          pageY <= r.bottom,
      );
      if (to < 0) {
        let best = Infinity;
        rects.forEach((r, i) => {
          const d = Math.hypot(
            point.clientX - (r.left + r.right) / 2,
            pageY - (r.top + r.bottom) / 2,
          );
          if (d < best) {
            best = d;
            to = i;
          }
        });
      }
      if (to !== current) {
        current = to;
        target = entries()[to];
        shuffle(to);
        haptic("light");
      }
    }
    function finish(commit = false) {
      const active = drag?.active;
      clearTimeout(hold);
      cancelAnimationFrame(raf);
      last = null;
      delete root.dataset.dragging;
      document.removeEventListener("touchmove", block);
      const to = current;
      drag = null;
      target = null;
      if (!active) {
        delete node.dataset.lifted;
        return;
      }
      delete node.dataset.lifted;
      node.dataset.settle = "";
      if (commit && to !== index) {
        // Rest in the new slot until the reordered list renders.
        node.style.setProperty(
          "--party-drag-x",
          `${rects[to].left - rects[index].left}px`,
        );
        node.style.setProperty(
          "--party-drag-y",
          `${rects[to].top - rects[index].top}px`,
        );
        haptic("medium");
        move.current(index, to);
        setTimeout(reset, 600);
      } else {
        node.style.setProperty("--party-drag-x", "0px");
        node.style.setProperty("--party-drag-y", "0px");
        entries().forEach((entry) => (entry.style.transform = ""));
        setTimeout(reset, 220);
      }
    }
    function reset() {
      const entry = node.parentNode;
      if (!entry?.isConnected) return;
      node.style.removeProperty("--party-drag-x");
      node.style.removeProperty("--party-drag-y");
      delete node.dataset.settle;
      for (const e of entries()) {
        e.style.transition = "none";
        e.style.transform = "";
      }
      requestAnimationFrame(() => {
        for (const e of entries()) e.style.transition = "";
      });
    }
    const listeners = {
      touchstart: (e) => {
        if (e.touches.length === 1) start(e.touches[0], true);
        else finish();
      },
      touchmove: (e) => {
        if (drag?.touch && e.touches.length === 1) moveCard(e, e.touches[0]);
      },
      touchend: () => finish(true),
      touchcancel: () => finish(),
      pointerdown: (e) => {
        if (e.pointerType !== "touch" && e.isPrimary && e.button === 0)
          start(e, false);
      },
      pointermove: (e) => {
        if (e.pointerType !== "touch" && drag && !drag.touch) moveCard(e, e);
      },
      pointerup: (e) => {
        if (e.pointerType !== "touch") finish(true);
      },
      pointerleave: (e) => {
        if (e.pointerType !== "touch" && !drag?.active) finish();
      },
      pointercancel: (e) => {
        if (e.pointerType !== "touch") finish();
      },
      lostpointercapture: (e) => {
        if (e.pointerType !== "touch") finish();
      },
      contextmenu: (e) => {
        if (drag?.active) e.preventDefault();
      },
    };
    for (const [type, listener] of Object.entries(listeners))
      node.addEventListener(type, listener, { passive: false });
    return () => {
      if (drag) finish();
      for (const [type, listener] of Object.entries(listeners))
        node.removeEventListener(type, listener);
    };
  }, [index, enabled, list, !!onBlocked]);
  // The list re-rendered in its new order: drop the temporary offsets.
  useLayoutEffect(() => {
    const node = card.current;
    const entry = node.parentNode;
    node.style.removeProperty("--party-drag-x");
    node.style.removeProperty("--party-drag-y");
    delete node.dataset.settle;
    entry.style.transition = "none";
    entry.style.transform = "";
    const frame = requestAnimationFrame(() => (entry.style.transition = ""));
    return () => cancelAnimationFrame(frame);
  }, [index]);

  if (as === "div")
    return (
      <div data-party-index={index} className={entryClass}>
        <div ref={card} className={cardClass} data-type={type}>
          {children}
        </div>
      </div>
    );
  return (
    <div data-party-index={index} className={entryClass}>
      <button
        ref={card}
        type="button"
        className={cardClass}
        data-type={type}
        aria-keyshortcuts={enabled ? "ArrowUp ArrowDown" : undefined}
        onClick={(event) => {
          if (event.detail === 0 || !suppressClick.current) onOpen();
          suppressClick.current = false;
        }}
        onKeyDown={(event) => {
          if (!enabled || !["ArrowUp", "ArrowDown"].includes(event.key)) return;
          event.preventDefault();
          onMove(index, index + (event.key === "ArrowUp" ? -1 : 1));
        }}
      >
        {children}
      </button>
    </div>
  );
}
