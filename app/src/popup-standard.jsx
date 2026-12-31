import { useEffect } from "react";
import { editingText, panelArrival, watchMotionTriggers } from "./surface-motion";

// The one standard every popup, sheet and dialog follows (docs/POPUPS-AUDIT.md):
//  1. Sized to its content, never taller than ~85% of the screen (see popups.css).
//  2. No swipe to dismiss. A tap outside closes it, unless it asks for a required choice.
//  3. A popup that scrolls keeps its own close / continue control in reach (pinned, never duplicated).
//  4. A popup that scrolls shows a thin scrollbar (iOS hides them unless they are styled).
// Popups are written as a dimmed backdrop holding one panel. This watches for them, marks the ones that scroll, and pins
// the two close bars. The bars close the popup the way a tap outside would, so they only appear on popups that allow it.

export const BACKDROPS = ".modal-backdrop, .catch-summary-backdrop, .reward-backdrop, .move-info-backdrop";
const GAP = 2;

export function popupPanel(backdrop) {
  if (!backdrop?.isConnected) return undefined;
  return [...backdrop.children].find((el) => !el.classList.contains("popup-bar") && el.matches('[role="dialog"], .panel, .modal'));
}

// A tap outside closes the popup when the backdrop listens for it. Read the handler React attached.
export function dismissOnOutsideTap(backdrop) {
  const key = Object.keys(backdrop).find((k) => k.startsWith("__reactProps$"));
  return !!(key && backdrop[key]?.onClick);
}

// Whether the panel, or an area inside it, has more to show than fits.
export function popupScrolls(panel) {
  if (panel.scrollHeight > panel.clientHeight + GAP) return true;
  for (const el of panel.querySelectorAll("*")) {
    if (el.scrollHeight <= el.clientHeight + GAP) continue;
    const oy = getComputedStyle(el).overflowY;
    if (oy === "auto" || oy === "scroll") return true;
  }
  return false;
}

// The popup's own close / continue control, if it has one. We never add a second one.
const OWN_CONTROL = /^(close|done|continue|ok|okay|got it|dismiss|back|cancel|later|not now|maybe later|skip|no thanks|nevermind|✕|×|x)$/i;
function ownControls(panel) {
  return [...panel.querySelectorAll("button, [role='button']")].filter((b) => {
    const text = (b.getAttribute("aria-label") || b.textContent || "").trim();
    return OWN_CONTROL.test(text) || /\bclose\b/i.test(text);
  });
}
function scroller(panel, el) {
  for (let p = el.parentElement; p; p = p.parentElement) {
    if (p === panel || (p.scrollHeight > p.clientHeight + GAP && ["auto", "scroll"].includes(getComputedStyle(p).overflowY))) return p;
    if (p === panel.parentElement) break;
  }
  return panel;
}

// Keep the popup's own close/continue control reachable: when it would be scrolled out of view, pin the block that holds it
// to the top or bottom edge of whatever scrolls. Nothing is added; the original control just stays in reach.
function pinOwnControls(panel, scrolls) {
  panel.querySelectorAll("[data-popup-pin]").forEach((el) => {
    el.removeAttribute("data-popup-pin");
    el.removeAttribute("data-popup-pin-solo");
    el.style.removeProperty("--popup-pin-bg");
    el.style.removeProperty("--popup-pin-pad");
  });
  if (!scrolls) return;
  const done = new Set();
  for (const btn of ownControls(panel)) {
    const root = scroller(panel, btn);
    let target = btn;
    while (target.parentElement && target.parentElement !== root) target = target.parentElement;
    if (target === btn && btn.parentElement !== root) continue;
    if (done.has(target) || target.contains(root) || target.offsetHeight > root.clientHeight * 0.4) continue;
      const where = target.offsetTop + target.offsetHeight / 2 > root.scrollHeight / 2 ? "bottom" : "top";
    const cs = getComputedStyle(root);
    const bg = cs.backgroundColor;
    target.style.setProperty("--popup-pin-bg", /rgba\(.*,\s*0(\.\d+)?\)$/.test(bg) || bg === "transparent" ? "var(--sheet, var(--surface, #fff))" : bg);
    target.style.setProperty("--popup-pin-pad", where === "top" ? cs.paddingTop : cs.paddingBottom);
    target.style.setProperty("--popup-pin-x", cs.paddingLeft);
    target.dataset.popupPin = where;
    if (target === btn) target.dataset.popupPinSolo = "true";
    done.add(target);
  }
}

