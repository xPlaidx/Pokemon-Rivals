import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import NoticeMotion from "./NoticeMotion";
import { Sprite, Icon, TrainerPortrait } from "./art";
import { gamePreferences } from "./game-preferences";
import { battleLine } from "./battle-line.js";
let sequence = 0;
export function pushNotice(text, options = {}) {
  const prefs = gamePreferences(),
    category = options.category || "general";
  if (!options.error && category !== "unlock" && !prefs.inGameNotices) return;
  if (!options.error && category === "general" && !prefs.generalNotices) return;
  if (category === "level" && !prefs.levelNotices) return;
  if (document.querySelector(".page-battle .battle-stage")) {
    const message = battleLine(text, options);
    if (!message) return;
    window.dispatchEvent(
      new CustomEvent("rivals:battle-message", { detail: message }),
    );
    return;
  }
  window.dispatchEvent(
    new CustomEvent("rivals:notice", {
      detail: {
        id: ++sequence,
        text,
        ...options,
        category,
        duration: prefs.noticeDuration,
      },
    }),
  );
}
export const clearNotifications = () =>
  window.dispatchEvent(new Event("rivals:clear-notices"));
function StackCard({ notice, top, onHeight, onRemove }) {
  const [visible, setVisible] = useState(true),
    node = useRef(),
    motion = useRef({ y: 0, v: 0, raf: 0 }),
    exit = useRef(),
    drag = useRef(null),
    expiry = useRef();
  const dismiss = () => {
    setVisible(false);
    clearTimeout(exit.current);
    exit.current = setTimeout(() => onRemove(notice.id), 600);
  };
  useEffect(() => {
    expiry.current = setTimeout(
      dismiss,
      Math.max(0, notice.expiresAt - Date.now()),
    );
    return () => {
      clearTimeout(expiry.current);
      clearTimeout(exit.current);
    };
  }, []);
  useLayoutEffect(() => {
    const el = node.current;
    const measure = () => onHeight(notice.id, el.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    const s = motion.current;
    cancelAnimationFrame(s.raf);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      s.y = top;
      node.current.style.transform = `translate3d(0,${top}px,0)`;
      return;
    }
    let previous = performance.now();
    const tick = (now) => {
      let dt = Math.min(0.032, (now - previous) / 1000);
      previous = now;
      while (dt > 0) {
        const h = Math.min(dt, 1 / 120);
        s.v += (-400 * (s.y - top) - 40 * s.v) * h;
        s.y += s.v * h;
        dt -= h;
      }
      if (node.current)
        node.current.style.transform = `translate3d(0,${s.y}px,0)`;
      if (Math.abs(s.y - top) > 0.1 || Math.abs(s.v) > 0.2)
        s.raf = requestAnimationFrame(tick);
    };
    s.raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(s.raf);
  }, [top]);
  return (
    <div ref={node} className="notice-position" data-notice-id={notice.id}>
      <NoticeMotion
        show={visible}
        className={`game-notice ${notice.error ? "error" : ""}`}
        role={notice.error ? "alert" : "status"}
      >
        <div
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return;
            const card = node.current.firstElementChild;
            card.getAnimations().forEach((a) => a.cancel());
            clearTimeout(expiry.current);
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { id: e.pointerId, y: e.clientY, offset: 0 };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (d?.id !== e.pointerId) return;
            d.offset = Math.min(0, e.clientY - d.y);
            node.current.firstElementChild.style.translate = `0 ${d.offset}px`;
          }}
          onLostPointerCapture={(e) => {
            const d = drag.current;
            if (d?.id !== e.pointerId) return;
            drag.current = null;
            node.current.firstElementChild.style.translate = "";
            expiry.current = setTimeout(
              dismiss,
              Math.max(0, notice.expiresAt - Date.now()),
            );
          }}
          onPointerUp={(e) => {
            const d = drag.current;
            if (d?.id !== e.pointerId) return;
            const el = node.current.firstElementChild;
            drag.current = null;
            if (d.offset < -32) {
              el.animate(
                [
                  { translate: `0 ${d.offset}px` },
                  {
                    translate: `0 ${d.offset - el.getBoundingClientRect().bottom - 12}px`,
                  },
                ],
                {
                  duration: 160,
                  easing: "cubic-bezier(.2,.65,.35,1)",
                  fill: "forwards",
                },
              ).onfinish = () => onRemove(notice.id);
            } else if (notice.action === "friends" && d.offset > -6) {
              // A tap on a friend request or challenge goes to the Battles tab.
              window.dispatchEvent(new Event("rivals:open-friends"));
              dismiss();
            } else if (notice.action === "battle" && d.offset > -6) {
              // A tap on a "Finish your battle first" notice goes to that battle.
              window.dispatchEvent(new Event("rivals:open-battle"));
              dismiss();
            } else {
              expiry.current = setTimeout(
                dismiss,
                Math.max(0, notice.expiresAt - Date.now()),
              );
              el.style.translate = "";
              el.animate(
                [{ translate: `0 ${d.offset}px` }, { translate: "0 0" }],
                { duration: 170 },
              );
            }
          }}
          className="notice-content"
          tabIndex={0}
          aria-label={notice.title || notice.text}
          aria-description="Swipe up to dismiss"
          onKeyDown={(e) => {
            if (["Escape", "Delete"].includes(e.key)) dismiss();
          }}
        >
          <span className="notice-art">
            {notice.species ? (
              <Sprite species={notice.species} shiny={notice.shiny} size={48} />
            ) : notice.category === "level" || notice.category === "unlock" ? (
              <TrainerPortrait />
            ) : (
              <Icon name={notice.icon || (notice.error ? "shield" : "shiny")} size={26} />
            )}
          </span>
          <div>
            <strong>{notice.title || notice.text}</strong>
            {notice.title && notice.text && <p>{notice.text}</p>}
            {notice.details?.length > 0 && (
              <ul>
                {notice.details.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </NoticeMotion>
    </div>
  );
}
export default function Notifications() {
  const [notices, setNotices] = useState([]),
    [heights, setHeights] = useState({});
  useEffect(() => {
    const add = (e) =>
        setNotices((q) =>
          q.some(
            (n) =>
              n.text === e.detail.text &&
              n.title === e.detail.title &&
              !n.error === !e.detail.error,
          )
            ? q
            : [
                {
                  ...e.detail,
                  expiresAt:
                    Math.max(
                      Date.now() + e.detail.duration,
                      ...q.map((n) => n.expiresAt || 0),
                    ) + 1,
                },
                ...q,
              ],
        ),
      clear = () => setNotices([]);
    window.addEventListener("rivals:notice", add);
    window.addEventListener("rivals:clear-notices", clear);
    return () => {
      window.removeEventListener("rivals:notice", add);
      window.removeEventListener("rivals:clear-notices", clear);
    };
  }, []);
  let offset = 0;
  // Only the newest few notices show; the rest collapse into a "+N more" pill
  // so a burst of notifications can't flood the screen.
  const MAX_VISIBLE = 3,
    shown = notices.slice(0, MAX_VISIBLE),
    hidden = notices.length - shown.length;
  const items = shown.map((n) => {
    const top = offset;
    offset += (heights[n.id] || 84) + 10;
    return (
      <StackCard
        key={n.id}
        notice={n}
        top={top}
        onHeight={(id, h) =>
          setHeights((old) => (old[id] === h ? old : { ...old, [id]: h }))
        }
        onRemove={(id) => {
          setNotices((q) => q.filter((x) => x.id !== id));
          setHeights((h) => {
            const copy = { ...h };
            delete copy[id];
            return copy;
          });
        }}
      />
    );
  });
  return (
    <div
      // On a pushed page the stack sits under the page header so Back stays
      // tappable. (Worked out here, not with a root-level :has() rule, which
      // makes WebKit restyle the whole page on every change.)
      className={`notification-stack${
        typeof document !== "undefined" &&
        document.querySelector("#main .subpage-heading") &&
        !document.documentElement.hasAttribute("data-popup")
          ? " below-header"
          : ""
      }`}
      aria-label="In-game notifications"
      style={{ height: offset + (hidden > 0 ? 34 : 0) }}
    >
      {items}
      {hidden > 0 && (
        <button
          type="button"
          className="notice-more"
          style={{ top: offset }}
          onClick={() => setNotices([])}
        >
          +{hidden} more · Clear all
        </button>
      )}
    </div>
  );
}
