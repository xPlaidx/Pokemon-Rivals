import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import ReactDOM from "react-dom";
const flushSync = (fn) => ReactDOM.flushSync ? ReactDOM.flushSync(fn) : fn();
import { Icon } from "./art";
import { haptic } from "./haptics";

export function BackButton({ onClick, label = "Back", ...props }) {
  return (
    <button
      {...props}
      className={`btn back-arrow ${props.className || ""}`}
      aria-label={label}
      onClick={onClick}
    >
      <Icon name="back" />
    </button>
  );
}
export function AppSelect({
  label,
  children,
  fitContent = false,
  hideLabel = false,
  compactDisplay,
  ...props
}) {
  return (
    <label className={`app-select-field${fitContent ? " app-select-fit" : ""}${compactDisplay ? " app-select-compact" : ""}`}>
      <span className={hideLabel ? "sr-only" : undefined}>{label}</span>
      <span className="app-select-control">
        {fitContent && (
          <span className="app-select-size" aria-hidden="true">
            {
              React.Children.toArray(children).find(
                (c) => c.props?.value === props.value,
              )?.props.children
            }
          </span>
        )}
        <select aria-label={label} {...props}>
          {children}
        </select>
        {compactDisplay && <span className="app-select-compact-display" aria-hidden="true">{compactDisplay}</span>}
        <Icon name="chevron" size={18} />
      </span>
    </label>
  );
}

