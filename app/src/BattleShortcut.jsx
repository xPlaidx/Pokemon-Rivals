import React, { useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BALL_ART } from "../shared/ball-art.js";
import { ItemIcon } from "./item-art";
import "./battle-shortcut.css";

const HOLD_MS = 550;
const SLOP = 8;
const itemCount = (count) => (count || 0).toLocaleString();

export default function BattleShortcut({ item, choices, label, size, canClear, blocked, canUse, onUse, onChange }) {
  const [editing, setEditing] = useState(false);
  const opener = useRef(null);
  const press = useRef(null);
  const suppressClick = useRef(false);
  const [id, name, count] = item || [];

  function finishPress() {
    const current = press.current;
    if (!current) return;
    clearTimeout(current.timer);
    document.removeEventListener("scroll", current.cancel, true);
    window.removeEventListener("blur", current.cancel);
    press.current = null;
  }
  function cancelPress() {
    if (press.current) suppressClick.current = true;
    finishPress();
  }
  useLayoutEffect(() => {
    if (blocked) setEditing(false);
    return finishPress;
  }, [blocked]);

  return <>
    <button type="button" ref={opener} className="btn battle-shortcut"
      aria-label={item ? `${name}, ${itemCount(count)} remaining` : `Configure ${label.toLowerCase()}`}
      aria-haspopup="dialog" aria-keyshortcuts="Shift+F10"
      title={item ? `${name} · Hold to change` : `Configure ${label.toLowerCase()}`}
      disabled={blocked || editing}
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) return;
        finishPress();
        suppressClick.current = false;
        const { pointerId, clientX, clientY } = event;
        document.addEventListener("scroll", cancelPress, true);
        window.addEventListener("blur", cancelPress);
        press.current = { pointerId, clientX, clientY, cancel: cancelPress, timer: setTimeout(() => {
          cancelPress();
          setEditing(true);
        }, HOLD_MS) };
      }}
      onPointerMove={(event) => {
        const start = press.current;
        if (start?.pointerId === event.pointerId && Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY) > SLOP) cancelPress();
      }}
      onPointerUp={finishPress}
      onPointerCancel={cancelPress}
      onPointerLeave={cancelPress}
      onDragStart={(event) => event.preventDefault()}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10")) return;
        event.preventDefault();
        setEditing(true);
      }}
      onClick={(event) => {
        if (event.detail !== 0 && suppressClick.current) {
          suppressClick.current = false;
          return;
        }
        if (canUse) onUse();
        else setEditing(true);
      }}>
      {item ? <><ItemIcon fitted id={id} size={BALL_ART[id] ? Math.max(28, size) : size} /><span className="shortcut-count" aria-hidden="true">x{itemCount(count)}</span></>
        : <span className="shortcut-add" aria-hidden="true">+</span>}
    </button>
    {editing && !blocked && <ShortcutPicker label={label} value={id} choices={choices} canClear={canClear}
      onClose={() => setEditing(false)} opener={opener} onChoose={(next) => { onChange(next); setEditing(false); }} />}
  </>;
}

function ShortcutPicker({ label, value, choices, canClear, onClose, onChoose, opener }) {
  const heading = useId();
  const dialog = useRef(null);
  const outsidePress = useRef(false);
  useLayoutEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => {
      node.close();
      // The shortcut is re-enabled in the same commit that dismisses the dialog.
      queueMicrotask(() => opener.current?.focus({ preventScroll: true }));
    };
  }, [opener]);

  function outside(event) {
    if (event.target !== event.currentTarget) return false;
    const { left, right, top, bottom } = dialog.current.getBoundingClientRect();
    return event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom;
  }

  return createPortal(
    <dialog ref={dialog} className="panel modal battle-shortcut-picker" aria-labelledby={heading}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onPointerDown={(event) => { outsidePress.current = outside(event); }}
      onClick={(event) => { if (outsidePress.current && outside(event)) onClose(); }}>
      <header className="battle-shortcut-picker-header">
        <h2 id={heading}>Change {label.toLowerCase()}</h2>
        <button type="button" className="icon-button" aria-label="Close shortcut picker" onClick={onClose} autoFocus>×</button>
      </header>
      <p className="muted">Choose an item to assign. This won’t use it.</p>
      <div className="battle-shortcut-choices">
        {choices.map(([id, name, count]) => (
          <button type="button" key={id} className={`btn ${id === value ? "primary" : "secondary"}`}
            aria-pressed={id === value} onClick={() => onChoose(id)}>
            <ItemIcon fitted id={id} size={26} /><span>{name}</span><small>{itemCount(count)} left</small>
          </button>
        ))}
        {canClear && <button type="button" className="btn secondary" onClick={() => onChoose("")}>No shortcut</button>}
      </div>
    </dialog>,
    document.body,
  );
}
