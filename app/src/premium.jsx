import React, { useEffect, useRef, useState } from "react";
import { Icon } from "./art";
import { celebrate, hapticPattern, sound } from "./polish";

const reduced = () => {
  try {
    return matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
};

// ── Fire-once helper: <Celebrate kind="levelup" /> plays on mount ────────────
export function Celebrate({ kind = "reward", anchor = null }) {
  useEffect(() => {
    // With an anchor, the burst comes from that element once its popup has settled.
    celebrate(kind, anchor ? () => anchor.current : null, anchor ? 320 : 0);
  }, []);
  return null;
}

// ── Confetti overlay (mounted once at the app root) ──────────────────────────
const PALETTE = ["#ffd45e", "#ff7a7a", "#7ad7ff", "#9bf29b", "#d79bff", "#ffffff"];
const GOLD = ["#ffd45e", "#fff2a8", "#ffb347", "#ffffff"];
export function Celebration() {
  const canvas = useRef();
  useEffect(() => {
    let raf = 0,
      parts = [],
      last = 0;
    const cv = canvas.current,
      ctx = cv.getContext("2d");
    const fit = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = innerWidth * dpr;
      cv.height = innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    fit();
    addEventListener("resize", fit);
    const accent =
      getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#daf397";
    const burst = ({ detail }) => {
      const gold = detail.kind === "shiny" || detail.kind === "badge";
      const colors = gold ? GOLD : [accent, ...PALETTE];
      const big = detail.count > 80;
      for (let i = 0; i < detail.count; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * (big ? 2.6 : 1.9);
        const v = (big ? 9 : 7) + Math.random() * (big ? 9 : 6);
        parts.push({
          x: (detail.x ?? innerWidth / 2) + (Math.random() - 0.5) * 80,
          y: detail.y ?? innerHeight * 0.55,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          w: 5 + Math.random() * 5,
          h: 3 + Math.random() * 5,
          r: Math.random() * 6,
          vr: (Math.random() - 0.5) * 0.4,
          c: colors[(Math.random() * colors.length) | 0],
          life: 1,
          spark: Math.random() < 0.25,
          // A shiny catch fills the screen with slow, twinkling stars instead.
          star: detail.kind === "shiny",
          g: detail.kind === "shiny" ? 0.16 : 0.32,
          decay: detail.kind === "shiny" ? 0.006 : 0.0085,
          twinkle: Math.random() * 6,
        });
        if (detail.kind === "shiny") {
          const p = parts[parts.length - 1];
          p.w = 9 + Math.random() * 11;
        }
      }
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };
    const tick = (now) => {
      const dt = Math.min(2, (now - last) / 16.7);
      last = now;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      parts = parts.filter((p) => p.life > 0 && p.y < innerHeight + 30);
      for (const p of parts) {
        p.vy += p.g * dt;
        p.vx *= 0.992;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.r += p.vr * dt;
        p.life -= p.decay * dt;
        if (p.star) p.twinkle += 0.18 * dt;
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.6));
        ctx.fillStyle = p.c;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r);
        if (p.star) {
          // Five-point star that pulses in size as it twinkles.
          const R = (p.w / 2) * (0.75 + 0.35 * Math.sin(p.twinkle)),
            r = R * 0.45;
          ctx.beginPath();
          for (let i = 0; i < 10; i++) {
            const a = (Math.PI / 5) * i - Math.PI / 2,
              d = i % 2 ? r : R;
            i ? ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d) : ctx.moveTo(Math.cos(a) * d, Math.sin(a) * d);
          }
          ctx.closePath();
          ctx.fill();
        } else if (p.spark) {
          ctx.beginPath();
          ctx.arc(0, 0, p.w / 2, 0, 7);
          ctx.fill();
        } else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      raf = parts.length ? requestAnimationFrame(tick) : 0;
      if (!parts.length) ctx.clearRect(0, 0, innerWidth, innerHeight);
    };
    addEventListener("rivals:celebrate", burst);
    return () => {
      removeEventListener("rivals:celebrate", burst);
      removeEventListener("resize", fit);
      cancelAnimationFrame(raf);
    };
  }, []);
  return <canvas ref={canvas} className="celebration-canvas" aria-hidden="true" />;
}

