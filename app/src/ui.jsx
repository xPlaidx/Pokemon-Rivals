import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import ReactDOM from "react-dom";
const flushSync = (fn) => ReactDOM.flushSync ? ReactDOM.flushSync(fn) : fn();
import { Icon } from "./art";
import { haptic } from "./haptics";
import { refreshedMotion, refreshedMotionReduced, subscribeToRefreshedMotion } from "./refreshed-motion";
import { editingText, keyboardIsUp } from "./surface-motion";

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
  if (node.hasAttribute("data-swipe-full-screen")) {
    // This is only a visual copy. It must not count as the active modal or
    // duplicate the live dialog's label IDs while the swipe is in flight.
    clone.removeAttribute("aria-modal");
    clone.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
  }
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
    innerScroll: [...node.querySelectorAll("[data-swipe-scroll]")].map((el) => el.scrollTop),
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
// Trainer ID lives outside main, so its return preview must use the actual card
// the player left, not the previous tab underneath that card.
export function captureTrainerCardPeek(node) {
  if (!node) return null;
  const snap = snapshotOf(node, "trainer-id");
  snap.clone.removeAttribute("aria-modal");
  snap.clone.removeAttribute("role");
  snap.clone.querySelectorAll("[id]").forEach(child => child.removeAttribute("id"));
  snap.clone.querySelectorAll(".trainer-id-scroll").forEach(pane => { pane.style.maxHeight = "none"; });
  Object.assign(snap.clone.style, {
    animation: "none", transition: "none", margin: "0", width: "100%",
    display: "flex", flexDirection: "column", overflow: "hidden",
    height: node.offsetHeight + "px", maxHeight: "none",
  });
  snap.cardState = {
    scrollTop: node.querySelector(".trainer-id-root")?.scrollTop || 0,
    badgeLeft: node.querySelector(".badge-pages")?.scrollLeft || 0,
    details: [...node.querySelectorAll("details")].map(el => el.open),
    viewport: [window.innerWidth, window.innerHeight],
  };
  return snap;
}
function buildPeek(snap) {
  const peek = document.createElement("div");
  peek.className = "swipe-peek";
  peek.setAttribute("aria-hidden", "true");
  peek.inert = true;
  if (snap.cardState) {
    peek.dataset.swipePreview = "trainer-id";
    peek.style.background = "var(--bg)";
  }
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
// The nearest enabled page owns the gesture, including full-screen overlays.
// Places an empty-screen swipe must not start from: popups, their backdrops and the tab bar.
const EMPTY_START_BLOCKED =
  '[role="dialog"],[aria-modal="true"],[class*="backdrop"],[class*="overlay"],[class*="sheet"],nav,.bottom-nav,[data-popup-standard]';
// Screen histories kept for pages that ask (`historyKey`) while they are closed.
const savedHistories = new Map();
export function SwipePage({
  back,
  children,
  className = "",
  as: Component = "section",
  gestureKey,
  confirmBack = false,
  // A full-screen modal page can use the page gesture; ordinary dialogs cannot.
  swipeFullScreen = false,
  // A specific stacked dialog can opt into horizontal dismissal while
  // ordinary popups stay blocking and keep the app underneath still.
  swipeModal = false,
  edgeOnly = false,
  confinedReturn = false,
  returnPreview,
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
  // This overlay's real destination is already mounted and visible beneath it.
  // Do not slide in a second copy of that screen when the swipe is released.
  liveUnderlay = false,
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
    if (!node || confinedReturn || (swipeModal && edgeOnly && liveUnderlay)) return;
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
  const isPopup = props.role === "dialog" && !swipeFullScreen && !swipeModal;
  useLayoutEffect(() => {
    const node = el.current;
    if (!back || !node || isPopup) return;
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
    const nonBattle = () => !node.closest(".page-battle, .has-battle");
    const canRefresh = () => nonBattle() && refreshedMotion();
    const validReturn = () => {
      const viewport = returnPreview?.cardState?.viewport;
      return viewport?.[0] === window.innerWidth && viewport?.[1] === window.innerHeight;
    };
    const track = confinedReturn ? node.querySelector(":scope > .trainer-id-track") : null;
    const outgoing = track?.querySelector(':scope > [data-active="true"]');
    const incoming = outgoing?.previousElementSibling;
    const reduceGesture = () => (confinedReturn && (!outgoing || !incoming)) || reduced.matches || (!node.closest(".page-battle, .has-battle") && refreshedMotionReduced());
    const destinationSnapshot = () => {
      // A page nested inside the main page (Journal, Lab, Bag...) has no
      // history of its own on its first screen; the screen it came from is
      // the main page's previous screen.
      if (liveUnderlay) return null;
      if (returnPreview !== undefined) {
        return validReturn() ? returnPreview : null;
      }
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
      if (confinedReturn) return;
      const snap = destinationSnapshot();
      if (peek || !snap || snap.key === history.current.key || scrolledHome(snap) || reduceGesture())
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
      if (snap.cardState) {
        const scroll = snap.clone.querySelector(".trainer-id-root");
        if (scroll) scroll.scrollTop = snap.cardState.scrollTop;
        const badges = snap.clone.querySelector(".badge-pages");
        if (badges) badges.scrollLeft = snap.cardState.badgeLeft;
      }
      snap.clone.querySelectorAll("[data-swipe-scroll]").forEach((el, index) => {
        el.scrollTop = snap.innerScroll[index] || 0;
      });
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
      if (confinedReturn) {
        if (!outgoing || !incoming) return;
        if (value > 0) {
          incoming.dataset.trainerUnderlay = "";
          outgoing.dataset.trainerOutgoing = "";
          outgoing.style.transform = `translate3d(${Math.min(track.clientWidth,value)}px,0,0)`;
        } else resetTrack();
        return;
      }
      node.style.transform = value ? `translate3d(${value}px,0,0)` : "";
      if (peek) {
        const w = node.clientWidth || 1;
        const p = Math.min(1, value / w);
        const shift = returnPreview !== undefined ? 0 : -(canRefresh() ? .10 : .30) * w * (1 - p);
        peek.style.transform = `translate3d(${shift}px,0,0)`;
        // Only the strip the page has slid away from shows the previous
        // screen; everything else stays the page's own background.
        peek.style.clipPath = `inset(0 ${Math.max(0, window.innerWidth - (peekLeft + value - shift))}px 0 0)`;
        peek.lastChild.style.opacity = String((returnPreview !== undefined ? .10 : canRefresh() ? .16 : .30) * (1 - p));
      }
      if (!value && !drag) hidePeek();
    };
    function resetTrack() {
      if (incoming) delete incoming.dataset.trainerUnderlay;
      if (outgoing) {
        delete outgoing.dataset.trainerOutgoing;
        outgoing.style.transform = "";
      }
    }
    function settle(target, velocity, done, exitAt) {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(paintFrame);
      settling = true;
      const startTime = performance.now();
      const displacement = offset - target;
      const rate = canRefresh() ? 25 : 19;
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
          if (done && confinedReturn) {
            // The destination is already painted in the same popup. Switch the
            // live panels in one render, without page snapshots or entrance replay.
            lastCommit = performance.now();
            flushSync(done);
            paint(0);
          } else if (done && exitAt !== undefined) {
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
            if (!liveUnderlay) {
              const root = document.documentElement;
              root.dataset.noStagger = "";
              setTimeout(() => delete root.dataset.noStagger, 1000);
            }
            // Swapping the screens can tear the revealed copy out of the page
            // (its parent re-renders), so hold on to it and put it back.
            // The live Trainer ID modal mounts in the same frame. A stale
            // clone would otherwise linger beside its backdrop.
            if (returnPreview !== undefined) hidePeek();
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
      if (confinedReturn) {
        const width = track?.clientWidth || node.clientWidth;
        settle(width + 50, velocity, backFromSwipe, width);
        return;
      }
      if (
        liveUnderlay ||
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
      if (edgeOnly && point.clientX > Math.max(EDGE, node.getBoundingClientRect().left - offset + EDGE)) return;
      if (swipeModal && (!owner() || event.target.closest("[data-swipe-modal-surface]") !== node.parentNode)) return;
      // A portaled full-screen dialog owns the touch even while another page
      // remains mounted beneath it.
      if (event.target.closest('[data-swipe-full-screen]') && inside !== node) return;
      // A short page leaves empty screen below it. A touch there lands on the shell, not the page, so it counts as
      // a touch on the page (never on a popup, a backdrop or the tab bar).
      const emptyStart =
        id === "touch" &&
        props.role !== "dialog" &&
        !inside &&
        !event.target.closest(EMPTY_START_BLOCKED) &&
        owner();
      const edgeStart =
        id === "touch" &&
        (anywhere || point.clientX <= EDGE || emptyStart) &&
        !inside &&
        owner();
      if (
        transition ||
        exitFrame ||
        (nonBattle() && (keyboardIsUp() || editingText() ||
          (!!event.target.closest("dialog[open],[role='dialog']") && !swipeFullScreen && !swipeModal))) ||
        (inside !== node && !edgeStart) ||
        event.target.closest(
          "input,select,textarea,[data-storage-zone],[data-gesture-lock]",
        )
      )
        return;
      drag = {
        id,
        x: point.clientX,
        y: point.clientY,
        origin: offset,
        width: track?.clientWidth || node.clientWidth,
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
        if (Math.abs(dx) < (edgeOnly ? 12 : 5) || Math.abs(dx) < dy * (edgeOnly ? 1.65 : 1.2)) return;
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
      if (!reduceGesture() && !paintFrame) {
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
      if (reduceGesture()) {
        paint(0);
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
    // A resized or backgrounded viewport cannot continue an old finger path.
    // Drop the peek and the transform, not scroll position or the current page.
    const interrupt = () => {
      if (!nonBattle()) return;
      transition?.skipTransition();
      if (!drag && !settling && !exitFrame && !offset) return;
      const pointer = drag?.id;
      if (drag?.moved) suppressClick.current = true;
      drag = null;
      settling = false;
      cancelAnimationFrame(frame);
      cancelAnimationFrame(exitFrame);
      cancelAnimationFrame(paintFrame);
      frame = exitFrame = paintFrame = 0;
      paint(0);
      if (typeof pointer === "number" && node.hasPointerCapture?.(pointer)) node.releasePointerCapture(pointer);
    };
    const interruptForKeyboard = () => { if (editingText() || keyboardIsUp()) interrupt(); };
    const onVisibility = () => { if (document.hidden) interrupt(); };
    const unsubscribe = subscribeToRefreshedMotion(() => { if (reduceGesture() || !refreshedMotion()) interrupt(); });
    reduced.addEventListener("change", interrupt);
    window.addEventListener("resize", interrupt);
    document.addEventListener("focusin", interruptForKeyboard);
    document.addEventListener("visibilitychange", onVisibility);
    window.visualViewport?.addEventListener("resize", interruptForKeyboard);
    pages.push(node);
    return () => {
      unsubscribe();
      reduced.removeEventListener("change", interrupt);
      window.removeEventListener("resize", interrupt);
      document.removeEventListener("focusin", interruptForKeyboard);
      document.removeEventListener("visibilitychange", onVisibility);
      window.visualViewport?.removeEventListener("resize", interruptForKeyboard);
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
      resetTrack();
      hidePeek();
      suppressClick.current = false;
    };
  }, [Boolean(back), gestureKey, confirmBack, anywhere, backKey, isPopup, liveUnderlay, internalBack, swipeModal, edgeOnly, confinedReturn, returnPreview]);
  return (
    <Component
      {...props}
      ref={(node) => {
        el.current = node;
        if (forwardedRef) forwardedRef.current = node;
      }}
      data-swipe-back={back ? "true" : "false"}
      data-swipe-full-screen={swipeFullScreen ? "" : undefined}
      data-swipe-modal={swipeModal && back ? "" : undefined}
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

const DROPDOWN_MAX = 260;
const DROPDOWN_MIN = 120;
const DROPDOWN_GAP = 6;
const DROPDOWN_EDGE = 12;
// Where a dropdown list should open for a field at `rect`, given the list's natural height.
export function placeDropdown(rect, natural, viewport = {}) {
  const vh = viewport.height ?? window.visualViewport?.height ?? window.innerHeight;
  const nav = viewport.navTop ?? document.querySelector(".bottom-nav")?.getBoundingClientRect().top;
  const bottomEdge = Math.min(vh, nav > 0 ? nav : vh) - DROPDOWN_EDGE;
  const below = bottomEdge - rect.bottom - DROPDOWN_GAP;
  const above = rect.top - DROPDOWN_EDGE - DROPDOWN_GAP;
  const want = Math.min(natural, DROPDOWN_MAX);
  const up = below < want && above > below;
  const room = up ? above : below;
  return { up, max: Math.max(DROPDOWN_MIN, Math.min(DROPDOWN_MAX, Math.floor(room))) };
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
  const [place, setPlace] = useState({ up: false, max: 260 });
  const root = useRef(null);
  const list = useRef(null);
  // Open downward when there is room, otherwise upward, and never taller than the room
  // left between the screen edge (or the bottom nav) and the field, so every option can be reached.
  useLayoutEffect(() => {
    if (!open) return;
    const measure = () => {
      const field = root.current, ul = list.current;
      if (!field || !ul) return;
      setPlace(placeDropdown(field.getBoundingClientRect(), ul.scrollHeight));
    };
    measure();
    window.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("resize", measure);
    };
  }, [open]);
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
          <ul
            ref={list}
            className={`color-select-list${place.up ? " opens-up" : ""}`}
            role="listbox"
            aria-label={label}
            style={{ maxHeight: place.max }}
          >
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
