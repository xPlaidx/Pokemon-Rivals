import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cue } from "./polish";
import { haptic } from "./haptics";
import { hapticPattern } from "./polish";
import NoticeMotion from "./NoticeMotion";
import { Sprite, Icon, TrainerPortrait } from "./art";
import { gamePreferences } from "./game-preferences";
import { battleLine } from "./battle-line.js";
import { noticeTier, noticeLifetime, noticeDestination, addNotice, MAX_CARDS } from "./notice-rules.js";
let sequence = 0;
export function pushNotice(text, options = {}) {
  const prefs = gamePreferences(),
    category = options.category || "general";
  // Item receipts are direct action feedback, not background event banners.
  if (!options.error && !["unlock","item-feedback"].includes(category) && !prefs.inGameNotices) return;
  if (!options.error && category === "general" && !prefs.generalNotices) return;
  if (category === "level" && !prefs.levelNotices) return;
  // Friend alerts buzz once, wherever they land (a card, or a line in an open battle). Haptics settings are honoured by haptic().
  if (category === "social" && !options.error) hapticPattern("friend");
  if (category !== "item-feedback" && document.querySelector(".page-battle .battle-stage")) {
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
        tier: noticeTier({ ...options, category }),
        duration: noticeLifetime({ ...options, category }, prefs.noticeDuration),
      },
    }),
  );
}
// A tap on a notice: take the player where it says ("go:research"), then it is dismissed.
export function runNoticeAction(action) {
  if (!action) return;
  if (action === "battle") return window.dispatchEvent(new Event("rivals:open-battle"));
  if (action === "friends") return window.dispatchEvent(new Event("rivals:open-friends"));
  if (action === "idle") return window.dispatchEvent(new Event("rivals:open-idle"));
  const destination = noticeDestination(action);
  if (destination) window.dispatchEvent(new CustomEvent("rivals:go", { detail: destination }));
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
            } else if (d.offset > -6) {
              // A tap goes where the notice points (if it does) and dismisses it.
              runNoticeAction(notice.action);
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
              <Sprite species={notice.species} form={notice.form} gender={notice.gender} shiny={notice.shiny} size={48} />
            ) : notice.category === "level" || notice.category === "unlock" || notice.category === "social" ? (
              <TrainerPortrait />
            ) : (
              <Icon name={notice.icon || (notice.category === "social" ? "friends" : notice.error ? "shield" : "gift")} size={26} />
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
// The small one-line pill for quick confirmations and errors. Only the newest shows; a tap dismisses it.
function Toast({ notice, onRemove }) {
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setLeaving(true), Math.max(0, notice.expiresAt - Date.now()));
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!leaving) return;
    const t = setTimeout(() => onRemove(notice.id), 220);
    return () => clearTimeout(t);
  }, [leaving]);
  const itemReceipt = notice.category === "item-feedback";
  const Tag = itemReceipt ? "div" : "button";
  return (
    <Tag
      {...(!itemReceipt ? {type:"button"} : {})}
      className={`game-toast${notice.error ? " error" : ""}${leaving ? " leaving" : ""}`}
      role={notice.error ? "alert" : "status"}
      data-notice-category={notice.category}
      onClick={itemReceipt ? undefined : () => {
        runNoticeAction(notice.action);
        setLeaving(true);
      }}
    >
      <span className="toast-mark" aria-hidden="true">
        {notice.error ? "!" : <Icon name={notice.icon || "check"} size={14} />}
      </span>
      <span className="toast-text">{notice.title || notice.text}</span>
    </Tag>
  );
}
export default function Notifications() {
  const [notices, setNotices] = useState([]),
    [heights, setHeights] = useState({});
  useEffect(() => {
    // Every notice has its own timer (a new one no longer keeps the older ones on screen).
    const add = (e) =>
        setNotices((q) =>
          addNotice(q, { ...e.detail, expiresAt: Date.now() + e.detail.duration }),
        ),
      clear = () => setNotices([]);
    window.addEventListener("rivals:notice", add);
    window.addEventListener("rivals:clear-notices", clear);
    return () => {
      window.removeEventListener("rivals:notice", add);
      window.removeEventListener("rivals:clear-notices", clear);
    };
  }, []);
  // A new card gets a soft sound and a double tap; a new toast a light tap.
  const seen = useRef(new Set());
  useEffect(() => {
    for (const n of notices) {
      if (seen.current.has(n.id)) continue;
      seen.current.add(n.id);
      if (n.error) continue; // errors already have their own sound and haptic
      if (n.tier === "toast") haptic("light", {distinct:n.category==="item-feedback"});
      else cue("refresh");
    }
  }, [notices]);
  const cards = notices.filter((n) => n.tier !== "toast"),
    toast = notices.find((n) => n.tier === "toast");
  // Cards sit at the very top of the screen, over the header like a system banner.
  let offset = 0;
  // Only the newest couple of cards show; the rest collapse into a "+N more" pill.
  const shown = cards.slice(0, MAX_CARDS),
    hidden = cards.length - shown.length;
  const items = shown.map((n) => {
    const top = offset;
    offset += (heights[n.id] || 72) + 8;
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
    <>
      <div
        className="notification-stack"
        aria-label="In-game notifications"
        style={{
          height: offset + (hidden > 0 ? 34 : 0),
        }}
      >
        {items}
        {hidden > 0 && (
          <button
            type="button"
            className="notice-more"
            style={{ top: offset }}
            onClick={() => setNotices((q) => q.filter((n) => n.tier === "toast"))}
          >
            +{hidden} more · Clear all
          </button>
        )}
      </div>
      <div className="toast-dock" aria-label="Messages">
        {toast && <Toast key={toast.id} notice={toast} onRemove={(id) => setNotices((q) => q.filter((x) => x.id !== id))} />}
      </div>
    </>
  );
}