// ── Count-up numbers ─────────────────────────────────────────────────────────
// <CountUp value={120}/> eases from its previous value (0 on first show).
// With memoKey, the number remembers where it last was: coming back to a screen shows it already at its value
// and only counts when it really changes (for example after a reward).
const countMemory = new Map();
export function CountUp({ value, duration = 700, from = 0, locale = true, memoKey }) {
  const start0 = reduced() ? value : memoKey && countMemory.has(memoKey) ? countMemory.get(memoKey) : from;
  const [shown, setShown] = useState(start0);
  const prev = useRef(start0);
  useEffect(() => {
    if (reduced()) {
      setShown(value);
      prev.current = value;
      return;
    }
    const start = performance.now(),
      a = prev.current,
      b = value;
    let raf;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration),
        eased = 1 - Math.pow(1 - t, 3);
      const v = Math.round(a + (b - a) * eased);
      setShown(v);
      prev.current = v;
      if (memoKey) countMemory.set(memoKey, v);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span className="count-up">{locale ? shown.toLocaleString() : shown}</span>;
}
// Counts up the first whole number inside a string such as "+120 Research points".
export function CountText({ text, duration = 800 }) {
  const m = /^(.*?)(\d[\d,]*)(.*)$/s.exec(String(text));
  if (!m) return <>{text}</>;
  const n = Number(m[2].replace(/,/g, ""));
  if (!Number.isFinite(n) || n < 2) return <>{text}</>;
  return (
    <>
      {m[1]}
      <CountUp value={n} duration={duration} />
      {m[3]}
    </>
  );
}

// ── Springy overscroll ───────────────────────────────────────────────────────
// iOS' native bounce is switched off app-wide, so pulling past the top or the
// bottom of a page rubber-bands the content and springs back on release.
export function SpringOverscroll({ enabled }) {
  useEffect(() => {
    if (!enabled || reduced()) return;
    const LIMIT = 110;
    const s = { y: 0, x: 0, edge: 0, on: false, offset: 0, v: 0, raf: 0, node: null };
    const target = () => document.getElementById("main");
    const root = document.documentElement;
    const apply = (px) => {
      s.offset = px;
      if (s.node) s.node.style.translate = px ? `0 ${px}px` : "";
      // Page headings counter-translate (see atlas.css) so only the content moves.
      if (px) {
        root.style.setProperty("--spring-y", `${px}px`);
        root.dataset.springing = "true";
      } else {
        root.style.removeProperty("--spring-y");
        delete root.dataset.springing;
      }
    };
    const stop = () => cancelAnimationFrame(s.raf);
    const start = (e) => {
      if (e.touches.length !== 1) return;
      if (root.dataset.dragging !== undefined) return;
      if (
        e.target.closest?.(
          "canvas, input, select, textarea, .bottom-nav, [role=dialog], .modal, .catch-summary, .welcome-splash, .battle-result-scroll, .ai-planner, [data-storage-zone]",
        )
      )
        return;
      stop();
      s.node = target();
      if (!s.node) return;
      const el = document.scrollingElement;
      const atTop = window.scrollY <= 0,
        atBottom = window.scrollY + innerHeight >= el.scrollHeight - 1;
      s.edge = atTop ? 1 : atBottom ? -1 : 0;
      s.y = e.touches[0].clientY;
      s.x = e.touches[0].clientX;
      s.on = false;
      s.live = true;
      if (s.offset) apply(0);
    };
    const move = (e) => {
      if (root.dataset.dragging !== undefined || e.target.closest?.(".ai-planner")) {
        s.live = false;
        if (s.offset) apply(0);
        return;
      }
      if (!s.live || !s.edge) return;
      const dy = e.touches[0].clientY - s.y,
        dx = e.touches[0].clientX - s.x;
      if (!s.on) {
        if (Math.abs(dx) > Math.abs(dy) || Math.abs(dy) < 6) return;
        // Only the direction that leaves the page counts (down at top, up at bottom).
        if (Math.sign(dy) !== s.edge) {
          s.live = false;
          return;
        }
        s.on = true;
      }
      const d = Math.abs(dy);
      apply(s.edge * LIMIT * (1 - 1 / (d / (LIMIT * 1.4) + 1)));
    };
    const spring = () => {
      let last = performance.now(),
        v = 0;
      const tick = (now) => {
        let dt = Math.min(0.032, (now - last) / 1000);
        last = now;
        while (dt > 0) {
          const h = Math.min(dt, 1 / 120);
          v += (-180 * s.offset - 17 * v) * h;
          s.offset += v * h;
          dt -= h;
        }
        if (Math.abs(s.offset) < 0.3 && Math.abs(v) < 2) return apply(0);
        apply(s.offset);
        s.raf = requestAnimationFrame(tick);
      };
      s.raf = requestAnimationFrame(tick);
    };
    const end = () => {
      s.live = false;
      if (!s.on) return;
      s.on = false;
      if (Math.abs(s.offset) > 40) hapticPattern("tab");
      spring();
    };
    addEventListener("touchstart", start, { passive: true });
    addEventListener("touchmove", move, { passive: true });
    addEventListener("touchend", end);
    addEventListener("touchcancel", end);
    return () => {
      removeEventListener("touchstart", start);
      removeEventListener("touchmove", move);
      removeEventListener("touchend", end);
      removeEventListener("touchcancel", end);
      stop();
      apply(0);
    };
  }, [enabled]);
  return null;
}

// ── Battle entrance: shutter bars close over the screen, then open on the arena ─
// `phase` is driven by enterBattle() in main.jsx: "close" slides the bars in over
// the current screen, "open" slides them out over the battle that swapped in.
export function BattleShutter({ phase }) {
  if (phase !== "close" && phase !== "open") return null;
  return (
    <div className={`battle-swoosh ${phase}`} aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) => (
        <i key={i} style={{ "--i": i }} className={i % 2 ? "from-right" : "from-left"} />
      ))}
    </div>
  );
}

