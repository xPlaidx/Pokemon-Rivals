import { haptic } from "./haptics";
import { sound } from "./polish";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "./art";
import { tabScrollStep } from "./tab-scroll";

export default function MainTabs({ tabs, active, screen, onSelect, badges = {}, live = {}, onLongPress = {} }) {
  const longPressed = useRef(false);
  const nav = useRef(null);
  const lens = useRef(null);
  const gesture = useRef(null);
  const spring = useRef({ x: null, velocity: 0, frame: 0 });
  const [preview, setPreview] = useState(null);
  // Like Instagram: the bar shrinks while you scroll down and grows back as soon as you scroll up
  // (or reach the top, or change tab).
  const [compact, setCompact] = useState(false);
  const scroll = useRef({ last: 0, travel: 0, compact: false, quietUntil: 0 });
  useEffect(() => {
    scroll.current.last = Math.max(0, window.scrollY);
    const onScroll = () => {
      const st = scroll.current;
      // Right after a tab change the page restores its old scroll position: that jump isn't the player
      // scrolling, so the bar stays full size and the new position becomes the starting point.
      if (performance.now() < st.quietUntil) {
        st.last = Math.max(0, window.scrollY);
        st.travel = 0;
        return;
      }
      scroll.current = { ...tabScrollStep(st, window.scrollY, document.documentElement.scrollHeight - window.innerHeight), quietUntil: st.quietUntil };
      setCompact(scroll.current.compact);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("rivals:swipe-back", restoreSize);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("rivals:swipe-back", restoreSize);
    };
  }, []);
  function restoreSize() {
    scroll.current = { last: Math.max(0, window.scrollY), travel: 0, compact: false, quietUntil: performance.now() + 700 };
    setCompact(false);
  }
  useLayoutEffect(restoreSize, [active, screen]);
  useLayoutEffect(() => {
    const state = spring.current;
    // `snap`: the bar itself is resizing (scroll shrink), so the highlight follows it exactly.
    const update = (snap = false) => {
      if (gesture.current?.moving) return;
      const target = [...nav.current.querySelectorAll("[data-tab]")].find(
        (button) => button.dataset.tab === (preview || active),
      );
      lens.current.hidden = !target;
      if (!target) return;
      const x = target.offsetLeft;
      const y = target.offsetTop;
      lens.current.style.width = target.offsetWidth + "px";
      lens.current.style.height = target.offsetHeight + "px";
      cancelAnimationFrame(state.frame);
      const paint = () => {
        lens.current.style.transform = `translate3d(${state.x}px,${y}px,0)`;
      };
      if (
        snap === true ||
        state.x === null ||
        matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        state.x = x;
        state.velocity = 0;
        paint();
        return;
      }
      let last = performance.now();
      const tick = (now) => {
        let time = Math.min((now - last) / 1000, 0.032);
        last = now;
        while (time > 0) {
          const step = Math.min(time, 1 / 120);
          state.velocity += (2000 * (x - state.x) - 90 * state.velocity) * step;
          state.x += state.velocity * step;
          time -= step;
        }
        paint();
        if (Math.abs(x - state.x) > 0.15 || Math.abs(state.velocity) > 0.3)
          state.frame = requestAnimationFrame(tick);
      };
      state.frame = requestAnimationFrame(tick);
    };
    update();
    const resize = new ResizeObserver(() => update(true));
    resize.observe(nav.current);
    return () => {
      resize.disconnect();
      cancelAnimationFrame(state.frame);
    };
  }, [active, preview]);
  const tabAt = (x, y) =>
    document.elementFromPoint(x, y)?.closest("[data-tab]")?.dataset.tab;
  return (
    <nav
      ref={nav}
      className="bottom-nav"
      data-compact={compact || undefined}
      aria-label="Main navigation"
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        const id = e.target.closest("[data-tab]")?.dataset.tab;
        if (!id) return;
        gesture.current = {
          id: e.pointerId,
          x: e.clientX,
          tab: id,
          moving: false,
        };
        // Press and hold a tab for its shortcut (the Battle tab opens Settings).
        longPressed.current = false;
        if (onLongPress[id]) {
          const g = gesture.current;
          g.timer = setTimeout(() => {
            if (g.moving || gesture.current !== g) return;
            longPressed.current = true;
            haptic("medium");
            setPreview(null);
            onLongPress[id]();
          }, 500);
        }
        if (lens.current.hidden) {
          const button = e.target.closest("[data-tab]");
          lens.current.style.width = button.offsetWidth + "px";
          lens.current.style.height = button.offsetHeight + "px";
        }
      }}
      onPointerMove={(e) => {
        const g = gesture.current;
        if (
          g?.id !== e.pointerId ||
          (!g.moving && Math.abs(e.clientX - g.x) < 8)
        )
          return;
        if (!g.moving) {
          clearTimeout(g.timer);
          e.currentTarget.setPointerCapture(e.pointerId);
          cancelAnimationFrame(spring.current.frame);
          const rect = lens.current.getBoundingClientRect();
          g.grab = g.x - rect.left;
          if (g.grab < 0 || g.grab > rect.width) g.grab = rect.width / 2;
        }
        g.moving = true;
        g.tab = tabAt(e.clientX, e.clientY) || g.tab;
        setPreview(g.tab);
        const buttons = e.currentTarget.querySelectorAll("[data-tab]");
        const first = buttons[0],
          last = buttons[buttons.length - 1];
        const left = e.currentTarget.getBoundingClientRect().left;
        const x = Math.max(
          first.offsetLeft,
          Math.min(last.offsetLeft, e.clientX - left - g.grab),
        );
        spring.current.x = x;
        lens.current.hidden = false;
        lens.current.style.transform = `translate3d(${x}px,${first.offsetTop}px,0)`;
      }}
      onPointerUp={(e) => {
        const g = gesture.current;
        if (g?.id !== e.pointerId) return;
        clearTimeout(g.timer);
        gesture.current = null;
        setPreview(null);
        if (g.moving) {
          sound("tab");
          onSelect(tabAt(e.clientX, e.clientY) || g.tab);
        }
      }}
      onPointerCancel={() => {
        clearTimeout(gesture.current?.timer);
        gesture.current = null;
        setPreview(null);
      }}
      onLostPointerCapture={(e) => {
        if (e.target !== e.currentTarget) return;
        gesture.current = null;
        setPreview(null);
      }}
    >
      <span className="tab-lens" ref={lens} aria-hidden="true" />
      {tabs.map(([id, label]) => (
        <button
          key={id}
          data-tab={id}
          className={[(preview || active) === id && "active", live[id] && "live"].filter(Boolean).join(" ")}
          aria-current={active === id ? "page" : undefined}
          onClick={() => {
            // The release after a long press must not also select the tab.
            if (longPressed.current) {
              longPressed.current = false;
              return;
            }
            if (id !== active) sound("tab");
            onSelect(id);
          }}
          onContextMenu={(e) => e.preventDefault()}
        >
          {live[id] && <span className="tab-live" aria-hidden="true" />}
          <Icon name={id === "friends" ? "battle" : id === "items" ? "bag" : id} size={22} />
          <span className="sr-only">
            {label}
            {live[id] ? ", battle in progress" : ""}
            {badges[id] > 0 ? `, ${badges[id]} ready` : ""}
          </span>
          {badges[id] > 0 && <span className="tab-badge" aria-hidden="true" />}
        </button>
      ))}
    </nav>
  );
}