// Screen history so a back swipe can reveal the previous screen underneath.
// Each SwipePage keeps a stack of DOM snapshots taken after its screens settle.
const pages = [];
function snapshotOf(node, key) {
  const clone = node.cloneNode(true);
  clone.removeAttribute("id");
  clone.style.transform = "";
  clone.style.pointerEvents = "none";
  // The clone lives under whichever page is current, so selectors such as
  // ".page-home main" no longer match it. Freeze the padding it had.
  const computed = getComputedStyle(node);
  for (const side of ["Top", "Right", "Bottom", "Left"])
    clone.style["padding" + side] = computed["padding" + side];
  const live = node.querySelectorAll("canvas"),
    copy = clone.querySelectorAll("canvas");
  live.forEach((canvas, i) => {
    try {
      copy[i].getContext("2d").drawImage(canvas, 0, 0);
    } catch {}
  });
  // The top bar lives outside the page; carry it so the revealed screen
  // looks complete while the back swipe is in progress.
  let topbar = null;
  const bar = document.querySelector(".main-shell > .topbar");
  if (bar && node.matches("main") && getComputedStyle(bar).display !== "none") {
    const bc = getComputedStyle(bar);
    topbar = bar.cloneNode(true);
    topbar.removeAttribute("id");
    Object.assign(topbar.style, {
      display: bc.display,
      position: "absolute",
      top: "0",
      left: "0",
      width: bar.getBoundingClientRect().width + "px",
      height: bar.getBoundingClientRect().height + "px",
      boxSizing: "border-box",
      pointerEvents: "none",
    });
    for (const side of ["Top", "Right", "Bottom", "Left"])
      topbar.style["padding" + side] = bc["padding" + side];
    // Rules such as ".page-home .topbar .header-avatar" stop matching once the
    // clone sits in the peek layer, which made the avatar jump down. Freeze
    // the layout properties those rules set.
    const liveEls = bar.querySelectorAll("*"),
      copyEls = topbar.querySelectorAll("*");
    liveEls.forEach((el, i) => {
      const cs = getComputedStyle(el),
        c = copyEls[i];
      if (!c) return;
      for (const prop of ["alignItems", "alignSelf", "justifyContent", "marginTop", "marginBottom", "gap"])
        c.style[prop] = cs[prop];
    });
    const rootCopy = topbar.style;
    for (const prop of ["alignItems", "justifyContent", "gap"]) rootCopy[prop] = bc[prop];
  }
  const rect = node.getBoundingClientRect();
  return {
    key,
    topbar,
    clone,
    docTop: rect.top + window.scrollY,
    left: rect.left,
    width: rect.width,
    scroll: window.scrollY,
  };
}
// Pages that replace their parent's content (e.g. a Pokédex entry replacing the
// list) capture the outgoing screen so their own back swipe can reveal it.
let pendingPeek = null;
let mainHistory = null;
// The screen the main page's Back really goes to (when it is known), so a page
// nested in it previews that screen and never whichever one was open before.
let mainBackKey = null;
export function capturePeek() {
  // The outgoing screen is the app's main page, whether or not it has its own
  // back gesture.
  const node = document.querySelector("main.swipe-page");
  pendingPeek = node ? snapshotOf(node, "__previous__") : null;
}
function buildPeek(snap) {
  const peek = document.createElement("div");
  peek.className = "swipe-peek";
  peek.setAttribute("aria-hidden", "true");
  Object.assign(peek.style, {
    position: "fixed",
    inset: "0",
    overflow: "hidden",
    pointerEvents: "none",
    willChange: "transform",
  });
  const holder = document.createElement("div");
  Object.assign(holder.style, {
    position: "absolute",
    left: snap.left + "px",
    width: snap.width + "px",
    top: snap.docTop - snap.scroll + "px",
  });
  holder.appendChild(snap.clone);
  const shade = document.createElement("div");
  Object.assign(shade.style, {
    position: "absolute",
    inset: "0",
    background: "#000",
    opacity: "0.3",
  });
  shade.className = "swipe-peek-shade";
  peek.append(holder);
  if (snap.topbar) peek.append(snap.topbar.cloneNode(true));
  peek.append(shade);
  return peek;
}
// The nearest enabled page owns the gesture, including pages inside dialogs.
// True when the touch began inside something that scrolls (a long summary list,
// a horizontal strip...). Interacting with it must never move the card.
function inScrollable(target, root) {
  for (let n = target; n && n !== document.body; n = n.parentElement) {
    const cs = getComputedStyle(n);
    if (
      (/(auto|scroll)/.test(cs.overflowY) && n.scrollHeight > n.clientHeight + 1) ||
      (/(auto|scroll)/.test(cs.overflowX) && n.scrollWidth > n.clientWidth + 1)
    )
      return true;
    if (n === root) break;
  }
  return false;
}
// Screen histories kept for pages that ask (`historyKey`) while they are closed.
const savedHistories = new Map();
export function SwipePage({
  back,
  children,
  className = "",
  as: Component = "section",
  gestureKey,
  confirmBack = false,
  forwardedRef,
  inheritPeek = false,
  anywhere = false,
  backKey,
  // For a page that steps through screens of its own (depth 0, 1, 2...): the depth of the screen shown, so a step back
  // drops the screens after it from the history instead of treating the way back as a new step forward.
  depth,
  // This page's Back goes to one of its own screens, never to the app's previous page: with no screen of its own to
  // reveal it shows none, rather than a screen from outside.
  internalBack = false,
  // Keeps the page's screen history when it is closed and gives it back when the same page opens again (for a page that is
  // left for a battle and restored on its way back), so its back swipe still shows the real screen before it.
  historyKey,
  ...props
}) {
  const el = useRef(null);
  const latest = useRef(back);
  const suppressClick = useRef(false);
  const history = useRef(null);
  // A popup (a dialog) opening gets a light tap.
  useEffect(() => {
    if (props.role === "dialog") haptic("light");
  }, []);
  if (!history.current) {
    const saved = historyKey ? savedHistories.get(historyKey) : null;
    if (historyKey) savedHistories.delete(historyKey);
    // Only the screens before the one that opens (a restored page starts partway in).
    const earlier = saved && depth !== undefined ? saved.filter((snap) => (snap.depth ?? Infinity) < depth) : [];
    history.current = { stack: earlier, last: null, key: gestureKey, depth };
  }
  useLayoutEffect(
    () => () => {
      const h = history.current;
      if (historyKey && h)
        savedHistories.set(historyKey, [...h.stack, ...(h.last && h.last.key === h.key ? [h.last] : [])]);
    },
    [],
  );
  latest.current = back;
  const backFromSwipe = () => {
    window.dispatchEvent(new Event("rivals:swipe-back"));
    latest.current?.();
  };
  if (Component === "main") {
    mainHistory = history;
    mainBackKey = backKey;
  }
  useLayoutEffect(() => {
    if (inheritPeek && pendingPeek) {
      history.current.stack.push(pendingPeek);
      pendingPeek = null;
    }
  }, []);
  // Maintain the screen history whenever the page key changes.
  useLayoutEffect(() => {
    const h = history.current;
    if (h.key !== gestureKey) {
      const top = h.stack.at(-1);
      if (depth !== undefined && h.depth !== undefined && depth < h.depth) {
        // A step back: the screens at this depth or deeper are no longer behind us.
        while (h.stack.length && (h.stack.at(-1).depth ?? Infinity) >= depth) h.stack.pop();
      } else if (top && top.key === gestureKey) h.stack.pop();
      else if (h.last && h.last.key === h.key) {
        h.stack.push(h.last);
        if (h.stack.length > 6) h.stack.shift();
      }
      h.key = gestureKey;
      h.depth = depth;
      h.last = null;
    }
    const node = el.current;
    if (!node) return;
    const snapshotAt = (n) => Object.assign(snapshotOf(n, gestureKey), { depth });
    const timer = setTimeout(() => {
      if (el.current && history.current.key === gestureKey)
        history.current.last = snapshotAt(el.current);
    }, 250);
    // A quick tap that opens another screen can land before the timer above.
    // Capture this screen the moment it is touched, so the back swipe always
    // has the screen it came from (otherwise the history misses a step and the
    // swipe reveals the wrong screen).
    const capture = () => {
      const h = history.current;
      if (el.current && h.key === gestureKey && (!h.last || h.last.key !== gestureKey))
        h.last = snapshotAt(el.current);
    };
    // A tap may open another screen: take a fresh copy first, so the back
    // swipe shows this screen as it was left (scrolled, with current numbers)
    // and not as it looked when it first opened.
    const recapture = () => {
      const h = history.current;
      if (el.current && h.key === gestureKey) h.last = snapshotAt(el.current);
    };
    node.addEventListener("click", recapture, true);
    node.addEventListener("pointerdown", capture, true);
    node.addEventListener("touchstart", capture, { capture: true, passive: true });
    return () => {
      clearTimeout(timer);
      node.removeEventListener("click", recapture, true);
      node.removeEventListener("pointerdown", capture, true);
      node.removeEventListener("touchstart", capture, true);
    };
  }, [gestureKey]);
  // Popups (role="dialog") can also be flicked away in any direction. A rightward
  // swipe is left to the page gesture below; this handles left, up and down.
  useLayoutEffect(() => {
    const node = el.current;
    if (!node || props.role !== "dialog" || !back) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let g = null;
    const canScroll = (target, dy) => {
      for (let n = target; n; n = n.parentElement) {
        const oy = getComputedStyle(n).overflowY;
        if ((oy === "auto" || oy === "scroll") && n.scrollHeight > n.clientHeight + 1) {
          if (dy > 0 && n.scrollTop > 0) return true;
          if (dy < 0 && n.scrollTop + n.clientHeight < n.scrollHeight - 1) return true;
        }
        if (n === node) break;
      }
      return false;
    };
    const reset = () => {
      node.style.transition = "";
      node.style.transform = "";
      node.style.opacity = "";
    };
    const swallowClick = () => {
      const stop = (e) => {
        e.stopPropagation();
        e.preventDefault();
      };
      document.addEventListener("click", stop, true);
      setTimeout(() => document.removeEventListener("click", stop, true), 350);
    };
    const start = (e) => {
      if (
        e.touches.length !== 1 ||
        e.target.closest?.("input,select,textarea,canvas,[data-gesture-lock],[data-storage-zone]") ||
        inScrollable(e.target, node)
      ) {
        g = null;
        return;
      }
      const t = e.touches[0];
      g = { x: t.clientX, y: t.clientY, target: e.target, on: false, dx: 0, dy: 0, samples: [{ x: 0, y: 0, t: e.timeStamp }] };
    };
    const move = (e) => {
      if (!g || e.touches.length !== 1) return;
      const t = e.touches[0],
        dx = t.clientX - g.x,
        dy = t.clientY - g.y;
      if (!g.on) {
        const vertical = Math.abs(dy) >= 7 && Math.abs(dx) < Math.abs(dy);
        const left = dx < -8 && Math.abs(dy) < Math.abs(dx);
        if (!vertical && !left) {
          if (dx > 10) g = null; // rightward: the page gesture handles it
          return;
        }
        if ((vertical && canScroll(g.target, dy)) || !e.cancelable) {
          g = null;
          return;
        }
        g.on = true;
        node.style.transition = "none";
      }
      e.preventDefault();
      g.dx = dx;
      g.dy = dy;
      const dist = Math.hypot(dx, dy);
      node.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
      node.style.opacity = String(Math.max(0.35, 1 - dist / 420));
      g.samples.push({ x: dx, y: dy, t: e.timeStamp });
      g.samples = g.samples.filter((s) => e.timeStamp - s.t <= 90);
    };
    const end = (e, released) => {
      if (!g) return;
      const cur = g;
      g = null;
      if (!cur.on) return;
      swallowClick();
      const dist = Math.hypot(cur.dx, cur.dy) || 1;
      const a = cur.samples[0],
        b = cur.samples.at(-1);
      const speed = Math.hypot(b.x - a.x, b.y - a.y) / Math.max(1, b.t - a.t);
      if (released && (dist > 90 || speed > 0.5)) {
        node.style.transition = "transform 0.2s ease-out, opacity 0.2s ease-out";
        node.style.transform = `translate3d(${(cur.dx / dist) * innerWidth * 1.1}px, ${(cur.dy / dist) * innerHeight * 1.1}px, 0)`;
        node.style.opacity = "0";
        setTimeout(() => {
          backFromSwipe();
          setTimeout(reset, 80);
        }, 190);
      } else {
        node.style.transition = "transform 0.2s ease-out, opacity 0.2s ease-out";
        node.style.transform = "";
        node.style.opacity = "";
        setTimeout(reset, 220);
      }
    };
    const onEnd = (e) => end(e, true);
    const onCancel = (e) => end(e, false);
    node.addEventListener("touchstart", start, { passive: true });
    node.addEventListener("touchmove", move, { passive: false });
    node.addEventListener("touchend", onEnd);
    node.addEventListener("touchcancel", onCancel);
    return () => {
      node.removeEventListener("touchstart", start);
      node.removeEventListener("touchmove", move);
      node.removeEventListener("touchend", onEnd);
      node.removeEventListener("touchcancel", onCancel);
      reset();
    };
  }, [!!back, props.role]);
  useLayoutEffect(() => {
    const node = el.current;
    if (!back || !node) return;
    let drag = null;
    let frame = 0;
    let exitFrame = 0;
    let offset = 0;
    let settling = false;
    let paintFrame = 0;
    let transition;
    let peek = null;
    let peekLeft = 0;
    // One back step per swipe: a second swipe landing while the first is still
    // finishing must not skip a level.
    let lastCommit = 0;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const destinationSnapshot = () => {
      // A page nested inside the main page (Journal, Lab, Bag...) has no
      // history of its own on its first screen; the screen it came from is
      // the main page's previous screen.
      const stack = history.current.stack;
      // `backKey` names the screen back really goes to; show that one.
      return backKey
        ? [...stack].reverse().find((s) => s.key === backKey)
        : stack.at(-1) ||
          (Component === "main" || internalBack
            ? null
            : mainBackKey
              ? [...(mainHistory?.current.stack || [])].reverse().find((x) => x.key === mainBackKey)
              : mainHistory?.current.stack.at(-1));
    };
    const scrolledHome = (snap) => snap?.key === "home" && snap.scroll > 0;
    const showPeek = () => {
      const snap = destinationSnapshot();
      if (peek || !snap || snap.key === history.current.key || scrolledHome(snap) || reduced.matches)
        return;
      peek = buildPeek(snap);
      const left = node.getBoundingClientRect().left - offset;
      // A full-page screen inset by its parent's padding carries that margin
      // along with it, so the revealed strip starts at the page's own edge
      // instead of cutting a hard strip into the margin before it moves.
      const fill =
        left > 0 &&
        node.matches("main, main > .swipe-page:not(.panel):not(.modal)");
      peekLeft = fill ? 0 : left;
      node.parentNode.insertBefore(peek, node);
      node.style.boxShadow = fill
        ? `-${left}px 0 0 0 var(--bg), -${left + 10}px 0 28px rgba(0,0,0,0.35)`
        : "-10px 0 28px rgba(0,0,0,0.35)";
    };
    const hidePeek = () => {
      peek?.remove();
      peek = null;
      node.style.boxShadow = "";
    };
    const paint = (value) => {
      offset = value;
      node.style.transform = value ? `translate3d(${value}px,0,0)` : "";
      if (peek) {
        const w = node.clientWidth || 1;
        const p = Math.min(1, value / w);
        const shift = -0.3 * w * (1 - p);
        peek.style.transform = `translate3d(${shift}px,0,0)`;
        // Only the strip the page has slid away from shows the previous
        // screen; everything else stays the page's own background.
        peek.style.clipPath = `inset(0 ${Math.max(0, window.innerWidth - (peekLeft + value - shift))}px 0 0)`;
        peek.lastChild.style.opacity = String(0.3 * (1 - p));
      }
      if (!value && !drag) hidePeek();
    };
    function settle(target, velocity, done, exitAt) {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(paintFrame);
      settling = true;
      const startTime = performance.now();
      const displacement = offset - target;
      const rate = 19;
      const initialVelocity = velocity * 1000;
      function step(now) {
        const t = (now - startTime) / 1000;
        // Closed-form critically damped spring, continuous at finger release.
        const distance =
          (displacement + (initialVelocity + rate * displacement) * t) *
          Math.exp(-rate * t);
        // A page leaving the screen ends the moment it is gone, while it is
        // still moving: the spring's slow tail would otherwise leave a sliver
        // crawling at the right edge before it vanishes.
        const gone = exitAt !== undefined && target + distance >= exitAt;
        if (gone || (Math.abs(distance) <= 0.75 && t > 0.032) || t >= 0.55) {
          settling = false;
          if (done && exitAt !== undefined) {
            // Put the page (and its shadow) fully off screen and let that frame reach the display before the screens
            // are swapped. Building the next screen holds up drawing, which otherwise left a sliver of the old page
            // frozen at the right edge until it was ready.
            lastCommit = performance.now();
            node.style.boxShadow = "";
            paint(window.innerWidth + 40);
            exitFrame = requestAnimationFrame(() => {
              exitFrame = requestAnimationFrame(finish);
            });
          } else finish();
          return;
        }
        paint(Math.max(0, target + distance));
        frame = requestAnimationFrame(step);
      }
      function finish() {
          exitFrame = 0;
          if (done) {
            // The revealed screen was already on show: don't replay its entrance.
            const root = document.documentElement;
            root.dataset.noStagger = "";
            setTimeout(() => delete root.dataset.noStagger, 1000);
            // Swapping the screens can tear the revealed copy out of the page
            // (its parent re-renders), so hold on to it and put it back.
            let held = peek;
            const heldParent = held?.parentNode;
            const peekKey = held ? destinationSnapshot()?.key : null;
            flushSync(done);
            // If the screen that really opened is not the one that was revealed (the page's Back went elsewhere
            // than the screen history expected), drop the copy at once instead of letting it linger on screen.
            if (held && Component === "main" && peekKey && peekKey !== "__previous__") {
              const liveKey = mainHistory?.current?.key;
              if (liveKey && liveKey !== peekKey) {
                held.remove();
                held = null;
                peek = null;
              }
            }
            // Same parent as before: a fixed box is positioned against its
            // parent's containing block, so moving it shifts the picture.
            if (held && !held.isConnected)
              (heldParent?.isConnected ? heldParent : document.body).append(held);
            // Keep the revealed copy on top briefly: the real screen's
            // images and canvases may not have painted yet, and the copy is
            // identical, so the hand-over is seamless.
            if (held) {
              const lingering = held;
              peek = null;
              Object.assign(lingering.style, {
                transform: "none",
                clipPath: "none",
                // Above the page but below the tab bar, which must stay put.
                zIndex: String(
                  Math.max(
                    1,
                    (parseInt(
                      getComputedStyle(
                        document.querySelector(".bottom-nav") || document.body,
                      ).zIndex,
                      10,
                    ) || 2) - 1,
                  ),
                ),
              });
              lingering.lastChild.style.opacity = "0";
              // Long enough for the real screen's (shortened) entrance
              // animations to finish: their first frame is invisible, which
              // showed as a one-frame blank list.
              setTimeout(() => lingering.remove(), 160);
            }
          }
          paint(0);
      }
      frame = requestAnimationFrame(step);
    }
    function commitPage(distance, velocity) {
      // With the previous screen already showing underneath, slide the page
      // away first and swap the real screens afterwards. A view transition
      // would render the (possibly heavy) destination before the animation
      // can start, which is the stall seen leaving the Kanto list.
      if (
        peek ||
        scrolledHome(destinationSnapshot()) ||
        !document.startViewTransition ||
        document.documentElement.hasAttribute("data-swipe-transition")
      ) {
        // Aim past the edge so the page is still moving at full speed when
        // it leaves the screen.
        settle(
          offset + distance + 90,
          velocity,
          () => {
            lastCommit = performance.now();
            backFromSwipe();
          },
          offset + distance,
        );
        return;
      }
      // Capture the outgoing page at its release position, then mount the real
      // destination underneath. The browser owns both compositor layers.
      const root = document.documentElement;
      root.dataset.swipeTransition = "";
      node.style.viewTransitionName = "rivals-outgoing";
      const duration = Math.max(
        120,
        Math.min(240, distance / Math.max(0.95, velocity)),
      );
      root.style.setProperty("--swipe-exit-distance", `${distance}px`);
      root.style.setProperty("--swipe-exit-duration", `${duration}ms`);
      transition = document.startViewTransition(() => {
        hidePeek();
        node.style.viewTransitionName = "";
        root.dataset.noStagger = "";
        setTimeout(() => delete root.dataset.noStagger, 1000);
        lastCommit = performance.now();
        flushSync(backFromSwipe);
        paint(0);
      });
      const current = transition;
      current.ready.catch(() => {});
      current.finished
        .finally(() => {
          delete root.dataset.swipeTransition;
          root.style.removeProperty("--swipe-exit-distance");
          root.style.removeProperty("--swipe-exit-duration");
          transition = null;
        })
        .catch(() => {});
    }
    // Touches that begin in the left-edge strip may land outside this page's
    // element (page margins), so they are claimed here when this is the
    // innermost mounted page.
    const EDGE = 28;
    const owner = () => pages.at(-1) === node;
    function start(event, point, id) {
      suppressClick.current = false;
      const inside = event.target.closest('[data-swipe-back="true"]');
      const edgeStart =
        id === "touch" &&
        (anywhere || point.clientX <= EDGE) &&
        !inside &&
        owner();
      if (
        transition ||
        exitFrame ||
        (inside !== node && !edgeStart) ||
        event.target.closest(
          "input,select,textarea,[data-storage-zone],[data-gesture-lock]",
        ) ||
        (props.role === "dialog" && inScrollable(event.target, node))
      )
        return;
      drag = {
        id,
        x: point.clientX,
        y: point.clientY,
        origin: offset,
        width: node.clientWidth,
        dx: offset,
        moved: false,
        samples: [{ x: offset, t: event.timeStamp }],
      };
    }
    function move(event, point, id) {
      if (drag?.id !== id) return;
      if (id === "touch" && (!event.cancelable || event.defaultPrevented)) {
        end(event, id, false);
        return;
      }
      const dx = point.clientX - drag.x;
      const dy = Math.abs(point.clientY - drag.y);
      if (!drag.moved) {
        if (
          event.target.closest("[data-lifted]") ||
          (dy >= 7 && Math.abs(dx) < dy * 1.4) ||
          (dx < -8 && !settling)
        ) {
          drag = null;
          return;
        }
        if (Math.abs(dx) < 5 || Math.abs(dx) < dy * 1.2) return;
        if (settling) {
          cancelAnimationFrame(frame);
          settling = false;
          drag.origin = offset - dx;
          drag.samples = [];
        }
        drag.moved = true;
        showPeek();
        if (id !== "touch") node.setPointerCapture(id);
      }
      if (id === "touch") event.preventDefault();
      drag.dx = Math.max(0, Math.min(drag.width, drag.origin + dx));
      drag.samples.push({ x: drag.dx, t: event.timeStamp });
      drag.samples = drag.samples.filter(
        (sample) => event.timeStamp - sample.t <= 90,
      );
      if (!reduced.matches && !paintFrame) {
        paintFrame = requestAnimationFrame(() => {
          paintFrame = 0;
          if (drag?.moved) paint(drag.dx);
        });
      }
    }
    function end(event, id, released) {
      if (drag?.id !== id) return;
      const current = drag;
      drag = null;
      if (!current.moved) return;
      cancelAnimationFrame(paintFrame);
      paintFrame = 0;
      const first = current.samples[0];
      const last = current.samples.at(-1);
      const velocity =
        first && last && last.t > first.t && event.timeStamp - last.t < 90
          ? (last.x - first.x) / (last.t - first.t)
          : 0;
      const commit =
        released &&
        performance.now() - lastCommit > 450 &&
        velocity >= -0.15 &&
        current.dx + Math.max(0, velocity) * 150 >=
          Math.min(110, current.width * 0.28);
      suppressClick.current = true;
      if (reduced.matches) {
        if (commit) backFromSwipe();
        return;
      }
      paint(current.dx);
      if (commit && !confirmBack) {
        commitPage(
          Math.max(0, window.innerWidth - node.getBoundingClientRect().left),
          velocity,
        );
      } else {
        settle(0, velocity);
        if (commit) backFromSwipe();
      }
    }
    const pointerEnd = (event) => {
      if (event.pointerType !== "touch")
        end(event, event.pointerId, event.type === "pointerup");
    };
    const listeners = {
      touchstart: (event) => {
        if (event.touches.length === 1) start(event, event.touches[0], "touch");
        else end(event, "touch", false);
      },
      touchmove: (event) => {
        if (event.touches.length === 1) move(event, event.touches[0], "touch");
      },
      touchend: (event) => end(event, "touch", true),
      touchcancel: (event) => end(event, "touch", false),
      pointerdown: (event) => {
        if (
          event.pointerType !== "touch" &&
          event.isPrimary &&
          event.button === 0
        )
          start(event, event, event.pointerId);
      },
      pointermove: (event) => {
        if (event.pointerType !== "touch") move(event, event, event.pointerId);
      },
      pointerup: pointerEnd,
      pointercancel: pointerEnd,
      lostpointercapture: pointerEnd,
    };
    // Touch events follow the element where the touch began, which may be
    // outside this page for edge swipes, so they are observed on the document.
    const touchTypes = ["touchstart", "touchmove", "touchend", "touchcancel"];
    for (const [type, listener] of Object.entries(listeners))
      (touchTypes.includes(type) ? document : node).addEventListener(
        type,
        listener,
        { passive: type !== "touchmove" },
      );
    pages.push(node);
    return () => {
      pages.splice(pages.indexOf(node), 1);
      for (const [type, listener] of Object.entries(listeners))
        (touchTypes.includes(type) ? document : node).removeEventListener(
          type,
          listener,
        );
      cancelAnimationFrame(frame);
      cancelAnimationFrame(exitFrame);
      cancelAnimationFrame(paintFrame);
      node.style.transform = "";
      hidePeek();
      suppressClick.current = false;
    };
  }, [Boolean(back), gestureKey, confirmBack, anywhere, backKey]);
  return (
    <Component
      {...props}
      ref={(node) => {
        el.current = node;
        if (forwardedRef) forwardedRef.current = node;
      }}
      data-swipe-back={back ? "true" : "false"}
      className={`swipe-page ${className}`}
      onClickCapture={(e) => {
        if (suppressClick.current && e.detail !== 0) {
          suppressClick.current = false;
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      {children}
    </Component>
  );
}

// Dropdown whose options (and current value) show a colour sample.
// options: [[value, name, swatchNode]]
export function ColorSelect({
  label,
  value,
  options,
  onChange,
  hideLabel = false,
}) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  useEffect(() => {
    if (!open) return;
    const close = (e) => {
      if (!root.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  const current = options.find(([v]) => v === value) || options[0];
  return (
    <div className="app-select-field color-select-field" ref={root}>
      <span className={hideLabel ? "sr-only" : undefined}>{label}</span>
      <span className="app-select-control color-select-control">
        <button
          type="button"
          className="color-select-button"
          aria-label={label}
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {current[2]}
          <span className="color-select-name">{current[1]}</span>
        </button>
        <Icon name="chevron" size={18} />
        {open && (
          <ul className="color-select-list" role="listbox" aria-label={label}>
            {options.map(([v, name, swatch]) => (
              <li key={v} role="option" aria-selected={v === value}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(v);
                    setOpen(false);
                  }}
                >
                  {swatch}
                  <span>{name}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </span>
    </div>
  );
}