// ── Popups hold the page still ──────────────────────────────────────────────
// While any dialog is on screen the page behind it can't scroll; only content
// inside the dialog that can still scroll is allowed to move.
export function PopupScrollLock() {
  useEffect(() => {
    // The topmost dialog is the last one in the page: a sheet opened from another dialog (a Build's move list over Edit build) sits after it.
    const open = () => [...document.querySelectorAll('[role="dialog"][aria-modal="true"]')].pop() || null;
    const sync = () => {
      const dialog = open();
      if (dialog) document.documentElement.dataset.popup = "";
      else delete document.documentElement.dataset.popup;
      // Keep VoiceOver and stray taps out of the page behind a popup.
      for (const el of document.querySelectorAll("#main, .topbar, .bottom-nav")) {
        const behind = !!dialog && !el.contains(dialog);
        if (el.inert !== behind) el.inert = behind;
      }
    };
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(document.body, { childList: true, subtree: true });
    let lastX = 0, lastY = 0, startX = 0, startY = 0;
    const down = (e) => {
      lastX = startX = e.touches[0]?.clientX ?? 0;
      lastY = startY = e.touches[0]?.clientY ?? 0;
    };
    const move = (e) => {
      const dialog = open();
      if (!dialog || e.defaultPrevented || !e.cancelable) return;
      const t=e.touches[0];
      const x=t?.clientX??lastX, y=t?.clientY??lastY;
      const dxStep=x-lastX, dy=y-lastY;
      lastX=x;lastY=y;
      const node = e.target;
      const inside = dialog.contains(node);
      // Range controls own horizontal drags; their touch-action blocks page pan.
      if (inside && node.closest("input[type=range][data-training-slider]")) return;
      // Full-screen modal pages contain their own scroll and handle swipe-back.
      // The document is still locked and the app behind the page stays inert.
      if (inside && dialog.hasAttribute("data-swipe-full-screen")) return;
      // An opted-in stacked dialog owns horizontal swipes on itself or its
      // own left-edge backdrop. Keep the vertical/document lock unchanged.
      const dx = Math.abs(x-startX), totalY=Math.abs(y-startY);
      if (dialog.hasAttribute("data-swipe-modal") &&
          node.closest("[data-swipe-modal-surface]") === dialog.parentElement &&
          dx >= 5 && dx >= Math.abs((t?.clientY ?? startY) - startY) * 1.2) return;
      // A native horizontal list owns sideways swipes, even when the vertical
      // popup scroll is at its top or bottom. Before this, dy=0 (or a blocked
      // vertical direction) canceled the swipe in this global scroll lock.
      if(dx>totalY) {
        for(let n=inside?node:null;n;n=n.parentElement){
          const ox=getComputedStyle(n).overflowX;
          if((ox==="auto"||ox==="scroll")&&n.scrollWidth>n.clientWidth+1) {
            if((dxStep<0&&n.scrollLeft+n.clientWidth<n.scrollWidth-1)||(dxStep>0&&n.scrollLeft>0))return;
          }
          if(n===dialog)break;
        }
      }
      for (let n = inside ? node : null; n; n = n.parentElement) {
        const oy = getComputedStyle(n).overflowY;
        if ((oy === "auto" || oy === "scroll") && n.scrollHeight > n.clientHeight + 1) {
          if (dy > 0 && n.scrollTop > 0) return;
          if (dy < 0 && n.scrollTop + n.clientHeight < n.scrollHeight - 1) return;
        }
        if (n === dialog) break;
      }
      e.preventDefault();
    };
    document.addEventListener("touchstart", down, { passive: true });
    document.addEventListener("touchmove", move, { passive: false });
    return () => {
      mo.disconnect();
      document.removeEventListener("touchstart", down);
      document.removeEventListener("touchmove", move);
      delete document.documentElement.dataset.popup;
    };
  }, []);
  return null;
}
