import { useEffect } from "react";

// The one standard every popup, sheet and dialog follows (docs/POPUPS-AUDIT.md):
//  1. Sized to its content, never taller than ~85% of the screen (see popups.css).
//  2. No swipe to dismiss. A tap outside closes it, unless it asks for a required choice.
//  3. A popup that scrolls gets a close control pinned at the top and at the bottom.
//  4. A popup that scrolls shows a thin scrollbar (iOS hides them unless they are styled).
// Popups are written as a dimmed backdrop holding one panel. This watches for them, marks the ones that scroll, and pins
// the two close bars. The bars close the popup the way a tap outside would, so they only appear on popups that allow it.

export const BACKDROPS = ".modal-backdrop, .catch-summary-backdrop, .reward-backdrop, .move-info-backdrop";
const GAP = 2;

export function popupPanel(backdrop) {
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
    if (el.closest(".popup-bar") || el.scrollHeight <= el.clientHeight + GAP) continue;
    const oy = getComputedStyle(el).overflowY;
    if (oy === "auto" || oy === "scroll") return true;
  }
  return false;
}

function bar(kind, label, panel) {
  const el = document.createElement("div");
  el.className = `popup-bar popup-bar-${kind}`;
  el.dataset.gestureLock = "true";
  const button = document.createElement("button");
  button.type = "button";
  button.className = kind === "top" ? "popup-bar-x" : "btn secondary popup-bar-close";
  button.setAttribute("aria-label", kind === "top" ? "Close popup" : "Close");
  button.textContent = kind === "top" ? "✕" : label;
  button.addEventListener("click", (e) => {
    e.stopPropagation();
    // Same as a tap outside the popup: the popup decides what that means (a confirmation cancels, never confirms).
    panel.parentElement?.click();
  });
  el.append(button);
  return el;
}

function sync(backdrop) {
  const panel = popupPanel(backdrop);
  if (!panel || panel.closest("[data-popup-standard='off']") || backdrop.dataset.popupStandard === "off") return;
  const scrolls = popupScrolls(panel);
  panel.classList.add("popup-panel");
  const dismissible = dismissOnOutsideTap(backdrop);
  panel.dataset.popupScrolls = scrolls ? "true" : "false";
  panel.dataset.popupDismissible = dismissible ? "true" : "false";
  const hasBars = panel.querySelector(":scope > .popup-bar");
  if (scrolls && dismissible && !hasBars) {
    const cs = getComputedStyle(panel);
    const bg = cs.backgroundColor;
    panel.style.setProperty("--popup-bar-bg", /rgba\(.*,\s*0(\.\d+)?\)$/.test(bg) || bg === "transparent" ? "var(--sheet, var(--surface, #fff))" : bg);
    panel.style.setProperty("--popup-pad-x", cs.paddingLeft);
    panel.style.setProperty("--popup-pad-top", cs.paddingTop);
    panel.style.setProperty("--popup-pad-bottom", cs.paddingBottom);
    panel.prepend(bar("top", "", panel));
    panel.append(bar("bottom", "Close", panel));
  } else if ((!scrolls || !dismissible) && hasBars) {
    panel.querySelectorAll(":scope > .popup-bar").forEach((el) => el.remove());
  }
}

export function PopupStandard() {
  useEffect(() => {
    const seen = new WeakSet();
    const resize = new ResizeObserver((entries) => entries.forEach((e) => sync(e.target.parentElement)));
    let frame = 0;
    const scan = () => {
      frame = 0;
      document.querySelectorAll(BACKDROPS).forEach((backdrop) => {
        const panel = popupPanel(backdrop);
        if (panel && !seen.has(panel)) {
          seen.add(panel);
          resize.observe(panel);
        }
        sync(backdrop);
      });
    };
    const queue = () => frame || (frame = requestAnimationFrame(scan));
    const mo = new MutationObserver((records) => {
      // Our own bars changing the tree must not loop.
      if (records.every((r) => [...r.addedNodes, ...r.removedNodes].every((n) => n.classList?.contains("popup-bar")))) return;
      queue();
    });
    mo.observe(document.body, { childList: true, subtree: true });
    addEventListener("resize", queue);
    scan();
    return () => {
      mo.disconnect();
      resize.disconnect();
      removeEventListener("resize", queue);
      cancelAnimationFrame(frame);
    };
  }, []);
  return null;
}