function sync(backdrop) {
  if (!backdrop?.isConnected || !backdrop.matches(BACKDROPS) || backdrop.dataset.popupStandard === "off") return;
  const panel = popupPanel(backdrop);
  if (!panel || panel.closest("[data-popup-standard='off']") || backdrop.dataset.popupStandard === "off") return;
  const scrolls = popupScrolls(panel);
  panel.classList.add("popup-panel");
  panel.dataset.popupScrolls = scrolls ? "true" : "false";
  const cs = getComputedStyle(panel);
  panel.style.setProperty("--popup-pad-top", cs.paddingTop);
  panel.style.setProperty("--popup-gap", cs.display === "grid" || cs.display === "flex" ? cs.rowGap : "0px");
  panel.dataset.popupDismissible = dismissOnOutsideTap(backdrop) ? "true" : "false";
  // Framed popups have independent bars outside their scrolling body.
  pinOwnControls(panel, scrolls && panel.dataset.popupLayout !== "framed");
}

export function PopupStandard() {
  useEffect(() => {
    const seen = new WeakSet();
    const stopTracking = watchMotionTriggers();
    const retryTimers = new Set();
    const resize = new ResizeObserver((entries) => entries.forEach(({target}) => {
      // A queued resize can arrive after React replaces a keyed modal panel.
      // Never dereference its detached parent or retain an obsolete observer.
      const backdrop = target.parentElement;
      if (!target.isConnected || !backdrop?.matches(BACKDROPS)) {
        resize.unobserve(target);
        seen.delete(target);
        return;
      }
      sync(backdrop);
    }));
    let frame = 0;
    const scan = () => {
      frame = 0;
      document.querySelectorAll(BACKDROPS).forEach((backdrop) => {
        const panel = popupPanel(backdrop);
        if (panel && !panel.closest("[data-popup-standard='off']") && !seen.has(panel)) {
          seen.add(panel);
          resize.observe(panel);
          if (panel.getAttribute("data-refreshed-arrival") !== "local" && !panel.closest("[data-build-handoff],[data-popup-standard='off']")) {
            panelArrival(panel);
          }
        }
        sync(backdrop);
      });
    };
    const queue = () => frame || (frame = requestAnimationFrame(scan));
    const mo = new MutationObserver((records) => {
            queue();
    });
    mo.observe(document.body, { childList: true, subtree: true });
    addEventListener("resize", queue);
    // With the on-screen keyboard up the visible area is much shorter than the screen. Every popup is sized to it (see the
    // data-keyboard rules in atlas.css), so a search field and its results stay above the keyboard instead of under it.
    const vv = window.visualViewport;
    const root = document.documentElement;
    // Only a focused text field can bring the keyboard up, and a pinch-zoom also shrinks the visual viewport, so both are
    // checked; otherwise a zoomed or half-dismissed page left every popup squeezed into a corner.
    let keyboard = false;
    const fit = () => {
      const h = vv ? vv.height : innerHeight;
      const shrunk = vv && innerHeight - h > 120 && (vv.scale || 1) < 1.05;
      // Focus often drops before the keyboard animates down. Keep the last
      // fit until the viewport expands so a tap on a search result doesn't
      // move the row before its click is delivered.
      keyboard = !!shrunk && (editingText() || keyboard);
      if (keyboard) {
        root.dataset.keyboard = "up";
        root.style.setProperty("--kb-vh", `${Math.round(h)}px`);
        root.style.setProperty("--kb-top", `${Math.round(vv.offsetTop)}px`);
      } else {
        delete root.dataset.keyboard;
        root.style.removeProperty("--kb-vh");
        root.style.removeProperty("--kb-top");
      }
    };
    const refit = () => {
      for (const timer of retryTimers) clearTimeout(timer);
      retryTimers.clear();
      fit();
      for (const delay of [120, 400]) {
        const timer = setTimeout(() => { retryTimers.delete(timer); fit(); }, delay);
        retryTimers.add(timer);
      }
    };
    fit();
    vv?.addEventListener("resize", fit);
    vv?.addEventListener("scroll", fit);
    addEventListener("focusin", refit);
    addEventListener("focusout", refit);
    addEventListener("orientationchange", refit);
    scan();
    return () => {
      stopTracking();
      for (const timer of retryTimers) clearTimeout(timer);
      vv?.removeEventListener("resize", fit);
      vv?.removeEventListener("scroll", fit);
      removeEventListener("focusin", refit);
      removeEventListener("focusout", refit);
      removeEventListener("orientationchange", refit);
      delete root.dataset.keyboard;
      root.style.removeProperty("--kb-vh");
      root.style.removeProperty("--kb-top");
      mo.disconnect();
      resize.disconnect();
      removeEventListener("resize", queue);
      cancelAnimationFrame(frame);
    };
  }, []);
  return null;
}
